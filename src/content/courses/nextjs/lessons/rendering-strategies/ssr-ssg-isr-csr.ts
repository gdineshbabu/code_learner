import type { Lesson } from "@/types/content";

const ssrSsgIsrCsr: Lesson = {
  slug: "ssr-ssg-isr-csr",
  title: "SSR, SSG, ISR and CSR Compared",
  level: "advanced",
  minutes: 35,
  summary: "Compare the four classic rendering strategies by when HTML is produced, how fresh it is and what it costs, and map each one onto the App Router.",
  objectives: [
    "Define SSR, SSG, ISR and CSR in terms of *when* and *where* HTML is produced",
    "Compare the strategies on TTFB, freshness, server cost and SEO",
    "Express each strategy with App Router APIs instead of Pages Router data functions",
    "Choose a strategy per route, and per component, from product requirements",
  ],
  keyConcepts: ["Server-Side Rendering (SSR)", "Static Site Generation (SSG)", "Incremental Static Regeneration (ISR)", "Client-Side Rendering (CSR)", "Stale-while-revalidate", "generateStaticParams", "TTFB vs freshness"],

  what: `A **rendering strategy** answers one question: *when, and where, is the HTML for a page produced?*

- **SSG (Static Site Generation):** HTML is produced **once, at build time** (\`next build\`) and served as a file, usually from a CDN.
- **SSR (Server-Side Rendering):** HTML is produced **on the server for every request**, so it can use the request (cookies, headers, query string) and always reflects current data.
- **ISR (Incremental Static Regeneration):** HTML is produced at build time *or on first visit*, served from cache, and **regenerated in the background** after a time window or when you trigger it. It is SSG that can change without a redeploy.
- **CSR (Client-Side Rendering):** the server sends a shell (or nothing useful) and **the browser fetches data and renders** with JavaScript after the page loads.

The App Router does not ask you to pick one of these per page with a special function. You describe your data (cached or not, request-dependent or not), and Next.js decides what can be prerendered. In Next.js 16 with Cache Components, a *single page* can even combine all four.`,

  why: `Every page trades three things against each other: **speed of the first byte**, **freshness of the data**, and **cost to serve**.

- A marketing page served from a CDN as static HTML has a TTFB of a few milliseconds and costs almost nothing, but it is only as fresh as the last build.
- A checkout page that renders per request is always correct for that user, but each request costs server CPU, and slow data delays the first byte.
- A product catalogue with 200,000 items cannot be fully built on every deploy, yet must not hit the database on every request: ISR solves exactly this.
- A live chart that changes every second gains nothing from server rendering; it belongs in the browser.

Picking the wrong strategy is one of the most common causes of slow, expensive or stale Next.js apps. Knowing the trade-offs lets you justify a choice in a design review instead of guessing.`,

  how: `Think of a request flowing towards your data source. Each strategy stops it at a different point:

1. **SSG:** the request is answered by a file produced during \`next build\`. In the App Router, any route whose components only do predictable work (or read cached data) is **prerendered** automatically.
2. **ISR:** the request is answered from the cache. If the entry is older than its revalidation window, the *stale* entry is still served and a **background regeneration** starts; the next visitor sees the new version (stale-while-revalidate). With Cache Components, the window comes from \`cacheLife\`; on-demand regeneration comes from \`revalidateTag\`/\`updateTag\`/\`revalidatePath\`.
3. **SSR:** the request reaches the server, which renders React Server Components, reads cookies/headers/searchParams or uncached data, and streams HTML. In Next.js 16 with Cache Components this happens for the parts behind \`<Suspense>\`; the rest of the page can still come from a prerendered shell.
4. **CSR:** the server returns HTML for the Client Component shell; after hydration, the component fetches data (for example with SWR, React Query or an effect) and renders it in the browser.

| Strategy | HTML produced | Fresh? | TTFB | Server cost per request | SEO |
| --- | --- | --- | --- | --- | --- |
| SSG | build time | until next build | lowest (CDN) | ~0 | excellent |
| ISR | build or first visit, then in the background | within the window / on demand | low (cache) | only on regeneration | excellent |
| SSR | every request | always | depends on data | full render | excellent |
| CSR | in the browser | always (client fetch) | low, but content appears late | API calls only | weak for data content |`,

  subtopics: [
    {
      title: "SSG: prerendering at build time",
      body: `In the App Router, **static is the default outcome**, not an opt-in: during \`next build\`, Next.js renders every route and keeps whatever completes without request data. For dynamic segments, \`generateStaticParams\` lists which param values to prerender.

Static output is served as HTML for direct visits and as an RSC payload for client-side navigations, both of which can live on a CDN. Use SSG for documentation, marketing pages, legal pages and blog posts that only change on deploy.`,
      code: {
        language: "tsx",
        filename: "app/docs/[slug]/page.tsx",
        code: `import { getDoc, getAllDocSlugs } from "@/lib/docs";

// Prerender one HTML file per doc at build time.
export async function generateStaticParams() {
  const slugs = await getAllDocSlugs();
  return slugs.map((slug) => ({ slug }));
}

export default async function DocPage({ params }: PageProps<"/docs/[slug]">) {
  const { slug } = await params;
  const doc = await getDoc(slug); // reads local MDX: predictable, build-time work
  return <article dangerouslySetInnerHTML={{ __html: doc.html }} />;
}`,
      },
    },
    {
      title: "SSR: rendering per request",
      body: `A route (or a part of a route) is rendered at request time when it reads **runtime data** (\`cookies()\`, \`headers()\`, \`searchParams\`, unknown \`params\`) or **uncached data** (a database query or \`fetch\` without \`use cache\`).

With Cache Components (Next.js 16), that request-time work must sit behind a \`<Suspense>\` boundary, so the static parts still ship instantly and only the personalised part is server-rendered per request. Without Cache Components (the previous model), reading \`cookies()\` made the **whole route** dynamic.`,
      code: {
        language: "tsx",
        filename: "app/account/page.tsx",
        code: `import { Suspense } from "react";
import { cookies } from "next/headers";
import { getOrdersForSession } from "@/lib/orders";

export default function AccountPage() {
  return (
    <main>
      <h1>Your account</h1> {/* static shell */}
      <Suspense fallback={<p>Loading orders…</p>}>
        <Orders /> {/* rendered per request (SSR) */}
      </Suspense>
    </main>
  );
}

async function Orders() {
  const session = (await cookies()).get("session")?.value;
  const orders = await getOrdersForSession(session);
  return <ul>{orders.map((o) => <li key={o.id}>{o.total}</li>)}</ul>;
}`,
      },
    },
    {
      title: "ISR: static pages that update themselves",
      body: `ISR keeps static performance while allowing content to change without a rebuild. Two triggers exist:

- **Time-based:** after the revalidation window passes, the next request is served the stale page and triggers a background regeneration. With Cache Components the window is the \`revalidate\` value of the \`cacheLife\` profile (for example \`cacheLife("hours")\` → 1 hour).
- **On-demand:** a Server Action or Route Handler (for example a CMS webhook) calls \`revalidateTag\`, \`updateTag\` or \`revalidatePath\`.

For dynamic segments, params you did not list in \`generateStaticParams\` are rendered on first visit and then cached. With Cache Components and Partial Prefetching, unknown params get the **App Shell** instantly and are upgraded in the background.`,
      code: {
        language: "tsx",
        filename: "app/products/[id]/page.tsx",
        code: `import { cacheLife, cacheTag } from "next/cache";

export async function generateStaticParams() {
  // Prerender only the 100 best sellers; the rest are generated on demand.
  const top = await getBestSellerIds(100);
  return top.map((id) => ({ id }));
}

async function getProduct(id: string) {
  "use cache";
  cacheLife("hours");          // regenerate at most about once per hour
  cacheTag(\`product-\${id}\`);  // allow on-demand revalidation from the admin
  return db.product.findUnique({ where: { id } });
}

export default async function ProductPage({ params }: PageProps<"/products/[id]">) {
  const { id } = await params;
  const product = await getProduct(id);
  return <h1>{product?.name}</h1>;
}`,
      },
    },
    {
      title: "CSR: rendering in the browser",
      body: `Client-side rendering in Next.js means a **Client Component** fetches data after it mounts. It is the right tool for data that changes continuously while the user watches (live prices, presence indicators), for data that only matters after interaction (an autocomplete), or for widgets behind login where SEO is irrelevant.

The page around it is still server-rendered or static, so CSR in the App Router is usually *a component*, not a whole page. Prefer a server-rendered first paint plus client updates over a blank page that fetches everything.`,
      code: {
        language: "tsx",
        filename: "app/markets/live-ticker.tsx",
        code: `"use client";
import useSWR from "swr";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export function LiveTicker({ symbol }: { symbol: string }) {
  // Re-fetch every 2 seconds in the browser: CSR for a single widget.
  const { data, error } = useSWR(\`/api/quotes/\${symbol}\`, fetcher, { refreshInterval: 2000 });
  if (error) return <p>Quote unavailable</p>;
  if (!data) return <p>Loading…</p>;
  return <p>{symbol}: {data.price}</p>;
}`,
      },
    },
    {
      title: "Legacy: the Pages Router data functions",
      body: `Before the App Router (and still in the \`pages/\` directory), the strategy was chosen by **which data function a page exported**. You will meet these in existing codebases:

| Pages Router (legacy) | Strategy | App Router equivalent |
| --- | --- | --- |
| \`getStaticProps\` | SSG | Async Server Component with predictable or cached data |
| \`getStaticProps\` + \`revalidate: 60\` | ISR (time-based) | \`use cache\` + \`cacheLife\` (or, without Cache Components, \`export const revalidate = 60\`) |
| \`getStaticPaths\` + \`fallback\` | SSG/ISR for dynamic routes | \`generateStaticParams\` (+ App Shell for unknown params) |
| \`getServerSideProps\` | SSR | Server Component reading runtime/uncached data inside \`<Suspense>\` |
| \`res.revalidate('/path')\` in an API route | On-demand ISR | \`revalidatePath\` / \`revalidateTag\` in a Route Handler or Server Action |
| \`useEffect\` + fetch | CSR | Same idea, in a Client Component (or SWR/React Query) |

These functions do **not** work in the \`app/\` directory.`,
      code: {
        language: "tsx",
        filename: "pages/products/[id].tsx",
        code: `// LEGACY (Pages Router): ISR with getStaticProps + getStaticPaths.
export async function getStaticPaths() {
  return { paths: [{ params: { id: "1" } }], fallback: "blocking" };
}

export async function getStaticProps({ params }) {
  const product = await getProduct(params.id);
  return { props: { product }, revalidate: 60 }; // regenerate at most every 60s
}

export default function ProductPage({ product }) {
  return <h1>{product.name}</h1>;
}`,
      },
    },
  ],

  syntax: {
    body: "The App Router has no strategy keyword. The strategy follows from the APIs you use. This cheat sheet shows the signal for each one (Next.js 16 with Cache Components).",
    code: {
      language: "tsx",
      filename: "app/strategy-cheatsheet.tsx",
      code: `// SSG: only predictable work, or cached data with a long lifetime
export default async function About() { return <h1>About us</h1>; }

// ISR: cached data with a revalidation window and/or a tag
async function getPosts() {
  "use cache";
  cacheLife("hours");
  cacheTag("posts");
  return db.post.findMany();
}

// SSR: runtime or uncached data, behind <Suspense>
async function Cart() {
  const id = (await cookies()).get("cart")?.value;
  return <CartView items={await getCart(id)} />;
}

// CSR: a Client Component that fetches after mount
"use client";
function Live() { const { data } = useSWR("/api/live", fetcher); return <p>{data?.value}</p>; }`,
    },
  },

  examples: [
    {
      id: "swr-timeline",
      title: "Modelling ISR's stale-while-revalidate timeline",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A tiny model of a single ISR page with a 60s revalidation window.
const page = { version: 1, generatedAt: 0 };
const REVALIDATE = 60;

function request(t) {
  const age = t - page.generatedAt;
  if (age < REVALIDATE) {
    console.log(\`t=\${t}s fresh  -> v\${page.version}\`);
    return;
  }
  // Stale: serve the old page now, regenerate in the background.
  console.log(\`t=\${t}s stale  -> v\${page.version} (regenerating)\`);
  page.version += 1;
  page.generatedAt = t;
}

request(10);
request(59);
request(75);  // first request after the window: still gets v1
request(80);  // the regenerated page is now served
request(200);`,
      expectedOutput: `t=10s fresh  -> v1
t=59s fresh  -> v1
t=75s stale  -> v1 (regenerating)
t=80s fresh  -> v2
t=200s stale  -> v2 (regenerating)`,
      explanation: "The visitor who arrives after the window has passed is **not** made to wait: they get the stale version and trigger regeneration. Only later visitors see the new version. This is why ISR has static-like TTFB but data can be up to one window (plus regeneration time) old.",
    },
    {
      id: "strategy-matrix",
      title: "Scoring strategies against requirements",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const strategies = {
  SSG: { ttfb: 3, freshness: 0, cost: 3, seo: 3 },
  ISR: { ttfb: 3, freshness: 2, cost: 2, seo: 3 },
  SSR: { ttfb: 1, freshness: 3, cost: 0, seo: 3 },
  CSR: { ttfb: 2, freshness: 3, cost: 2, seo: 0 },
};

function best(weights) {
  let winner = null;
  let top = -Infinity;
  for (const [name, s] of Object.entries(strategies)) {
    const score = Object.keys(weights).reduce((sum, k) => sum + weights[k] * s[k], 0);
    if (score > top) { top = score; winner = name; }
  }
  return winner;
}

console.log("blog:", best({ ttfb: 2, freshness: 2, cost: 2, seo: 3 }));
console.log("checkout:", best({ ttfb: 1, freshness: 5, cost: 0, seo: 1 }));
console.log("dashboard widget:", best({ ttfb: 1, freshness: 4, cost: 1, seo: 0 }));`,
      expectedOutput: `blog: ISR
checkout: SSR
dashboard widget: CSR`,
      explanation: "Real decisions are not a formula, but making the weights explicit is a useful design-review habit: a blog values SEO and cost, a checkout values correctness, and a dashboard widget behind login does not care about SEO at all.",
    },
    {
      id: "mixed-page",
      title: "One page, four strategies (Next.js 16 with Cache Components)",
      level: "advanced",
      language: "tsx",
      filename: "app/shop/page.tsx",
      code: `import { Suspense } from "react";
import { cookies } from "next/headers";
import { cacheLife, cacheTag } from "next/cache";
import { LivePrice } from "./live-price"; // "use client" + SWR

export default function ShopPage() {
  return (
    <>
      <Hero />                                   {/* SSG: static markup */}
      <FeaturedProducts />                       {/* ISR: cached, tagged */}
      <Suspense fallback={<p>Loading your cart…</p>}>
        <CartSummary />                          {/* SSR: per request */}
      </Suspense>
      <LivePrice symbol="BTC" />                 {/* CSR: browser fetch */}
    </>
  );
}

function Hero() {
  return <h1>Spring sale</h1>;
}

async function FeaturedProducts() {
  "use cache";
  cacheLife("hours");
  cacheTag("featured");
  const products = await db.product.findMany({ where: { featured: true } });
  return <ul>{products.map((p) => <li key={p.id}>{p.name}</li>)}</ul>;
}

async function CartSummary() {
  const cartId = (await cookies()).get("cart")?.value;
  const cart = await getCart(cartId);
  return <p>{cart.items.length} items in your cart</p>;
}`,
      explanation: "With Partial Prerendering, the hero, the cached featured products and the cart fallback form the **static shell** served from the CDN. The cart streams in per request, and the live price is hydrated and refreshed in the browser. The \"strategy\" is chosen per component, not per page.",
    },
    {
      id: "legacy-vs-app",
      title: "Migrating getServerSideProps to the App Router",
      level: "real-world",
      language: "tsx",
      filename: "app/orders/page.tsx",
      code: `// BEFORE (legacy, pages/orders.tsx):
// export async function getServerSideProps({ req }) {
//   const orders = await getOrders(req.cookies.session);
//   return { props: { orders } };
// }

// AFTER (App Router): the component reads the request itself.
import { Suspense } from "react";
import { cookies } from "next/headers";

export default function OrdersPage() {
  return (
    <main>
      <h1>Orders</h1>
      <Suspense fallback={<OrdersSkeleton />}>
        <OrderList />
      </Suspense>
    </main>
  );
}

async function OrderList() {
  const session = (await cookies()).get("session")?.value;
  const orders = await getOrders(session);
  return <ul>{orders.map((o) => <li key={o.id}>#{o.id}: {o.status}</li>)}</ul>;
}`,
      explanation: "`getServerSideProps` blocked the whole page until data was ready. In the App Router, the heading and skeleton ship immediately and only the order list waits for the database. Data fetching moves *into* the component that needs it, and the request-time part is isolated behind a Suspense boundary.",
    },
  ],

  visualization: {
    id: "next-rendering-strategies",
    caption: "Switch between SSG, ISR, SSR and CSR and follow the request. Watch *where* the HTML is produced (build, cache, server or browser) and how that changes time to first byte and how stale the content can be.",
  },

  internals: `### What \`next build\` actually does

During the build, Next.js renders every route's component tree. Anything that completes without request data or uncached I/O is written out as **two artefacts**: HTML (for direct visits) and an **RSC payload** (for client-side navigations). These are the "static" part of SSG and ISR.

### How ISR regenerates

A prerendered entry stores the time it was generated and its lifetime (from \`cacheLife\` or, in the previous model, \`revalidate\`). When a request arrives after the \`revalidate\` window, the server:

1. responds immediately with the cached (stale) entry;
2. renders the route again **in the background**;
3. replaces the entry when the render succeeds. If the render throws, the old entry is kept and retried later.

Only one regeneration runs per entry at a time, so a traffic spike after expiry causes one render, not thousands. Past the \`expire\` limit with no traffic, the next request waits for a fresh render instead of getting stale content.

### Where SSR output goes

Request-time rendering produces a stream: the static shell (if any) first, then each Suspense boundary's HTML as its data resolves (see the Streaming lesson). The output is not stored unless it is wrapped in \`use cache\`.

> [!NOTE]
> In development (\`next dev\`) pages are rendered on every request so you see changes immediately. Always verify static/ISR behaviour with \`next build && next start\`: the build output marks each route as static, partially prerendered or dynamic.`,

  mistakes: [
    {
      title: "Using CSR for content that must be indexed",
      explanation: "If a product description is only fetched in a `useEffect`, crawlers and link previews see an empty shell and the user sees a spinner. Content that should be indexed or shown on first paint belongs in a Server Component (static, ISR or SSR).",
      wrong: { language: "tsx", filename: "app/products/[id]/description.tsx", code: `"use client";\nexport function Description({ id }: { id: string }) {\n  const [text, setText] = useState("");\n  useEffect(() => { fetch(\`/api/products/\${id}\`).then((r) => r.json()).then((p) => setText(p.description)); }, [id]);\n  return <p>{text}</p>;\n}` },
      right: { language: "tsx", filename: "app/products/[id]/description.tsx", code: `export async function Description({ id }: { id: string }) {\n  const product = await getProduct(id); // cached with "use cache"\n  return <p>{product.description}</p>;\n}` },
    },
    {
      title: "Making a whole page dynamic because one widget is personalised",
      explanation: "Reading `cookies()` at the top of a page forces everything below it to wait for the request. Push request-time reads into the small component that needs them and wrap it in `<Suspense>`, so the rest stays in the static shell.",
      wrong: { language: "tsx", filename: "app/page.tsx", code: `export default async function Home() {\n  const user = (await cookies()).get("user")?.value; // whole page waits\n  return <><Hero /><Catalogue /><Greeting name={user} /></>;\n}` },
      right: { language: "tsx", filename: "app/page.tsx", code: `export default function Home() {\n  return (\n    <>\n      <Hero />\n      <Catalogue />\n      <Suspense fallback={null}><Greeting /></Suspense>\n    </>\n  );\n}` },
    },
    {
      title: "Trying to use getStaticProps or getServerSideProps in the app directory",
      explanation: "These Pages Router functions are ignored (or rejected) in `app/`. Fetch data directly in async Server Components and control caching with `use cache` and `cacheLife`.",
      wrong: { language: "tsx", filename: "app/blog/page.tsx", code: `export async function getStaticProps() { /* never called in app/ */ }` },
      right: { language: "tsx", filename: "app/blog/page.tsx", code: `export default async function Blog() {\n  const posts = await getPosts(); // "use cache" inside getPosts\n  return <PostList posts={posts} />;\n}` },
    },
    {
      title: "Choosing a very short revalidation window \"to be safe\"",
      explanation: "A 1-second window on a high-traffic page regenerates constantly and behaves like SSR with extra overhead. If content changes on known events (a CMS publish, an admin edit), use a long lifetime plus on-demand revalidation with tags instead.",
    },
  ],

  bestPractices: [
    "Start from static: make pages prerenderable by default and add request-time rendering only where a component genuinely needs the request.",
    "Choose the strategy per component, not per page: a static shell with one streamed personalised region is usually better than a fully dynamic page.",
    "For content edited in a CMS or admin, prefer a long `cacheLife` plus tag-based on-demand revalidation over short time windows.",
    "Use `generateStaticParams` for the most visited dynamic pages and let the long tail be generated on first visit (ISR).",
    "Reserve CSR for data that changes while the user watches, or that only matters after interaction; keep the first paint server-rendered.",
    "Verify the strategy in production mode (`next build` output and response headers), never only in `next dev`.",
  ],

  interview: [
    {
      question: "Explain the difference between SSR, SSG, ISR and CSR.",
      answer: "They differ in when and where HTML is produced. SSG renders at build time and serves files; SSR renders on the server for each request; ISR serves prerendered/cached HTML and regenerates it in the background after a window or on demand; CSR sends a shell and renders data in the browser after JavaScript loads. The trade-off is TTFB and cost (best for SSG/ISR) versus freshness and access to the request (SSR/CSR).",
      level: "beginner",
    },
    {
      question: "How does ISR avoid making users wait while a page regenerates?",
      answer: "It uses stale-while-revalidate: the first request after the revalidation window is served the cached, stale page immediately and triggers a background render. When that render succeeds the cache entry is replaced, so subsequent visitors see the fresh page. Only past the `expire` limit (no traffic for a long time) does a request block on a fresh render.",
      level: "intermediate",
    },
    {
      question: "How would you migrate a Pages Router page using getServerSideProps to the App Router in Next.js 16?",
      answer: "Make the page an async Server Component tree. Move the data access into the component that uses it, reading the request via `cookies()`/`headers()`/`searchParams` (all async). Wrap that component in `<Suspense>` with a skeleton so the rest of the page can be prerendered as a static shell with Cache Components. Cache any shareable data with `use cache` + `cacheLife`, and replace `res.revalidate` with `revalidatePath`/`revalidateTag`.",
      level: "advanced",
    },
    {
      question: "When is CSR the right choice in a Next.js app?",
      answer: "When data changes continuously while the page is open (live prices, presence), is only needed after interaction (search suggestions), or sits behind login where SEO and first-paint content do not matter. Even then, render the surrounding page on the server and limit CSR to the specific Client Component.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "choose-strategy",
      title: "Choose a rendering strategy from requirements",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`chooseStrategy(req)\` that returns \`"SSG"\`, \`"ISR"\`, \`"SSR"\` or \`"CSR"\` for a component, using these rules **in order**:

1. \`req.liveUpdates\` is \`true\` (data must update while the user watches) → \`"CSR"\`.
2. \`req.personalized\` is \`true\` (depends on cookies, headers or the user) → \`"SSR"\`.
3. \`req.updateEverySeconds\` is \`null\` (only changes on deploy) → \`"SSG"\`.
4. \`req.updateEverySeconds\` is less than \`10\` → \`"SSR"\` (a window that short makes caching pointless).
5. Otherwise → \`"ISR"\`.`,
      requirements: ["Apply the rules in the given order", "Return one of the four strings", "Treat missing booleans as false"],
      input: `chooseStrategy({ personalized: false, liveUpdates: false, updateEverySeconds: 3600 })`,
      expectedOutput: `"ISR"`,
      starter: `function chooseStrategy(req) {
  // Apply the five rules in order.
  return "SSG";
}
`,
      hints: [
        "Write the rules as a sequence of early returns.",
        "Check `liveUpdates` first, then `personalized`, then `updateEverySeconds === null`.",
        "Only compare `updateEverySeconds < 10` after you know it is not null.",
      ],
      tests: [
        { description: "hourly catalogue is ISR", call: `chooseStrategy({ personalized: false, liveUpdates: false, updateEverySeconds: 3600 })`, expected: "ISR" },
        { description: "legal page is SSG", call: `chooseStrategy({ personalized: false, liveUpdates: false, updateEverySeconds: null })`, expected: "SSG" },
        { description: "cart is SSR", call: `chooseStrategy({ personalized: true, liveUpdates: false, updateEverySeconds: 60 })`, expected: "SSR" },
        { description: "live ticker is CSR even if personalised", call: `chooseStrategy({ personalized: true, liveUpdates: true, updateEverySeconds: 1 })`, expected: "CSR" },
        { description: "5-second window falls back to SSR", call: `chooseStrategy({ personalized: false, liveUpdates: false, updateEverySeconds: 5 })`, expected: "SSR", hidden: true },
        { description: "exactly 10 seconds is ISR", call: `chooseStrategy({ updateEverySeconds: 10 })`, expected: "ISR", hidden: true },
      ],
      solution: `function chooseStrategy(req) {
  if (req.liveUpdates) return "CSR";
  if (req.personalized) return "SSR";
  if (req.updateEverySeconds === null) return "SSG";
  if (req.updateEverySeconds < 10) return "SSR";
  return "ISR";
}`,
      explanation: "Order matters: live data cannot be served from any server-side cache, personalised data cannot be shared between users, and only then does the update frequency decide between static, incrementally regenerated and per-request rendering. A sub-10-second window would regenerate almost every request, so rendering per request is simpler and more honest.",
    },
    {
      kind: "code",
      id: "isr-simulator",
      title: "Simulate ISR stale-while-revalidate",
      difficulty: "hard",
      language: "javascript",
      prompt: `A page is generated as version \`1\` at time \`0\`. Write \`serve(requestTimes, revalidateSeconds, regenSeconds)\` that returns the version number served to each request (times are ascending, in seconds).

Rules for each request at time \`t\`:
1. If a regeneration has **finished** (its finish time is \`<= t\`), apply it first: the version increases by 1 and \`generatedAt\` becomes the finish time.
2. If \`t - generatedAt >= revalidateSeconds\` and **no regeneration is in progress**, start one that finishes at \`t + regenSeconds\`.
3. Serve the current version (stale or not).`,
      requirements: ["Return an array with one version per request", "Never run two regenerations at once", "A regeneration only becomes visible after it finishes"],
      input: "serve([5, 61, 62, 70, 130], 60, 5)",
      expectedOutput: "[1, 1, 1, 2, 2]",
      starter: `function serve(requestTimes, revalidateSeconds, regenSeconds) {
  let version = 1;
  return requestTimes.map((t) => version);
}
`,
      hints: [
        "Track three variables: `version`, `generatedAt` and `regenFinishesAt` (null when idle).",
        "At the start of each request, check whether `regenFinishesAt !== null && regenFinishesAt <= t`.",
        "Push the current version *after* possibly starting a new regeneration: the requester still gets the stale page.",
      ],
      tests: [
        { description: "basic timeline", call: "serve([5, 61, 62, 70, 130], 60, 5)", expected: [1, 1, 1, 2, 2] },
        { description: "no requests after window", call: "serve([1, 2, 3], 60, 5)", expected: [1, 1, 1] },
        { description: "slow regeneration keeps serving stale", call: "serve([10, 12, 30, 41], 10, 30)", expected: [1, 1, 1, 2] },
        { description: "regeneration finishing exactly at request time is applied", call: "serve([60, 65], 60, 5)", expected: [1, 2] },
        { description: "multiple cycles", call: "serve([100, 101, 200, 201, 300], 50, 1)", expected: [1, 2, 2, 3, 3], hidden: true },
      ],
      solution: `function serve(requestTimes, revalidateSeconds, regenSeconds) {
  let version = 1;
  let generatedAt = 0;
  let regenFinishesAt = null;
  const served = [];
  for (const t of requestTimes) {
    if (regenFinishesAt !== null && regenFinishesAt <= t) {
      version += 1;
      generatedAt = regenFinishesAt;
      regenFinishesAt = null;
    }
    if (regenFinishesAt === null && t - generatedAt >= revalidateSeconds) {
      regenFinishesAt = t + regenSeconds;
    }
    served.push(version);
  }
  return served;
}`,
      explanation: "This is the core of ISR: expiry never blocks a visitor, a single background regeneration is in flight at most, and its result becomes visible to the first request after it completes. Notice that content can be stale for up to `revalidateSeconds` plus the time until the next visit plus `regenSeconds`.",
    },
    {
      kind: "self-check",
      id: "audit-strategies",
      title: "Audit the strategies of a real site",
      difficulty: "medium",
      language: "text",
      prompt: "Pick an e-commerce site you know (or design one) with a home page, category pages, product pages, a cart, a checkout and an order-tracking page. For each page, and for at least two components inside the product page, choose SSG, ISR, SSR or CSR and justify the choice in one sentence. Then name the App Router APIs you would use for each.",
      requirements: ["Cover at least 6 pages", "Split the product page into components with different strategies", "Name the concrete Next.js 16 APIs"],
      hints: ["Ask: does it depend on the user? How often does it change? Does it need SEO?", "Product details can be ISR while stock or price-for-you is SSR or CSR."],
      checklist: [
        "Home and category pages use static/ISR with `use cache` + `cacheLife` and tags for on-demand updates",
        "Product details are ISR with `generateStaticParams` for top sellers and on-demand generation for the rest",
        "Cart and checkout read `cookies()` inside `<Suspense>` (SSR), never cached across users",
        "At least one CSR component is justified by live updates or post-interaction data",
        "Each choice mentions the trade-off (TTFB, freshness, cost or SEO) that decided it",
      ],
      solution: "Home: ISR (`use cache`, `cacheLife('hours')`, tag 'home'). Category: ISR with tag per category. Product: details ISR (`generateStaticParams` for top 1,000, `cacheTag('product-id')`), personalised price/recommendations SSR behind `<Suspense>`, stock counter CSR with SWR polling. Cart and checkout: SSR (cookies, no shared cache). Order tracking: SSR shell + CSR live status. Legal pages: SSG.",
      explanation: "Real apps mix strategies. The goal is to serve as much as possible from the static shell and cache, and pay for request-time rendering only where data is user-specific or must be exact.",
    },
  ],

  quiz: [
    {
      id: "q-isr-first-visitor",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "A page uses ISR with a 60-second window. It was generated 90 seconds ago. What does the next visitor receive?",
      options: [
        "They wait while a fresh page is rendered",
        "The stale page immediately, while a regeneration runs in the background",
        "A 404 until regeneration finishes",
        "The page rendered in the browser with CSR",
      ],
      answer: 1,
      optionNotes: ["Blocking only happens past the `expire` limit, not the `revalidate` window.", null, "Expired ISR entries are never replaced by an error page.", "ISR is a server-side caching strategy."],
      explanation: "ISR uses stale-while-revalidate: the visitor gets the cached page instantly and triggers a background render. Later visitors see the new version.",
    },
    {
      id: "q-csr-seo",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Content that is only fetched inside a Client Component's `useEffect` is present in the initial HTML response.",
      answer: false,
      explanation: "Effects run in the browser after hydration, so the initial HTML contains only what rendered before the fetch (usually a loading state).",
    },
    {
      id: "q-legacy-mapping",
      format: "single",
      category: "completion",
      difficulty: "medium",
      prompt: "Which App Router API replaces the Pages Router's `getStaticPaths` for choosing which dynamic pages to prerender?",
      options: ["generateMetadata", "generateStaticParams", "getStaticProps", "cacheTag"],
      answer: 1,
      explanation: "`generateStaticParams` returns the list of params to prerender at build time; other params are rendered on demand (and, with Cache Components, served the App Shell first).",
    },
    {
      id: "q-pick-strategies",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "A news site publishes articles from a CMS several times a day and shows a \"logged in as\" badge in the header. Which choices are sound? (Select all that apply)",
      options: [
        "Cache article content with `use cache`, a long `cacheLife` and a tag revalidated by a CMS webhook",
        "Render the badge per request inside `<Suspense>`",
        "Read `cookies()` at the top of the root layout so every article knows the user",
        "Fetch the article body in the browser with `useEffect` to keep it fresh",
      ],
      answers: [0, 1],
      optionNotes: [null, null, "That makes every route wait for the request and defeats the static shell.", "Article bodies need SEO and a fast first paint; CSR hurts both."],
      explanation: "Shared content belongs in a long-lived cache invalidated on publish; the per-user badge is the only request-time part and should be isolated behind a Suspense boundary.",
    },
    {
      id: "q-gssp-text",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Name the legacy Pages Router function that rendered a page on every request (SSR).",
      accepted: ["getServerSideProps", "getServerSideProps()"],
      explanation: "`getServerSideProps` ran on every request in the Pages Router. In the App Router, Server Components read request data directly.",
    },
    {
      id: "q-short-window",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A team sets a 1-second revalidation window on their busiest page \"so it is always fresh\". What is the main problem?",
      options: [
        "Next.js rejects windows under 60 seconds",
        "The page regenerates almost constantly, costing like SSR while still serving slightly stale data",
        "The page becomes client-side rendered",
        "Crawlers can no longer index it",
      ],
      answer: 1,
      explanation: "A tiny window removes the benefit of caching. Prefer a sensible window plus on-demand revalidation, or render per request if exactness matters. With Cache Components, very short lifetimes (like the `seconds` profile) are excluded from the prerender entirely and become dynamic holes.",
    },
  ],

  recap: [
    "SSG renders at build time, SSR per request, ISR from cache with background regeneration, CSR in the browser.",
    "The trade-off is TTFB and cost (SSG/ISR win) versus freshness and access to the request (SSR/CSR win).",
    "In the App Router the strategy follows from the APIs you use; there is no per-page strategy function.",
    "ISR serves stale content while regenerating: visitors never wait unless the entry has fully expired.",
    "Next.js 16 with Cache Components lets one page combine a static shell, cached sections, streamed per-request parts and client-rendered widgets.",
    "`getStaticProps`, `getServerSideProps` and `getStaticPaths` are Pages Router (legacy) APIs; their App Router equivalents are Server Components, `use cache`/`cacheLife` and `generateStaticParams`.",
  ],

  flashcards: [
    { id: "fc-isr", kind: "definition", front: "What is ISR?", back: "Incremental Static Regeneration: serve prerendered/cached HTML and regenerate it in the background after a time window or on demand (stale-while-revalidate)." },
    { id: "fc-ssr-signal", kind: "concept", front: "What makes a component render at request time in the App Router?", back: "Reading runtime data (`cookies()`, `headers()`, `searchParams`, unknown `params`) or uncached I/O. With Cache Components it must sit inside `<Suspense>`." },
    { id: "fc-legacy", kind: "syntax", front: "App Router replacement for `getStaticPaths`?", back: "`generateStaticParams()` exported from the dynamic route's page or layout." },
    { id: "fc-csr", kind: "mistake", front: "Why not fetch SEO-relevant content in `useEffect`?", back: "It is absent from the initial HTML, so crawlers and first paint see only a loading state." },
    { id: "fc-mix", kind: "interview", front: "Can one App Router page use several strategies?", back: "Yes: static shell, `use cache` sections (ISR-like), Suspense-wrapped request-time parts (SSR) and Client Components fetching in the browser (CSR)." },
  ],

  references: [
    { label: "Next.js: Caching (Cache Components)", url: "https://nextjs.org/docs/app/getting-started/caching" },
    { label: "Next.js: Incremental Static Regeneration", url: "https://nextjs.org/docs/app/guides/incremental-static-regeneration" },
    { label: "Next.js: generateStaticParams", url: "https://nextjs.org/docs/app/api-reference/functions/generate-static-params" },
    { label: "Next.js: Rendering philosophy", url: "https://nextjs.org/docs/app/guides/rendering-philosophy" },
  ],
};

export default ssrSsgIsrCsr;
