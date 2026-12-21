import { NextResponse } from "next/server";
import { fail } from "@/lib/api";
import { config } from "@/lib/config";
import { getAddress } from "@/lib/mcp/address";
import { dumpTools } from "@/lib/mcp/client";

export const dynamic = "force-dynamic";

// Connects to Food, Instamart, Dineout; calls listTools(); writes docs/swiggy-tools.json.
export async function GET() {
  if (config.useMock) return NextResponse.json({ error: "Set USE_MOCK=false and log in to Swiggy first." }, { status: 400 });
  try {
    const tools = await dumpTools();
    const address = await getAddress().catch((e) => ({ error: (e as Error).message }));
    return NextResponse.json({ address, tools });
  } catch (e) {
    return fail(e, "Couldn't list Swiggy MCP tools. Are you logged in?");
  }
}
