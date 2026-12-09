import type { Lesson } from "@/types/content";

const dynamicRoutes: Lesson = {
  slug: "dynamic-routes",
  title: "Dynamic Routes, Catch-all Segments and generateStaticParams",
  level: "intermediate",
  minutes: 35,
  summary: "Model URLs with dynamic, catch-all and optional catch-all segments, read params and searchParams as Promises, prerender known values with generateStaticParams, and predict which route wins when several match.",
  objectives: [
    "Create dynamic `[slug]`, catch-all `[...slug]` and optional catch-all `[[...slug]]` segments",
    "Read `params` and `searchParams` correctly in Next.js 15/16 (as Promises) with `PageProps`",
    "Prerender known param values with `generateStaticParams`, including nested dynamic segments",
    "Explain what happens for params not returned by `generateStaticParams` (with and without Cache Components)",
    "Predict route matching priority: static > dynamic > catch-all > optional catch-all",
  ],
  keyConcepts: ["Dynamic segment", "Catch-all segment", "Optional catch-all", "params Promise", "searchParams", "PageProps", "generateStaticParams", "dynamicParams", "Route priority"],

  what: `A **dynamic segment** is a folder whose name is wrapped in square brackets. It matches any value at that position in the URL and passes it to layouts, pages and Route Handlers as a **param**:

| Folder | Example URL | \`params\` |
|---|---|---|
| \`app/blog/[slug]/page.tsx\` | \`/blog/hello\` | \`{ slug: 'hello' }\` |
| \`app/shop/[...slug]/page.tsx\` | \`/shop/a/b\` | \`{ slug: ['a', 'b'] }\` |
| \`app/docs/[[...slug]]/page.tsx\` | \`/docs\` | \`{}\` (slug undefined) |
| \`app/docs/[[...slug]]/page.tsx\` | \`/docs/a/b\` | \`{ slug: ['a', 'b'] }\` |

\`generateStaticParams\` lets you tell Next.js which param values to **prerender at build time**, so popular dynamic pages are served as static HTML.`,

  why: `Real apps have unbounded sets of URLs: every product, user, article and documentation page. You cannot create a folder per item. Dynamic segments map a single component to a family of URLs, and catch-all segments handle hierarchical paths such as documentation trees or CMS-driven pages of arbitrary depth.

Getting the details right matters in production:

- **Performance:** prerendering the top products with \`generateStaticParams\` means they are served from the CDN instead of rendered per request.
- **Correctness:** knowing that a static route like \`/blog/new\` beats \`/blog/[slug]\` prevents a "new post" form being treated as a post called "new".
- **Upgrades:** \`params\` became a Promise in v15 and synchronous access was removed in v16; old code breaks if you do not await it.`,

  how: `1. **Matching.** The router compares URL segments with folder names. Static names must match exactly; \`[x]\` matches one segment; \`[...x]\` matches one or more remaining segments; \`[[...x]]\` matches zero or more.
2. **Priority.** When several routes could match, more specific ones win: a static segment beats a dynamic one, which beats a catch-all, which beats an optional catch-all.
3. **Params.** Matched values are collected into an object and passed to every layout, page, \`route.ts\`, \`default.tsx\` and metadata function in the segment and below, as a **Promise**. Values are URL-decoded strings; catch-all values are arrays.
4. **Prerendering.** At build time Next.js calls \`generateStaticParams\` and renders each returned combination. Parents' params are passed down to children's \`generateStaticParams\`, so nested dynamic segments can be generated top-down.
5. **Unknown values.** Without Cache Components, \`dynamicParams = true\` (default) renders unknown values on demand, while \`dynamicParams = false\` returns 404. With Cache Components, unknown params render at request time (an *App Shell* can be served instantly and upgraded in the background with ISR); call \`notFound()\` for invalid values.`,

  subtopics: [
    {
      title: "Reading params and searchParams (v15+ Promises)",
      body: `Since **v15**, \`params\` and \`searchParams\` are **Promises**. v15 still allowed synchronous access with a warning; **v16 removed it**. Awaiting lets Next.js know exactly where request-specific data is used, which enables prerendering everything above that point.

In Server Components, \`await\` them. In Client Components, either unwrap the Promise passed as a prop with React's \`use()\`, or read the current URL with the \`useParams()\` / \`useSearchParams()\` hooks.

The global \`PageProps<'/blog/[slug]'>\` helper types both: \`params\` as \`Promise<{ slug: string }>\` and \`searchParams\` as \`Promise<Record<string, string | string[] | undefined>>\`. Remember that query values can be arrays (\`?tag=a&tag=b\`) or missing.`,
      code: {
        language: "tsx",
        filename: "app/blog/[slug]/page.tsx",
        code: `export default async function Post({ params, searchParams }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const { lang } = await searchParams;          // string | string[] | undefined
  const language = typeof lang === "string" ? lang : "en";
  const post = await getPost(slug, language);
  return <h1>{post.title}</h1>;
}

// Legacy (v14 and earlier): synchronous access, removed in v16
// export default function Post({ params }: { params: { slug: string } }) { params.slug }`,
      },
    },
    {
      title: "Catch-all and optional catch-all segments",
      body: `- \`[...slug]\` requires **at least one** segment: \`/shop/[...slug]\` matches \`/shop/a\` and \`/shop/a/b/c\` but **not** \`/shop\`.
- \`[[...slug]]\` also matches the bare parent: \`/docs\` renders the same page with \`slug\` undefined.

A catch-all must be the **last** segment of a route. Within one folder you cannot have two dynamic siblings with different names (\`[id]\` and \`[slug]\` side by side): Next.js reports that different slug names cannot be used for the same dynamic path. You also cannot combine \`[...slug]\` and \`[[...slug]]\` at the same level, or \`[[...slug]]\` with a \`page\` in its parent, because they would match the same URL.`,
    },
    {
      title: "generateStaticParams and nested dynamic segments",
      body: `\`generateStaticParams\` runs at **build time** and returns an array of param objects. Each object must contain the params of its own segment; for catch-all segments the value is an array.

For nested segments such as \`app/products/[category]/[product]\` you can either generate **all** combinations at the leaf, or generate **top-down**: the parent returns categories, and the child's \`generateStaticParams({ params })\` is called once per category with the parent's params.

\`fetch\` calls with the same input inside \`generateStaticParams\`, layouts and pages are deduplicated during the build. Return an empty array to prerender nothing at build time and render on first request instead.

> [!NOTE]
> \`dynamicParams\` (true/false) belongs to the **previous model** without Cache Components and replaces Pages Router \`getStaticPaths\` \`fallback\`. With \`cacheComponents: true\` it is not available: unknown params render at request time, and you call \`notFound()\` for invalid ones.`,
      code: {
        language: "tsx",
        filename: "app/products/[category]/[product]/page.tsx",
        code: `// Called once per category returned by the parent segment's generateStaticParams
export async function generateStaticParams({ params }: { params: { category: string } }) {
  const products = await getProducts(params.category);
  return products.map((p) => ({ product: p.slug }));
}

export default async function ProductPage({ params }: PageProps<"/products/[category]/[product]">) {
  const { category, product } = await params;
  return <h1>{category} / {product}</h1>;
}`,
      },
    },
    {
      title: "Matching priority",
      body: `When two routes could serve a URL, the more specific one wins, segment by segment from the left:

1. Static segment (\`/blog/new\`)
2. Dynamic segment (\`/blog/[slug]\`)
3. Catch-all (\`/blog/[...slug]\`)
4. Optional catch-all (\`/blog/[[...slug]]\`)

So \`/blog/new\` renders the "new post" page, \`/blog/hello\` renders the post page, and \`/blog/2024/05/hello\` falls through to a catch-all if one exists. Because concrete filesystem routes are resolved before dynamic routes (Module 01), a static route can never be shadowed by a dynamic one.`,
    },
  ],

  syntax: {
    body: "Square brackets in folder names create params. The page receives them as a Promise.",
    code: {
      language: "text",
      filename: "folder conventions",
      code: `app/blog/[slug]/page.tsx          /blog/a          params: { slug: 'a' }
app/shop/[...slug]/page.tsx       /shop/a/b        params: { slug: ['a', 'b'] }
app/docs/[[...slug]]/page.tsx     /docs            params: {}
                                  /docs/a          params: { slug: ['a'] }
app/[team]/[project]/page.tsx     /acme/web        params: { team: 'acme', project: 'web' }`,
    },
  },

  examples: [
    {
      id: "basic-dynamic",
      title: "A blog post route with notFound for unknown slugs",
      level: "basic",
      language: "tsx",
      filename: "app/blog/[slug]/page.tsx",
      code: `import { notFound } from "next/navigation";

export async function generateStaticParams() {
  const posts = await fetch("https://cms.example.com/posts").then((r) => r.json());
  return posts.map((post: { slug: string }) => ({ slug: post.slug }));
}

export default async function Page({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) notFound();
  return (
    <article>
      <h1>{post.title}</h1>
      <div>{post.body}</div>
    </article>
  );
}`,
      explanation: "Known slugs are prerendered at build time. Any other slug is rendered on demand, and if it does not exist `notFound()` renders the nearest `not-found.tsx` with a 404 status.",
    },
    {
      id: "model-params",
      title: "Modelling how params are extracted",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function extractParams(pattern, pathname) {
  const route = pattern.split("/").filter(Boolean);
  const url = pathname.split("/").filter(Boolean).map(decodeURIComponent);
  const params = {};
  for (let i = 0; i < route.length; i++) {
    const seg = route[i];
    let m;
    if ((m = seg.match(/^\\[\\[\\.\\.\\.(.+)\\]\\]$/))) {
      if (url.length > i) params[m[1]] = url.slice(i);
      return params;
    }
    if ((m = seg.match(/^\\[\\.\\.\\.(.+)\\]$/))) {
      if (url.length <= i) return null;
      params[m[1]] = url.slice(i);
      return params;
    }
    if ((m = seg.match(/^\\[(.+)\\]$/))) {
      if (url[i] === undefined) return null;
      params[m[1]] = url[i];
    } else if (seg !== url[i]) return null;
  }
  return url.length === route.length ? params : null;
}

console.log(extractParams("/blog/[slug]", "/blog/hello%20world"));
console.log(extractParams("/shop/[...slug]", "/shop/men/shoes"));
console.log(extractParams("/shop/[...slug]", "/shop"));
console.log(extractParams("/docs/[[...slug]]", "/docs"));
console.log(extractParams("/[team]/[project]", "/acme/web"));`,
      expectedOutput: `{ slug: 'hello world' }
{ slug: [ 'men', 'shoes' ] }
null
{}
{ team: 'acme', project: 'web' }`,
      explanation: "Dynamic params are decoded strings, catch-all params are arrays, a required catch-all does not match its bare parent, and an optional catch-all matches it with no param at all. This is exactly the shape your page receives after `await params`.",
    },
    {
      id: "model-static-params",
      title: "Modelling top-down generateStaticParams",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Parent segment: app/products/[category]
async function categoryParams() {
  return [{ category: "shoes" }, { category: "hats" }];
}
// Child segment: app/products/[category]/[product] receives the parent's params
async function productParams({ params }) {
  const catalog = { shoes: ["runner", "boot"], hats: ["cap"] };
  return catalog[params.category].map((product) => ({ product }));
}

async function buildPaths() {
  const paths = [];
  for (const parent of await categoryParams()) {
    for (const child of await productParams({ params: parent })) {
      paths.push("/products/" + parent.category + "/" + child.product);
    }
  }
  return paths;
}

buildPaths().then((paths) => {
  console.log(paths.length + " pages prerendered");
  console.log(paths);
});`,
      expectedOutput: `3 pages prerendered
[ '/products/shoes/runner', '/products/shoes/boot', '/products/hats/cap' ]`,
      explanation: "Next.js calls the child's `generateStaticParams` once for each set of params produced by the parent, then renders every combination. Top-down generation keeps each function small and lets each level query only what it needs.",
    },
    {
      id: "real-world-docs",
      title: "Real-world: a CMS-driven docs site with an optional catch-all",
      level: "real-world",
      language: "tsx",
      filename: "app/docs/[[...slug]]/page.tsx",
      code: `import { notFound } from "next/navigation";
import { cacheLife, cacheTag } from "next/cache";

async function getDoc(path: string) {
  "use cache";
  cacheLife("days");
  cacheTag("docs", \`doc:\${path}\`);
  return cms.findDocByPath(path); // null when missing
}

export async function generateStaticParams() {
  const docs = await cms.listTopDocs(200);       // prerender the 200 most visited pages
  return docs.map((d) => ({ slug: d.path.split("/") })); // catch-all values are arrays
}

export default async function DocsPage({ params }: PageProps<"/docs/[[...slug]]">) {
  const { slug = [] } = await params;            // undefined for /docs
  const doc = await getDoc(slug.join("/") || "index");
  if (!doc) notFound();
  return <article dangerouslySetInnerHTML={{ __html: doc.html }} />;
}`,
      explanation: "One route serves `/docs`, `/docs/guides` and `/docs/guides/caching/advanced`. The most visited pages are prerendered; the long tail renders on first request and is cached by `use cache`, then invalidated by tag when the CMS publishes. Returning `slug` arrays from `generateStaticParams` is required for catch-all segments.",
    },
  ],

  internals: `### Route manifest and matching

At build time Next.js compiles every route into a **regular expression** with named groups and sorts the dynamic routes by specificity. Concrete routes are looked up first (they are just filesystem entries); dynamic routes are tried in sorted order. That sorting is what implements "static > dynamic > catch-all > optional catch-all".

### Why params became a Promise

With a synchronous object, the framework cannot tell *when* a component starts depending on the URL, so the whole route had to be treated as dynamic. With a Promise, the moment of \`await params\` is observable: everything rendered before it can be prerendered into the static shell (or reused across params), and only the parts that await it depend on the specific URL. This underpins Partial Prerendering and the *App Shell* used by ISR with Cache Components.

### generateStaticParams at build

During \`next build\`, Next.js evaluates \`generateStaticParams\` top-down, renders each param combination, and writes HTML plus RSC payloads to the build output. Without Cache Components, \`dynamicParams = false\` turns the generated list into an allowlist (others 404). With Cache Components, unlisted params are served the App Shell (when Partial Prefetching is enabled) and the concrete page is generated in the background and stored for the next visitor.`,

  mistakes: [
    {
      title: "Reading params synchronously",
      explanation: "In v16 `params` is always a Promise. Accessing `params.slug` returns undefined (and TypeScript reports an error).",
      wrong: { language: "tsx", filename: "app/blog/[slug]/page.tsx", code: `export default function Page({ params }: any) {
  return <h1>{params.slug}</h1>;
}` },
      right: { language: "tsx", filename: "app/blog/[slug]/page.tsx", code: `export default async function Page({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  return <h1>{slug}</h1>;
}` },
    },
    {
      title: "Returning strings for catch-all params",
      explanation: "For `[...slug]` and `[[...slug]]`, each param object from `generateStaticParams` must contain an **array** of segments, not a slash-joined string.",
      wrong: { language: "typescript", code: `return [{ slug: "guides/caching" }];` },
      right: { language: "typescript", code: `return [{ slug: ["guides", "caching"] }];` },
    },
    {
      title: "Treating searchParams values as plain strings",
      explanation: "A query key can appear multiple times (`?tag=a&tag=b`) or not at all, so values are `string | string[] | undefined`. Normalise them before use, and validate them like any other user input.",
      wrong: { language: "typescript", code: `const { page } = await searchParams;
const n = Number(page.trim()); // crashes when page is undefined or an array` },
      right: { language: "typescript", code: `const { page } = await searchParams;
const n = typeof page === "string" ? Number.parseInt(page, 10) || 1 : 1;` },
    },
    {
      title: "Sibling dynamic folders with different names",
      explanation: "`app/users/[id]` and `app/users/[username]` at the same level would match the same URLs, so Next.js refuses to build. Use one param name and decide inside the page, or give them different static prefixes.",
    },
  ],

  bestPractices: [
    "Always `await params`/`searchParams`, and type them with `PageProps`, `LayoutProps` and `RouteContext`.",
    "Prerender the high-traffic subset with `generateStaticParams` and let the long tail render on demand.",
    "Call `notFound()` for unknown or invalid params instead of rendering an empty page.",
    "Validate and normalise params and searchParams: they are untrusted user input.",
    "Prefer `[[...slug]]` when the bare parent URL should render the same page; otherwise use `[...slug]` plus a separate `page.tsx`.",
  ],

  interview: [
    {
      question: "What is the difference between [...slug] and [[...slug]]?",
      answer: "`[...slug]` is a required catch-all: it matches one or more segments and does not match the parent path. `[[...slug]]` is optional: it also matches the parent path, in which case `slug` is undefined. Both produce arrays of segments.",
      level: "beginner",
    },
    {
      question: "Why are params and searchParams Promises in Next.js 15/16?",
      answer: "So the framework can observe where request-specific data is accessed. Everything rendered before the `await` can be prerendered and shared, and only the subtree that awaits the value depends on the URL. This enables Partial Prerendering, App Shells and better caching. v15 introduced the change with temporary sync compatibility; v16 removed sync access.",
      level: "intermediate",
    },
    {
      question: "How does generateStaticParams work for nested dynamic segments?",
      answer: "Either the leaf returns every combination of all params, or each level returns its own: the parent's results are passed as `params` to the child's `generateStaticParams`, which is called once per parent value. Next.js then prerenders every resulting combination at build time.",
      level: "intermediate",
    },
    {
      question: "What happens to a URL whose param was not returned by generateStaticParams?",
      answer: "Without Cache Components it is rendered on demand when `dynamicParams` is true (the default) and cached according to the route's caching, or it returns 404 when `dynamicParams = false`. With Cache Components, `dynamicParams` is unavailable; the request is rendered at request time (with Partial Prefetching an App Shell is served immediately and upgraded in the background), and invalid values should call `notFound()`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "match-route-priority",
      title: "Implement route matching with priority",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`matchRoute(pathname, routes)\` where \`routes\` is an array of patterns like \`"/blog/[slug]"\`, \`"/docs/[...slug]"\`, \`"/shop/[[...slug]]"\`, \`"/blog/new"\` or \`"/"\`.

Return \`{ route, params }\` for the best match, or \`null\` if nothing matches.

- \`[name]\` matches exactly one segment → \`params.name\` is a string.
- \`[...name]\` matches one or more remaining segments → array.
- \`[[...name]]\` matches zero or more remaining segments → array when at least one segment is present; **omit the key** when none (params \`{}\`).
- Priority: compare candidates segment by segment from the left; static (best) > dynamic > catch-all > optional catch-all. If all compared segments tie, prefer the route with more segments.
- Do not decode values.`,
      requirements: ["Match all four segment types", "Produce params with the correct shapes", "Pick the most specific route", "Return null when nothing matches"],
      input: `matchRoute("/blog/new", ["/blog/[slug]", "/blog/new"])`,
      expectedOutput: `{ route: "/blog/new", params: {} }`,
      starter: `function matchRoute(pathname, routes) {
  for (const route of routes) {
    if (route === pathname) return { route, params: {} };
  }
  return null;
}
`,
      hints: [
        "Write `match(route, pathname)` returning params or null, and `scores(route)` returning a number per segment (3 static, 2 dynamic, 1 catch-all, 0 optional).",
        "Check `[[...x]]` before `[...x]` before `[x]` when classifying a segment, since the patterns overlap.",
        "Sort matching candidates with a comparator that walks both score arrays and returns the first difference; fall back to comparing lengths.",
      ],
      tests: [
        { description: "static beats dynamic", call: `matchRoute("/blog/new", ["/blog/[slug]", "/blog/new"])`, expected: { route: "/blog/new", params: {} } },
        { description: "dynamic param", call: `matchRoute("/blog/hello", ["/blog/[slug]", "/blog/new"])`, expected: { route: "/blog/[slug]", params: { slug: "hello" } } },
        { description: "catch-all collects an array", call: `matchRoute("/docs/a/b", ["/docs/[...slug]"])`, expected: { route: "/docs/[...slug]", params: { slug: ["a", "b"] } } },
        { description: "required catch-all does not match its parent", call: `matchRoute("/docs", ["/docs/[...slug]"])`, expected: null },
        { description: "optional catch-all matches its parent with no param", call: `matchRoute("/shop", ["/shop/[[...slug]]"])`, expected: { route: "/shop/[[...slug]]", params: {} } },
        { description: "dynamic beats optional catch-all", call: `matchRoute("/shop/a/b", ["/shop/[[...slug]]", "/shop/[category]/[item]"])`, expected: { route: "/shop/[category]/[item]", params: { category: "a", item: "b" } } },
        { description: "root route", call: `matchRoute("/", ["/[slug]", "/"])`, expected: { route: "/", params: {} }, hidden: true },
        { description: "more specific prefix wins among catch-alls", call: `matchRoute("/a/b/c", ["/[...all]", "/a/[...rest]"])`, expected: { route: "/a/[...rest]", params: { rest: ["b", "c"] } }, hidden: true },
        { description: "catch-all beats optional catch-all", call: `matchRoute("/x/y", ["/x/[[...o]]", "/x/[...r]"])`, expected: { route: "/x/[...r]", params: { r: ["y"] } }, hidden: true },
        { description: "no match", call: `matchRoute("/a/b", ["/a", "/c/[id]"])`, expected: null, hidden: true },
      ],
      solution: `function matchRoute(pathname, routes) {
  const split = (p) => p.split("/").filter(Boolean);

  function kind(seg) {
    if (/^\\[\\[\\.\\.\\..+\\]\\]$/.test(seg)) return "optional";
    if (/^\\[\\.\\.\\..+\\]$/.test(seg)) return "catchall";
    if (/^\\[.+\\]$/.test(seg)) return "dynamic";
    return "static";
  }
  const SCORE = { static: 3, dynamic: 2, catchall: 1, optional: 0 };

  function match(route, url) {
    const segs = split(route);
    const params = {};
    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i];
      const k = kind(seg);
      if (k === "optional") {
        const name = seg.slice(5, -2);
        if (url.length > i) params[name] = url.slice(i);
        return params;
      }
      if (k === "catchall") {
        if (url.length <= i) return null;
        params[seg.slice(4, -1)] = url.slice(i);
        return params;
      }
      if (url[i] === undefined) return null;
      if (k === "dynamic") params[seg.slice(1, -1)] = url[i];
      else if (seg !== url[i]) return null;
    }
    return url.length === segs.length ? params : null;
  }

  const url = split(pathname);
  const candidates = [];
  for (const route of routes) {
    const params = match(route, url);
    if (params) candidates.push({ route, params, scores: split(route).map((s) => SCORE[kind(s)]) });
  }
  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    const n = Math.min(a.scores.length, b.scores.length);
    for (let i = 0; i < n; i++) {
      if (a.scores[i] !== b.scores[i]) return b.scores[i] - a.scores[i];
    }
    return b.scores.length - a.scores.length;
  });
  const best = candidates[0];
  return { route: best.route, params: best.params };
}`,
      explanation: "Matching and ranking are separate concerns. `match` walks the pattern and either fails or builds params with the right shapes (string, array, or omitted for an empty optional catch-all). Ranking compares specificity left to right, which reproduces Next.js priority: `/blog/new` beats `/blog/[slug]`, and `/shop/[category]/[item]` beats `/shop/[[...slug]]`. The real router precompiles these rules into sorted regular expressions at build time.",
    },
    {
      kind: "self-check",
      id: "product-catalog-routes",
      title: "Design the routes for a product catalogue",
      difficulty: "medium",
      language: "tsx",
      prompt: "Design the `app/` routes for a shop with: category pages (`/c/shoes`), product pages (`/c/shoes/runner-2`), a search page (`/search?q=...&page=2`) and a help centre with arbitrary nesting (`/help`, `/help/orders/returns`). Prerender all categories and the top 100 products. Write the folder tree and the product page with `generateStaticParams`.",
      requirements: ["Use appropriate dynamic and catch-all segments", "Prerender categories and top products top-down", "Handle unknown products with notFound()", "Read and normalise searchParams on the search page"],
      hints: ["The help centre needs to render at `/help` too: which catch-all variant allows that?", "Let the `[category]` segment generate categories and the `[product]` segment receive `params.category`."],
      checklist: [
        "Folders: `app/c/[category]/page.tsx`, `app/c/[category]/[product]/page.tsx`, `app/search/page.tsx`, `app/help/[[...slug]]/page.tsx`",
        "Category `generateStaticParams` returns all categories; product `generateStaticParams({ params })` returns the top products for `params.category`",
        "Product page awaits `params` and calls `notFound()` when the product does not exist",
        "Search page awaits `searchParams` and handles `q`/`page` being `undefined` or arrays",
        "Help page handles `slug` being undefined for `/help`",
      ],
      solution: `app/
├─ c/[category]/page.tsx
├─ c/[category]/[product]/page.tsx
├─ search/page.tsx
└─ help/[[...slug]]/page.tsx

// app/c/[category]/page.tsx
export async function generateStaticParams() {
  return (await getCategories()).map((c) => ({ category: c.slug }));
}

// app/c/[category]/[product]/page.tsx
import { notFound } from "next/navigation";

export async function generateStaticParams({ params }: { params: { category: string } }) {
  const top = await getTopProducts(params.category, 100);
  return top.map((p) => ({ product: p.slug }));
}

export default async function Product({ params }: PageProps<"/c/[category]/[product]">) {
  const { category, product } = await params;
  const item = await getProduct(category, product);
  if (!item) notFound();
  return <h1>{item.name}</h1>;
}

// app/search/page.tsx
export default async function Search({ searchParams }: PageProps<"/search">) {
  const { q, page } = await searchParams;
  const query = typeof q === "string" ? q : "";
  const pageNo = typeof page === "string" ? Math.max(1, Number.parseInt(page, 10) || 1) : 1;
  const results = await search(query, pageNo);
  return <Results items={results} />;
}`,
      explanation: "Each URL family maps to the narrowest segment type that fits: single dynamic segments for category/product, an optional catch-all for the help centre so `/help` itself works. Top-down `generateStaticParams` keeps generation queries scoped. Query values are normalised because they can be missing or repeated.",
    },
  ],

  quiz: [
    {
      id: "q-shape",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "For `app/shop/[...slug]/page.tsx`, what is `(await params).slug` for the URL `/shop/men/shoes`?",
      options: ["'men/shoes'", "['men', 'shoes']", "'shoes'", "{ men: 'shoes' }"],
      answer: 1,
      explanation: "Catch-all params are arrays of the matched segments.",
    },
    {
      id: "q-optional",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`app/docs/[...slug]/page.tsx` renders for the URL `/docs`.",
      answer: false,
      explanation: "A required catch-all needs at least one segment. Use `[[...slug]]` (optional catch-all) to also match `/docs`.",
    },
    {
      id: "q-priority",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An app has `app/blog/[slug]/page.tsx`, `app/blog/new/page.tsx` and `app/blog/[...rest]/page.tsx`. Which file renders `/blog/new`?",
      options: ["blog/[slug]/page.tsx", "blog/new/page.tsx", "blog/[...rest]/page.tsx", "A build error: ambiguous routes"],
      answer: 1,
      optionNotes: ["Static segments take priority over dynamic ones.", null, "Catch-all has the lowest priority among these.", "These routes are allowed to coexist; priority resolves them."],
      explanation: "Priority is static > dynamic > catch-all > optional catch-all.",
    },
    {
      id: "q-await",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After upgrading to v16 this page always renders 'Post: undefined'. Why?",
      code: { language: "tsx", code: `export default function Page({ params }: any) {
  return <h1>Post: {params.slug}</h1>;
}` },
      options: ["slug must be read from searchParams", "params is a Promise and must be awaited", "The folder must be named [[slug]]", "Pages cannot read params, only layouts"],
      answer: 1,
      explanation: "Since v15 `params` is a Promise; v16 removed synchronous compatibility. Make the component async and `await params`.",
    },
    {
      id: "q-gsp-catchall",
      format: "single",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete `generateStaticParams` for `app/docs/[...slug]` so that `/docs/guides/caching` is prerendered: `return [{ slug: ____ }]`",
      options: ["'guides/caching'", "['guides', 'caching']", "'/docs/guides/caching'", "{ guides: 'caching' }"],
      answer: 1,
      explanation: "Catch-all params are arrays of segments, both when received and when returned from `generateStaticParams`.",
    },
    {
      id: "q-dynamicparams",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements about `export const dynamicParams = false` are true? (Select all that apply)",
      options: ["It makes params not returned by generateStaticParams return 404", "It is part of the previous caching model and unavailable with Cache Components", "It replaces getStaticPaths fallback from the Pages Router", "It disables generateStaticParams"],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "It works together with generateStaticParams; the generated list becomes an allowlist."],
      explanation: "`dynamicParams = false` turns the generated list into an allowlist. It replaces `fallback` and is not available when `cacheComponents` is enabled.",
    },
  ],

  recap: [
    "`[x]` matches one segment, `[...x]` one or more, `[[...x]]` zero or more; catch-all values are arrays.",
    "`params` and `searchParams` are Promises (v15); synchronous access was removed in v16.",
    "Type routes with the global `PageProps`, `LayoutProps` and `RouteContext` helpers.",
    "`generateStaticParams` prerenders known values at build time and can be nested top-down.",
    "Priority: static > dynamic > catch-all > optional catch-all.",
    "Unknown params render on demand; call `notFound()` for invalid values (`dynamicParams` is previous-model only).",
  ],

  flashcards: [
    { id: "fc-catchall", kind: "syntax", front: "Folder for a route matching `/docs` and `/docs/a/b`?", back: "`app/docs/[[...slug]]` (optional catch-all)." },
    { id: "fc-promise", kind: "concept", front: "How do you read params in v16?", back: "`const { slug } = await params` (they are Promises; use `use()` in Client Components)." },
    { id: "fc-priority", kind: "concept", front: "Route priority order?", back: "Static > dynamic > catch-all > optional catch-all." },
    { id: "fc-gsp", kind: "definition", front: "generateStaticParams", back: "Build-time function returning param objects to prerender for a dynamic segment; replaces `getStaticPaths`." },
    { id: "fc-search", kind: "mistake", front: "Type of a searchParams value?", back: "`string | string[] | undefined`: normalise before use." },
  ],

  references: [
    { label: "Next.js Docs: Dynamic Route Segments", url: "https://nextjs.org/docs/app/api-reference/file-conventions/dynamic-routes" },
    { label: "Next.js Docs: generateStaticParams", url: "https://nextjs.org/docs/app/api-reference/functions/generate-static-params" },
    { label: "Next.js Docs: page.js (params and searchParams)", url: "https://nextjs.org/docs/app/api-reference/file-conventions/page" },
    { label: "Next.js Docs: dynamicParams", url: "https://nextjs.org/docs/app/api-reference/file-conventions/route-segment-config/dynamicParams" },
    { label: "React: use", url: "https://react.dev/reference/react/use" },
  ],
};

export default dynamicRoutes;
