import type { Project } from "@/types/content";

const ecommerceFrontend: Project = {
  slug: "ecommerce-frontend",
  title: "E-commerce Storefront (Frontend)",
  difficulty: "medium",
  tier: "intermediate",
  summary:
    "Build a typed React + Next.js storefront with product listing, URL-driven filters, product pages, a persistent cart and a mock checkout flow backed by a local JSON catalogue.",
  description: `Build the customer-facing side of an online shop: a catalogue page with search, filters and sorting, product detail pages, a cart that survives reloads, and a multi-step checkout that ends in an order confirmation. There is no real payment provider — checkout calls a **mock payment function** that succeeds or fails deterministically based on the card number, so you can test both paths.

The interesting engineering is in the details that real shops get right: filters live in the **URL** (so a filtered view can be shared and the back button works), product pages are **statically generated** for speed, cart state is **derived** (totals are computed, never stored), prices are handled in **integer cents**, and forms are validated on both the client and the route handler.

> [!NOTE]
> Product data comes from a local \`data/products.json\` (30–50 products with images from \`/public\`). No external API keys are needed.`,
  technologies: ["Next.js (App Router)", "React", "TypeScript", "CSS Modules or Tailwind", "Zod", "Vitest", "React Testing Library", "Playwright"],
  courses: ["react", "nextjs", "typescript", "css", "html"],
  objectives: [
    "Model a product catalogue and cart with precise TypeScript types",
    "Use URL search params as the single source of truth for filters, sort and pagination",
    "Choose rendering strategies per route (static product pages, dynamic search)",
    "Manage cross-page client state (cart) with context + reducer and persist it to localStorage",
    "Build an accessible multi-step checkout form with schema validation",
    "Write component tests and an end-to-end purchase test",
  ],
  features: [
    "Product listing grid with responsive layout, image, name, price and rating",
    "Text search, category and price-range filters, and sort (price, rating, newest) — all reflected in the URL",
    "Pagination (12 per page) that preserves active filters",
    "Statically generated product detail pages with variant selection (size/colour) and stock awareness",
    "Cart drawer: add, remove, change quantity, subtotal, tax and shipping computed from items",
    "Cart persisted in localStorage and restored without hydration mismatches",
    "Three-step checkout (shipping → payment → review) with Zod validation and a mock payment route handler",
    "Order confirmation page with order number; loading, empty and error states everywhere",
  ],
  steps: [
    {
      title: "Scaffold the app and define the domain types",
      detail: `Create the Next.js app with TypeScript and write the types before any UI.

\`\`\`bash
npx create-next-app@latest storefront --ts --app --eslint
cd storefront && npm install zod
npm install -D vitest @testing-library/react @testing-library/jest-dom jsdom @playwright/test
\`\`\`

\`\`\`ts
export type Cents = number; // always integers
export interface Product {
  id: string; slug: string; name: string; description: string;
  category: "shoes" | "apparel" | "accessories";
  priceCents: Cents; rating: number; createdAt: string;
  images: string[]; variants: { sku: string; size?: string; color?: string; stock: number }[];
}
export interface CartLine { sku: string; productId: string; quantity: number }
\`\`\`

> [!WARNING]
> Never store prices as floats (\`19.99\`). \`0.1 + 0.2\` problems turn into wrong totals. Store cents and format only at the edge with \`Intl.NumberFormat\`.`,
    },
    {
      title: "Build the catalogue data layer",
      detail: `Create \`data/products.json\` and a small \`lib/catalog.ts\` with pure functions: \`getProducts(query)\`, \`getProductBySlug(slug)\`, \`getCategories()\`. The query function does filtering, sorting and pagination so it can be unit tested without React.

\`\`\`ts
export function queryProducts(all: Product[], q: CatalogQuery) {
  let items = all;
  if (q.search) items = items.filter((p) => p.name.toLowerCase().includes(q.search!.toLowerCase()));
  if (q.category) items = items.filter((p) => p.category === q.category);
  if (q.maxPrice != null) items = items.filter((p) => p.priceCents <= q.maxPrice!);
  items = [...items].sort(SORTERS[q.sort ?? "newest"]);
  const total = items.length;
  return { total, items: items.slice((q.page - 1) * 12, q.page * 12) };
}
\`\`\`

Note the \`[...items].sort\` — \`sort\` mutates, and mutating imported module data causes very confusing bugs.`,
    },
    {
      title: "Make the URL the source of truth for filters",
      detail: `The listing page is a Server Component that reads \`searchParams\`, parses them with Zod (bad values fall back to defaults instead of crashing) and renders results. Filter controls are small Client Components that **update the URL** with \`router.replace\`, not local state.

\`\`\`ts
const QuerySchema = z.object({
  search: z.string().optional(),
  category: z.enum(["shoes", "apparel", "accessories"]).optional(),
  sort: z.enum(["newest", "price-asc", "price-desc", "rating"]).catch("newest"),
  page: z.coerce.number().int().min(1).catch(1),
});
\`\`\`

\`\`\`tsx
function setParam(key: string, value: string | null) {
  const params = new URLSearchParams(searchParams);
  value ? params.set(key, value) : params.delete(key);
  params.delete("page"); // changing a filter resets pagination
  router.replace(\`?\${params.toString()}\`, { scroll: false });
}
\`\`\`

Debounce the search input (~300 ms) so you do not navigate on every keystroke.`,
    },
    {
      title: "Statically generate product detail pages",
      detail: `Use \`generateStaticParams\` to pre-render every product page at build time and \`generateMetadata\` for title/description/Open Graph tags. Call \`notFound()\` for unknown slugs.

The variant picker is a Client Component: selecting a size/colour picks a SKU; the "Add to cart" button is disabled when that SKU has \`stock === 0\`, and the quantity selector is capped at the stock level.

Use \`next/image\` with explicit \`sizes\` so the grid does not download desktop-sized images on mobile.`,
    },
    {
      title: "Implement the cart with a reducer and persistence",
      detail: `Keep only **lines** in state (\`sku\`, \`quantity\`). Everything else — line totals, subtotal, item count — is derived with \`useMemo\` from the lines and the catalogue.

\`\`\`ts
type CartAction =
  | { type: "add"; sku: string; productId: string; quantity: number }
  | { type: "setQuantity"; sku: string; quantity: number }
  | { type: "remove"; sku: string }
  | { type: "clear" }
  | { type: "hydrate"; lines: CartLine[] };
\`\`\`

Persistence pitfall: reading \`localStorage\` during render causes a **hydration mismatch** because the server rendered an empty cart. Start empty, then dispatch \`hydrate\` inside \`useEffect\`, and only start writing back to storage after hydration has happened (track a \`hydrated\` flag), otherwise the first render overwrites the saved cart with \`[]\`.`,
    },
    {
      title: "Build the multi-step checkout",
      detail: `One page, three steps, one form state object. Validate each step with its own Zod schema before allowing "Next"; show errors next to fields with \`aria-describedby\`, and move focus to the first invalid field.

The final step POSTs to \`app/api/checkout/route.ts\`. The route handler **re-validates** the body, **recomputes totals from the catalogue** (never trust prices sent by the client), checks stock, and calls a mock payment:

\`\`\`ts
export function mockCharge(cardNumber: string, amount: Cents) {
  if (cardNumber.endsWith("0002")) return { ok: false as const, reason: "card_declined" };
  return { ok: true as const, paymentId: \`pay_\${crypto.randomUUID()}\` };
}
\`\`\`

On success, clear the cart and redirect to \`/order/[id]\`. Disable the submit button while pending to prevent double orders.`,
    },
    {
      title: "Handle loading, empty and error states",
      detail: `Add \`loading.tsx\` skeletons for the listing and product routes, an \`error.tsx\` boundary with a retry button, a "No products match your filters — clear filters" empty state, and an empty-cart state with a link back to the shop. These states are part of the product, not an afterthought — they are also what your tests will check.`,
    },
    {
      title: "Test, audit and polish",
      detail: `- Unit-test \`queryProducts\`, the cart reducer and total calculations with Vitest.
- Component-test the cart drawer and checkout step validation with React Testing Library (query by role and label, not class names).
- Write a Playwright test for the full purchase journey and the declined-card journey.
- Run Lighthouse: aim for 90+ on Performance and Accessibility on the listing page.`,
    },
  ],
  starter: `### Folder structure

\`\`\`text
storefront/
├── app/
│   ├── page.tsx                  # listing (server component, reads searchParams)
│   ├── products/[slug]/page.tsx  # static product page
│   ├── cart/page.tsx
│   ├── checkout/page.tsx
│   ├── order/[id]/page.tsx
│   └── api/checkout/route.ts     # validation + mock payment
├── components/                   # ProductCard, Filters, CartDrawer, VariantPicker...
├── lib/
│   ├── catalog.ts                # queryProducts, getProductBySlug
│   ├── cart.ts                   # reducer + derived totals
│   ├── money.ts                  # formatCents, tax/shipping rules
│   └── payment.ts                # mockCharge
├── data/products.json
└── tests/ (unit) + e2e/ (Playwright)
\`\`\`

### Commands

\`\`\`bash
npx create-next-app@latest storefront --ts --app --eslint
npm install zod
npm install -D vitest @testing-library/react @testing-library/jest-dom jsdom @playwright/test
npx playwright install chromium
npm run dev
\`\`\`

### Libraries

- **Next.js** — file-based routing, static generation for product pages, route handlers for checkout.
- **Zod** — one schema validates URL params, form steps and the API body.
- **Vitest + Testing Library** — fast unit/component tests; **Playwright** — real-browser checkout test.
- No state library is required: context + \`useReducer\` is enough for a cart.`,
  acceptanceCriteria: [
    "Applying a filter, sort or page updates the URL; reloading or sharing that URL shows the same results and Back restores the previous filter",
    "Invalid query params (e.g. `?page=abc&sort=foo`) fall back to defaults without an error page",
    "Product pages are statically generated and an unknown slug returns the 404 page",
    "Out-of-stock variants cannot be added to the cart and quantity cannot exceed stock",
    "Cart contents survive a full page reload with no hydration warning in the console",
    "All money is stored as integer cents and displayed with `Intl.NumberFormat`",
    "The checkout API recomputes totals server-side; tampering with prices in the request has no effect",
    "Card numbers ending in `0002` show a declined message and keep the cart; others create an order and clear the cart",
  ],
  testing: [
    "Unit: `queryProducts` for each filter, combined filters, sorting stability and pagination bounds",
    "Unit: cart reducer actions (add merges same SKU, setQuantity 0 removes, clear) and total calculations",
    "Component: checkout step 1 shows field errors and blocks Next on invalid input (React Testing Library)",
    "Integration: call the checkout route handler directly with valid, tampered-price and out-of-stock payloads",
    "E2E (Playwright): search → filter → product → add to cart → checkout → confirmation; plus the declined-card path",
  ],
  architecture: `Server Components render catalogue data; small Client Components own interactivity; the URL and a cart context are the only client state.

\`\`\`text
 URL (?search&category&sort&page)
        │ searchParams
        ▼
 ┌─────────────────────┐    props    ┌───────────────────────┐
 │ app/page.tsx (RSC)  │ ──────────▶ │ ProductGrid / Filters │──router.replace──┐
 │ queryProducts()     │             │ (client components)   │                  │
 └─────────────────────┘             └───────────────────────┘                  │
        ▲                                                                       │
        └───────────────────────────────── URL change ◀─────────────────────────┘

 CartProvider (context + reducer) ──▶ localStorage
        │ lines
        ▼
 Checkout (client) ──POST──▶ api/checkout/route.ts ──▶ catalog (recompute) ──▶ mockCharge()
\`\`\`

| Module | Responsibility |
|---|---|
| \`lib/catalog.ts\` | Read JSON, filter/sort/paginate, lookups |
| \`lib/cart.ts\` | Cart reducer, derived totals |
| \`lib/money.ts\` | Cents formatting, tax and shipping rules |
| \`api/checkout\` | Validate, recompute, check stock, mock charge, create order (in-memory map) |

**Data model:** \`Product\` → many \`Variant\` (sku, stock); \`CartLine\` references a SKU; \`Order\` = lines snapshot + totals + paymentId + status.`,
  challenges: [
    "Replace the JSON file with a real backend (the `rest-api-app` project) and add optimistic cart updates",
    "Add a wishlist and \"recently viewed\" list with shared persistence logic",
    "Implement faceted counts (\"Shoes (12)\") that update as other filters change",
    "Add i18n with locale-aware currency formatting and translated routes",
    "Make the product listing use infinite scroll with an accessible \"Load more\" fallback",
  ],
  estimatedHours: 30,
};

export default ecommerceFrontend;
