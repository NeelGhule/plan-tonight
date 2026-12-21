import { NextResponse } from "next/server";
import { config, llmAvailable } from "@/lib/config";
import { isLoggedIn } from "@/lib/mcp/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    mock: config.useMock,
    loggedIn: !config.useMock && isLoggedIn(),
    llm: llmAvailable() && !config.useMockAi,
  });
}
