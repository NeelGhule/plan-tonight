import { NextResponse } from "next/server";
import { z } from "zod";
import { fail } from "@/lib/api";
import { buildFoodCart } from "@/lib/data/service";

const Body = z.object({
  restaurantId: z.string(),
  restaurantName: z.string(),
  menuItemId: z.string(),
  quantity: z.number().int().min(1).max(30),
});

// Builds the Swiggy Food cart. Never places an order.
export async function POST(req: Request) {
  try {
    return NextResponse.json(await buildFoodCart(Body.parse(await req.json())));
  } catch (e) {
    return fail(e, "We couldn't build your Swiggy Food cart. Please try again.");
  }
}
