import { z } from "zod";
import { llmAvailable } from "../config";
import type { Diet, Equipment, Ingredient, Recipe } from "../types";
import { callLLM, extractJson } from "./llm";
import { dietAllows, equipmentAllows, pickLibraryRecipe } from "./recipeLibrary";

const EquipmentEnum = z.enum(["kettle", "induction", "microwave", "none"]);

export const RecipeSchema = z.object({
  name: z.string().min(1),
  minutes: z.number().int().positive().max(120),
  equipment: z.array(EquipmentEnum).min(1),
  steps: z.array(z.string()).min(1),
  uses_owned: z.array(z.string()),
  missing: z.array(z.object({ name: z.string().min(1), quantity: z.string() })).max(3),
  order_queries: z.array(z.string()).min(1).max(4).optional(),
});

export type RecipeWithQueries = Recipe & { orderQueries: string[] };

const EQUIPMENT_RULES = `Equipment rules:
- kettle: ONLY boiling water and soaking/steeping (instant noodles in a mug, boiled eggs, soaked poha, oats). NO frying, NO pan.
- induction: one single pan allowed (sauté, boil, fry, toast).
- microwave: microwave-safe bowl only.
- none: no cooking at all (assembly only: sandwiches, chaat).`;

function buildPrompt(owned: Ingredient[], equipment: Equipment[], diet: Diet, servings: number) {
  const dietText = diet === "veg" ? "vegetarian (no egg, no meat)" : diet === "egg" ? "eggetarian (eggs OK, no meat/fish)" : "non-vegetarian OK";
  return `A student in an Indian college hostel wants dinner.
They have: ${owned.map((o) => `${o.name} (${o.quantity_estimate})`).join(", ")}.
Cooking setup available: ${equipment.join(", ")}.
Diet: ${dietText}.
Servings: ${servings} (hostel-sized portions).

${EQUIPMENT_RULES}

Suggest ONE simple recipe that uses as many owned items as possible and needs AT MOST 3 missing items (fewer is better; salt/water/tastemaker don't count).
Use common Indian grocery names for missing items (e.g. "Onion", "Butter", "Curd", "Green chilli") and give quantities with units for ${servings} serving(s), e.g. "1", "10 g", "200 ml".
Also give order_queries: 2-3 Swiggy Food search terms for the same dish or the closest restaurant equivalent (e.g. "egg maggi", then "egg noodles", "egg roll").

Return ONLY JSON:
{"name": string, "minutes": number, "equipment": [one or more of ${equipment.map((e) => `"${e}"`).join(", ")}], "steps": [string], "uses_owned": [string], "missing": [{"name": string, "quantity": string}], "order_queries": [string]}`;
}

/** LLM recipe with strict validation; falls back to the rule-based library. */
export async function suggestRecipe(
  owned: Ingredient[],
  equipment: Equipment[],
  diet: Diet,
  servings: number,
  forceMock: boolean,
): Promise<{ recipe: RecipeWithQueries | null; source: "live" | "mock" }> {
  if (!forceMock && llmAvailable()) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const text = await callLLM({
          system: "You are a practical hostel cooking assistant. You reply with strict JSON only.",
          prompt: buildPrompt(owned, equipment, diet, servings) + (attempt ? "\n\nYour previous reply was invalid. JSON only." : ""),
        });
        const parsed = RecipeSchema.safeParse(extractJson(text));
        if (!parsed.success) {
          console.warn("[recipe] invalid output", parsed.error.issues.slice(0, 2));
          continue;
        }
        const r = parsed.data;
        // Enforce equipment rule in code too: only equipment the student has.
        const eq = r.equipment.filter((e) => e === "none" || equipment.includes(e));
        if (eq.length === 0 || !equipmentAllows(equipment, eq)) {
          console.warn("[recipe] model used equipment the student doesn't have", r.equipment);
          continue;
        }
        return {
          recipe: {
            name: r.name, minutes: r.minutes, equipment: eq, steps: r.steps,
            uses_owned: r.uses_owned, missing: r.missing, servings,
            orderQueries: r.order_queries ?? [r.name],
          },
          source: "live",
        };
      } catch (e) {
        console.warn("[recipe] attempt", attempt + 1, "failed:", (e as Error).message);
      }
    }
  }
  return { recipe: pickLibraryRecipe(owned, equipment, diet, servings), source: "mock" };
}

export { dietAllows };
