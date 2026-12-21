import { NextResponse } from "next/server";
import { config } from "@/lib/config";
import { finishLogin } from "@/lib/mcp/auth";
import { clearAddress } from "@/lib/mcp/address";
import { resetClients } from "@/lib/mcp/client";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  if (!code) return NextResponse.redirect(`${config.appUrl}/?login=error`);
  try {
    await finishLogin(code, url.searchParams.get("state"));
    resetClients();
    clearAddress();
    return NextResponse.redirect(`${config.appUrl}/?login=ok`);
  } catch (e) {
    console.error("[auth] callback failed:", e);
    return NextResponse.redirect(`${config.appUrl}/?login=error`);
  }
}
