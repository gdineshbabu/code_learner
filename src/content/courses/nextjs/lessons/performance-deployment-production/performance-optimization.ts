import type { Lesson } from "@/types/content";

const performanceOptimization: Lesson = {
  slug: "performance-optimization",
  title: "Performance Optimization",
  level: "expert",
  minutes: 40,
  summary: "Measure Core Web Vitals and use Server Components, code splitting, script strategies, prefetching, caching and parallel data fetching to make Next.js apps fast.",
  objectives: [
    "Explain LCP, INP and CLS, their thresholds, and which Next.js features influence each",
    "Reduce client JavaScript with Server Components, leaf Client Components and `next/dynamic`",
    "Load third-party scripts with the right `next/script` strategy",
    "Find and remove data waterfalls, and use prefetching and caching to make navigations instant",
  ],
  keyConcepts: ["Core Web Vitals", "LCP / INP / CLS", "Client bundle size", "next/dynamic", "next/script strategies", "Prefetching", "Data waterfalls", "React Compiler", "Bundle Analyzer", "useReportWebVitals"],

  what: `Performance optimization is the work of making pages **load fast**, **respond quickly to input** and **stay visually stable**. Google's **Core Web Vitals** quantify these three goals:

| Metric | Measures | Good | Poor |
|---|---|---|---|
| **LCP** (Largest Contentful Paint) | loading: when the main content appears | ≤ 2.5 s | > 4 s |
| **INP** (Interaction to Next Paint) | responsiveness to clicks/taps/keys | ≤ 200 ms | > 500 ms |
| **CLS** (Cumulative Layout Shift) | visual stability | ≤ 0.1 | > 0.25 |

Values in between are "needs improvement". Next.js ships many optimizations by default (prerendering, code splitting per route, image/font optimization, prefetching), but architecture decisions such as where you put \`'use client'\`, how you fetch data and what you cache matter more than any single setting.`,

  why: `Slow pages lose users and revenue: bounce rates climb sharply as load time grows, and Core Web Vitals are a Google ranking signal. In Next.js apps the common causes are predictable: too much client JavaScript (one \`'use client'\` at the top of the tree pulls everything into the bundle), sequential data fetching that delays the first byte, third-party tags blocking the main thread, unoptimized LCP images and dynamic routes without a loading state that make navigations feel stuck.

Knowing which feature addresses which metric lets you fix the real bottleneck instead of guessing.`,

  how: `Map each metric to the levers that move it:

- **LCP** depends on server response time (TTFB) and how quickly the largest element renders. Levers: prerendering and the static shell (served from a CDN), caching with \`use cache\`, streaming slow parts behind \`<Suspense>\`, \`preload\`/\`fetchPriority\` on the hero image, self-hosted fonts, avoiding waterfalls.
- **INP** depends on main-thread work during interactions. Levers: less client JavaScript (Server Components, smaller Client Components), lazy-loading heavy widgets with \`next/dynamic\`, deferring third-party scripts (\`lazyOnload\`/\`worker\`), \`useTransition\` for non-urgent updates, the React Compiler to avoid needless re-renders.
- **CLS** depends on unreserved space. Levers: \`next/image\` dimensions, \`next/font\` fallbacks, Suspense fallbacks with the same size as the final content.

Navigations are a fourth dimension: \`<Link>\` **prefetches** routes in the viewport (in production), so the next page's static shell or loading state is already in the client cache when the user clicks.`,

  subtopics: [
    {
      title: "Shrinking client JavaScript",
      body: `Every component in a \`'use client'\` module **and everything it imports** ships to the browser and must be parsed, executed and hydrated. Keep \`'use client'\` at the **leaves** (a \`<LikeButton>\`, not the whole page), pass Server Components as \`children\` into client wrappers, and keep large libraries (markdown parsers, date libraries, syntax highlighters) in Server Components where they cost zero client bytes.

For client code that is not needed immediately, \`next/dynamic\` splits it into a separate chunk loaded on demand. \`ssr: false\` skips server rendering for modules that touch \`window\` on import (it must be used from a Client Component). \`experimental.optimizePackageImports\` (many popular icon/UI libraries are optimized automatically) avoids loading whole barrel files.`,
      code: {
        language: "tsx",
        filename: "app/dashboard/chart-panel.tsx",
        code: `'use client'

import dynamic from 'next/dynamic'
import { useState } from 'react'

// Separate chunk, downloaded only when the panel is opened
const HeavyChart = dynamic(() => import('./heavy-chart'), {
  loading: () => <p>Loading chart…</p>,
  ssr: false, // the charting lib reads window on import
})

export function ChartPanel() {
  const [open, setOpen] = useState(false)
  return (
    <section>
      <button onClick={() => setOpen(true)}>Show chart</button>
      {open && <HeavyChart />}
    </section>
  )
}`,
      },
    },
    {
      title: "Third-party scripts with `next/script`",
      body: `Analytics, chat widgets and A/B testing tags are frequent INP and LCP killers. \`<Script>\` controls when they load:

| \`strategy\` | Loads | Use for |
|---|---|---|
| \`beforeInteractive\` | before any Next.js code and hydration (root layout only) | bot detection, cookie consent that must run first |
| \`afterInteractive\` (default) | early, after some hydration | tag managers, analytics |
| \`lazyOnload\` | during browser idle time | chat widgets, social embeds |
| \`worker\` (experimental) | in a web worker via Partytown | heavy third-party code off the main thread |

Scripts are deduplicated across navigations. Use \`onLoad\`/\`onReady\` for initialization code, and prefer purpose-built packages (\`@next/third-parties\`) for Google Tag Manager, Analytics and embeds.`,
    },
    {
      title: "Data fetching without waterfalls",
      body: `A **waterfall** happens when independent requests run one after another: \`await getUser()\` then \`await getOrders()\` doubles latency. In Server Components:

- start independent requests together with \`Promise.all\` (or start promises early and await later),
- **push data access down** to the component that needs it and wrap it in \`<Suspense>\` so slow parts stream while the rest of the page renders,
- deduplicate shared reads with React \`cache()\`; \`fetch\` calls with the same URL/options are memoized per request,
- cache results that do not change per request with \`use cache\` + \`cacheLife\` so they join the static shell.

Avoid client-side fetch-on-mount chains (\`useEffect\` → fetch → render child → fetch again) for initial data: fetch on the server instead.`,
    },
    {
      title: "Navigation speed: prefetching and instant navigations",
      body: `\`<Link>\` prefetches routes as links enter the viewport (production only). Since Next.js 16 the router deduplicates shared layouts and prefetches incrementally (only segments not already cached). With **Cache Components** and **Partial Prefetching**, the router prefetches each route's App Shell by default; \`prefetch={true}\` on a link additionally prefetches cached content that depends on that link's params or search params, at the cost of a server invocation per link.

Dynamic routes without a \`loading.tsx\` (or Suspense boundary) cannot show anything until the server responds, so a click feels unresponsive. The \`instant\` route segment config (Cache Components) lets Next.js validate in development that navigations into a segment render immediately. With Cache Components, navigations also preserve the previous route's state using React \`<Activity>\`.`,
    },
    {
      title: "Measuring: Web Vitals, bundle analysis and the compiler",
      body: `Measure before optimizing:

- **Field data**: \`useReportWebVitals\` (from \`next/web-vitals\`) in a small Client Component sends real-user LCP/INP/CLS to your analytics endpoint. Lab tools (Lighthouse) do not measure INP from real interactions.
- **Bundle analysis**: \`next experimental-analyze\` (Next.js 16.1+) inspects Turbopack bundles and import chains; \`@next/bundle-analyzer\` is the webpack equivalent.
- **Build tooling**: Turbopack is the default bundler for \`next dev\` and \`next build\` in Next.js 16. The **React Compiler** (\`reactCompiler: true\`, stable in 16 but not enabled by default) memoizes components automatically, reducing re-render cost for INP.

> [!TIP]
> Test production builds (\`next build && next start\`): development mode disables prefetching, adds dev-only checks and renders on demand, so its timings are not representative.`,
    },
  ],

  syntax: {
    body: "Reporting real-user Web Vitals from the root layout.",
    code: {
      language: "tsx",
      filename: "app/_components/web-vitals.tsx",
      code: `'use client'

import { useReportWebVitals } from 'next/web-vitals'

export function WebVitals() {
  useReportWebVitals((metric) => {
    // metric.name: 'LCP' | 'INP' | 'CLS' | 'FCP' | 'TTFB' ...
    const body = JSON.stringify({ name: metric.name, value: metric.value, rating: metric.rating, id: metric.id })
    navigator.sendBeacon?.('/api/vitals', body) || fetch('/api/vitals', { body, method: 'POST', keepalive: true })
  })
  return null
}

// app/layout.tsx: render <WebVitals /> inside <body>`,
    },
  },

  examples: [
    {
      id: "leaf-client",
      title: "Moving 'use client' to the leaf",
      level: "basic",
      language: "tsx",
      filename: "app/blog/[slug]/page.tsx",
      code: `import { getPost } from '@/lib/posts'
import { renderMarkdown } from '@/lib/markdown' // large library, stays on the server
import { LikeButton } from './like-button'     // 'use client', tiny

export default async function Post({ params }: PageProps<'/blog/[slug]'>) {
  const { slug } = await params
  const post = await getPost(slug)
  const html = await renderMarkdown(post.body)
  return (
    <article>
      <h1>{post.title}</h1>
      <div dangerouslySetInnerHTML={{ __html: html }} />
      <LikeButton postId={post.id} />
    </article>
  )
}`,
      explanation: "Only `LikeButton` and its imports reach the browser. If the page itself were marked `'use client'`, the markdown library, the data access code (which would fail anyway) and all rendering logic would be bundled and hydrated.",
    },
    {
      id: "waterfall-model",
      title: "Sequential vs parallel data loading",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const delay = (ms, value) => new Promise((r) => setTimeout(() => r(value), ms));
const getUser = () => delay(60, "user");
const getOrders = () => delay(60, "orders");

async function sequential() {
  const start = Date.now();
  await getUser();
  await getOrders(); // waits for getUser even though it does not need it
  return Date.now() - start;
}

async function parallel() {
  const start = Date.now();
  await Promise.all([getUser(), getOrders()]);
  return Date.now() - start;
}

const seq = await sequential();
const par = await parallel();
console.log("sequential takes about two delays:", seq >= 115);
console.log("parallel takes about one delay:", par < 110);`,
      expectedOutput: `sequential takes about two delays: true
parallel takes about one delay: true`,
      explanation: "Independent requests should start together. The same applies in Server Components: awaiting one fetch before starting the next adds their latencies, while `Promise.all` (or separate Suspense boundaries) overlaps them. The example prints comparisons rather than exact milliseconds because timer precision varies.",
    },
    {
      id: "scripts",
      title: "Loading third-party scripts deliberately",
      level: "advanced",
      language: "tsx",
      filename: "app/layout.tsx",
      code: `import Script from 'next/script'
import { GoogleTagManager } from '@next/third-parties/google'

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en">
      <body>
        {children}
        <GoogleTagManager gtmId="GTM-XXXX" />
        <Script
          src="https://widget.support.example/chat.js"
          strategy="lazyOnload"            // idle time: never competes with LCP or input
          onLoad={() => console.log('chat ready')}
        />
      </body>
    </html>
  )
}`,
      explanation: "The tag manager loads after hydration via an optimized component; the chat widget loads only when the browser is idle. Event handlers such as `onLoad` require the `<Script>` to be rendered from a Client Component or a layout; scripts are injected once and survive navigations.",
    },
    {
      id: "streaming-dashboard",
      title: "Real-world: a dashboard that streams and caches",
      level: "real-world",
      language: "tsx",
      filename: "app/dashboard/page.tsx",
      code: `import { Suspense } from 'react'
import { cacheLife, cacheTag } from 'next/cache'
import { RevenueChart } from './revenue-chart'   // async Server Component, slow
import { LatestInvoices } from './invoices'      // async Server Component
import { CardsSkeleton, ChartSkeleton } from './skeletons'

async function KpiCards() {
  'use cache'
  cacheLife('minutes')
  cacheTag('kpis')
  const kpis = await db.kpi.summary()           // same for every user: cache it
  return <Cards data={kpis} />
}

export default function Dashboard() {
  return (
    <main>
      <h1>Dashboard</h1>                         {/* static shell */}
      <KpiCards />                               {/* cached, part of the shell */}
      <Suspense fallback={<ChartSkeleton />}>    {/* sized like the chart: no CLS */}
        <RevenueChart />
      </Suspense>
      <Suspense fallback={<CardsSkeleton />}>
        <LatestInvoices />
      </Suspense>
    </main>
  )
}`,
      explanation: "The heading and cached KPIs arrive immediately (good LCP/TTFB), two independent slow sections stream in parallel behind skeletons of the right size (no waterfall, no CLS), and the KPIs are refreshed at most every few minutes or when the `kpis` tag is revalidated.",
    },
  ],

  internals: `### Why client JavaScript costs so much

Server Components render to the RSC payload and HTML; their code never runs in the browser. Client Components are bundled per route: the browser downloads the chunks, parses and compiles them, executes them and **hydrates** (attaches event handlers by re-running the components). Long hydration tasks block the main thread, which is exactly what INP penalises. Turbopack (default in 16) splits bundles per route and per \`next/dynamic\` import, and tree-shakes unused exports; barrel files with side effects defeat tree-shaking, which \`optimizePackageImports\` works around.

### How prefetching makes navigation fast

Visible \`<Link>\`s trigger background requests for route segments (RSC payloads, not HTML). The client router stores them in its cache keyed by segment, so a click can render shared layouts from cache, show the prefetched static shell or \`loading.tsx\` immediately, and stream the remainder. Next.js 16's router deduplicates shared layouts across prefetches and only requests segments it does not already hold, trading more small requests for less total transfer.

### Where the static shell comes from

With Cache Components, everything that completes during prerendering (static markup, \`use cache\` results, Suspense fallbacks) becomes a static shell that a CDN can serve without hitting your server, which is why caching decisions directly improve TTFB and LCP.`,

  mistakes: [
    {
      title: "Marking a whole page or layout `'use client'`",
      explanation: "Placing `'use client'` high in the tree turns every imported module into client code, bloating bundles and hydration time. Keep the boundary at interactive leaves and pass server-rendered content as `children`.",
      wrong: { language: "tsx", filename: "app/layout.tsx", code: `'use client'\nimport { ThemeProvider } from './theme'\nexport default function Layout({ children }) { /* entire app is now client code */ }` },
      right: { language: "tsx", filename: "app/layout.tsx", code: `import { ThemeProvider } from './theme-provider' // 'use client' lives here\nexport default function Layout({ children }) {\n  return <html><body><ThemeProvider>{children}</ThemeProvider></body></html>\n}` },
    },
    {
      title: "Sequential awaits for independent data",
      explanation: "Each `await` in sequence adds full network latency. Start independent requests together or split them into separate Suspense boundaries.",
      wrong: { language: "tsx", code: `const user = await getUser(id)\nconst stats = await getStats(id) // does not depend on user` },
      right: { language: "tsx", code: `const [user, stats] = await Promise.all([getUser(id), getStats(id)])` },
    },
    {
      title: "Loading heavy third-party scripts eagerly",
      explanation: "A chat widget in a plain `<script>` tag or with `beforeInteractive` competes with your own code for bandwidth and the main thread. Use `lazyOnload` (or `worker`) for non-critical tags.",
      wrong: { language: "tsx", code: `<Script src="https://chat.example/widget.js" strategy="beforeInteractive" />` },
      right: { language: "tsx", code: `<Script src="https://chat.example/widget.js" strategy="lazyOnload" />` },
    },
    {
      title: "Measuring performance in `next dev`",
      explanation: "Development mode compiles on demand, skips prefetching and adds debugging overhead. Always measure with `next build && next start` (or a preview deployment) and real-user field data.",
    },
  ],

  bestPractices: [
    "Set a performance budget (e.g. LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 at the 75th percentile) and track field data with `useReportWebVitals`.",
    "Default to Server Components; keep `'use client'` at interactive leaves and lazy-load heavy client widgets with `next/dynamic`.",
    "Fetch independent data in parallel, push slow reads behind `<Suspense>`, and cache shared data with `use cache` + `cacheLife`.",
    "Give dynamic routes a `loading.tsx` or Suspense fallback so navigations respond instantly.",
    "Load third-party scripts with the least eager `next/script` strategy that still works.",
    "Inspect bundles with `next experimental-analyze` (Turbopack) or `@next/bundle-analyzer` (webpack) after adding dependencies.",
  ],

  interview: [
    {
      question: "Which Next.js features affect LCP, INP and CLS respectively?",
      answer: "LCP: prerendering/static shell from a CDN, caching, streaming, image `preload`/`fetchPriority`, self-hosted fonts, avoiding waterfalls. INP: less client JS via Server Components and leaf Client Components, `next/dynamic`, deferred third-party scripts, transitions and the React Compiler. CLS: `next/image` dimensions, `next/font` fallbacks and correctly sized Suspense fallbacks.",
      level: "intermediate",
    },
    {
      question: "How would you diagnose a slow INP on a Next.js page?",
      answer: "Collect field INP with `useReportWebVitals` to find the affected route and interaction, reproduce it in a production build with the DevTools Performance panel to see long tasks, then look for oversized hydration (high `'use client'` boundaries), heavy event handlers, third-party scripts on the main thread and unnecessary re-renders. Fix by moving code to the server, splitting with `next/dynamic`, deferring scripts and using `useTransition` or the React Compiler.",
      level: "advanced",
    },
    {
      question: "What is a request waterfall and how do Server Components help avoid it?",
      answer: "A waterfall is a chain of requests that start only after the previous one finishes, adding their latencies. Server Components fetch close to the data source, can start independent requests with `Promise.all`, and can split slow parts into separate Suspense boundaries that resolve in parallel, instead of client components fetching in nested `useEffect`s after each render.",
      level: "intermediate",
    },
    {
      question: "Why might more prefetch requests in Next.js 16 still be faster?",
      answer: "The new router prefetches per segment, deduplicates shared layouts and only fetches segments not already cached. That produces more individual requests but much less total transfer and reuse of cached layouts, so navigations need less data.",
      level: "expert",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "audit-vitals",
      title: "Rate Core Web Vitals",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`auditVitals(metrics)\`. \`metrics\` may contain \`LCP\` (ms), \`INP\` (ms), \`CLS\` (unitless), \`FCP\` (ms) and \`TTFB\` (ms). Thresholds (good ≤ first value, poor > second value, otherwise "needs-improvement"):

| Metric | good ≤ | poor > |
|---|---|---|
| LCP | 2500 | 4000 |
| INP | 200 | 500 |
| CLS | 0.1 | 0.25 |
| FCP | 1800 | 3000 |
| TTFB | 800 | 1800 |

Return an object with a rating for each metric present, plus \`overall\`: the **worst** rating among the Core Web Vitals present (LCP, INP, CLS), or \`"unknown"\` if none of them is present. Ratings are \`"good"\`, \`"needs-improvement"\`, \`"poor"\`.`,
      requirements: ["Use inclusive good thresholds and exclusive poor thresholds", "Only rate metrics that are present", "Compute overall from LCP, INP and CLS only"],
      input: `auditVitals({ LCP: 2100, INP: 350, CLS: 0.02 })`,
      expectedOutput: `{ LCP: "good", INP: "needs-improvement", CLS: "good", overall: "needs-improvement" }`,
      starter: `function auditVitals(metrics) {
  const result = {};
  for (const name of Object.keys(metrics)) result[name] = "good";
  result.overall = "good";
  return result;
}
`,
      hints: [
        "Store thresholds in an object: `{ LCP: [2500, 4000], ... }`.",
        "Rank ratings with an array `[\"good\", \"needs-improvement\", \"poor\"]` and keep the highest index for `overall`.",
        "Boundary values count as the better rating: 2500 ms LCP is still good.",
      ],
      tests: [
        { description: "mixed ratings", call: `auditVitals({ LCP: 2100, INP: 350, CLS: 0.02 })`, expected: { LCP: "good", INP: "needs-improvement", CLS: "good", overall: "needs-improvement" } },
        { description: "poor CLS dominates", call: `auditVitals({ LCP: 1200, CLS: 0.3 })`, expected: { LCP: "good", CLS: "poor", overall: "poor" } },
        { description: "boundary values are good", call: `auditVitals({ LCP: 2500, INP: 200, CLS: 0.1 })`, expected: { LCP: "good", INP: "good", CLS: "good", overall: "good" } },
        { description: "non-core metrics do not affect overall", call: `auditVitals({ TTFB: 2000, FCP: 1000 })`, expected: { TTFB: "poor", FCP: "good", overall: "unknown" } },
        { description: "upper boundary is still needs-improvement", call: `auditVitals({ LCP: 4000, INP: 501 })`, expected: { LCP: "needs-improvement", INP: "poor", overall: "poor" }, hidden: true },
      ],
      solution: `function auditVitals(metrics) {
  const thresholds = {
    LCP: [2500, 4000],
    INP: [200, 500],
    CLS: [0.1, 0.25],
    FCP: [1800, 3000],
    TTFB: [800, 1800],
  };
  const ranks = ["good", "needs-improvement", "poor"];
  const result = {};
  let worst = -1;

  for (const [name, value] of Object.entries(metrics)) {
    const t = thresholds[name];
    if (!t) continue;
    const rank = value <= t[0] ? 0 : value <= t[1] ? 1 : 2;
    result[name] = ranks[rank];
    if (["LCP", "INP", "CLS"].includes(name)) worst = Math.max(worst, rank);
  }

  result.overall = worst === -1 ? "unknown" : ranks[worst];
  return result;
}`,
      explanation: "The thresholds are the official web.dev values. A page passes Core Web Vitals only if all three core metrics are good (usually measured at the 75th percentile of real users), which is why `overall` takes the worst rating. FCP and TTFB are diagnostic metrics that explain a slow LCP but are not part of the pass/fail assessment.",
    },
    {
      kind: "code",
      id: "critical-path",
      title: "Compute the minimum load time of a data plan",
      difficulty: "hard",
      language: "javascript",
      prompt: `A page needs several data requests. Each task is \`{ ms, deps }\` where \`deps\` lists tasks that must finish first. Independent tasks run in parallel.

Write \`minLoadTime(tasks)\` that returns the minimum total time to finish all tasks (the length of the critical path), and \`waterfallTime(tasks)\` that returns the time if every task ran sequentially (sum of all \`ms\`).

Example: \`{ user: { ms: 100, deps: [] }, orders: { ms: 200, deps: ["user"] }, ads: { ms: 150, deps: [] } }\` → \`minLoadTime\` is \`300\` (user → orders), \`waterfallTime\` is \`450\`.`,
      requirements: ["Respect dependencies", "Run independent tasks in parallel", "Memoize finish times so shared dependencies are computed once"],
      input: `minLoadTime({ user: { ms: 100, deps: [] }, orders: { ms: 200, deps: ["user"] }, ads: { ms: 150, deps: [] } })`,
      expectedOutput: `300`,
      starter: `function minLoadTime(tasks) {
  return 0;
}

function waterfallTime(tasks) {
  return 0;
}
`,
      hints: [
        "A task's finish time = its `ms` + the maximum finish time of its dependencies (0 if none).",
        "Write a recursive `finish(name)` with a `Map` cache.",
        "The answer is the maximum finish time over all tasks.",
      ],
      tests: [
        { description: "chain plus independent task", call: `minLoadTime({ user: { ms: 100, deps: [] }, orders: { ms: 200, deps: ["user"] }, ads: { ms: 150, deps: [] } })`, expected: 300 },
        { description: "waterfall sums everything", call: `waterfallTime({ user: { ms: 100, deps: [] }, orders: { ms: 200, deps: ["user"] }, ads: { ms: 150, deps: [] } })`, expected: 450 },
        { description: "all independent", call: `minLoadTime({ a: { ms: 50, deps: [] }, b: { ms: 80, deps: [] }, c: { ms: 30, deps: [] } })`, expected: 80 },
        { description: "diamond dependency", call: `minLoadTime({ session: { ms: 20, deps: [] }, profile: { ms: 100, deps: ["session"] }, cart: { ms: 60, deps: ["session"] }, recs: { ms: 40, deps: ["profile", "cart"] } })`, expected: 160, hidden: true },
        { description: "empty plan", call: `minLoadTime({})`, expected: 0, hidden: true },
      ],
      solution: `function minLoadTime(tasks) {
  const memo = new Map();
  function finish(name) {
    if (memo.has(name)) return memo.get(name);
    const task = tasks[name];
    const start = Math.max(0, ...task.deps.map(finish));
    const end = start + task.ms;
    memo.set(name, end);
    return end;
  }
  return Math.max(0, ...Object.keys(tasks).map(finish));
}

function waterfallTime(tasks) {
  return Object.values(tasks).reduce((sum, task) => sum + task.ms, 0);
}`,
      explanation: "The critical path is the lower bound on page data latency: only true dependencies should be sequential. The gap between `waterfallTime` and `minLoadTime` is the latency you lose by awaiting independent requests one after another. In Next.js you realise the critical path with `Promise.all` and separate Suspense boundaries.",
    },
  ],

  quiz: [
    {
      id: "q-inp-threshold",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the \"good\" threshold for Interaction to Next Paint (INP)?",
      options: ["≤ 100 ms", "≤ 200 ms", "≤ 500 ms", "≤ 2.5 s"],
      answer: 1,
      optionNotes: ["100 ms was the old FID threshold.", null, "Above 500 ms is poor.", "2.5 s is the LCP threshold."],
      explanation: "INP is good at ≤ 200 ms and poor above 500 ms (75th percentile of page visits).",
    },
    {
      id: "q-use-client-cost",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A team adds `'use client'` to `app/layout.tsx` to use a theme context. What is the main performance consequence?",
      options: [
        "None: layouts are always server-rendered",
        "Every module imported by the layout becomes client code, increasing bundle size and hydration work",
        "The app stops prefetching links",
        "Metadata stops working only on this layout",
      ],
      answer: 1,
      explanation: "The `'use client'` boundary includes all imports below it. Put the provider in its own Client Component and keep the layout a Server Component that renders `{children}` inside it.",
    },
    {
      id: "q-script-strategy",
      format: "single",
      category: "completion",
      difficulty: "medium",
      prompt: "Which `next/script` strategy loads a support chat widget during browser idle time?",
      options: ["beforeInteractive", "afterInteractive", "lazyOnload", "eager"],
      answer: 2,
      optionNotes: ["Runs before hydration; only for scripts that must run first.", "The default; loads early after hydration begins.", null, "Not a `next/script` strategy."],
      explanation: "`lazyOnload` defers the script until the browser is idle, so it does not compete with LCP or input handling.",
    },
    {
      id: "q-dev-measure",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Link prefetching works the same in `next dev` as in production, so dev-mode navigation timings are representative.",
      answer: false,
      explanation: "Prefetching only runs in production builds, and dev mode compiles on demand. Measure with `next build && next start`.",
    },
    {
      id: "q-waterfall-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`getA` and `getB` each take 100 ms and are independent. Roughly how long does this Server Component wait before rendering?",
      code: { language: "tsx", code: `const a = await getA()\nconst b = await getB()\nreturn <View a={a} b={b} />` },
      options: ["~100 ms", "~200 ms", "~0 ms because Server Components are cached", "It depends on the client's network"],
      answer: 1,
      explanation: "The second request only starts after the first finishes. `Promise.all([getA(), getB()])` would take about 100 ms.",
    },
    {
      id: "q-inp-fixes",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which changes reduce INP? (Select all that apply)",
      options: ["Moving a markdown renderer from a Client Component to a Server Component", "Lazy-loading a rich-text editor with `next/dynamic`", "Adding `preload` to the hero image", "Deferring a third-party tag with `lazyOnload`"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Image preloading improves LCP, not interaction latency.", null],
      explanation: "INP improves when less JavaScript competes for the main thread during interactions: less client code, code loaded on demand and deferred third-party scripts.",
    },
  ],

  recap: [
    "Core Web Vitals: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 (good, at the 75th percentile).",
    "Client JavaScript is the main INP cost: default to Server Components, keep `'use client'` at leaves, split with `next/dynamic`.",
    "Load third-party scripts with `next/script` strategies (`afterInteractive`, `lazyOnload`, `worker`).",
    "Avoid waterfalls with `Promise.all`, Suspense boundaries and React `cache()`; cache shared data with `use cache`.",
    "`<Link>` prefetching (incremental and deduplicated in 16) plus `loading.tsx` makes navigations instant.",
    "Measure with production builds, `useReportWebVitals` field data and bundle analysis (`next experimental-analyze`).",
  ],

  flashcards: [
    { id: "fc-cwv", kind: "definition", front: "Core Web Vitals thresholds (good)", back: "LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1." },
    { id: "fc-dynamic", kind: "syntax", front: "Lazy-load a client-only component", back: "`const Chart = dynamic(() => import('./chart'), { ssr: false, loading: () => <p>…</p> })` inside a Client Component." },
    { id: "fc-leaf", kind: "concept", front: "Why put `'use client'` at the leaves?", back: "Everything a client module imports is bundled and hydrated; leaves keep the client bundle small." },
    { id: "fc-waterfall", kind: "mistake", front: "Two independent `await`s in a row", back: "A waterfall: latencies add up. Use `Promise.all` or separate Suspense boundaries." },
    { id: "fc-vitals-hook", kind: "syntax", front: "How do you collect field Web Vitals in Next.js?", back: "`useReportWebVitals` from `next/web-vitals` in a Client Component rendered in the root layout." },
  ],

  references: [
    { label: "web.dev: Web Vitals", url: "https://web.dev/articles/vitals" },
    { label: "Next.js: Lazy loading", url: "https://nextjs.org/docs/app/guides/lazy-loading" },
    { label: "Next.js: Script component", url: "https://nextjs.org/docs/app/api-reference/components/script" },
    { label: "Next.js: Package bundling and analysis", url: "https://nextjs.org/docs/app/guides/package-bundling" },
    { label: "Next.js: Linking and navigating (prefetching)", url: "https://nextjs.org/docs/app/getting-started/linking-and-navigating" },
    { label: "Next.js: useReportWebVitals", url: "https://nextjs.org/docs/app/api-reference/functions/use-report-web-vitals" },
  ],
};

export default performanceOptimization;
