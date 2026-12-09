import type { Lesson } from "@/types/content";

const loadingAndErrorUi: Lesson = {
  slug: "loading-and-error-ui",
  title: "Loading UI and Error Boundaries",
  level: "intermediate",
  minutes: 35,
  summary: "Use loading.tsx, error.tsx, global-error.tsx and catchError to give every route segment an instant loading state and a recoverable failure state.",
  objectives: [
    "Explain how loading.tsx wraps a segment in a React Suspense boundary and what it does not wrap",
    "Draw the component hierarchy Next.js builds from a segment's special files",
    "Separate expected errors (return values) from uncaught exceptions (error boundaries)",
    "Write error.tsx and global-error.tsx correctly, including retry(), reset() and error.digest",
    "Predict which error boundary catches an error thrown in a page or in a layout",
  ],
  keyConcepts: ["loading.tsx", "Suspense boundary", "Instant loading state", "error.tsx", "retry() vs reset()", "error.digest", "global-error.tsx", "catchError", "Error bubbling"],

  what: `Next.js turns two special files into React boundaries for each route segment:

- **\`loading.tsx\`** exports a component that becomes the \`fallback\` of a React \`<Suspense>\` boundary around the segment's page (and everything nested below it). While the page's async work is in progress, users see the loading UI immediately instead of a frozen screen.
- **\`error.tsx\`** exports a **Client Component** that becomes the fallback of a React **error boundary**. If rendering the segment throws, the boundary replaces the broken subtree with your error UI, while the surrounding layouts stay on screen and interactive.

Two related tools complete the picture: **\`global-error.tsx\`** catches errors in the root layout itself, and **\`catchError\`** (from \`next/error\`, stable since 16.3) lets you build component-level error boundaries anywhere in the tree.`,

  why: `Without these boundaries, a single slow query makes navigation feel broken (nothing happens after a click) and a single thrown exception blanks the entire page.

- **Perceived performance:** a skeleton that appears instantly tells the user the click worked. The loading UI is **prefetched**, so it can appear before the server has done any work for the new route.
- **Fault isolation:** a failing analytics widget should not take down the navigation bar, the sidebar or the user's unsaved form in a sibling component. Error boundaries contain the blast radius to the segment that failed.
- **Recovery:** \`retry()\` gives users a way out of transient failures (a database timeout, a flaky upstream API) without a full page reload that would lose client state.
- **Safety:** in production, Next.js strips the message of errors thrown in Server Components before they reach the browser, so stack traces and connection strings never leak into the UI.`,

  how: `For every route segment, Next.js composes the special files into a fixed **component hierarchy**:

\`\`\`text
<Layout>
  <Template>
    <ErrorBoundary fallback={<Error />}>
      <Suspense fallback={<Loading />}>
        <ErrorBoundary fallback={<NotFound />}>
          <Page />   (or the next nested segment)
\`\`\`

Consequences of this order:

1. \`loading.tsx\` wraps the **page and nested segments**, but **not** the \`layout.tsx\`, \`template.tsx\` or \`error.tsx\` of the same segment. Shared layouts stay mounted and interactive while the new segment loads.
2. \`error.tsx\` sits **inside** the layout of its own segment, so it can catch errors from the page and child segments, but **not** from the layout next to it. An error thrown in \`app/dashboard/layout.tsx\` bubbles up to \`app/error.tsx\`.
3. The root layout has no parent segment, so its errors can only be caught by \`app/global-error.tsx\`, which replaces the whole document and therefore renders its own \`<html>\` and \`<body>\`.

On the client, an error boundary is a React class component under the hood. When a child throws during rendering, React unmounts the broken subtree and renders the fallback, passing the thrown value plus recovery functions as props.`,

  subtopics: [
    {
      title: "loading.tsx: instant loading states",
      body: `Add \`loading.tsx\` to a folder and Next.js wraps that segment's \`page.tsx\` (and any nested layouts and pages below it) in \`<Suspense fallback={<Loading />}>\`. Key behaviours:

- The fallback is **prefetched** along with the route, so it shows immediately on navigation unless prefetching has not completed.
- Navigation is **interruptible**: the user can click another link without waiting for the current segment to finish.
- Shared layouts remain **interactive** while the new segment loads.
- \`loading.tsx\` is a Server Component by default, but may be a Client Component.

> [!WARNING]
> If a **layout** reads uncached or runtime data (\`cookies()\`, \`headers()\`, an uncached fetch), \`loading.tsx\` cannot cover it, because the layout sits outside the boundary. Without Cache Components navigation blocks until the layout finishes; with Cache Components Next.js asks you to wrap that access in its own \`<Suspense>\`. Move slow reads into the page, or wrap them locally.

For pending feedback on the link itself (a small spinner next to the clicked item) use the \`useLinkStatus()\` hook from \`next/link\` inside a Client Component rendered within the \`<Link>\`. Granular \`<Suspense>\` boundaries and streaming are covered in depth in the Rendering Strategies module.`,
      code: {
        language: "tsx",
        filename: "app/dashboard/loading.tsx",
        code: `export default function Loading() {
  // Keep it light: no data fetching, just a skeleton that matches the final layout
  return (
    <div aria-busy="true" aria-live="polite" className="grid gap-4">
      <div className="h-8 w-48 animate-pulse rounded bg-gray-200" />
      <div className="h-64 animate-pulse rounded bg-gray-200" />
    </div>
  )
}`,
      },
    },
    {
      title: "Expected errors vs uncaught exceptions",
      body: `Next.js distinguishes two categories:

| | Expected errors | Uncaught exceptions |
|---|---|---|
| Examples | Failed form validation, "email already taken", a 4xx from an API you can explain | Bugs, null dereferences, a database that is down |
| Handling | **Return** them as values and render them | **Throw**; an error boundary renders a fallback |
| Tools | \`useActionState\` state, conditional rendering, \`notFound()\` | \`error.tsx\`, \`global-error.tsx\`, \`catchError\` |

For Server Actions, the docs recommend modelling expected errors as **return values** rather than \`try/catch\` + \`throw\`: the action returns \`{ message: 'Failed to create post' }\` and the form reads it from \`useActionState\`. Throwing should be reserved for situations the UI cannot meaningfully explain.`,
    },
    {
      title: "error.tsx: props, retry() and reset()",
      body: `\`error.tsx\` **must be a Client Component** (\`'use client'\`), because error boundaries rely on client-side React state. It receives:

- **\`error\`** (typed \`unknown\`): the thrown value. Errors from Server Components arrive as \`Error\` instances whose message is replaced in production by a generic message; a value thrown in a Client Component is passed as-is and may not be an \`Error\`, so narrow it with \`instanceof Error\`.
- **\`error.digest\`**: an identifier for errors forwarded from the server. Log it on the client and search for it in server logs to find the real stack trace.
- **\`retry()\`**: re-fetches **and** re-renders the boundary's children. If it succeeds, the fallback is replaced by the content. Added as \`unstable_retry\` in 16.2 and **stable since 16.3**.
- **\`reset()\`**: clears the error state and re-renders the children **without re-fetching**. Useful only when the error came from client state that has since changed.

> [!NOTE]
> **Historical:** before 16.2, \`error.tsx\` only received \`reset()\`, and tutorials typically wired it to the "Try again" button. Re-rendering with the same server payload often just threw again, which is why \`retry()\` became the recommended default.`,
      code: {
        language: "tsx",
        filename: "app/dashboard/error.tsx",
        code: `'use client' // Error boundaries must be Client Components

import { useEffect } from 'react'

export default function DashboardError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  useEffect(() => {
    // Send to your error reporting service (Sentry, Datadog, ...)
    const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined
    console.error('Dashboard failed', digest, error)
  }, [error])

  return (
    <div role="alert">
      <h2>We could not load your dashboard.</h2>
      <button onClick={() => retry()}>Try again</button>
    </div>
  )
}`,
      },
    },
    {
      title: "global-error.tsx and catchError",
      body: `**\`app/global-error.tsx\`** is the last line of defence. It catches errors thrown in the **root layout** (or root template), which no \`error.tsx\` can catch. Because it replaces the root layout while active, it must render its own \`<html>\` and \`<body>\` tags and should not depend on providers defined in the root layout. Since v15.2 it is also displayed in development.

**\`catchError\`** (from \`next/error\`, stable since 16.3) creates a reusable error boundary component you can place **anywhere**, not only at segment level. You pass a fallback function that receives your own props plus an \`ErrorInfo\` object with \`error\` and \`retry\`. Use it to isolate a widget (a chart, a comments list) so that its failure does not replace the whole page segment.

Error boundaries do **not** catch errors thrown in event handlers or in async code that runs after rendering (a \`setTimeout\`, an \`onClick\`). Catch those manually and store them in state. Errors thrown inside \`startTransition\` callbacks, however, do bubble to the nearest boundary.`,
      code: {
        language: "tsx",
        filename: "app/ui/widget-boundary.tsx",
        code: `'use client'

import { catchError, type ErrorInfo } from 'next/error'

function WidgetFallback(props: { title: string }, { error, retry }: ErrorInfo) {
  const message = error instanceof Error ? error.message : 'Unknown error'
  return (
    <section role="alert">
      <h3>{props.title} is unavailable</h3>
      <p>{message}</p>
      <button onClick={() => retry()}>Reload widget</button>
    </section>
  )
}

export default catchError(WidgetFallback)`,
      },
    },
  ],

  syntax: {
    body: "The special files of one segment and the boundaries they become. Every file is optional except `page.tsx` (to make the segment routable) and the root `layout.tsx`.",
    code: {
      language: "text",
      code: `app/
├── layout.tsx         → root <Layout> (must render <html> and <body>)
├── global-error.tsx   → catches errors in the root layout ('use client', own <html>/<body>)
├── error.tsx          → <ErrorBoundary> for app/page.tsx and all child segments
└── dashboard/
    ├── layout.tsx     → <Layout> (errors here bubble to app/error.tsx)
    ├── template.tsx   → <Template> (re-mounted on every navigation)
    ├── error.tsx      → <ErrorBoundary fallback={<Error />}>  ('use client')
    ├── loading.tsx    → <Suspense fallback={<Loading />}>
    ├── not-found.tsx  → <ErrorBoundary fallback={<NotFound />}>
    └── page.tsx       → <Page />`,
    },
  },

  examples: [
    {
      id: "basic-loading-skeleton",
      title: "A route-level loading skeleton",
      level: "basic",
      language: "tsx",
      filename: "app/orders/page.tsx",
      code: `// app/orders/loading.tsx exists next to this file:
//   export default function Loading() { return <OrdersSkeleton /> }

import { getOrders } from '@/lib/orders'

export default async function OrdersPage() {
  const orders = await getOrders() // slow query: the skeleton shows meanwhile
  return (
    <ul>
      {orders.map((o) => (
        <li key={o.id}>{o.number}: {o.total}</li>
      ))}
    </ul>
  )
}`,
      explanation: "Because `loading.tsx` exists in `app/orders/`, Next.js renders `<Suspense fallback={<Loading />}><OrdersPage /></Suspense>` inside the orders layout. Clicking a link to `/orders` shows the prefetched skeleton immediately; the list replaces it when `getOrders()` resolves. The layout and navigation stay interactive the whole time.",
    },
    {
      id: "hierarchy-model",
      title: "Modelling the component hierarchy",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const order = ["layout", "template", "error", "loading", "not-found", "page"];
const wrapper = {
  layout: "<Layout>",
  template: "<Template>",
  error: "<ErrorBoundary fallback={Error}>",
  loading: "<Suspense fallback={Loading}>",
  "not-found": "<ErrorBoundary fallback={NotFound}>",
  page: "<Page />",
};

function printSegment(files) {
  const present = order.filter((file) => files.includes(file));
  present.forEach((file, depth) => console.log("  ".repeat(depth) + wrapper[file]));
}

// The folder listing order does not matter: the hierarchy is fixed.
printSegment(["page", "loading", "error", "layout"]);`,
      expectedOutput: `<Layout>
  <ErrorBoundary fallback={Error}>
    <Suspense fallback={Loading}>
      <Page />`,
      explanation: "Next.js does not care in which order files appear on disk; it always nests them in the same order. Notice that the error boundary sits *inside* the layout and *outside* the Suspense boundary: a loading state can be replaced by an error, but the layout of the same segment is never covered by its own `error.tsx`.",
    },
    {
      id: "retry-vs-reset",
      title: "retry() re-fetches, reset() only re-renders",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `let attempts = 0;
async function loadSegment() {
  attempts++;
  if (attempts === 1) throw new Error("DB timeout"); // transient failure
  return "orders (attempt " + attempts + ")";
}

let lastResult = null; // the server payload the client currently holds

async function fetchAndRender() {
  try {
    lastResult = { ok: true, value: await loadSegment() };
  } catch (error) {
    lastResult = { ok: false, error };
  }
  return render();
}

function render() {
  return lastResult.ok ? "page: " + lastResult.value : "error.tsx: " + lastResult.error.message;
}

console.log(await fetchAndRender());
console.log("reset() ->", render());               // same payload, same error
console.log("retry() ->", await fetchAndRender()); // new request succeeds`,
      expectedOutput: `error.tsx: DB timeout
reset() -> error.tsx: DB timeout
retry() -> page: orders (attempt 2)`,
      explanation: "When the failure came from the server (a timeout, a flaky API), re-rendering the same result cannot fix it: `reset()` just shows the error again. `retry()` asks the server for the segment again, which is why it is the recommended recovery action since 16.3.",
    },
    {
      id: "expected-errors-action",
      title: "Expected errors as return values with useActionState",
      level: "advanced",
      language: "tsx",
      filename: "app/posts/new/form.tsx",
      code: `'use client'

import { useActionState } from 'react'
import { createPost } from './actions'

// actions.ts ('use server'):
// export async function createPost(prev: State, formData: FormData): Promise<State> {
//   const title = String(formData.get('title') ?? '')
//   if (title.length < 3) return { message: 'Title must have at least 3 characters' }
//   const res = await fetch(API_URL, { method: 'POST', body: JSON.stringify({ title }) })
//   if (!res.ok) return { message: 'Failed to create post, please try again' }
//   return { message: '' }
// }

export function NewPostForm() {
  const [state, formAction, pending] = useActionState(createPost, { message: '' })
  return (
    <form action={formAction}>
      <input name="title" required />
      {state.message && <p aria-live="polite">{state.message}</p>}
      <button disabled={pending}>{pending ? 'Saving…' : 'Create'}</button>
    </form>
  )
}`,
      explanation: "Validation failures and known API failures are *expected*: they are returned as state and rendered next to the form, keeping the user's input. Throwing here would replace the whole segment with `error.tsx` and lose the form. Reserve throwing for bugs and outages.",
    },
    {
      id: "real-world-dashboard",
      title: "Real world: isolating a fragile widget inside a dashboard",
      level: "real-world",
      language: "tsx",
      filename: "app/dashboard/page.tsx",
      code: `import { Suspense } from 'react'
import WidgetBoundary from '@/app/ui/widget-boundary' // built with catchError
import { RevenueChart } from './revenue-chart'         // calls a flaky analytics API
import { RecentOrders } from './recent-orders'

export default function DashboardPage() {
  return (
    <div className="grid grid-cols-2 gap-6">
      <WidgetBoundary title="Revenue">
        <Suspense fallback={<p>Loading revenue…</p>}>
          <RevenueChart />
        </Suspense>
      </WidgetBoundary>

      <Suspense fallback={<p>Loading orders…</p>}>
        <RecentOrders />
      </Suspense>
    </div>
  )
}
// app/dashboard/error.tsx still exists as the segment-level safety net.`,
      explanation: "If the analytics API fails, only the revenue card shows its fallback with a 'Reload widget' button; recent orders still render. `app/dashboard/error.tsx` remains as the safety net for anything else in the segment, and `global-error.tsx` covers the root layout. Layering boundaries from fine to coarse is how production dashboards degrade gracefully.",
    },
  ],

  internals: `### How the boundaries are built

When Next.js renders a route it walks the segments from the root to the leaf and, for each one, creates React elements in the fixed order Layout → Template → ErrorBoundary → Suspense → NotFound boundary → children. The \`error.tsx\` module is a Client Component, so the server only emits a **client reference** for it in the RSC payload; the browser downloads its JavaScript chunk and mounts a class-based error boundary with \`getDerivedStateFromError\`.

### What happens when a Server Component throws

1. During server rendering, the thrown error is caught by React. Next.js logs the full error on the server and computes a **digest** (a hash identifying it).
2. In production, the error forwarded to the client is replaced by a generic message plus the \`digest\`, so secrets in error messages are not exposed. In development, the original message is kept for debugging.
3. On the client, React finds the nearest error boundary above the failing component and renders its fallback with \`error\` and the recovery functions.
4. \`retry()\` triggers a new request for the segment's RSC payload and re-renders; \`reset()\` only clears the boundary's state.

### Loading states and prefetching

The \`loading.tsx\` fallback is part of what the router prefetches for a \`<Link>\` in the viewport. On click, the router can therefore render the new layout + fallback from its cache instantly, then fill the page in when the server's payload arrives. This is why a dynamic route without \`loading.tsx\` (and without a static shell) can feel unresponsive: nothing for it is known in advance.

> [!INFO]
> With Cache Components enabled, Next.js also validates at build time that uncached or runtime data accessed outside any \`<Suspense>\` boundary is intentional, which catches "loading.tsx does not cover my layout" mistakes before they ship.`,

  mistakes: [
    {
      title: "Forgetting 'use client' in error.tsx",
      explanation: "Error boundaries are client-side React features. An `error.tsx` without the directive fails the build with an error explaining that it must be a Client Component.",
      wrong: { language: "tsx", filename: "app/error.tsx", code: `export default function Error({ retry }: { retry: () => void }) {\n  return <button onClick={() => retry()}>Retry</button>\n}` },
      right: { language: "tsx", filename: "app/error.tsx", code: `'use client'\n\nexport default function Error({ retry }: { retry: () => void }) {\n  return <button onClick={() => retry()}>Retry</button>\n}` },
    },
    {
      title: "Expecting error.tsx to catch errors from the layout beside it",
      explanation: "The error boundary is rendered *inside* the same segment's layout. Errors thrown in `app/dashboard/layout.tsx` are caught by `app/error.tsx` (the parent), and errors in the root layout only by `app/global-error.tsx`.",
      wrong: { language: "text", code: `app/dashboard/layout.tsx  ← throws\napp/dashboard/error.tsx   ← expected to catch it (it will not)` },
      right: { language: "text", code: `app/error.tsx             ← catches errors from app/dashboard/layout.tsx\napp/global-error.tsx      ← catches errors from app/layout.tsx` },
    },
    {
      title: "Throwing for expected validation errors",
      explanation: "Throwing from a Server Action for an invalid form field swaps the whole segment for `error.tsx` and discards what the user typed. Return a state object instead and render it with `useActionState`.",
      wrong: { language: "typescript", code: `'use server'\nexport async function signup(prev: State, data: FormData) {\n  if (!String(data.get('email')).includes('@')) throw new Error('Invalid email')\n}` },
      right: { language: "typescript", code: `'use server'\nexport async function signup(prev: State, data: FormData) {\n  if (!String(data.get('email')).includes('@')) return { errors: { email: 'Enter a valid email' } }\n  return { errors: {} }\n}` },
    },
    {
      title: "global-error.tsx without <html> and <body>",
      explanation: "When active, `global-error.tsx` replaces the root layout entirely, so the document has no `<html>`/`<body>` unless the component renders them.",
      wrong: { language: "tsx", filename: "app/global-error.tsx", code: `'use client'\nexport default function GlobalError() {\n  return <h2>Something went wrong</h2>\n}` },
      right: { language: "tsx", filename: "app/global-error.tsx", code: `'use client'\nexport default function GlobalError({ retry }: { retry: () => void }) {\n  return (\n    <html>\n      <body>\n        <h2>Something went wrong</h2>\n        <button onClick={() => retry()}>Try again</button>\n      </body>\n    </html>\n  )\n}` },
    },
    {
      title: "Relying on error boundaries for event-handler errors",
      explanation: "Errors thrown inside `onClick` or a `setTimeout` happen after rendering, so no boundary catches them. Catch them and store the error in state, or run the work inside `startTransition`, whose errors do reach the nearest boundary.",
    },
  ],

  bestPractices: [
    "Add `app/error.tsx` and `app/global-error.tsx` to every project on day one; they are the safety net for everything else.",
    "Place `loading.tsx` on segments whose pages await slow data, and make the skeleton match the final layout to avoid layout shift.",
    "Keep loading UI light: no data fetching, no heavy client libraries.",
    "Use `retry()` for the 'Try again' button; use `reset()` only when the failure came from client state that has changed.",
    "Report `error.digest` from `error.tsx` to your monitoring tool so client reports can be matched with server logs.",
    "Wrap independent, failure-prone widgets with a `catchError` boundary so one failure does not blank a whole page.",
    "Model expected failures (validation, known API errors) as return values rather than thrown exceptions.",
  ],

  interview: [
    {
      question: "What does loading.tsx actually do in the App Router?",
      answer: "It provides the `fallback` of a React `<Suspense>` boundary that Next.js wraps around the segment's page and nested segments. The fallback is prefetched, so it can show instantly on navigation while the server renders the page. It does not wrap the layout, template or error boundary of the same segment, so uncached reads in a layout are not covered.",
      level: "beginner",
    },
    {
      question: "Why can't app/dashboard/error.tsx catch an error thrown in app/dashboard/layout.tsx?",
      answer: "Because of the component hierarchy: the segment's `<ErrorBoundary>` is rendered as a child of its `<Layout>`. A boundary only catches errors from its descendants, so the layout's error propagates to the parent segment's `error.tsx`. For the root layout, only `global-error.tsx` can catch it, and it must render its own `<html>` and `<body>`.",
      level: "intermediate",
    },
    {
      question: "What is error.digest and why does production hide error messages?",
      answer: "Errors thrown in Server Components may contain sensitive details (SQL, tokens, internal hostnames). In production, Next.js forwards a generic message plus a `digest` to the client instead of the original message. The digest identifies the error so you can correlate a client report with the full stack trace in server logs.",
      level: "intermediate",
    },
    {
      question: "When would you choose retry() over reset() in an error boundary?",
      answer: "`retry()` re-fetches the segment from the server and re-renders it, so it can recover from transient server-side failures. `reset()` only clears the boundary's state and re-renders with the same data, which helps only when the error depended on client state that has since changed. `retry()` became stable in 16.3 and is the recommended default.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "component-hierarchy",
      title: "Build the segment component hierarchy",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `componentHierarchy(files)` that receives the special files present in one segment folder (in any order, without extensions) and returns the wrapper order as a string joined with `\" > \"`. Use these names: `layout` → `Layout`, `template` → `Template`, `error` → `ErrorBoundary`, `loading` → `Suspense`, `not-found` → `NotFoundBoundary`, `page` → `Page`. Ignore any other file names.",
      requirements: ["Follow the fixed order Layout > Template > ErrorBoundary > Suspense > NotFoundBoundary > Page", "Include only files that are present", "Ignore unknown files"],
      input: `componentHierarchy(["loading", "page", "layout", "error"])`,
      expectedOutput: `"Layout > ErrorBoundary > Suspense > Page"`,
      starter: `function componentHierarchy(files) {
  // Map each known special file to its wrapper name and
  // return them in the order Next.js nests them.
  return "";
}
`,
      hints: [
        "The order never depends on the input order: start from a fixed list of the six special files.",
        "Filter the fixed list by `files.includes(name)` and map each entry to its display name.",
        "Join the result with `\" > \"`.",
      ],
      tests: [
        { description: "only a page", call: `componentHierarchy(["page"])`, expected: "Page" },
        { description: "layout and page", call: `componentHierarchy(["page", "layout"])`, expected: "Layout > Page" },
        { description: "loading and error", call: `componentHierarchy(["loading", "page", "layout", "error"])`, expected: "Layout > ErrorBoundary > Suspense > Page" },
        { description: "all six files shuffled", call: `componentHierarchy(["page", "not-found", "template", "loading", "error", "layout"])`, expected: "Layout > Template > ErrorBoundary > Suspense > NotFoundBoundary > Page" },
        { description: "template and not-found only", call: `componentHierarchy(["not-found", "template", "page"])`, expected: "Template > NotFoundBoundary > Page", hidden: true },
        { description: "unknown files are ignored", call: `componentHierarchy(["page", "utils", "layout", "button"])`, expected: "Layout > Page", hidden: true },
      ],
      solution: `function componentHierarchy(files) {
  const order = [
    ["layout", "Layout"],
    ["template", "Template"],
    ["error", "ErrorBoundary"],
    ["loading", "Suspense"],
    ["not-found", "NotFoundBoundary"],
    ["page", "Page"],
  ];
  return order
    .filter(([file]) => files.includes(file))
    .map(([, name]) => name)
    .join(" > ");
}`,
      explanation: "The hierarchy is a property of the framework, not of the folder listing, so the solution iterates over a fixed order and keeps the entries that exist. This is exactly why an `error.tsx` can show instead of a loading state (it is outside the Suspense boundary) and why a layout is never covered by its own segment's error or loading UI.",
    },
    {
      kind: "code",
      id: "find-error-boundary",
      title: "Which error boundary catches it?",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `findErrorBoundary(segments, index, throwingIn)`. `segments` lists route segments from the root to the leaf, e.g. `[{ name: \"app\", hasError: true }, { name: \"dashboard\", hasError: false }]`. An error is thrown in segment `index`, either in its `\"page\"` or its `\"layout\"`. Return the file that catches it, like `\"app/error.tsx\"` (use the segment name) or `\"global-error.tsx\"` when no `error.tsx` applies.",
      requirements: [
        "A page error is caught by the same segment's error.tsx if present",
        "A layout error skips its own segment and starts at the parent",
        "Walk towards the root; fall back to global-error.tsx",
      ],
      input: `findErrorBoundary([{ name: "app", hasError: true }, { name: "dashboard", hasError: true }], 1, "layout")`,
      expectedOutput: `"app/error.tsx"`,
      starter: `function findErrorBoundary(segments, index, throwingIn) {
  // Walk up from the right starting segment.
  return "global-error.tsx";
}
`,
      hints: [
        "Decide the starting index first: `index` for a page, `index - 1` for a layout.",
        "Loop downwards to 0 and return the first segment with `hasError`.",
        "If the loop finishes, the only boundary left is `global-error.tsx`.",
      ],
      tests: [
        { description: "page error caught by its own segment", call: `findErrorBoundary([{ name: "app", hasError: true }, { name: "dashboard", hasError: true }], 1, "page")`, expected: "dashboard/error.tsx" },
        { description: "layout error goes to the parent", call: `findErrorBoundary([{ name: "app", hasError: true }, { name: "dashboard", hasError: true }], 1, "layout")`, expected: "app/error.tsx" },
        { description: "bubbles past segments without error.tsx", call: `findErrorBoundary([{ name: "app", hasError: true }, { name: "shop", hasError: false }, { name: "cart", hasError: false }], 2, "page")`, expected: "app/error.tsx" },
        { description: "root layout error needs global-error", call: `findErrorBoundary([{ name: "app", hasError: true }], 0, "layout")`, expected: "global-error.tsx" },
        { description: "root page error caught by app/error.tsx", call: `findErrorBoundary([{ name: "app", hasError: true }, { name: "blog", hasError: false }], 0, "page")`, expected: "app/error.tsx", hidden: true },
        { description: "no error files anywhere", call: `findErrorBoundary([{ name: "app", hasError: false }, { name: "a", hasError: false }], 1, "page")`, expected: "global-error.tsx", hidden: true },
      ],
      solution: `function findErrorBoundary(segments, index, throwingIn) {
  // error.tsx is rendered inside its own segment's layout,
  // so a layout error must start looking at the parent.
  const start = throwingIn === "layout" ? index - 1 : index;
  for (let i = start; i >= 0; i--) {
    if (segments[i].hasError) return segments[i].name + "/error.tsx";
  }
  return "global-error.tsx";
}`,
      explanation: "Error boundaries only catch errors from their descendants. A segment's page is a descendant of that segment's error boundary, but its layout is the boundary's parent, so the search starts one level up. Errors bubble until a boundary is found; the root layout's own errors can only be caught by `global-error.tsx`.",
    },
    {
      kind: "self-check",
      id: "harden-dashboard",
      title: "Add loading and error UI to a dashboard",
      difficulty: "medium",
      language: "tsx",
      prompt: "In a Next.js 16 app with `app/dashboard/page.tsx` that awaits two slow queries, add: a skeleton `loading.tsx`, an `error.tsx` with a retry button that logs the digest, a root `global-error.tsx`, and a `catchError` boundary around one widget. Then throw an error deliberately in the widget, in the page and in `app/dashboard/layout.tsx`, and note which UI appears each time.",
      requirements: ["loading.tsx skeleton", "error.tsx with retry() and digest logging", "global-error.tsx with html/body", "catchError widget boundary"],
      hints: ["Start with `app/dashboard/loading.tsx` and `app/dashboard/error.tsx`.", "Remember the layout throw is caught one level up, by `app/error.tsx` or `global-error.tsx`."],
      checklist: [
        "`app/dashboard/error.tsx` starts with 'use client' and calls `retry()` from its button",
        "Throwing in the widget shows only the widget fallback; the rest of the page still renders",
        "Throwing in `app/dashboard/page.tsx` shows `app/dashboard/error.tsx` while the dashboard layout stays visible",
        "Throwing in `app/dashboard/layout.tsx` shows the parent `app/error.tsx` (or global-error if absent)",
        "`app/global-error.tsx` renders its own `<html>` and `<body>`",
      ],
      solution: `// app/dashboard/loading.tsx
export default function Loading() { return <DashboardSkeleton /> }

// app/dashboard/error.tsx
'use client'
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { report((error as { digest?: string }).digest) }, [error])
  return <button onClick={() => retry()}>Try again</button>
}

// app/global-error.tsx
'use client'
export default function GlobalError({ retry }: { retry: () => void }) {
  return <html><body><h2>Something went wrong</h2><button onClick={() => retry()}>Try again</button></body></html>
}

// app/dashboard/page.tsx: <WidgetBoundary title="Revenue"><RevenueChart /></WidgetBoundary>`,
      explanation: "Layered boundaries isolate failures at the smallest sensible scope: widget → segment → parent segment → whole document. Testing each throw location builds an accurate mental model of the component hierarchy.",
    },
  ],

  quiz: [
    {
      id: "q-loading-wraps",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "`app/shop/loading.tsx` exists. Which of these does its Suspense boundary wrap?",
      options: ["`app/shop/layout.tsx`", "`app/shop/page.tsx` and nested segments", "`app/shop/error.tsx`", "The root layout"],
      answer: 1,
      optionNotes: ["The layout sits outside the boundary so it stays interactive.", null, "The error boundary is outside (above) the Suspense boundary.", "Boundaries only apply to their own segment and below."],
      explanation: "In the hierarchy Layout > Template > ErrorBoundary > Suspense > NotFound > Page, the loading boundary wraps the page and everything nested beneath it, but not the layout, template or error boundary of the same segment.",
    },
    {
      id: "q-use-client-error",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`error.tsx` can be a Server Component as long as it does not use hooks.",
      answer: false,
      explanation: "Error boundaries are a client-side React mechanism, so `error.tsx` must always start with `'use client'`, regardless of what it renders.",
    },
    {
      id: "q-which-catches",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Files: `app/error.tsx`, `app/admin/error.tsx`, `app/admin/layout.tsx`, `app/admin/page.tsx`. The **admin layout** throws. What does the user see?",
      options: ["`app/admin/error.tsx`", "`app/error.tsx`", "`global-error.tsx`", "A blank page"],
      answer: 1,
      optionNotes: ["That boundary is rendered inside the admin layout, so it cannot catch the layout's own errors.", null, "Only needed when the root layout throws or no error.tsx applies.", "An error boundary higher up exists, so a fallback is shown."],
      explanation: "A layout's errors bubble to the parent segment's error boundary. Here that is `app/error.tsx`.",
    },
    {
      id: "q-retry-reset",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "A Server Component failed because an upstream API timed out. Which recovery function in `error.tsx` can actually fix it?",
      options: ["`reset()`", "`retry()`", "`router.back()`", "Neither; only a full reload helps"],
      answer: 1,
      optionNotes: ["`reset()` re-renders with the same data, so the same error is shown.", null, "Navigating away does not recover the segment.", "`retry()` re-fetches the segment without a full reload."],
      explanation: "`retry()` (stable since 16.3) re-fetches and re-renders the boundary's children; `reset()` only clears error state and re-renders without re-fetching.",
    },
    {
      id: "q-event-handler",
      format: "multiple",
      category: "bug",
      difficulty: "hard",
      prompt: "Which thrown errors will **not** reach the nearest error boundary? (Select all that apply)",
      options: [
        "An error thrown inside a button's `onClick` handler",
        "An error thrown while a Server Component renders",
        "An error thrown inside a `setTimeout` callback",
        "An error thrown inside a `startTransition` callback",
      ],
      answers: [0, 2],
      explanation: "Boundaries catch errors during rendering. Event handlers and timers run after rendering, so their errors must be caught manually. Errors thrown in `startTransition` callbacks are re-thrown during rendering and do reach the nearest boundary.",
    },
    {
      id: "q-global-error-tags",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which file name catches errors thrown in the root layout? (Include the extension `.tsx`.)",
      accepted: ["global-error.tsx", "app/global-error.tsx"],
      explanation: "`app/global-error.tsx` replaces the root layout when active and must render its own `<html>` and `<body>`.",
    },
  ],

  recap: [
    "Each segment's special files nest as Layout > Template > ErrorBoundary > Suspense(loading) > NotFound boundary > Page.",
    "loading.tsx creates an instant, prefetched Suspense fallback for the page, not for the layout beside it.",
    "Return expected errors as values; throw only for unexpected failures caught by error boundaries.",
    "error.tsx must be a Client Component; it receives `error` (unknown), `retry()` (re-fetch, stable 16.3) and `reset()` (re-render only).",
    "Production hides Server Component error messages and exposes `error.digest` for log correlation.",
    "Layout errors bubble to the parent segment; root layout errors need global-error.tsx with its own html/body.",
    "catchError builds component-level boundaries; event-handler errors are never caught by boundaries.",
  ],

  flashcards: [
    { id: "fc-hierarchy", kind: "concept", front: "Order of special files in a segment?", back: "Layout > Template > ErrorBoundary (error) > Suspense (loading) > NotFound boundary > Page." },
    { id: "fc-retry", kind: "definition", front: "`retry()` vs `reset()` in error.tsx?", back: "`retry()` re-fetches and re-renders the boundary's children. `reset()` clears the error and re-renders **without** re-fetching." },
    { id: "fc-digest", kind: "concept", front: "What is `error.digest`?", back: "An identifier for an error forwarded from the server. Production hides the message; the digest lets you find the stack trace in server logs." },
    { id: "fc-layout-error", kind: "mistake", front: "Why doesn't `dashboard/error.tsx` catch `dashboard/layout.tsx` errors?", back: "The boundary is rendered inside that layout, so the error bubbles to the parent's error.tsx (or global-error.tsx for the root)." },
    { id: "fc-catcherror", kind: "syntax", front: "How do you create a component-level error boundary in Next.js 16.3+?", back: "`export default catchError(Fallback)` from `next/error`, where `Fallback(props, { error, retry })` renders the UI." },
  ],

  references: [
    { label: "Next.js: Error Handling", url: "https://nextjs.org/docs/app/getting-started/error-handling" },
    { label: "Next.js: loading.js", url: "https://nextjs.org/docs/app/api-reference/file-conventions/loading" },
    { label: "Next.js: error.js", url: "https://nextjs.org/docs/app/api-reference/file-conventions/error" },
    { label: "Next.js: catchError", url: "https://nextjs.org/docs/app/api-reference/functions/catchError" },
    { label: "React: Suspense", url: "https://react.dev/reference/react/Suspense" },
  ],
};

export default loadingAndErrorUi;
