# Testing notes: what was real vs mocked

So the video is honest. Update this file after each live test.

## Status (21 Dec 2026)

| Area | Status | Real or mocked |
|---|---|---|
| Full demo story (mock mode) | ✅ Works. Scripted click-through: ~16 s at 390 px, ~7 s on desktop, no console errors | Mocked (sample data) |
| Pricing (cook / order / group / budget / savings) | ✅ 15 unit tests pass | Real logic |
| Allowlist blocks order/payment/booking tools | ✅ 21 unit tests pass, incl. "no network call" | Real logic |
| Swiggy OAuth discovery + Dynamic Client Registration | ✅ Works against mcp.swiggy.com | **Real** |
| Swiggy phone + OTP login | ⏳ Needs a team member's phone | n/a |
| `get_addresses` | ⏳ After login | |
| `listTools()` dump → `docs/swiggy-tools.json` | ⏳ After login | |
| Instamart search + real cart | ⏳ After login | |
| Food search + real cart | ⏳ After login | |
| Dineout search + slots | ⏳ After login; menus and discount % are always sample data | |
| Vision ingredient detection | ⏳ Needs `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` | |
| LLM recipe generation | ⏳ Needs key; rule-based fallback works today | |

## Findings about the real Swiggy MCP

- `GET https://mcp.swiggy.com/.well-known/oauth-protected-resource` → `resource: https://mcp.swiggy.com`. **One token covers Food, Instamart and Dineout.**
- Auth server metadata: issuer `https://mcp.swiggy.com/auth`, PKCE `S256`, scopes `mcp:tools mcp:resources mcp:prompts`, token auth method `none` supported.
- Dynamic Client Registration (`POST /auth/register`) returned `client_id = "swiggy-mcp"`, a shared fixed ID rather than a per-app one.
- The authorize request with `redirect_uri=http://localhost:3000/api/auth/callback` is accepted up to the phone/OTP page (302 to `/auth?...`, no redirect error). Whether the port is accepted *after* OTP is still to confirm. Fallback: `SWIGGY_REDIRECT_URI=http://localhost/callback` + `npm run callback-proxy`.
- From the public docs (not yet verified live):
  - Instamart `update_cart` **replaces** the whole cart ("supply the complete desired item list"). The app warns before writing.
  - Food `update_food_cart` with a different restaurant replaces the whole Food cart. The app warns.
  - Food cart bill (`get_food_cart` → `pricing`) has `item_total`, `delivery_charge`, `taxes_and_charges`, `to_pay`. **No separate platform-fee field**, so platform fee probably sits inside taxes & charges. Pre-cart fees on the Compare card are marked "est.".
  - Instamart bill is `billBreakdown.lineItems[{label,value}]` + `toPay`. Labels aren't documented, so the app shows whatever Swiggy returns.
  - `update_food_cart.cartItems` nested schema isn't public. The app sends `[{ menu_item_id, quantity }]` and logs the live schema on first use. **Check the terminal log and fix if needed.**
  - Dineout tool parameters aren't public. The app fills arguments from the live input schema.

## Live test checklist (fill in)

- [ ] OTP login completes and returns to `/?login=ok`
- [ ] `/api/mcp/tools` writes `docs/swiggy-tools.json`; `allowedByApp` is true only for search/address/cart tools
- [ ] `get_addresses` returns the hostel address
- [ ] Instamart cart built; visible in the Swiggy app; was the old cart replaced? → ____
- [ ] Food cart built; visible in the Swiggy app; bill breakdown fields seen → ____
- [ ] Dineout search returned restaurants? slots? → ____
- [ ] Any `[fallback→mock]` lines in the terminal during recording? → ____
