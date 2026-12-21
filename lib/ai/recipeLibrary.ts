// Rule-based hostel recipe picker. Used in mock mode and whenever the LLM is
// unavailable or returns invalid JSON. Obeys the same rules as the LLM prompt:
// equipment, diet, most owned items, at most 3 missing items.

import type { Diet, Equipment, Ingredient, Recipe } from "../types";

interface LibIngredient {
  name: string;
  /** Per serving. Number + optional unit, e.g. "1", "10 g". */
  qty: string;
}

interface LibRecipe {
  name: string;
  minutes: number;
  /** Recipe works if the student has ANY of these. "none" = no equipment. */
  equipment: Equipment[];
  diet: Diet;
  ingredients: LibIngredient[];
  steps: string[];
  /** Food searches for the "order in" card, best match first. */
  orderQueries: string[];
}

export const RECIPES: LibRecipe[] = [
  {
    name: "Egg Maggi", minutes: 12, equipment: ["induction"], diet: "egg",
    ingredients: [{ name: "Maggi", qty: "1" }, { name: "Eggs", qty: "2" }, { name: "Onion", qty: "1" }, { name: "Butter", qty: "10 g" }],
    steps: [
      "Melt the butter in a pan on the induction, add chopped onion and sauté for 2 min.",
      "Crack in the eggs, scramble till just set.",
      "Add 1.5 cups water and the tastemaker, bring to a boil.",
      "Add the noodles, cook 2 min, stirring. Serve hot.",
    ],
    orderQueries: ["egg maggi", "egg noodles", "egg roll"],
  },
  {
    name: "Kettle Egg Maggi with butter bread", minutes: 15, equipment: ["kettle"], diet: "egg",
    ingredients: [{ name: "Maggi", qty: "1" }, { name: "Eggs", qty: "2" }, { name: "Bread", qty: "2" }, { name: "Onion", qty: "1" }, { name: "Butter", qty: "10 g" }],
    steps: [
      "Boil the eggs in the kettle for 10 min (switch it on twice), then cool and slice.",
      "Put the noodles and tastemaker in a steel mug, pour fresh boiling water, cover for 4 min.",
      "Stir in finely chopped raw onion and the sliced eggs.",
      "Spread butter on the bread and eat it with the Maggi.",
    ],
    orderQueries: ["egg maggi", "egg noodles", "egg roll"],
  },
  {
    name: "Microwave Egg Maggi", minutes: 8, equipment: ["microwave"], diet: "egg",
    ingredients: [{ name: "Maggi", qty: "1" }, { name: "Eggs", qty: "2" }, { name: "Onion", qty: "1" }, { name: "Butter", qty: "10 g" }],
    steps: [
      "Microwave noodles + 1.5 cups water + tastemaker for 3 min in a large bowl.",
      "Stir in beaten eggs and chopped onion, microwave 1.5 min more.",
      "Top with butter and serve.",
    ],
    orderQueries: ["egg maggi", "egg noodles", "egg roll"],
  },
  {
    name: "Masala Maggi", minutes: 8, equipment: ["kettle", "induction", "microwave"], diet: "veg",
    ingredients: [{ name: "Maggi", qty: "1" }, { name: "Onion", qty: "1" }, { name: "Tomato", qty: "1" }],
    steps: [
      "Chop onion and tomato finely.",
      "Cook noodles with tastemaker (pan, microwave, or soak in boiling kettle water for 4 min).",
      "Mix in the onion and tomato and serve.",
    ],
    orderQueries: ["masala maggi", "veg maggi", "veg noodles"],
  },
  {
    name: "Bread Omelette", minutes: 10, equipment: ["induction"], diet: "egg",
    ingredients: [{ name: "Eggs", qty: "2" }, { name: "Bread", qty: "2" }, { name: "Onion", qty: "1" }, { name: "Butter", qty: "10 g" }, { name: "Green chilli", qty: "1" }],
    steps: [
      "Beat eggs with chopped onion, chilli and a pinch of salt.",
      "Heat butter in the pan, pour the eggs, place bread slices on top.",
      "Flip, fold the omelette over the bread and toast both sides.",
    ],
    orderQueries: ["bread omelette", "egg sandwich", "egg roll"],
  },
  {
    name: "Paneer Bhurji Sandwich", minutes: 15, equipment: ["induction"], diet: "veg",
    ingredients: [{ name: "Paneer", qty: "100 g" }, { name: "Bread", qty: "2" }, { name: "Onion", qty: "1" }, { name: "Tomato", qty: "1" }, { name: "Butter", qty: "10 g" }],
    steps: [
      "Sauté onion and tomato in butter, crumble in the paneer, season.",
      "Stuff between bread slices and toast in the same pan.",
    ],
    orderQueries: ["paneer bhurji sandwich", "paneer sandwich", "paneer roll"],
  },
  {
    name: "Soaked Poha Chaat", minutes: 10, equipment: ["kettle"], diet: "veg",
    ingredients: [{ name: "Poha", qty: "100 g" }, { name: "Onion", qty: "1" }, { name: "Lemon", qty: "1" }, { name: "Salt", qty: "5 g" }],
    steps: [
      "Rinse the poha, then soak in hot kettle water for 2 min and drain.",
      "Mix in chopped onion, salt and a squeeze of lemon.",
    ],
    orderQueries: ["poha", "masala poha"],
  },
  {
    name: "Masala Oats", minutes: 7, equipment: ["kettle", "microwave"], diet: "veg",
    ingredients: [{ name: "Oats", qty: "60 g" }, { name: "Onion", qty: "1" }, { name: "Tomato", qty: "1" }],
    steps: [
      "Pour boiling water over the masala oats (or microwave 2 min).",
      "Stir in chopped onion and tomato, cover 3 min, serve.",
    ],
    orderQueries: ["masala oats", "poha", "veg sandwich"],
  },
  {
    name: "Cheese Tomato Sandwich", minutes: 5, equipment: ["none", "kettle", "induction", "microwave"], diet: "veg",
    ingredients: [{ name: "Bread", qty: "2" }, { name: "Cheese", qty: "2" }, { name: "Tomato", qty: "1" }, { name: "Butter", qty: "10 g" }],
    steps: ["Butter the bread, layer cheese and sliced tomato, close and eat (toast if you have a pan)."],
    orderQueries: ["veg sandwich", "grilled sandwich", "cheese sandwich"],
  },
  {
    name: "Peanut Butter Banana Toast", minutes: 3, equipment: ["none", "kettle", "induction", "microwave"], diet: "veg",
    ingredients: [{ name: "Bread", qty: "2" }, { name: "Peanut butter", qty: "30 g" }, { name: "Banana", qty: "1" }],
    steps: ["Spread peanut butter on bread, top with banana slices."],
    orderQueries: ["veg sandwich", "sandwich"],
  },
  {
    name: "Chicken Sausage Maggi", minutes: 12, equipment: ["induction"], diet: "nonveg",
    ingredients: [{ name: "Maggi", qty: "1" }, { name: "Chicken sausage", qty: "2" }, { name: "Onion", qty: "1" }, { name: "Capsicum", qty: "1" }],
    steps: [
      "Slice sausages, onion and capsicum; sauté in the pan for 3 min.",
      "Add water and tastemaker, boil, add noodles, cook 2 min.",
    ],
    orderQueries: ["chicken maggi", "chicken noodles", "chicken roll"],
  },
];

export function dietAllows(person: Diet, recipe: Diet): boolean {
  if (recipe === "veg") return true;
  if (recipe === "egg") return person === "egg" || person === "nonveg";
  return person === "nonveg";
}

export function equipmentAllows(have: Equipment[], recipe: Equipment[]): boolean {
  if (recipe.includes("none")) return true;
  return recipe.some((e) => have.includes(e));
}

const same = (a: string, b: string) => {
  const norm = (s: string) => s.toLowerCase().trim().replace(/(es|s)$/, "");
  return norm(a) === norm(b);
};

/** Scale "10 g" or "1" by servings. */
export function scaleQty(qty: string, servings: number): string {
  const m = qty.match(/^(\d+(?:\.\d+)?)(.*)$/);
  if (!m) return qty;
  return `${Math.round(Number(m[1]) * servings * 10) / 10}${m[2]}`;
}

export function pickLibraryRecipe(
  owned: Ingredient[],
  equipment: Equipment[],
  diet: Diet,
  servings: number,
): (Recipe & { orderQueries: string[] }) | null {
  const ownedNames = owned.map((o) => o.name);
  const scored = RECIPES.filter((r) => dietAllows(diet, r.diet) && equipmentAllows(equipment, r.equipment))
    .map((r) => {
      const uses = r.ingredients.filter((i) => ownedNames.some((o) => same(o, i.name)));
      const missing = r.ingredients.filter((i) => !ownedNames.some((o) => same(o, i.name)));
      return { r, uses, missing, score: uses.length * 10 - missing.length * 3 };
    })
    .filter((x) => x.missing.length <= 3 && x.uses.length > 0)
    .sort((a, b) => b.score - a.score);

  const best = scored[0];
  if (!best) return null;
  const usedEquipment = best.r.equipment.includes("none")
    ? (["none"] as Equipment[])
    : best.r.equipment.filter((e) => equipment.includes(e));
  return {
    name: best.r.name,
    minutes: best.r.minutes,
    equipment: usedEquipment,
    steps: best.r.steps,
    uses_owned: best.uses.map((u) => ownedNames.find((o) => same(o, u.name)) ?? u.name),
    missing: best.missing.map((m) => ({ name: m.name, quantity: scaleQty(m.qty, servings) })),
    servings,
    orderQueries: best.r.orderQueries,
  };
}
