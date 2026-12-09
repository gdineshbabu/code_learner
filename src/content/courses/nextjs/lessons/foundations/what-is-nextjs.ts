import type { Lesson } from "@/types/content";

const whatIsNextjs: Lesson = {
  slug: "what-is-nextjs",
  title: "Introduction to Next.js and Its Architecture",
  level: "beginner",
  minutes: 30,
  summary: "What Next.js adds on top of React, how its compiler, router, server and React Server Components fit together, and the path a request takes from the network to rendered HTML.",
  objectives: [
    "Explain which problems Next.js solves that plain React does not",
    "Name the main architectural pieces: compiler/bundler, App Router, React Server Components, server runtime and build output",
    "Trace a request through the documented routing order (headers, redirects, proxy, rewrites, filesystem, dynamic routes)",
    "Distinguish an initial page load (HTML + RSC payload) from a client-side navigation (RSC payload only)",
    "Place the major Next.js versions (13, 15, 16) on a timeline and recognise version-sensitive behaviour",
  ],
  keyConcepts: ["React framework", "App Router", "React Server Components", "RSC payload", "Turbopack", "Static shell", "Request-time rendering", "Hydration", "Prefetching"],

  what: `**Next.js** is a React **framework**. React itself is a library for building user interfaces out of components; it deliberately says nothing about URLs, servers, data loading, bundling or deployment. Next.js fills those gaps with conventions and a toolchain:

- **Routing** from the file system (a folder under \`app/\` becomes a URL segment).
- **Rendering** on the server, at build time (prerendering) or at request time, with streaming.
- **Data fetching, caching and revalidation** built into the rendering model.
- **Mutations** with Server Actions and HTTP endpoints with Route Handlers.
- **Bundling and optimisation** (Turbopack, code splitting, images, fonts, scripts).
- **Deployment** to a Node.js server, a Docker container, a static export or a platform adapter.

This course targets **Next.js 16** and the **App Router**, the model built on React Server Components. The older **Pages Router** (\`pages/\` directory) is still supported and is covered where it helps you read existing code.`,

  why: `A production React app needs much more than components. Without a framework every team rebuilds the same infrastructure: a router, a server that renders HTML for SEO and fast first paint, code splitting, data loading without waterfalls, caching, image optimisation, environment handling and a deploy story. Each hand-rolled piece is a source of bugs and slow pages.

Next.js standardises these decisions, so that:

- Pages render **HTML on the server** (good for SEO, social previews and perceived speed) and become interactive after hydration.
- Components that never need interactivity ship **zero client JavaScript** (Server Components).
- Static parts of a page can be **prerendered once and served from a CDN**, while personalised parts stream in.
- Data access, secrets and backend logic live **next to the UI** that needs them, without exposing them to the browser.`,

  how: `Next.js has a **build phase** and a **serve phase**.

1. **Build (\`next build\`).** The compiler (Turbopack by default since v16, with SWC transforms) bundles two module graphs: a **server graph** (Server Components, Route Handlers, Server Actions) and a **client graph** (everything below a \`'use client'\` boundary). Routes are **prerendered** where possible, producing HTML plus a serialized **RSC payload** (the React Server Component tree) that forms a *static shell*.
2. **Request routing.** When a request arrives, Next.js runs \`next.config\` **headers** and **redirects**, then **Proxy** (\`proxy.ts\`, formerly \`middleware.ts\`), then \`beforeFiles\` rewrites, then tries **filesystem routes** (public files, \`_next/static\`, \`app/\`), \`afterFiles\` rewrites, **dynamic routes** such as \`/blog/[slug]\`, and finally \`fallback\` rewrites.
3. **Rendering.** For a matched page, Next.js renders the segment's layouts from the root down to the page. Prerendered parts are served immediately; anything that needs request data streams in behind \`<Suspense>\` boundaries.
4. **Client.** The browser paints the HTML, downloads the client JavaScript and **hydrates** interactive components. Later navigations with \`<Link>\` fetch only the **RSC payload** for the new route (often already prefetched) and update the page without a full reload.`,

  subtopics: [
    {
      title: "Framework vs library: what Next.js adds to React",
      body: `React gives you components, state and rendering primitives (including Server Components and Suspense as *capabilities*). A framework decides **where** and **when** those primitives run. Next.js wires React Server Components to a file-system router, a bundler that understands the server/client split, a server that streams HTML, and a cache that understands your data.

| Concern | Plain React (client-only SPA) | Next.js (App Router) |
|---|---|---|
| Routing | Add a library (React Router) | File-system routes in \`app/\` |
| First paint | Empty HTML, then JS renders | Server-rendered HTML, streamed |
| Data loading | \`useEffect\` / client libraries | \`async\` Server Components, caching |
| Backend code | Separate API server | Route Handlers, Server Actions |
| Bundling | Configure Vite/webpack | Turbopack built in |`,
    },
    {
      title: "Architecture: compiler, router, server and React Server Components",
      body: `- **Compiler and bundler.** Next.js 16 uses **Turbopack** by default for both \`next dev\` and \`next build\` (webpack is still available with a flag). SWC handles TypeScript/JSX transforms and directives such as \`'use client'\` and \`'use server'\`.
- **App Router.** Reads the \`app/\` tree and turns folders into **route segments** and special files (\`layout\`, \`page\`, \`loading\`, \`error\`, \`route\` …) into a nested React tree.
- **React Server Components (RSC).** Components run on the server by default. Their output is serialized into the **RSC payload**: a compact description of the rendered tree, including placeholders where Client Components must be hydrated and references to their JavaScript chunks.
- **Server runtime.** Request-time rendering, Route Handlers, Server Actions and Proxy run in the **Node.js runtime** (Proxy is Node.js-only since v16). The legacy Edge runtime still exists for some route types but is no longer the default recommendation.
- **Build output and CDN.** Prerendered HTML and RSC payloads can be cached on a CDN; request-time work happens on your server or platform functions.`,
    },
    {
      title: "Initial load vs client-side navigation",
      body: `The **first** request for a URL returns a full HTML document with the RSC payload embedded in inline \`<script>\` tags. React uses that payload to hydrate Client Components.

After hydration, \`<Link>\` navigations do **not** download HTML. The router requests the **RSC payload** for the destination (with an \`rsc: 1\` header), merges it into the existing tree, keeps shared layouts mounted, and updates the URL with the History API. Links in the viewport are **prefetched**, so the payload is often already in the client cache when the user clicks.

> [!NOTE]
> Since v16 the router deduplicates shared layouts across prefetches and prefetches incrementally (only what is not already cached). With Cache Components and Partial Prefetching enabled, the router prefetches each route's *App Shell* by default.`,
      code: {
        language: "text",
        filename: "two kinds of response",
        code: `GET /shop/shoes            (address bar, refresh, external link)
  -> 200 text/html          HTML document + embedded RSC payload + <script> chunks

GET /shop/hats  rsc: 1     (<Link> navigation or prefetch)
  -> 200 text/x-component   RSC payload only, merged into the current tree`,
      },
    },
    {
      title: "Version timeline: what changed and when",
      body: `Next.js changes quickly, and much of the advice online targets older versions. Keep this timeline in mind when you read blog posts:

| Version | Notable change |
|---|---|
| 13 (2022) | App Router and React Server Components introduced (\`app/\`); Pages Router remains |
| 13.4 | App Router marked stable |
| 14 | Server Actions stable; \`fetch\` **cached by default** (since reversed) |
| 15 | Request APIs (\`params\`, \`searchParams\`, \`cookies()\`, \`headers()\`) become **async**; \`fetch\` and GET Route Handlers **no longer cached by default**; React 19 |
| 16 | Turbopack default bundler; \`middleware.ts\` renamed to \`proxy.ts\`; **Cache Components** (\`use cache\`, \`cacheLife\`, \`cacheTag\`) stable behind \`cacheComponents\`; synchronous request-API access removed; React 19.2; Node.js **20.9+** required |
| 16.x | Partial Prefetching, \`catchError\`, \`retry\` prop for \`error.tsx\` (16.3) |

> [!WARNING]
> If a tutorial uses \`getServerSideProps\`, \`middleware.ts\`, synchronous \`params.slug\`, or relies on \`fetch\` being cached automatically, it describes **older behaviour**.`,
    },
  ],

  syntax: {
    body: "The smallest App Router application is a root layout and a page. `create-next-app` generates this structure for you (TypeScript, ESLint, Tailwind and the `app/` directory by default).",
    code: {
      language: "tsx",
      filename: "app/layout.tsx + app/page.tsx",
      code: `// app/layout.tsx — required root layout: must render <html> and <body>
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

// app/page.tsx — the UI for the "/" route (a Server Component by default)
export default function HomePage() {
  return <h1>Hello, Next.js</h1>;
}`,
    },
  },

  examples: [
    {
      id: "first-app",
      title: "Creating and running a project",
      level: "basic",
      language: "bash",
      code: `npx create-next-app@latest my-app   # prompts: TypeScript, ESLint, Tailwind, App Router...
cd my-app
npm run dev      # next dev  (Turbopack, http://localhost:3000)
npm run build    # next build: compiles and prerenders routes
npm run start    # next start: serves the production build with Node.js`,
      explanation: "`next dev` compiles routes on demand with Fast Refresh. `next build` produces the optimised production output, reporting which routes were prerendered. `next start` runs the Node.js server that serves that output. Always test performance against `build` + `start`, never against `dev`.",
    },
    {
      id: "server-component-data",
      title: "A Server Component reading data directly",
      level: "intermediate",
      language: "tsx",
      filename: "app/products/page.tsx",
      code: `import { db } from "@/lib/db"; // server-only module: never shipped to the browser

export default async function ProductsPage() {
  // Runs on the server. No API layer, no useEffect, no loading spinner logic.
  const products = await db.product.findMany({ orderBy: { name: "asc" } });

  return (
    <ul>
      {products.map((p) => (
        <li key={p.id}>{p.name}: {p.price} EUR</li>
      ))}
    </ul>
  );
}`,
      explanation: "Server Components can be `async` and talk to databases or private APIs directly. The database client and credentials stay on the server; the browser receives rendered HTML and an RSC payload, not the query code. This is the core architectural shift of the App Router compared with client-only React.",
    },
    {
      id: "model-response-types",
      title: "Modelling initial load vs client navigation",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A simplified model of what the server returns for the same route
function serve(url, { isClientNavigation }) {
  const payload = { route: url, tree: ["RootLayout", "ShopLayout", "ProductPage"] };
  if (isClientNavigation) {
    // <Link> navigation: RSC payload only (request carries the rsc: 1 header)
    return { contentType: "text/x-component", body: payload };
  }
  // Address bar / refresh: full HTML with the payload embedded for hydration
  return { contentType: "text/html", body: "<html>...</html>", embeddedPayload: payload };
}

const first = serve("/shop/shoes", { isClientNavigation: false });
console.log(first.contentType, Object.keys(first));

const next = serve("/shop/hats", { isClientNavigation: true });
console.log(next.contentType, Object.keys(next));
console.log(next.body.tree.length, "segments described, 0 bytes of HTML");`,
      expectedOutput: `text/html [ 'contentType', 'body', 'embeddedPayload' ]
text/x-component [ 'contentType', 'body' ]
3 segments described, 0 bytes of HTML`,
      explanation: "The first visit needs HTML so the browser can paint before JavaScript loads; the RSC payload rides along so React can hydrate. Subsequent navigations only need the payload, which is smaller and lets React keep shared layouts mounted. `text/x-component` is the content type used for RSC payloads.",
    },
    {
      id: "model-routing-order",
      title: "Modelling the documented routing order",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// The order Next.js applies routing features to an incoming request
const STAGES = [
  "next.config headers",
  "next.config redirects",
  "proxy.ts",
  "beforeFiles rewrites",
  "filesystem routes (public/, _next/static, app/)",
  "afterFiles rewrites",
  "dynamic routes (/blog/[slug])",
  "fallback rewrites",
];

function firstMatch(pathname, handlers) {
  for (const stage of STAGES) {
    const handler = handlers[stage];
    if (handler && handler(pathname)) return stage;
  }
  return "404";
}

const handlers = {
  "next.config redirects": (p) => p === "/old-blog",
  "filesystem routes (public/, _next/static, app/)": (p) => ["/", "/about", "/logo.svg"].includes(p),
  "dynamic routes (/blog/[slug])": (p) => /^\\/blog\\/[^/]+$/.test(p),
};

console.log(firstMatch("/old-blog", handlers));
console.log(firstMatch("/about", handlers));
console.log(firstMatch("/blog/hello", handlers));
console.log(firstMatch("/nope", handlers));`,
      expectedOutput: `next.config redirects
filesystem routes (public/, _next/static, app/)
dynamic routes (/blog/[slug])
404`,
      explanation: "Redirects in `next.config` run before Proxy and before any route is resolved, which is why they are the cheapest way to redirect. Static files and concrete routes are checked before dynamic routes, so `/about` never reaches `/[slug]`-style patterns. Only when nothing matches does Next.js render the not-found UI.",
    },
    {
      id: "real-world-mixed-page",
      title: "Real-world: a page mixing static, cached and streamed content",
      level: "real-world",
      language: "tsx",
      filename: "app/page.tsx",
      code: `import { Suspense } from "react";
import { cookies } from "next/headers";
import { cacheLife } from "next/cache";

export default function Home() {
  return (
    <main>
      <h1>Acme Store</h1>               {/* static: part of the prerendered shell */}
      <FeaturedProducts />              {/* cached: computed once, reused */}
      <Suspense fallback={<p>Loading your basket...</p>}>
        <Basket />                      {/* request-time: streams in */}
      </Suspense>
    </main>
  );
}

async function FeaturedProducts() {
  "use cache";
  cacheLife("hours");
  const items = await fetch("https://api.example.com/featured").then((r) => r.json());
  return <ul>{items.map((i: { id: string; name: string }) => <li key={i.id}>{i.name}</li>)}</ul>;
}

async function Basket() {
  const id = (await cookies()).get("basket")?.value;
  const basket = await fetch(\`https://api.example.com/basket/\${id}\`).then((r) => r.json());
  return <p>{basket.count} items</p>;
}`,
      explanation: "With Cache Components enabled (`cacheComponents: true`), the heading, the cached product list and the Suspense fallback become the **static shell** served instantly, while `Basket` reads cookies and streams at request time. You will study each piece in later modules; the point here is that one page can mix rendering modes, which is what makes the architecture different from 'SSR or SPA'.",
    },
  ],

  visualization: {
    id: "next-request-lifecycle",
    caption: "Follow a request from the browser through next.config redirects, Proxy, route matching, layout and page rendering, and streaming back to the client. Compare the first page load (HTML) with a client-side navigation (RSC payload only).",
  },

  internals: `### Two module graphs, one tree

During the build, the bundler starts from each route's entry files and follows imports. When it meets a module whose first line is \`'use client'\`, it stops adding that module to the **server graph** and instead records a *client reference*: a pointer to a chunk in the **client graph**. On the server, React renders Server Components and serializes the output into the **RSC payload**, a line-based stream that contains rendered elements, props for Client Components (which must be serializable) and the chunk ids needed to load them.

### Rendering and streaming

React's server renderer turns the RSC payload into HTML. Content that is ready is flushed immediately; content waiting on data inside \`<Suspense>\` is sent later in the same HTTP response (chunked transfer encoding) along with a tiny inline script that swaps the fallback for the real content. That is why a slow query does not block the whole page.

### Client router

The browser-side router keeps a cache of RSC payloads keyed by route segment. Navigation compares the current and next segment trees, fetches only the segments that differ, and reconciles them into the mounted React tree. Shared layouts are not re-rendered, which is why their state (for example a sidebar's scroll position) survives navigation.

> [!INFO]
> Since v16, Turbopack is the default bundler for dev and build, and the File System Cache can persist compiler work between runs. The concepts above (server graph, client graph, RSC payload) do not depend on which bundler is used.`,

  mistakes: [
    {
      title: "Treating Next.js like a client-only SPA",
      explanation: "Adding `'use client'` to every file and fetching data in `useEffect` throws away server rendering, increases bundle size and reintroduces loading waterfalls. Start with Server Components and add `'use client'` only on the leaves that need state, effects or browser APIs.",
      wrong: { language: "tsx", filename: "app/products/page.tsx", code: `'use client';
import { useEffect, useState } from "react";

export default function Products() {
  const [items, setItems] = useState([]);
  useEffect(() => { fetch("/api/products").then((r) => r.json()).then(setItems); }, []);
  return <ul>{items.map((p: any) => <li key={p.id}>{p.name}</li>)}</ul>;
}` },
      right: { language: "tsx", filename: "app/products/page.tsx", code: `import { getProducts } from "@/lib/products";

export default async function Products() {
  const items = await getProducts(); // runs on the server
  return <ul>{items.map((p) => <li key={p.id}>{p.name}</li>)}</ul>;
}` },
    },
    {
      title: "Judging performance with next dev",
      explanation: "The dev server compiles on demand, disables most caching, renders every request and adds debugging overhead. Measure with `next build && next start` (or a preview deployment).",
    },
    {
      title: "Following outdated tutorials without checking the version",
      explanation: "Code like `params.slug` (synchronous), `middleware.ts`, or relying on `fetch` being cached automatically describes Next.js 13–14 behaviour. In v16, `params` is a Promise that must be awaited, Proxy replaces Middleware, and caching is explicit.",
      wrong: { language: "tsx", filename: "app/blog/[slug]/page.tsx", code: `export default function Page({ params }: { params: { slug: string } }) {
  return <h1>{params.slug}</h1>; // removed in v16: params is a Promise
}` },
      right: { language: "tsx", filename: "app/blog/[slug]/page.tsx", code: `export default async function Page({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  return <h1>{slug}</h1>;
}` },
    },
  ],

  bestPractices: [
    "Default to Server Components; push `'use client'` down to the smallest interactive components.",
    "Use `next.config` `redirects`/`headers` for static rules and reserve `proxy.ts` for logic that needs request data.",
    "Pin your Next.js version and read the upgrade guide (and run the codemods) before upgrading major versions.",
    "Measure with production builds (`next build && next start`) and real user metrics, not the dev server.",
    "Keep secrets and data access in server-only modules (`import 'server-only'`) so they can never be bundled for the browser.",
  ],

  interview: [
    {
      question: "What is the difference between React and Next.js?",
      answer: "React is a UI library: components, state and rendering primitives. Next.js is a framework built on React that adds file-system routing, server rendering and prerendering, streaming, data caching and revalidation, Server Actions and Route Handlers, an integrated bundler (Turbopack), image/font optimisation and deployment conventions.",
      level: "beginner",
    },
    {
      question: "What is the RSC payload and when is it sent?",
      answer: "It is the serialized output of rendering React Server Components: the rendered element tree, serializable props for Client Components and references to their JavaScript chunks. On the first load it is embedded in the HTML so React can hydrate; on client-side navigations and prefetches only the payload is fetched (`text/x-component`), and the router merges it into the current tree.",
      level: "intermediate",
    },
    {
      question: "In what order does Next.js process routing features for a request?",
      answer: "`headers` from next.config, then `redirects`, then Proxy (`proxy.ts`), then `beforeFiles` rewrites, then filesystem routes (public files, static assets, app/pages routes), then `afterFiles` rewrites, then dynamic routes, then `fallback` rewrites. If nothing matches, the not-found page is rendered.",
      level: "intermediate",
    },
    {
      question: "What changed architecturally in Next.js 16?",
      answer: "Turbopack became the default bundler, `middleware.ts` was renamed to `proxy.ts` (Node.js runtime only), Cache Components (`use cache`, `cacheLife`, `cacheTag`) became the recommended caching model behind `cacheComponents`, synchronous access to `params`/`searchParams`/`cookies()`/`headers()` was removed, the router gained layout deduplication and incremental prefetching, and the minimum Node.js version became 20.9.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "route-request-trace",
      title: "Trace a request through the routing order",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`routeRequest(pathname, config)\`, a **simplified model** of Next.js request routing. It returns an array (a *trace*) of the stages that handled the request, in order.

\`config\` may contain (all optional): \`headers: [{ source }]\`, \`redirects: [{ source, destination }]\`, \`proxy\`, \`beforeFiles\`, \`afterFiles\` and \`fallback\` (each an array of rewrites \`{ source, destination }\`), \`files: string[]\` (concrete filesystem routes) and \`dynamic: string[]\` (patterns like \`/blog/[slug]\`, one bracket segment matches exactly one non-empty path segment). Sources match the current path **exactly**.

Rules, applied in this order:
1. If any header rule matches, push \`"headers"\` (headers never stop routing).
2. A matching redirect pushes \`"redirect:<destination>"\` and **stops**.
3. \`proxy\` then \`beforeFiles\`: a match pushes \`"<stage>:<destination>"\` and replaces the current path.
4. If the current path is in \`files\`, push \`"filesystem:<path>"\` and stop.
5. \`afterFiles\` rewrite (push and replace), then check \`files\` again.
6. If a dynamic pattern matches, push \`"dynamic:<pattern>"\` and stop.
7. \`fallback\` rewrite (push and replace), then check \`files\` and \`dynamic\` again.
8. Otherwise push \`"404"\`.`,
      requirements: ["Follow the stage order exactly", "Rewrites change the path used by later stages", "Redirects stop routing immediately", "Return the trace array"],
      input: `routeRequest("/about", { headers: [{ source: "/about" }], files: ["/about"] })`,
      expectedOutput: `["headers", "filesystem:/about"]`,
      starter: `function routeRequest(pathname, config) {
  const trace = [];
  // Walk the stages in the documented order and record what happened.
  return trace;
}
`,
      hints: [
        "Write small helpers: `findRule(list, path)`, `isFile(path)` and `matchDynamic(path)`.",
        "Keep a mutable `path` variable; rewrites assign the destination to it.",
        "For dynamic matching, split pattern and path on '/', require equal length, and treat `[name]` segments as wildcards for non-empty values.",
      ],
      tests: [
        { description: "concrete file route", call: `routeRequest("/about", { files: ["/about"] })`, expected: ["filesystem:/about"] },
        { description: "headers then filesystem", call: `routeRequest("/about", { headers: [{ source: "/about" }], files: ["/about"] })`, expected: ["headers", "filesystem:/about"] },
        { description: "redirect stops routing", call: `routeRequest("/old", { redirects: [{ source: "/old", destination: "/new" }], files: ["/old"] })`, expected: ["redirect:/new"] },
        { description: "proxy rewrite to a file", call: `routeRequest("/about", { proxy: [{ source: "/about", destination: "/about-v2" }], files: ["/about-v2"] })`, expected: ["proxy:/about-v2", "filesystem:/about-v2"] },
        { description: "dynamic route", call: `routeRequest("/blog/hello", { files: ["/blog"], dynamic: ["/blog/[slug]"] })`, expected: ["dynamic:/blog/[slug]"] },
        { description: "nothing matches", call: `routeRequest("/missing", { files: ["/"] })`, expected: ["404"] },
        { description: "redirect wins over proxy", call: `routeRequest("/a", { redirects: [{ source: "/a", destination: "/b" }], proxy: [{ source: "/a", destination: "/c" }], files: ["/c"] })`, expected: ["redirect:/b"], hidden: true },
        { description: "fallback rewrite to dynamic route", call: `routeRequest("/docs/intro", { fallback: [{ source: "/docs/intro", destination: "/legacy/intro" }], dynamic: ["/legacy/[page]"] })`, expected: ["fallback:/legacy/intro", "dynamic:/legacy/[page]"], hidden: true },
        { description: "afterFiles runs only when no file matched", call: `routeRequest("/x", { afterFiles: [{ source: "/x", destination: "/y" }], files: ["/x", "/y"] })`, expected: ["filesystem:/x"], hidden: true },
      ],
      solution: `function routeRequest(pathname, config) {
  const trace = [];
  const findRule = (list, p) => (list || []).find((r) => r.source === p);
  const isFile = (p) => (config.files || []).includes(p);
  const matchDynamic = (p) =>
    (config.dynamic || []).find((pattern) => {
      const a = pattern.split("/");
      const b = p.split("/");
      return a.length === b.length && a.every((seg, i) => (/^\\[.+\\]$/.test(seg) ? b[i] !== "" : seg === b[i]));
    });

  let path = pathname;
  if ((config.headers || []).some((h) => h.source === path)) trace.push("headers");

  const redirect = findRule(config.redirects, path);
  if (redirect) {
    trace.push("redirect:" + redirect.destination);
    return trace;
  }

  for (const stage of ["proxy", "beforeFiles"]) {
    const rule = findRule(config[stage], path);
    if (rule) {
      trace.push(stage + ":" + rule.destination);
      path = rule.destination;
    }
  }

  if (isFile(path)) {
    trace.push("filesystem:" + path);
    return trace;
  }

  const after = findRule(config.afterFiles, path);
  if (after) {
    trace.push("afterFiles:" + after.destination);
    path = after.destination;
    if (isFile(path)) {
      trace.push("filesystem:" + path);
      return trace;
    }
  }

  let dyn = matchDynamic(path);
  if (dyn) {
    trace.push("dynamic:" + dyn);
    return trace;
  }

  const fallback = findRule(config.fallback, path);
  if (fallback) {
    trace.push("fallback:" + fallback.destination);
    path = fallback.destination;
    if (isFile(path)) {
      trace.push("filesystem:" + path);
      return trace;
    }
    dyn = matchDynamic(path);
    if (dyn) {
      trace.push("dynamic:" + dyn);
      return trace;
    }
  }

  trace.push("404");
  return trace;
}`,
      explanation: "The function mirrors the documented execution order: headers (non-terminal), redirects (terminal), Proxy and beforeFiles rewrites (which change the path), filesystem routes, afterFiles rewrites, dynamic routes and finally fallback rewrites. The real router uses path-to-regexp patterns and Proxy can also redirect or respond, but the ordering, which explains most 'why did my rewrite not apply?' bugs, is the same.",
    },
    {
      kind: "self-check",
      id: "scaffold-and-identify",
      title: "Scaffold a project and identify every generated file",
      difficulty: "easy",
      language: "bash",
      prompt: "Run `npx create-next-app@latest` with TypeScript, ESLint and the App Router. Then explain the role of each generated top-level file and folder, run `next build`, and read the route summary it prints.",
      requirements: ["Create the app with the recommended defaults", "Describe each generated file", "Run a production build and interpret its output"],
      hints: ["Look at `package.json` scripts first: they show which `next` commands exist.", "`next build` prints a table of routes with a legend showing which were prerendered (static) and which render at request time."],
      checklist: [
        "`app/layout.tsx` is the root layout and renders `<html>` and `<body>`",
        "`app/page.tsx` is the UI for `/`",
        "`public/` holds static assets served from the site root (e.g. `/next.svg`)",
        "`next.config.ts` holds framework configuration; `tsconfig.json` defines the `@/*` path alias",
        "`next-env.d.ts` is generated and should not be edited or committed",
        "`next build` output marks `/` as prerendered (static) because it uses no request data",
      ],
      solution: `npx create-next-app@latest my-app --ts --eslint --app
cd my-app && npm run build

app/layout.tsx   root layout (html/body), wraps every page
app/page.tsx     route "/"
app/globals.css  global styles imported by the root layout
public/          static files served at "/<file>"
next.config.ts   Next.js configuration
tsconfig.json    TypeScript config incl. "@/*" alias
eslint.config.mjs ESLint flat config
next-env.d.ts    generated types (gitignored)

Build summary: "/" and "/_not-found" are prerendered as static content.`,
      explanation: "Knowing what each generated file does removes most of the 'magic'. The build summary is your first tool for checking whether a route is prerendered or rendered per request, which matters for cost and latency.",
    },
  ],

  quiz: [
    {
      id: "q-framework",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which statement best describes Next.js?",
      options: ["A replacement for React with its own component model", "A React framework that adds routing, rendering, data caching, bundling and deployment conventions", "A CSS framework for React", "A state management library"],
      answer: 1,
      optionNotes: ["Next.js uses React's component model; it does not replace it.", null, "Styling is supported but is not what Next.js is.", "Next.js does not provide client state management."],
      explanation: "Next.js builds on React. It decides where and when React code runs and supplies the infrastructure (router, server, bundler, caching) that React leaves open.",
    },
    {
      id: "q-order",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`next.config.ts` redirects `/old` to `/new`, and `proxy.ts` rewrites `/old` to `/legacy`. What happens when a browser requests `/old`?",
      options: ["Proxy rewrites it to /legacy", "The redirect to /new is returned", "Both run: the user lands on /legacy", "A build error occurs"],
      answer: 1,
      optionNotes: ["Proxy runs after next.config redirects, so it never sees this request.", null, "A redirect ends routing for this request.", "This configuration is valid."],
      explanation: "The documented order is headers, redirects, Proxy, beforeFiles rewrites, filesystem, afterFiles, dynamic routes, fallback. Redirects in next.config run first and end the request with a redirect response.",
    },
    {
      id: "q-navigation-payload",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "When a user clicks a `<Link>` after the page has hydrated, the server sends a complete new HTML document for the destination page.",
      answer: false,
      explanation: "Client-side navigations fetch only the RSC payload (often already prefetched). The router merges it into the current React tree and keeps shared layouts mounted.",
    },
    {
      id: "q-v16",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these are true for Next.js 16? (Select all that apply)",
      options: ["Turbopack is the default bundler", "`middleware.ts` is renamed to `proxy.ts`", "`params` can still be read synchronously", "`fetch` responses are cached by default", "Node.js 20.9 or newer is required"],
      answers: [0, 1, 4],
      optionNotes: [null, null, "Synchronous access was removed in v16; `params` is a Promise.", "Automatic fetch caching was v14 behaviour; v15+ does not cache fetch by default.", null],
      explanation: "v16 made Turbopack the default, renamed Middleware to Proxy, removed synchronous request-API access and raised the minimum Node.js version to 20.9. Default fetch caching ended in v15.",
    },
    {
      id: "q-rsc-type",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the sentence: the serialized output of Server Components that the client router fetches on navigation is called the ____ payload.",
      accepted: ["RSC", "React Server Component", "React Server Components", "RSC payload"],
      explanation: "The RSC payload describes the rendered Server Component tree, props for Client Components and references to their chunks.",
    },
    {
      id: "q-dev-perf",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "A developer reports that every page takes 2 seconds in `next dev` and concludes the app is too slow for production. What is the flaw in this reasoning?",
      options: ["Nothing, dev and production behave identically", "`next dev` compiles on demand and skips production caching, so it must be measured with `next build && next start`", "They should have used webpack", "The pages need `'use client'`"],
      answer: 1,
      explanation: "The development server compiles routes lazily and renders on every request for fast feedback. Production builds prerender, minify and cache; measure there.",
    },
  ],

  recap: [
    "Next.js is a React framework: routing, server rendering, data caching, mutations, bundling and deployment conventions.",
    "The build produces a server module graph and a client module graph; `'use client'` marks where they meet.",
    "Server Components render to an RSC payload; the first load sends HTML with the payload embedded, navigations fetch only the payload.",
    "Routing order: headers → redirects → proxy → beforeFiles → filesystem → afterFiles → dynamic routes → fallback.",
    "Next.js 16: Turbopack default, `proxy.ts`, Cache Components, async-only request APIs, Node.js 20.9+.",
    "Always check which version a tutorial targets before copying its code.",
  ],

  flashcards: [
    { id: "fc-framework", kind: "definition", front: "What does Next.js add to React?", back: "File-system routing, server rendering/prerendering and streaming, data caching and revalidation, Server Actions and Route Handlers, bundling (Turbopack), asset optimisation and deployment conventions." },
    { id: "fc-rsc-payload", kind: "concept", front: "What is the RSC payload?", back: "The serialized result of rendering Server Components: element tree, Client Component props and chunk references. Embedded in HTML on first load; fetched alone on client navigation." },
    { id: "fc-order", kind: "interview", front: "Routing order in Next.js?", back: "headers → redirects → proxy → beforeFiles rewrites → filesystem → afterFiles rewrites → dynamic routes → fallback rewrites." },
    { id: "fc-v16", kind: "concept", front: "Three headline changes in Next.js 16?", back: "Turbopack by default, `middleware` renamed to `proxy`, Cache Components (`use cache`) and async-only request APIs." },
    { id: "fc-measure", kind: "mistake", front: "Why not benchmark with `next dev`?", back: "It compiles on demand and skips production caching. Use `next build && next start`." },
  ],

  references: [
    { label: "Next.js Docs: Getting Started", url: "https://nextjs.org/docs/app/getting-started" },
    { label: "Next.js Docs: Server and Client Components", url: "https://nextjs.org/docs/app/getting-started/server-and-client-components" },
    { label: "Next.js Docs: Proxy (execution order)", url: "https://nextjs.org/docs/app/api-reference/file-conventions/proxy" },
    { label: "Next.js Docs: Upgrading to version 16", url: "https://nextjs.org/docs/app/guides/upgrading/version-16" },
    { label: "React: Server Components", url: "https://react.dev/reference/rsc/server-components" },
  ],
};

export default whatIsNextjs;
