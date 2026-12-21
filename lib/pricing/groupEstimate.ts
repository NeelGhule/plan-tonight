import type { DineoutMenuItem, DineoutRestaurant, GroupEstimate, GroupLine } from "../types";

/** Labelled assumption: 5% GST on restaurant food bills. */
export const DINE_GST_PCT = 5;

export interface GroupInput {
  headcount: number;
  vegCount: number;
  nonVegCount: number;
  budgetPerHead: number;
}

const byPrice = (a: DineoutMenuItem, b: DineoutMenuItem) => a.price - b.price;

/**
 * Auto-build a sensible group order and split it fairly:
 *  - 1 main per person (veg mains for veg people, non-veg for non-veg people)
 *  - 1 shared starter per 3 people (rounded up), veg/non-veg in proportion
 *  - 1 bread/rice portion per person
 *  - 1 dessert per 2 people, only if it still fits the per-head budget
 * Subtotal → minus Dineout discount → plus GST → total → per head.
 * Each person's share is tracked, so per-veg-head × veg + per-non-veg-head ×
 * non-veg always equals the total exactly.
 */
export function estimateGroup(r: DineoutRestaurant, g: GroupInput): GroupEstimate {
  if (g.vegCount + g.nonVegCount !== g.headcount) {
    throw new Error("veg + non-veg must equal headcount");
  }
  if (g.headcount < 1) throw new Error("headcount must be at least 1");

  const H = g.headcount;
  const cat = (c: DineoutMenuItem["category"], veg?: boolean) =>
    r.menu.filter((m) => m.category === c && (veg === undefined || m.isVeg === veg)).sort(byPrice);

  const vegMains = cat("main", true);
  const nonVegMains = cat("main", false).length ? cat("main", false) : vegMains;
  const vegStarters = cat("starter", true);
  const nonVegStartersList = cat("starter", false);
  const breads = cat("bread_rice");
  const desserts = cat("dessert");

  // shares[i] = what person i owes before discount/tax. Veg people first.
  const shares: number[] = new Array(H).fill(0);
  const isVegPerson = (i: number) => i < g.vegCount;
  const counts = new Map<string, { item: DineoutMenuItem; qty: number }>();
  const add = (item: DineoutMenuItem, qty = 1) => {
    const c = counts.get(item.name);
    if (c) c.qty += qty;
    else counts.set(item.name, { item, qty });
  };

  // Mains: rotate through the 2 cheapest of each kind for a bit of variety.
  for (let i = 0; i < H; i++) {
    const pool = isVegPerson(i) ? vegMains : nonVegMains;
    if (pool.length === 0) continue;
    const item = pool[i % Math.min(2, pool.length)];
    add(item);
    shares[i] += item.price;
  }

  // Starters: veg starters are shared by everyone, non-veg only by non-veg people.
  const nStarters = Math.ceil(H / 3);
  let nNonVegStarters = g.nonVegCount > 0 && nonVegStartersList.length ? Math.round((nStarters * g.nonVegCount) / H) : 0;
  if (g.vegCount > 0 && nStarters - nNonVegStarters < 1) nNonVegStarters = nStarters - 1;
  const nVegStarters = nStarters - nNonVegStarters;
  if (vegStarters.length && nVegStarters > 0) {
    const item = vegStarters[0];
    add(item, nVegStarters);
    for (let i = 0; i < H; i++) shares[i] += (item.price * nVegStarters) / H;
  }
  if (nNonVegStarters > 0) {
    const item = nonVegStartersList[0];
    add(item, nNonVegStarters);
    for (let i = g.vegCount; i < H; i++) shares[i] += (item.price * nNonVegStarters) / g.nonVegCount;
  }

  // Bread/rice: one portion per person, shared equally.
  if (breads.length) {
    const item = breads[0];
    add(item, H);
    for (let i = 0; i < H; i++) shares[i] += item.price;
  }

  const factor = (1 - r.discountPct / 100) * (1 + DINE_GST_PCT / 100);
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

  // Dessert only if the per-head cost with dessert still fits the budget.
  let includesDessert = false;
  if (desserts.length) {
    const item = desserts[0];
    const nDess = Math.ceil(H / 2);
    const withDessertPerHead = ((sum(shares) + item.price * nDess) * factor) / H;
    if (withDessertPerHead <= g.budgetPerHead) {
      includesDessert = true;
      add(item, nDess);
      for (let i = 0; i < H; i++) shares[i] += (item.price * nDess) / H;
    }
  }

  const subtotal = sum(shares);
  const discount = (subtotal * r.discountPct) / 100;
  const taxes = ((subtotal - discount) * DINE_GST_PCT) / 100;
  const total = subtotal - discount + taxes;
  const finalShares = shares.map((s) => s * factor);
  const vegShares = finalShares.slice(0, g.vegCount);
  const nonVegShares = finalShares.slice(g.vegCount);

  const lines: GroupLine[] = [...counts.values()].map(({ item, qty }) => ({
    name: item.name,
    category: item.category,
    isVeg: item.isVeg,
    qty,
    unitPrice: item.price,
    lineTotal: item.price * qty,
  }));
  const order = ["starter", "main", "bread_rice", "dessert"];
  lines.sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category));

  const perHead = total / H;
  return {
    restaurant: r,
    lines,
    includesDessert,
    subtotal,
    discount,
    taxes,
    total,
    perHead,
    perVegHead: g.vegCount > 0 ? sum(vegShares) / g.vegCount : null,
    perNonVegHead: g.nonVegCount > 0 ? sum(nonVegShares) / g.nonVegCount : null,
    fitsBudget: Math.round(perHead) <= g.budgetPerHead,
  };
}

/** Index of the cheapest option that fits the budget per head; else the cheapest overall. */
export function bestValueIndex(estimates: GroupEstimate[]): number {
  if (estimates.length === 0) return -1;
  const idx = estimates.map((e, i) => ({ e, i }));
  const fitting = idx.filter((x) => x.e.fitsBudget);
  const pool = fitting.length ? fitting : idx;
  return pool.sort((a, b) => a.e.perHead - b.e.perHead)[0].i;
}
