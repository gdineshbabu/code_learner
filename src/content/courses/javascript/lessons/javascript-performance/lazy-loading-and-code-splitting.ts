import type { Lesson } from "@/types/content";

const lazyLoadingAndCodeSplitting: Lesson = {
  slug: "lazy-loading-and-code-splitting",
  title: "Lazy Loading and Code Splitting",
  level: "advanced",
  minutes: 45,
  summary: "Ship less JavaScript up front: split bundles by route and feature with dynamic import(), lazy-load images and below-the-fold content, prefetch what the user is likely to need next, and handle chunk-loading failures.",
  objectives: [
    "Explain how code splitting reduces download, parse and execution cost on startup",
    "Split code by route, by feature and on interaction with dynamic `import()`",
    "Lazy-load images, iframes and components without hurting Largest Contentful Paint",
    "Use preload, modulepreload and prefetch to remove the latency lazy loading adds",
    "Handle chunk load failures after deployments and keep bundles within a budget",
  ],
  keyConcepts: ["Code splitting", "Dynamic import()", "Chunk", "Route-based splitting", "Import on interaction", "loading=\"lazy\"", "Prefetch / preload / modulepreload", "Bundle budget", "LCP"],

  what: `**Lazy loading** means deferring the loading of a resource (a script, a component, an image, an iframe, data) until it is actually needed, instead of during the initial page load.

**Code splitting** is the bundler technique that makes lazy loading JavaScript possible: instead of one big \`bundle.js\`, the build produces several **chunks**. The entry chunk contains only what the first screen needs; every dynamic \`import("./module.js")\` becomes a split point whose code goes into a separate chunk that the browser downloads the first time that \`import()\` runs. Module 13 introduced \`import()\` and how bundlers build chunks; this lesson is about using them to make apps fast.`,

  why: `JavaScript is the most expensive resource byte for byte: unlike an image, every kilobyte must be downloaded, **parsed, compiled and executed on the main thread** before the page becomes interactive. On a mid-range phone, 1 MB of minified JavaScript can cost several seconds of CPU time. Yet a typical single-page app ships code for every route, every modal and every admin feature to every visitor, most of whom use a fraction of it.

Splitting and lazy loading cut startup cost so the first screen renders and responds sooner (better LCP and INP), reduce data usage, and improve caching: when you change the settings page, only the settings chunk's hash changes, so returning users re-download a few kilobytes instead of the whole app.`,

  how: `1. **At build time**, the bundler (Vite/Rollup, webpack, esbuild) treats each \`import()\` with a static string as a split point. The imported module and its dependencies that are not already in the parent chunk go into a new chunk with a content-hashed name (\`settings-3f9a1c.js\`). Modules shared by several chunks are extracted into shared chunks so they are downloaded once.
2. **At runtime**, calling \`import("./settings.js")\` returns a promise. The browser fetches the chunk (and its dependencies), evaluates it, and resolves the promise with the **module namespace object**. Later calls reuse the module map entry, so a module is fetched and evaluated at most once.
3. **For media**, the browser defers off-screen images and iframes marked \`loading="lazy"\` until they come close to the viewport, using an internal distance threshold; for custom cases, \`IntersectionObserver\` (Module 12) does the same for anything.
4. **To hide the latency** that lazy loading introduces, you hint the browser ahead of time: \`<link rel="modulepreload">\` for chunks needed soon, \`rel="prefetch"\` for likely next navigations, or start the \`import()\` on hover or when the browser is idle.`,

  subtopics: [
    {
      title: "Code splitting: route-based, component-based and vendor chunks",
      body: `- **Route-based** splitting is the highest-value default: each page is its own chunk, loaded when the user navigates to it. Frameworks do this automatically (Next.js per route segment, React Router's \`lazy\` routes, SvelteKit, Nuxt).
- **Component/feature-based** splitting targets heavy pieces inside a page that are not needed immediately: a chart library, a rich-text editor, a map, a PDF viewer, an emoji picker.
- **Vendor/shared chunks**: dependencies used by many routes (React, a UI kit) go into shared chunks that change rarely and stay cached across deployments. Bundlers do this automatically; Vite exposes \`build.rollupOptions.output.manualChunks\` for manual control.

Over-splitting has a cost too: dozens of tiny chunks mean more requests, less compression efficiency and request **waterfalls** (chunk A must load before the browser discovers it needs chunk B). Aim for meaningful boundaries, not maximum granularity.`,
      code: {
        language: "jsx",
        code: `// React: a route or heavy component as its own chunk
import { lazy, Suspense } from "react";
const ReportsPage = lazy(() => import("./pages/ReportsPage.jsx"));

function App() {
  return (
    <Suspense fallback={<Spinner />}>
      <ReportsPage />
    </Suspense>
  );
}`,
      },
    },
    {
      title: "Import on interaction and on visibility",
      body: `Many features are needed only after a user action: opening a dialog, focusing a search box, clicking "Export". Load their code **when the interaction starts** (or a moment before, on \`pointerenter\`/\`focus\`), and show immediate feedback while the chunk arrives. Content far down the page (comments, a map in the footer) can be imported when it scrolls near the viewport with an \`IntersectionObserver\`.

Third-party widgets (chat, video embeds, social buttons) are frequent offenders: render a lightweight **facade** (a static image of the video player) and load the real widget on click.`,
      code: {
        language: "javascript",
        code: `const exportButton = document.querySelector("#export");
let exporterPromise;
const loadExporter = () => (exporterPromise ??= import("./exporter.js"));

exportButton.addEventListener("pointerenter", loadExporter, { once: true }); // warm up on hover
exportButton.addEventListener("click", async () => {
  exportButton.disabled = true;
  const { exportToPdf } = await loadExporter();
  await exportToPdf(currentReport);
  exportButton.disabled = false;
});`,
      },
    },
    {
      title: "Lazy loading images and iframes",
      body: `Native lazy loading needs no JavaScript:

\`\`\`html
<img src="product.webp" alt="Blue running shoe" width="640" height="480" loading="lazy" decoding="async">
<iframe src="https://www.youtube-nocookie.com/embed/xyz" title="Demo video" loading="lazy"></iframe>
\`\`\`

Rules that matter:
- **Never lazy-load the LCP image** (the hero image above the fold). It delays your most important paint; give it \`fetchpriority="high"\` instead.
- Always set \`width\`/\`height\` (or CSS \`aspect-ratio\`) so lazy images do not cause layout shifts (CLS) when they arrive.
- Use responsive images (\`srcset\`, \`sizes\`) and modern formats (AVIF/WebP) so the image you do load is small.
- For backgrounds or custom loading logic, use \`IntersectionObserver\` with a \`rootMargin\` such as \`"200px"\` to start loading slightly before the element is visible.`,
    },
    {
      title: "Resource hints: preload, modulepreload and prefetch",
      body: `| Hint | Use for | Priority |
|---|---|---|
| \`<link rel="preload" as="…">\` | resources the **current** page needs but discovers late (fonts, LCP image in CSS) | high |
| \`<link rel="modulepreload" href="chunk.js">\` | ES module chunks the current page will import soon; also fetches and parses them | high |
| \`<link rel="prefetch" href="…">\` | resources for a **likely next** navigation | lowest, in idle time |
| Speculation Rules (\`<script type="speculationrules">\`) | prefetching or prerendering whole next pages (Chromium) | configurable |

Vite automatically injects \`modulepreload\` for a dynamic chunk's dependencies so they download in parallel instead of in a waterfall. Next.js prefetches routes for \`<Link>\` components in the viewport in production. Preloading everything defeats the purpose: hints compete for bandwidth with critical resources.`,
    },
    {
      title: "Failures, budgets and analysis",
      body: `**Chunk load failures.** After a deployment, users with an old tab open may request \`settings-3f9a1c.js\`, which no longer exists, and \`import()\` rejects ("Failed to fetch dynamically imported module" or webpack's \`ChunkLoadError\`). Handle it: retry transient network errors, keep old assets on the CDN for a while after deploying, and on a persistent failure reload the page once to get the new HTML. Vite emits a \`vite:preloadError\` event on \`window\` for exactly this case.

**Budgets.** Decide a limit (for example, 170 KB of compressed JavaScript for the initial route on mobile) and enforce it in CI with tools such as \`size-limit\` or bundler warnings (\`build.chunkSizeWarningLimit\` in Vite).

**Analysis.** Visualise what is inside each chunk with \`rollup-plugin-visualizer\`, \`vite-bundle-visualizer\`, \`webpack-bundle-analyzer\` or \`source-map-explorer\`, and use the DevTools **Coverage** panel to see how much of the downloaded JavaScript actually ran on a page. Unused code is a candidate for splitting or tree shaking (Module 13).`,
    },
  ],

  syntax: {
    body: "The building blocks of splitting and lazy loading:",
    code: {
      language: "javascript",
      code: `// Dynamic import: a split point; resolves to the module namespace
const { formatReport } = await import("./report-format.js");
const Chart = (await import("chart.js/auto")).default;      // default export

// Only static strings (or simple templates) can be analysed by bundlers
const locale = await import(\`./locales/\${lang}.js\`);      // one chunk per matching file

// Vite: control shared chunks (vite.config.js)
export default {
  build: {
    rollupOptions: {
      output: { manualChunks: { charts: ["chart.js"], editor: ["@tiptap/core"] } },
    },
  },
};`,
    },
  },

  examples: [
    {
      id: "ll-lazy-once",
      title: "A lazy loader that downloads a chunk once, on first use",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `let downloads = 0;
// Stands in for import("./chart.js"): the sandbox cannot load files.
function importChartModule() {
  downloads++;
  console.log("downloading chart chunk");
  return new Promise((resolve) =>
    setTimeout(() => resolve({ renderChart: (data) => "chart(" + data.join(",") + ")" }), 10),
  );
}

function lazy(loader) {
  let promise;
  return () => (promise ??= loader());   // share one in-flight/finished load
}

const getChart = lazy(importChartModule);
console.log("app started, chart not loaded yet");

const [m1, m2] = await Promise.all([getChart(), getChart()]);
console.log(m1.renderChart([1, 2]), "same module:", m1 === m2);

const m3 = await getChart();
console.log(m3.renderChart([3]), "downloads:", downloads);`,
      expectedOutput: `app started, chart not loaded yet
downloading chart chunk
chart(1,2) same module: true
chart(3) downloads: 1`,
      explanation: "Nothing is downloaded at startup. The first use starts the load, concurrent callers share the same promise, and later calls get the cached module. Real `import()` already behaves like this (the module map caches by URL); wrapping it is still useful so that a hover handler and a click handler can share one load and so you can add retries.",
    },
    {
      id: "ll-routes",
      title: "Route-based splitting with prefetch on hover",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const downloaded = [];
const chunkCache = new Map();
function fakeImport(chunk) {                  // stands in for import("./pages/" + chunk + ".js")
  if (!chunkCache.has(chunk)) {
    downloaded.push(chunk);
    chunkCache.set(chunk, Promise.resolve({ render: () => "<" + chunk + " page>" }));
  }
  return chunkCache.get(chunk);
}

const routes = {
  "/": () => fakeImport("home"),
  "/settings": () => fakeImport("settings"),
  "/reports": () => fakeImport("reports"),
};

async function navigate(path) {
  const page = await routes[path]();
  console.log(path, "→", page.render());
}
const prefetch = (path) => { routes[path](); };   // fire and forget

await navigate("/");
prefetch("/reports");                             // the user hovers the "Reports" link
console.log("downloaded so far:", downloaded);
await navigate("/reports");                       // instant: already in the cache
console.log("downloaded:", downloaded, "- settings never loaded");`,
      expectedOutput: `/ → <home page>
downloaded so far: [ 'home', 'reports' ]
/reports → <reports page>
downloaded: [ 'home', 'reports' ] - settings never loaded`,
      explanation: "Each route maps to a loader function rather than an imported component, which is exactly how bundlers see `() => import(\"./pages/reports.js\")`. Users who never open Settings never pay for it, and hovering a link gives a few hundred milliseconds of head start so the navigation feels instant.",
    },
    {
      id: "ll-retry",
      title: "Retrying a failed chunk load",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `let attempts = 0;
function flakyImport() {                          // fails twice, like a dropped connection
  attempts++;
  return attempts < 3
    ? Promise.reject(new Error("Failed to fetch dynamically imported module"))
    : Promise.resolve({ default: "Editor" });
}

async function importWithRetry(loader, retries = 2, delayMs = 0) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await loader();
    } catch (err) {
      if (attempt >= retries) throw err;
      console.log("attempt", attempt + 1, "failed, retrying");
      await new Promise((r) => setTimeout(r, delayMs * 2 ** attempt)); // exponential backoff
    }
  }
}

const mod = await importWithRetry(flakyImport, 2);
console.log("loaded:", mod.default, "after", attempts, "attempts");

attempts = 0;
try {
  await importWithRetry(flakyImport, 1);
} catch (err) {
  console.log("gave up:", err.message);
}`,
      expectedOutput: `attempt 1 failed, retrying
attempt 2 failed, retrying
loaded: Editor after 3 attempts
attempt 1 failed, retrying
gave up: Failed to fetch dynamically imported module`,
      explanation: "Transient failures (flaky mobile networks) are fixed by a retry with backoff (the example uses a 0 ms base delay to stay fast). Note that browsers cache a *failed* module import for the same URL, so in production a retry often appends a cache-busting query (`?retry=1`) or, after a deployment removed the old chunk, reloads the page once instead.",
    },
    {
      id: "ll-real-world",
      title: "Real-world: a lazy-loaded editor with feedback, hints and a reload fallback",
      level: "real-world",
      language: "javascript",
      code: `// main.js (entry chunk): stays small
const editButton = document.querySelector("#edit");
let editorModule;
const loadEditor = () => (editorModule ??= import("./editor/index.js"));

// 1. Warm up when intent is likely
editButton.addEventListener("pointerenter", loadEditor, { once: true });
editButton.addEventListener("focus", loadEditor, { once: true });
requestIdleCallback?.(() => loadEditor());       // or when the browser is idle

// 2. Load on interaction with immediate feedback
editButton.addEventListener("click", async () => {
  editButton.setAttribute("aria-busy", "true");
  try {
    const { mountEditor } = await loadEditor();
    mountEditor(document.querySelector("#doc"));
  } catch (err) {
    editorModule = undefined;                      // allow a later retry
    showToast("Could not load the editor. Check your connection and try again.");
  } finally {
    editButton.removeAttribute("aria-busy");
  }
});

// 3. A deployment replaced the chunks: reload once to get the new HTML (Vite)
window.addEventListener("vite:preloadError", (event) => {
  if (!sessionStorage.getItem("reloaded-after-deploy")) {
    sessionStorage.setItem("reloaded-after-deploy", "1");
    event.preventDefault();
    location.reload();
  }
});`,
      explanation: "The editor (often hundreds of kilobytes) is excluded from the entry chunk. Prefetching on hover, focus or idle hides most of the latency, `aria-busy` communicates loading to assistive technology, a failed load resets the cached promise so the next click retries, and the `vite:preloadError` handler recovers users stuck on an old deployment without a reload loop.",
    },
  ],

  internals: `### What import() does in the browser
\`import(specifier)\` resolves the specifier against the current module's URL, looks it up in the **module map**, and if absent fetches the file, parses it, recursively fetches its static imports (each a separate request unless bundled or preloaded), links the bindings and evaluates the graph. The returned promise resolves with the namespace object once evaluation finishes. Because the module map is keyed by URL, a second \`import()\` of the same URL returns the same instance without refetching. A failed fetch is also recorded, which is why simple retries of the same URL may fail immediately.

### What bundlers emit
For \`import("./settings.js")\`, Vite/Rollup emits a separate chunk file and rewrites the call to something like \`__vitePreload(() => import("./assets/settings-3f9a1c.js"), ["assets/forms-8b2d.js", "assets/settings-3f9a1c.css"])\`. The helper injects \`modulepreload\` links for the chunk's dependencies and CSS **in parallel** before importing, avoiding a request waterfall. Webpack generates a JSONP-style runtime (\`__webpack_require__.e\`) that loads chunks via \`<script>\` tags and tracks them in a registry.

### Why parse and compile cost matters
V8 parses lazily: functions are pre-parsed (syntax-checked only) and fully compiled to bytecode when first called. That reduces but does not remove the cost: every byte still needs to be downloaded, decompressed and at least pre-parsed on the main thread or a streaming-compile thread. Code caching helps on repeat visits; content-hashed chunks keep that cache valid for unchanged code.

### Native lazy images
For \`loading="lazy"\`, Chromium starts the fetch when the image is within a distance threshold of the viewport that depends on connection type (roughly 1,250 px on fast connections, 2,500 px on slow ones), so images are usually ready by the time they are scrolled into view.`,

  mistakes: [
    {
      title: "Lazy-loading the hero (LCP) image",
      explanation: "The browser waits until layout to discover the image is in the viewport, so the most important paint is delayed. Load above-the-fold images eagerly with high priority.",
      wrong: { language: "html", code: `<img src="hero.avif" alt="Spring collection" loading="lazy">` },
      right: { language: "html", code: `<img src="hero.avif" alt="Spring collection" width="1200" height="600" fetchpriority="high">` },
    },
    {
      title: "A static import that defeats the split",
      explanation: "If any module in the entry chunk statically imports the same module, the bundler must include it in the entry chunk and the dynamic `import()` no longer saves anything. Vite even warns about this.",
      wrong: { language: "javascript", code: `import { renderChart } from "./charts.js"; // static, somewhere in the app shell\n// elsewhere\nconst charts = await import("./charts.js");  // no separate chunk any more` },
      right: { language: "javascript", code: `// Only reference charts.js through import() (or only from already-lazy modules)\nconst { renderChart } = await import("./charts.js");` },
    },
    {
      title: "Fully dynamic import paths",
      explanation: "`import(userInput)` cannot be analysed at build time, so the bundler cannot create the chunk and the import fails in production (and is a security risk). Use static strings, a map of loader functions, or a template with a fixed directory and extension.",
      wrong: { language: "javascript", code: `const page = await import(pathFromUrl);` },
      right: { language: "javascript", code: `const pages = {\n  settings: () => import("./pages/settings.js"),\n  reports: () => import("./pages/reports.js"),\n};\nconst page = await (pages[name] ?? pages.reports)();` },
    },
    {
      title: "Splitting so finely that requests form a waterfall",
      explanation: "If a page needs chunk A, which imports B, which imports C, each discovered only after the previous one executes, three round trips are serialized. Keep related code together, rely on the bundler's preload helpers, and measure the waterfall in the Network panel.",
    },
  ],

  bestPractices: [
    "Start with route-based splitting; then split heavy, rarely used features (editors, charts, maps, admin tools).",
    "Load on interaction or visibility, and prefetch on hover, focus or idle to hide the latency.",
    "Lazy-load below-the-fold images and iframes with `loading=\"lazy\"` and explicit dimensions; never the LCP image.",
    "Show immediate feedback while a chunk loads, and handle load failures with retry and a one-time reload after deployments.",
    "Set a JavaScript budget for the initial route, enforce it in CI and inspect chunks with a bundle visualiser and the Coverage panel.",
    "Use content-hashed chunk names and long-lived caching so unchanged chunks stay cached across deployments.",
  ],

  interview: [
    {
      question: "What is code splitting and how does dynamic import() enable it?",
      answer: "Code splitting divides an application into multiple bundles (chunks) so the browser downloads only what the current view needs. A dynamic `import()` with a statically analysable path tells the bundler to put that module and its unique dependencies into a separate chunk; at runtime the call fetches and evaluates the chunk on demand and resolves to the module namespace.",
      level: "intermediate",
    },
    {
      question: "Lazy loading makes features slower to open. How do you avoid that?",
      answer: "Start the load before the user needs it: prefetch likely next routes (`rel=prefetch`, framework link prefetching, speculation rules), start the import on hover/focus/pointerdown, during idle time or when the element approaches the viewport, and use modulepreload for a chunk's dependencies to avoid waterfalls. Also show instant feedback (skeletons, pressed states) while loading.",
      level: "intermediate",
    },
    {
      question: "Users report 'Failed to fetch dynamically imported module' right after deployments. Why, and what do you do?",
      answer: "Their tab is running the old HTML/entry chunk, which references hashed chunks that the new deployment removed. Keep previous assets available for some time after deploying, catch the error (Vite's `vite:preloadError`, webpack's `ChunkLoadError`) and reload the page once to pick up the new version, and retry transient network failures.",
      level: "advanced",
    },
    {
      question: "Why shouldn't you add loading=\"lazy\" to every image?",
      answer: "Images in the initial viewport, especially the LCP image, would be deferred until layout determines they are visible, delaying the most important paint. Lazy loading is for off-screen content; above-the-fold images should load eagerly, often with `fetchpriority=\"high\"`.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "ll-ex-visible-images",
      title: "Which images should start loading?",
      difficulty: "easy",
      language: "javascript",
      prompt: "Model what a lazy-image loader with a `rootMargin` does. Write `imagesToLoad(images, scrollTop, viewportHeight, margin)`. Each image is `{ id, top, height, loaded }` (positions in px from the top of the page). Return the ids of images that are **not yet loaded** and whose vertical range `[top, top + height]` overlaps the expanded viewport `[scrollTop - margin, scrollTop + viewportHeight + margin]`, in the original order. Touching edges count as overlapping.",
      requirements: ["Skip images with `loaded: true`", "Expand the viewport by `margin` on both sides", "Edges that touch count as overlap", "Keep the input order"],
      input: `imagesToLoad([{ id: "a", top: 0, height: 300, loaded: true }, { id: "b", top: 900, height: 300, loaded: false }, { id: "c", top: 3000, height: 300, loaded: false }], 0, 800, 200)`,
      expectedOutput: `[ 'b' ]`,
      starter: `function imagesToLoad(images, scrollTop, viewportHeight, margin) {
  // Ignores the margin and the loaded flag, and only checks the image's top edge.
  return images
    .filter((img) => img.top >= scrollTop && img.top < scrollTop + viewportHeight)
    .map((img) => img.id);
}
`,
      hints: ["Compute `start = scrollTop - margin` and `end = scrollTop + viewportHeight + margin` once.", "Two ranges overlap when `imgTop <= end && imgBottom >= start`.", "Filter on `!img.loaded` as well, then map to `id`."],
      tests: [
        { description: "margin brings b into range", call: `imagesToLoad([{ id: "a", top: 0, height: 300, loaded: true }, { id: "b", top: 900, height: 300, loaded: false }, { id: "c", top: 3000, height: 300, loaded: false }], 0, 800, 200)`, expected: ["b"] },
        { description: "image above the viewport but within margin", call: `imagesToLoad([{ id: "x", top: 1500, height: 200, loaded: false }, { id: "y", top: 2100, height: 100, loaded: false }], 2000, 600, 300)`, expected: ["x", "y"] },
        { description: "nothing in range", call: `imagesToLoad([{ id: "far", top: 5000, height: 100, loaded: false }], 0, 800, 0)`, expected: [] },
        { description: "tall image spanning the viewport (hidden)", call: `imagesToLoad([{ id: "tall", top: 0, height: 5000, loaded: false }], 2000, 800, 0)`, expected: ["tall"], hidden: true },
        { description: "touching edge counts (hidden)", call: `imagesToLoad([{ id: "edge", top: 1000, height: 50, loaded: false }], 0, 800, 200)`, expected: ["edge"], hidden: true },
      ],
      solution: `function imagesToLoad(images, scrollTop, viewportHeight, margin) {
  const start = scrollTop - margin;
  const end = scrollTop + viewportHeight + margin;
  return images
    .filter((img) => !img.loaded && img.top <= end && img.top + img.height >= start)
    .map((img) => img.id);
}`,
      explanation: "This is the geometry an `IntersectionObserver` with `rootMargin: \"200px 0px\"` computes for you (without the main-thread cost of scroll handlers). The margin starts downloads before images become visible so they are ready in time, and the range-overlap test handles images above, below and larger than the viewport.",
    },
    {
      kind: "code",
      id: "ll-ex-shared-chunks",
      title: "Plan chunks: extract shared modules",
      difficulty: "medium",
      language: "javascript",
      prompt: `Bundlers extract modules used by several routes into a shared chunk so they are downloaded once. Write \`planChunks(routes)\` where \`routes\` maps a route path to the array of module names it needs. Return \`{ shared, routes }\`:

- \`shared\`: the modules needed by **two or more** routes, sorted alphabetically.
- \`routes\`: an object with the same keys whose arrays contain only that route's **non-shared** modules, in their original order.`,
      requirements: ["A module listed twice by the same route still counts as one route", "`shared` is sorted", "Route arrays keep original order and exclude shared modules", "Do not mutate the input"],
      input: `planChunks({ "/": ["react", "home"], "/settings": ["react", "forms", "settings"], "/reports": ["react", "forms", "chart", "reports"] })`,
      expectedOutput: `{ shared: [ 'forms', 'react' ], routes: { '/': [ 'home' ], '/settings': [ 'settings' ], '/reports': [ 'chart', 'reports' ] } }`,
      starter: `function planChunks(routes) {
  return { shared: [], routes };
}
`,
      hints: ["Count, for each module, how many *routes* use it: iterate over `new Set(modules)` per route.", "`shared` = modules with a count of at least 2, then `.sort()`.", "Build the result with `Object.fromEntries(Object.entries(routes).map(([path, mods]) => [path, mods.filter(m => !sharedSet.has(m))]))`."],
      tests: [
        { description: "example app", call: `planChunks({ "/": ["react", "home"], "/settings": ["react", "forms", "settings"], "/reports": ["react", "forms", "chart", "reports"] })`, expected: { shared: ["forms", "react"], routes: { "/": ["home"], "/settings": ["settings"], "/reports": ["chart", "reports"] } } },
        { description: "nothing shared", call: `planChunks({ "/a": ["x"], "/b": ["y"] })`, expected: { shared: [], routes: { "/a": ["x"], "/b": ["y"] } } },
        { description: "duplicate within one route is not shared", call: `planChunks({ "/a": ["lodash", "lodash", "a"], "/b": ["b"] })`, expected: { shared: [], routes: { "/a": ["lodash", "lodash", "a"], "/b": ["b"] } } },
        { description: "input is not mutated (hidden)", call: `(() => { const input = { "/a": ["ui", "a"], "/b": ["ui", "b"] }; planChunks(input); return input; })()`, expected: { "/a": ["ui", "a"], "/b": ["ui", "b"] }, hidden: true },
      ],
      solution: `function planChunks(routes) {
  const usage = new Map();
  for (const modules of Object.values(routes)) {
    for (const mod of new Set(modules)) usage.set(mod, (usage.get(mod) ?? 0) + 1);
  }
  const shared = [...usage].filter(([, count]) => count >= 2).map(([mod]) => mod).sort();
  const sharedSet = new Set(shared);
  return {
    shared,
    routes: Object.fromEntries(
      Object.entries(routes).map(([path, modules]) => [path, modules.filter((m) => !sharedSet.has(m))]),
    ),
  };
}`,
      explanation: "This is a simplified version of the chunk-splitting heuristics in Rollup and webpack's `SplitChunksPlugin`: count how many entry points depend on each module and hoist the common ones into a shared chunk, so navigating between routes never re-downloads them. Real bundlers also weigh chunk size and request count, which is why they avoid creating very small shared chunks.",
    },
  ],

  quiz: [
    {
      id: "ll-q-why",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Why is 300 KB of JavaScript usually more expensive for page load than a 300 KB image?",
      options: ["JavaScript compresses worse", "JavaScript must also be parsed, compiled and executed on the main thread", "Images are always cached", "Browsers download JavaScript sequentially"],
      answer: 1,
      explanation: "Images are decoded off the main thread; scripts cost CPU on the main thread before the page becomes interactive.",
    },
    {
      id: "ll-q-split-point",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which code creates a separate chunk in a Vite or webpack build?",
      options: ["`import { Chart } from \"./chart.js\"`", "`const Chart = require(\"./chart.js\")` at the top of the file", "`const { Chart } = await import(\"./chart.js\")`", "`<script src=\"./chart.js\" defer>`"],
      answer: 2,
      explanation: "Dynamic `import()` with an analysable path is the split point. Static imports are bundled into the importing chunk.",
    },
    {
      id: "ll-q-lcp",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After adding `loading=\"lazy\"` to every `<img>`, Largest Contentful Paint got worse. Why?",
      options: ["Lazy images are lower quality", "The hero image above the fold is now deferred until layout confirms it is visible", "loading=\"lazy\" disables caching", "Lazy images block the main thread"],
      answer: 1,
      explanation: "Lazy-loading the LCP image delays its request. Load above-the-fold images eagerly, ideally with `fetchpriority=\"high\"`.",
    },
    {
      id: "ll-q-hints",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Most users go from the product list to a product page. Which hint helps the product-page chunk load in advance without competing with the current page?",
      options: ["`<link rel=\"preload\">`", "`<link rel=\"prefetch\">`", "`<script async>`", "`loading=\"eager\"`"],
      answer: 1,
      explanation: "`prefetch` fetches resources for a likely future navigation at the lowest priority. `preload` is for the current page and competes for bandwidth.",
    },
    {
      id: "ll-q-dynamic-path",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`import(userSuppliedPath)` is a safe and bundler-friendly way to load any page module on demand.",
      answer: false,
      explanation: "Bundlers cannot know which files to emit for a fully dynamic specifier, and loading arbitrary user-controlled paths is a security risk. Map known names to `() => import(\"./literal-path.js\")` functions.",
    },
  ],

  recap: [
    "Lazy loading defers resources until needed; code splitting produces the separate chunks that make lazy JavaScript possible.",
    "Dynamic `import()` with an analysable path is the split point; start with routes, then heavy features loaded on interaction or visibility.",
    "Use `loading=\"lazy\"` with dimensions for off-screen images and iframes, never for the LCP image.",
    "Hide latency with prefetch on hover/idle, `modulepreload` and framework link prefetching, without preloading everything.",
    "Handle chunk load errors (retry, reload after deploy), set a JavaScript budget and inspect bundles with visualisers and the Coverage panel.",
  ],

  flashcards: [
    { id: "ll-fc-split", kind: "definition", front: "Code splitting", back: "Dividing an app's JavaScript into chunks loaded on demand instead of one big bundle." },
    { id: "ll-fc-import", kind: "syntax", front: "Load a module on demand", back: "`const mod = await import(\"./feature.js\")`: returns a promise for the module namespace; bundlers emit it as a chunk." },
    { id: "ll-fc-lcp", kind: "mistake", front: "`loading=\"lazy\"` on the hero image", back: "Delays LCP. Load it eagerly with `fetchpriority=\"high\"`." },
    { id: "ll-fc-prefetch", kind: "concept", front: "preload vs prefetch", back: "preload: needed by the current page, high priority. prefetch: likely needed by the next navigation, idle priority." },
    { id: "ll-fc-chunkerror", kind: "interview", front: "Why do chunk loads fail right after a deploy?", back: "Old tabs request hashed chunks the deploy removed. Keep old assets for a while and reload once on the error." },
  ],

  references: [
    { label: "MDN: import() (dynamic import)", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/import" },
    { label: "MDN: Lazy loading", url: "https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/Lazy_loading" },
    { label: "MDN: rel=modulepreload", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel/modulepreload" },
    { label: "Vite: Building for production (chunking, preload errors)", url: "https://vite.dev/guide/build" },
    { label: "react.dev: lazy", url: "https://react.dev/reference/react/lazy" },
    { label: "web.dev: Browser-level image lazy loading", url: "https://web.dev/articles/browser-level-image-lazy-loading" },
  ],
};

export default lazyLoadingAndCodeSplitting;
