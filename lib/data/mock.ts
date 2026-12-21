// MOCK implementations. Same return types as live Swiggy MCP wrappers.
import dineoutData from "../../mock/dineout.json";
import foodData from "../../mock/food.json";
import imData from "../../mock/instamart.json";
import { estimateOrderBill } from "../pricing/orderCost";
import type { CartView, DineoutRestaurant, GroceryProduct } from "../types";
import type { LiveDish } from "../mcp/food";

export function mockSearchProducts(query: string): GroceryProduct[] {
  const q = query.toLowerCase().trim();
  const sing = q.replace(/(es|s)$/, "");
  return imData.products
    .filter((p) => p.tags.some((t) => t === q || t === sing || t.replace(/(es|s)$/, "") === sing) || p.name.toLowerCase().includes(sing))
    .map((p) => ({
      productId: p.productId,
      spinId: `mock-spin-${p.productId}`,
      skuId: `mock-sku-${p.productId}`,
      name: p.name,
      brand: p.brand,
      packSize: p.packSize,
      price: p.price,
      mrp: p.mrp,
      inStock: true,
    }));
}

export function mockSearchDishes(query: string, vegOnly: boolean): LiveDish[] {
  const q = query.toLowerCase().trim();
  const out: LiveDish[] = [];
  for (const r of foodData.restaurants) {
    for (const m of r.menu) {
      if (vegOnly && !m.isVeg) continue;
      if (!m.tags.includes(q) && m.name.toLowerCase() !== q) continue;
      out.push({
        menuItemId: m.menuItemId, name: m.name, price: m.price, isVeg: m.isVeg,
        restaurantId: r.id, restaurantName: r.name, area: r.area, etaMinutes: r.etaMinutes, open: r.open,
      });
    }
  }
  return out;
}

export function mockFoodFees(restaurantId: string) {
  const r = foodData.restaurants.find((x) => x.id === restaurantId);
  return { deliveryFee: r?.deliveryFee ?? 30, platformFee: foodData.platformFee, gstPct: foodData.gstPct };
}

export function mockDineoutRestaurants(): DineoutRestaurant[] {
  return dineoutData.restaurants.map((r) => ({ ...r, source: "mock" as const })) as DineoutRestaurant[];
}

export function mockDineoutMenuFor(index: number) {
  const list = dineoutData.restaurants;
  const r = list[index % list.length];
  return { menu: r.menu as DineoutRestaurant["menu"], discountPct: r.discountPct, slots: r.slots };
}

const rupee = (n: number) => `₹${Math.round(n)}`;

export function mockInstamartCart(items: { productId: string; quantity: number }[]): CartView {
  const lines = items
    .map((i) => {
      const p = imData.products.find((x) => x.productId === i.productId || `mock-spin-${x.productId}` === i.productId);
      return p ? { name: `${p.name} · ${p.packSize}`, qty: i.quantity, price: p.price } : null;
    })
    .filter((x): x is { name: string; qty: number; price: number } => !!x);
  const itemTotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const delivery = itemTotal >= imData.freeDeliveryAbove ? 0 : imData.deliveryFee;
  const total = itemTotal + imData.handlingFee + delivery;
  return {
    kind: "instamart",
    title: "Instamart cart",
    items: lines,
    bill: [
      { label: "Item total", value: rupee(itemTotal) },
      { label: "Handling fee", value: rupee(imData.handlingFee) },
      { label: "Delivery fee", value: delivery ? rupee(delivery) : "FREE" },
      { label: "To pay", value: rupee(total) },
    ],
    total,
    source: "mock",
    warnings: [],
  };
}

export function mockFoodCart(args: { restaurantId: string; menuItemId: string; quantity: number }): CartView {
  const r = foodData.restaurants.find((x) => x.id === args.restaurantId);
  const m = r?.menu.find((x) => x.menuItemId === args.menuItemId);
  if (!r || !m) throw new Error("That dish isn't available any more.");
  const fees = mockFoodFees(r.id);
  const b = estimateOrderBill({ price: m.price, qty: args.quantity, ...fees });
  return {
    kind: "food",
    title: r.name,
    items: [{ name: m.name, qty: args.quantity, price: m.price }],
    bill: [
      { label: "Item total", value: rupee(b.itemTotal) },
      { label: "Delivery fee", value: rupee(b.deliveryFee) },
      { label: "Platform fee", value: rupee(b.platformFee) },
      { label: "GST & restaurant charges", value: rupee(b.taxes) },
      { label: "To pay", value: rupee(b.total) },
    ],
    total: b.total,
    source: "mock",
    warnings: [],
  };
}
