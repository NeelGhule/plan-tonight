import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { BlockedToolError } from "./mcp/allowlist";

export const PlanInputSchema = z
  .object({
    budget: z.number().min(0).max(100000),
    mode: z.enum(["solo", "friends"]),
    headcount: z.number().int().min(1).max(30),
    vegCount: z.number().int().min(0),
    nonVegCount: z.number().int().min(0),
    equipment: z.array(z.enum(["kettle", "induction", "microwave", "none"])).min(1),
    diet: z.enum(["veg", "nonveg", "egg"]),
  })
  .refine((v) => v.mode === "solo" || v.vegCount + v.nonVegCount === v.headcount, {
    message: "Veg + non-veg must add up to the headcount.",
  });

export const IngredientSchema = z.object({
  name: z.string().min(1).max(60),
  quantity_estimate: z.string().max(60),
  confidence: z.number().min(0).max(1).nullable(),
});

/** Friendly JSON error. Never sends stack traces to the browser. */
export function fail(e: unknown, fallbackMsg = "Something went wrong. Please try again.") {
  if (e instanceof z.ZodError) {
    return NextResponse.json({ error: e.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }
  if (e instanceof BlockedToolError) {
    console.error(e.message);
    return NextResponse.json({ error: "That action isn't allowed. Finish checkout in the Swiggy app." }, { status: 403 });
  }
  console.error("[api]", e);
  return NextResponse.json({ error: fallbackMsg }, { status: 500 });
}
