import { NextResponse } from "next/server";
import { logout } from "@/lib/mcp/auth";
import { clearAddress } from "@/lib/mcp/address";
import { resetClients } from "@/lib/mcp/client";

export async function POST() {
  logout();
  resetClients();
  clearAddress();
  return NextResponse.json({ ok: true });
}
