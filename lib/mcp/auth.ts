// OAuth 2.1 + PKCE for Swiggy MCP, using the SDK's auth() helper (it does
// metadata discovery + Dynamic Client Registration, so no client ID needed).
// Tokens live ONLY in a git-ignored local file (.swiggy-auth.json) and in memory.

import { auth, type OAuthClientProvider } from "@modelcontextprotocol/sdk/client/auth.js";
import type { OAuthClientInformationMixed, OAuthClientMetadata, OAuthTokens } from "@modelcontextprotocol/sdk/shared/auth.js";
import fs from "node:fs";
import path from "node:path";
import { config } from "../config";

const STORE_FILE = path.join(process.cwd(), ".swiggy-auth.json");

interface Store {
  clientInformation?: OAuthClientInformationMixed;
  tokens?: OAuthTokens;
  codeVerifier?: string;
  state?: string;
  redirectUri?: string;
  pendingAuthUrl?: string;
}

function load(): Store {
  try {
    return JSON.parse(fs.readFileSync(STORE_FILE, "utf8")) as Store;
  } catch {
    return {};
  }
}
function save(patch: Partial<Store>) {
  const next = { ...load(), ...patch };
  fs.writeFileSync(STORE_FILE, JSON.stringify(next, null, 2), { mode: 0o600 });
}

export function redirectUri(): string {
  return config.swiggyRedirectUri || `${config.appUrl}/api/auth/callback`;
}

export class SwiggyAuthProvider implements OAuthClientProvider {
  get redirectUrl() {
    return redirectUri();
  }
  get clientMetadata(): OAuthClientMetadata {
    return {
      client_name: "Plan Tonight (student hackathon prototype)",
      redirect_uris: [redirectUri()],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
      scope: "mcp:tools",
    };
  }
  state() {
    const s = crypto.randomUUID();
    save({ state: s });
    return s;
  }
  clientInformation() {
    const s = load();
    // Re-register if the redirect URI changed since registration.
    if (s.redirectUri && s.redirectUri !== redirectUri()) return undefined;
    return s.clientInformation;
  }
  saveClientInformation(info: OAuthClientInformationMixed) {
    save({ clientInformation: info, redirectUri: redirectUri() });
  }
  tokens() {
    return load().tokens;
  }
  saveTokens(tokens: OAuthTokens) {
    save({ tokens });
  }
  redirectToAuthorization(url: URL) {
    // Server side: we can't open a browser, so remember the URL and the
    // /api/auth/login route redirects the student's browser to it.
    save({ pendingAuthUrl: url.toString() });
  }
  saveCodeVerifier(v: string) {
    save({ codeVerifier: v });
  }
  codeVerifier() {
    const v = load().codeVerifier;
    if (!v) throw new Error("No PKCE code verifier saved");
    return v;
  }
}

export const authProvider = new SwiggyAuthProvider();
/** Any Swiggy MCP server URL works for discovery; the same login covers all three. */
const AUTH_SERVER_URL = () => `${config.swiggyBase}/food`;

export function isLoggedIn(): boolean {
  return !!load().tokens?.access_token;
}

/** Start login. Returns the Swiggy URL to send the browser to (phone + OTP). */
export async function startLogin(): Promise<string | null> {
  save({ pendingAuthUrl: undefined });
  const result = await auth(authProvider, { serverUrl: AUTH_SERVER_URL(), scope: "mcp:tools" });
  if (result === "AUTHORIZED") return null;
  const url = load().pendingAuthUrl;
  if (!url) throw new Error("Swiggy did not return an authorization URL");
  return url;
}

export async function finishLogin(code: string, state: string | null): Promise<void> {
  const s = load();
  if (s.state && state && s.state !== state) throw new Error("OAuth state mismatch");
  const result = await auth(authProvider, { serverUrl: AUTH_SERVER_URL(), authorizationCode: code });
  if (result !== "AUTHORIZED") throw new Error("Swiggy login did not complete");
  save({ codeVerifier: undefined, pendingAuthUrl: undefined, state: undefined });
}

export function logout() {
  save({ tokens: undefined });
}
