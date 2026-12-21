import type { CookOption, MissingItemMatch, Recipe, Source } from "../types";

/** Cook cost counts ONLY the missing items. Items the student already owns are ₹0. */
export function cookItemsTotal(need: MissingItemMatch[]): number {
  return need.reduce((sum, m) => sum + (m.product ? m.product.price * m.qty : 0), 0);
}

export function buildCookOption(args: {
  recipe: Recipe;
  have: string[];
  need: MissingItemMatch[];
  deliveryFee: number | null;
  source: Source;
}): CookOption {
  const itemsTotal = cookItemsTotal(args.need);
  return {
    ...args,
    itemsTotal,
    total: itemsTotal + (args.deliveryFee ?? 0),
  };
}
