import type { Project } from "@/types/content";

const shoppingCart: Project = {
  slug: "shopping-cart",
  title: "Shopping Cart",
  difficulty: "medium",
  tier: "beginner",
  summary:
    "Build a product listing with a fully featured cart: quantities, stock limits, discount codes, tax and shipping rules, and persistence — with all pricing logic in tested pure functions.",
  description: `Shopping carts are deceptively rule-heavy: quantities are bounded by stock, discount codes have conditions, tax applies after discounts, shipping becomes free over a threshold, and rounding must be consistent. This project makes you **separate business rules from UI** so those rules can be unit tested exhaustively.

You will build a small store front in vanilla TypeScript (or React, if you prefer) with a product grid loaded from a local \`products.json\`, and a cart drawer. All pricing is computed by a single pure function, \`priceCart(cart, products, rules)\`, that returns a fully itemised breakdown.

> [!NOTE]
> There is no real checkout or payment provider. The "Checkout" button validates the cart and shows an order summary — the point is the cart logic, not payments.`,
  technologies: ["TypeScript", "HTML", "CSS", "Vite", "Vitest", "Playwright (optional)"],
  courses: ["javascript", "typescript", "html", "css"],
  objectives: [
    "Encode business rules as pure, deterministic, well-tested functions",
    "Use integer cents and a single, documented rounding strategy",
    "Manage cart state immutably and persist it safely in `localStorage`",
    "Handle edge cases: stock limits, removed products, expired or invalid codes",
    "Build an accessible cart drawer (focus trap, Escape to close, live region updates)",
    "Write table-driven tests (`it.each`) for pricing rules",
  ],
  features: [
    "Product grid from `products.json` with image, name, price, stock badge and \"Add to cart\"",
    "Cart drawer with quantity stepper (bounded by stock), remove item and clear cart",
    "Header cart badge with total item count",
    "Discount codes: percentage (`SAVE10`), fixed amount (`FIVEOFF`, min spend $30), and free shipping (`FREESHIP`)",
    "Itemised totals: subtotal, discount, shipping (free over $50), tax (8% on discounted subtotal), grand total",
    "Cart persists in `localStorage` and is reconciled with current products/stock on load",
    "Checkout validation summary with clear error messages",
    "Product filtering by category and sorting by price",
  ],
  steps: [
    {
      title: "Define products, cart and rule types",
      detail: `\`\`\`ts
export interface Product { id: string; name: string; priceCents: number; stock: number; category: string; image: string }
export interface CartLine { productId: string; quantity: number }
export type Cart = { lines: CartLine[]; code?: string };

export type Discount =
  | { kind: "percent"; code: string; percent: number }
  | { kind: "fixed"; code: string; amountCents: number; minSubtotalCents: number }
  | { kind: "freeShipping"; code: string };
\`\`\`

Store **only ids and quantities** in the cart, never a copy of the price or name. Prices come from the product catalogue at pricing time, so a price change can never leave a stale value in someone's cart.`,
    },
    {
      title: "Implement cart operations immutably",
      detail: `Write \`addItem\`, \`setQuantity\`, \`removeItem\`, \`applyCode\`, \`clear\` as pure functions returning a new cart.

\`\`\`ts
export function addItem(cart: Cart, product: Product, qty = 1): Cart {
  const existing = cart.lines.find((l) => l.productId === product.id)?.quantity ?? 0;
  const quantity = Math.min(existing + qty, product.stock);
  if (quantity <= 0) return cart;
  const others = cart.lines.filter((l) => l.productId !== product.id);
  return { ...cart, lines: [...others, { productId: product.id, quantity }] };
}
\`\`\`

Decide and test: what happens when the user adds more than stock? (Clamp and show a message.) Setting quantity to 0 removes the line.`,
    },
    {
      title: "Write the pricing function",
      detail: `One pure function produces the whole breakdown, in a fixed order: **subtotal → discount → shipping → tax → total**.

\`\`\`ts
export function priceCart(cart: Cart, products: Map<string, Product>, discounts: Discount[]) {
  const lines = cart.lines.flatMap((l) => {
    const p = products.get(l.productId);
    return p ? [{ ...l, unitCents: p.priceCents, totalCents: p.priceCents * l.quantity }] : [];
  });
  const subtotal = lines.reduce((s, l) => s + l.totalCents, 0);
  const d = discounts.find((x) => x.code === cart.code?.toUpperCase());
  let discount = 0, freeShipping = false, codeError: string | undefined;
  if (cart.code && !d) codeError = "Unknown code";
  else if (d?.kind === "percent") discount = Math.round((subtotal * d.percent) / 100);
  else if (d?.kind === "fixed") {
    if (subtotal >= d.minSubtotalCents) discount = Math.min(d.amountCents, subtotal);
    else codeError = "Spend more to use this code";
  } else if (d?.kind === "freeShipping") freeShipping = true;
  const afterDiscount = subtotal - discount;
  const shipping = subtotal === 0 || freeShipping || afterDiscount >= 5000 ? 0 : 599;
  const tax = Math.round(afterDiscount * 0.08);
  return { lines, subtotal, discount, shipping, tax, total: afterDiscount + shipping + tax, codeError };
}
\`\`\`

> [!TIP]
> Round once per computed amount (\`Math.round\`) and document it. Inconsistent rounding is the most common source of off-by-one-cent bugs.`,
    },
    {
      title: "Table-driven tests for every rule",
      detail: `\`\`\`ts
it.each([
  { name: "empty cart", lines: [], code: undefined, total: 0 },
  { name: "below free shipping", lines: [["mug", 2]], code: undefined, total: 2400 + 599 + 192 },
  // lamp = 4500: discount 450 → 4050, shipping 599, tax 324
  { name: "SAVE10", lines: [["lamp", 1]], code: "save10", total: 4050 + 599 + 324 },
])("$name", ({ lines, code, total }) => {
  const cart = { lines: lines.map(([productId, quantity]) => ({ productId, quantity })), code };
  expect(priceCart(cart, catalogue, DISCOUNTS).total).toBe(total);
});
\`\`\`

Cover: case-insensitive codes, fixed discount below min spend, discount larger than subtotal, product removed from catalogue, free-shipping boundary exactly at $50.00.`,
    },
    {
      title: "Persist and reconcile",
      detail: `Save the cart to \`localStorage\` on every change. On load, **reconcile** with the current catalogue: drop lines whose product no longer exists and clamp quantities to current stock, then tell the user what changed (\"Desk lamp quantity reduced to 2 — limited stock\"). Validate the parsed JSON shape before trusting it.`,
    },
    {
      title: "Build the product grid and filters",
      detail: `Load \`/products.json\` with \`fetch\`, render cards with CSS Grid (\`repeat(auto-fill, minmax(14rem, 1fr))\`). Disable \"Add to cart\" and show \"Out of stock\" when stock is 0 or the cart already holds all available stock. Category filter and price sort are pure functions over the product list.`,
    },
    {
      title: "Build an accessible cart drawer",
      detail: `- Open with a \`<button aria-expanded aria-controls="cart">\`; render the drawer as a \`<dialog>\` and call \`showModal()\` — you get focus trapping, Escape-to-close and a backdrop for free.
- Return focus to the cart button on close.
- Announce changes (\"Added Mug to cart. 3 items.\") in an \`aria-live="polite"\` region.
- Quantity stepper: \`−\` / \`+\` buttons with labels like \"Decrease quantity of Mug\", plus a number input with \`min=1 max={stock}\`.`,
    },
    {
      title: "Checkout validation and summary",
      detail: `\"Checkout\" re-runs reconciliation and pricing, and shows a read-only order summary with every line and total. If anything changed since the cart was last shown (stock dropped, code invalid), block checkout and explain why. Generate a fake order number and clear the cart only after the user confirms.`,
    },
  ],
  starter: `### Folder structure

\`\`\`text
shopping-cart/
├── public/products.json
├── src/
│   ├── domain/
│   │   ├── types.ts
│   │   ├── cart.ts           # addItem, setQuantity, removeItem, applyCode
│   │   ├── pricing.ts        # priceCart
│   │   ├── reconcile.ts
│   │   └── discounts.ts      # the configured codes
│   ├── ui/
│   │   ├── productGrid.ts
│   │   ├── cartDrawer.ts
│   │   └── format.ts
│   ├── store.ts              # state + subscribe + persistence
│   └── main.ts
└── tests/
    ├── cart.test.ts
    ├── pricing.test.ts
    └── reconcile.test.ts
\`\`\`

### Commands

\`\`\`bash
npm create vite@latest shopping-cart -- --template vanilla-ts
cd shopping-cart && npm install && npm install -D vitest
npm run dev
npx vitest --coverage
\`\`\`

### Libraries

Only Vite and Vitest. A tiny \`store.ts\` (state + \`subscribe(listener)\` + \`dispatch\`) is enough state management and teaches what libraries like Redux or Zustand do internally.`,
  acceptanceCriteria: [
    "Quantity can never exceed stock or go below 1 via the UI; setting 0 removes the line",
    "Pricing order is subtotal → discount → shipping → tax, and every amount is an integer number of cents",
    "`SAVE10` gives 10% off; `FIVEOFF` only applies at $30+ subtotal and never makes the total negative",
    "Shipping is free at exactly $50.00 after discount and above; an empty cart has no shipping",
    "Unknown codes show \"Unknown code\" and do not change totals",
    "After a page reload the cart is restored and reconciled against current stock with a visible notice",
    "Cart drawer traps focus, closes with Escape and returns focus to the cart button",
    "`pricing.ts` has 100% branch coverage",
  ],
  testing: [
    "Table-driven unit tests (`it.each`) for `priceCart` covering every discount type and boundary",
    "Unit tests for cart operations: add beyond stock, set to zero, remove, apply code case-insensitively",
    "Unit tests for `reconcile`: missing product, reduced stock, malformed stored JSON",
    "Branch coverage report for `src/domain` at 100%",
    "Optional Playwright e2e: add two products, apply code, reload, verify totals unchanged",
  ],
  architecture: `Business rules live in a pure \`domain\` layer; the UI only renders what the domain computes.

\`\`\`text
 products.json ─fetch─▶ catalogue: Map<id, Product>
                                  │
 UI events ──dispatch──▶ store (Cart) ──persist──▶ localStorage
                                  │ subscribe
                                  ▼
              priceCart(cart, catalogue, discounts)
                                  │ breakdown
                     ┌────────────┴────────────┐
                     ▼                         ▼
               productGrid                cartDrawer
\`\`\`

| Module | Pure? | Tested by |
|---|---|---|
| \`domain/*\` | yes | unit tests (100% branches) |
| \`store.ts\` | no (persistence) | unit test with a fake storage |
| \`ui/*\` | no (DOM) | manual + optional e2e |`,
  challenges: [
    "Buy-X-get-Y promotions and stacking rules (which codes can combine?)",
    "Tax rates per region chosen at checkout, with a tax-inclusive price display mode",
    "Rewrite the UI in React and reuse the domain layer unchanged",
    "Add a tiny Express API for products and stock reservation with a 15-minute hold",
    "Property-based tests with fast-check: totals are never negative, and order of adding items never changes the total",
  ],
  estimatedHours: 14,
};

export default shoppingCart;
