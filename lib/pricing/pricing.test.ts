import { describe, expect, it } from "vitest";
import dineout from "../../mock/dineout.json";
import type { DineoutRestaurant, MissingItemMatch, PlanInput, PlanResult, Recipe } from "../types";
import { budgetStatus, comparableAmounts, savings } from "./budget";
import { buildCookOption, cookItemsTotal } from "./cookCost";
import { bestValueIndex, estimateGroup } from "./groupEstimate";
import { estimateOrderBill } from "./orderCost";
import { parseQty, pickPack } from "./quantity";

const product = (name: string, price: number, packSize = "1 pc") => ({
  productId: name, spinId: name, skuId: name, name, brand: "x", packSize, price, mrp: price, inStock: true,
});

const recipe: Recipe = {
  name: "Egg Maggi", minutes: 12, equipment: ["induction"], steps: [], servings: 1,
  uses_owned: ["Maggi", "Eggs"], missing: [{ name: "Onion", quantity: "1" }, { name: "Butter", quantity: "10 g" }],
};

describe("cook cost", () => {
  it("counts only missing items; owned items are ₹0", () => {
    const need: MissingItemMatch[] = [
      { need: { name: "Onion", quantity: "1" }, product: product("Onion", 30, "500 g"), qty: 1 },
      { need: { name: "Butter", quantity: "10 g" }, product: product("Butter", 56, "100 g"), qty: 1 },
    ];
    expect(cookItemsTotal(need)).toBe(86);
    const opt = buildCookOption({ recipe, have: ["Maggi", "Eggs", "Bread"], need, deliveryFee: null, source: "mock" });
    expect(opt.itemsTotal).toBe(86);
    expect(opt.total).toBe(86);
  });
  it("multiplies by pack quantity and skips unmatched items", () => {
    const need: MissingItemMatch[] = [
      { need: { name: "Eggs", quantity: "12" }, product: product("Eggs", 48, "6 pcs"), qty: 2 },
      { need: { name: "Saffron", quantity: "1 g" }, product: null, qty: 0 },
    ];
    expect(cookItemsTotal(need)).toBe(96);
  });
  it("adds a known delivery fee to the total but not to itemsTotal", () => {
    const opt = buildCookOption({ recipe, have: [], need: [], deliveryFee: 25, source: "mock" });
    expect(opt.itemsTotal).toBe(0);
    expect(opt.total).toBe(25);
  });
});

describe("pack picking", () => {
  it("parses common pack sizes", () => {
    expect(parseQty("500 g")).toEqual({ value: 500, unit: "g" });
    expect(parseQty("1 kg")).toEqual({ value: 1000, unit: "g" });
    expect(parseQty("4 x 70 g")).toEqual({ value: 280, unit: "g" });
    expect(parseQty("6 pcs")).toEqual({ value: 6, unit: "pcs" });
  });
  it("chooses the smallest pack that covers the need, not the cheapest per kg", () => {
    const packs = [product("Onion 1kg", 55, "1 kg"), product("Onion 500g", 30, "500 g")];
    expect(pickPack(packs, "1", "onion")!.pack.packSize).toBe("500 g");
    expect(pickPack(packs, "700 g", "onion")!.pack.packSize).toBe("1 kg");
  });
  it("buys multiple of the largest pack when none covers", () => {
    const packs = [product("Eggs 6", 48, "6 pcs"), product("Eggs 12", 92, "12 pcs")];
    expect(pickPack(packs, "18", "eggs")).toMatchObject({ qty: 2 });
  });
});

describe("order cost", () => {
  it("sums item, delivery, platform and 5% taxes", () => {
    const b = estimateOrderBill({ price: 139, qty: 1, deliveryFee: 30, platformFee: 13, gstPct: 5 });
    expect(b).toEqual({ itemTotal: 139, deliveryFee: 30, platformFee: 13, taxes: 7, total: 189 });
  });
});

describe("budget badges and savings line", () => {
  it("marks within / over budget correctly", () => {
    expect(budgetStatus(86, 150)).toEqual({ within: true, over: 0 });
    expect(budgetStatus(150, 150)).toEqual({ within: true, over: 0 });
    expect(budgetStatus(189, 150)).toEqual({ within: false, over: 39 });
  });

  const input: PlanInput = { budget: 150, mode: "solo", headcount: 1, vegCount: 0, nonVegCount: 1, equipment: ["induction"], diet: "egg" };
  const plan = {
    cook: { total: 86 }, order: { total: 189 },
    goOut: { teaser: true, bestIndex: 0, estimates: [{ perHead: 320 }] },
  } as unknown as PlanResult;

  it("compares cheapest with next cheapest and ignores the solo go-out teaser", () => {
    const opts = comparableAmounts(plan, input);
    expect(opts.map((o) => o.key)).toEqual(["cook", "order"]);
    const s = savings(opts)!;
    expect(s.cheapest.key).toBe("cook");
    expect(s.saves).toBe(103);
  });

  it("uses per-head amounts in friends mode", () => {
    const friends = { ...input, mode: "friends" as const, headcount: 4 };
    const p = { ...plan, cook: { total: 200 }, order: { total: 800 }, goOut: { teaser: false, bestIndex: 0, estimates: [{ perHead: 320 }] } } as unknown as PlanResult;
    const opts = comparableAmounts(p, friends);
    expect(opts.map((o) => o.amount)).toEqual([50, 200, 320]);
    expect(savings(opts)!.saves).toBe(150);
  });
});

describe("dineout group estimate", () => {
  const restaurants = dineout.restaurants.map((r) => ({ ...r, source: "mock" })) as DineoutRestaurant[];

  it("handles 10 people = 5 veg + 5 non-veg and per-head figures add up to the total", () => {
    for (const r of restaurants) {
      const e = estimateGroup(r, { headcount: 10, vegCount: 5, nonVegCount: 5, budgetPerHead: 400 });
      const mains = e.lines.filter((l) => l.category === "main");
      expect(mains.reduce((s, l) => s + l.qty, 0)).toBe(10);
      expect(mains.filter((l) => l.isVeg).reduce((s, l) => s + l.qty, 0)).toBe(5);
      expect(e.lines.filter((l) => l.category === "starter").reduce((s, l) => s + l.qty, 0)).toBe(4); // ceil(10/3)
      expect(e.lines.find((l) => l.category === "bread_rice")!.qty).toBe(10);
      expect(e.perVegHead! * 5 + e.perNonVegHead! * 5).toBeCloseTo(e.total, 6);
      expect(e.perHead * 10).toBeCloseTo(e.total, 6);
      expect(e.subtotal - e.discount + e.taxes).toBeCloseTo(e.total, 6);
      expect(e.perNonVegHead!).toBeGreaterThan(e.perVegHead!);
    }
  });

  it("adds dessert only when the budget allows", () => {
    const r = restaurants[0];
    const tight = estimateGroup(r, { headcount: 4, vegCount: 2, nonVegCount: 2, budgetPerHead: 100 });
    const loose = estimateGroup(r, { headcount: 4, vegCount: 2, nonVegCount: 2, budgetPerHead: 2000 });
    expect(tight.includesDessert).toBe(false);
    expect(loose.includesDessert).toBe(true);
    expect(loose.lines.find((l) => l.category === "dessert")!.qty).toBe(2);
  });

  it("all-veg group gets no non-veg items", () => {
    const e = estimateGroup(restaurants[0], { headcount: 3, vegCount: 3, nonVegCount: 0, budgetPerHead: 500 });
    expect(e.lines.every((l) => l.isVeg)).toBe(true);
    expect(e.perNonVegHead).toBeNull();
  });

  it("rejects veg + non-veg != headcount", () => {
    expect(() => estimateGroup(restaurants[0], { headcount: 5, vegCount: 2, nonVegCount: 2, budgetPerHead: 300 })).toThrow();
  });

  it("picks the cheapest option that fits the budget per head", () => {
    const es = restaurants.map((r) => estimateGroup(r, { headcount: 5, vegCount: 3, nonVegCount: 2, budgetPerHead: 1000 }));
    const best = bestValueIndex(es);
    expect(es[best].perHead).toBe(Math.min(...es.map((e) => e.perHead)));
  });
});
