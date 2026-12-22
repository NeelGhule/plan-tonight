// SAFETY: the only Swiggy MCP tools this app may ever call.
// Read/search, address, and cart add/update/get only. Anything that places,
// confirms, checks out, pays, books or reserves is blocked and throws.

export type ServerKey = "food" | "instamart" | "dineout";

export const ALLOWED_TOOLS: Record<ServerKey, readonly string[]> = {
  food: ["get_addresses", "search_restaurants", "search_menu", "get_restaurant_menu", "get_food_cart", "update_food_cart"],
  instamart: ["get_addresses", "search_products", "get_cart", "update_cart"],
  dineout: ["get_addresses", "search_restaurants_dineout", "get_restaurant_details", "get_available_slots"],
};

/** Names that must never be callable, even if someone adds them to the allowlist. */
const BLOCKED_NAME = /(place|confirm|checkout|check_out|pay|book|reserv|order|create_cart|coupon|flush|clear|delete|create_address)/i;

/**
 * The first sentence of a tool description says what the tool does. Block it if
 * that action is placing, confirming, checking out, paying, booking or reserving:
 * either the sentence starts with that verb ("Places the order…") or chains it
 * ("Search restaurants and book a table"). Read-only tools that merely mention
 * booking ("find restaurants to BOOK A TABLE at") stay allowed. The tool NAME
 * check above is the primary guard and is unchanged.
 */
const ACTION = String.raw`(places?|placing|confirms?|confirming|check(s|ing)?\s?out|pays?|paying|books?|booking|reserves?|reserving|makes? an? (booking|reservation|payment))`;
const BLOCKED_DESCRIPTION = new RegExp(String.raw`^${ACTION}\b|\b(and|then|also|to also) ${ACTION}\b`, "i");
/** Strip a category prefix such as "Swiggy Dineout (Reservations): ". */
const stripPrefix = (s: string) => s.replace(/^[^:]{0,60}\([^)]{0,40}\):\s*/, "");

export class BlockedToolError extends Error {
  constructor(server: string, tool: string, why: string) {
    super(`Blocked Swiggy MCP tool "${server}/${tool}": ${why}. This app never places orders or makes bookings.`);
    this.name = "BlockedToolError";
  }
}

export function firstSentence(description: string | undefined): string {
  return (description ?? "").split(/(?<=[.!?])\s|\n/)[0] ?? "";
}

/** Throws BlockedToolError unless the tool is explicitly allowed and safe. */
export function assertToolAllowed(server: ServerKey, tool: string, description?: string): void {
  if (BLOCKED_NAME.test(tool)) throw new BlockedToolError(server, tool, "name looks like an order/payment/booking action");
  if (!ALLOWED_TOOLS[server]?.includes(tool)) throw new BlockedToolError(server, tool, "not on the allowlist");
  if (description && BLOCKED_DESCRIPTION.test(stripPrefix(firstSentence(description)).trim())) {
    throw new BlockedToolError(server, tool, "description says it places, confirms, pays, books or reserves");
  }
}

export function isToolAllowed(server: ServerKey, tool: string, description?: string): boolean {
  try {
    assertToolAllowed(server, tool, description);
    return true;
  } catch {
    return false;
  }
}
