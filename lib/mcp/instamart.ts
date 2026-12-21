import "server-only";
import type { CartView, GroceryProduct } from "../types";
import { getAddress } from "./address";
import { callTool } from "./client";

interface Variation {
  spinId: string;
  skuId: string;
  quantityDescription?: string;
  displayName?: string;
  brandName?: string;
  price?: { mrp?: number | string; offerPrice?: number | string };
  isInStockAndAvailable?: boolean;
}
interface Product {
  displayName: string;
  brand?: string;
  inStock?: boolean;
  isAvail?: boolean;
  productId: string;
  variations?: Variation[];
}

const num = (v: unknown) => (typeof v === "number" ? v : Number(String(v ?? "").replace(/[^\d.]/g, "")) || 0);

/** search_products → one GroceryProduct per pack variation. */
export async function searchProducts(query: string): Promise<GroceryProduct[]> {
  const addr = await getAddress();
  const data = await callTool<{ products?: Product[] }>("instamart", "search_products", { query, addressId: addr.id });
  const out: GroceryProduct[] = [];
  for (const p of data.products ?? []) {
    for (const v of p.variations ?? []) {
      out.push({
        productId: p.productId,
        spinId: v.spinId,
        skuId: v.skuId,
        name: v.displayName ?? p.displayName,
        brand: v.brandName ?? p.brand ?? "",
        packSize: v.quantityDescription ?? "",
        price: num(v.price?.offerPrice ?? v.price?.mrp),
        mrp: num(v.price?.mrp ?? v.price?.offerPrice),
        inStock: (v.isInStockAndAvailable ?? true) && (p.isAvail ?? p.inStock ?? true),
      });
    }
  }
  return out;
}

interface CartData {
  cartTotalAmount?: string | number;
  items?: { itemName: string; quantity: number; discountedFinalPrice?: number | string; mrp?: number | string }[];
  billBreakdown?: { lineItems?: { label: string; value: string | number }[]; toPay?: { label: string; value: string | number } };
  cartWarning?: string;
  addressWarning?: string;
  removedOutOfStockItems?: unknown[];
  reducedQuantityItems?: unknown[];
}

/**
 * update_cart has REPLACE semantics (per Swiggy docs: "supply the complete
 * desired item list; omit an item to remove it"). The UI warns about this.
 * Then get_cart, because the displayed cart is what get_cart returns.
 */
export async function buildCart(items: { spinId: string; skuId: string; quantity: number }[]): Promise<CartView> {
  const addr = await getAddress();
  const upd = await callTool<CartData>("instamart", "update_cart", { items, selectedAddressId: addr.id });
  const cart = await callTool<CartData>("instamart", "get_cart", {});
  const warnings: string[] = [];
  if (cart.cartWarning) warnings.push(cart.cartWarning);
  if (cart.addressWarning) warnings.push(cart.addressWarning);
  if (upd.removedOutOfStockItems?.length) warnings.push("Some items were out of stock and removed by Instamart.");
  if (upd.reducedQuantityItems?.length) warnings.push("Instamart reduced the quantity of some items.");
  const toPay = cart.billBreakdown?.toPay?.value ?? cart.cartTotalAmount;
  return {
    kind: "instamart",
    title: "Instamart cart",
    items: (cart.items ?? []).map((i) => ({ name: i.itemName, qty: i.quantity, price: num(i.discountedFinalPrice ?? i.mrp) })),
    bill: [
      ...(cart.billBreakdown?.lineItems ?? []).map((l) => ({ label: l.label, value: String(l.value) })),
      ...(cart.billBreakdown?.toPay ? [{ label: cart.billBreakdown.toPay.label, value: String(cart.billBreakdown.toPay.value) }] : []),
    ],
    total: toPay !== undefined ? num(toPay) : null,
    source: "live",
    warnings,
  };
}
