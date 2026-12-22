import "server-only";
import type { CartView } from "../types";
import { getAddress } from "./address";
import { callTool } from "./client";

export interface LiveDish {
  menuItemId: string;
  name: string;
  price: number;
  isVeg: boolean;
  restaurantId: string;
  restaurantName: string;
  area: string;
  etaMinutes: number | null;
  open: boolean;
}

interface MenuItem {
  name: string;
  price?: number;
  isVeg?: boolean;
  menu_item_id?: string;
  inStock?: boolean;
  restaurant_id?: string;
  restaurant_name?: string;
}
interface Restaurant {
  id?: string;
  name: string;
  areaName?: string;
  deliveryTimeMinutes?: number;
  deliveryTimeRange?: string;
  availabilityStatus?: string;
}

const etaOf = (r?: Restaurant): number | null => {
  if (!r) return null;
  if (typeof r.deliveryTimeMinutes === "number") return r.deliveryTimeMinutes;
  const m = r.deliveryTimeRange?.match(/(\d+)\D+(\d+)?/);
  return m ? Number(m[2] ?? m[1]) : null;
};

/** search_menu for dishes, joined with search_restaurants for ETA/open status. */
export async function searchDishes(query: string, vegOnly: boolean): Promise<LiveDish[]> {
  const addr = await getAddress();
  const menu = await callTool<{ items?: MenuItem[] }>("food", "search_menu", {
    query,
    addressId: addr.id,
    ...(vegOnly ? { vegFilter: 1 } : {}),
  });
  const rest = await callTool<{ restaurants?: Restaurant[] }>("food", "search_restaurants", { query, addressId: addr.id });
  const byId = new Map((rest.restaurants ?? []).filter((r) => r.id).map((r) => [r.id!, r]));
  return (menu.items ?? [])
    .filter((i) => i.menu_item_id && i.restaurant_id && i.inStock !== false && typeof i.price === "number")
    .map((i) => {
      const r = byId.get(i.restaurant_id!);
      return {
        menuItemId: i.menu_item_id!,
        name: i.name,
        price: i.price!,
        isVeg: !!i.isVeg,
        restaurantId: i.restaurant_id!,
        restaurantName: i.restaurant_name ?? r?.name ?? "Restaurant",
        area: r?.areaName ?? "",
        etaMinutes: etaOf(r),
        open: !r || !r.availabilityStatus || r.availabilityStatus === "OPEN",
      };
    });
}

interface FoodCart {
  restaurant?: { id?: string | number; name?: string };
  items?: { menu_item_id?: string | number; name: string; quantity: number; total?: number; final_price?: number; subtotal?: number }[];
  pricing?: { item_total?: number; delivery_charge?: number; taxes_and_charges?: number; to_pay?: number; [k: string]: unknown };
}

/**
 * update_food_cart, then get_food_cart (Swiggy docs: the displayed cart is
 * get_food_cart's). A different restaurant replaces the whole Food cart.
 */
export async function buildCart(args: { restaurantId: string; restaurantName: string; menuItemId: string; quantity: number }): Promise<CartView> {
  const addr = await getAddress();
  const read = async () => {
    const raw = await callTool<FoodCart & { data?: FoodCart }>("food", "get_food_cart", { addressId: addr.id });
    return raw.data ?? raw; // docs show data.data nesting
  };
  // Live testing showed update_food_cart ADDS to an item's quantity (1 → 2 → 3 on repeated taps).
  // So read the cart first and only add if this dish isn't already in it from this restaurant.
  const before = await read().catch(() => null);
  const sameRestaurant = before && String(before.restaurant?.id ?? "") === String(args.restaurantId);
  const already = sameRestaurant ? before.items?.find((i) => String(i.menu_item_id ?? "") === String(args.menuItemId)) : undefined;
  const warnings: string[] = [];
  if (already) {
    warnings.push(`This dish was already in your Swiggy cart (× ${already.quantity}), so we didn't add it again. Change the quantity in the Swiggy app.`);
  } else {
    await callTool("food", "update_food_cart", {
      restaurantId: args.restaurantId,
      restaurantName: args.restaurantName,
      addressId: addr.id,
      cartItems: [{ menu_item_id: args.menuItemId, quantity: args.quantity }],
    });
  }
  const cart: FoodCart = await read();
  const p = cart.pricing ?? {};
  const bill: { label: string; value: string }[] = [];
  const rupee = (n: unknown) => `₹${Math.round(Number(n))}`;
  if (p.item_total !== undefined) bill.push({ label: "Item total", value: rupee(p.item_total) });
  if (p.delivery_charge !== undefined) bill.push({ label: "Delivery fee", value: rupee(p.delivery_charge) });
  if (p.taxes_and_charges !== undefined) bill.push({ label: "Taxes & charges", value: rupee(p.taxes_and_charges) });
  if (p.to_pay !== undefined) bill.push({ label: "To pay", value: rupee(p.to_pay) });
  return {
    kind: "food",
    title: cart.restaurant?.name ?? args.restaurantName,
    items: (cart.items ?? []).map((i) => ({ name: i.name, qty: i.quantity, price: Number(i.final_price ?? i.total ?? i.subtotal ?? 0) })),
    bill,
    total: p.to_pay !== undefined ? Number(p.to_pay) : null,
    source: "live",
    warnings,
  };
}
