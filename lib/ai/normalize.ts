import type { Ingredient } from "../types";

// Map whatever the model (or a student) says to common Indian grocery terms.
const SYNONYMS: [RegExp, string][] = [
  [/\b(instant noodles?|ramen|2[- ]?minute noodles?|maggi( noodles)?|noodle packets?)\b/i, "Maggi"],
  [/\b(yog(h)?urt|curd|dahi)\b/i, "Curd"],
  [/\b(cottage cheese|paneer)\b/i, "Paneer"],
  [/\b(eggs?|anda)\b/i, "Eggs"],
  [/\b(onions?|pyaaz|pyaz)\b/i, "Onion"],
  [/\b(tomato(es)?|tamatar)\b/i, "Tomato"],
  [/\b(potato(es)?|aloo)\b/i, "Potato"],
  [/\b(coriander|cilantro|dhania)\b/i, "Coriander"],
  [/\b(green chill(i|y|ies)|chil(l)?i(es)?|mirchi)\b/i, "Green chilli"],
  [/\b(bell pepper|capsicum|shimla mirch)\b/i, "Capsicum"],
  [/\b(peanut butter)\b/i, "Peanut butter"],
  [/\b(butter|makhan)\b/i, "Butter"],
  [/\b(bread|loaf|pav)\b/i, "Bread"],
  [/\b(milk|doodh)\b/i, "Milk"],
  [/\b(flattened rice|poha)\b/i, "Poha"],
  [/\b(oats|oatmeal)\b/i, "Oats"],
  [/\b(cheese( slices?)?)\b/i, "Cheese"],
  [/\b(ketchup|tomato sauce)\b/i, "Ketchup"],
  [/\b(bananas?|kela)\b/i, "Banana"],
  [/\b(lemons?|lime|nimbu)\b/i, "Lemon"],
  [/\b(peas|matar)\b/i, "Peas"],
  [/\b(sausages?)\b/i, "Chicken sausage"],
  [/\b(salt|namak)\b/i, "Salt"],
];

export function normalizeName(raw: string): string {
  const s = raw.trim();
  for (const [re, name] of SYNONYMS) if (re.test(s)) return name;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Normalise names and merge duplicates (keep highest confidence). */
export function normalizeIngredients(items: Ingredient[]): Ingredient[] {
  const out = new Map<string, Ingredient>();
  for (const it of items) {
    if (!it.name?.trim()) continue;
    const name = normalizeName(it.name);
    const prev = out.get(name.toLowerCase());
    if (!prev || (it.confidence ?? 0) > (prev.confidence ?? 0)) {
      out.set(name.toLowerCase(), { ...it, name });
    }
  }
  return [...out.values()];
}

/** "Maggi, 2 eggs, bread" → ingredients. Used for the text-box fallback. */
export function parseTypedIngredients(text: string): Ingredient[] {
  const parts = text
    .split(/,|\n|\band\b|\+|;/i)
    .map((p) => p.trim())
    .filter(Boolean);
  return normalizeIngredients(
    parts.map((p) => {
      const m = p.match(/^(\d+(?:\.\d+)?\s*(?:g|kg|ml|l|pcs?|packets?|slices?)?)\s+(.*)$/i);
      return {
        name: m ? m[2] : p,
        quantity_estimate: m ? m[1] : "some",
        confidence: null,
      };
    }),
  );
}
