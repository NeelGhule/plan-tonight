import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

import { ALLOWED_TOOLS, assertToolAllowed, BlockedToolError, isToolAllowed } from "./allowlist";

// Every order / payment / booking tool documented on Swiggy MCP (Dec 2026).
const DANGEROUS: [("food" | "instamart" | "dineout"), string][] = [
  ["food", "place_food_order"],
  ["food", "confirm_order"],
  ["food", "get_payment_options"],
  ["food", "check_payment_status"],
  ["food", "apply_food_coupon"],
  ["food", "flush_food_cart"],
  ["food", "get_food_orders"],
  ["food", "track_food_order"],
  ["instamart", "checkout"],
  ["instamart", "confirm_order"],
  ["instamart", "get_payment_options"],
  ["instamart", "clear_cart"],
  ["dineout", "book_table"],
  ["dineout", "create_cart"],
  ["dineout", "confirm_order"],
  ["dineout", "get_booking_status"],
];

describe("Swiggy MCP allowlist", () => {
  it.each(DANGEROUS)("blocks %s/%s", (server, tool) => {
    expect(() => assertToolAllowed(server, tool)).toThrow(BlockedToolError);
  });

  it("blocks unknown tools", () => {
    expect(() => assertToolAllowed("food", "some_new_tool")).toThrow(BlockedToolError);
  });

  it("blocks an allowlisted name whose description says it places/books/pays", () => {
    expect(() => assertToolAllowed("food", "update_food_cart", "Places the order immediately.")).toThrow(BlockedToolError);
    expect(() => assertToolAllowed("dineout", "get_available_slots", "Reserves a table for the user.")).toThrow(BlockedToolError);
    expect(() => assertToolAllowed("instamart", "update_cart", "Checks out the cart and pays.")).toThrow(BlockedToolError);
    expect(() => assertToolAllowed("dineout", "search_restaurants_dineout", "Swiggy Dineout (Reservations): Search restaurants and book a table.")).toThrow(BlockedToolError);
    expect(() => assertToolAllowed("instamart", "get_cart", "Swiggy Instamart (Grocery): Places the order.")).toThrow(BlockedToolError);
  });

  it("allows Swiggy's real read-only Dineout tools that only mention booking", () => {
    const real = {
      search_restaurants_dineout: "Swiggy Dineout (Reservations): find restaurants to BOOK A TABLE at. Use when the user wants to go out and eat.",
      get_restaurant_details: "Swiggy Dineout (Reservations): Get details about a specific restaurant for TABLE BOOKING. NOT for food delivery.",
      get_available_slots: "Swiggy Dineout (Reservations): Check available time slots for TABLE BOOKING at a restaurant. NOT for food delivery.",
    };
    for (const [tool, desc] of Object.entries(real)) expect(isToolAllowed("dineout", tool, desc)).toBe(true);
  });

  it("allows read/search, address and cart add/update/get tools", () => {
    for (const t of ["get_addresses", "search_restaurants", "search_menu", "update_food_cart", "get_food_cart"]) {
      expect(isToolAllowed("food", t, "Add items to food delivery cart or update cart contents.")).toBe(true);
    }
    for (const t of ["search_products", "update_cart", "get_cart"]) expect(isToolAllowed("instamart", t)).toBe(true);
    for (const t of ["search_restaurants_dineout", "get_available_slots"]) expect(isToolAllowed("dineout", t)).toBe(true);
  });

  it("no allowlisted tool name looks like an order/booking action", () => {
    for (const [server, tools] of Object.entries(ALLOWED_TOOLS)) {
      for (const t of tools) expect(isToolAllowed(server as "food", t)).toBe(true);
    }
  });
});

describe("callTool (the only way the app calls Swiggy MCP)", () => {
  it("throws for blocked tools before opening any connection", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const { callTool } = await import("./client");
    for (const [server, tool] of DANGEROUS) {
      await expect(callTool(server, tool, {})).rejects.toBeInstanceOf(BlockedToolError);
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
