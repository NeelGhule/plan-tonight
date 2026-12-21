import "server-only";
import { getAddress } from "./address";
import { callTool, toolSchema } from "./client";

// Dineout per-tool parameters aren't in the public docs we read, so arguments
// are filled from the live input schema (docs/swiggy-tools.json). Only search
// and slot tools are used. book_table / create_cart are blocked by the allowlist.

export interface LiveDineoutRestaurant {
  id: string;
  name: string;
  area: string;
  distanceKm: number | null;
  cuisine: string;
}

function schemaProps(tool: string): Record<string, unknown> {
  const s = toolSchema("dineout", tool) as { properties?: Record<string, unknown> } | undefined;
  return s?.properties ?? {};
}

export async function searchRestaurants(query: string): Promise<LiveDineoutRestaurant[]> {
  // Connect first so the schema is cached.
  const addr = await getAddress();
  await callTool("dineout", "get_addresses", {}).catch(() => null);
  const props = schemaProps("search_restaurants_dineout");
  const args: Record<string, unknown> = {};
  if ("query" in props) args.query = query;
  if ("addressId" in props) args.addressId = addr.id;
  if ("selectedAddressId" in props) args.selectedAddressId = addr.id;
  const data = await callTool<Record<string, unknown>>("dineout", "search_restaurants_dineout", args);
  const list = (data.restaurants ?? data.items ?? data.results ?? []) as Record<string, unknown>[];
  return list.slice(0, 6).map((r) => ({
    id: String(r.id ?? r.restaurantId ?? r.name),
    name: String(r.name ?? r.restaurantName ?? "Restaurant"),
    area: String(r.areaName ?? r.area ?? r.locality ?? ""),
    distanceKm: typeof r.distanceKm === "number" ? r.distanceKm : typeof r.distance === "number" ? r.distance : null,
    cuisine: Array.isArray(r.cuisines) ? (r.cuisines as string[]).slice(0, 2).join(", ") : String(r.cuisine ?? ""),
  }));
}

export async function getSlots(restaurantId: string, partySize: number): Promise<string[]> {
  const props = schemaProps("get_available_slots");
  const args: Record<string, unknown> = {};
  for (const k of Object.keys(props)) {
    if (/restaurant.?id/i.test(k)) args[k] = restaurantId;
    else if (/(party|guest|pax|people|covers)/i.test(k)) args[k] = partySize;
    else if (/date/i.test(k)) args[k] = new Date().toISOString().slice(0, 10);
  }
  const data = await callTool<Record<string, unknown>>("dineout", "get_available_slots", args);
  const slots = (data.slots ?? data.availableSlots ?? data.timeSlots ?? []) as unknown[];
  return slots
    .map((s) => (typeof s === "string" ? s : String((s as Record<string, unknown>).time ?? (s as Record<string, unknown>).displayTime ?? (s as Record<string, unknown>).slot ?? "")))
    .filter(Boolean)
    .slice(0, 4);
}
