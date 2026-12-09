import type { Lesson } from "@/types/content";

const serverComponents: Lesson = {
  slug: "server-components",
  title: "React Server Components in Next.js",
  level: "intermediate",
  minutes: 40,
  summary: "Understand the default component type in the App Router: what runs on the server, what the RSC payload contains, how first loads differ from navigations, and how to keep server-only code out of the browser.",
  objectives: [
    "Explain why every component in the App Router is a Server Component by default",
    "Fetch data directly inside async Server Components",
    "Describe the contents of the RSC payload and how the client uses it",
    "Compare first-load rendering with subsequent client-side navigations",
    "Protect server-only modules with the `server-only` package",
    "Contrast server rendering with client rendering",
  ],
  keyConcepts: ["React Server Components", "Async components", "RSC payload", "Client references", "Hydration", "Zero-bundle components", "server-only", "Environment poisoning"],

  what: `**React Server Components (RSC)** are React components that run **only on the server**, either at build time (prerendering) or per request. Their code is **never sent to the browser**; only their rendered output is.

In the App Router, **every component is a Server Component unless its module graph is marked with \`'use client'\`**. Layouts, pages and the components they import can be \`async\` functions that \`await\` a database query, read a file, or call an internal API, and then return JSX.

The output of rendering Server Components is a compact serialized format called the **RSC payload**. Next.js uses it, together with Client Components, to produce HTML for the first page load, and sends the payload alone on later client-side navigations.`,

  why: `Traditional single-page apps ship every component and every library to the browser, then fetch data from the client. That causes:

- **Large bundles:** a Markdown parser, a date library or a syntax highlighter used only to render static content still costs download, parse and execution time on every device.
- **Request waterfalls:** the browser downloads JS, renders, *then* starts fetching data, often in several round trips.
- **Secret handling problems:** anything the browser runs is public, so data access needs an extra API layer with its own auth.

Server Components solve these by running close to the data: they can query the database directly with secrets that never leave the server, render heavy libraries without shipping them, and send ready-made UI. The browser only downloads JavaScript for the interactive parts (Client Components).`,

  how: `Rendering is split by **route segment** (layouts and pages, including parallel route slots):

1. **On the server**, React renders Server Components into the **RSC payload**. It contains:
   - the rendered result of Server Components (elements, text),
   - **placeholders** where Client Components go, with **references to their JavaScript chunks**,
   - the **props** passed from Server Components to Client Components (which therefore must be serializable).
2. Next.js uses the RSC payload plus the Client Components to **prerender HTML** (at build time or per request).
3. **First load in the browser:** the HTML shows a fast, non-interactive preview; the RSC payload (embedded in the HTML stream) reconciles the Client and Server Component trees; the JavaScript chunks **hydrate** Client Components, attaching event handlers.
4. **Subsequent navigations:** the router fetches (or reuses a prefetched) RSC payload for the new route segments only; **no HTML** is transferred and Client Components render entirely in the browser.

Because Server Component code is never in the client bundle, it can use server-only resources, but it can also never use browser-only features like state, effects or event handlers.`,

  subtopics: [
    {
      title: "Server by default and async components",
      body: `A file in \`app/\` without \`'use client'\` (and not imported from a client module) is a Server Component. It can be an \`async\` function, which is impossible for Client Components:

- \`await\` an ORM query, a \`fetch\`, \`fs.readFile\` or any server SDK directly in the component.
- Use secrets from \`process.env\` safely: the code never reaches the browser.
- Import heavy libraries for rendering (Markdown, syntax highlighting, date formatting): they add **zero** client JavaScript.

Data fetching patterns (parallel fetching, \`React.cache\`, caching with \`use cache\`) are covered in the Data Fetching and Caching module.`,
      code: {
        language: "tsx",
        filename: "app/products/page.tsx",
        code: `import { db } from '@/lib/db'

export default async function ProductsPage() {
  // Runs on the server only: the DB client and its credentials never ship
  const products = await db.product.findMany({ orderBy: { name: 'asc' } })

  return (
    <ul>
      {products.map((p) => (
        <li key={p.id}>{p.name}: {p.price}</li>
      ))}
    </ul>
  )
}`,
      },
    },
    {
      title: "What Server Components cannot do",
      body: `Server Components render once per request (or once at build time) and are never re-rendered in the browser, so anything that depends on the client lifecycle is unavailable:

- **State and lifecycle hooks:** \`useState\`, \`useReducer\`, \`useEffect\`, \`useLayoutEffect\`.
- **Context consumption:** \`useContext\` (React context is a client concept; providers must be Client Components).
- **Event handlers:** \`onClick\`, \`onChange\` and friends.
- **Browser APIs:** \`window\`, \`document\`, \`localStorage\`, geolocation.
- **Class components** (they are client-only).

Using a client hook in a Server Component fails at build time with a message telling you to add \`'use client'\` to the module. The fix is usually not to convert the whole page, but to extract the interactive part into a small Client Component (next lesson).`,
    },
    {
      title: "server-only and environment poisoning",
      body: `Modules can be imported from both environments. A helper that reads \`process.env.API_KEY\` works on the server, but if a Client Component imports it, the code is bundled for the browser. Non-\`NEXT_PUBLIC_\` variables are replaced with empty strings there, so the call silently breaks, and any hard-coded secret or internal logic leaks. This is called **environment poisoning**.

Add \`import 'server-only'\` at the top of modules that must never reach the client. If one is pulled into a client bundle, the **build fails** with a clear error. The mirror package \`client-only\` marks modules that touch \`window\`. In Next.js installing these packages is optional (the framework recognises the imports), but you may install them to satisfy lint rules.`,
      code: {
        language: "typescript",
        filename: "lib/data.ts",
        code: `import 'server-only' // build error if imported into the client graph

export async function getInvoices() {
  const res = await fetch('https://billing.internal/invoices', {
    headers: { authorization: process.env.BILLING_API_KEY! },
  })
  return res.json()
}`,
      },
    },
    {
      title: "Server rendering vs client rendering",
      body: `Two different ideas often get conflated:

| | Server rendering (Server Components + SSR) | Client rendering (CSR) |
|---|---|---|
| Where UI is computed | On the server, sent as HTML + RSC payload | In the browser from JavaScript |
| First paint | Immediate meaningful HTML | Blank or skeleton until JS runs and data loads |
| Data access | Direct (DB, secrets) | Through a public API |
| JS shipped | Only Client Components | Everything |
| Interactivity | After hydration of Client Components | After JS loads |

Note that **Client Components are also server-rendered to HTML** on the first load; "client" describes where they *can* run and re-render, not that they skip the server. Pure client rendering in Next.js happens when you fetch data in the browser (for example with SWR in a Client Component), which is covered under rendering strategies.`,
    },
  ],

  syntax: {
    body: "A Server Component is just a (possibly async) function in a module without `'use client'`. It can render Client Components and pass them serializable props.",
    code: {
      language: "tsx",
      filename: "app/posts/[id]/page.tsx",
      code: `import { getPost } from '@/lib/posts'        // server-only data access
import { LikeButton } from './like-button'    // a 'use client' module

export default async function PostPage({ params }: PageProps<'/posts/[id]'>) {
  const { id } = await params                 // params is a Promise since v15
  const post = await getPost(id)

  return (
    <article>
      <h1>{post.title}</h1>
      <div dangerouslySetInnerHTML={{ __html: post.html }} />
      <LikeButton postId={post.id} initialLikes={post.likes} />
    </article>
  )
}`,
    },
  },

  examples: [
    {
      id: "basic-async-server-component",
      title: "A server component reading a file at build time",
      level: "basic",
      language: "tsx",
      filename: "app/changelog/page.tsx",
      code: `import { readFile } from 'node:fs/promises'
import { marked } from 'marked' // ~40 kB library that never reaches the browser

const markdown = await readFile('./CHANGELOG.md', 'utf-8') // read once at module scope

export default function ChangelogPage() {
  return <div dangerouslySetInnerHTML={{ __html: marked.parse(markdown) as string }} />
}`,
      explanation: "The Markdown file and the `marked` library are used only on the server. Because the content does not depend on the request, it is prerendered and becomes part of the static output. The browser receives HTML and an RSC payload, but no Markdown parser.",
    },
    {
      id: "payload-model",
      title: "Modelling the RSC payload",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A tiny model: server nodes are rendered away, client nodes become references.
function toPayload(node) {
  if (typeof node === "string") return node;
  if (node.kind === "client") {
    return "@client(" + node.name + ".js)" + JSON.stringify(node.props);
  }
  if (node.kind === "server") return toPayload(node.render());
  return "<" + node.tag + ">" + node.children.map(toPayload).join("") + "</" + node.tag + ">";
}

const LikeButton = (props) => ({ kind: "client", name: "LikeButton", props });

const ProductPage = {
  kind: "server",
  render: () => ({
    tag: "article",
    children: [
      { tag: "h1", children: ["Desk lamp"] },
      { tag: "p", children: ["Rendered with data from the database"] },
      LikeButton({ productId: 7, initialLikes: 3 }),
    ],
  }),
};

console.log(toPayload(ProductPage));`,
      expectedOutput: `<article><h1>Desk lamp</h1><p>Rendered with data from the database</p>@client(LikeButton.js){"productId":7,"initialLikes":3}</article>`,
      explanation: "The server component's code disappears: only its rendered output remains. The client component becomes a reference to its JavaScript chunk plus its props, which is why those props must be serializable. The real format is a streamed, line-based protocol, but the idea is the same.",
    },
    {
      id: "bundle-impact",
      title: "What ends up in the client bundle",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const components = [
  { name: "ProductPage", client: false, kb: 6 },
  { name: "MarkdownRenderer", client: false, kb: 85 },
  { name: "DateFormatter", client: false, kb: 20 },
  { name: "AddToCartButton", client: true, kb: 3 },
  { name: "ImageGallery", client: true, kb: 12 },
];

const shipped = components.filter((c) => c.client);
const total = shipped.reduce((sum, c) => sum + c.kb, 0);

console.log("client JS:", total + " kB");
console.log("server only:", components.filter((c) => !c.client).map((c) => c.name));`,
      expectedOutput: `client JS: 15 kB
server only: [ 'ProductPage', 'MarkdownRenderer', 'DateFormatter' ]`,
      explanation: "In a client-rendered app all 126 kB would ship. With Server Components only the interactive leaves are bundled; the heavy rendering libraries stay on the server. This is the main lever Next.js gives you for smaller bundles and faster hydration.",
    },
    {
      id: "advanced-server-only",
      title: "Guarding a data module with server-only",
      level: "advanced",
      language: "tsx",
      filename: "app/dashboard/page.tsx",
      code: `// lib/billing.ts
// import 'server-only'
// export async function getRevenue(orgId: string) { /* uses BILLING_API_KEY */ }

import { getRevenue } from '@/lib/billing'
import { RevenueChart } from './revenue-chart' // 'use client' (uses a chart library)

export default async function DashboardPage() {
  const revenue = await getRevenue('org_123')
  // Pass plain data to the client chart, not the function
  return <RevenueChart points={revenue.points} currency={revenue.currency} />
}

// If revenue-chart.tsx did: import { getRevenue } from '@/lib/billing'
// the build fails: "You're importing a component that needs 'server-only'..."`,
      explanation: "The data module is marked `server-only`, so it can only be imported from the server graph. The page (server) fetches and passes serializable data to the chart (client). If someone later imports the billing module into the chart, the build fails instead of leaking the API call to the browser.",
    },
    {
      id: "real-world-product-page",
      title: "Real world: a product page split by responsibility",
      level: "real-world",
      language: "tsx",
      filename: "app/products/[slug]/page.tsx",
      code: `import { notFound } from 'next/navigation'
import { getProduct, getReviews } from '@/lib/catalog'   // server-only
import { renderMarkdown } from '@/lib/markdown'           // heavy, server-only
import { AddToCart } from './add-to-cart'                  // 'use client'
import { Gallery } from './gallery'                        // 'use client'

export default async function ProductPage({ params }: PageProps<'/products/[slug]'>) {
  const { slug } = await params
  const [product, reviews] = await Promise.all([getProduct(slug), getReviews(slug)])
  if (!product) notFound()

  return (
    <main>
      <Gallery images={product.images} />
      <h1>{product.name}</h1>
      <div dangerouslySetInnerHTML={{ __html: renderMarkdown(product.description) }} />
      <AddToCart productId={product.id} price={product.price} inStock={product.stock > 0} />
      <section>
        <h2>Reviews ({reviews.length})</h2>
        {reviews.map((r) => <p key={r.id}>{r.body}</p>)}
      </section>
    </main>
  )
}`,
      explanation: "Data access, Markdown rendering and the review list are server work: no JavaScript ships for them. Only the gallery and the add-to-cart button are Client Components, receiving plain serializable props. This shape (server page, small client leaves) is the default architecture of a well-built App Router page.",
    },
  ],

  visualization: {
    id: "next-server-client",
    caption: "Follow a request through the server and the browser. Watch which components execute on the server, which become client references in the RSC payload, and which JavaScript chunks the browser downloads to hydrate. Compare the first load (HTML + payload + JS) with a client-side navigation (payload only).",
  },

  internals: `### The RSC payload on the wire

The payload is a streamed, line-oriented format (often called the *Flight* format). Each line defines a chunk by ID: rendered element trees, module references (\`I\` rows pointing to client chunk files and export names), serialized props, and references to later chunks for content that is still suspended. Because it streams, React can render the parts that are ready while the server is still awaiting slower data.

### Two bundler graphs

At build time, Next.js (Turbopack by default since v16) builds **separate module graphs** for the server and the client. Starting from layouts and pages, every module is in the server graph. When the bundler hits a module with \`'use client'\`, it records a **client reference** in the server graph and starts a client-graph entry at that module, pulling in everything it imports. Server Component code is never added to the client graph, which is why it costs zero client JavaScript.

### First load vs navigation

- **First load:** HTML (for a fast, non-interactive preview) + the RSC payload inlined as \`<script>\` chunks in the same stream + client JS chunks. React reconciles the payload with the DOM and hydrates Client Components.
- **Navigation:** the router requests the payload for the changed segments (the request carries an \`rsc: 1\` header). Shared layouts are not re-rendered on the server. Prefetched payloads can be shown instantly.

### Request-time vs build-time

A Server Component executes during \`next build\` if its output can be prerendered, otherwise per request. With Cache Components (the default in new 16.x apps), Next.js prerenders as much as it can into a static shell and streams request-time parts; this is covered in the Rendering Strategies module.`,

  mistakes: [
    {
      title: "Using hooks or event handlers in a Server Component",
      explanation: "State, effects, context and event handlers need the client. Extract the interactive bit into a Client Component instead of marking the whole page `'use client'`.",
      wrong: { language: "tsx", filename: "app/page.tsx", code: `import { useState } from 'react'\n\nexport default async function Page() {\n  const [open, setOpen] = useState(false) // error: client hook in a Server Component\n  const posts = await getPosts()\n  return <button onClick={() => setOpen(!open)}>{posts.length}</button>\n}` },
      right: { language: "tsx", filename: "app/page.tsx", code: `import { Toggle } from './toggle' // 'use client'\n\nexport default async function Page() {\n  const posts = await getPosts()\n  return <Toggle label={String(posts.length)} />\n}` },
    },
    {
      title: "Fetching your own Route Handler from a Server Component",
      explanation: "Calling `fetch('/api/products')` from a Server Component adds an HTTP hop to the same server (and fails during build, when no server is running). Call the data function directly.",
      wrong: { language: "tsx", code: `const res = await fetch('http://localhost:3000/api/products')\nconst products = await res.json()` },
      right: { language: "tsx", code: `import { getProducts } from '@/lib/products'\nconst products = await getProducts()` },
    },
    {
      title: "Letting server code drift into the client bundle",
      explanation: "A shared helper reading secrets can be imported by a Client Component. Mark such modules with `import 'server-only'` so the mistake becomes a build error.",
      wrong: { language: "typescript", filename: "lib/api.ts", code: `export async function getData() {\n  return fetch(URL, { headers: { authorization: process.env.API_KEY! } })\n}` },
      right: { language: "typescript", filename: "lib/api.ts", code: `import 'server-only'\n\nexport async function getData() {\n  return fetch(URL, { headers: { authorization: process.env.API_KEY! } })\n}` },
    },
    {
      title: "Assuming Client Components are not server-rendered",
      explanation: "Client Components are prerendered to HTML on the first load too. Code that touches `window` at render time crashes on the server; guard it in `useEffect` or a browser-only check after mount.",
    },
  ],

  bestPractices: [
    "Keep pages and layouts as Server Components; push interactivity to small Client Component leaves.",
    "Fetch data where it is used, directly in Server Components, instead of through internal API routes.",
    "Mark data-access and secret-handling modules with `import 'server-only'`.",
    "Pass the minimum serializable data to Client Components, never whole database rows with sensitive fields.",
    "Do heavy formatting and parsing (Markdown, syntax highlighting, dates) on the server to keep bundles small.",
    "Remember that `params` and `searchParams` are Promises since v15 and must be awaited (synchronous access was removed in v16).",
  ],

  interview: [
    {
      question: "What is the RSC payload and what does it contain?",
      answer: "A compact, streamed serialization of the rendered Server Component tree. It contains the rendered output of Server Components, placeholders for Client Components with references to their JS chunks, and the props passed from Server to Client Components. On first load it is embedded in the HTML stream to reconcile and hydrate; on navigations it is fetched on its own (no HTML).",
      level: "intermediate",
    },
    {
      question: "Are Server Components the same as server-side rendering (SSR)?",
      answer: "No. SSR renders a component tree to HTML on the server, but all components still ship to and hydrate in the browser. Server Components run only on the server and never ship their code; their output is the RSC payload. In Next.js both are combined: Server Components produce the payload, and that payload plus Client Components are rendered to HTML for the first load.",
      level: "intermediate",
    },
    {
      question: "How do you prevent a database module from being imported into client code?",
      answer: "Add `import 'server-only'` at the top of the module. If any module in the client graph imports it, the build fails. Also keep secrets in non-`NEXT_PUBLIC_` env vars, which are not inlined into client bundles.",
      level: "beginner",
    },
    {
      question: "What happens on a client-side navigation between two App Router pages that share a layout?",
      answer: "The router requests (or reuses a prefetched) RSC payload for the segments that changed. The shared layout is not re-rendered and keeps its client state. No HTML is transferred; React applies the payload to the existing tree and loads any new client chunks.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "boundary-violations",
      title: "Detect server/client boundary violations",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`findBoundaryViolations(modules, entry)\`. \`modules\` maps a file name to \`{ useClient, imports, uses }\`. Starting at \`entry\` (always a server module), walk the import graph:

- A module runs on the **client** if it has \`useClient: true\` **or** is imported from a client module; otherwise it runs on the server. A module can be reached in both environments.
- In the **server** environment, using any of \`useState\`, \`useEffect\`, \`useReducer\`, \`useContext\`, \`onClick\`, \`window\`, \`localStorage\` is a violation: \`"<file>: uses <api> in a Server Component"\`.
- In the **client** environment, a module whose \`imports\` include \`"server-only"\` is a violation: \`"<file>: server-only module in client graph"\`.
- Imports not present in \`modules\` (npm packages) are not visited. Handle cycles.

Return the unique violations sorted alphabetically.`,
      requirements: ["Propagate client-ness through imports", "Visit each (module, environment) pair once", "Return sorted, unique strings"],
      input: `findBoundaryViolations({ "app/page.tsx": { useClient: false, imports: [], uses: ["useState"] } }, "app/page.tsx")`,
      expectedOutput: `["app/page.tsx: uses useState in a Server Component"]`,
      starter: `function findBoundaryViolations(modules, entry) {
  const violations = [];
  // Walk the graph from entry, tracking the environment of each module.
  return violations;
}
`,
      hints: [
        "Write `visit(name, parentEnv)`: the module's env is `\"client\"` if `useClient` or `parentEnv === \"client\"`.",
        "Keep a `Set` of `name + \"|\" + env` keys to stop cycles and repeated work.",
        "Collect violations in a `Set`, then return `[...set].sort()`.",
      ],
      tests: [
        { description: "valid graph", call: `findBoundaryViolations({ "app/page.tsx": { useClient: false, imports: ["ui/counter.tsx"], uses: [] }, "ui/counter.tsx": { useClient: true, imports: [], uses: ["useState", "onClick"] } }, "app/page.tsx")`, expected: [] },
        { description: "hook in a server page", call: `findBoundaryViolations({ "app/page.tsx": { useClient: false, imports: [], uses: ["useState"] } }, "app/page.tsx")`, expected: ["app/page.tsx: uses useState in a Server Component"] },
        { description: "server-only pulled into the client graph", call: `findBoundaryViolations({ "app/page.tsx": { useClient: false, imports: ["ui/chart.tsx"], uses: [] }, "ui/chart.tsx": { useClient: true, imports: ["lib/db.ts"], uses: [] }, "lib/db.ts": { useClient: false, imports: ["server-only"], uses: [] } }, "app/page.tsx")`, expected: ["lib/db.ts: server-only module in client graph"] },
        { description: "helper imported by a client module is client", call: `findBoundaryViolations({ "app/page.tsx": { useClient: false, imports: ["ui/menu.tsx"], uses: [] }, "ui/menu.tsx": { useClient: true, imports: ["ui/use-toggle.ts"], uses: [] }, "ui/use-toggle.ts": { useClient: false, imports: ["react"], uses: ["useState"] } }, "app/page.tsx")`, expected: [] },
        { description: "same helper also imported by the server", call: `findBoundaryViolations({ "app/page.tsx": { useClient: false, imports: ["ui/menu.tsx", "ui/use-toggle.ts"], uses: [] }, "ui/menu.tsx": { useClient: true, imports: ["ui/use-toggle.ts"], uses: [] }, "ui/use-toggle.ts": { useClient: false, imports: [], uses: ["useState", "useEffect"] } }, "app/page.tsx")`, expected: ["ui/use-toggle.ts: uses useEffect in a Server Component", "ui/use-toggle.ts: uses useState in a Server Component"], hidden: true },
        { description: "cycles and server-only on the server are fine", call: `findBoundaryViolations({ "app/layout.tsx": { useClient: false, imports: ["lib/a.ts"], uses: [] }, "lib/a.ts": { useClient: false, imports: ["server-only", "lib/b.ts"], uses: [] }, "lib/b.ts": { useClient: false, imports: ["lib/a.ts"], uses: ["window"] } }, "app/layout.tsx")`, expected: ["lib/b.ts: uses window in a Server Component"], hidden: true },
      ],
      solution: `function findBoundaryViolations(modules, entry) {
  const CLIENT_ONLY = ["useState", "useEffect", "useReducer", "useContext", "onClick", "window", "localStorage"];
  const seen = new Set();
  const found = new Set();

  function visit(name, parentEnv) {
    const mod = modules[name];
    if (!mod) return; // npm package or virtual module
    const env = mod.useClient || parentEnv === "client" ? "client" : "server";
    const key = name + "|" + env;
    if (seen.has(key)) return;
    seen.add(key);

    if (env === "server") {
      for (const api of mod.uses) {
        if (CLIENT_ONLY.includes(api)) found.add(name + ": uses " + api + " in a Server Component");
      }
    } else if (mod.imports.includes("server-only")) {
      found.add(name + ": server-only module in client graph");
    }
    for (const dep of mod.imports) visit(dep, env);
  }

  visit(entry, "server");
  return [...found].sort();
}`,
      explanation: "This mirrors how the bundler builds two graphs: `'use client'` starts a client entry and everything it imports joins the client graph, even modules without the directive. A module reachable from both sides is bundled twice and must be valid in both environments. Tracking `(module, env)` pairs handles shared modules and cycles.",
    },
    {
      kind: "self-check",
      id: "convert-csr-page",
      title: "Convert a client-rendered page to Server Components",
      difficulty: "medium",
      language: "tsx",
      prompt: "You inherit `app/blog/page.tsx` marked `'use client'` that fetches `/api/posts` in `useEffect`, renders Markdown with a large library and has a 'Like' button per post. Refactor it so the page is a Server Component that reads posts directly, renders Markdown on the server, and only the like button is a Client Component.",
      requirements: ["Remove 'use client' from the page", "Fetch data directly with a server-only module", "Extract LikeButton into its own client module"],
      hints: ["Move the data call into `lib/posts.ts` with `import 'server-only'`.", "The page becomes `async` and awaits the data; pass only `postId` and `initialLikes` to the button."],
      checklist: [
        "`app/blog/page.tsx` has no 'use client' and is an async function",
        "The `/api/posts` round trip and the `useEffect` are gone",
        "The Markdown library is imported only from server modules",
        "`like-button.tsx` starts with 'use client' and receives only serializable props",
        "`lib/posts.ts` starts with `import 'server-only'`",
      ],
      solution: `// lib/posts.ts
import 'server-only'
export async function getPosts() { return db.post.findMany() }

// app/blog/page.tsx
import { getPosts } from '@/lib/posts'
import { renderMarkdown } from '@/lib/markdown'
import { LikeButton } from './like-button'

export default async function BlogPage() {
  const posts = await getPosts()
  return posts.map((p) => (
    <article key={p.id}>
      <div dangerouslySetInnerHTML={{ __html: renderMarkdown(p.body) }} />
      <LikeButton postId={p.id} initialLikes={p.likes} />
    </article>
  ))
}

// app/blog/like-button.tsx
'use client'
export function LikeButton({ postId, initialLikes }: { postId: string; initialLikes: number }) {
  const [likes, setLikes] = useState(initialLikes)
  return <button onClick={() => setLikes(likes + 1)}>♥ {likes}</button>
}`,
      explanation: "The refactor removes a network waterfall (JS → effect → API → render), removes the Markdown library from the bundle, and keeps interactivity where it is needed. The page's HTML now contains the posts on first load.",
    },
  ],

  quiz: [
    {
      id: "q-default",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In the App Router, a component file without any directive is a Server Component unless it is imported from a client module.",
      answer: true,
      explanation: "Server is the default. A module joins the client graph only if it has `'use client'` or is imported (directly or transitively) by a module that does.",
    },
    {
      id: "q-payload-contents",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "What does the RSC payload contain? (Select all that apply)",
      options: [
        "The rendered result of Server Components",
        "The source code of Server Components",
        "References to Client Component JavaScript chunks",
        "Props passed from Server to Client Components",
      ],
      answers: [0, 2, 3],
      optionNotes: [null, "Server Component code never leaves the server.", null, null],
      explanation: "The payload carries rendered output, placeholders + chunk references for Client Components, and the serialized props they receive.",
    },
    {
      id: "q-navigation",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What does the browser download on a client-side navigation to another App Router page?",
      options: ["Full HTML for the new page", "The RSC payload for the changed segments (plus any new client chunks)", "Nothing; everything is rendered client-side", "Only CSS"],
      answer: 1,
      optionNotes: ["HTML is used for the first load only.", null, "Server Components still need server output.", "CSS may load but is not the main payload."],
      explanation: "Navigations use the RSC payload only (often prefetched), and shared layouts are not re-rendered.",
    },
    {
      id: "q-bug-hook",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "Why does this fail to build?",
      code: { language: "tsx", filename: "app/page.tsx", code: `import { useEffect } from 'react'\n\nexport default function Page() {\n  useEffect(() => console.log('mounted'), [])\n  return <h1>Home</h1>\n}` },
      options: ["useEffect needs a dependency", "Page is a Server Component and cannot use client hooks", "Pages must be async", "console.log is not allowed on the server"],
      answer: 1,
      optionNotes: ["It has one (`[]`).", null, "Pages may be sync or async.", "Logging works on the server."],
      explanation: "Without `'use client'`, the page is a Server Component; effects only exist in the browser. Extract the effect into a Client Component.",
    },
    {
      id: "q-server-only",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the import that makes the build fail if this module reaches the client: `import '______'`",
      accepted: ["server-only"],
      explanation: "`import 'server-only'` marks a module as server-only; importing it from the client graph is a build error.",
    },
    {
      id: "q-scenario-bundle",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A docs site uses a 300 kB syntax highlighter to render static code samples. How do you avoid shipping it?",
      options: [
        "Lazy-load it with next/dynamic in a Client Component",
        "Use it in a Server Component so only the highlighted HTML is sent",
        "Put it in a Route Handler and fetch the HTML from the client",
        "It cannot be avoided",
      ],
      answer: 1,
      optionNotes: ["It would still ship, just later.", null, "Works, but adds a client round trip for content that could be in the first HTML.", "Server Components exist exactly for this."],
      explanation: "Rendering in a Server Component keeps the library on the server; the browser only receives the rendered markup.",
    },
  ],

  recap: [
    "Components in the App Router are Server Components by default; 'use client' starts the client graph.",
    "Server Components can be async and access databases, files and secrets directly; their code never ships.",
    "The RSC payload holds rendered server output, client references with chunk IDs, and serialized props.",
    "First load: HTML + payload + JS to hydrate. Navigation: payload only, shared layouts kept.",
    "Server Components cannot use state, effects, context, event handlers or browser APIs.",
    "`import 'server-only'` turns accidental client imports of server code into build errors.",
    "Client Components are still server-rendered to HTML on first load; client rendering means computing UI in the browser.",
  ],

  flashcards: [
    { id: "fc-rsc", kind: "definition", front: "What is a React Server Component?", back: "A component that runs only on the server (build or request time). Its code never ships; only its rendered output, inside the RSC payload, does." },
    { id: "fc-payload", kind: "concept", front: "Three things inside the RSC payload?", back: "Rendered Server Component output; Client Component placeholders with JS chunk references; props passed to Client Components." },
    { id: "fc-first-load", kind: "concept", front: "First load vs navigation in the App Router?", back: "First load: HTML preview + RSC payload + JS for hydration. Navigation: RSC payload only (often prefetched), no HTML." },
    { id: "fc-poison", kind: "mistake", front: "What is environment poisoning?", back: "Server code (secrets, DB access) accidentally imported into a client module and bundled for the browser. Prevent it with `import 'server-only'`." },
    { id: "fc-cannot", kind: "interview", front: "What can't a Server Component use?", back: "useState/useReducer/useEffect, useContext, event handlers, browser APIs (window, localStorage) and class components." },
  ],

  references: [
    { label: "Next.js: Server and Client Components", url: "https://nextjs.org/docs/app/getting-started/server-and-client-components" },
    { label: "React: Server Components", url: "https://react.dev/reference/rsc/server-components" },
    { label: "Next.js: Data Security guide", url: "https://nextjs.org/docs/app/guides/data-security" },
    { label: "Next.js: Server and Client boundary guide", url: "https://nextjs.org/docs/app/guides/server-and-client-boundary" },
  ],
};

export default serverComponents;
