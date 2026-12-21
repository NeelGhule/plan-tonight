import { NextResponse } from "next/server";
import { config } from "@/lib/config";
import { startLogin } from "@/lib/mcp/auth";
import { resetClients } from "@/lib/mcp/client";

export const dynamic = "force-dynamic";

// Starts Swiggy OAuth 2.1 + PKCE (Dynamic Client Registration) and sends the browser to Swiggy's phone + OTP page.
export async function GET() {
  if (config.useMock) return NextResponse.redirect(`${config.appUrl}/?login=mock`);
  try {
    resetClients();
    const url = await startLogin();
    return NextResponse.redirect(url ?? `${config.appUrl}/?login=ok`);
  } catch (e) {
    console.error("[auth] login failed:", e);
    return NextResponse.redirect(`${config.appUrl}/?login=error`);
  }
}
