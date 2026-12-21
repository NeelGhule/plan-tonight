import { NextResponse } from "next/server";
import { z } from "zod";
import { fail, IngredientSchema, PlanInputSchema } from "@/lib/api";
import { plan } from "@/lib/data/service";

const Body = z.object({ input: PlanInputSchema, ingredients: z.array(IngredientSchema).min(1, "Add at least one ingredient.").max(30) });

export async function POST(req: Request) {
  try {
    const { input, ingredients } = Body.parse(await req.json());
    return NextResponse.json(await plan(input, ingredients));
  } catch (e) {
    return fail(e, "We couldn't plan tonight right now. Please try again.");
  }
}
