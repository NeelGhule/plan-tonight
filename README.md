# Plan Tonight · a concept for Swiggy

A prototype for **Swiggy Food for Thought 2.0** by a team from IIIT Allahabad.

A student opens one screen, says what they have and what they can spend, and sees the real cost of three options side by side:

| Option | Swiggy business | What the app does |
|---|---|---|
| **Cook it** | Instamart | Photo of ingredients → hostel recipe that fits their kettle/induction/microwave → Instamart cart with **only the missing items** |
| **Order in** | Swiggy Food | Same or closest dish from the cheapest restaurant that delivers in under 45 min → Swiggy Food cart |
| **Go out** | Dineout | Group cost estimate at 3 restaurants: suggested order, Dineout discount, GST, per head (and per veg / non-veg head) |

One tap turns the chosen option into a ready Swiggy cart. **The student always finishes checkout in the Swiggy app. This app never places an order or makes a booking.**

Only Swiggy has groceries, delivery and dining out in one app, so only Swiggy can show this comparison.

## Run it

Needs Node 20+.

```bash
npm install
cp .env.example .env.local   # defaults to mock mode
npm run dev                  # http://localhost:3000
npm test                     # unit tests (pricing + safety allowlist)
```

### Mock mode (default, works offline)

`USE_MOCK=true`. No Swiggy login and no LLM key needed. Sample data lives in `mock/`:
30 Instamart items, 5 restaurants near Jhalwa (Prayagraj), 3 Dineout restaurants. A small **Demo data** badge shows in the header.

Click **▶ Try the demo** on the home screen for the video story (9 pm, ₹150, Maggi + 2 eggs + bread):

| | Mock result |
|---|---|
| Cook: Egg Maggi | **₹86** (Onion 500 g ₹30 + Amul Butter 100 g ₹56) · within budget |
| Order in: Egg Maggi, Hostel Gate Maggi Point, 28 min | **₹189** (₹139 + ₹30 delivery + ₹13 platform + ₹7 tax) · ₹39 over |
| Go out: Sangam Rooftop Cafe, 5 people | **₹319 / head** |
| Savings line | "Cooking saves you ₹103 tonight." |

To change these numbers for the narration, edit the prices in `mock/*.json`.

### Live mode (real Swiggy MCP)

1. In `.env.local` set `USE_MOCK=false`, then restart `npm run dev`.
2. Click **Log in to Swiggy** in the header. Enter your phone number and OTP on Swiggy's page. You're sent back to the app.
3. Optional: open `http://localhost:3000/api/mcp/tools` to dump every tool to `docs/swiggy-tools.json`.
4. Use the app as normal. Carts are built in your real Swiggy account. Check them in the Swiggy app.

Local development needs no approval from Swiggy. Everything runs on `http://localhost`.
If Swiggy rejects the `:3000` redirect, set `SWIGGY_REDIRECT_URI=http://localhost/callback` and run `npm run callback-proxy` in a second terminal. That URI is on Swiggy's published localhost whitelist.

If any live call fails at runtime, that one call falls back to sample data and is logged in the terminal (`[fallback→mock] …`), so a recording never breaks. Cards show **Live · Swiggy MCP** or **Sample data** so you can always tell which is which.

### AI (optional)

| Variable | Purpose |
|---|---|
| `LLM_PROVIDER=anthropic\|openai` | Which vision LLM to use |
| `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` | Key for that provider |
| `USE_MOCK_AI=true` | Force the rule-based fallback even if a key is set |

With a key, a photo goes to the vision model, which must return strict JSON `[{name, quantity_estimate, confidence}]` (validated with zod, retried once, then falls back to the text box). Recipes come back as strict JSON too and must obey the cooking setup (kettle = boil/soak only, induction = one pan), diet, and at most 3 missing items.
Without a key, the app uses a rule-based recipe picker (`lib/ai/recipeLibrary.ts`) that follows the same rules. Detection is never trusted blindly: students can remove wrong items and add missing ones.

## How Swiggy MCP is used

Three independent servers, one OAuth login (the protected resource is `https://mcp.swiggy.com`, so one token covers all three):

| Server | Tools the app calls | Used for |
|---|---|---|
| Food `https://mcp.swiggy.com/food` | `get_addresses`, `search_menu`, `search_restaurants`, `update_food_cart`, `get_food_cart` | Address, order-in dish + ETA, Food cart + bill |
| Instamart `https://mcp.swiggy.com/im` | `search_products`, `update_cart`, `get_cart` | Prices + pack sizes for missing items, Instamart cart + bill |
| Dineout `https://mcp.swiggy.com/dineout` | `search_restaurants_dineout`, `get_available_slots` | Restaurants + tonight's slots (menus and discounts are sample data) |

- **Auth:** OAuth 2.1 + PKCE (S256) with Dynamic Client Registration via `@modelcontextprotocol/sdk`. No client ID needed.
- **First calls:** `get_addresses`, then its `addressId` goes into `search_restaurants` / `search_menu`; the same address is used for Instamart.
- **Responses:** structured data is read from `result.structuredContent` (`{ success, data }`). The text summary in `result.content` is never parsed (except for Dineout, where the docs say `content[0].text` carries the JSON envelope if `structuredContent` is missing).
- All MCP code is server-side only (`lib/mcp/`, `import "server-only"`). The browser never talks to Swiggy.

## Safety rules

1. **Allowlist** (`lib/mcp/allowlist.ts`). The app can only call read/search, address and cart add/update/get tools. Any tool whose name looks like place/confirm/checkout/pay/book/reserve/order, or whose description's first sentence says it does one of those, throws `BlockedToolError`. Every call goes through `callTool()`, which checks the allowlist **before** connecting and again against the live tool description.
2. **Unit tests** (`lib/mcp/allowlist.test.ts`) prove every documented order/payment/booking tool (`place_food_order`, `checkout`, `confirm_order`, `book_table`, `create_cart`, …) is blocked, and that no network request is made.
3. **No "Place order" button** exists anywhere. "Book this" on the Go-out screen shows a *simulated* confirmation; `/api/book` never calls Swiggy.
4. **Cart replacement warning.** Instamart `update_cart` replaces the whole cart (Swiggy docs), and a Food cart holds one restaurant. The app warns before writing either.
5. **Tokens** are stored only in `.swiggy-auth.json` (git-ignored) and in server memory. Never in the repo or the browser.

## Project layout

```
app/                  pages: / (home), /ingredients, /compare, /go-out, /cart
app/api/              detect, plan, go-out, cart/{instamart,food}, book, auth/*, mcp/tools, status
lib/mcp/              client, auth, allowlist, address, food.ts, instamart.ts, dineout.ts
lib/ai/               detectIngredients.ts, suggestRecipe.ts, recipeLibrary.ts, normalize.ts, llm.ts
lib/pricing/          cookCost.ts, orderCost.ts, groupEstimate.ts, budget.ts, quantity.ts (+ tests)
lib/data/             service.ts (live → mock fallback), mock.ts
mock/                 JSON fixtures (sample data, clearly labelled)
docs/                 swiggy-tools.json, TESTING_NOTES.md
```

## Pricing rules (unit-tested)

- **Cook cost** = sum of missing items only; owned items are ₹0. Each missing item uses the **smallest pack that covers the quantity** (not the cheapest per kg).
- **Order in** = item + delivery + platform fee + taxes. Before the cart exists, fees are marked **est.**; the cart screen shows Swiggy's real bill.
- **Go out** = 1 main per person (veg/non-veg), 1 shared starter per 3 people, 1 bread/rice each, 1 dessert per 2 only if the budget allows → minus Dineout discount → plus 5% GST (assumption) → per head. Veg starters are shared by everyone, non-veg starters only by non-veg eaters, so per-veg-head × veg + per-non-veg-head × non-veg = total exactly.
- **Friends mode:** the budget is per head, and every card compares per-head cost against it.
- **Savings line** = next-cheapest option minus cheapest option.

Not built (slides only): Building Boost pooled hostel delivery, weekly flatmate meal planner.
