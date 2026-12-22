// Server-side only Swiggy MCP client. Every tool call goes through
// assertToolAllowed() BEFORE any network request.

import "server-only";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import fs from "node:fs";
import path from "node:path";
import { config } from "../config";
import { assertToolAllowed, isToolAllowed, type ServerKey } from "./allowlist";
import { authProvider, isLoggedIn } from "./auth";

const PATHS: Record<ServerKey, string> = { food: "/food", instamart: "/im", dineout: "/dineout" };

interface ToolInfo {
  name: string;
  description?: string;
  inputSchema?: unknown;
}

interface Cache {
  clients: Partial<Record<ServerKey, Client>>;
  tools: Partial<Record<ServerKey, ToolInfo[]>>;
  connecting: Partial<Record<ServerKey, Promise<Client>>>;
}
const g = globalThis as unknown as { __swiggyMcp?: Cache };
const cache: Cache = (g.__swiggyMcp ??= { clients: {}, tools: {}, connecting: {} });

export class NotLoggedInError extends Error {
  constructor() {
    super("Not logged in to Swiggy");
    this.name = "NotLoggedInError";
  }
}

async function connect(server: ServerKey): Promise<Client> {
  if (cache.clients[server]) return cache.clients[server]!;
  if (cache.connecting[server]) return cache.connecting[server]!;
  if (!isLoggedIn()) throw new NotLoggedInError();
  const p = (async () => {
    const client = new Client({ name: "plan-tonight", version: "0.1.0" });
    const transport = new StreamableHTTPClientTransport(new URL(config.swiggyBase + PATHS[server]), { authProvider });
    await client.connect(transport);
    const { tools } = await client.listTools();
    cache.tools[server] = tools.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema }));
    cache.clients[server] = client;
    return client;
  })();
  cache.connecting[server] = p;
  try {
    return await p;
  } finally {
    delete cache.connecting[server];
  }
}

/**
 * Swiggy answers HTTP 429 when we've sent too many requests in a short time. After a 429,
 * stop calling Swiggy for a while (each plan makes ~8 calls, which would keep the limit going).
 */
const RATE_LIMIT_PAUSE_MS = 2 * 60 * 1000;
const rl = globalThis as unknown as { __swiggyRateLimitedUntil?: number };
export class RateLimitedError extends Error {
  constructor() {
    super("Swiggy is limiting requests right now (too many in a short time). Wait a couple of minutes, then try again.");
    this.name = "RateLimitedError";
  }
}
export const isRateLimited = () => (rl.__swiggyRateLimitedUntil ?? 0) > Date.now();
const is429 = (e: unknown) => (e as { code?: number })?.code === 429 || /\b429\b|Too Many Requests/i.test((e as Error)?.message ?? "");

/** Drop one server's cached connection so the next call reconnects with a fresh session. */
function dropClient(server: ServerKey) {
  cache.clients[server]?.close().catch(() => {});
  delete cache.clients[server];
}

export function resetClients() {
  rl.__swiggyRateLimitedUntil = 0; // a new login (e.g. another account) shouldn't inherit the old pause
  for (const c of Object.values(cache.clients)) c?.close().catch(() => {});
  cache.clients = {};
  cache.tools = {};
}

/** Read the { success, data } envelope from structuredContent (never parse the text summary unless it's missing). */
export function readEnvelope(result: { structuredContent?: unknown; content?: unknown; isError?: boolean }): unknown {
  let env = result.structuredContent as { success?: boolean; data?: unknown; error?: { message?: string } } | undefined;
  if (!env) {
    // Dineout may omit structuredContent; docs say content[0].text then carries the JSON envelope.
    const first = (result.content as { type: string; text?: string }[] | undefined)?.[0];
    if (first?.type === "text" && first.text) {
      try {
        env = JSON.parse(first.text);
      } catch {
        throw new Error("Swiggy MCP returned no structured data");
      }
    }
  }
  if (!env) throw new Error("Swiggy MCP returned no structured data");
  if (env.success === false || result.isError) throw new Error(env.error?.message ?? "Swiggy MCP tool error");
  return "data" in env ? env.data : env;
}

/** The ONLY way the app calls a Swiggy MCP tool. */
export async function callTool<T = unknown>(server: ServerKey, tool: string, args: Record<string, unknown> = {}): Promise<T> {
  assertToolAllowed(server, tool); // before connecting: blocked tools never hit the network
  if (isRateLimited()) throw new RateLimitedError();
  let client: Client;
  try {
    client = await connect(server);
  } catch (e) {
    if (is429(e)) {
      rl.__swiggyRateLimitedUntil = Date.now() + RATE_LIMIT_PAUSE_MS;
      throw new RateLimitedError();
    }
    throw e;
  }
  const info = cache.tools[server]?.find((t) => t.name === tool);
  if (!info) throw new Error(`Swiggy MCP ${server} has no tool "${tool}"`);
  assertToolAllowed(server, tool, info.description); // re-check with the live description
  const t0 = Date.now();
  let result;
  try {
    result = await client.callTool({ name: tool, arguments: args });
  } catch (e) {
    if (is429(e)) {
      rl.__swiggyRateLimitedUntil = Date.now() + RATE_LIMIT_PAUSE_MS;
      console.warn(`[mcp] ${server}/${tool}: Swiggy returned 429 (rate limited); pausing Swiggy calls for 2 minutes`);
      throw new RateLimitedError();
    }
    // A transport/session failure (e.g. Swiggy expired our MCP session, or the dev server reloaded):
    // reconnect once with a fresh session and retry. Tool-level errors are handled by readEnvelope, not here.
    console.warn(`[mcp] ${server}/${tool} failed (${(e as Error).message || "no message"}), reconnecting and retrying once`);
    dropClient(server);
    try {
      const fresh = await connect(server);
      result = await fresh.callTool({ name: tool, arguments: args });
    } catch (e2) {
      if (is429(e2)) {
        rl.__swiggyRateLimitedUntil = Date.now() + RATE_LIMIT_PAUSE_MS;
        throw new RateLimitedError();
      }
      throw e2;
    }
  }
  console.log(`[mcp] ${server}/${tool} ${Date.now() - t0}ms`);
  return readEnvelope(result as never) as T;
}

/** Connect to each server (sequentially, per Swiggy docs), dump every tool to docs/swiggy-tools.json. */
export async function dumpTools() {
  const out: Record<string, unknown> = { generatedAt: new Date().toISOString() };
  for (const server of ["food", "instamart", "dineout"] as ServerKey[]) {
    try {
      await connect(server);
      out[server] = (cache.tools[server] ?? []).map((t) => ({
        ...t,
        allowedByApp: isToolAllowed(server, t.name, t.description),
      }));
    } catch (e) {
      out[server] = { error: (e as Error).message };
    }
  }
  const file = path.join(process.cwd(), "docs", "swiggy-tools.json");
  fs.writeFileSync(file, JSON.stringify(out, null, 2));
  return out;
}

export function toolSchema(server: ServerKey, tool: string): unknown {
  return cache.tools[server]?.find((t) => t.name === tool)?.inputSchema;
}
