import { NextResponse } from "next/server";
import { z } from "zod";
import { fail } from "@/lib/api";
import { buildInstamartCart } from "@/lib/data/service";

const Body = z.object({
  items: z
    .array(z.object({ productId: z.string(), spinId: z.string(), skuId: z.string(), quantity: z.number().int().min(1).max(20) }))
    .min(1, "Nothing to add: you already have everything!"),
});

// Builds (replaces) the Instamart cart. Never checks out.
export async function POST(req: Request) {
  try {
    const { items } = Body.parse(await req.json());
    return NextResponse.json(await buildInstamartCart(items));
  } catch (e) {
    return fail(e, "We couldn't build your Instamart cart. Please try again.");
  }
}
