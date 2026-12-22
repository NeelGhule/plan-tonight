import "server-only";
import { suggestRecipe } from "../ai/suggestRecipe";
import { config } from "../config";
import * as dineoutLive from "../mcp/dineout";
import * as foodLive from "../mcp/food";
import type { LiveDish } from "../mcp/food";
import * as imLive from "../mcp/instamart";
import { isRateLimited } from "../mcp/client";
import { buildCookOption } from "../pricing/cookCost";
import { bestValueIndex, estimateGroup } from "../pricing/groupEstimate";
import { estimateOrderBill } from "../pricing/orderCost";
import { pickPack } from "../pricing/quantity";
import type {
  CartView, Diet, DineoutRestaurant, GoOutOption, Ingredient, MissingItemMatch, OrderOption, PlanInput, PlanResult, Source,
} from "../types";
import * as mock from "./mock";

/** Live call with per-call fallback to mock, so a recording never breaks. */
async function withFallback<T>(label: string, live: () => Promise<T>, fallback: () => T): Promise<{ value: T; source: Source }> {
  if (config.useMock) return { value: fallback(), source: "mock" };
  try {
    return { value: await live(), source: "live" };
  } catch (e) {
    console.warn(`[fallback→mock] ${label}: ${(e as Error).message}`);
    return { value: fallback(), source: "mock" };
  }
}

const NON_EGG_MEAT = /chicken|mutton|fish|prawn|keema|meat|lamb|pork|beef/i;
function dietOk(d: LiveDish, diet: Diet) {
  if (diet === "veg") return d.isVeg;
  if (diet === "egg") return d.isVeg || !NON_EGG_MEAT.test(d.name);
  return true;
}

const MAX_ETA = 45;
const EST_DELIVERY = 30; // used only when the real bill isn't known yet (labelled "estimated")
const EST_PLATFORM = 13;
const EST_GST = 5;

async function findOrderIn(queries: string[], diet: Diet, qty: number, recipeName: string): Promise<OrderOption | null> {
  for (let qi = 0; qi < queries.length; qi++) {
    const q = queries[qi];
    const { value: dishes, source } = await withFallback(
      `food search "${q}"`,
      () => foodLive.searchDishes(q, diet === "veg"),
      () => mock.mockSearchDishes(q, diet === "veg"),
    );
    const ok = dishes.filter((d) => d.open && dietOk(d, diet) && (d.etaMinutes === null || d.etaMinutes < MAX_ETA));
    if (ok.length === 0) continue;
    const priced = ok.map((d) => {
      const fees = source === "mock" ? mock.mockFoodFees(d.restaurantId) : { deliveryFee: EST_DELIVERY, platformFee: EST_PLATFORM, gstPct: EST_GST };
      return { d, bill: estimateOrderBill({ price: d.price, qty, ...fees }) };
    });
    // Cheapest restaurant (by total) with ETA under 45 min; known ETAs win ties.
    priced.sort((a, b) => a.bill.total - b.bill.total || (a.d.etaMinutes ?? 99) - (b.d.etaMinutes ?? 99));
    const { d, bill } = priced[0];
    return {
      restaurant: { id: d.restaurantId, name: d.restaurantName, area: d.area },
      dish: { menuItemId: d.menuItemId, name: d.name, price: d.price, isVeg: d.isVeg },
      qty,
      ...bill,
      estimated: { deliveryFee: true, platformFee: true, taxes: true },
      etaMinutes: d.etaMinutes ?? 40,
      isSubstitute: qi > 0 && d.name.toLowerCase() !== recipeName.toLowerCase(),
      source,
    };
  }
  return null;
}

async function dineoutRestaurants(headcount: number): Promise<DineoutRestaurant[]> {
  const { value } = await withFallback(
    "dineout search",
    async () => {
      const found = await dineoutLive.searchRestaurants("dinner");
      if (found.length === 0) throw new Error("no Dineout restaurants returned");
      const top = found.slice(0, 3);
      const out: DineoutRestaurant[] = [];
      for (let i = 0; i < top.length; i++) {
        const r = top[i];
        const m = mock.mockDineoutMenuFor(i); // menus + discount are always mock (not exposed by MCP)
        const slots = await dineoutLive.getSlots(r.id, headcount).catch((e) => {
          console.warn("[fallback→mock] dineout slots:", e.message);
          return m.slots;
        });
        out.push({
          id: r.id, name: r.name, area: r.area, distanceKm: r.distanceKm ?? 0, cuisine: r.cuisine,
          discountPct: m.discountPct, slots: slots.length ? slots : m.slots, menu: m.menu, source: "live",
        });
      }
      return out;
    },
    () => mock.mockDineoutRestaurants(),
  );
  return value;
}

export async function goOutOptions(g: { headcount: number; vegCount: number; nonVegCount: number; budgetPerHead: number }, teaser = false): Promise<GoOutOption> {
  const restaurants = await dineoutRestaurants(g.headcount);
  const estimates = restaurants.map((r) => estimateGroup(r, g));
  return { estimates, bestIndex: bestValueIndex(estimates), headcount: g.headcount, teaser };
}

export async function plan(input: PlanInput, owned: Ingredient[]): Promise<PlanResult> {
  const notes: string[] = [];
  const friends = input.mode === "friends";
  const servings = friends ? input.headcount : 1;
  // A shared meal must work for everyone: any veg friend makes it veg.
  let diet = input.diet;
  if (friends && input.vegCount > 0 && diet !== "veg") {
    diet = "veg";
    notes.push("Cook and order-in are kept vegetarian because some friends are veg.");
  }

  const { recipe, source: recipeSource } = await suggestRecipe(owned, input.equipment, diet, servings, config.useMockAi);

  let cook: PlanResult["cook"] = null;
  if (recipe) {
    const need: MissingItemMatch[] = [];
    let groceriesSource: Source = config.useMock ? "mock" : "live";
    for (const m of recipe.missing) {
      const { value: products, source } = await withFallback(
        `instamart search "${m.name}"`,
        () => imLive.searchProducts(m.name),
        () => mock.mockSearchProducts(m.name),
      );
      if (source === "mock") groceriesSource = "mock";
      const pick = pickPack(products, m.quantity, m.name);
      need.push({ need: m, product: pick?.pack ?? null, qty: pick?.qty ?? 0 });
      if (!pick) {
        notes.push(
          products.length > 0
            ? `"${m.name}" is out of stock on Instamart near you right now.`
            : `Couldn't find "${m.name}" on Instamart.`,
        );
      }
    }
    cook = buildCookOption({
      recipe,
      have: owned.map((o) => o.name),
      need,
      deliveryFee: null, // only known once the real cart is built
      source: recipeSource === "live" && groceriesSource === "live" ? "live" : groceriesSource,
    });
  } else {
    notes.push("No hostel recipe fits that setup with 3 or fewer missing items. Try adding an ingredient or another appliance.");
  }

  const queries = recipe && "orderQueries" in recipe ? recipe.orderQueries : ["maggi", "sandwich", "roll"];
  const order = await findOrderIn(queries, diet, servings, recipe?.name ?? "");
  if (!order) notes.push("No nearby restaurant delivers a similar dish in under 45 minutes right now.");

  const goOut = friends
    ? await goOutOptions({ headcount: input.headcount, vegCount: input.vegCount, nonVegCount: input.nonVegCount, budgetPerHead: input.budget })
    : await goOutOptions(
        input.diet === "veg"
          ? { headcount: 5, vegCount: 5, nonVegCount: 0, budgetPerHead: input.budget }
          : { headcount: 5, vegCount: 3, nonVegCount: 2, budgetPerHead: input.budget },
        true,
      );

  if (!config.useMock && isRateLimited()) {
    notes.unshift("Swiggy is limiting requests right now (too many in a short time), so these are sample prices. Wait a couple of minutes, then plan again for live prices.");
  }
  return { cook, order, goOut, notes };
}

export async function buildInstamartCart(items: { productId: string; spinId: string; skuId: string; quantity: number }[]): Promise<CartView> {
  const fromMock = items.some((i) => i.spinId.startsWith("mock-"));
  const { value } = await withFallback(
    "instamart cart",
    async () => {
      if (fromMock) throw new Error("items came from mock search, can't add to a real cart");
      return imLive.buildCart(items.map(({ spinId, skuId, quantity }) => ({ spinId, skuId, quantity })));
    },
    () => mock.mockInstamartCart(items.map((i) => ({ productId: i.productId, quantity: i.quantity }))),
  );
  if (!config.useMock && value.source === "mock") value.warnings.push(
      isRateLimited()
        ? "Swiggy is limiting requests right now (too many in a short time), so this is a demo cart. Wait a couple of minutes, then plan again and rebuild."
        : "Couldn't reach Swiggy just now, so this is a demo cart.",
    );
  return value;
}

export async function buildFoodCart(args: { restaurantId: string; restaurantName: string; menuItemId: string; quantity: number }): Promise<CartView> {
  const { value } = await withFallback(
    "food cart",
    async () => {
      if (args.restaurantId.startsWith("fd-")) throw new Error("dish came from mock search, can't add to a real cart");
      return foodLive.buildCart(args);
    },
    () => mock.mockFoodCart(args),
  );
  if (!config.useMock && value.source === "mock") value.warnings.push(
      isRateLimited()
        ? "Swiggy is limiting requests right now (too many in a short time), so this is a demo cart. Wait a couple of minutes, then plan again and rebuild."
        : "Couldn't reach Swiggy just now, so this is a demo cart.",
    );
  return value;
}
