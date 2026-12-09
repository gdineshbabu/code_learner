import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Performance optimisation                                          */
/* -------------------------------------------------------------------------- */

const performanceOptimisation: Lesson = {
  slug: "performance-optimisation",
  title: "Performance Optimisation: Measure, Colocate, Virtualise, Defer",
  level: "advanced",
  minutes: 40,
  summary: "Find real bottlenecks with the Profiler and Web Vitals, then fix them with state colocation, composition, virtualization, debouncing, transitions and smaller bundles.",
  objectives: [
    "Measure render cost with the React DevTools Profiler and the <Profiler> API before changing code",
    "Relate React rendering work to Web Vitals (INP, LCP, CLS) that users actually feel",
    "Reduce re-render scope with state colocation and the 'lift content up' composition trick",
    "Render huge lists with windowing (virtualization) and compute the visible range yourself",
    "Keep input responsive with debouncing, useTransition and useDeferredValue",
    "Shrink the JavaScript that has to download, parse and execute before the app is interactive",
  ],
  keyConcepts: ["React Profiler", "actualDuration vs baseDuration", "INP / LCP", "State colocation", "Lifting content up", "Virtualization", "Debouncing", "Transitions", "Bundle size"],

  what: `**Performance optimisation** in React is the practice of making an application *feel* fast: pages appear quickly, typing and clicking respond immediately, and scrolling never stutters.

In React apps, slowness almost always comes from one of three sources:

1. **Too much rendering work**: a state change re-renders far more components than needed, or a single component does expensive work on every render.
2. **Too much DOM**: thousands of rows or nodes are mounted at once.
3. **Too much JavaScript**: a large bundle must be downloaded, parsed and executed before anything is interactive.

Each source has a different fix, so the first rule of optimisation is to **measure which one you have**.`,

  why: `Users abandon slow interfaces. Google's Core Web Vitals (used in search ranking) measure loading (**LCP**), responsiveness (**INP**) and visual stability (**CLS**), and React apps commonly fail INP because a keystroke triggers a long render that blocks the main thread.

Optimising blindly is costly: wrapping everything in \`memo\` adds comparison overhead and complexity, and often fixes nothing because the real problem was a 2 MB bundle or 10,000 DOM rows. Measuring first lets you spend effort where users feel it, and gives you numbers to prove the fix worked and to guard against regressions.`,

  how: `React work happens in two phases (see the *Rendering lifecycle* lesson): the **render phase** calls your components and diffs the result, and the **commit phase** applies DOM changes. Both run on the main thread, which is also where the browser handles input and painting.

A typical optimisation loop is:

1. **Reproduce** the slow interaction (typing, opening a panel, scrolling) in a production-like build.
2. **Record** it with the React DevTools Profiler (which components rendered, why, and how long) and the browser Performance panel (long tasks, layout, paint).
3. **Classify** the cost: wide re-renders, an expensive component, too many DOM nodes, or JavaScript loading.
4. **Apply the narrowest fix**: move state down, pass JSX as children, virtualise the list, defer the expensive update, split the bundle, or memoize.
5. **Measure again** and keep the change only if the numbers improved.`,

  subtopics: [
    {
      title: "Measuring: React DevTools Profiler and the <Profiler> component",
      body: `The **Profiler tab** in React DevTools records commits. For each commit it shows a flame graph of components that rendered, their render time, and (with *"Record why each component rendered"* enabled) the reason: props changed, state changed, hooks changed, or the parent rendered.

For measurements in code (for example sending timings to analytics), wrap a subtree in \`<Profiler id="..." onRender={fn}>\`. React calls \`onRender(id, phase, actualDuration, baseDuration, startTime, commitTime)\` after every commit inside that subtree:

- \`phase\` is \`"mount"\`, \`"update"\` or \`"nested-update"\`.
- \`actualDuration\` is the time spent rendering the subtree **for this commit**. It drops when memoization lets React skip children.
- \`baseDuration\` estimates the time to re-render the **whole** subtree with no memoization. Comparing the two tells you how effective memoization is.

> [!WARNING]
> Profiling is disabled in normal production builds. Use the \`react-dom/profiling\` build (most bundlers allow an alias) when you need production-like numbers, and always profile a production build rather than development mode, which is several times slower because of extra checks and Strict Mode double rendering.`,
      code: {
        language: "tsx",
        code: `import { Profiler, type ProfilerOnRenderCallback } from "react";

const report: ProfilerOnRenderCallback = (id, phase, actualDuration, baseDuration) => {
  if (actualDuration > 16) {
    console.warn(id + " " + phase + " took " + actualDuration.toFixed(1) + "ms (base " + baseDuration.toFixed(1) + "ms)");
  }
};

export function Dashboard() {
  return (
    <Profiler id="OrdersTable" onRender={report}>
      <OrdersTable />
    </Profiler>
  );
}`,
      },
    },
    {
      title: "Web Vitals: INP, LCP and CLS",
      body: `React performance work should map to metrics users feel:

| Metric | Measures | "Good" threshold | Typical React cause |
|---|---|---|---|
| **INP** (Interaction to Next Paint) | Delay from an input to the next frame | ≤ 200 ms | Long synchronous renders after a click or keystroke |
| **LCP** (Largest Contentful Paint) | When the main content appears | ≤ 2.5 s | Big bundles, client-only data fetching waterfalls |
| **CLS** (Cumulative Layout Shift) | Unexpected movement of content | ≤ 0.1 | Images without dimensions, content popping in after fetches |

INP replaced First Input Delay (FID) as a Core Web Vital in March 2024. Unlike FID, it includes the *processing* time of your event handler and the resulting render, so a slow React re-render directly worsens INP. Collect field data with the \`web-vitals\` library and lab data with Lighthouse or the Performance panel.`,
    },
    {
      title: "State colocation and lifting content up",
      body: `When state changes, React re-renders the component that owns it **and all of its descendants** (unless memoized). The cheapest optimisation is therefore to keep state **as low in the tree as possible**: put the search query inside \`<SearchBox>\` instead of \`<App>\` if nothing else reads it.

When a stateful wrapper must sit *above* expensive content (a collapsible panel, a scroll tracker, a theme toggle), pass the expensive part in as \`children\`. The JSX for \`children\` is created by the *parent* of the wrapper, so when the wrapper's state changes, the \`children\` element is the same object as before and React skips re-rendering it. This is often called **lifting content up** or the *children as a prop* pattern, and it needs no \`memo\` at all.`,
      code: {
        language: "tsx",
        code: `// Before: every scroll event re-renders <ExpensiveFeed />
function Page() {
  const [scrollY, setScrollY] = useState(0);
  return (
    <div onScroll={(e) => setScrollY(e.currentTarget.scrollTop)}>
      <StickyHeader compact={scrollY > 80} />
      <ExpensiveFeed />
    </div>
  );
}

// After: state lives in ScrollArea; ExpensiveFeed is created by Page and passed as children
function ScrollArea({ children }: { children: React.ReactNode }) {
  const [scrollY, setScrollY] = useState(0);
  return (
    <div onScroll={(e) => setScrollY(e.currentTarget.scrollTop)}>
      <StickyHeader compact={scrollY > 80} />
      {children}
    </div>
  );
}

function Page() {
  return (
    <ScrollArea>
      <ExpensiveFeed />
    </ScrollArea>
  );
}`,
      },
    },
    {
      title: "List virtualization (windowing)",
      body: `Rendering 10,000 rows creates 10,000+ DOM nodes: slow to mount, slow to update, and heavy on memory. **Virtualization** renders only the rows inside the viewport (plus a small *overscan* buffer), and positions them inside a tall spacer element so the scrollbar still represents the full list.

For fixed-height rows the visible range is simple arithmetic: \`start = floor(scrollTop / rowHeight) - overscan\`, \`end = ceil((scrollTop + viewportHeight) / rowHeight) + overscan\`, clamped to the list bounds. Libraries such as **TanStack Virtual** (\`@tanstack/react-virtual\`) and **react-window** also handle variable heights, horizontal lists and grids. For moderately long pages, the CSS property \`content-visibility: auto\` lets the browser skip layout and paint of off-screen sections without any JavaScript.`,
    },
    {
      title: "Debouncing, transitions and deferred values",
      body: `Some updates are urgent (the characters in an input must appear immediately) and some are not (re-filtering a 5,000-item list). React gives you two tools to separate them:

- **Debouncing** waits until the user pauses before doing the work at all. Use it for *network requests* or other side effects you want to run fewer times.
- **\`useTransition\` / \`startTransition\`** marks a state update as non-urgent. React renders it in the background, can interrupt it when new input arrives, and keeps showing the old UI meanwhile. Since React 19, the function passed to \`startTransition\` may be \`async\` (an *Action*).
- **\`useDeferredValue(value)\`** gives you a copy of a value that "lags behind" during urgent updates. Render the expensive list from the deferred value and the input from the real one. React 19 added an optional \`initialValue\` argument.

Transitions do not make rendering cheaper; they make it **interruptible**, which is what keeps INP low. The mechanics (lanes, time slicing) are covered in the *Scheduling* lesson.`,
      code: {
        language: "tsx",
        code: `function ProductSearch({ products }: { products: Product[] }) {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query); // lags behind while typing
  const isStale = query !== deferredQuery;

  return (
    <>
      <input value={query} onChange={(e) => setQuery(e.target.value)} />
      <div style={{ opacity: isStale ? 0.6 : 1 }}>
        {/* memo so it only re-renders when deferredQuery changes */}
        <ProductList products={products} query={deferredQuery} />
      </div>
    </>
  );
}

const ProductList = memo(function ProductList({ products, query }: Props) {
  const visible = products.filter((p) => p.name.toLowerCase().includes(query.toLowerCase()));
  return <ul>{visible.map((p) => <li key={p.id}>{p.name}</li>)}</ul>;
});`,
      },
    },
    {
      title: "Bundle size and loading performance",
      body: `Every kilobyte of JavaScript must be downloaded, parsed, compiled and executed before hydration or the first client render. To keep bundles small:

- **Split by route and by rarely used features** with \`React.lazy\` and dynamic \`import()\` (see *Lazy loading*), so a chart library loads only on the analytics page.
- **Analyse** what is in the bundle with \`rollup-plugin-visualizer\` (Vite) or \`@next/bundle-analyzer\`. Look for duplicate libraries, whole-library imports (\`import _ from "lodash"\`) and locale data.
- **Prefer ES module packages** that tree-shake, and import only what you use.
- **Render on the server** (React Server Components in Next.js) for content that does not need interactivity: server-only code never ships to the browser.

A smaller bundle improves LCP and also INP during page load, because long script-evaluation tasks block early interactions.`,
    },
  ],

  syntax: {
    body: "The core performance APIs in React 19: `<Profiler>` for measurement, `useTransition` and `useDeferredValue` for prioritisation, `memo` for skipping, and `lazy` for splitting.",
    code: {
      language: "tsx",
      code: `import { Profiler, memo, lazy, Suspense, useTransition, useDeferredValue } from "react";

<Profiler id="Feed" onRender={(id, phase, actualDuration, baseDuration) => {/* log */}}>
  <Feed />
</Profiler>;

const [isPending, startTransition] = useTransition();
startTransition(() => setFilter(next));          // non-urgent update

const deferred = useDeferredValue(query);         // lagging copy for expensive children

const Row = memo(function Row(props: RowProps) { /* ... */ }); // skip if props shallow-equal

const Charts = lazy(() => import("./Charts"));    // code-split
<Suspense fallback={<Spinner />}><Charts /></Suspense>;`,
    },
  },

  examples: [
    {
      id: "colocation-scope",
      title: "How far a state change reaches: owner component vs colocated state",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A component tree modelled as plain objects.
const tree = {
  name: "App",
  children: [
    { name: "SearchBox", children: [] },
    {
      name: "ProductList",
      children: [
        { name: "ProductRow", children: [] },
        { name: "ProductRow", children: [] },
      ],
    },
    { name: "Footer", children: [] },
  ],
};

// Without memo, a state change re-renders the owner and every descendant.
function rerendered(node) {
  return [node.name, ...node.children.flatMap(rerendered)];
}

function find(node, name) {
  if (node.name === name) return node;
  for (const child of node.children) {
    const found = find(child, name);
    if (found) return found;
  }
  return null;
}

console.log("query state in App:", rerendered(tree).length, "components");
console.log("query state in SearchBox:", rerendered(find(tree, "SearchBox")).length, "component");`,
      expectedOutput: `query state in App: 6 components
query state in SearchBox: 1 component`,
      explanation: "The cost of a state update is proportional to the subtree under the component that owns the state. Moving `query` from `App` into `SearchBox` (because only the search box reads it) shrinks every keystroke's work from 6 components to 1 without any memoization. In real apps the difference is often hundreds of components.",
    },
    {
      id: "debounce-search",
      title: "Debouncing a search request while the user types",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function debounce(fn, ms) {
  let timerId;
  return (...args) => {
    clearTimeout(timerId);                       // cancel the previous pending call
    timerId = setTimeout(() => fn(...args), ms); // schedule a new one
  };
}

const search = debounce((q) => console.log("fetch results for:", q), 50);

// Simulate typing "react" with 10ms between keystrokes.
["r", "re", "rea", "reac", "react"].forEach((q, i) => {
  setTimeout(() => search(q), i * 10);
});

setTimeout(() => console.log("done"), 200);`,
      expectedOutput: `fetch results for: react
done`,
      explanation: "Each keystroke resets the 50ms timer, so only the last value triggers a request, 50ms after typing stops. In a component, keep the input itself controlled and immediate, and debounce only the side effect (the fetch). Create the debounced function once (in a ref or with useMemo), otherwise every render creates a new debouncer with its own timer and nothing is debounced.",
    },
    {
      id: "profiler-usage",
      title: "Instrumenting a subtree with <Profiler> and the 'why did this render' workflow",
      level: "advanced",
      language: "tsx",
      code: `import { Profiler } from "react";
import { onINP } from "web-vitals";

// 1. Field data: report real users' INP to your analytics endpoint.
onINP((metric) => navigator.sendBeacon("/vitals", JSON.stringify(metric)));

// 2. Component-level timings for a known hot spot.
function onRender(id: string, phase: string, actualDuration: number, baseDuration: number) {
  if (phase !== "mount" && actualDuration > 10) {
    navigator.sendBeacon("/render-timings", JSON.stringify({ id, phase, actualDuration, baseDuration }));
  }
}

export function InboxPage() {
  return (
    <Profiler id="MessageList" onRender={onRender}>
      <MessageList />
    </Profiler>
  );
}`,
      explanation: "Use field data (web-vitals) to learn *which interactions* are slow for real users, then the DevTools Profiler locally to learn *which components* are responsible. `<Profiler>` adds a small overhead and is disabled in standard production builds, so production instrumentation requires the profiling build and should be sampled.",
    },
    {
      id: "profiler-analysis",
      title: "Real-world: analysing Profiler samples to judge memoization",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const samples = [];

// Same signature as React's onRender callback (first four arguments).
function onRender(id, phase, actualDuration, baseDuration) {
  samples.push({ id, phase, actualDuration, baseDuration });
}

// Commits recorded while a user filtered a product table.
onRender("ProductTable", "mount", 40, 38);
onRender("ProductTable", "update", 12, 38);
onRender("ProductTable", "update", 35, 38);
onRender("ProductTable", "update", 4, 38);

const updates = samples.filter((s) => s.phase === "update");
const avg = updates.reduce((sum, s) => sum + s.actualDuration, 0) / updates.length;
const worst = updates.reduce((a, b) => (b.actualDuration > a.actualDuration ? b : a));

console.log("updates:", updates.length);
console.log("avg actualDuration: " + avg + "ms");
console.log("worst update: " + worst.actualDuration + "ms (base " + worst.baseDuration + "ms)");
console.log("memo saved on worst:", Math.round((1 - worst.actualDuration / worst.baseDuration) * 100) + "%");`,
      expectedOutput: `updates: 3
avg actualDuration: 17ms
worst update: 35ms (base 38ms)
memo saved on worst: 8%`,
      explanation: "`baseDuration` is roughly what the subtree would cost with no memoization; `actualDuration` is what it cost this time. When they are close (35 vs 38) memoization skipped almost nothing for that commit: some prop is changing identity every time, or the state change genuinely affects every row. That is the signal to inspect *why* rows re-rendered rather than to add more `memo`.",
    },
  ],

  visualization: {
    id: "react-render-tree",
    caption: "Trigger a state change at different levels of the tree and watch which components re-render. Notice how state owned near the root lights up the whole subtree, while colocated state re-renders only a small branch.",
  },

  internals: `### Where the time goes

- **Render phase.** React walks the fiber tree from the component that scheduled the update. For each fiber it either calls the component function (work) or *bails out* if props, state and context are unchanged. Calling components is usually cheap; the cost comes from calling thousands of them, or from expensive computation inside one.
- **Commit phase.** React applies the collected DOM mutations, runs layout effects (\`useLayoutEffect\`, ref callbacks) synchronously, then lets the browser paint. Passive effects (\`useEffect\`) run afterwards. Large DOM changes trigger style recalculation and layout in the browser, which the React Profiler does **not** show; use the browser Performance panel for that.

### How the Profiler measures

In profiling builds, every fiber records \`actualDuration\` (time spent rendering itself and its rendered descendants in this commit) and \`selfBaseDuration\` (its own most recent render time). \`baseDuration\` is the sum of \`selfBaseDuration\` across the subtree, so it estimates a full re-render even if parts were skipped.

### Why transitions help INP

Urgent updates (clicks, typing) render in a synchronous lane and cannot be interrupted. Transition updates render in a transition lane using **time slicing**: the work loop checks \`shouldYield()\` roughly every 5 ms and returns control to the browser so it can paint and process input. If a newer update arrives, the in-progress work-in-progress tree is thrown away and restarted.

### Why virtualization helps

DOM nodes are far more expensive than fibers: each costs memory, style calculation and layout. Keeping the mounted row count constant (around viewport size + overscan) makes mount, update and scroll cost independent of list length.`,

  mistakes: [
    {
      title: "Optimising without measuring",
      explanation: "Adding `memo`, `useMemo` and `useCallback` everywhere adds comparison overhead and code noise, and frequently misses the real bottleneck (a huge bundle, an unvirtualised list or a layout thrash). Record the interaction first and fix what the profile shows.",
    },
    {
      title: "Profiling in development mode",
      explanation: "Development builds include extra validation and Strict Mode double-invokes components, so they can be several times slower and point at the wrong hot spots. Profile a production build (with the profiling alias if you need the React Profiler).",
      wrong: { language: "bash", code: `npm run dev   # then record in DevTools and conclude "Table is slow"` },
      right: { language: "bash", code: `npm run build && npm run preview   # profile the optimised build` },
    },
    {
      title: "Debouncing the input value instead of the side effect",
      explanation: "If the controlled input's own state is debounced, characters appear late and the cursor jumps. Keep the input state immediate; debounce the fetch, or use useDeferredValue for expensive rendering.",
      wrong: { language: "tsx", code: `const debouncedSet = useMemo(() => debounce(setQuery, 300), []);\n<input value={query} onChange={(e) => debouncedSet(e.target.value)} />` },
      right: { language: "tsx", code: `const [query, setQuery] = useState("");\nconst debouncedFetch = useMemo(() => debounce(fetchResults, 300), []);\n<input value={query} onChange={(e) => { setQuery(e.target.value); debouncedFetch(e.target.value); }} />` },
    },
    {
      title: "Virtualizing with an unstable or index-based key",
      explanation: "In a windowed list, rows are constantly mounted and unmounted. Using the array index of the *visible slice* as a key makes React reuse a row's state for a different item. Always key by the item's id.",
      wrong: { language: "tsx", code: `{visibleItems.map((item, i) => <Row key={i} item={item} />)}` },
      right: { language: "tsx", code: `{visibleItems.map((item) => <Row key={item.id} item={item} />)}` },
    },
  ],

  bestPractices: [
    "Measure first: reproduce the slow interaction in a production build, record it, and write down the number you are trying to improve.",
    "Colocate state with the components that read it, and pass expensive subtrees as `children` to stateful wrappers.",
    "Virtualize lists and tables beyond a few hundred rows; key rows by stable ids.",
    "Use `useDeferredValue` or `useTransition` for expensive re-renders triggered by typing; debounce network requests, not input state.",
    "Track field metrics (INP, LCP, CLS) with the `web-vitals` library so you notice regressions real users experience.",
    "Set a bundle budget in CI and inspect bundle composition when it grows; split routes and heavy features with `lazy`.",
    "Reach for memoization after structure-level fixes, and prefer the React Compiler over hand-written memoization in new code.",
  ],

  interview: [
    {
      question: "A search page lags when the user types. How do you investigate and fix it?",
      answer: "Reproduce in a production build and record with the React DevTools Profiler and the Performance panel. If the profile shows a wide re-render, colocate the query state or memoize the list so only it re-renders. If the list itself is expensive, render it from `useDeferredValue(query)` (or update the filter in `startTransition`) so typing stays urgent and the list render becomes interruptible. If there are thousands of rows, virtualize. If network requests fire per keystroke, debounce the fetch. Re-measure INP after each change.",
      level: "intermediate",
    },
    {
      question: "What is the difference between actualDuration and baseDuration in the Profiler?",
      answer: "`actualDuration` is the time spent rendering the profiled subtree during this commit, so it shrinks when memoization lets React skip components. `baseDuration` estimates the cost of rendering the entire subtree without any bailouts, using each fiber's most recent render time. A large gap means memoization is effective; when they are close, almost everything re-rendered.",
      level: "advanced",
    },
    {
      question: "Why does passing JSX as children avoid re-renders without memo?",
      answer: "React compares element identity during reconciliation. JSX passed as `children` is created by the wrapper's parent. When only the wrapper's state changes, the parent does not re-render, so the `children` prop is the exact same element object as last time; React sees that the props object of the child fiber is unchanged and bails out of re-rendering it.",
      level: "advanced",
    },
    {
      question: "Debounce vs useDeferredValue: when do you use which?",
      answer: "Debounce delays work by a fixed time and is right for side effects you want to perform fewer times, such as network requests. `useDeferredValue` does not delay by a fixed time; it lets React render the expensive part at lower priority, as soon as the main thread is free, and abandon outdated renders. It is right for expensive rendering, and it adapts to device speed instead of a hard-coded delay.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "visible-range",
      title: "Compute the visible window of a virtualized list",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`visibleRange({ scrollTop, viewportHeight, rowHeight, itemCount, overscan })\` for a list with fixed-height rows. Return \`{ start, end, offsetY }\` where:

- \`start\` is the index of the first row to render: the first visible row minus \`overscan\`, never below 0.
- \`end\` is **exclusive**: the index after the last partially visible row, plus \`overscan\`, never above \`itemCount\`.
- \`offsetY\` is the pixel offset at which the first rendered row is positioned (\`start * rowHeight\`).`,
      requirements: ["Use Math.floor for the first visible row and Math.ceil for the end", "Clamp start to 0 and end to itemCount", "Return a plain object with start, end and offsetY"],
      input: "visibleRange({ scrollTop: 1000, viewportHeight: 100, rowHeight: 20, itemCount: 1000, overscan: 2 })",
      expectedOutput: "{ start: 48, end: 57, offsetY: 960 }",
      starter: `function visibleRange({ scrollTop, viewportHeight, rowHeight, itemCount, overscan }) {
  // Currently renders every row: replace with windowing arithmetic.
  return { start: 0, end: itemCount, offsetY: 0 };
}
`,
      hints: [
        "The first visible row is the number of whole rows scrolled past: scrollTop divided by rowHeight, rounded down.",
        "The last visible boundary is (scrollTop + viewportHeight) / rowHeight, rounded up, because a partially visible row must be rendered.",
        "Subtract overscan from start and add it to end, then clamp with Math.max(0, ...) and Math.min(itemCount, ...).",
      ],
      tests: [
        { description: "top of the list", call: "visibleRange({ scrollTop: 0, viewportHeight: 100, rowHeight: 20, itemCount: 1000, overscan: 2 })", expected: { start: 0, end: 7, offsetY: 0 } },
        { description: "middle of the list", call: "visibleRange({ scrollTop: 1000, viewportHeight: 100, rowHeight: 20, itemCount: 1000, overscan: 2 })", expected: { start: 48, end: 57, offsetY: 960 } },
        { description: "clamped at the end with a partial row", call: "visibleRange({ scrollTop: 19950, viewportHeight: 100, rowHeight: 20, itemCount: 1000, overscan: 3 })", expected: { start: 994, end: 1000, offsetY: 19880 } },
        { description: "empty list", call: "visibleRange({ scrollTop: 0, viewportHeight: 300, rowHeight: 30, itemCount: 0, overscan: 2 })", expected: { start: 0, end: 0, offsetY: 0 }, hidden: true },
      ],
      solution: `function visibleRange({ scrollTop, viewportHeight, rowHeight, itemCount, overscan }) {
  const firstVisible = Math.floor(scrollTop / rowHeight);
  const lastBoundary = Math.ceil((scrollTop + viewportHeight) / rowHeight);
  const start = Math.max(0, firstVisible - overscan);
  const end = Math.min(itemCount, lastBoundary + overscan);
  return { start, end, offsetY: start * rowHeight };
}`,
      explanation: "Rows before `floor(scrollTop / rowHeight)` are fully scrolled out of view; the viewport ends at `(scrollTop + viewportHeight) / rowHeight`, rounded up so a partially visible row is included. Overscan renders a few extra rows on each side so fast scrolling does not reveal blank space before React catches up. A virtual list component renders `items.slice(start, end)` inside an element translated by `offsetY`, inside a spacer of height `itemCount * rowHeight`.",
    },
    {
      kind: "self-check",
      id: "optimise-dashboard",
      title: "Write an optimisation plan from a profile",
      difficulty: "hard",
      language: "text",
      prompt: `A dashboard has this structure. Typing in the filter box takes ~180 ms per keystroke (INP is poor). The Profiler shows that every keystroke re-renders \`Sidebar\` (40 ms), \`ChartPanel\` (60 ms) and \`OrdersTable\` with 5,000 rows (75 ms). The bundle is 1.4 MB and includes a charting library used only on \`ChartPanel\`.

\`\`\`tsx
function Dashboard() {
  const [filter, setFilter] = useState("");
  const orders = useOrders();
  return (
    <Layout>
      <Sidebar />
      <input value={filter} onChange={(e) => setFilter(e.target.value)} />
      <ChartPanel orders={orders} />
      <OrdersTable orders={orders} filter={filter} />
    </Layout>
  );
}
\`\`\`

Write a prioritised plan (and the key code changes) to bring the keystroke cost under 50 ms and reduce load time.`,
      requirements: ["Address the wide re-render", "Address the 5,000-row table", "Address keystroke priority", "Address the bundle", "Say how you will verify each change"],
      hints: [
        "Which components actually depend on `filter`? Everything else should not re-render on a keystroke.",
        "Consider moving the input and table into a `FilterableOrders` component, virtualizing the table, rendering it from `useDeferredValue(filter)`, and lazy-loading `ChartPanel`.",
      ],
      checklist: [
        "`filter` state is moved into a component that contains only the input and the table, so Sidebar and ChartPanel no longer re-render per keystroke",
        "OrdersTable is virtualized (only visible rows mounted, keyed by order id)",
        "The table is rendered from `useDeferredValue(filter)` (or the filter update is wrapped in `startTransition`) so the input stays responsive",
        "ChartPanel (and its charting library) is loaded with `React.lazy` + `Suspense`, removing it from the initial bundle",
        "Each change is verified by re-recording the interaction in a production build and comparing per-commit durations and INP",
      ],
      solution: `1. Colocate: extract <FilterableOrders orders={orders} /> holding the filter state, the input and the table. Sidebar and ChartPanel stop re-rendering on keystrokes (saves ~100 ms).
2. Virtualize OrdersTable with @tanstack/react-virtual: ~30 mounted rows instead of 5,000; key rows by order.id.
3. Prioritise: const deferredFilter = useDeferredValue(filter); <OrdersTable orders={orders} filter={deferredFilter} /> with OrdersTable wrapped in memo, so typing renders only the input urgently.
4. Split: const ChartPanel = lazy(() => import("./ChartPanel")); wrap in <Suspense fallback={<ChartSkeleton />}>; the chart library leaves the main bundle.
5. Verify: profile a production build after each step; check keystroke commit duration < 50 ms, field INP trend, and bundle analyzer output.`,
      explanation: "The plan fixes problems in order of impact and cost: structural (colocation) first because it is free, then DOM volume (virtualization), then scheduling (deferred value), then loading (code splitting). Memoization is used only where it is needed for the deferred value to work (the table must skip renders when only the urgent `filter` changed).",
    },
  ],

  quiz: [
    {
      id: "q-first-step",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Users report that a page feels slow. What should you do first?",
      options: [
        "Wrap every component in `memo`",
        "Reproduce the slow interaction and record it with the Profiler in a production build",
        "Rewrite state management with a different library",
        "Replace all `useState` calls with `useRef`",
      ],
      answer: 1,
      optionNotes: ["Blanket memoization adds overhead and may miss the real cause.", null, "Rewrites are expensive guesses unless a profile points at state management.", "Refs do not trigger renders, so the UI would stop updating; this is not an optimisation."],
      explanation: "Optimisation starts with measurement. The profile tells you whether the cost is wide re-renders, an expensive component, DOM size or JavaScript loading, and each has a different fix.",
    },
    {
      id: "q-search-lag",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Typing in a search box lags because a 5,000-row filtered list re-renders on every keystroke. Which changes help? (Select all that apply)",
      options: [
        "Virtualize the list so only visible rows are mounted",
        "Render the list from `useDeferredValue(query)` and memoize the list component",
        "Move the query state from the app root into the component that renders the input and list",
        "Store the query in a module-level variable instead of state",
        "Wrap the `<input>` element in `memo`",
      ],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "Changing a module variable does not trigger a render, so the UI would not update.", "The input must update on every keystroke; memoizing it does not reduce the list's cost."],
      explanation: "Virtualization reduces DOM work, the deferred value makes the list render interruptible and low-priority, and colocation stops unrelated components from re-rendering.",
    },
    {
      id: "q-profiler-prod",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "The `<Profiler>` `onRender` callback is called in standard production builds of React DOM.",
      answer: false,
      explanation: "Profiling is compiled out of the normal production build for speed. You must use the profiling build (`react-dom/profiling`) to collect timings in production.",
    },
    {
      id: "q-debounce-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "How many times is `fetch called` logged?",
      code: {
        language: "javascript",
        code: `function debounce(fn, ms) {
  let id;
  return (...a) => { clearTimeout(id); id = setTimeout(() => fn(...a), ms); };
}
const f = debounce(() => console.log("fetch called"), 30);
f(); f();
setTimeout(f, 100);`,
      },
      options: ["1", "2", "3", "0"],
      answer: 1,
      explanation: "The first two calls happen together, so the second cancels the first and one fetch runs at ~30ms. The third call at 100ms is after that timer fired, so it schedules a second fetch at ~130ms. Total: 2.",
    },
    {
      id: "q-inp",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which Core Web Vital (abbreviation) measures how quickly the page responds visually to user input, and replaced FID in 2024?",
      accepted: ["INP", "Interaction to Next Paint"],
      explanation: "INP (Interaction to Next Paint) measures the latency from an interaction to the next frame, including event handler and render time. It became a Core Web Vital in March 2024.",
    },
  ],

  recap: [
    "Measure before optimising: DevTools Profiler for components, Performance panel for long tasks and layout, web-vitals for real users.",
    "`actualDuration` vs `baseDuration` shows how much rendering memoization saved.",
    "State colocation and passing expensive JSX as `children` reduce re-render scope without memo.",
    "Virtualize long lists: render viewport rows plus overscan, positioned with an offset in a full-height spacer.",
    "Debounce side effects; use `useDeferredValue`/`useTransition` to make expensive renders interruptible and keep INP low.",
    "Smaller bundles (route splitting, tree shaking, server rendering) improve LCP and early interactivity.",
  ],

  flashcards: [
    { id: "fc-inp", kind: "definition", front: "What is INP?", back: "Interaction to Next Paint: latency from a user interaction to the next frame, including handler and render time. Good is ≤ 200 ms." },
    { id: "fc-base-duration", kind: "concept", front: "`actualDuration` vs `baseDuration`?", back: "`actualDuration`: time rendering the subtree this commit. `baseDuration`: estimated time to render the whole subtree with no bailouts." },
    { id: "fc-colocation", kind: "concept", front: "What is state colocation?", back: "Keeping state in the lowest component that needs it, so updates re-render the smallest possible subtree." },
    { id: "fc-virtual", kind: "syntax", front: "Visible range formula for fixed-height rows?", back: "`start = max(0, floor(scrollTop/rowHeight) - overscan)`, `end = min(count, ceil((scrollTop+height)/rowHeight) + overscan)`." },
    { id: "fc-debounce-mistake", kind: "mistake", front: "What should you debounce in a search box?", back: "The side effect (fetch), not the input's own state, which must update immediately." },
  ],

  references: [
    { label: "react.dev: <Profiler>", url: "https://react.dev/reference/react/Profiler" },
    { label: "react.dev: useDeferredValue", url: "https://react.dev/reference/react/useDeferredValue" },
    { label: "react.dev: useTransition", url: "https://react.dev/reference/react/useTransition" },
    { label: "web.dev: Interaction to Next Paint", url: "https://web.dev/articles/inp" },
    { label: "TanStack Virtual", url: "https://tanstack.com/virtual/latest" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Memoization                                                       */
/* -------------------------------------------------------------------------- */

const memoization: Lesson = {
  slug: "memoization",
  title: "Memoization in Depth: React.memo, Referential Equality and Cache Internals",
  level: "advanced",
  minutes: 35,
  summary: "Understand exactly when React.memo skips a render, why inline objects and children defeat it, how custom comparisons work and how React stores memoized values on fibers.",
  objectives: [
    "Explain how React.memo decides to skip a render using shallow, Object.is-based prop comparison",
    "Identify props that break memoization: inline objects, arrays, functions and JSX children",
    "Write a correct custom arePropsEqual function and know when it is a bad idea",
    "Describe how useMemo, useCallback and memo store and compare values internally",
    "Decide when memoization is worth its cost",
  ],
  keyConcepts: ["React.memo", "Shallow equality", "Object.is", "Referential equality", "arePropsEqual", "Bailout", "Hook memoizedState", "Dependency comparison"],

  what: `**Memoization** means caching the result of a computation and reusing it while its inputs are unchanged. React offers three tools:

- **\`memo(Component, arePropsEqual?)\`** caches a component's *rendered output*: if its props are equal to last time, React skips calling it.
- **\`useMemo(fn, deps)\`** caches a *value* computed during render.
- **\`useCallback(fn, deps)\`** caches a *function identity*.

The hooks' APIs are taught in the *Memoization and custom hooks* module. This lesson goes deeper: how **equality** is decided, why memoization silently stops working, and how the cache is stored inside React.`,

  why: `By default, when a component re-renders, React re-renders **all** of its children, whether or not their props changed. That is usually fast, but some components are expensive (large tables, charts, rich editors), and some are rendered hundreds of times (list rows).

\`memo\` lets these components skip work. But memo only works if every prop keeps the **same identity** between renders, which requires understanding referential equality. A single inline \`style={{...}}\` or \`onClick={() => ...}\` makes memo compare, fail, and re-render anyway, so you pay the comparison cost *and* the render cost. Production codebases are full of memo calls that never skip anything.`,

  how: `When a parent re-renders and reaches a child created with \`memo\`, React compares the previous props with the new props:

1. If you passed \`arePropsEqual\`, React calls \`arePropsEqual(prevProps, nextProps)\`; returning \`true\` means "equal, skip".
2. Otherwise React uses **shallow equality**: same number of keys, and for every key \`Object.is(prev[key], next[key])\`.
3. If props are equal **and** the component has no pending state update or changed context, React *bails out*: it reuses the previous output and does not call the function.

\`Object.is\` compares primitives by value but objects, arrays and functions **by reference**. A new object literal created during the parent's render is never equal to the previous one, even with identical contents. That is what \`useMemo\` and \`useCallback\` are for: they keep references stable so \`memo\` can succeed.`,

  subtopics: [
    {
      title: "Referential equality and Object.is",
      body: `React uses \`Object.is\` everywhere it compares values: memo props, hook dependency arrays, \`useState\` bail-outs and context values. \`Object.is\` behaves like \`===\` except that \`Object.is(NaN, NaN)\` is \`true\` and \`Object.is(0, -0)\` is \`false\`.

For objects, two values are equal only if they are **the same object in memory**. Every evaluation of \`{}\`, \`[]\`, \`() => {}\` or a JSX expression creates a new object, so any of these written inline in render produces a new reference on every render.`,
    },
    {
      title: "React.memo and shallow prop comparison",
      body: `\`memo\` compares props **one level deep**. It does not look inside objects. That is deliberate: deep comparison can cost more than the render it tries to avoid, and is unbounded for large data.

\`memo\` only covers *props*. A memoized component still re-renders when:

- its own state changes,
- a context it reads with \`useContext\` / \`use\` changes,
- an ancestor re-mounts it (different key or position).

memo is a **performance hint**, not a guarantee: React may still re-render in edge cases, so correctness must never depend on a component *not* rendering.`,
      code: {
        language: "tsx",
        code: `import { memo } from "react";

type RowProps = { id: string; label: string; selected: boolean; onSelect: (id: string) => void };

export const Row = memo(function Row({ id, label, selected, onSelect }: RowProps) {
  return (
    <li aria-selected={selected} onClick={() => onSelect(id)}>
      {label}
    </li>
  );
});`,
      },
    },
    {
      title: "What breaks memo: inline objects, functions and children",
      body: `The usual memo killers are props whose identity changes every render:

- **Inline objects and arrays**: \`style={{ color: "red" }}\`, \`columns={["a", "b"]}\`. Hoist constants outside the component or wrap them in \`useMemo\`.
- **Inline functions**: \`onClick={() => remove(id)}\`. Use \`useCallback\`, or pass the id and a stable handler.
- **\`children\`**: JSX such as \`<Card><Avatar /></Card>\` creates a new element object for \`children\` on every render of the parent, so \`memo(Card)\` always sees a changed \`children\` prop.
- **Spread props** from an object that is recreated each render.
- **Derived arrays**: \`items.filter(...)\` in the parent's render returns a new array each time even when the contents are the same.

The React DevTools Profiler's *"Why did this render?"* shows exactly which prop changed.`,
    },
    {
      title: "Custom comparison with arePropsEqual",
      body: `\`memo\` accepts a second argument \`arePropsEqual(prevProps, nextProps)\`. Return **\`true\` to skip** the render (props are considered equal), \`false\` to re-render. Note the direction is the opposite of the class-era \`shouldComponentUpdate\`, which returned \`true\` to *render*.

Custom comparators are risky:

- If you ignore a prop that changes (for example a callback), the component keeps using the **stale** version, causing stale-closure bugs.
- Deep comparison can be slower than re-rendering and can freeze the page on large data.

Use them for narrow cases, such as comparing a large \`data\` object by a \`version\` field you control.`,
      code: {
        language: "tsx",
        code: `const Chart = memo(
  function Chart({ dataset, height }: { dataset: Dataset; height: number }) {
    return <canvas ref={useDrawChart(dataset)} height={height} />;
  },
  // Skip when the dataset version and height are unchanged.
  (prev, next) => prev.dataset.version === next.dataset.version && prev.height === next.height,
);`,
      },
    },
    {
      title: "When memoization is worth it",
      body: `Memoization has costs: memory for cached values, comparison work on every render, and code that is harder to change. It pays off when:

- the component is **measurably expensive** to render, or is rendered **many times** (rows, cells);
- it re-renders often with **the same props** (its parent re-renders for unrelated reasons);
- the props can realistically be kept **stable**.

It is wasted when props change on every render anyway, or when the component is trivial. Since React Compiler 1.0 (see the next lesson), most of this decision-making can be automated at build time, but understanding the rules still matters for debugging and for codebases that are not compiled.`,
    },
  ],

  syntax: {
    body: "`memo` wraps a component; the optional comparator returns `true` when props are equal (skip render).",
    code: {
      language: "tsx",
      code: `const Memoized = memo(Component);                       // shallow Object.is comparison
const Custom = memo(Component, (prev, next) => boolean); // true = skip render

// Keeping props stable for a memoized child
const style = useMemo(() => ({ width: size }), [size]);
const handleSelect = useCallback((id: string) => setSelected(id), []);
<Memoized style={style} onSelect={handleSelect} />;`,
    },
  },

  examples: [
    {
      id: "object-is",
      title: "Referential equality with Object.is",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const a = { color: "red" };
const b = { color: "red" };

console.log(Object.is(a, b));               // same contents, different objects
console.log(Object.is(a, a));               // same reference
console.log(Object.is("red", "red"));       // primitives compare by value
console.log(Object.is(NaN, NaN));           // differs from ===
console.log(Object.is(0, -0));              // differs from ===
console.log(Object.is(() => {}, () => {})); // every function expression is new`,
      expectedOutput: `false
true
true
true
false
false`,
      explanation: "This is the exact comparison React uses for memo props and hook dependencies. Two objects with identical contents are *not* equal unless they are the same reference, which is why a new object or function created during render defeats memoization.",
    },
    {
      id: "memo-model",
      title: "Modelling React.memo: stable props vs inline objects",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function shallowEqual(a, b) {
  if (Object.is(a, b)) return true;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  return keysA.every((k) => Object.prototype.hasOwnProperty.call(b, k) && Object.is(a[k], b[k]));
}

// A tiny model of memo(): remember the last props and output.
function memo(render) {
  let prevProps = null;
  let output;
  let renders = 0;
  const component = (props) => {
    if (prevProps !== null && shallowEqual(prevProps, props)) return output; // bail out
    prevProps = props;
    renders++;
    output = render(props);
    return output;
  };
  component.renderCount = () => renders;
  return component;
}

const style = { color: "blue" }; // hoisted: same reference every time
const StableRow = memo((p) => p.label + ":" + p.style.color);
for (let i = 0; i < 3; i++) StableRow({ label: "A", style });
console.log("stable style renders:", StableRow.renderCount());

const InlineRow = memo((p) => p.label + ":" + p.style.color);
for (let i = 0; i < 3; i++) InlineRow({ label: "A", style: { color: "blue" } }); // new object each "render"
console.log("inline style renders:", InlineRow.renderCount());`,
      expectedOutput: `stable style renders: 1
inline style renders: 3`,
      explanation: "Each loop iteration stands for one parent render. With a hoisted `style` object, shallow comparison succeeds and the row renders once. With an inline object, `Object.is(prev.style, next.style)` is false every time, so memo compares *and* re-renders: strictly worse than no memo at all.",
    },
    {
      id: "children-break-memo",
      title: "Why JSX children defeat memo",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// What JSX compiles to (simplified): a new plain object per evaluation.
function createElement(type, props, ...children) {
  return { type, props: { ...props, children } };
}

function shallowEqual(a, b) {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => Object.is(a[k], b[k]));
}

// Parent renders <Card title="Cart"><span>3 items</span></Card> twice:
const propsRender1 = { title: "Cart", children: createElement("span", null, "3 items") };
const propsRender2 = { title: "Cart", children: createElement("span", null, "3 items") };

console.log("title equal:", Object.is(propsRender1.title, propsRender2.title));
console.log("children equal:", Object.is(propsRender1.children, propsRender2.children));
console.log("memo(Card) would skip:", shallowEqual(propsRender1, propsRender2));`,
      expectedOutput: `title equal: true
children equal: false
memo(Card) would skip: false`,
      explanation: "JSX elements are objects created fresh each time the parent renders, so a `children` prop is always a new reference. To make `memo(Card)` effective, memoize the children (`useMemo(() => <span>3 items</span>, [])`), pass data instead of JSX, or rely on the React Compiler, which memoizes JSX elements automatically.",
    },
    {
      id: "hook-slot-model",
      title: "Inside useMemo: a hook slot storing [value, deps]",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// React stores each hook's state on the fiber in call order.
// For useMemo the slot holds [value, deps]; deps are compared with Object.is.
function createFiber() {
  return { hooks: [], index: 0, computations: 0 };
}

function areHookInputsEqual(next, prev) {
  if (prev === null || next.length !== prev.length) return false;
  for (let i = 0; i < next.length; i++) {
    if (!Object.is(next[i], prev[i])) return false;
  }
  return true;
}

function useMemo(fiber, compute, deps) {
  const i = fiber.index++;
  const slot = fiber.hooks[i];
  if (slot && areHookInputsEqual(deps, slot[1])) return slot[0];
  fiber.computations++;
  const value = compute();
  fiber.hooks[i] = [value, deps];
  return value;
}

function render(fiber, products, query) {
  fiber.index = 0; // every render walks the hook list from the start
  return useMemo(fiber, () => products.filter((p) => p.includes(query)), [products, query]);
}

const fiber = createFiber();
const products = ["apple", "apricot", "banana"];
console.log(render(fiber, products, "ap"));
console.log(render(fiber, products, "ap"));          // cached
console.log(render(fiber, [...products], "ap"));     // new array identity: recompute
console.log("computations:", fiber.computations);`,
      expectedOutput: `[ 'apple', 'apricot' ]
[ 'apple', 'apricot' ]
[ 'apple', 'apricot' ]
computations: 2`,
      explanation: "This mirrors React's `updateMemo`: read the hook's slot by position, compare each dependency with `Object.is`, and either return the cached value or recompute and store `[value, deps]`. The third call passes a copied array with the same contents, but a new identity means a recompute. Hook order matters because slots are found by index, which is why hooks cannot be called conditionally.",
    },
    {
      id: "memo-real-world",
      title: "Real-world: a memoized list where memo actually works",
      level: "real-world",
      language: "tsx",
      code: `import { memo, useCallback, useState } from "react";

type Task = { id: string; title: string; done: boolean };

const TaskRow = memo(function TaskRow({ task, onToggle }: { task: Task; onToggle: (id: string) => void }) {
  return (
    <li>
      <label>
        <input type="checkbox" checked={task.done} onChange={() => onToggle(task.id)} />
        {task.title}
      </label>
    </li>
  );
});

export function TaskList({ initial }: { initial: Task[] }) {
  const [tasks, setTasks] = useState(initial);
  const [draft, setDraft] = useState("");

  // Stable identity: uses the updater form, so it needs no dependencies.
  const toggle = useCallback((id: string) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  }, []);

  return (
    <>
      <input value={draft} onChange={(e) => setDraft(e.target.value)} />
      <ul>
        {tasks.map((task) => (
          <TaskRow key={task.id} task={task} onToggle={toggle} />
        ))}
      </ul>
    </>
  );
}`,
      explanation: "Typing in the draft input re-renders `TaskList`, but every `TaskRow` receives the same `task` object and the same `toggle` function, so all rows bail out. Toggling one task creates a new object only for that task (immutable update), so exactly one row re-renders. Three things make this work together: `memo`, a stable callback, and immutable updates that preserve the identity of unchanged items.",
    },
  ],

  visualization: {
    id: "react-memo-compare",
    caption: "Toggle between memoized and non-memoized children and between inline and stable props. Watch the comparison step for each prop: a single prop with a new reference is enough to make the whole memoized component re-render.",
  },

  internals: `### memo on the fiber tree

\`memo(Component)\` returns an element type object (\`$$typeof: Symbol.for("react.memo")\`) wrapping your component. When the wrapped component is a plain function and no comparator is given, React creates a **SimpleMemoComponent** fiber; otherwise a **MemoComponent** fiber.

During the render phase, \`updateSimpleMemoComponent\` checks:

1. \`shallowEqual(prevProps, nextProps)\` (or your comparator),
2. that the \`ref\` is unchanged,
3. that the fiber has **no scheduled update** in the current render lanes (its own state) and no changed context.

If all hold, React calls \`bailoutOnAlreadyFinishedWork\`: the component function is not called and its previous child fibers are reused. If a *descendant* has pending work (for example its own state changed), React still walks down to it; otherwise the entire subtree is skipped.

### Hooks storage

Each fiber has a linked list of hook objects in \`memoizedState\`, in call order. For \`useMemo\` the hook's state is \`[value, deps]\`; for \`useCallback\` it is \`[callback, deps]\` (useCallback is effectively \`useMemo(() => fn, deps)\`). On update, \`areHookInputsEqual\` loops through the dependency arrays with \`Object.is\`.

> [!NOTE]
> In development under Strict Mode, React calls your \`useMemo\` calculation **twice** to help find impure computations. React may also discard memoized values in the future (for example for offscreen content), so useMemo must be treated as an optimisation, never as a semantic guarantee.`,

  mistakes: [
    {
      title: "Memoizing a component but passing inline objects or callbacks",
      explanation: "A memoized child receiving `style={{...}}` or `onClick={() => ...}` re-renders every time; memo only adds comparison cost.",
      wrong: { language: "tsx", code: `<Chart options={{ animate: true }} onHover={(p) => setPoint(p)} />` },
      right: { language: "tsx", code: `const CHART_OPTIONS = { animate: true }; // module scope\nconst onHover = useCallback((p: Point) => setPoint(p), []);\n<Chart options={CHART_OPTIONS} onHover={onHover} />` },
    },
    {
      title: "Inverting the arePropsEqual return value",
      explanation: "`arePropsEqual` must return `true` when props are **equal** (skip). Returning `true` when they differ (the `shouldComponentUpdate` habit) freezes the component on stale props.",
      wrong: { language: "tsx", code: `memo(Price, (prev, next) => prev.amount !== next.amount);` },
      right: { language: "tsx", code: `memo(Price, (prev, next) => prev.amount === next.amount);` },
    },
    {
      title: "Ignoring callback props in a custom comparator",
      explanation: "If a comparator only compares data props, the component keeps the callback from an old render, which closes over stale state. Either compare callbacks too, or make callbacks stable with `useCallback` and compare them by reference.",
    },
    {
      title: "Using useMemo for correctness",
      explanation: "Code like 'useMemo ensures this object is created once' breaks when React discards the cache (Strict Mode double invocation, future offscreen features). Use `useState(() => init)` or `useRef` for values that must be created exactly once.",
      wrong: { language: "tsx", code: `const socket = useMemo(() => new WebSocket(url), [url]); // side effect in render` },
      right: { language: "tsx", code: `useEffect(() => {\n  const socket = new WebSocket(url);\n  return () => socket.close();\n}, [url]);` },
    },
  ],

  bestPractices: [
    "Fix structure first (colocation, children as props); memoize what profiling shows is expensive and re-rendered with unchanged props.",
    "When you memo a component, audit every prop: hoist constants, memoize objects and callbacks, and keep immutable updates so unchanged items keep their identity.",
    "Prefer the default shallow comparison; write a custom comparator only for narrow, documented cases and include callback props in it.",
    "Use the updater form of `setState` so callbacks need fewer dependencies and stay stable.",
    "Never rely on memoization for correctness: components must render the same result whether or not they were skipped.",
    "In compiled codebases, let React Compiler handle memoization and keep manual memo only where measurement justifies it.",
  ],

  interview: [
    {
      question: "How does React.memo decide whether to re-render a component?",
      answer: "It compares previous and next props. By default it does a shallow comparison: same set of keys and `Object.is` equality per key. With a custom `arePropsEqual`, it skips when that returns true. Even when props are equal, the component re-renders if its own state changed or a context it consumes changed. If everything is unchanged, React bails out and reuses the previous child fibers.",
      level: "intermediate",
    },
    {
      question: "Why does memo(Card) not help when used as <Card><Avatar /></Card>?",
      answer: "`<Avatar />` compiles to a call that creates a new element object each time the parent renders, so the `children` prop has a new identity every render and shallow comparison fails. Fixes: memoize the children element, restructure so the stateful part is inside Card, or use React Compiler, which caches JSX elements.",
      level: "advanced",
    },
    {
      question: "What is the difference between useMemo and useCallback internally?",
      answer: "Both store `[value, deps]` in the hook slot and compare deps with `Object.is`. `useMemo` calls the function and caches its return value; `useCallback` caches the function itself. `useCallback(fn, deps)` is equivalent to `useMemo(() => fn, deps)`.",
      level: "intermediate",
    },
    {
      question: "Can memoization make an app slower?",
      answer: "Yes. Every memoized component and hook adds comparison work and retains memory. If props change on every render (inline objects, unstable callbacks) or the component is cheap, memo pays the comparison cost and still renders. Deep custom comparators on large data can cost more than the render itself.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "shallow-equal",
      title: "Implement React's shallowEqual",
      difficulty: "medium",
      language: "javascript",
      prompt: "Implement `shallowEqual(a, b)` the way React compares props for `memo`: return `true` if `Object.is(a, b)`; otherwise both must be non-null objects with the same number of own keys, and for every key in `a`, `b` must have that **own** key and `Object.is(a[key], b[key])` must be true.",
      requirements: ["Use Object.is, not ===", "Return false for null or non-object values that are not Object.is-equal", "Check own keys only, one level deep"],
      input: "shallowEqual({ a: 1, b: 'x' }, { a: 1, b: 'x' })",
      expectedOutput: "true",
      starter: `function shallowEqual(a, b) {
  return a === b;
}
`,
      hints: [
        "Start with `if (Object.is(a, b)) return true;`, then reject anything that is not a non-null object.",
        "Compare `Object.keys(a).length` with `Object.keys(b).length`.",
        "Loop over the keys of `a`: use `Object.prototype.hasOwnProperty.call(b, key)` and `Object.is(a[key], b[key])`.",
      ],
      tests: [
        { description: "equal primitive props", call: "shallowEqual({ a: 1, b: 'x' }, { a: 1, b: 'x' })", expected: true },
        { description: "different values", call: "shallowEqual({ a: 1 }, { a: 2 })", expected: false },
        { description: "extra key", call: "shallowEqual({ a: 1 }, { a: 1, b: 2 })", expected: false },
        { description: "nested object with new identity", call: "shallowEqual({ s: { c: 1 } }, { s: { c: 1 } })", expected: false },
        { description: "nested object with same identity", call: "(() => { const s = { c: 1 }; return shallowEqual({ s }, { s }); })()", expected: true },
        { description: "NaN values are equal", call: "shallowEqual({ n: NaN }, { n: NaN })", expected: true, hidden: true },
        { description: "same key count but different keys", call: "shallowEqual({ a: undefined }, { b: undefined })", expected: false, hidden: true },
        { description: "object vs null", call: "shallowEqual({}, null)", expected: false, hidden: true },
      ],
      solution: `function shallowEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || a === null || typeof b !== "object" || b === null) {
    return false;
  }
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    if (!Object.prototype.hasOwnProperty.call(b, key) || !Object.is(a[key], b[key])) {
      return false;
    }
  }
  return true;
}`,
      explanation: "This matches React's own `shallowEqual`. The `hasOwnProperty` check matters: `{ a: undefined }` and `{ b: undefined }` have the same key count and `b.a` reads as `undefined`, so a check based only on values would wrongly return true. Using `Object.is` makes `NaN` props equal and keeps comparison semantics consistent with hook dependencies.",
    },
    {
      kind: "code",
      id: "memoize-last",
      title: "Build a last-call memoizer (like useMemo with one slot)",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `memoizeLast(fn)` that returns a wrapped function. If called with the same number of arguments as the previous call and every argument is `Object.is`-equal to the previous one, return the previous result without calling `fn`. Otherwise call `fn`, remember the arguments and result, and return it. Only the **last** call is cached, just like a hook slot.",
      requirements: ["Cache only the most recent arguments and result", "Compare arguments with Object.is and compare argument counts", "The first call must always compute, even if fn returns undefined"],
      input: "const add = memoizeLast((a, b) => a + b); add(1, 2); add(1, 2);",
      expectedOutput: "fn runs once; both calls return 3",
      starter: `function memoizeLast(fn) {
  return fn;
}
`,
      hints: [
        "Keep `lastArgs` (initially null) and `lastResult` in the closure.",
        "Treat `lastArgs === null` as 'nothing cached yet' instead of checking whether lastResult is undefined.",
        "Compare `args.length` with `lastArgs.length`, then every argument with Object.is.",
      ],
      tests: [
        { description: "returns the computed value", call: "memoizeLast((a, b) => a + b)(2, 3)", expected: 5 },
        { description: "only the last call is cached", call: "(() => { let n = 0; const f = memoizeLast((a, b) => { n++; return a + b; }); f(1, 2); f(1, 2); f(2, 2); f(1, 2); return n; })()", expected: 3 },
        { description: "cached result is returned", call: "(() => { const f = memoizeLast((o) => ({ v: o })); return f(1) === f(1); })()", expected: true },
        { description: "NaN arguments hit the cache", call: "(() => { let n = 0; const f = memoizeLast((x) => { n++; return x; }); f(NaN); f(NaN); return n; })()", expected: 1, hidden: true },
        { description: "different argument count recomputes", call: "(() => { let n = 0; const f = memoizeLast(() => { n++; }); f(1); f(1, undefined); return n; })()", expected: 2, hidden: true },
        { description: "undefined result is still cached", call: "(() => { let n = 0; const f = memoizeLast(() => { n++; return undefined; }); f(); f(); return n; })()", expected: 1, hidden: true },
      ],
      solution: `function memoizeLast(fn) {
  let lastArgs = null;
  let lastResult;
  return (...args) => {
    if (
      lastArgs !== null &&
      args.length === lastArgs.length &&
      args.every((arg, i) => Object.is(arg, lastArgs[i]))
    ) {
      return lastResult;
    }
    lastResult = fn(...args);
    lastArgs = args;
    return lastResult;
  };
}`,
      explanation: "This is the same one-slot strategy React uses for each `useMemo`/`useCallback` hook: only the previous inputs are kept, so alternating between two inputs recomputes every time. Using `lastArgs === null` as the empty marker (rather than `lastResult === undefined`) lets functions that return `undefined` be cached too. React Compiler uses a similar idea with a special sentinel symbol.",
    },
  ],

  quiz: [
    {
      id: "q-memo-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`Badge` is wrapped in `memo`. `Parent` re-renders 5 times because of unrelated state. How many times does `Badge` render in total (including the first render)?",
      code: { language: "tsx", code: `const Badge = memo(function Badge({ user }: { user: { name: string } }) {\n  return <span>{user.name}</span>;\n});\n\nfunction Parent() {\n  const [tick, setTick] = useState(0);\n  return <Badge user={{ name: "Ada" }} />;\n}` },
      options: ["1", "5", "6", "0"],
      answer: 2,
      optionNotes: ["Would be true only if `user` kept the same identity.", "Forgets the initial mount.", null, "The component must render at least once to appear."],
      explanation: "`{ name: \"Ada\" }` is a new object on every Parent render, so shallow comparison fails each time. Badge renders on mount and on all 5 re-renders: 6 times.",
    },
    {
      id: "q-are-props-equal",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After adding this comparator, the price never updates on screen. Why?",
      code: { language: "tsx", code: `const Price = memo(PriceView, (prev, next) => prev.amount !== next.amount);` },
      options: [
        "memo does not accept a second argument",
        "The comparator returns true (skip) exactly when the amount changed",
        "amount should be compared with Object.is",
        "PriceView must be a class component",
      ],
      answer: 1,
      explanation: "`arePropsEqual` returns `true` to mean 'props are equal, skip rendering'. This comparator returns true when the amount differs, so the component skips exactly the renders it needs. Use `===`.",
    },
    {
      id: "q-breaks-memo",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which props defeat the default memo comparison when written inline in the parent's render? (Select all that apply)",
      options: [
        "`style={{ margin: 8 }}`",
        "`onClick={() => save(id)}`",
        "`count={items.length}`",
        "`<Card><Icon /></Card>` (the children prop)",
        "`label=\"Save\"`",
      ],
      answers: [0, 1, 3],
      explanation: "Objects, functions and JSX elements are recreated on every render, so their identity changes. Numbers and strings are primitives compared by value and stay equal if the value does not change.",
    },
    {
      id: "q-memo-guarantee",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A component wrapped in `memo` never re-renders when its props are unchanged.",
      answer: false,
      explanation: "It still re-renders when its own state changes or a context it reads changes, and React treats memo as a performance hint rather than a guarantee.",
    },
    {
      id: "q-object-is",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which built-in function does React use to compare each prop and each hook dependency? (Write the call, e.g. `Foo.bar`)",
      accepted: ["Object.is", "Object.is()"],
      explanation: "React compares with `Object.is`, which is like `===` except for `NaN` (equal to itself) and `+0`/`-0` (not equal).",
    },
  ],

  recap: [
    "React compares props and dependencies with `Object.is`: primitives by value, objects and functions by reference.",
    "`memo` skips a render when props are shallow-equal and there is no pending state or context change.",
    "Inline objects, arrays, functions and JSX children create new references and silently defeat memo.",
    "`arePropsEqual` returns true to skip; ignoring callback props there causes stale closures.",
    "Hooks store `[value, deps]` in fiber slots found by call order; only the last inputs are cached.",
    "Memoization is an optimisation, never a correctness mechanism; apply it where profiling says it helps.",
  ],

  flashcards: [
    { id: "fc-shallow", kind: "definition", front: "What is shallow equality?", back: "Same set of own keys, and `Object.is(a[k], b[k])` for each key. Nested objects are compared by reference only." },
    { id: "fc-are-props-equal", kind: "syntax", front: "What does `arePropsEqual` return to skip a render?", back: "`true` (props equal → skip). The opposite of `shouldComponentUpdate`." },
    { id: "fc-children", kind: "mistake", front: "Why does `memo(Card)` re-render for `<Card><Icon /></Card>`?", back: "`<Icon />` creates a new element object on every parent render, so `children` changes identity." },
    { id: "fc-memo-state", kind: "concept", front: "When does a memoized component re-render despite equal props?", back: "When its own state changes or a context it consumes changes." },
    { id: "fc-hook-slot", kind: "interview", front: "How does React store a useMemo result?", back: "As `[value, deps]` in the hook's `memoizedState` on the fiber, compared with Object.is on the next render." },
  ],

  references: [
    { label: "react.dev: memo", url: "https://react.dev/reference/react/memo" },
    { label: "react.dev: useMemo", url: "https://react.dev/reference/react/useMemo" },
    { label: "react.dev: useCallback", url: "https://react.dev/reference/react/useCallback" },
    { label: "MDN: Object.is()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/is" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 3: React Compiler                                                    */
/* -------------------------------------------------------------------------- */

const reactCompiler: Lesson = {
  slug: "react-compiler",
  title: "React Compiler Fundamentals: Automatic Memoization at Build Time",
  level: "advanced",
  minutes: 35,
  summary: "How React Compiler 1.0 analyses components at build time, inserts fine-grained memoization with a per-component cache, relies on the Rules of React, and how to adopt it incrementally.",
  objectives: [
    "Explain what React Compiler does and how it differs from manual useMemo/useCallback/memo",
    "Install and configure the compiler for Vite, Next.js and Babel-based builds",
    "Read compiled output: the `_c(n)` cache, dependency checks and the sentinel value",
    "List the Rules of React the compiler relies on and use the ESLint rules to find violations",
    "Adopt the compiler incrementally with `compilationMode`, `\"use memo\"` and `\"use no memo\"`",
  ],
  keyConcepts: ["Build-time compilation", "Automatic memoization", "Memo cache (useMemoCache)", "Reactive scopes", "Rules of React", "Bailout", "\"use no memo\"", "compilationMode", "eslint-plugin-react-hooks"],

  what: `**React Compiler** is a build-time tool (shipped primarily as a Babel plugin, \`babel-plugin-react-compiler\`) that automatically memoizes your components and hooks. It reached its stable **1.0** release in October 2025.

You keep writing plain components without \`useMemo\`, \`useCallback\` or \`memo\`. The compiler analyses each component, works out which values depend on which props and state, and rewrites the code so that values, callbacks and JSX are recomputed **only when their inputs change**. The result behaves like a perfectly hand-memoized component, at a finer granularity than most people would write by hand.`,

  why: `Manual memoization is tedious and fragile:

- It is easy to **forget**, or to break it with one inline object (see the previous lesson).
- Dependency arrays drift out of date, causing stale values or wasted work.
- It clutters components and makes refactoring risky.
- \`useMemo\` cannot be used after an early return or inside conditions, so some values simply cannot be memoized by hand.

The compiler removes this whole category of work and bugs. Meta reported production deployments where interactions became noticeably faster without code changes, and teams can delete large amounts of memoization boilerplate. It also turns the **Rules of React** from a convention into something tooling checks.`,

  how: `At build time, for every function the compiler identifies as a component or hook:

1. **Parse and lower** the Babel AST into a high-level intermediate representation (HIR) and control-flow graph.
2. **Analyse** data flow: which values are *reactive* (derived from props, state, context) and which are constant; where values are mutated; which values are created together.
3. **Group** instructions into *reactive scopes*: blocks of code whose outputs change together and depend on the same inputs.
4. **Emit** code where each scope is guarded by a cache check: if all inputs are unchanged (\`!==\` against cached values), reuse the cached output; otherwise recompute and store.

The cache is an array allocated per component instance with the hook \`useMemoCache\` (imported as \`c\` from \`react/compiler-runtime\` and usually aliased \`_c\`). If the compiler cannot prove a function follows the Rules of React, it **skips** that function and leaves it unoptimised instead of risking incorrect behaviour.`,

  subtopics: [
    {
      title: "Installing and configuring the compiler",
      body: `The compiler must run **first** in your Babel pipeline so it sees the original source:

- **Next.js 16**: set \`reactCompiler: true\` in \`next.config.ts\` (stable since Next.js 16) and install \`babel-plugin-react-compiler\`. Next.js only runs the Babel plugin on files that contain JSX or hooks.
- **Vite**: add \`babel-plugin-react-compiler\` to the Babel plugins of \`@vitejs/plugin-react\` (check your plugin version's docs; newer versions also ship a dedicated preset).
- **Other Babel setups** (Expo, Metro, webpack with babel-loader): add the plugin to \`babel.config.js\`.

React 19 includes the runtime (\`react/compiler-runtime\`). React 17 and 18 are supported too: install \`react-compiler-runtime\` and set the \`target\` option to \`"17"\` or \`"18"\`.`,
      code: {
        language: "typescript",
        code: `// next.config.ts (Next.js 16)
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
};
export default nextConfig;

// vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [
    react({
      babel: { plugins: [["babel-plugin-react-compiler", { target: "19" }]] },
    }),
  ],
});`,
      },
    },
    {
      title: "What compiled output looks like",
      body: `For a component like \`function Greeting({ name }) { const message = "Hello, " + name; return <h1>{message}</h1>; }\` the compiler emits code roughly like the snippet below. Points to notice:

- \`const $ = _c(2)\` allocates a cache with two slots for this component instance; it persists across renders like any hook state.
- Each reactive scope checks its **inputs** against cached slots with \`!==\` and either recomputes or reads the cached **output**.
- On first render, slots contain a special sentinel (\`Symbol.for("react.memo_cache_sentinel")\`), so the first comparison always fails, even if an input is \`undefined\`.
- Values that depend on nothing (constant JSX) are computed once and cached behind a sentinel check.

Because JSX elements are cached, a child receives the **same element object** when its props are unchanged, and React bails out without the child needing \`memo\`.`,
      code: {
        language: "javascript",
        code: `import { c as _c } from "react/compiler-runtime";

function Greeting({ name }) {
  const $ = _c(2);
  let t0;
  if ($[0] !== name) {
    const message = "Hello, " + name;
    t0 = <h1>{message}</h1>;
    $[0] = name;   // input
    $[1] = t0;     // output
  } else {
    t0 = $[1];
  }
  return t0;
}`,
      },
    },
    {
      title: "The Rules of React the compiler relies on",
      body: `The compiler's optimisations are only safe if your code follows the **Rules of React**:

1. **Components and hooks are pure** during render: same inputs (props, state, context) produce the same output, with no side effects (no network calls, no mutation of variables outside the component, no \`Math.random()\` or \`Date.now()\` in output).
2. **Props, state and values passed to hooks are immutable**: never mutate them; create new objects.
3. **Values returned from hooks and passed to JSX are not mutated afterwards.**
4. **Hooks are called unconditionally at the top level**, only from components or other hooks.
5. **Refs are not read or written during render** (except for lazy initialisation); use them in effects and handlers.

If a function breaks a rule the compiler can detect, it bails out on that function only. Rules it cannot detect (for example mutating a global object during render) can produce bugs once code is memoized, which is why the lint rules are essential.`,
    },
    {
      title: "Linting with eslint-plugin-react-hooks",
      body: `The compiler's analysis is exposed as ESLint rules in **\`eslint-plugin-react-hooks\`** (the separate \`eslint-plugin-react-compiler\` package was folded into it). The recommended preset of the current major version enables compiler-powered rules such as:

- \`react-hooks/purity\`: impure calls during render (\`Date.now()\`, \`Math.random()\`).
- \`react-hooks/refs\`: reading or writing \`ref.current\` during render.
- \`react-hooks/immutability\`: mutating props, state or hook return values.
- \`react-hooks/set-state-in-render\` and \`react-hooks/set-state-in-effect\`: update loops and unnecessary effect-driven state.
- \`react-hooks/incompatible-library\`: libraries whose APIs return values that cannot be memoized safely.

You can enable the lint rules **before** enabling the compiler: fixing violations first makes adoption smooth, and the rules are valuable even without the compiler.`,
      code: {
        language: "javascript",
        code: `// eslint.config.js
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig } from "eslint/config";

export default defineConfig([
  reactHooks.configs.flat.recommended, // classic hooks rules + compiler-powered rules
]);`,
      },
    },
    {
      title: "Incremental adoption: compilationMode and directives",
      body: `Large codebases rarely switch the compiler on everywhere at once. The tools for gradual rollout:

- **\`compilationMode\`** option: \`"infer"\` (default: compile functions that look like components or hooks), \`"annotation"\` (compile **only** functions containing the \`"use memo"\` directive), \`"syntax"\` (only Flow component/hook syntax) or \`"all"\`.
- **\`"use memo"\`** directive at the top of a function opts it in (useful with annotation mode).
- **\`"use no memo"\`** directive opts a function out. Treat it as a temporary escape hatch while you fix a rule violation, and leave a comment explaining why.
- **\`sources\`** / directory-based configuration (or applying the Babel plugin only to some paths) to start with one feature folder.
- **Gating**: the \`gating\` option compiles both versions of each function and picks one at runtime via a feature flag, enabling A/B rollouts.

Existing \`useMemo\` / \`useCallback\` / \`memo\` can stay: the compiler preserves them (the \`preserve-manual-memoization\` rule warns if it cannot). Remove them gradually once tests pass, and keep \`useMemo\`/\`useCallback\` where a stable identity is needed as an effect dependency and you want that to be explicit.`,
      code: {
        language: "tsx",
        code: `// babel option: { compilationMode: "annotation" }
export function OrdersTable({ orders }: { orders: Order[] }) {
  "use memo"; // compiled in annotation mode
  const total = orders.reduce((sum, o) => sum + o.amount, 0);
  return <Table rows={orders} footer={<Total value={total} />} />;
}

export function LegacyWidget(props: Props) {
  "use no memo"; // temporarily opted out: mutates a shared object during render (see TICKET-123)
  return <ThirdPartyWidget config={mutableConfig} {...props} />;
}`,
      },
    },
  ],

  syntax: {
    body: "The compiler has no runtime API of its own in your source: you configure it in the build and optionally use two directives inside functions.",
    code: {
      language: "javascript",
      code: `// babel.config.js: the compiler must be the first plugin
module.exports = {
  plugins: [
    ["babel-plugin-react-compiler", {
      target: "19",                  // "17" | "18" | "19" (17/18 need react-compiler-runtime)
      compilationMode: "infer",      // "infer" | "annotation" | "syntax" | "all"
      panicThreshold: "none",        // skip functions with errors instead of failing the build
    }],
  ],
};

// Inside a function body:
"use memo";     // opt in (annotation mode)
"use no memo";  // opt out (escape hatch)`,
    },
  },

  examples: [
    {
      id: "before-after",
      title: "Before and after: deleting manual memoization",
      level: "basic",
      language: "tsx",
      code: `// Before: hand-memoized
const ProductCard = memo(function ProductCard({ product, onAdd }: Props) {
  const price = useMemo(() => formatPrice(product.price, product.currency), [product.price, product.currency]);
  const handleAdd = useCallback(() => onAdd(product.id), [onAdd, product.id]);
  return <Card title={product.name} price={price} onAdd={handleAdd} />;
});

// After: written plainly; the compiler produces equivalent (often finer) memoization
function ProductCard({ product, onAdd }: Props) {
  const price = formatPrice(product.price, product.currency);
  const handleAdd = () => onAdd(product.id);
  return <Card title={product.name} price={price} onAdd={handleAdd} />;
}`,
      explanation: "The compiled version caches `price` keyed on `product.price` and `product.currency`, the `handleAdd` closure keyed on `onAdd` and `product.id`, and the `<Card>` element keyed on its inputs. When nothing changed, the component returns the cached element and React skips `Card` entirely, which gives the effect of `memo` without writing it.",
    },
    {
      id: "cache-slots-model",
      title: "Modelling compiled output: cache slots and the sentinel",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const SENTINEL = Symbol.for("react.memo_cache_sentinel");
const createCache = (size) => new Array(size).fill(SENTINEL); // what _c(size) allocates

let formatCalls = 0;
function format(amount, currency) {
  formatCalls++;
  return currency + " " + amount.toFixed(2);
}

// Hand-written equivalent of compiling:
//   function Price({ amount, currency }) {
//     const label = format(amount, currency);
//     return <span>{label}</span>;
//   }
const $ = createCache(5);
function PriceCompiled({ amount, currency }) {
  let label;
  if ($[0] !== amount || $[1] !== currency) { // scope 1 inputs
    label = format(amount, currency);
    $[0] = amount; $[1] = currency; $[2] = label;
  } else {
    label = $[2];
  }
  let element;
  if ($[3] !== label) {                       // scope 2 input
    element = { type: "span", children: label };
    $[3] = label; $[4] = element;
  } else {
    element = $[4];
  }
  return element;
}

const first = PriceCompiled({ amount: 5, currency: "USD" });
const second = PriceCompiled({ amount: 5, currency: "USD" });
console.log(first === second, formatCalls);
const third = PriceCompiled({ amount: 7, currency: "USD" });
console.log(third.children, formatCalls);`,
      expectedOutput: `true 1
USD 7.00 2`,
      explanation: "The second render receives a new props object, but every scope input is unchanged, so `format` is not called and the exact same element object is returned: React will bail out of rendering `<span>`'s subtree. Changing `amount` recomputes both scopes. The sentinel guarantees that the first render always computes, because no real value is `!==`-equal to it... except the sentinel itself, which user code never produces.",
    },
    {
      id: "impure-render",
      title: "Why the compiler requires pure renders",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const SENTINEL = Symbol.for("react.memo_cache_sentinel");
const analyticsQueue = [];

// Impure component: pushes to a global during render (breaks the Rules of React).
function Item({ id }) {
  analyticsQueue.push("viewed " + id);
  return "Item " + id;
}

// Simulated compiled version: output cached per input, as the compiler would do.
const cache = [SENTINEL, SENTINEL];
function ItemCompiled(props) {
  if (cache[0] !== props.id) {
    cache[1] = Item(props);
    cache[0] = props.id;
  }
  return cache[1];
}

for (let i = 0; i < 3; i++) Item({ id: 1 });
console.log("uncompiled side effects:", analyticsQueue.length);

analyticsQueue.length = 0;
for (let i = 0; i < 3; i++) ItemCompiled({ id: 1 });
console.log("compiled side effects:", analyticsQueue.length);`,
      expectedOutput: `uncompiled side effects: 3
compiled side effects: 1`,
      explanation: "Code that relied on running during every render changes behaviour once render work is skipped. React never promised how many times a component renders (Strict Mode, transitions and Suspense can all re-run or discard renders), so this code was already buggy; memoization just exposes it. Move side effects such as analytics into `useEffect` or event handlers. The `react-hooks/purity` and `react-hooks/immutability` lint rules flag many of these cases.",
    },
    {
      id: "rollout",
      title: "Real-world: rolling the compiler out in an existing app",
      level: "real-world",
      language: "bash",
      code: `# 1. Lint first: surface Rules of React violations without changing runtime behaviour
npm install -D eslint-plugin-react-hooks@latest
npx eslint "src/**/*.{ts,tsx}"

# 2. Install the compiler (React 17/18 also need: npm install react-compiler-runtime)
npm install -D --save-exact babel-plugin-react-compiler@latest

# 3. Enable it for one directory or in annotation mode, run the test suite and e2e tests
# 4. Profile key interactions before/after (React DevTools marks compiled components
#    with a "Memo ✨" badge)
# 5. Widen the scope; delete manual useMemo/useCallback/memo only where tests stay green`,
      explanation: "Pinning an exact version (`--save-exact`) is recommended because a compiler upgrade can change memoization behaviour; upgrade deliberately with tests. Measuring before and after keeps the rollout evidence-based, and the DevTools badge confirms which components were actually compiled versus skipped.",
    },
  ],

  internals: `### Pipeline

1. **Babel AST → HIR.** Each component/hook is lowered into a control-flow graph of simple instructions, which makes conditions, loops and early returns explicit.
2. **SSA and type inference.** Every value is assigned once, and the compiler infers which values are primitives, objects, functions, JSX, or hook results (built-in hooks such as \`useState\` have known signatures).
3. **Mutability and aliasing analysis.** The compiler tracks where each object is created, mutated and aliased, to find the range of instructions during which a value can still change.
4. **Reactive scope inference.** Instructions that create or mutate the same values are grouped into scopes. Each scope's *dependencies* are the reactive values it reads (props, state, context, results of other scopes).
5. **Codegen.** Each scope becomes an \`if\` block that compares its dependencies with cached slots and stores dependencies and outputs into the cache.

### The memo cache

\`_c(n)\` is \`useMemoCache(n)\`: a hook that returns an array of length \`n\` stored on the fiber's update queue (like other hook state), initialised with the memo-cache sentinel. Because it is a hook, each component **instance** has its own cache, and it follows the normal hook lifecycle: it persists across renders and is discarded on unmount.

### Why compiled memoization is finer than manual

Manual \`useMemo\` must be called unconditionally at the top level, before any early return. Compiled scopes are ordinary \`if\` blocks, so the compiler can memoize values *inside* branches and *after* early returns, and it caches JSX elements, which makes child bailouts happen without \`memo\`.

### Bailouts

If the compiler finds something it cannot prove safe (a detected rule violation, unsupported syntax, a value it cannot analyse), it skips that function and emits it unchanged. With the default \`panicThreshold\`, these diagnostics do not fail the build; they surface through the ESLint rules instead.`,

  mistakes: [
    {
      title: "Relying on side effects during render",
      explanation: "Logging, analytics, mutation of globals or reading `Date.now()` during render behave differently once render work is cached. Move side effects to effects or event handlers.",
      wrong: { language: "tsx", code: `function Banner({ id }: { id: string }) {\n  trackImpression(id); // runs on every render... until it is memoized\n  return <Ad id={id} />;\n}` },
      right: { language: "tsx", code: `function Banner({ id }: { id: string }) {\n  useEffect(() => trackImpression(id), [id]);\n  return <Ad id={id} />;\n}` },
    },
    {
      title: "Mutating props or state in place",
      explanation: "The compiler skips recomputation when references are unchanged. If you mutate an array in place and pass the same reference, cached output is reused and the UI shows stale data.",
      wrong: { language: "tsx", code: `function addTag(tag: string) {\n  tags.push(tag);   // same array reference\n  setTags(tags);    // React (and the compiler) see no change\n}` },
      right: { language: "tsx", code: `function addTag(tag: string) {\n  setTags((prev) => [...prev, tag]);\n}` },
    },
    {
      title: "Reading ref.current during render",
      explanation: "Refs are mutable and changing them does not trigger renders, so a value derived from `ref.current` during render can be cached forever. Read refs in effects or handlers, or use state when the value should drive rendering.",
    },
    {
      title: "Using \"use no memo\" as a permanent fix",
      explanation: "Opting out hides the underlying rule violation, which can also break under Strict Mode or concurrent rendering. Track every directive with a comment and a ticket, and remove it once the code is fixed.",
    },
  ],

  bestPractices: [
    "Enable the `eslint-plugin-react-hooks` recommended preset first and fix violations before turning the compiler on.",
    "Roll out incrementally (one directory or annotation mode), with tests and before/after profiling.",
    "Pin the compiler version and upgrade deliberately; memoization changes can expose latent bugs.",
    "Write new components without manual memoization; keep existing memo hooks until tests prove they can go.",
    "Keep renders pure and data immutable: this is what makes both the compiler and concurrent React correct.",
    "Treat `\"use no memo\"` as a temporary, documented escape hatch.",
  ],

  interview: [
    {
      question: "What does React Compiler do, and when does it run?",
      answer: "It is a build-time Babel plugin that analyses components and hooks, infers which values depend on which reactive inputs, and rewrites the code to cache values, callbacks and JSX in a per-instance cache (`useMemoCache`), recomputing them only when their inputs change. It does nothing at runtime beyond the inserted cache checks, and it is stable since version 1.0 (October 2025).",
      level: "intermediate",
    },
    {
      question: "Why does the compiler need the Rules of React?",
      answer: "Memoization is only correct if a component's output depends solely on its inputs and inputs are never mutated in place. If render has side effects, skipping it changes behaviour; if an object is mutated without changing its reference, the cache returns stale output. The compiler bails out of functions where it detects violations, and the ESLint rules flag them.",
      level: "advanced",
    },
    {
      question: "Can the compiler memoize things manual useMemo cannot?",
      answer: "Yes. Manual hooks must be called unconditionally before early returns, but compiled reactive scopes are plain conditional blocks, so values inside branches and after early returns can be cached. It also caches JSX elements, so children bail out without `memo`, and it never has stale or over-broad dependency arrays.",
      level: "advanced",
    },
    {
      question: "How would you adopt the compiler in a large existing codebase?",
      answer: "Enable the react-hooks lint preset and fix violations; install the compiler pinned to an exact version; enable it for a subset (a directory, or `compilationMode: \"annotation\"` with `\"use memo\"`), optionally behind gating; run unit and e2e tests and profile key flows; use `\"use no memo\"` temporarily for problem components; widen the scope and then gradually remove manual memoization.",
      level: "expert",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "memo-cache",
      title: "Implement the compiler's cache-slot helper",
      difficulty: "medium",
      language: "javascript",
      prompt: `Model the compiler's memo cache. Implement:

- \`createMemoCache(size)\`: returns an array of length \`size\` filled with \`SENTINEL\` (already defined in the starter).
- \`cached($, start, deps, compute)\`: the dependencies of this scope are stored in slots \`start\` … \`start + deps.length - 1\`, and the output in slot \`start + deps.length\`. If every dependency is \`!==\`-unchanged compared with its slot, return the cached output. Otherwise call \`compute()\`, store the new dependencies and output, and return the output.`,
      requirements: ["Fill a new cache with SENTINEL so the first call always computes", "Compare each dependency with its own slot", "Store the output immediately after the dependency slots"],
      input: "const $ = createMemoCache(3); cached($, 0, [1, 2], () => 3); cached($, 0, [1, 2], () => 3);",
      expectedOutput: "compute runs once; both calls return 3",
      starter: `const SENTINEL = Symbol.for("react.memo_cache_sentinel");

function createMemoCache(size) {
  return new Array(size);
}

function cached($, start, deps, compute) {
  return compute();
}
`,
      hints: [
        "`new Array(size).fill(SENTINEL)` creates the initial cache.",
        "Loop `i` from 0 to `deps.length - 1` and compare `$[start + i] !== deps[i]`.",
        "When something changed, write each dep to `$[start + i]` and the result to `$[start + deps.length]`.",
      ],
      tests: [
        { description: "cache is filled with the sentinel", call: "createMemoCache(3).every((slot) => slot === SENTINEL)", expected: true },
        { description: "recomputes only when deps change", call: "(() => { const $ = createMemoCache(3); let n = 0; const f = (a, b) => cached($, 0, [a, b], () => { n++; return a + b; }); f(1, 2); f(1, 2); f(1, 3); return [f(1, 3), n]; })()", expected: [4, 2] },
        { description: "first call computes even when deps are undefined", call: "(() => { const $ = createMemoCache(2); let n = 0; cached($, 0, [undefined], () => { n++; return 'x'; }); cached($, 0, [undefined], () => { n++; return 'x'; }); return n; })()", expected: 1 },
        { description: "two scopes share one cache independently", call: "(() => { const $ = createMemoCache(4); let a = 0, b = 0; const run = (x, y) => [cached($, 0, [x], () => { a++; return x * 2; }), cached($, 2, [y], () => { b++; return y + '!'; })]; run(1, 'hi'); run(1, 'yo'); const out = run(1, 'yo'); return [out, a, b]; })()", expected: [[2, "yo!"], 1, 2], hidden: true },
        { description: "returns the same object reference when cached", call: "(() => { const $ = createMemoCache(2); const make = (id) => cached($, 0, [id], () => ({ id })); return make(7) === make(7); })()", expected: true, hidden: true },
      ],
      solution: `const SENTINEL = Symbol.for("react.memo_cache_sentinel");

function createMemoCache(size) {
  return new Array(size).fill(SENTINEL);
}

function cached($, start, deps, compute) {
  let changed = false;
  for (let i = 0; i < deps.length; i++) {
    if ($[start + i] !== deps[i]) {
      changed = true;
      break;
    }
  }
  if (!changed) return $[start + deps.length];
  const value = compute();
  for (let i = 0; i < deps.length; i++) $[start + i] = deps[i];
  $[start + deps.length] = value;
  return value;
}`,
      explanation: "This is the shape of every compiled reactive scope: compare inputs with their slots, recompute and write back on change, otherwise read the output slot. The sentinel matters because `undefined` is a legitimate dependency value: if the cache started as `undefined`, the first call with an `undefined` dependency would wrongly read an empty output slot. Returning the cached object keeps identity stable, which is what lets React bail out of child renders.",
    },
    {
      kind: "self-check",
      id: "rules-audit",
      title: "Audit a component for compiler readiness",
      difficulty: "hard",
      language: "tsx",
      prompt: `Find every Rules of React violation in this component that would make it unsafe to compile (or that the compiler/linter would flag), and rewrite it so it can be compiled without \`"use no memo"\`.

\`\`\`tsx
let renderCount = 0;

function Cart({ items, user }: { items: Item[]; user: User }) {
  renderCount++;
  const inputRef = useRef<HTMLInputElement>(null);
  if (items.length === 0) return <Empty />;
  const [coupon, setCoupon] = useState("");
  items.sort((a, b) => a.price - b.price);
  const width = inputRef.current?.offsetWidth ?? 0;
  const greeting = "Hi " + user.name + ", it is " + new Date().toLocaleTimeString();
  return (
    <form style={{ width }}>
      <p>{greeting}</p>
      <input ref={inputRef} value={coupon} onChange={(e) => setCoupon(e.target.value)} />
      <ItemList items={items} />
    </form>
  );
}
\`\`\``,
      requirements: ["Identify at least five violations", "Explain why each breaks memoization or React's guarantees", "Provide a corrected component"],
      hints: [
        "Look for: a mutated module variable, a hook after an early return, an in-place mutation of a prop, a ref read during render, and an impure call during render.",
        "Fixes: remove or move the counter into an effect, move useState above the return, sort a copy (`items.toSorted(...)`), measure the input in an effect or use CSS, and keep time in state updated by an effect/interval or render a static greeting.",
      ],
      checklist: [
        "Flags `renderCount++` as mutation of a global during render (impure) and removes it or moves it to an effect",
        "Flags `useState` after the early return as a conditional hook call and moves it to the top",
        "Flags `items.sort(...)` as in-place mutation of a prop and replaces it with `items.toSorted(...)` or `[...items].sort(...)`",
        "Flags `inputRef.current?.offsetWidth` as reading a ref during render and moves measurement to an effect (with state) or replaces it with CSS",
        "Flags `new Date()` in render output as impure and moves time into state updated from an effect or removes it",
        "The rewritten component compiles without `\"use no memo\"` and passes the react-hooks lint rules",
      ],
      solution: `function Cart({ items, user }: { items: Item[]; user: User }) {
  const [coupon, setCoupon] = useState("");          // hooks before any return
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  if (items.length === 0) return <Empty />;

  const sorted = items.toSorted((a, b) => a.price - b.price); // no prop mutation
  const greeting = "Hi " + user.name + ", it is " + now.toLocaleTimeString();

  return (
    <form className="cart-form">  {/* width handled by CSS instead of reading a ref in render */}
      <p>{greeting}</p>
      <input value={coupon} onChange={(e) => setCoupon(e.target.value)} />
      <ItemList items={sorted} />
    </form>
  );
}`,
      explanation: "Each violation either makes render impure (global counter, `new Date()`), breaks hook ordering (useState after an early return), mutates an input the compiler assumes is immutable (`items.sort`), or reads mutable state that React does not track (`ref.current`). Once fixed, the compiler can safely cache `sorted`, `greeting` and the JSX, and the component also behaves correctly under Strict Mode and concurrent rendering.",
    },
  ],

  quiz: [
    {
      id: "q-when",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "When does React Compiler add memoization to your components?",
      options: ["At runtime, the first time each component renders", "At build time, as a Babel transform", "Only in development mode", "When you call `React.compile()`"],
      answer: 1,
      explanation: "The compiler is a build-time transform (Babel plugin). The output contains cache checks using `useMemoCache`; there is no runtime compilation step.",
    },
    {
      id: "q-opt-out",
      format: "single",
      category: "completion",
      difficulty: "easy",
      prompt: "Which directive at the top of a component opts it out of compilation?",
      options: ["\"use client\"", "\"use no memo\"", "\"use strict\"", "\"no compile\""],
      answer: 1,
      optionNotes: ["`\"use client\"` marks a Client Component boundary for React Server Components; unrelated to the compiler.", null, "`\"use strict\"` enables JavaScript strict mode.", "Not a real directive."],
      explanation: "`\"use no memo\"` opts a function out; `\"use memo\"` opts in when `compilationMode` is `\"annotation\"`.",
    },
    {
      id: "q-react-version",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "React Compiler can only be used with React 19.",
      answer: false,
      explanation: "React 19 ships the runtime in `react/compiler-runtime`. React 17 and 18 are supported by installing `react-compiler-runtime` and setting the `target` option.",
    },
    {
      id: "q-violations",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which of these, inside a component's render, violate the Rules of React the compiler relies on? (Select all that apply)",
      options: [
        "`props.items.push(newItem)`",
        "`const width = ref.current.offsetWidth`",
        "`if (loading) return <Spinner />;` followed by `useState(...)`",
        "`const total = items.reduce((s, i) => s + i.price, 0)`",
        "`const label = name.toUpperCase()`",
      ],
      answers: [0, 1, 2],
      explanation: "Mutating props, reading refs during render and calling hooks after a conditional return are violations. Deriving values with pure computations (`reduce`, `toUpperCase`) is exactly what the compiler memoizes.",
    },
    {
      id: "q-annotation",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which `compilationMode` value compiles only functions that contain the `\"use memo\"` directive?",
      accepted: ["annotation", "\"annotation\""],
      explanation: "`compilationMode: \"annotation\"` is used for incremental opt-in adoption. The default is `\"infer\"`.",
    },
    {
      id: "q-sentinel",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "A compiled scope checks `if ($[0] !== value)`. Why are cache slots initialised with a special sentinel symbol instead of `undefined`?",
      options: [
        "Symbols are faster to compare than undefined",
        "So the first render always computes, even when a dependency's value is undefined",
        "Because arrays cannot contain undefined",
        "To prevent garbage collection of the cache",
      ],
      answer: 1,
      explanation: "If slots started as `undefined`, a first render with `value === undefined` would skip computation and read an empty output slot. A unique sentinel never equals a real value.",
    },
  ],

  recap: [
    "React Compiler (stable 1.0, October 2025) is a build-time Babel plugin that memoizes components and hooks automatically.",
    "Compiled code allocates a per-instance cache with `_c(n)` (`useMemoCache`) and guards each reactive scope with `!==` checks on its inputs.",
    "It caches values, callbacks and JSX, can memoize after early returns, and makes children bail out without `memo`.",
    "Correctness depends on the Rules of React: pure render, immutable props/state, top-level hooks, no ref access in render.",
    "Use the `eslint-plugin-react-hooks` recommended preset to find violations; the compiler bails out of functions it cannot prove safe.",
    "Adopt incrementally with `compilationMode`, `\"use memo\"`, `\"use no memo\"` and gating; pin the version and test.",
  ],

  flashcards: [
    { id: "fc-compiler", kind: "definition", front: "What is React Compiler?", back: "A build-time Babel plugin that automatically memoizes components and hooks by inserting cache checks; stable since 1.0 (Oct 2025)." },
    { id: "fc-c", kind: "syntax", front: "What is `const $ = _c(4)` in compiled output?", back: "`useMemoCache(4)`: allocates a 4-slot per-instance cache (from `react/compiler-runtime`) holding scope inputs and outputs." },
    { id: "fc-no-memo", kind: "syntax", front: "How do you opt one component out of the compiler?", back: "Put the directive `\"use no memo\"` at the top of the function body." },
    { id: "fc-rules", kind: "concept", front: "Which Rules of React does the compiler rely on?", back: "Pure render, immutable props/state/hook values, hooks called unconditionally at top level, no reading/writing refs during render." },
    { id: "fc-bailout", kind: "interview", front: "What does the compiler do with code it cannot prove safe?", back: "It skips (bails out of) that function and emits it unchanged, reporting the issue through diagnostics and lint rules." },
  ],

  references: [
    { label: "react.dev: React Compiler introduction", url: "https://react.dev/learn/react-compiler/introduction" },
    { label: "react.dev: React Compiler installation", url: "https://react.dev/learn/react-compiler/installation" },
    { label: "react.dev: Incremental adoption", url: "https://react.dev/learn/react-compiler/incremental-adoption" },
    { label: "react.dev: Rules of React", url: "https://react.dev/reference/rules" },
    { label: "react.dev blog: React Compiler v1.0", url: "https://react.dev/blog/2025/10/07/react-compiler-1" },
    { label: "Next.js: reactCompiler option", url: "https://nextjs.org/docs/app/api-reference/config/next-config-js/reactCompiler" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                      */
/* -------------------------------------------------------------------------- */

const performanceAndMemoization: Module = {
  slug: "performance-and-memoization",
  title: "Performance, Memoization and the React Compiler",
  level: "advanced",
  introduction: `This module turns rendering internals into practical speed. You will learn to measure before optimising, shrink the amount of work each update causes (colocation, composition, virtualization, transitions, smaller bundles), understand exactly when memoization works and why it silently fails, and finally let **React Compiler** apply memoization automatically at build time while you keep your components pure.`,
  objectives: [
    "Diagnose slow interactions with the React Profiler, the Performance panel and Web Vitals",
    "Apply structural optimisations: colocation, children-as-props, virtualization, deferred rendering and code splitting",
    "Explain React.memo's shallow Object.is comparison and fix props that defeat it",
    "Read React Compiler output and adopt the compiler safely in an existing codebase",
  ],
  lessons: [performanceOptimisation, memoization, reactCompiler],
  quiz: [
    {
      id: "m-order",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A settings page re-renders a heavy `<Preview>` on every keystroke in an unrelated `<NameField>` owned by the same parent. Which fix is cheapest and needs no memoization?",
      options: [
        "Wrap `Preview` in `memo` with a deep comparator",
        "Move the name state into `NameField` (colocation)",
        "Virtualize `Preview`",
        "Lazy-load `Preview`",
      ],
      answer: 1,
      explanation: "If only `NameField` reads the name, colocating the state there means keystrokes re-render only `NameField`. No comparison cost and no extra code.",
    },
    {
      id: "m-memo-children",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Passing JSX as `children` to a `memo` component keeps memoization effective without extra work.",
      answer: false,
      explanation: "JSX children are new element objects on every parent render, so the `children` prop changes identity and memo re-renders. (React Compiler caches such elements automatically.)",
    },
    {
      id: "m-transition",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What does wrapping a state update in `startTransition` change?",
      options: [
        "It makes the render itself faster",
        "It renders the update at lower priority and makes it interruptible by urgent input",
        "It delays the update by a fixed number of milliseconds",
        "It skips rendering components whose props are equal",
      ],
      answer: 1,
      explanation: "Transitions do not reduce work; they schedule it in a lower-priority lane with time slicing so urgent updates (typing, clicks) can interrupt it.",
    },
    {
      id: "m-compiler-cache",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements about React Compiler output are true? (Select all that apply)",
      options: [
        "Each component instance gets its own cache array",
        "Cache slots start with a sentinel so the first render always computes",
        "JSX elements can be cached, so unchanged children are skipped without `memo`",
        "The compiler performs deep equality checks on props",
      ],
      answers: [0, 1, 2],
      explanation: "The cache comes from the `useMemoCache` hook (per instance), is initialised with a sentinel, and stores JSX as well as values. Comparisons are reference checks (`!==`), not deep equality.",
    },
    {
      id: "m-virtual",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A virtual list has rowHeight 50, viewport height 200, scrollTop 500 and overscan 1. Which index range [start, end) is rendered (list has 1,000 rows)?",
      options: ["[9, 15)", "[10, 14)", "[9, 14)", "[0, 15)"],
      answer: 0,
      explanation: "First visible row: floor(500 / 50) = 10, minus overscan 1 = 9. End boundary: ceil(700 / 50) = 14, plus overscan 1 = 15. So rows 9 to 14 inclusive are rendered.",
    },
  ],
  assignment: {
    title: "Profile and optimise a slow product catalogue",
    brief: "Build (or take an existing) product catalogue page with at least 5,000 products, a text filter, a category sidebar and a cart summary. Record a baseline profile, then optimise it step by step and document the measured effect of each change.",
    requirements: [
      "Record a baseline in a production build: keystroke commit duration in the React Profiler and INP from the web-vitals library",
      "Colocate state and use children-as-props so that typing re-renders only the filter and the list",
      "Virtualize the product list (TanStack Virtual or your own windowing) with rows keyed by product id",
      "Render the list from `useDeferredValue` (or a transition) and lazy-load at least one heavy, rarely used panel",
      "Either enable React Compiler (with the react-hooks lint preset clean) or memoize the list rows manually, and verify with the Profiler that unchanged rows are skipped",
    ],
    acceptanceCriteria: [
      "A short report lists before/after numbers for each optimisation step",
      "Typing in the filter commits in under 50 ms on a mid-range laptop in a production build",
      "No more than ~50 product rows are mounted in the DOM at any time",
      "The react-hooks ESLint rules report no violations",
      "The initial JavaScript bundle is smaller than the baseline, shown with a bundle analyzer",
    ],
    stretchGoals: [
      "Send sampled `<Profiler>` timings to a local endpoint and chart them",
      "Use the compiler's `gating` option to compare compiled and uncompiled builds behind a flag",
    ],
  },
  summary: [
    "Measure first: Profiler (actualDuration vs baseDuration), Performance panel and field Web Vitals tell you which problem you have.",
    "Structural fixes (colocation, children as props, virtualization, transitions, code splitting) usually beat memoization.",
    "`memo` uses shallow `Object.is` comparison; new objects, functions and JSX children defeat it.",
    "React Compiler memoizes automatically at build time using a per-instance cache, provided your code follows the Rules of React.",
  ],
};

export default performanceAndMemoization;
