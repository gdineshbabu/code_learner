import type { Lesson } from "@/types/content";

const clientComponentsAndComposition: Lesson = {
  slug: "client-components-and-composition",
  title: "Client Components, the 'use client' Boundary and Composition",
  level: "intermediate",
  minutes: 40,
  summary: "Mark interactive entry points with 'use client', pass serializable props across the boundary, interleave Server Components inside Client Components, and avoid hydration mismatches.",
  objectives: [
    "Explain what 'use client' marks and why not every client file needs it",
    "List which prop types can cross the server-to-client boundary",
    "Nest Server Components inside Client Components via children and props",
    "Provide React context to a Server Component tree",
    "Wrap third-party components that lack the directive",
    "Diagnose and fix hydration mismatch errors",
  ],
  keyConcepts: ["'use client' directive", "Module graph boundary", "Serializable props", "Interleaving", "Context providers", "Third-party wrappers", "Hydration mismatch", "use() with promises"],

  what: `A **Client Component** is a component whose code is shipped to the browser so it can use state, effects, event handlers, context and browser APIs. You create the boundary with the **\`'use client'\`** directive at the top of a file.

The directive marks a **module-graph entry point**: the file and every module it imports become part of the client bundle. You therefore only need \`'use client'\` on the files that Server Components import directly; their dependencies are client code automatically.

Client Components are still **prerendered to HTML on the server** for the first load, then **hydrated** in the browser. Composition rules decide how Server and Client Components can be mixed: Server Components can render Client Components with **serializable props**, and Client Components can display Server Components passed in as **\`children\` or other props**.`,

  why: `Most real UIs mix static content with interactive islands: a product description with an add-to-cart button, a dashboard with a date-range picker, an article with a comments widget. Getting the boundary right matters because:

- **Bundle size and hydration cost** scale with the amount of client code. A \`'use client'\` at the top of a layout turns the entire subtree into client code.
- **Data access** stays secure only if server-only logic is not accidentally dragged into the client graph.
- **Correctness:** non-serializable props fail at build/render time, and server/client output differences cause **hydration errors** that force React to re-render the tree on the client.
- **Library compatibility:** many npm packages use hooks but do not ship the directive; you need to know how to wrap them.`,

  how: `At build time the bundler starts from layouts and pages in the **server graph**. When it reaches an import of a module with \`'use client'\`, it does not include that module's code in the server output. Instead it records a **client reference** (module ID + export name) and starts a **client graph** entry there. Everything that module imports is bundled for the browser.

At render time, when a Server Component renders \`<Counter initial={3} />\`, React serializes the reference and the props into the RSC payload. Because the payload is data, props must be **serializable by React**: primitives, plain objects and arrays, \`Date\`, \`Map\`, \`Set\`, \`BigInt\`, typed arrays, Promises, JSX elements (including Server Component output) and **Server Functions** (\`'use server'\`). Ordinary functions, class instances and unique symbols cannot cross.

A Client Component **cannot import** a Server Component (that import would pull it into the client graph), but it can **render one it receives as a prop**: the server renders that subtree first and the payload contains its finished output in the slot.`,

  subtopics: [
    {
      title: "'use client' marks an entry point, not every file",
      body: `Put the directive at the very top of the file, before imports. It applies to the module and everything it imports:

- \`components/menu.tsx\` with \`'use client'\` imports \`./use-toggle.ts\` and \`./menu-item.tsx\`: both are client code without their own directive.
- Add the directive to files that **Server Components import directly** and that need client features.
- Push the boundary **down to the leaves**: a \`<SearchBar>\` is client, the \`<Header>\` that contains it can remain a Server Component. Marking a root layout \`'use client'\` turns the whole app into a client-rendered SPA.

> [!NOTE]
> \`'use client'\` is a React directive, not Next.js-specific. Its counterpart \`'use server'\` marks **Server Functions** (Server Actions), not Server Components; Server Components need no directive.`,
      code: {
        language: "tsx",
        filename: "app/ui/search.tsx",
        code: `'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export function Search({ placeholder }: { placeholder: string }) {
  const [term, setTerm] = useState('')
  const router = useRouter()
  return (
    <form onSubmit={(e) => { e.preventDefault(); router.push(\`/search?q=\${encodeURIComponent(term)}\`) }}>
      <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder={placeholder} />
    </form>
  )
}`,
      },
    },
    {
      title: "Serializable props across the boundary",
      body: `Props from a Server Component to a Client Component travel inside the RSC payload, so they must be serializable by React:

| Allowed | Not allowed |
|---|---|
| strings, numbers, booleans, \`null\`, \`undefined\`, \`BigInt\` | ordinary functions (\`onSelect={() => ...}\`) |
| plain objects and arrays of allowed values | class instances (\`new User()\`, ORM models with methods) |
| \`Date\`, \`Map\`, \`Set\`, typed arrays, \`FormData\` | unique symbols (\`Symbol('x')\`; \`Symbol.for\` is allowed) |
| Promises (unwrap with \`use()\`) | DOM nodes, streams of arbitrary objects |
| JSX, including rendered Server Components | |
| Server Functions marked \`'use server'\` | |

Event handlers must be defined **inside** the Client Component. To let a client component trigger server work, pass a **Server Action** instead of a regular function.

> [!WARNING]
> Everything you pass is visible in the page source. Pass DTOs with only the fields the UI needs, never full user records with emails, roles or hashes.`,
    },
    {
      title: "Interleaving: Server Components inside Client Components",
      body: `A Client Component cannot \`import\` a Server Component, but it can **render one passed through props**. Common uses: a client-side modal, tabs or collapsible panel whose *content* is server-rendered.

The Server Component is rendered on the server **before** the client component runs; the client only receives its output in the \`children\` slot. This keeps data fetching and heavy rendering on the server while the wrapper manages state.

The same pattern solves **context**: React context only exists on the client, so create a \`'use client'\` provider component that renders \`{children}\`, and wrap it around the server tree in a layout. Render providers **as deep as possible** (around \`{children}\`, not the whole \`<html>\`) so Next.js can still optimise the static parts of Server Components.`,
      code: {
        language: "tsx",
        filename: "app/theme-provider.tsx",
        code: `'use client'

import { createContext, useState } from 'react'

export const ThemeContext = createContext<{ theme: string; toggle: () => void } | null>(null)

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState('light')
  const toggle = () => setTheme((t) => (t === 'light' ? 'dark' : 'light'))
  return <ThemeContext.Provider value={{ theme, toggle }}>{children}</ThemeContext.Provider>
}

// app/layout.tsx (Server Component):
// <html><body><ThemeProvider>{children}</ThemeProvider></body></html>`,
      },
    },
    {
      title: "Third-party components and hydration mismatches",
      body: `**Third-party components** that use hooks but lack \`'use client'\` (common in older libraries) fail when used directly in a Server Component. Re-export them from your own client module:

\`\`\`tsx
'use client'
export { Carousel as default } from 'acme-carousel'
\`\`\`

Library authors should add \`'use client'\` to their client entry points so users need no wrapper.

**Hydration mismatches** happen when the HTML rendered on the server differs from the client's first render. Typical causes: \`Date.now()\`/\`Math.random()\` in render, branching on \`typeof window\`, locale-dependent formatting, browser extensions mutating the DOM, invalid nesting like \`<p><div/></p>\`. React then throws away the server HTML for that subtree and re-renders on the client (slower, and the UI can flicker). Fixes: compute the value on the server and pass it as a prop, defer client-only values to \`useEffect\`, or for unavoidable single-element differences (a timestamp) use \`suppressHydrationWarning\`.`,
    },
  ],

  syntax: {
    body: "The boundary in one picture: a Server Component page imports a client module, passes serializable props and a Server Component as children.",
    code: {
      language: "tsx",
      filename: "app/page.tsx",
      code: `// app/ui/modal.tsx
// 'use client'
// export default function Modal({ children }: { children: React.ReactNode }) {
//   const [open, setOpen] = useState(false)
//   return <>{open && <dialog open>{children}</dialog>}<button onClick={() => setOpen(true)}>Open</button></>
// }

import Modal from './ui/modal'          // client entry point
import Cart from './ui/cart'            // Server Component (fetches the cart)
import { removeItem } from './actions'  // Server Action ('use server')

export default function Page() {
  return (
    <Modal>                              {/* client wrapper manages open state */}
      <Cart onRemove={removeItem} />     {/* rendered on the server, passed as children */}
    </Modal>
  )
}`,
    },
  },

  examples: [
    {
      id: "basic-counter",
      title: "A minimal Client Component used by a Server Component",
      level: "basic",
      language: "tsx",
      filename: "app/ui/counter.tsx",
      code: `'use client'

import { useState } from 'react'

export function Counter({ initial }: { initial: number }) {
  const [count, setCount] = useState(initial)
  return <button onClick={() => setCount(count + 1)}>Clicked {count} times</button>
}

// app/page.tsx (Server Component)
// import { Counter } from './ui/counter'
// export default async function Page() {
//   const start = await getStartValue()
//   return <Counter initial={start} />
// }`,
      explanation: "The page fetches data on the server and passes a number. On first load the button is server-rendered to HTML showing the initial count, then hydrated so clicks update state in the browser.",
    },
    {
      id: "json-vs-rsc",
      title: "Why RSC serialization is richer than JSON",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const props = {
  createdAt: new Date(0),
  tags: new Set(["news", "nextjs"]),
  views: 10n,
};

// Plain JSON loses types (and throws on BigInt):
try {
  console.log(JSON.stringify(props));
} catch (error) {
  console.log(error.name + ":", "JSON cannot serialize BigInt");
}
const { views, ...rest } = props;
console.log(JSON.parse(JSON.stringify(rest)));

// React's RSC serializer preserves these types, so a Client Component
// receives a real Date, a real Set and a real bigint.
console.log(props.createdAt instanceof Date, props.tags.has("nextjs"), typeof props.views);`,
      expectedOutput: `TypeError: JSON cannot serialize BigInt
{ createdAt: '1970-01-01T00:00:00.000Z', tags: {} }
true true bigint`,
      explanation: "JSON turns a `Date` into a string, a `Set` into `{}` and rejects `BigInt`. The RSC protocol encodes these types explicitly, which is why they are allowed as props to Client Components. Functions and class instances have no such encoding and remain forbidden.",
    },
    {
      id: "hydration-mismatch-model",
      title: "Modelling a hydration mismatch",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// The same component renders twice: once on the server, once in the browser.
function Greeting(env) {
  const time = env.now;                       // like Date.now() during render
  return "<p>Rendered at " + time + "</p>";
}
function hydrate(serverHtml, clientHtml) {
  return serverHtml === clientHtml ? "hydrated" : "mismatch: client re-renders subtree";
}

console.log(hydrate(Greeting({ now: 1000 }), Greeting({ now: 1250 })));

// Fix: compute once on the server and pass it as a prop
function GreetingFixed(props) {
  return "<p>Rendered at " + props.renderedAt + "</p>";
}
const renderedAt = 1000; // computed in the Server Component
console.log(hydrate(GreetingFixed({ renderedAt }), GreetingFixed({ renderedAt })));`,
      expectedOutput: `mismatch: client re-renders subtree
hydrated`,
      explanation: "Hydration assumes the client's first render produces exactly the server's HTML. Anything that varies between the two renders (time, randomness, `window` checks, locale) breaks that assumption. Passing the value as a prop makes both renders deterministic.",
    },
    {
      id: "advanced-use-promise",
      title: "Streaming a promise into a Client Component with use()",
      level: "advanced",
      language: "tsx",
      filename: "app/posts/page.tsx",
      code: `import { Suspense } from 'react'
import { getPosts } from '@/lib/posts'
import Posts from './posts' // 'use client'

export default function Page() {
  const postsPromise = getPosts() // not awaited: start the work, pass the promise
  return (
    <Suspense fallback={<p>Loading posts…</p>}>
      <Posts posts={postsPromise} />
    </Suspense>
  )
}

// app/posts/posts.tsx
// 'use client'
// import { use } from 'react'
// export default function Posts({ posts }: { posts: Promise<{ id: string; title: string }[]> }) {
//   const all = use(posts) // suspends until the server resolves and streams the data
//   return <ul>{all.map((p) => <li key={p.id}>{p.title}</li>)}</ul>
// }`,
      explanation: "Promises are serializable props. The server starts the query without blocking the page, the client component suspends on `use(posts)`, and the resolved data streams in later. This lets an interactive component (filtering, sorting on the client) receive server data without an extra client-side fetch.",
    },
    {
      id: "real-world-dashboard-shell",
      title: "Real world: client shell, server content",
      level: "real-world",
      language: "tsx",
      filename: "app/dashboard/layout.tsx",
      code: `import Sidebar from './sidebar'                 // 'use client' (collapse state, active link)
import ThemeProvider from '@/app/theme-provider' // 'use client' (context)
import { UserMenu } from './user-menu'           // Server Component (reads session)
import { Nav } from './nav'                       // Server Component (reads permissions)

export default function DashboardLayout({ children }: LayoutProps<'/dashboard'>) {
  return (
    <ThemeProvider>
      <div className="flex">
        <Sidebar
          header={<UserMenu />}   // server-rendered, passed as a prop
          nav={<Nav />}           // server-rendered, passed as a prop
        />
        <main>{children}</main>  {/* pages stay Server Components */}
      </div>
    </ThemeProvider>
  )
}`,
      explanation: "The sidebar needs client state, but its contents need server data. Passing `<UserMenu />` and `<Nav />` as props keeps them on the server (no session logic in the bundle), while the sidebar handles collapsing. The provider wraps only what needs context. This 'client shell with server slots' composition scales to large dashboards.",
    },
  ],

  visualization: {
    id: "next-server-client",
    caption: "Toggle components between server and client and watch the boundary move. Notice that everything imported by a 'use client' module joins the client bundle, while Server Components passed as children stay on the server.",
  },

  internals: `### Client references

When the server-graph bundler resolves an import of a \`'use client'\` module, it replaces the module with a proxy whose exports are **client references**: objects identifying the module ID and export name. Rendering \`<Counter />\` on the server therefore does not run \`Counter\`; React serializes "reference #12, export Counter" plus the props. The client manifest maps that reference to the JS chunk the browser must load.

### The HTML pass

For the first load, Next.js additionally renders the full tree, including Client Components, to HTML on the server (prerendering or SSR). That is why Client Components must not touch \`window\` during render. In the browser, React loads the chunks named by the references, rebuilds the tree from the payload and **hydrates**: it walks the existing DOM and attaches event handlers instead of recreating nodes. A mismatch forces client re-rendering of the nearest Suspense boundary's content.

### Children are holes, not imports

When a Server Component passes \`<Cart />\` as \`children\` to \`<Modal>\`, React renders \`Cart\` on the server first. The payload contains Modal's reference with a \`children\` prop that is already-rendered output. The client graph never contains \`Cart\`, so no server code leaks and the client modal can re-render (open/close) without re-running \`Cart\`.

### Server Functions as props

Functions marked \`'use server'\` are serialized as **server references** (an action ID). Calling one from the client performs a POST to the current route with the ID and arguments, which is why they are the only functions allowed as props.`,

  mistakes: [
    {
      title: "'use client' at the top of the root layout",
      explanation: "Everything below becomes client code: data fetching moves to the browser, bundles grow and Server Components can no longer be imported. Keep layouts as Server Components and isolate interactive pieces.",
      wrong: { language: "tsx", filename: "app/layout.tsx", code: `'use client'\nimport { ThemeContext } from './theme'\nexport default function RootLayout({ children }) {\n  const [theme, setTheme] = useState('light')\n  return <html><body><ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider></body></html>\n}` },
      right: { language: "tsx", filename: "app/layout.tsx", code: `import ThemeProvider from './theme-provider' // 'use client'\nexport default function RootLayout({ children }: { children: React.ReactNode }) {\n  return <html><body><ThemeProvider>{children}</ThemeProvider></body></html>\n}` },
    },
    {
      title: "Passing a regular function as a prop from a Server Component",
      explanation: "Functions cannot be serialized into the RSC payload. Define the handler in the Client Component, or pass a Server Action.",
      wrong: { language: "tsx", code: `// app/page.tsx (server)\n<DeleteButton onDelete={() => db.post.delete(id)} />` },
      right: { language: "tsx", code: `// app/actions.ts: 'use server'; export async function deletePost(id: string) { ... }\n<DeleteButton postId={id} onDelete={deletePost} />` },
    },
    {
      title: "Importing a Server Component into a Client Component",
      explanation: "The import pulls the Server Component (and its server-only imports) into the client graph, where async components and server APIs fail. Pass it in as children or a prop from a Server Component parent instead.",
      wrong: { language: "tsx", filename: "app/ui/modal.tsx", code: `'use client'\nimport Cart from './cart' // server component with DB access\nexport default function Modal() { return <dialog><Cart /></dialog> }` },
      right: { language: "tsx", filename: "app/ui/modal.tsx", code: `'use client'\nexport default function Modal({ children }: { children: React.ReactNode }) {\n  return <dialog>{children}</dialog>\n}\n// page.tsx: <Modal><Cart /></Modal>` },
    },
    {
      title: "Rendering time-dependent values during hydration",
      explanation: "`new Date().toLocaleTimeString()` in render differs between server and browser, causing a hydration mismatch. Render it in an effect, pass it from the server, or use `suppressHydrationWarning` on that single element.",
      wrong: { language: "tsx", code: `'use client'\nexport function Clock() {\n  return <time>{new Date().toLocaleTimeString()}</time>\n}` },
      right: { language: "tsx", code: `'use client'\nexport function Clock() {\n  const [now, setNow] = useState<string | null>(null)\n  useEffect(() => setNow(new Date().toLocaleTimeString()), [])\n  return <time>{now ?? '--:--'}</time>\n}` },
    },
  ],

  bestPractices: [
    "Add 'use client' only to interactive entry points, as deep in the tree as possible.",
    "Pass minimal, serializable DTOs to Client Components; everything sent is public.",
    "Use the children/props slot pattern to render Server Components inside client wrappers.",
    "Create a single 'use client' providers component and wrap it around `{children}` in the layout.",
    "Wrap third-party hook-based components in your own client module if they lack the directive.",
    "Keep renders deterministic: no `Date.now()`, `Math.random()` or `window` checks during render in Client Components.",
    "Prefer passing a promise and unwrapping with `use()` over fetching again from the client.",
  ],

  interview: [
    {
      question: "Does every component used by a Client Component need 'use client'?",
      answer: "No. 'use client' marks an entry point into the client module graph. Every module imported by that file is bundled for the client automatically. You only need the directive on files that Server Components import directly and that use client features.",
      level: "beginner",
    },
    {
      question: "How can a Client Component display a Server Component?",
      answer: "By receiving it as a prop, usually `children`. A Server Component parent renders `<ClientWrapper><ServerChild /></ClientWrapper>`; React renders ServerChild on the server and puts its output in the slot. The client component cannot import the server component because that would move it into the client graph.",
      level: "intermediate",
    },
    {
      question: "Which props can be passed from a Server Component to a Client Component?",
      answer: "Values React can serialize: primitives (including BigInt), plain objects and arrays, Date, Map, Set, typed arrays, FormData, Promises, JSX/rendered Server Components and Server Functions. Not allowed: ordinary functions, class instances, unique symbols. Remember all props are visible to the user.",
      level: "intermediate",
    },
    {
      question: "What causes a hydration mismatch and how do you fix it?",
      answer: "The client's first render produces different markup than the server HTML, e.g. from timestamps, randomness, `typeof window` branches, locale formatting, invalid HTML nesting or browser extensions. Fix by making the first render deterministic: compute on the server and pass props, move client-only values into `useEffect`, fix the nesting, or use `suppressHydrationWarning` for a single unavoidable difference.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "find-unserializable",
      title: "Find props that cannot cross the boundary",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`findUnserializable(props)\` that returns the **sorted** list of paths (starting with \`"props"\`) whose values cannot be passed from a Server Component to a Client Component. Rules for this model:

- Allowed: primitives (including \`bigint\`, \`undefined\`, \`null\`), \`Date\`, \`Map\`, \`Set\`, \`Promise\`, symbols created with \`Symbol.for\`, plain objects (prototype \`Object.prototype\` or \`null\`) and arrays (recurse into both).
- Functions are not allowed **unless** they have \`$$serverAction === true\` (a Server Action).
- Other symbols and instances of any other class are not allowed (do not recurse into them).
- Paths: object keys with \`.key\`, array items with \`[index]\`, e.g. \`"props.items[1].format"\`.`,
      requirements: ["Recurse into plain objects and arrays", "Allow Server Actions", "Reject class instances, functions and unique symbols", "Return sorted paths"],
      input: `findUnserializable({ items: [{ id: 1 }, { id: 2, format: function () {} }] })`,
      expectedOutput: `["props.items[1].format"]`,
      starter: `function findUnserializable(props) {
  const bad = [];
  // Walk the value and record paths of values React cannot serialize.
  return bad;
}
`,
      hints: [
        "Write a recursive `walk(value, path)`; start with `walk(props, \"props\")`.",
        "Check functions and symbols first (`typeof`), then return for non-objects, then handle Date/Map/Set/Promise and arrays.",
        "For other objects compare `Object.getPrototypeOf(v)` with `Object.prototype` and `null`; anything else is a class instance.",
      ],
      tests: [
        { description: "all serializable", call: `findUnserializable({ title: "Hi", count: 3, tags: ["a"], when: new Date(0) })`, expected: [] },
        { description: "inline event handler", call: `findUnserializable({ onSelect: () => {}, label: "x" })`, expected: ["props.onSelect"] },
        { description: "class instance", call: `findUnserializable({ user: new (class User { constructor() { this.id = 1; } })() })`, expected: ["props.user"] },
        { description: "nested in an array", call: `findUnserializable({ items: [{ id: 1 }, { id: 2, format: function () {} }] })`, expected: ["props.items[1].format"] },
        { description: "server actions are allowed", call: `(() => { const save = async () => {}; save.$$serverAction = true; return findUnserializable({ save, cb: () => 1 }); })()`, expected: ["props.cb"], hidden: true },
        { description: "rich types allowed, unique symbol not", call: `findUnserializable({ big: 10n, m: new Map(), s: new Set([1]), u: undefined, n: null, p: Promise.resolve(1), sym: Symbol("x"), g: Symbol.for("ok"), o: Object.create(null) })`, expected: ["props.sym"], hidden: true },
        { description: "multiple results are sorted", call: `findUnserializable({ z: () => 1, a: { b: Symbol("q") } })`, expected: ["props.a.b", "props.z"], hidden: true },
      ],
      solution: `function findUnserializable(props) {
  const bad = [];
  function walk(value, path) {
    if (typeof value === "function") {
      if (value.$$serverAction !== true) bad.push(path);
      return;
    }
    if (typeof value === "symbol") {
      if (Symbol.keyFor(value) === undefined) bad.push(path);
      return;
    }
    if (value === null || typeof value !== "object") return; // primitives
    if (value instanceof Date || value instanceof Map || value instanceof Set || value instanceof Promise) return;
    if (Array.isArray(value)) {
      value.forEach((item, i) => walk(item, path + "[" + i + "]"));
      return;
    }
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      bad.push(path); // class instance
      return;
    }
    for (const key of Object.keys(value)) walk(value[key], path + "." + key);
  }
  walk(props, "props");
  return bad.sort();
}`,
      explanation: "React's serializer handles a fixed set of types; everything else needs an explicit encoding it does not have. Functions are code, not data, so only Server Functions (which serialize to an action ID) are allowed. Class instances lose their prototype and methods, so React rejects them rather than silently passing a broken object. Real Next.js reports these errors during rendering with the offending prop name.",
    },
    {
      kind: "self-check",
      id: "refactor-boundary",
      title: "Move the boundary to the leaves",
      difficulty: "medium",
      language: "tsx",
      prompt: "`app/shop/layout.tsx` is marked `'use client'` because it holds a cart drawer's open state and a theme context. It also renders a category menu that queries the database through an API route. Refactor so the layout is a Server Component, the drawer and providers are small client modules, and the category menu is a Server Component passed into the drawer as a prop.",
      requirements: ["Server layout", "Client providers component", "Client drawer receiving server-rendered content", "No API round trip for categories"],
      hints: ["Create `providers.tsx` and `cart-drawer.tsx`, both 'use client'.", "Render `<CartDrawer menu={<CategoryMenu />}>` from the server layout."],
      checklist: [
        "`app/shop/layout.tsx` has no 'use client' directive",
        "Context lives in a 'use client' providers component wrapping `{children}`",
        "`CategoryMenu` is an async Server Component reading the database directly",
        "`CartDrawer` receives `CategoryMenu` output through a prop and does not import it",
        "The client bundle for /shop no longer contains the menu's data-fetching code",
      ],
      solution: `// app/shop/providers.tsx
'use client'
export default function Providers({ children }: { children: React.ReactNode }) {
  return <ThemeProvider><CartProvider>{children}</CartProvider></ThemeProvider>
}

// app/shop/cart-drawer.tsx
'use client'
export function CartDrawer({ menu }: { menu: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return <aside data-open={open}>{menu}<button onClick={() => setOpen(!open)}>Cart</button></aside>
}

// app/shop/category-menu.tsx (server)
export async function CategoryMenu() {
  const categories = await db.category.findMany()
  return <nav>{categories.map((c) => <a key={c.id} href={\`/shop/\${c.slug}\`}>{c.name}</a>)}</nav>
}

// app/shop/layout.tsx (server)
export default function ShopLayout({ children }: LayoutProps<'/shop'>) {
  return <Providers><CartDrawer menu={<CategoryMenu />} />{children}</Providers>
}`,
      explanation: "Interactivity (drawer state, context) is isolated in two tiny client modules; data access and markup generation stay on the server; the slot pattern keeps the server-rendered menu out of the client graph.",
    },
  ],

  quiz: [
    {
      id: "q-entry-point",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "`menu.tsx` has `'use client'` and imports `menu-item.tsx` (no directive). What is `menu-item.tsx` when imported this way?",
      options: ["A Server Component", "Client code, because it is imported from a client entry point", "A build error until it gets 'use client'", "It depends on whether it uses hooks"],
      answer: 1,
      optionNotes: ["Imports of a client module join the client graph.", null, "No directive is needed on transitive imports.", "Environment is decided by the import graph, not by usage."],
      explanation: "'use client' marks a module-graph entry; all of its imports are bundled for the client.",
    },
    {
      id: "q-props-allowed",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which props can a Server Component pass to a Client Component? (Select all that apply)",
      options: ["`new Date()`", "`() => alert('hi')`", "A Server Action from a 'use server' file", "An instance of a `Product` class with methods", "A Promise from an unawaited query"],
      answers: [0, 2, 4],
      optionNotes: [null, "Ordinary functions cannot be serialized.", null, "Class instances cannot be serialized.", null],
      explanation: "Dates, Server Functions and Promises are part of React's serializable set; ordinary functions and class instances are not.",
    },
    {
      id: "q-import-server",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A Client Component may import an async Server Component and render it directly.",
      answer: false,
      explanation: "Importing moves it into the client graph. Pass the Server Component as `children` or another prop from a Server Component parent instead.",
    },
    {
      id: "q-hydration",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Which line causes a hydration mismatch warning?",
      code: { language: "tsx", code: `'use client'\nexport function Badge({ label }: { label: string }) {\n  const id = Math.random().toString(36).slice(2) // line A\n  return <span id={id}>{label}</span>       // line B\n}` },
      options: ["Line A, because the random id differs between server and client renders", "Line B, because span cannot have an id", "Neither; Client Components are not server-rendered", "The 'use client' directive"],
      answer: 0,
      optionNotes: [null, "`id` is a valid attribute.", "Client Components are server-rendered to HTML on the first load.", "The directive is correct."],
      explanation: "The server and client each generate a different random value, so the attribute differs. Use React's `useId()` for stable IDs.",
    },
    {
      id: "q-context",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You need a theme context available to every page while keeping pages as Server Components. What do you do?",
      options: [
        "Add 'use client' to the root layout",
        "Create a 'use client' ThemeProvider that renders {children} and use it inside the root layout",
        "Call useContext in each Server Component",
        "Store the theme in a global variable on the server",
      ],
      answer: 1,
      optionNotes: ["Turns the whole app into client code.", null, "Server Components cannot consume context.", "Server globals are shared across users and requests."],
      explanation: "A client provider wrapping `{children}` makes context available to client descendants while server pages passed as children stay on the server.",
    },
    {
      id: "q-wrapper",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "A carousel library uses `useState` but ships without the directive. What directive goes at the top of your re-export wrapper file? (Include the quotes is optional.)",
      accepted: ["use client", "'use client'", "\"use client\""],
      explanation: "Re-exporting the component from a `'use client'` module makes it a client entry point usable from Server Components.",
    },
  ],

  recap: [
    "'use client' marks an entry point; everything it imports becomes client code.",
    "Client Components are server-rendered to HTML on first load and hydrated in the browser.",
    "Props across the boundary must be React-serializable: no plain functions (only Server Actions) and no class instances.",
    "Render Server Components inside Client Components via children or props, never via import.",
    "Context providers are client components that wrap `{children}` as deep as possible.",
    "Wrap third-party hook-based components in a 'use client' re-export if they lack the directive.",
    "Hydration mismatches come from non-deterministic renders; fix them with props, effects or useId.",
  ],

  flashcards: [
    { id: "fc-use-client", kind: "definition", front: "What does `'use client'` mark?", back: "A module-graph entry point: the file and all its imports are bundled for the browser and can use state, effects and events." },
    { id: "fc-slot", kind: "concept", front: "How do you put a Server Component inside a Client Component?", back: "Pass it as `children` (or another prop) from a Server Component parent. The server renders it; the client receives its output." },
    { id: "fc-serializable", kind: "concept", front: "Which functions may cross the server→client boundary?", back: "Only Server Functions (`'use server'`). Ordinary functions cannot be serialized." },
    { id: "fc-hydration", kind: "mistake", front: "Common hydration mismatch causes?", back: "Date.now()/Math.random() in render, `typeof window` branches, locale formatting, invalid HTML nesting, browser extensions." },
    { id: "fc-use", kind: "syntax", front: "How does a Client Component read a promise passed from the server?", back: "`const data = use(promise)` inside a `<Suspense>` boundary." },
  ],

  references: [
    { label: "Next.js: Server and Client Components", url: "https://nextjs.org/docs/app/getting-started/server-and-client-components" },
    { label: "React: 'use client'", url: "https://react.dev/reference/rsc/use-client" },
    { label: "React: use", url: "https://react.dev/reference/react/use" },
    { label: "Next.js: React hydration error", url: "https://nextjs.org/docs/messages/react-hydration-error" },
  ],
};

export default clientComponentsAndComposition;
