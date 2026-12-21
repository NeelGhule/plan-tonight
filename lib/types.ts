// Shared types. Live (Swiggy MCP) and mock mode both return these exact shapes,
// so the UI never needs to know which one is on.

export type Diet = "veg" | "nonveg" | "egg";
export type Equipment = "kettle" | "induction" | "microwave" | "none";
export type Mode = "solo" | "friends";
export type Source = "live" | "mock";

export interface PlanInput {
  /** Budget in ₹. In "friends" mode this is the budget per head. */
  budget: number;
  mode: Mode;
  headcount: number;
  vegCount: number;
  nonVegCount: number;
  equipment: Equipment[];
  diet: Diet;
}

export interface Ingredient {
  name: string;
  quantity_estimate: string;
  /** 0..1 from the vision model, null when typed by hand. */
  confidence: number | null;
}

export interface Recipe {
  name: string;
  minutes: number;
  equipment: Equipment[];
  steps: string[];
  uses_owned: string[];
  missing: { name: string; quantity: string }[];
  servings: number;
}

export interface GroceryProduct {
  productId: string;
  spinId: string;
  skuId: string;
  name: string;
  brand: string;
  /** Human pack size, e.g. "500 g". */
  packSize: string;
  price: number;
  mrp: number;
  inStock: boolean;
}

export interface MissingItemMatch {
  need: { name: string; quantity: string };
  product: GroceryProduct | null;
  qty: number;
}

export interface CookOption {
  recipe: Recipe;
  have: string[];
  need: MissingItemMatch[];
  /** Sum of missing items only. Owned items count as ₹0. */
  itemsTotal: number;
  /** null = not known before the cart is built ("shown at checkout"). */
  deliveryFee: number | null;
  total: number;
  source: Source;
}

export interface FoodDish {
  menuItemId: string;
  name: string;
  price: number;
  isVeg: boolean;
}

export interface OrderOption {
  restaurant: { id: string; name: string; area: string };
  dish: FoodDish;
  qty: number;
  itemTotal: number;
  deliveryFee: number;
  platformFee: number;
  taxes: number;
  total: number;
  /** Which fee lines are estimates (true) rather than from a real Swiggy bill. */
  estimated: { deliveryFee: boolean; platformFee: boolean; taxes: boolean };
  etaMinutes: number;
  /** True when the dish is a close match rather than the exact cooked dish. */
  isSubstitute: boolean;
  source: Source;
}

export type MenuCategory = "starter" | "main" | "bread_rice" | "dessert";

export interface DineoutMenuItem {
  name: string;
  price: number;
  category: MenuCategory;
  isVeg: boolean;
}

export interface DineoutRestaurant {
  id: string;
  name: string;
  area: string;
  distanceKm: number;
  cuisine: string;
  discountPct: number;
  slots: string[];
  menu: DineoutMenuItem[];
  /** Where restaurant + slots came from. Menu/discount are always mock (labelled). */
  source: Source;
}

export interface GroupLine {
  name: string;
  category: MenuCategory;
  isVeg: boolean;
  qty: number;
  unitPrice: number;
  lineTotal: number;
}

export interface GroupEstimate {
  restaurant: DineoutRestaurant;
  lines: GroupLine[];
  includesDessert: boolean;
  subtotal: number;
  discount: number;
  taxes: number;
  total: number;
  perHead: number;
  perVegHead: number | null;
  perNonVegHead: number | null;
  fitsBudget: boolean;
}

export interface GoOutOption {
  estimates: GroupEstimate[];
  bestIndex: number;
  headcount: number;
  /** True when shown as a teaser in solo mode (greyed card). */
  teaser: boolean;
}

export interface PlanResult {
  cook: CookOption | null;
  order: OrderOption | null;
  goOut: GoOutOption | null;
  notes: string[];
}

export interface CartLine {
  name: string;
  qty: number;
  price: number;
}

export interface CartView {
  kind: "instamart" | "food";
  title: string;
  items: CartLine[];
  bill: { label: string; value: string }[];
  total: number | null;
  source: Source;
  warnings: string[];
}
