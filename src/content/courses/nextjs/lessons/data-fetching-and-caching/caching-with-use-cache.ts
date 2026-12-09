import type { Lesson } from "@/types/content";

const cachingWithUseCache: Lesson = {
  slug: "caching-with-use-cache",
  title: "Caching with use cache, cacheLife and cacheTag",
  level: "advanced",
  minutes: 45,
  summary: "Learn every layer where Next.js 16 stores cached results, how `use cache` builds cache keys, what `cacheLife` profiles mean, and how the previous caching model differed.",
  objectives: [
    "Name the cache layers in a Next.js 16 app and what each one stores",
    "Cache data and UI with `use cache`, and explain how cache keys are built",
    "Pick and define `cacheLife` profiles using `stale`, `revalidate` and `expire`",
    "Predict when a cached result joins the static shell and when it becomes a dynamic hole",
    "Recognise previous-model caching (`fetch` options, `unstable_cache`, segment config) and version differences",
  ],
  keyConcepts: ["use cache", "cacheLife", "cacheTag", "Cache key", "stale / revalidate / expire", "use cache: remote", "use cache: private", "Client router cache"],

  what: `**Caching** stores the result of data fetching or rendering so later requests can reuse it instead of doing the work again.

In Next.js 16 with Cache Components, caching is **explicit**. You mark an async function or component with the \`"use cache"\` directive, give it a lifetime with \`cacheLife(...)\`, and optionally label it with \`cacheTag(...)\` so it can be invalidated on demand. Nothing is cached unless you say so (the opposite of Next.js 14, where \`fetch\` was cached by default).

A cached result is serialised into an RSC payload, which Next.js can store in several places: the prerendered static shell, a server-side cache (in-memory by default, or a remote handler), and the browser's client cache.`,

  why: `Most pages read the same data for every visitor: product catalogues, blog posts, navigation menus, exchange rates. Recomputing them on every request wastes database capacity, adds latency and costs money. Caching lets you:

- put shared data into the **static shell** so it is served from a CDN;
- protect databases and rate-limited third-party APIs from traffic spikes;
- give users instant back/forward and prefetched navigations from the **client cache**.

But caches are also the most common source of "why is my page showing old data?" bugs. The explicit model exists so you can look at a function and know exactly how long its result lives and how to invalidate it.`,

  how: `When a function marked with \`"use cache"\` is called:

1. Next.js computes a **cache key** from: the function's ID (a hash of its location and signature), its **serialisable arguments** (props for components), values it **captures from outer scopes** (bound as arguments automatically), an implementation hash of its module graph and the Next.js version (or the build ID in some setups), and the runtime environment variables it reads.
2. It looks the key up in the cache handler. On a **hit** within the lifetime, the stored RSC payload is returned without running the function.
3. On a **miss**, the function runs in an isolated environment (no \`cookies()\`/\`headers()\`), its return value is serialised and stored with its \`cacheLife\` and tags.
4. Lifetimes follow three numbers. **\`stale\`**: how long the *client* may reuse it without asking the server. **\`revalidate\`**: after this, the next request is served the cached value and triggers a background refresh. **\`expire\`**: after this with no requests, the next request waits for a fresh value.
5. At build time, cached results with a long enough lifetime become part of the **static shell**; short-lived ones become dynamic holes.`,

  subtopics: [
    {
      title: "Where cached results live",
      body: `A cached result can be stored in several layers:

| Layer | What it stores | Scope | Controlled by |
| --- | --- | --- | --- |
| Prerendered output | HTML + RSC payload of the static shell (and ISR upgrades) | per deployment, on disk or platform storage behind a CDN | \`revalidate\`/\`expire\` |
| Server cache (\`use cache\`) | serialised results | per instance, in-memory LRU by default; ephemeral on serverless | \`cacheLife\`, tags |
| Remote cache (\`use cache: remote\`) | serialised results | shared across instances via a cache handler (Redis, KV…) | \`cacheLife\`, tags |
| Client cache | RSC payloads from navigations and prefetches | per browser tab | \`stale\` (min 30 s) |
| \`use cache: private\` | results that read cookies/headers | browser only, never stored on the server | \`cacheLife\` |

Request-scoped **memoisation** (\`fetch\` dedup, \`React.cache\`) is *not* a cache layer: it lives for one render pass only.`,
    },
    {
      title: "Data-level and UI-level caching",
      body: `\`"use cache"\` can be placed:

- at the top of an **async data function** (\`getProducts()\`): reuse data across many components and routes;
- at the top of a **component, layout or page**: cache rendered output, including everything it fetched;
- at the top of a **file**: every exported async function in it is cached.

Data-level caching is the more flexible default. UI-level caching is useful for expensive render trees whose inputs are few (for example a mega-menu or a markdown-rendered article).`,
      code: {
        language: "tsx",
        filename: "app/lib/data.ts",
        code: `import { cacheLife, cacheTag } from "next/cache";

export async function getProducts(category: string) {
  "use cache";
  cacheLife("hours");
  cacheTag("products", \`category-\${category}\`);
  return db.product.findMany({ where: { category } }); // category is part of the key
}

export async function MegaMenu() {
  "use cache";
  cacheLife("days");
  const sections = await getMenuSections();
  return <nav>{sections.map((s) => <MenuSection key={s.id} section={s} />)}</nav>;
}`,
      },
    },
    {
      title: "cacheLife profiles",
      body: `Every \`use cache\` scope should call \`cacheLife\` with a preset profile or an object (omitted fields inherit from \`default\`). The presets:

| Profile | \`stale\` | \`revalidate\` | \`expire\` |
| --- | --- | --- | --- |
| \`default\` | 5m | 15m | never |
| \`seconds\` | 30s | 1s | 60s |
| \`minutes\` | 5m | 1m | 1h |
| \`hours\` | 5m | 1h | 1d |
| \`days\` | 5m | 1d | 1w |
| \`weeks\` | 5m | 1w | 30d |
| \`max\` | 5m | 30d | 1y |

You can define custom named profiles (or redefine built-ins) under \`cacheLife\` in \`next.config.ts\`. \`expire\` must be longer than \`revalidate\`. If several \`cacheLife\` calls run in one invocation, the shortest values win.`,
      code: {
        language: "typescript",
        filename: "next.config.ts",
        code: `import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  cacheLife: {
    editorial: { stale: 600, revalidate: 3600, expire: 86400 }, // seconds
  },
};

export default nextConfig;
// usage: cacheLife("editorial")`,
      },
    },
    {
      title: "Lifetimes, the static shell and nesting",
      body: `A lifetime decides where a result can be delivered from:

- \`revalidate: 0\` or \`expire\` under 5 minutes: **excluded from prerenders**, a dynamic hole resolved at request time (needs \`<Suspense>\`). Of the presets, only \`seconds\` falls here.
- \`stale\` under 30 seconds: excluded from prerenders (a prefetch would expire before the click).
- \`stale\` of at least 30 seconds but under 5 minutes: prerendered, but not part of the route's App Shell.

**Nesting:** an outer cache with an explicit \`cacheLife\` uses its own lifetime regardless of inner caches. Without one, the outer cache uses \`default\`, which inner caches can only *shorten*. Nesting a short-lived cache inside an outer cache without an explicit \`cacheLife\` is an error during prerendering, to prevent accidental short lifetimes.`,
    },
    {
      title: "Cache keys and serialisation constraints",
      body: `Arguments and return values must be serialisable: arguments use Server Component serialisation (primitives, plain objects, arrays, Dates, Maps, Sets, typed arrays, promises…), return values use Client Component serialisation (which also allows JSX). Class instances and functions cannot be arguments unless they are **passed through** without being read (for example \`children\` or a Server Action prop).

Other rules:

- Runtime APIs (\`cookies()\`, \`headers()\`, \`searchParams\`) cannot be read inside the cached scope. Read them outside and pass values in.
- Captured outer variables become part of the key, so a closure over \`userId\` is cached per user automatically.
- Errors thrown inside a cached function are reconstructed for the caller: custom classes and properties are lost. Return \`{ ok: false, code }\` for expected failures.
- \`React.cache\` runs in an isolated scope inside \`use cache\`.`,
    },
    {
      title: "Legacy: the previous caching model",
      body: `Without Cache Components (Next.js 15, or 16 with the flag off) caching is configured differently:

- \`fetch(url, { cache: "force-cache" })\` caches a request; \`{ next: { revalidate: 3600, tags: ["posts"] } }\` sets a lifetime and tags.
- \`unstable_cache(fn, keyParts, { tags, revalidate })\` caches non-\`fetch\` functions.
- Route segment config: \`export const revalidate\`, \`dynamic\`, \`fetchCache\`.

**Version history worth knowing:** in **Next.js 14**, \`fetch\` was cached by default (\`force-cache\`), \`GET\` Route Handlers were cached by default, and the client Router Cache reused dynamic pages for 30 seconds. **Next.js 15** made \`fetch\` and \`GET\` handlers uncached by default and set the client cache's dynamic stale time to 0. **Next.js 16** introduced Cache Components and \`use cache\` as the explicit model, and stabilised \`cacheLife\`/\`cacheTag\` (no more \`unstable_\` prefix).`,
      code: {
        language: "typescript",
        filename: "app/lib/legacy-data.ts",
        code: `// PREVIOUS MODEL (no cacheComponents)
import { unstable_cache } from "next/cache";

export const getPosts = () =>
  fetch("https://cms.example.com/posts", { next: { revalidate: 3600, tags: ["posts"] } }).then((r) => r.json());

export const getUser = unstable_cache(
  async (id: string) => db.user.findUnique({ where: { id } }),
  ["user"],                       // key prefix
  { tags: ["users"], revalidate: 600 },
);`,
      },
    },
  ],

  syntax: {
    body: "The Cache Components caching API (all from `next/cache`).",
    code: {
      language: "tsx",
      filename: "app/lib/catalog.ts",
      code: `import { cacheLife, cacheTag } from "next/cache";

export async function getCategory(slug: string) {
  "use cache";                     // or "use cache: remote" / "use cache: private"
  cacheLife("days");               // preset, custom name, or { stale, revalidate, expire }
  cacheTag("categories", \`category-\${slug}\`); // labels for revalidateTag / updateTag
  return db.category.findUnique({ where: { slug } });
}`,
    },
  },

  examples: [
    {
      id: "use-cache-model",
      title: "A model of use cache: keys, hits and lifetimes",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const store = new Map();
let now = 0;
let dbCalls = 0;

function useCache(fnId, fn, life) {
  return async (...args) => {
    const key = fnId + JSON.stringify(args);
    const entry = store.get(key);
    if (entry && now - entry.at < life.revalidate) return "HIT " + entry.value;
    const value = await fn(...args);
    store.set(key, { value, at: now });
    return "MISS " + value;
  };
}

const getPrice = useCache("getPrice", async (sku) => {
  dbCalls++;
  return sku + "=" + (10 + dbCalls);
}, { revalidate: 3600 });

console.log(await getPrice("A"));  // first call
console.log(await getPrice("A"));  // same key
console.log(await getPrice("B"));  // different argument, different key
now = 4000;                        // past revalidate
console.log(await getPrice("A"));
console.log("db calls:", dbCalls);`,
      expectedOutput: `MISS A=11
HIT A=11
MISS B=12
MISS A=13
db calls: 3`,
      explanation: "Arguments are part of the key, so `A` and `B` are separate entries. This model recomputes synchronously after the window; real Next.js serves the stale entry and refreshes in the background until `expire` is reached (see the exercise below).",
    },
    {
      id: "static-cached-mix",
      title: "UI-level caching of an expensive component",
      level: "intermediate",
      language: "tsx",
      filename: "app/docs/[...slug]/page.tsx",
      code: `import { cacheLife, cacheTag } from "next/cache";

export default async function DocPage({ params }: PageProps<"/docs/[...slug]">) {
  const { slug } = await params;
  return <RenderedDoc path={slug.join("/")} />;
}

async function RenderedDoc({ path }: { path: string }) {
  "use cache";
  cacheLife("max");                 // docs change only on publish
  cacheTag("docs", \`doc-\${path}\`);
  const source = await cms.getMarkdown(path);
  const html = await renderMarkdownWithHighlighting(source); // expensive
  return <article dangerouslySetInnerHTML={{ __html: html }} />;
}`,
      explanation: "The cache key includes `path` (a prop), so each document has one entry. `max` keeps it in the static shell for up to 30 days between revalidations; the CMS publish webhook calls `revalidateTag('doc-<path>', 'max')` to refresh just that page.",
    },
    {
      id: "remote-private",
      title: "Choosing between use cache, remote and private",
      level: "advanced",
      language: "tsx",
      filename: "app/lib/pricing.ts",
      code: `import { cacheLife, cacheTag } from "next/cache";
import { cookies } from "next/headers";

// Shared, expensive, high hit rate across many serverless instances
export async function getExchangeRates() {
  "use cache: remote";               // stored by a cache handler (e.g. Redis)
  cacheLife("minutes");
  cacheTag("fx");
  return fetch("https://fx.example.com/latest").then((r) => r.json());
}

// Per-user data that reads cookies directly: cached only in the browser
export async function getRecentlyViewed() {
  "use cache: private";
  cacheLife({ stale: 60 });
  const ids = (await cookies()).get("recent")?.value?.split(",") ?? [];
  return db.product.findMany({ where: { id: { in: ids } } });
}`,
      explanation: "The default in-memory handler is per instance and ephemeral on serverless, so a popular shared value can be recomputed on every cold instance. `use cache: remote` moves it to a durable shared handler (a network round trip that pays off at high hit rates). `use cache: private` is the escape hatch for functions that must read cookies or headers: results are never stored server-side, but can be included in prefetches and reused in the browser.",
    },
    {
      id: "nested-lifetimes",
      title: "Real-world: explicit lifetimes for nested caches",
      level: "real-world",
      language: "tsx",
      filename: "app/dashboard/page.tsx",
      code: `import { Suspense } from "react";
import { cacheLife } from "next/cache";

// Inner widget: real-time, short-lived
async function LiveVisitors() {
  "use cache: remote";
  cacheLife("seconds");          // becomes a dynamic hole
  return <p>{await analytics.countLiveVisitors()} online</p>;
}

// Outer cached section with an explicit lifetime
async function Overview() {
  "use cache";
  cacheLife("hours");            // explicit: does not inherit the inner lifetime
  const report = await analytics.getDailyReport();
  return <ReportTable report={report} />;
}

export default function Dashboard() {
  return (
    <>
      <Overview />
      <Suspense fallback={<p>… online</p>}>
        <LiveVisitors />
      </Suspense>
    </>
  );
}`,
      explanation: "Keeping the short-lived widget out of the long-lived section, with its own Suspense boundary, lets `Overview` join the static shell while the visitor count stays live. Had `LiveVisitors` been rendered inside a `use cache` scope without an explicit `cacheLife`, Next.js would raise an error during prerendering rather than silently shortening the outer lifetime.",
    },
  ],

  visualization: {
    id: "next-caching",
    caption: "Follow a request through each cache layer: client cache, static shell on the CDN, server `use cache` entries and the data source. Change a profile's `stale`, `revalidate` and `expire` and watch which layer answers and when a background refresh starts.",
  },

  internals: `### What a cache entry contains

A \`use cache\` entry is the serialised **RSC payload** of the function's return value (data or rendered UI), plus metadata: the lifetime (\`stale\`, \`revalidate\`, \`expire\`), the time it was created and its tags. Because the payload is the same format used for navigation, an entry can be embedded in prerendered HTML, stored in a handler, or sent straight to the browser.

### The cache key

The key combines the function ID (hash of location and signature), the serialised arguments (including captured closure variables), an implementation hash of the function's module and its imports plus the Next.js version, and a hash of runtime environment variables it reads. With Turbopack production builds, unchanged code keeps the same key across deploys, so entries in a durable remote handler can survive a redeploy; with webpack, in development, or when env access cannot be analysed statically, the build ID (or \`deploymentId\`) is used instead, so a new build starts fresh.

### Cache handlers

Storage is pluggable through \`cacheHandlers\` in \`next.config\`. The default is an in-memory LRU per server instance (size via \`cacheMaxMemorySize\`). On serverless, entries typically do not survive between invocations, which is why build-time prerendering and \`use cache: remote\` matter there. For multiple instances, tags must be coordinated across instances (distributed tag coordination) so an invalidation on one instance reaches the others.

### Client side

The server sends each response's stale time in the \`x-nextjs-stale-time\` header; the client router keeps payloads for that long (minimum 30 seconds) before asking again. Draft Mode bypasses caches entirely: cached functions re-execute and results are not stored.`,

  mistakes: [
    {
      title: "Reading cookies() inside a cached function",
      explanation: "Cached scopes are shared and cannot depend on the request. Read the cookie outside and pass the value as an argument (it becomes part of the key), or use `use cache: private` if you truly must read it inside.",
      wrong: { language: "tsx", code: `async function getTheme() {\n  "use cache";\n  return (await cookies()).get("theme")?.value; // error\n}` },
      right: { language: "tsx", code: `async function getThemeAssets(theme: string) {\n  "use cache";\n  cacheLife("days");\n  return loadThemeAssets(theme);\n}` },
    },
    {
      title: "Omitting cacheLife",
      explanation: "Without `cacheLife`, the implicit `default` profile (15 min revalidate, never expires) applies and inner caches can silently shorten it. Always state the lifetime at the call site.",
      wrong: { language: "tsx", code: `async function getMenu() {\n  "use cache";\n  return cms.getMenu();\n}` },
      right: { language: "tsx", code: `async function getMenu() {\n  "use cache";\n  cacheLife("days");\n  cacheTag("menu");\n  return cms.getMenu();\n}` },
    },
    {
      title: "Passing a class instance as a cached function argument",
      explanation: "Arguments must be serialisable with Server Component serialisation; class instances throw. Pass plain data (ids, primitives, plain objects).",
      wrong: { language: "tsx", code: `async function getReport(range: DateRange /* class instance */) {\n  "use cache";\n  return db.report(range.from, range.to);\n}` },
      right: { language: "tsx", code: `async function getReport(from: string, to: string) {\n  "use cache";\n  cacheLife("hours");\n  return db.report(from, to);\n}` },
    },
    {
      title: "Caching per-user data in a shared cache by accident",
      explanation: "If a cached function closes over or receives a user id, the result is keyed per user (fine). If it instead reads user-specific data from a global or a module variable that is not part of the key, every user can see the first user's data. Keep inputs explicit.",
    },
    {
      title: "Relying on the Next.js 14 fetch default after upgrading",
      explanation: "Apps upgraded from v14 often assumed `fetch` was cached and silently started hitting APIs on every request in v15+. Audit fetches and add explicit caching.",
    },
  ],

  bestPractices: [
    "Pair every `use cache` with an explicit `cacheLife` and at least one meaningful `cacheTag`.",
    "Prefer data-level caching of small, reusable functions; cache UI when rendering itself is expensive.",
    "Pass runtime values in as arguments instead of reading them inside cached scopes.",
    "Use long lifetimes plus on-demand tag invalidation for CMS-style content instead of short time windows.",
    "Use `use cache: remote` only for shared values with a high hit rate on multi-instance or serverless deployments.",
    "Return serialisable result objects for expected failures; do not rely on custom error classes crossing the cache boundary.",
  ],

  interview: [
    {
      question: "What makes up the cache key of a `use cache` function?",
      answer: "The function ID (hash of its location and signature), its serialised arguments, any captured outer variables (bound as arguments), an implementation hash of its module graph plus the Next.js version (or the build ID / deploymentId in some setups), and the runtime env vars it reads. In development an HMR hash is added.",
      level: "advanced",
    },
    {
      question: "Explain stale, revalidate and expire in cacheLife.",
      answer: "`stale` is client-side: how long the router may reuse a payload without checking the server (minimum 30 s). `revalidate` is server-side: after it, the next request gets the cached value and triggers a background refresh. `expire` is the hard limit: after it with no traffic, the next request waits for fresh content. `expire` must exceed `revalidate`.",
      level: "intermediate",
    },
    {
      question: "How did caching defaults change between Next.js 14, 15 and 16?",
      answer: "v14 cached `fetch` and `GET` Route Handlers by default and kept dynamic pages in the client Router Cache for 30 s. v15 made them uncached by default and set the dynamic stale time to 0. v16 introduced Cache Components, where caching is entirely opt-in with `use cache`, `cacheLife` and `cacheTag`, and removed the segment-config approach when enabled.",
      level: "intermediate",
    },
    {
      question: "When would you use `use cache: remote` or `use cache: private`?",
      answer: "`remote` when a shared result is expensive and requested often across many instances (serverless or horizontally scaled), so a durable shared handler avoids recomputation; it costs a network hop. `private` when a function must read cookies/headers directly (e.g. compliance constraints) and you still want it in prefetches: results live only in the browser.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "cache-state",
      title: "Decide the state of a cache entry",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`cacheState(entry, now)\` returning \`"fresh"\`, \`"stale"\` (serve it and revalidate in the background) or \`"expired"\` (the request must wait). Times are in seconds.

\`entry\` has \`createdAt\` and either \`profile\` (a preset name) or inline \`revalidate\`/\`expire\` numbers; omitted inline values inherit from \`default\`. Use these presets (seconds, \`Infinity\` = never):

| profile | revalidate | expire |
| --- | --- | --- |
| default | 900 | Infinity |
| seconds | 1 | 60 |
| minutes | 60 | 3600 |
| hours | 3600 | 86400 |
| days | 86400 | 604800 |
| weeks | 604800 | 2592000 |
| max | 2592000 | 31536000 |

With \`age = now - createdAt\`: \`age < revalidate\` → fresh; otherwise \`age < expire\` → stale; otherwise expired.`,
      requirements: ["Support preset names", "Support inline values with default inheritance", "Boundaries: age equal to revalidate is stale, equal to expire is expired"],
      input: `cacheState({ createdAt: 0, profile: "hours" }, 7200)`,
      expectedOutput: `"stale"`,
      starter: `function cacheState(entry, now) {
  return "fresh";
}
`,
      hints: [
        "Store the presets in an object of `{ revalidate, expire }`.",
        "Resolve the lifetime first: `entry.profile ? presets[entry.profile] : { ...presets.default, ...inline }`.",
        "Be careful to only copy inline fields that are actually defined.",
      ],
      tests: [
        { description: "hours profile, 30 minutes old", call: `cacheState({ createdAt: 0, profile: "hours" }, 1800)`, expected: "fresh" },
        { description: "hours profile, 2 hours old", call: `cacheState({ createdAt: 0, profile: "hours" }, 7200)`, expected: "stale" },
        { description: "hours profile, 25 hours old", call: `cacheState({ createdAt: 0, profile: "hours" }, 90000)`, expected: "expired" },
        { description: "default never expires", call: `cacheState({ createdAt: 0, profile: "default" }, 1000000000)`, expected: "stale" },
        { description: "inline revalidate inherits expire from default", call: `cacheState({ createdAt: 100, revalidate: 60 }, 200)`, expected: "stale" },
        { description: "seconds profile expires after a minute", call: `[cacheState({ createdAt: 0, profile: "seconds" }, 0.5), cacheState({ createdAt: 0, profile: "seconds" }, 61)]`, expected: ["fresh", "expired"], hidden: true },
        { description: "exact boundaries", call: `[cacheState({ createdAt: 0, revalidate: 10, expire: 20 }, 10), cacheState({ createdAt: 0, revalidate: 10, expire: 20 }, 20)]`, expected: ["stale", "expired"], hidden: true },
      ],
      solution: `const PRESETS = {
  default: { revalidate: 900, expire: Infinity },
  seconds: { revalidate: 1, expire: 60 },
  minutes: { revalidate: 60, expire: 3600 },
  hours: { revalidate: 3600, expire: 86400 },
  days: { revalidate: 86400, expire: 604800 },
  weeks: { revalidate: 604800, expire: 2592000 },
  max: { revalidate: 2592000, expire: 31536000 },
};

function cacheState(entry, now) {
  let life;
  if (entry.profile) {
    life = PRESETS[entry.profile];
  } else {
    life = { ...PRESETS.default };
    if (entry.revalidate !== undefined) life.revalidate = entry.revalidate;
    if (entry.expire !== undefined) life.expire = entry.expire;
  }
  const age = now - entry.createdAt;
  if (age < life.revalidate) return "fresh";
  if (age < life.expire) return "stale";
  return "expired";
}`,
      explanation: "This is the server-side half of a cache profile: within `revalidate` the entry is served as is; between `revalidate` and `expire` it is served while a background refresh runs (stale-while-revalidate); past `expire` the request blocks on fresh work. Inline profiles inherit missing fields from `default`, exactly as in Next.js.",
    },
    {
      kind: "code",
      id: "prerender-placement",
      title: "Will this cache join the static shell?",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`prerenderPlacement(life)\` where \`life\` is a preset name or an inline object \`{ stale?, revalidate?, expire? }\` (seconds; omitted fields inherit from \`default\` = \`{ stale: 300, revalidate: 900, expire: Infinity }\`). Presets: \`seconds\` = \`{ stale: 30, revalidate: 1, expire: 60 }\`, and \`minutes\`, \`hours\`, \`days\`, \`weeks\`, \`max\` all have \`stale: 300\` with long \`revalidate\`/\`expire\` (\`minutes\`: 60/3600, \`hours\`: 3600/86400, \`days\`: 86400/604800, \`weeks\`: 604800/2592000, \`max\`: 2592000/31536000).

Return:
- \`"hole"\` if \`revalidate === 0\`, or \`expire < 300\`, or \`stale < 30\` (excluded from prerenders);
- \`"prerender-only"\` if \`stale < 300\` (prerendered but not in the App Shell);
- otherwise \`"app-shell"\`.`,
      requirements: ["Resolve presets and inline objects", "Apply the three thresholds in order", "Inline values inherit from default"],
      input: `prerenderPlacement("seconds")`,
      expectedOutput: `"hole"`,
      starter: `function prerenderPlacement(life) {
  return "app-shell";
}
`,
      hints: [
        "Normalise first: a string becomes its preset object; an object is merged over the default.",
        "Check the `hole` conditions before the `prerender-only` condition.",
      ],
      tests: [
        { description: "seconds preset is a hole", call: `prerenderPlacement("seconds")`, expected: "hole" },
        { description: "hours preset joins the App Shell", call: `prerenderPlacement("hours")`, expected: "app-shell" },
        { description: "stale of 60s is prerendered but not in the App Shell", call: `prerenderPlacement({ stale: 60 })`, expected: "prerender-only" },
        { description: "revalidate 0 is a hole", call: `prerenderPlacement({ revalidate: 0 })`, expected: "hole" },
        { description: "stale under 30s is a hole", call: `prerenderPlacement({ stale: 10, revalidate: 600, expire: 3600 })`, expected: "hole", hidden: true },
        { description: "expire under five minutes is a hole", call: `prerenderPlacement({ revalidate: 100, expire: 299 })`, expected: "hole", hidden: true },
        { description: "empty object uses default", call: `prerenderPlacement({})`, expected: "app-shell", hidden: true },
      ],
      solution: `const PROFILES = {
  default: { stale: 300, revalidate: 900, expire: Infinity },
  seconds: { stale: 30, revalidate: 1, expire: 60 },
  minutes: { stale: 300, revalidate: 60, expire: 3600 },
  hours: { stale: 300, revalidate: 3600, expire: 86400 },
  days: { stale: 300, revalidate: 86400, expire: 604800 },
  weeks: { stale: 300, revalidate: 604800, expire: 2592000 },
  max: { stale: 300, revalidate: 2592000, expire: 31536000 },
};

function prerenderPlacement(life) {
  const l = typeof life === "string" ? PROFILES[life] : { ...PROFILES.default, ...life };
  if (l.revalidate === 0 || l.expire < 300 || l.stale < 30) return "hole";
  if (l.stale < 300) return "prerender-only";
  return "app-shell";
}`,
      explanation: "These thresholds come straight from the `cacheLife` prerendering rules: very short server lifetimes would make a prerendered value wrong almost immediately, and a client stale time under 30 seconds would expire before a prefetched link is clicked. Only `seconds` among the presets becomes a dynamic hole, which is why it must be wrapped in `<Suspense>`.",
    },
  ],

  quiz: [
    {
      id: "q-hours-values",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What are the `revalidate` and `expire` values of the `hours` cacheLife profile?",
      options: ["1 hour / never", "1 hour / 1 day", "15 minutes / 1 hour", "5 minutes / 1 hour"],
      answer: 1,
      explanation: "`hours` is stale 5m, revalidate 1h, expire 1d.",
    },
    {
      id: "q-key",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which of these become part of a `use cache` entry's key? (Select all that apply)",
      options: [
        "The function's arguments",
        "Variables captured from an outer scope",
        "The current request's cookies",
        "A hash identifying the function and its implementation",
        "The time of day",
      ],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Cookies cannot be read inside the cached scope at all; pass values explicitly.", null, "Time is not part of the key; lifetimes are tracked separately."],
      explanation: "Keys combine the function ID and implementation hash with serialised arguments, including captured closure values (plus env vars read at runtime).",
    },
    {
      id: "q-seconds-shell",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A component using `\"use cache\"` with `cacheLife(\"seconds\")` is included in the prerendered static shell.",
      answer: false,
      explanation: "Its `expire` (60 s) is under 5 minutes, so it is excluded from prerenders and becomes a dynamic hole that needs a Suspense boundary.",
    },
    {
      id: "q-v14",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "After upgrading from Next.js 14 to 15, an API bill spikes. Nothing else changed. What is the likely cause?",
      options: [
        "Next.js 15 retries every fetch three times",
        "`fetch` is no longer cached by default, so the API is now called on every request",
        "Route Handlers became cached",
        "Server Components now run in the browser",
      ],
      answer: 1,
      explanation: "v14 defaulted to `force-cache`. v15 defaults to uncached. Opt in to caching explicitly.",
    },
    {
      id: "q-private-text",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Complete the directive for a cached function that must read `cookies()` directly and whose results are stored only in the browser: `\"use cache: ______\"`",
      accepted: ["private"],
      explanation: "`use cache: private` results are never stored on the server; they can join prefetches and live in the client cache.",
    },
    {
      id: "q-error-boundary",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "A cached function throws `new NotFoundError()` (a custom class). The caller checks `err instanceof NotFoundError`, which is always false. Why?",
      options: [
        "`instanceof` does not work in Server Components",
        "Errors crossing the cache boundary are serialised and reconstructed, losing custom classes and properties",
        "The error is swallowed by `cacheLife`",
        "Custom errors require `use cache: remote`",
      ],
      answer: 1,
      explanation: "Return a serialisable result such as `{ ok: false, code: 'NOT_FOUND' }` for expected failures instead of relying on custom error classes.",
    },
  ],

  recap: [
    "Caching is explicit in Next.js 16: `use cache` + `cacheLife` + `cacheTag`.",
    "Cached results can live in the static shell, the server cache (in-memory or remote handler) and the client cache.",
    "Cache keys combine function identity/implementation with serialised arguments and captured values.",
    "`stale` is client-side (min 30 s), `revalidate` triggers background refresh, `expire` forces a blocking refresh.",
    "Short lifetimes (`seconds`, `revalidate: 0`, `expire` < 5 min) become dynamic holes; nested caches need explicit lifetimes.",
    "Previous model: `fetch` cache options, `unstable_cache`, segment config; v14 cached `fetch` by default, v15 did not.",
  ],

  flashcards: [
    { id: "fc-use-cache", kind: "definition", front: "What does `\"use cache\"` do?", back: "Caches an async function's or component's serialised return value, keyed by its identity and inputs, with a lifetime from `cacheLife`." },
    { id: "fc-triplet", kind: "concept", front: "stale vs revalidate vs expire", back: "stale: client reuse window. revalidate: server serves cached + refreshes in background. expire: after this, next request blocks for fresh data." },
    { id: "fc-default", kind: "syntax", front: "Values of the `default` cacheLife profile?", back: "stale 5m, revalidate 15m, expire never." },
    { id: "fc-runtime", kind: "mistake", front: "Can a `use cache` function call `cookies()`?", back: "No. Read it outside and pass the value as an argument, or use `use cache: private`." },
    { id: "fc-remote", kind: "interview", front: "Why `use cache: remote` on serverless?", back: "The default in-memory cache is per instance and ephemeral; a remote handler shares entries across instances (worth it at high hit rates)." },
  ],

  references: [
    { label: "Next.js: Caching", url: "https://nextjs.org/docs/app/getting-started/caching" },
    { label: "Next.js: use cache", url: "https://nextjs.org/docs/app/api-reference/directives/use-cache" },
    { label: "Next.js: cacheLife", url: "https://nextjs.org/docs/app/api-reference/functions/cacheLife" },
    { label: "Next.js: cacheTag", url: "https://nextjs.org/docs/app/api-reference/functions/cacheTag" },
    { label: "Next.js: Caching (Previous Model)", url: "https://nextjs.org/docs/app/guides/caching-without-cache-components" },
  ],
};

export default cachingWithUseCache;
