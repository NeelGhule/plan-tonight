import { z } from "zod";
import { llmAvailable } from "../config";
import type { Ingredient } from "../types";
import { callLLM, extractJson, type LlmImage } from "./llm";
import { normalizeIngredients } from "./normalize";

export const IngredientListSchema = z.array(
  z.object({
    name: z.string().min(1),
    quantity_estimate: z.string(),
    confidence: z.number().min(0).max(1),
  }),
);

const SYSTEM = `You identify food ingredients in a photo taken in an Indian college hostel room.
Return ONLY a JSON array, no prose: [{"name": string, "quantity_estimate": string, "confidence": number between 0 and 1}].
Use common Indian grocery terms: "Maggi" for instant noodles, "Curd" not yogurt, "Paneer" not cottage cheese, "Eggs", "Bread", "Onion".
Only list edible ingredients or packaged foods. If unsure, include the item with a low confidence. If nothing edible is visible, return [].`;

/** The demo photo result, used in mock mode (no LLM key needed). */
export const DEMO_DETECTION: Ingredient[] = [
  { name: "Maggi", quantity_estimate: "1 packet", confidence: 0.97 },
  { name: "Eggs", quantity_estimate: "2", confidence: 0.93 },
  { name: "Bread", quantity_estimate: "half loaf", confidence: 0.88 },
];

export type DetectResult = { ok: true; items: Ingredient[]; source: "live" | "mock" } | { ok: false; error: string };

export async function detectIngredients(image: LlmImage, forceMock: boolean): Promise<DetectResult> {
  if (forceMock || !llmAvailable()) {
    return { ok: true, items: DEMO_DETECTION, source: "mock" };
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const text = await callLLM({
        system: SYSTEM,
        prompt:
          attempt === 0
            ? "List the ingredients you can see."
            : "Your previous reply was not valid. Reply with ONLY the JSON array described, nothing else.",
        image,
      });
      const raw = extractJson(text);
      // OpenAI json_object mode wraps arrays in an object; accept {items:[...]} too.
      const arr = Array.isArray(raw) ? raw : (raw as { items?: unknown; ingredients?: unknown }).items ?? (raw as { ingredients?: unknown }).ingredients;
      const parsed = IngredientListSchema.safeParse(arr);
      if (parsed.success) return { ok: true, items: normalizeIngredients(parsed.data), source: "live" };
      console.warn("[detect] invalid model output, attempt", attempt + 1, parsed.error.issues.slice(0, 2));
    } catch (e) {
      console.warn("[detect] attempt", attempt + 1, "failed:", (e as Error).message);
    }
  }
  return { ok: false, error: "We couldn't read that photo. Type what you have instead." };
}
