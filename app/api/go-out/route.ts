import { NextResponse } from "next/server";
import { z } from "zod";
import { fail } from "@/lib/api";
import { goOutOptions } from "@/lib/data/service";

const Body = z
  .object({
    headcount: z.number().int().min(1).max(30),
    vegCount: z.number().int().min(0),
    nonVegCount: z.number().int().min(0),
    budgetPerHead: z.number().min(0),
  })
  .refine((v) => v.vegCount + v.nonVegCount === v.headcount, { message: "Veg + non-veg must add up to the headcount." });

export async function POST(req: Request) {
  try {
    return NextResponse.json(await goOutOptions(Body.parse(await req.json())));
  } catch (e) {
    return fail(e, "We couldn't load restaurants for tonight. Please try again.");
  }
}
