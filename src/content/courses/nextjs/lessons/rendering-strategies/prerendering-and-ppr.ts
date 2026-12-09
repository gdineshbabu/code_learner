import type { Lesson } from "@/types/content";

const prerenderingAndPpr: Lesson = {
  slug: "prerendering-and-ppr",
  title: "Prerendering, Runtime APIs and Partial Prerendering",
  level: "advanced",
  minutes: 40,
  summary: "Understand how Next.js 16 with Cache Components builds a static shell, which code becomes a dynamic hole, and how to keep as much of every route prerendered as possible.",
  objectives: [
    "Explain what ends up in a route's static shell and what streams at request time",
    "Identify runtime APIs and uncached work, and handle them with `<Suspense>`, `use cache` or `connection()`",
    "Push dynamic access down the tree to maximise the static shell",
    "Describe the App Shell, `generateStaticParams` and the ISR upgrade for unknown params",
    "Translate previous-model segment config (`dynamic`, `revalidate`, `fetchCache`) to Cache Components",
  ],
  keyConcepts: ["Static shell", "Partial Prerendering (PPR)", "Dynamic hole", "Runtime APIs", "connection()", "App Shell", "blocking-route insight", "ensureStatic"],

  what: `**Prerendering** is the work Next.js does at build time: it renders each route's component tree and keeps everything that can complete without the incoming request.

With **Cache Components** (\`cacheComponents: true\`, introduced in Next.js 16), prerendering is no longer all-or-nothing per route. Each route produces a **static shell**: the HTML and RSC payload for every part of the tree that is static or cached, plus the **fallback UI** of each \`<Suspense>\` boundary that wraps request-time work. The parts behind those boundaries are **dynamic holes** filled in by streaming at request time. This is **Partial Prerendering (PPR)**, and it is the default behaviour with Cache Components.

New apps created with \`create-next-app\`'s recommended defaults have Cache Components and Partial Prefetching enabled; the docs state both will be always-on in the next major release.`,

  why: `In the previous model, one \`cookies()\` call anywhere in a route made the **entire route** dynamic: every request re-rendered the navigation, the footer and the product description just to show "Hi, Ada". Teams then sprinkled \`export const dynamic = "force-static"\` and \`revalidate\` across files and lost track of what was cached.

PPR fixes both problems:

- The parts that do not depend on the request are served instantly from a CDN, even on routes that are personalised.
- Request-time work is *explicit*: it is either cached (\`use cache\`), deferred (\`<Suspense>\`) or marked as per-request (\`connection()\`). Next.js validates this during development and the build, so accidental slowness becomes an error you can see, not a production surprise.`,

  how: `At build time Next.js renders every route and handles each component according to what it does:

1. **Predictable work** (module imports, pure computation, synchronous file reads like \`fs.readFileSync\`): completes during prerender and is included in the shell.
2. **\`use cache\`**: the result is computed and stored; it joins the shell as long as its lifetime is not too short (the \`seconds\` profile, \`revalidate: 0\` or \`expire\` under 5 minutes become dynamic holes).
3. **Runtime APIs** (\`cookies()\`, \`headers()\`, \`searchParams\`, \`params\` not listed in \`generateStaticParams\`) and **uncached async I/O** (database queries, \`fetch\` without \`use cache\`): cannot complete. The nearest \`<Suspense>\` boundary's fallback goes into the shell and the subtree streams at request time.
4. **Non-deterministic values** (\`Math.random()\`, \`Date.now()\`, \`crypto.randomUUID()\`): you must choose. Call \`await connection()\` first (per request, inside \`<Suspense>\`) or put them in \`use cache\` (one value shared until revalidation).

If request-time work is **not** inside a Suspense boundary, the dev overlay shows a **blocking-route** insight and the build reports it: the route could not produce a static shell. This validation is what keeps direct navigations instant.

The shell is stored as HTML (for direct visits) and an RSC payload (for client navigations). At request time the server sends the shell immediately, then renders only the holes and streams them into place.`,

  subtopics: [
    {
      title: "Runtime APIs and the Suspense rule",
      body: `Runtime APIs read information that only exists when a user makes a request. In Next.js 15+ they are **asynchronous** (synchronous access was fully removed in Next.js 16): \`await cookies()\`, \`await headers()\`, \`await params\`, \`await searchParams\`.

The rule with Cache Components is simple: **a component that awaits request data or uncached I/O must have a \`<Suspense>\` ancestor** (a \`loading.tsx\` file counts, because it creates one). \`<Suspense>\` does not *make* a component dynamic; it only provides the fallback that ships in the shell while the dynamic part streams.`,
      code: {
        language: "tsx",
        filename: "app/dashboard/page.tsx",
        code: `import { Suspense } from "react";
import { headers } from "next/headers";

export default function Dashboard() {
  return (
    <>
      <h1>Dashboard</h1>                         {/* in the static shell */}
      <Suspense fallback={<p>Detecting region…</p>}>
        <Region />                                {/* dynamic hole */}
      </Suspense>
    </>
  );
}

async function Region() {
  const country = (await headers()).get("x-vercel-ip-country") ?? "unknown";
  return <p>Region: {country}</p>;
}`,
      },
    },
    {
      title: "Random values, time and connection()",
      body: `Values that differ every time they are computed cannot be silently baked into a shell, so Next.js asks you to decide:

- **Per request:** \`await connection()\` (from \`next/server\`) tells Next.js the code below must run at request time; wrap the component in \`<Suspense>\`.
- **Shared:** compute it inside \`use cache\`, so everyone sees the same value until the cache revalidates.

The dev overlay names the issue (\`blocking-prerender-random\`, \`blocking-prerender-current-time\`, \`blocking-prerender-crypto\`). \`performance.now()\` is exempt because it is meant for telemetry.`,
      code: {
        language: "tsx",
        filename: "app/receipt/page.tsx",
        code: `import { connection } from "next/server";
import { Suspense } from "react";

async function RequestId() {
  await connection();                 // defer to request time
  return <code>{crypto.randomUUID()}</code>;
}

export default function Page() {
  return (
    <Suspense fallback={<code>…</code>}>
      <RequestId />
    </Suspense>
  );
}`,
      },
    },
    {
      title: "Pushing dynamic access down the tree",
      body: `The deeper request-time work sits, the more of the page can be prerendered. A layout that does \`const { slug } = await params\` at the top blocks itself and everything it wraps. Instead, **pass the promise down** and await it inside a small component behind \`<Suspense>\`.

The same applies to \`cookies()\`, \`headers()\`, \`searchParams\` and data fetches: read them in the leaf that needs them, or read them once and pass the *value* as an argument to a \`use cache\` function (the value becomes part of the cache key).`,
      code: {
        language: "tsx",
        filename: "app/shop/[slug]/layout.tsx",
        code: `import { Suspense } from "react";

// Not async: this layout never awaits params itself.
export default function Layout({ children, params }: LayoutProps<"/shop/[slug]">) {
  return (
    <div>
      <Sidebar />                                         {/* static */}
      <Suspense fallback={<h1>Loading…</h1>}>
        {params.then(({ slug }) => <h1>{slug}</h1>)}      {/* awaited inside the boundary */}
      </Suspense>
      {children}
    </div>
  );
}`,
      },
    },
    {
      title: "App Shell, generateStaticParams and ISR for unknown params",
      body: `For a dynamic route, what is known at build time decides the shell:

- Params returned by \`generateStaticParams\` get a **concrete prerender** (their param-specific content is in the shell).
- Any other URL is served the **App Shell**: the same static shell with the param-specific parts left behind their fallbacks. With Partial Prefetching enabled, Next.js then renders the URL-specific content in the background and stores it, so the **next** visitor gets the complete page. This is ISR with Cache Components.

Without Partial Prefetching, the first request for an unlisted path waits for the URL-specific render instead.`,
    },
    {
      title: "Legacy: the previous model's route segment config",
      body: `Without Cache Components (Next.js 15 and Next.js 16 with the flag off) you control rendering with route segment exports. **These are removed when \`cacheComponents\` is enabled** (v16.0.0):

| Previous model | Behaviour | Cache Components replacement |
| --- | --- | --- |
| \`export const dynamic = "force-dynamic"\` | whole route per request, fetches uncached | remove it; runtime/uncached work already runs at request time |
| \`export const dynamic = "force-static"\` | force prerender, \`cookies()\`/\`headers()\` return empty | \`use cache\` + \`cacheLife\`, optionally \`export const ensureStatic\` to assert staticness |
| \`export const revalidate = 3600\` | time-based ISR for the route | \`cacheLife({ revalidate: 3600 })\` or \`cacheLife("hours")\` |
| \`export const fetchCache = ...\` | default caching of \`fetch\` | \`use cache\` around the data functions |
| \`export const experimental_ppr = true\` (v15 canary) | opt-in PPR | removed in v16; PPR is the Cache Components default |

In the previous model, calling \`cookies()\` or \`headers()\` anywhere made the whole route dynamic.`,
    },
  ],

  syntax: {
    body: "The building blocks of a Partial Prerendering route in Next.js 16.",
    code: {
      language: "typescript",
      filename: "next.config.ts",
      code: `import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,     // static shell + dynamic holes (PPR)
  partialPrefetching: true,  // set explicitly; unset logs a warning
};

export default nextConfig;

// In components:
//   'use cache' + cacheLife('hours')        → cached, joins the shell
//   <Suspense fallback={...}>               → fallback joins the shell, children stream
//   await cookies() / headers() / params    → runtime data: needs a Suspense ancestor
//   await connection()                      → explicitly per request
//   export const ensureStatic = 'shell'     → assert this segment stays prerenderable`,
    },
  },

  examples: [
    {
      id: "ppr-model",
      title: "How a prerender turns runtime access into a hole",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A miniature model of PPR: at build time, runtime APIs "postpone".
let phase = "build";
class Postpone { constructor(reason) { this.reason = reason; } }

function cookies() {
  if (phase === "build") throw new Postpone("cookies()");
  return { theme: "dark" };
}

const holes = [];
function render(node) {
  if (node.type === "suspense") {
    try {
      return render(node.child);
    } catch (e) {
      if (!(e instanceof Postpone)) throw e;
      holes.push(node);            // remember what to render later
      return "[" + node.fallback + "]";
    }
  }
  return node.render();
}

const Greeting = { render: () => "<p>Theme: " + cookies().theme + "</p>" };
const Page = {
  render: () =>
    "<h1>Shop</h1>" +
    render({ type: "suspense", fallback: "Loading…", child: Greeting }) +
    "<footer>©</footer>",
};

console.log("shell:", render(Page));
console.log("holes:", holes.length);

phase = "request";
for (const hole of holes) console.log("stream:", render(hole.child));

// A route that reads cookies() with no Suspense ancestor
phase = "build";
try {
  render({ render: () => "<p>" + cookies().theme + "</p>" });
} catch (e) {
  console.log("build insight: " + e.reason + " accessed outside <Suspense>");
}`,
      expectedOutput: `shell: <h1>Shop</h1>[Loading…]<footer>©</footer>
holes: 1
stream: <p>Theme: dark</p>
build insight: cookies() accessed outside <Suspense>`,
      explanation: "Real Next.js uses React's prerender APIs rather than exceptions, but the shape is the same: during prerendering, request-time access cannot complete, the nearest Suspense boundary contributes its fallback to the shell, and the boundary's content is rendered later, at request time. Without a boundary there is nowhere to put a fallback, so Next.js reports a blocking route.",
    },
    {
      id: "static-cached-streamed",
      title: "Static, cached and streamed content in one route",
      level: "intermediate",
      language: "tsx",
      filename: "app/blog/page.tsx",
      code: `import { Suspense } from "react";
import { cookies } from "next/headers";
import { cacheLife, cacheTag } from "next/cache";

export default function BlogPage() {
  return (
    <>
      <header><h1>Our Blog</h1></header>          {/* static */}
      <BlogPosts />                                {/* cached, in the shell */}
      <Suspense fallback={<p>Loading your preferences…</p>}>
        <UserPreferences />                        {/* streams per request */}
      </Suspense>
    </>
  );
}

async function BlogPosts() {
  "use cache";
  cacheLife("hours");
  cacheTag("posts");
  const posts = await fetch("https://api.example.com/posts").then((r) => r.json());
  return <ul>{posts.map((p: { id: string; title: string }) => <li key={p.id}>{p.title}</li>)}</ul>;
}

async function UserPreferences() {
  const theme = (await cookies()).get("theme")?.value ?? "light";
  return <aside>Your theme: {theme}</aside>;
}`,
      explanation: "Reading `cookies()` here does not make the route dynamic, as it would have in the previous model. Only `UserPreferences` is a dynamic hole; the header and the cached post list are part of the prerendered static shell served from the CDN.",
    },
    {
      id: "pass-runtime-values",
      title: "Passing runtime values into a cached function",
      level: "advanced",
      language: "tsx",
      filename: "app/profile/page.tsx",
      code: `import { Suspense } from "react";
import { cookies } from "next/headers";

export default function Page() {
  return (
    <Suspense fallback={<div>Loading…</div>}>
      <ProfileContent />
    </Suspense>
  );
}

// Not cached: reads request data
async function ProfileContent() {
  const session = (await cookies()).get("session")?.value ?? "anonymous";
  return <CachedProfile sessionId={session} />;
}

// Cached per sessionId (the prop is part of the cache key)
async function CachedProfile({ sessionId }: { sessionId: string }) {
  "use cache";
  const profile = await fetchProfile(sessionId);
  return <div>{profile.displayName}</div>;
}`,
      explanation: "Cached functions cannot call `cookies()` or `headers()` themselves (the `next-request-in-use-cache` error). Read the runtime value outside, pass it in as an argument, and it becomes part of the cache key. With Partial Prefetching, such results can even be included in a link's prefetch.",
    },
    {
      id: "isr-app-shell",
      title: "Real-world: catalogue with known and unknown products",
      level: "real-world",
      language: "tsx",
      filename: "app/products/[id]/page.tsx",
      code: `import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";

export async function generateStaticParams() {
  const ids = await getTopProductIds(500); // prerender the best sellers
  return ids.map((id) => ({ id }));
}

export default function ProductPage({ params }: PageProps<"/products/[id]">) {
  return (
    <main>
      <Breadcrumbs />                                   {/* App Shell */}
      <Suspense fallback={<ProductSkeleton />}>
        {params.then(({ id }) => <ProductDetails id={id} />)}
      </Suspense>
    </main>
  );
}

async function ProductDetails({ id }: { id: string }) {
  const product = await getProduct(id);
  return <h1>{product.name}</h1>;
}

async function getProduct(id: string) {
  "use cache";
  cacheLife("days");
  cacheTag(\`product-\${id}\`);
  return db.product.findUniqueOrThrow({ where: { id } });
}`,
      explanation: "The 500 listed products are fully prerendered. A visit to product 90,210 gets the App Shell (breadcrumbs + skeleton) instantly; Next.js renders the concrete page in the background and caches it, so the next visitor skips the skeleton entirely. Admin edits call `updateTag('product-<id>')` to refresh one product.",
    },
  ],

  internals: `### Two renders, one response

PPR splits rendering in two phases. At build time React's prerender API renders the tree; when a component awaits something that cannot resolve during prerender (a runtime API or uncached I/O), React **postpones** that subtree and records the nearest Suspense boundary as a hole. The output is a static shell plus "postponed state" describing the holes.

At request time Next.js sends the shell bytes immediately (from disk or a CDN), then **resumes** the render with the real request: only the postponed subtrees run. Their HTML streams into the same response, each with an inline script that swaps the fallback for the content.

### Validation

Because a hole needs a fallback, Next.js validates in \`next dev\` (dev overlay insights) and \`next build\` that every request-time access has a Suspense ancestor. It also validates client navigations (\`instant\` segment config) so that transitions are instant, not only direct visits.

### Bots

HTML-limited bots and crawlers need metadata in the initial \`<head>\`. Next.js detects them by user agent, **skips the static shell** and renders the page dynamically. Data your shell needs must therefore also be reachable at request time, or those bots receive a 500.

> [!WARNING]
> Prerendered output and the default in-memory cache are scoped to a deployment. A new deploy builds new shells; always verify with \`next build\`, whose output marks each route as static, partially prerendered or dynamic.`,

  mistakes: [
    {
      title: "Awaiting runtime data at the top of a layout",
      explanation: "A layout that awaits `params`, `cookies()` or a slow query blocks everything it renders, including `children`. Pass the promise down and await it in a leaf inside `<Suspense>`.",
      wrong: { language: "tsx", filename: "app/[team]/layout.tsx", code: `export default async function Layout({ children, params }: LayoutProps<"/[team]">) {\n  const { team } = await params;\n  return <><TeamHeader team={team} />{children}</>;\n}` },
      right: { language: "tsx", filename: "app/[team]/layout.tsx", code: `export default function Layout({ children, params }: LayoutProps<"/[team]">) {\n  return (\n    <>\n      <Suspense fallback={<HeaderSkeleton />}>\n        {params.then(({ team }) => <TeamHeader team={team} />)}\n      </Suspense>\n      {children}\n    </>\n  );\n}` },
    },
    {
      title: "Calling cookies() inside a `use cache` function",
      explanation: "Cached scopes cannot read request data; the restriction follows the call stack. Read the value outside and pass it as an argument.",
      wrong: { language: "tsx", code: `async function getCart() {\n  "use cache";\n  const id = (await cookies()).get("cart")?.value; // error: next-request-in-use-cache\n  return db.cart.find(id);\n}` },
      right: { language: "tsx", code: `async function getCart(id: string) {\n  "use cache";\n  return db.cart.find(id);\n}\n// caller: const id = (await cookies()).get("cart")?.value; await getCart(id);` },
    },
    {
      title: "Rendering Date.now() without deciding where it runs",
      explanation: "A timestamp in a prerendered component would freeze at build time. Next.js reports `blocking-prerender-current-time`; choose `connection()` (per request) or `use cache` (shared).",
      wrong: { language: "tsx", code: `export default function Footer() {\n  return <p>Rendered at {new Date().toISOString()}</p>;\n}` },
      right: { language: "tsx", code: `async function RenderedAt() {\n  await connection();\n  return <p>Rendered at {new Date().toISOString()}</p>;\n}\n// <Suspense fallback={null}><RenderedAt /></Suspense>` },
    },
    {
      title: "Keeping `export const dynamic` after enabling Cache Components",
      explanation: "`dynamic`, `revalidate`, `fetchCache` and `dynamicParams` are removed when `cacheComponents` is on. Delete them and express intent with `use cache`, `cacheLife`, `<Suspense>` or `ensureStatic`.",
    },
  ],

  bestPractices: [
    "Design every route as \"static shell first\": decide what must be per request and isolate only that behind `<Suspense>`.",
    "Make fallbacks the same size as the content (skeletons) to avoid layout shift when holes stream in.",
    "Pass `params`, `searchParams` and cookie values down as promises or arguments instead of awaiting them high in the tree.",
    "Pair every `use cache` with an explicit `cacheLife` so it is obvious whether it joins the shell or becomes a hole.",
    "List your most visited dynamic params in `generateStaticParams` and let ISR handle the long tail.",
    "Treat dev-overlay insights (blocking-route, blocking-prerender-*) as build errors to fix, not warnings to silence.",
  ],

  interview: [
    {
      question: "What is Partial Prerendering and what problem does it solve?",
      answer: "PPR prerenders a static shell for every route (static and cached parts plus Suspense fallbacks) and leaves dynamic holes that stream at request time in the same response. It removes the all-or-nothing choice of the previous model, where one `cookies()` call made the whole route dynamic. Users get CDN-speed first paint even on personalised pages, and only the personalised parts cost a server render.",
      level: "intermediate",
    },
    {
      question: "With Cache Components enabled, how do you handle `Math.random()` or `Date.now()` in a component?",
      answer: "Decide explicitly. If the value must be unique per request, `await connection()` before computing it and wrap the component in `<Suspense>`. If one value can be shared until revalidation, compute it inside a `use cache` scope. Next.js surfaces `blocking-prerender-random`/`-current-time` insights until you choose.",
      level: "advanced",
    },
    {
      question: "How are unknown dynamic params handled with Cache Components and Partial Prefetching?",
      answer: "Params from `generateStaticParams` are prerendered concretely. Other URLs are served the App Shell (the URL-independent shell with param-specific parts behind fallbacks) immediately, while Next.js renders the concrete page in the background and caches it, so subsequent visits get the full prerender. It is the Cache Components equivalent of ISR / `fallback: true`.",
      level: "advanced",
    },
    {
      question: "Why does `<Suspense>` alone not make a component dynamic?",
      answer: "Suspense only defines where a fallback goes if its children suspend. Whether something is dynamic depends on what it does: runtime APIs, uncached I/O or `connection()`. A synchronous component wrapped in Suspense still completes during prerender and is included in the shell.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "classify-tree",
      title: "Classify a component tree for Partial Prerendering",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`classifyTree(tree)\` returning an object mapping each node's \`name\` to \`"static"\`, \`"cached"\`, \`"streamed"\` or \`"error"\`. A node is \`{ name, kind, cacheLife?, children? }\` where \`kind\` is \`"sync"\`, \`"suspense"\`, \`"cached"\`, \`"runtime"\` (cookies/headers/searchParams) or \`"uncached"\` (database/fetch without cache).

Rules, given the parent's status (the root's parent counts as \`"static"\`):
1. If the parent is \`"streamed"\` or \`"error"\`, the node gets the same status.
2. If the parent is \`"cached"\`: a \`"runtime"\` node is \`"error"\` (request data inside a cache); anything else is \`"cached"\`.
3. If the parent is \`"static"\`:
   - \`"sync"\` and \`"suspense"\` → \`"static"\`
   - \`"cached"\` with any \`cacheLife\` other than \`"seconds"\` → \`"cached"\`
   - \`"cached"\` with \`cacheLife: "seconds"\`, \`"runtime"\` and \`"uncached"\` → \`"streamed"\` if some ancestor is a \`"suspense"\` node, otherwise \`"error"\`.`,
      requirements: ["Visit every node (depth-first)", "Track whether a Suspense ancestor exists", "Propagate the parent status as described"],
      input: `classifyTree({ name: "Page", kind: "sync", children: [{ name: "Clock", kind: "uncached" }] })`,
      expectedOutput: `{ Page: "static", Clock: "error" }`,
      starter: `function classifyTree(tree) {
  const result = {};
  result[tree.name] = "static";
  return result;
}
`,
      hints: [
        "Write a recursive helper `visit(node, parentStatus, inSuspense)`.",
        "Compute the node's status first, then recurse into children with `inSuspense || node.kind === \"suspense\"`.",
        "A short-lived cache (`seconds`) behaves exactly like uncached work: it needs a Suspense ancestor.",
      ],
      tests: [
        {
          description: "mixed page",
          call: `classifyTree({ name: "Page", kind: "sync", children: [
  { name: "Header", kind: "sync" },
  { name: "Posts", kind: "cached", cacheLife: "hours", children: [{ name: "PostList", kind: "uncached" }] },
  { name: "Boundary", kind: "suspense", children: [{ name: "Cart", kind: "runtime", children: [{ name: "CartItem", kind: "sync" }] }] },
  { name: "Clock", kind: "uncached" }
] })`,
          expected: { Page: "static", Header: "static", Posts: "cached", PostList: "cached", Boundary: "static", Cart: "streamed", CartItem: "streamed", Clock: "error" },
        },
        {
          description: "short-lived cache inside Suspense streams",
          call: `classifyTree({ name: "Root", kind: "suspense", children: [{ name: "Stock", kind: "cached", cacheLife: "seconds" }] })`,
          expected: { Root: "static", Stock: "streamed" },
        },
        {
          description: "runtime API inside a cache is an error",
          call: `classifyTree({ name: "Profile", kind: "cached", cacheLife: "days", children: [{ name: "Theme", kind: "runtime" }] })`,
          expected: { Profile: "cached", Theme: "error" },
        },
        {
          description: "all-static tree",
          call: `classifyTree({ name: "About", kind: "sync", children: [{ name: "Text", kind: "sync" }] })`,
          expected: { About: "static", Text: "static" },
        },
        {
          description: "children of an error node are errors",
          call: `classifyTree({ name: "P", kind: "sync", children: [{ name: "Q", kind: "runtime", children: [{ name: "R", kind: "sync" }] }] })`,
          expected: { P: "static", Q: "error", R: "error" },
          hidden: true,
        },
        {
          description: "deep Suspense ancestor still counts",
          call: `classifyTree({ name: "A", kind: "suspense", children: [{ name: "B", kind: "sync", children: [{ name: "C", kind: "uncached" }] }] })`,
          expected: { A: "static", B: "static", C: "streamed" },
          hidden: true,
        },
      ],
      solution: `function classifyTree(tree) {
  const result = {};

  function statusOf(node, parentStatus, inSuspense) {
    if (parentStatus === "streamed" || parentStatus === "error") return parentStatus;
    if (parentStatus === "cached") return node.kind === "runtime" ? "error" : "cached";
    if (node.kind === "sync" || node.kind === "suspense") return "static";
    if (node.kind === "cached" && node.cacheLife !== "seconds") return "cached";
    return inSuspense ? "streamed" : "error";
  }

  function visit(node, parentStatus, inSuspense) {
    const status = statusOf(node, parentStatus, inSuspense);
    result[node.name] = status;
    const nextInSuspense = inSuspense || node.kind === "suspense";
    for (const child of node.children || []) visit(child, status, nextInSuspense);
  }

  visit(tree, "static", false);
  return result;
}`,
      explanation: "This mirrors the prerender rules: predictable work and long-lived caches complete during the build; a cache's output already contains its uncached children; request-time work needs a Suspense ancestor to become a dynamic hole, otherwise the route is blocking; and request data can never be read inside a cached scope.",
    },
    {
      kind: "self-check",
      id: "refactor-legacy-route",
      title: "Migrate a previous-model route to Cache Components",
      difficulty: "medium",
      language: "tsx",
      prompt: `Rewrite this route for Next.js 16 with \`cacheComponents: true\` so that the static parts are prerendered and only per-user data streams.

\`\`\`tsx
// app/news/page.tsx (previous model)
export const dynamic = "force-dynamic";
export const revalidate = 300;

export default async function News() {
  const user = (await cookies()).get("user")?.value;
  const articles = await db.article.findMany({ take: 20 });
  return (
    <>
      <h1>News</h1>
      <p>Welcome back, {user}</p>
      <ArticleList articles={articles} />
    </>
  );
}
\`\`\``,
      requirements: ["Remove the segment config exports", "Cache the article query with an explicit lifetime", "Isolate the cookie read behind Suspense"],
      hints: ["`revalidate = 300` is 5 minutes: pick a matching `cacheLife`.", "Move the greeting into its own async component."],
      checklist: [
        "`dynamic` and `revalidate` exports are removed",
        "The article query lives in a function with `\"use cache\"` and `cacheLife({ revalidate: 300 })` (or the `minutes` profile) plus a tag",
        "The greeting component awaits `cookies()` and is wrapped in `<Suspense>` with a fallback",
        "The page component itself is no longer `async` and awaits nothing at the top level",
      ],
      solution: `import { Suspense } from "react";
import { cookies } from "next/headers";
import { cacheLife, cacheTag } from "next/cache";

async function getArticles() {
  "use cache";
  cacheLife({ revalidate: 300 });
  cacheTag("articles");
  return db.article.findMany({ take: 20 });
}

async function Articles() {
  return <ArticleList articles={await getArticles()} />;
}

async function Welcome() {
  const user = (await cookies()).get("user")?.value;
  return <p>Welcome back, {user ?? "reader"}</p>;
}

export default function News() {
  return (
    <>
      <h1>News</h1>
      <Suspense fallback={<p>Welcome back…</p>}>
        <Welcome />
      </Suspense>
      <Articles />
    </>
  );
}`,
      explanation: "The heading and the cached article list become the static shell (revalidated every 5 minutes or on demand via the `articles` tag). Only the greeting is rendered per request. In the previous model, the cookie read plus `force-dynamic` re-rendered everything on every request.",
    },
  ],

  quiz: [
    {
      id: "q-shell-contents",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "With Cache Components, which of these are included in a route's static shell? (Select all that apply)",
      options: [
        "A component that only renders static JSX",
        "A `use cache` component with `cacheLife(\"hours\")`",
        "The fallback of a `<Suspense>` boundary wrapping a `cookies()` read",
        "A component that reads `cookies()`",
        "A `use cache` component with `cacheLife(\"seconds\")`",
      ],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "Runtime data streams at request time.", "Short-lived caches (expire under 5 minutes) become dynamic holes."],
      explanation: "Static work, sufficiently long-lived caches and Suspense fallbacks form the shell; runtime reads and short-lived caches are holes.",
    },
    {
      id: "q-blocking",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why does Next.js report a blocking-route insight for this page?",
      code: { language: "tsx", filename: "app/page.tsx", code: `export default async function Page() {\n  const res = await fetch("https://api.example.com/stats");\n  const stats = await res.json();\n  return <Stats data={stats} />;\n}` },
      options: [
        "`fetch` is not allowed in Server Components",
        "Uncached I/O runs without a Suspense ancestor or `use cache`, so no static shell can be produced",
        "The page must be a Client Component",
        "`res.json()` must be awaited in a Route Handler",
      ],
      answer: 1,
      explanation: "Wrap the fetching component in `<Suspense>` (stream it) or move the fetch into a `use cache` function (cache it). Either way the route can produce a shell.",
    },
    {
      id: "q-suspense-dynamic",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Wrapping a component in `<Suspense>` makes it render at request time.",
      answer: false,
      explanation: "Suspense only provides a fallback. A component that completes during prerender is included in the shell regardless of the boundary around it.",
    },
    {
      id: "q-connection",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which function from `next/server` do you await to explicitly defer a component's work to request time (for example before `crypto.randomUUID()`)?",
      accepted: ["connection", "connection()", "await connection()"],
      explanation: "`await connection()` marks the rest of the component as request-time work; wrap it in `<Suspense>`.",
    },
    {
      id: "q-legacy-config",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "You enable `cacheComponents` in a Next.js 15-era app with `export const revalidate = 3600` in several pages. What should you do?",
      options: [
        "Nothing, `revalidate` keeps working the same way",
        "Replace it with `use cache` + `cacheLife` (e.g. `cacheLife(\"hours\")`) on the data or component",
        "Change it to `export const dynamic = \"force-static\"`",
        "Move it into `next.config.ts`",
      ],
      answer: 1,
      optionNotes: ["`revalidate`, `dynamic`, `fetchCache` and `dynamicParams` are removed with Cache Components.", null, "`dynamic` is removed too.", "There is no global replacement; lifetimes are set per cached scope (or via named profiles)."],
      explanation: "With Cache Components, lifetimes live next to the cached code. `cacheLife(\"hours\")` revalidates after one hour (stale 5 min, expire 1 day).",
    },
  ],

  recap: [
    "Cache Components produces a static shell per route: static work, long-lived `use cache` results and Suspense fallbacks.",
    "Runtime APIs (`cookies`, `headers`, `params`, `searchParams`) and uncached I/O must sit inside `<Suspense>`, or be cached, or Next.js reports a blocking route.",
    "Random values and timestamps need an explicit choice: `connection()` per request or `use cache` shared.",
    "Push dynamic access down: pass promises and values to the leaves that need them.",
    "`generateStaticParams` prerenders known params; unknown ones get the App Shell and are upgraded in the background (ISR).",
    "Previous-model segment config (`dynamic`, `revalidate`, `fetchCache`, `experimental_ppr`) is removed when Cache Components is enabled.",
  ],

  flashcards: [
    { id: "fc-shell", kind: "definition", front: "What is the static shell?", back: "The prerendered HTML + RSC payload of a route: static and cached parts plus the fallbacks of Suspense boundaries around request-time work." },
    { id: "fc-hole", kind: "concept", front: "What is a dynamic hole?", back: "A Suspense subtree that could not complete during prerender (runtime data, uncached I/O, short-lived cache) and streams at request time." },
    { id: "fc-connection", kind: "syntax", front: "How do you make a component explicitly per-request?", back: "`await connection()` from `next/server`, inside a component wrapped in `<Suspense>`." },
    { id: "fc-legacy", kind: "mistake", front: "What happens to `export const dynamic = 'force-dynamic'` with Cache Components?", back: "It is removed (v16). Delete it: uncached and runtime work already runs at request time." },
    { id: "fc-app-shell", kind: "interview", front: "What is the App Shell?", back: "The URL-independent static shell served for dynamic params not listed in `generateStaticParams`, upgraded to a concrete prerender in the background." },
  ],

  references: [
    { label: "Next.js: Caching (Prerendering)", url: "https://nextjs.org/docs/app/getting-started/caching" },
    { label: "Next.js: cacheComponents", url: "https://nextjs.org/docs/app/api-reference/config/next-config-js/cacheComponents" },
    { label: "Next.js: ISR with Cache Components", url: "https://nextjs.org/docs/app/guides/incremental-static-regeneration-cache-components" },
    { label: "Next.js: Migrating to Cache Components", url: "https://nextjs.org/docs/app/guides/migrating-to-cache-components" },
    { label: "Next.js: connection", url: "https://nextjs.org/docs/app/api-reference/functions/connection" },
  ],
};

export default prerenderingAndPpr;
