import { NextResponse } from "next/server";
import { z } from "zod";
import { fail } from "@/lib/api";

const Body = z.object({ restaurantName: z.string(), slot: z.string(), headcount: z.number().int().min(1) });

// SIMULATED booking. This route never calls Swiggy MCP; book_table is blocked by the allowlist.
export async function POST(req: Request) {
  try {
    const b = Body.parse(await req.json());
    return NextResponse.json({
      simulated: true,
      reference: `DEMO-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
      ...b,
    });
  } catch (e) {
    return fail(e);
  }
}
