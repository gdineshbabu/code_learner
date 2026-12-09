import type { Lesson } from "@/types/content";

const dataFetching: Lesson = {
  slug: "data-fetching",
  title: "Fetching Data and Integrating External APIs",
  level: "advanced",
  minutes: 40,
  summary: "Fetch data where it is used in Server Components, avoid waterfalls, deduplicate with memoisation and React.cache, and integrate third-party APIs safely and resiliently.",
  objectives: [
    "Fetch data with `fetch`, an ORM or a database client directly in async Server Components",
    "Recognise request waterfalls and fix them with parallel fetching and preloading",
    "Deduplicate work within a request using `fetch` memoisation and `React.cache`",
    "Decide when client-side fetching (use(), SWR, React Query) is appropriate",
    "Integrate external APIs with server-only secrets, timeouts, retries and error mapping",
  ],
  keyConcepts: ["Async Server Components", "Request waterfall", "Promise.all", "Request memoisation", "React.cache", "Preload pattern", "Backend-for-frontend", "AbortSignal.timeout"],

  what: `In the App Router, **data fetching is just \`await\` inside a Server Component**. Components are \`async\` functions that run on the server, so they can call \`fetch\`, query a database through an ORM, read files or call an SDK, and render the result. There is no special data function per page (unlike the Pages Router's \`getServerSideProps\`/\`getStaticProps\`).

Next.js adds a few behaviours on top: identical \`GET\` \`fetch\` calls are **memoised** within one render pass, \`React.cache\` gives the same deduplication to non-\`fetch\` functions, and caching across requests is **opt-in** (with Cache Components, via \`use cache\`). When data must load in the browser, Client Components can read server promises with \`use()\` or use libraries like SWR and React Query.`,

  why: `Data fetching is where most performance and security problems in Next.js apps come from:

- **Waterfalls:** three \`await\`s in a row that do not depend on each other triple page latency.
- **Duplicate queries:** a layout, a page and a component all needing "the current user" can hit the database three times per request.
- **Leaked secrets:** an API key used in a Client Component ships to every browser.
- **Fragile integrations:** a slow third-party API without a timeout can hold every request open until the platform kills it.

Fetching on the server, close to the data source and next to the component that needs it, solves most of these by design. Knowing the remaining patterns (parallelism, dedup, timeouts, retries) is what makes an app fast and robust in production.`,

  how: `When a route renders, React walks the component tree on the server. Each async Server Component starts its work when React reaches it:

1. **Sequential by default inside a component:** \`await a(); await b();\` runs \`b\` only after \`a\` finishes. Across sibling components, React renders siblings concurrently, so their fetches overlap.
2. **Memoisation:** \`fetch\` calls with the same URL and options (\`GET\`) are executed once per render pass and the result is shared, so you can call the same \`fetch\` in a layout and a page without prop drilling. Memoisation does not apply in Route Handlers.
3. **React.cache:** wraps any function (e.g. an ORM query) so calls with the same arguments in one request share one result. The scope is a single request: nothing is shared between users.
4. **Persistent caching** is a separate layer. \`fetch\` is **not cached by default** since Next.js 15 (in Next.js 14 it was cached by default). With Cache Components, you opt in with \`use cache\`; uncached data must sit inside \`<Suspense>\` (next lesson).
5. **Client fetching:** a Client Component can receive a promise from the server and read it with \`use()\`, or fetch after mount with SWR/React Query when data must stay live in the browser.`,

  subtopics: [
    {
      title: "Fetching in Server Components: fetch, ORMs and databases",
      body: `Because Server Components never run in the browser, they can talk to your database directly with credentials from \`process.env\`. Use \`fetch\` for HTTP APIs and your ORM (Prisma, Drizzle, Kysely…) or driver for databases.

Put database code in a **data access layer** (\`lib/data/*.ts\`) marked with \`import "server-only"\` so it can never be bundled for the client, and return only the fields the UI needs.`,
      code: {
        language: "tsx",
        filename: "app/blog/page.tsx",
        code: `import { db } from "@/lib/db"; // lib/db.ts starts with import "server-only"

export default async function BlogPage() {
  const [apiPosts, dbPosts] = await Promise.all([
    fetch("https://api.example.com/posts").then((r) => r.json()),
    db.post.findMany({ select: { id: true, title: true }, take: 10 }),
  ]);
  return <PostList external={apiPosts} internal={dbPosts} />;
}`,
      },
    },
    {
      title: "Sequential vs parallel fetching",
      body: `A **waterfall** is a chain of requests where each one waits for the previous, even though it does not need its result. Total time becomes the *sum* of the requests instead of the *maximum*.

- Keep \`await\`s sequential **only** when one request needs data from another (e.g. fetch the artist, then their playlists by artist id).
- Start independent requests together and \`await Promise.all([...])\` (or \`Promise.allSettled\` when one failure should not fail the page).
- Better still, split independent sections into sibling components with their own Suspense boundaries, so each can stream as soon as it is ready.`,
      code: {
        language: "tsx",
        filename: "app/artist/[id]/page.tsx",
        code: `export default async function ArtistPage({ params }: PageProps<"/artist/[id]">) {
  const { id } = await params;

  // Start both requests before awaiting either one.
  const artistPromise = getArtist(id);
  const albumsPromise = getAlbums(id);

  const [artist, albums] = await Promise.all([artistPromise, albumsPromise]);
  return <ArtistView artist={artist} albums={albums} />;
}`,
      },
    },
    {
      title: "Deduplication with React.cache and the preload pattern",
      body: `\`React.cache(fn)\` returns a memoised version of \`fn\` scoped to the current request: the first call with given arguments runs \`fn\`, later calls with the same arguments get **the same promise**. This lets every component fetch what it needs without prop drilling and without duplicate queries.

The **preload pattern** builds on it: call the data function *without awaiting* (\`void getItem(id)\`) before some other blocking work, then call it again where the data is used; the second call reuses the in-flight promise. With Cache Components, \`use cache\` (or \`use cache: private\` for functions that read cookies/headers) also deduplicates.`,
      code: {
        language: "typescript",
        filename: "lib/data/user.ts",
        code: `import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";

export const getUser = cache(async (id: string) => {
  return db.user.findUnique({ where: { id }, select: { id: true, name: true, plan: true } });
});

export const preloadUser = (id: string) => {
  void getUser(id); // start now, reuse later in the same request
};`,
      },
    },
    {
      title: "Client-side fetching: use(), SWR and React Query",
      body: `Fetch on the client only when the server cannot do it well:

- Data that changes while the page is open (polling, live dashboards).
- Data that depends on client-only state (an autocomplete query typed by the user, infinite scroll position).
- Optimistic, cache-aware mutations in rich UIs, where React Query/SWR's client cache shines.

For initial data, prefer passing a **promise from a Server Component** and reading it with \`use()\` in the Client Component. It starts on the server, streams, and avoids the client-side waterfall of *download JS → hydrate → fetch → render*. Client requests should go to your own Route Handlers (a backend-for-frontend) so secrets stay on the server.`,
      code: {
        language: "tsx",
        filename: "app/search/suggestions.tsx",
        code: `"use client";
import useSWR from "swr";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export function Suggestions({ query }: { query: string }) {
  const { data, isLoading } = useSWR(query ? \`/api/suggest?q=\${encodeURIComponent(query)}\` : null, fetcher);
  if (isLoading) return <p>Searching…</p>;
  return <ul>{data?.map((s: string) => <li key={s}>{s}</li>)}</ul>;
}`,
      },
    },
    {
      title: "Integrating external APIs safely",
      body: `Treat every third-party API as slow and occasionally broken:

- **Secrets:** read keys from non-\`NEXT_PUBLIC_\` env vars in server code only; never pass them to Client Components.
- **Timeouts:** \`fetch(url, { signal: AbortSignal.timeout(3000) })\` bounds how long a render can wait.
- **Retries:** retry idempotent requests on network errors and 5xx/429 with exponential backoff and jitter; never blindly retry non-idempotent POSTs.
- **Error mapping:** convert provider errors into your own result types (\`{ ok: false, code: "RATE_LIMITED" }\`) so UI code is not coupled to the vendor.
- **Rate limits and cost:** cache responses that are shared between users (\`use cache\`), and put a Route Handler in front of the API (a backend-for-frontend) to add auth, validation and quotas.`,
      code: {
        language: "typescript",
        filename: "lib/weather.ts",
        code: `import "server-only";

export type WeatherResult =
  | { ok: true; tempC: number }
  | { ok: false; code: "TIMEOUT" | "UPSTREAM" | "NOT_FOUND" };

export async function getWeather(city: string): Promise<WeatherResult> {
  try {
    const res = await fetch(\`https://api.weather.example/v1/\${encodeURIComponent(city)}\`, {
      headers: { Authorization: \`Bearer \${process.env.WEATHER_API_KEY}\` },
      signal: AbortSignal.timeout(2500),
    });
    if (res.status === 404) return { ok: false, code: "NOT_FOUND" };
    if (!res.ok) return { ok: false, code: "UPSTREAM" };
    const json = await res.json();
    return { ok: true, tempC: json.current.temp_c };
  } catch (err) {
    return { ok: false, code: err instanceof DOMException && err.name === "TimeoutError" ? "TIMEOUT" : "UPSTREAM" };
  }
}`,
      },
    },
  ],

  syntax: {
    body: "The core data-fetching forms in the App Router (Next.js 16).",
    code: {
      language: "tsx",
      filename: "app/example/page.tsx",
      code: `// 1. Await directly in an async Server Component
const res = await fetch("https://api.example.com/items"); // not cached by default (v15+)

// 2. Parallel requests
const [a, b] = await Promise.all([getA(), getB()]);

// 3. Request-scoped dedup for non-fetch functions
export const getUser = cache(async (id: string) => db.user.findUnique({ where: { id } }));

// 4. Cross-request caching (Cache Components)
async function getProducts() { "use cache"; cacheLife("hours"); return db.product.findMany(); }

// 5. Streaming a promise to a Client Component
<Suspense fallback={<Spinner />}><Chart data={getSales()} /></Suspense> // Chart: use(data)`,
    },
  },

  examples: [
    {
      id: "waterfall-vs-parallel",
      title: "Measuring a waterfall against parallel requests",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const getUser = async () => { await sleep(30); return "Ada"; };
const getOrders = async () => { await sleep(30); return 3; };
const getNotifications = async () => { await sleep(30); return 5; };

let start = Date.now();
await getUser();
await getOrders();
await getNotifications();
const sequential = Date.now() - start;

start = Date.now();
await Promise.all([getUser(), getOrders(), getNotifications()]);
const parallel = Date.now() - start;

console.log("sequential takes at least 85ms:", sequential >= 85);
console.log("parallel finishes under 80ms:", parallel < 80);`,
      expectedOutput: `sequential takes at least 85ms: true
parallel finishes under 80ms: true`,
      explanation: "Three independent 30 ms requests take about 90 ms when awaited one after another, but about 30 ms when started together. On a real page with 200 ms API calls the difference is the gap between a snappy and a sluggish page. The example prints comparisons rather than exact durations because timers are not perfectly precise.",
    },
    {
      id: "react-cache-model",
      title: "How React.cache deduplicates within one request",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A simplified model of React.cache: one memo map per request.
function createRequestScope() {
  const memo = new Map();
  return function cache(fn) {
    return (...args) => {
      const key = fn.name + ":" + JSON.stringify(args);
      if (!memo.has(key)) memo.set(key, fn(...args)); // store the promise immediately
      return memo.get(key);
    };
  };
}

let queries = 0;
async function findUser(id) { queries++; return { id, name: "User " + id }; }

// Request 1: layout, page and a component all ask for user 7
const cache1 = createRequestScope();
const getUser1 = cache1(findUser);
const [a, b] = await Promise.all([getUser1(7), getUser1(7)]);
await getUser1(7);
console.log("same object:", a === b, "queries:", queries);

// Request 2: a fresh scope, so nothing is shared across users
const getUser2 = createRequestScope()(findUser);
await getUser2(7);
console.log("queries after second request:", queries);`,
      expectedOutput: `same object: true queries: 1
queries after second request: 2`,
      explanation: "Storing the promise (not the resolved value) is what deduplicates *concurrent* calls: the second call arrives before the first has finished and still reuses it. A new request gets a new scope, which is why `React.cache` is safe for per-user data but does not reduce load across requests. That is the job of `use cache`.",
    },
    {
      id: "preload",
      title: "Preloading to remove a waterfall",
      level: "advanced",
      language: "tsx",
      filename: "app/item/[id]/page.tsx",
      code: `import { getItem, preloadItem } from "@/lib/data/item"; // getItem wrapped in React.cache
import { checkIsAvailable } from "@/lib/data/inventory";

export default async function ItemPage({ params }: PageProps<"/item/[id]">) {
  const { id } = await params;
  preloadItem(id);                         // starts getItem(id) now, not awaited

  const isAvailable = await checkIsAvailable(id); // other blocking work
  return isAvailable ? <Item id={id} /> : <SoldOut />;
}

async function Item({ id }: { id: string }) {
  const item = await getItem(id);         // reuses the in-flight promise
  return <h1>{item.name}</h1>;
}`,
      explanation: "Without the preload, `getItem` would only start after `checkIsAvailable` resolved and `<Item>` rendered. Preloading overlaps the two. It only works because `getItem` deduplicates (React.cache, fetch memoisation or `use cache`).",
    },
    {
      id: "bff-integration",
      title: "Real-world: a backend-for-frontend for a payments API",
      level: "real-world",
      language: "typescript",
      filename: "app/api/invoices/route.ts",
      code: `import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const page = Number(request.nextUrl.searchParams.get("page") ?? "1");
  const res = await fetch(\`https://api.payments.example/v2/invoices?customer=\${session.customerId}&page=\${page}\`, {
    headers: { Authorization: \`Bearer \${process.env.PAYMENTS_SECRET_KEY}\` },
    signal: AbortSignal.timeout(4000),
  });

  if (res.status === 429) return NextResponse.json({ error: "Try again shortly" }, { status: 503 });
  if (!res.ok) return NextResponse.json({ error: "Upstream error" }, { status: 502 });

  const { data } = await res.json();
  // Return only what the UI needs: never forward the raw vendor payload.
  return NextResponse.json(data.map((i: { id: string; amount_due: number; status: string }) => ({
    id: i.id, amount: i.amount_due / 100, status: i.status,
  })));
}`,
      explanation: "The browser only ever talks to your Route Handler. The secret key, the customer id lookup, the timeout, the mapping of vendor status codes and the response shape are all controlled on the server. Client Components (with SWR for pagination) call `/api/invoices?page=2` without knowing which provider sits behind it.",
    },
  ],

  internals: `### fetch memoisation vs caching

Next.js extends the server \`fetch\` so that, during a single render pass, \`GET\` requests with the same URL and options are executed once. This **memoisation** lives in a per-request store and disappears when the render finishes. It is separate from **caching**, which persists results across requests and users. Since Next.js 15, \`fetch\` results are not cached across requests unless you opt in (previously: \`cache: "force-cache"\`; with Cache Components: wrap the call in \`use cache\`).

> [!NOTE]
> History: in Next.js 14, \`fetch\` in Server Components defaulted to \`cache: "force-cache"\`, so data was silently cached forever unless you opted out. Next.js 15 flipped the default to uncached, and Cache Components (Next.js 16) made all caching explicit with \`use cache\`.

### React.cache scope

\`React.cache\` stores results in a cache that React creates per server request. The memo key compares arguments by identity (\`Object.is\`), so primitives work naturally; passing a new object literal each time defeats it. Inside a \`use cache\` scope, React.cache runs in an isolated scope, so you cannot smuggle data into a cached function through it.

### Concurrency of Server Components

React renders sibling async components concurrently: it starts each one, and suspends on whichever is waiting. Within a single component, though, each \`await\` blocks the following lines, which is where waterfalls come from.`,

  mistakes: [
    {
      title: "Awaiting independent requests one after another",
      explanation: "Each `await` waits for the previous request even when it does not need its result. Start them together.",
      wrong: { language: "tsx", code: `const user = await getUser(id);\nconst posts = await getPosts(id);      // does not need user\nconst stats = await getStats(id);      // does not need posts` },
      right: { language: "tsx", code: `const [user, posts, stats] = await Promise.all([getUser(id), getPosts(id), getStats(id)]);` },
    },
    {
      title: "Fetching your own Route Handler from a Server Component",
      explanation: "A Server Component calling `fetch('/api/products')` makes an extra HTTP round trip to the same server (and needs an absolute URL). Call the data function directly; Route Handlers are for clients and external callers.",
      wrong: { language: "tsx", code: `const res = await fetch("http://localhost:3000/api/products");\nconst products = await res.json();` },
      right: { language: "tsx", code: `import { getProducts } from "@/lib/data/products";\nconst products = await getProducts();` },
    },
    {
      title: "Using a secret API key in a Client Component",
      explanation: "Anything a Client Component imports is bundled for the browser. Only `NEXT_PUBLIC_` variables are inlined there, and those are public by definition. Call the API from server code or a Route Handler instead.",
      wrong: { language: "tsx", code: `"use client";\nfetch(url, { headers: { Authorization: \`Bearer \${process.env.NEXT_PUBLIC_STRIPE_SECRET}\` } });` },
      right: { language: "tsx", code: `// lib/stripe.ts\nimport "server-only";\nexport const stripeHeaders = { Authorization: \`Bearer \${process.env.STRIPE_SECRET_KEY}\` };` },
    },
    {
      title: "Calling third-party APIs without a timeout",
      explanation: "If a provider hangs, your render hangs until the platform's function timeout. Bound every external call with `AbortSignal.timeout(ms)` and render a fallback on failure.",
    },
    {
      title: "Assuming fetch is cached (Next.js 14 habits)",
      explanation: "Code written for Next.js 14 often relied on the old `force-cache` default. In Next.js 15+ the same code hits the API on every request. Opt in explicitly with `use cache` (Cache Components) or `cache: 'force-cache'` (previous model).",
    },
  ],

  bestPractices: [
    "Fetch data in the Server Component that renders it; rely on memoisation and `React.cache` instead of prop drilling.",
    "Start independent requests together with `Promise.all`, and split independent sections into sibling Suspense boundaries.",
    "Keep data access in `server-only` modules that return minimal, typed DTOs rather than raw rows or vendor payloads.",
    "Give every external call a timeout, retry only idempotent requests with backoff and jitter, and map errors to your own result types.",
    "Use client-side fetching only for live or interaction-driven data, and route it through your own Route Handlers.",
    "Make caching an explicit decision per function (`use cache` + `cacheLife`) rather than relying on framework defaults.",
  ],

  interview: [
    {
      question: "How do you avoid request waterfalls in the App Router?",
      answer: "Only await sequentially when a request depends on another's result. Start independent requests together and await `Promise.all`, preload data before other blocking work (with a deduplicating data function), and split independent UI sections into sibling components wrapped in their own Suspense boundaries so they fetch and stream concurrently.",
      level: "intermediate",
    },
    {
      question: "What is the difference between fetch memoisation, React.cache and `use cache`?",
      answer: "Memoisation and React.cache are request-scoped: they deduplicate identical calls within one render pass and are discarded afterwards (fetch memoisation is automatic for GET fetch; React.cache wraps any function). `use cache` is a persistent cache shared across requests and users, with a lifetime from `cacheLife` and tags for invalidation.",
      level: "advanced",
    },
    {
      question: "When would you fetch data on the client in a Next.js app?",
      answer: "When data changes while the user is on the page (polling, live updates), depends on client-only state (search-as-you-type, infinite scroll), or benefits from a client cache with optimistic updates. Initial data should still come from the server, possibly as a promise read with `use()`.",
      level: "intermediate",
    },
    {
      question: "How did the default caching of fetch change across Next.js versions?",
      answer: "In Next.js 14, server `fetch` was cached by default (`force-cache`). Next.js 15 changed the default to uncached. In Next.js 16 with Cache Components, caching is opt-in via `use cache`, and uncached fetches must be wrapped in Suspense so they stream at request time.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "request-memo",
      title: "Implement a React.cache-style request memo",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`createRequestMemo(fn)\` that returns a memoised version of the async function \`fn\`. Calls with the same arguments (compare by \`JSON.stringify(args)\`) must return **the same promise**, including calls made while the first one is still pending. If the promise rejects, remove it from the memo so a later call can retry.`,
      requirements: ["Store the promise, not the resolved value", "Key by the serialized arguments", "Evict rejected promises"],
      input: "const get = createRequestMemo(async (id) => 'user-' + id); get(1) === get(1)",
      expectedOutput: "true",
      starter: `function createRequestMemo(fn) {
  return (...args) => fn(...args);
}
`,
      hints: [
        "Use a `Map` from key to promise.",
        "Set the map entry synchronously, before awaiting anything.",
        "Attach a `.catch` that deletes the key and rethrows, and store the original promise (or the chained one) consistently.",
      ],
      tests: [
        {
          description: "concurrent calls share one execution",
          call: `(() => { let n = 0; const get = createRequestMemo(async (id) => { n++; return "user-" + id; }); return Promise.all([get(1), get(1), get(2)]).then((r) => [r, n]); })()`,
          expected: [["user-1", "user-1", "user-2"], 2],
        },
        {
          description: "returns the identical promise",
          call: `(() => { const get = createRequestMemo(async (id) => id); return get(5) === get(5); })()`,
          expected: true,
        },
        {
          description: "multiple arguments form the key",
          call: `(() => { let n = 0; const get = createRequestMemo(async (a, b) => { n++; return a + b; }); return Promise.all([get(1, 2), get(1, 2), get(2, 1)]).then((r) => [r, n]); })()`,
          expected: [[3, 3, 3], 2],
        },
        {
          description: "rejections are evicted so a retry runs again",
          call: `(async () => { let n = 0; const get = createRequestMemo(async () => { n++; if (n === 1) throw new Error("boom"); return "ok"; }); let first; try { await get(); } catch (e) { first = e.message; } const second = await get(); return [first, second, n]; })()`,
          expected: ["boom", "ok", 2],
          hidden: true,
        },
      ],
      solution: `function createRequestMemo(fn) {
  const memo = new Map();
  return (...args) => {
    const key = JSON.stringify(args);
    if (!memo.has(key)) {
      const promise = Promise.resolve()
        .then(() => fn(...args))
        .catch((err) => {
          memo.delete(key);
          throw err;
        });
      memo.set(key, promise);
    }
    return memo.get(key);
  };
}`,
      explanation: "Storing the promise synchronously is what deduplicates concurrent callers. Evicting failures avoids caching an error for the rest of the request (React.cache itself does cache errors; evicting is a common refinement in custom data layers). In Next.js you would create one memo per request, which React.cache does for you.",
    },
    {
      kind: "code",
      id: "retry-backoff",
      title: "Retry an API call with exponential backoff",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`async withRetry(fn, { retries, baseMs })\` that calls \`fn()\` and returns its result. If it throws, wait \`baseMs * 2 ** attempt\` milliseconds (attempt starts at 0) and try again, up to \`retries\` extra attempts. Rethrow the last error when attempts run out. If an error has \`retryable === false\`, rethrow it immediately without retrying.`,
      requirements: ["At most `retries + 1` calls in total", "Exponential delays using setTimeout", "Respect `retryable === false`"],
      input: "withRetry(flakyThreeTimes, { retries: 3, baseMs: 1 })",
      expectedOutput: `"ok" after 3 calls`,
      starter: `async function withRetry(fn, { retries, baseMs }) {
  return fn();
}
`,
      hints: [
        "Loop `for (let attempt = 0; ; attempt++)` with a try/catch around `await fn()`.",
        "In the catch, rethrow if `err.retryable === false` or `attempt >= retries`.",
        "Otherwise `await new Promise((r) => setTimeout(r, baseMs * 2 ** attempt))`.",
      ],
      tests: [
        {
          description: "succeeds on the third call",
          call: `(async () => { let calls = 0; const r = await withRetry(async () => { calls++; if (calls < 3) throw new Error("503"); return "ok"; }, { retries: 3, baseMs: 1 }); return [r, calls]; })()`,
          expected: ["ok", 3],
        },
        {
          description: "gives up after retries + 1 calls",
          call: `(async () => { let calls = 0; try { await withRetry(async () => { calls++; throw new Error("down"); }, { retries: 2, baseMs: 1 }); } catch (e) { return [e.message, calls]; } return "no error"; })()`,
          expected: ["down", 3],
        },
        {
          description: "non-retryable errors are thrown immediately",
          call: `(async () => { let calls = 0; try { await withRetry(async () => { calls++; const e = new Error("bad request"); e.retryable = false; throw e; }, { retries: 5, baseMs: 1 }); } catch (e) { return [e.message, calls]; } return "no error"; })()`,
          expected: ["bad request", 1],
        },
        {
          description: "first-try success makes one call",
          call: `(async () => { let calls = 0; const r = await withRetry(async () => { calls++; return 42; }, { retries: 3, baseMs: 1 }); return [r, calls]; })()`,
          expected: [42, 1],
          hidden: true,
        },
      ],
      solution: `async function withRetry(fn, { retries, baseMs }) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if ((err && err.retryable === false) || attempt >= retries) throw err;
      await new Promise((resolve) => setTimeout(resolve, baseMs * 2 ** attempt));
    }
  }
}`,
      explanation: "Exponential backoff spaces retries out (1, 2, 4… × base) so a struggling upstream is not hammered. Client errors such as 400 or 401 are marked non-retryable because retrying cannot fix them. In production, add random jitter, retry only idempotent requests, and combine with `AbortSignal.timeout` so the total time stays bounded.",
    },
  ],

  quiz: [
    {
      id: "q-default-fetch",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "In Next.js 15 and 16, what is the default caching behaviour of `fetch` in a Server Component?",
      options: [
        "Cached forever (`force-cache`)",
        "Not cached across requests; identical GETs are only memoised within one render pass",
        "Cached for 60 seconds",
        "Cached in the browser",
      ],
      answer: 1,
      optionNotes: ["That was the Next.js 14 default.", null, "No implicit time window applies.", "Server fetches are not browser cache entries."],
      explanation: "Caching is opt-in since Next.js 15. Memoisation (request-scoped dedup) still applies to identical GET requests.",
    },
    {
      id: "q-waterfall-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Each function takes 100 ms and none depends on another. Roughly how long does this take?",
      code: { language: "tsx", code: `const a = await getA();\nconst [b, c] = await Promise.all([getB(), getC()]);` },
      options: ["100 ms", "200 ms", "300 ms", "400 ms"],
      answer: 1,
      explanation: "`getA` runs alone (100 ms), then `getB` and `getC` run in parallel (100 ms). Starting all three together would take about 100 ms.",
    },
    {
      id: "q-react-cache-scope",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`React.cache` shares results between requests from different users, reducing database load across the whole site.",
      answer: false,
      explanation: "React.cache is scoped to a single server request. Cross-request caching is the job of `use cache` (or `unstable_cache`/fetch caching in the previous model).",
    },
    {
      id: "q-secret",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A team stores `NEXT_PUBLIC_PAYMENTS_KEY` and uses it in a Client Component to call the payments API. What is wrong?",
      options: [
        "Nothing, the prefix encrypts the value",
        "The secret is inlined into the browser bundle and exposed to every visitor",
        "Client Components cannot call fetch",
        "Env vars cannot start with NEXT_",
      ],
      answer: 1,
      explanation: "`NEXT_PUBLIC_` variables are inlined at build time into client JavaScript. Secret keys must be non-public and used only in server code (Server Components, Server Actions, Route Handlers).",
    },
    {
      id: "q-client-fetch",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which are good reasons to fetch on the client? (Select all that apply)",
      options: [
        "Search suggestions as the user types",
        "A blog post body that must be indexed by search engines",
        "A stock price that updates every few seconds while the page is open",
        "Hiding an API key from the user",
      ],
      answers: [0, 2],
      optionNotes: [null, "Indexed content belongs in server-rendered HTML.", null, "Client code cannot hide anything from the user; secrets stay on the server."],
      explanation: "Client fetching fits interaction-driven and live data. SEO content and secret-bearing calls belong on the server.",
    },
    {
      id: "q-timeout",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the option to abort a fetch after 3 seconds: `fetch(url, { signal: ______(3000) })`",
      accepted: ["AbortSignal.timeout"],
      explanation: "`AbortSignal.timeout(ms)` returns a signal that aborts with a `TimeoutError` after the given time.",
    },
  ],

  recap: [
    "Server Components fetch data with plain `await`: `fetch`, ORMs, database drivers or SDKs.",
    "Sequential awaits create waterfalls; use `Promise.all`, preloading and sibling Suspense boundaries.",
    "Identical GET `fetch` calls are memoised per render pass; `React.cache` does the same for any function, per request.",
    "`fetch` is not cached across requests by default since v15 (it was in v14); with Cache Components caching is opt-in via `use cache`.",
    "Client-side fetching (use(), SWR, React Query) is for live or interaction-driven data, through your own Route Handlers.",
    "External APIs need server-only secrets, timeouts, careful retries and error mapping.",
  ],

  flashcards: [
    { id: "fc-waterfall", kind: "definition", front: "What is a request waterfall?", back: "Requests awaited one after another although they are independent, so total time is the sum instead of the maximum." },
    { id: "fc-react-cache", kind: "concept", front: "What does `React.cache` do on the server?", back: "Memoises a function per request: same arguments → same promise, discarded when the request ends." },
    { id: "fc-fetch-default", kind: "interview", front: "fetch caching default: v14 vs v15+?", back: "v14: cached (`force-cache`). v15+: not cached; opt in (`use cache` with Cache Components)." },
    { id: "fc-timeout", kind: "syntax", front: "Bound a fetch to 2.5 seconds", back: "`fetch(url, { signal: AbortSignal.timeout(2500) })`" },
    { id: "fc-own-api", kind: "mistake", front: "Why not `fetch('/api/x')` from a Server Component?", back: "It adds an HTTP round trip to your own server. Call the data function directly." },
  ],

  references: [
    { label: "Next.js: Fetching Data", url: "https://nextjs.org/docs/app/getting-started/fetching-data" },
    { label: "Next.js: fetch API reference", url: "https://nextjs.org/docs/app/api-reference/functions/fetch" },
    { label: "Next.js: Backend for Frontend guide", url: "https://nextjs.org/docs/app/guides/backend-for-frontend" },
    { label: "React: cache", url: "https://react.dev/reference/react/cache" },
    { label: "MDN: AbortSignal.timeout()", url: "https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static" },
  ],
};

export default dataFetching;
