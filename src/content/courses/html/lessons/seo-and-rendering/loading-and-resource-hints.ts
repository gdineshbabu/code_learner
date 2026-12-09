import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "loading-and-resource-hints",
  title: "Script Loading, Resource Hints and Core Web Vitals",
  level: "advanced",
  minutes: 40,
  summary: "Control when scripts download and execute, tell the browser what to fetch early with resource hints, and connect these HTML decisions to LCP, INP and CLS.",
  objectives: [
    "Predict execution order for classic, async, defer and module scripts",
    "Distinguish DOMContentLoaded from load",
    "Choose between preload, preconnect, dns-prefetch, prefetch and modulepreload",
    "Explain how HTML choices affect LCP, INP and CLS",
  ],
  keyConcepts: ["async vs defer", "type=\"module\"", "DOMContentLoaded / load", "preload", "preconnect", "prefetch", "fetchpriority", "LCP / INP / CLS"],

  what: `HTML gives you direct control over **when resources are fetched** and **when scripts run**:

- \`<script>\` attributes (\`async\`, \`defer\`, \`type="module"\`) decide whether a script blocks the parser and when it executes.
- **Resource hints** in \`<link rel>\` (\`preload\`, \`preconnect\`, \`dns-prefetch\`, \`prefetch\`, \`modulepreload\`) tell the browser about resources and origins before it would discover them.
- **Priority hints** (\`fetchpriority="high" | "low"\`) and **lazy loading** (\`loading="lazy"\`) adjust what is fetched first.

**Core Web Vitals** are Google's user-centric metrics for loading (LCP), responsiveness (INP) and visual stability (CLS). Many of the biggest wins for them come from these HTML attributes.`,

  why: `The previous lesson showed that a classic script in the head stops parsing. On a real page, a few such scripts, a late-discovered hero image and a web font from a third-party origin can easily add seconds before content appears.

These attributes are also where well-intentioned optimisations backfire: preloading too much competes with critical resources, \`async\` breaks scripts that depend on each other, lazy-loading the hero delays LCP, and a heavy third-party script on the main thread ruins INP. Knowing the exact semantics lets you make each choice deliberately and measure it.`,

  how: `**Scripts.** Every script must be downloaded and executed; the attributes only change *when*:

| Script | Blocks parser? | Executes | Order guaranteed? |
|---|---|---|---|
| classic \`<script src>\` | yes | immediately after download (and pending CSS) | document order |
| \`async\` | no | as soon as downloaded, interrupting parsing briefly | no |
| \`defer\` | no | after parsing finishes, before \`DOMContentLoaded\` | document order |
| \`type="module"\` | no | like \`defer\` (unless \`async\` is added) | document order |
| inline classic \`<script>\` | yes | immediately | document order |

\`defer\` has no effect on inline scripts; \`async\` does work on inline **module** scripts.

**Events.** \`DOMContentLoaded\` fires when the HTML is fully parsed and all deferred and module scripts have run; stylesheets and images may still be loading. \`load\` fires when everything, including images, iframes and stylesheets, has loaded.

**Hints.** \`preconnect\` does DNS + TCP + TLS for an origin early; \`preload\` fetches a specific resource needed by the *current* page with the given \`as\` type; \`prefetch\` fetches a resource for a *likely next* navigation at idle priority; \`modulepreload\` fetches and parses a module (and can be used for its dependencies).`,

  subtopics: [
    {
      title: "async vs defer: choosing correctly",
      body: `Use **\`defer\`** (or modules) for your application code: it does not block parsing, runs in order, and runs after the DOM is complete, so \`document.querySelector\` always finds elements.

Use **\`async\`** for independent scripts that do not touch other scripts or depend on DOM readiness, such as analytics or ads. Because async scripts run whenever they arrive, two async scripts may run in either order, and an async script may run before or after \`DOMContentLoaded\`.

Placing classic scripts at the end of \`<body>\` was the pre-\`defer\` workaround. It still works, but the download starts late because the preload scanner may reach it later; \`defer\` in the head starts the download immediately.`,
    },
    {
      title: "preload, preconnect and fetchpriority",
      body: `\`<link rel="preload" href="/fonts/inter.woff2" as="font" type="font/woff2" crossorigin>\` makes a late-discovered resource (fonts referenced in CSS, a hero background image, a critical script loaded by another script) start downloading immediately. The \`as\` attribute is required for correct priority and caching; fonts always need \`crossorigin\`, even same-origin. Preloaded resources not used within a few seconds trigger a console warning.

\`<link rel="preconnect" href="https://cdn.example.com">\` saves one or more round trips for an origin you will definitely use soon. Limit it to a few critical origins; each open connection costs resources. \`dns-prefetch\` is a cheaper fallback that only resolves DNS.

\`fetchpriority="high"\` on an \`<img>\`, \`<link rel="preload">\` or \`<script>\` raises its priority relative to others of the same type; \`"low"\` lowers it (useful for carousel images that are not initially visible).`,
    },
    {
      title: "Core Web Vitals: LCP, INP, CLS",
      body: `| Metric | Measures | Good (75th percentile) |
|---|---|---|
| **LCP** Largest Contentful Paint | when the largest image/text block in the viewport renders | ≤ 2.5 s |
| **INP** Interaction to Next Paint | latency from user input to the next frame, across the visit | ≤ 200 ms |
| **CLS** Cumulative Layout Shift | unexpected movement of visible content | ≤ 0.1 |

INP replaced First Input Delay (FID) as a Core Web Vital in **March 2024**; FID only measured the delay of the first interaction, INP covers all interactions and the full processing and rendering time.

HTML levers: **LCP**: discoverable, prioritised, not-lazy hero image; fewer render-blocking resources. **INP**: less JavaScript on the main thread (defer/split code, avoid heavy third-party scripts), native elements instead of JS-driven widgets. **CLS**: width/height on images and iframes, reserved space for ads/embeds, \`font-display\` and font metric overrides, no content injected above existing content.`,
    },
    {
      title: "Speculative loading: prefetch and prerender",
      body: `\`<link rel="prefetch" href="/checkout.js">\` downloads a resource at the lowest priority for a likely future navigation, storing it in the HTTP cache. Chromium browsers also support the **Speculation Rules API** (\`<script type="speculationrules">\`) to prefetch or even fully prerender likely next pages, making navigations feel instant (check support; other browsers ignore it safely). Speculation costs bandwidth and server load, so target high-probability links (e.g. on hover, or the next step of a flow).`,
    },
  ],

  syntax: {
    body: "A well-ordered head for a typical application:",
    code: {
      language: "html",
      code: `<head>
  <meta charset="utf-8">
  <title>Dashboard | Acme</title>

  <link rel="preconnect" href="https://cdn.acme.dev" crossorigin>
  <link rel="preload" href="https://cdn.acme.dev/fonts/inter-var.woff2"
        as="font" type="font/woff2" crossorigin>

  <link rel="stylesheet" href="/css/app.css">

  <script src="/js/app.js" type="module"></script>          <!-- deferred by default -->
  <script src="https://analytics.example/a.js" async></script> <!-- independent -->

  <link rel="prefetch" href="/js/reports-page.js">            <!-- likely next page -->
</head>`,
    },
  },

  examples: [
    {
      id: "order-basic",
      title: "async and defer in one page",
      level: "basic",
      language: "html",
      code: `<script src="a.js" defer></script>   <!-- logs "a" -->
<script src="b.js" async></script>   <!-- logs "b" -->
<script src="c.js" defer></script>   <!-- logs "c" -->
<script>
  document.addEventListener("DOMContentLoaded", () => console.log("DCL"));
</script>`,
      explanation: "`a` always runs before `c` (deferred scripts keep document order) and both run before \"DCL\". `b` runs whenever it finishes downloading: it may log first, between a and c, or even after DCL. Never let code in `b` depend on `a` or `c`.",
    },
    {
      id: "simulate-order",
      title: "Simulating script execution order",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// All downloads start at t=0 (preload scanner). ms = download time.
const scripts = [
  { id: "a", mode: "classic", ms: 50 },
  { id: "b", mode: "async", ms: 10 },
  { id: "c", mode: "defer", ms: 30 },
  { id: "d", mode: "async", ms: 200 },
  { id: "e", mode: "module", ms: 20 },
];

let parser = 0;
const events = [];
scripts.forEach((s, i) => {
  if (s.mode === "classic") {
    parser = Math.max(parser, s.ms); // parser waits here
    events.push({ id: s.id, t: parser, i });
  } else if (s.mode === "async") {
    events.push({ id: s.id, t: s.ms, i });
  }
});
let t = parser; // parsing done
scripts.forEach((s, i) => {
  if (s.mode === "defer" || s.mode === "module") {
    t = Math.max(t, s.ms);
    events.push({ id: s.id, t, i });
  }
});
events.push({ id: "DOMContentLoaded", t, i: Infinity });
events.sort((x, y) => x.t - y.t || x.i - y.i);
console.log(events.map((e) => e.id + "@" + e.t).join(" "));`,
      expectedOutput: `b@10 a@50 c@50 e@50 DOMContentLoaded@50 d@200`,
      explanation: "The async script `b` runs first because it arrived first. The classic `a` blocks parsing until 50ms. Deferred `c` and module `e` were already downloaded but wait for parsing to finish, then run in document order, followed by DOMContentLoaded. The slow async `d` runs after DCL. (Model assumes instant parsing and execution.)",
    },
    {
      id: "font-preload",
      title: "Preloading a font discovered late",
      level: "advanced",
      language: "html",
      code: `<!-- Without preload: HTML → CSS downloads → CSS parsed → font discovered → font downloads -->
<link rel="preload" href="/fonts/inter-var.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/app.css">

<style>
  @font-face {
    font-family: "Inter";
    src: url("/fonts/inter-var.woff2") format("woff2");
    font-display: swap;
  }
</style>`,
      explanation: "Fonts are only requested when the browser finds text that uses them after CSS is parsed, so the download starts late and text may be invisible or swap late. Preloading starts the download in parallel with the CSS. `crossorigin` is required because fonts are fetched in CORS mode; without it the preload is not reused and the font downloads twice.",
    },
    {
      id: "lcp-hero",
      title: "Real-world: fixing a slow LCP on a marketing page",
      level: "real-world",
      language: "html",
      code: `<!-- Before: hero is a CSS background, scripts block, big third-party tag -->
<!-- <div class="hero" style="background-image:url(/img/hero.jpg)"></div> -->
<!-- <script src="/js/vendor.js"></script><script src="/js/main.js"></script> -->

<!-- After -->
<head>
  <link rel="preconnect" href="https://img.cdn.example">
  <link rel="stylesheet" href="/css/main.css">
  <script src="/js/vendor.js" defer></script>
  <script src="/js/main.js" defer></script>
  <script src="https://tags.example/tag.js" async></script>
</head>
<body>
  <img class="hero" src="https://img.cdn.example/hero-1200.avif"
       srcset="https://img.cdn.example/hero-800.avif 800w, https://img.cdn.example/hero-1600.avif 1600w"
       sizes="100vw" width="1600" height="900" fetchpriority="high" alt="…">
</body>`,
      explanation: "Moving the hero from a CSS background into an `<img>` lets the preload scanner find it immediately; `fetchpriority=\"high\"` puts it ahead of other images; preconnect removes connection setup to the image CDN; deferred scripts stop blocking the parser. Typical results are LCP improvements of hundreds of milliseconds to seconds. Verify with field data (CrUX, RUM) rather than a single lab run.",
    },
  ],

  internals: `### Script scheduling in the HTML spec

The parser keeps lists: *scripts that will execute in order as soon as possible*, *the set of scripts that will execute as soon as possible* (async), and *the list of scripts that will execute when the document has finished parsing* (defer/module). When parsing ends, the browser waits for each deferred script in order, runs it, then fires \`DOMContentLoaded\`. Async scripts run in whatever task their download completes, which can be before or after that point.

Module scripts additionally fetch their whole static import graph before executing. Deep import chains create a waterfall of sequential requests, which bundlers flatten and \`modulepreload\` can parallelise.

### Resource priorities

Browsers assign priorities by type and context: render-blocking CSS and fonts high; scripts in the head high; images low (boosted when in the viewport after layout); async/deferred scripts low; prefetch lowest. \`preload\` uses the priority of its \`as\` type. \`fetchpriority\` adjusts within these buckets. You can see the computed priority in the DevTools Network panel's Priority column.

### How the metrics are measured

LCP candidates are reported by the browser as larger elements render; the last candidate before user input is the LCP. CLS sums layout-shift scores (impact fraction × distance fraction) in session windows and reports the largest window; shifts within 500 ms of user input are excluded. INP observes all click, tap and key interactions and reports (approximately) the worst one, measured from input to the next presented frame, so long tasks on the main thread directly worsen it.

> [!NOTE]
> Field data (real users) is what Google uses for Core Web Vitals, at the 75th percentile, via the Chrome UX Report. Lab tools like Lighthouse cannot measure INP directly (it uses Total Blocking Time as a proxy).`,

  mistakes: [
    {
      title: "Using async for scripts that depend on each other",
      explanation: "Async scripts run in download-completion order, so a plugin can run before its library and throw.",
      wrong: { language: "html", code: `<script src="/js/jquery.js" async></script>\n<script src="/js/jquery-plugin.js" async></script>` },
      right: { language: "html", code: `<script src="/js/jquery.js" defer></script>\n<script src="/js/jquery-plugin.js" defer></script>` },
    },
    {
      title: "Preloading without `as` (or fonts without crossorigin)",
      explanation: "Without `as`, the resource is fetched at the wrong priority and may not match the later request, causing a double download. Fonts are CORS requests, so the preload needs `crossorigin`.",
      wrong: { language: "html", code: `<link rel="preload" href="/fonts/inter.woff2">` },
      right: { language: "html", code: `<link rel="preload" href="/fonts/inter.woff2" as="font" type="font/woff2" crossorigin>` },
    },
    {
      title: "Preloading everything",
      explanation: "Preloads compete for bandwidth with truly critical resources and can make LCP worse. Preload only late-discovered resources that are needed for the first render.",
      wrong: { language: "html", code: `<link rel="preload" href="/img/gallery-1.jpg" as="image">\n<link rel="preload" href="/img/gallery-2.jpg" as="image">\n<!-- …20 more -->` },
      right: { language: "html", code: `<link rel="preload" href="/img/hero.avif" as="image" fetchpriority="high">\n<!-- gallery images use loading="lazy" instead -->` },
    },
    {
      title: "Waiting for load to initialise the app",
      explanation: "`load` waits for every image and iframe, which can be seconds later than necessary. Deferred scripts already run after parsing, so most initialisation needs no event at all, or `DOMContentLoaded` at most.",
      wrong: { language: "javascript", code: `window.addEventListener("load", initApp);` },
      right: { language: "html", code: `<script src="/js/app.js" defer></script> <!-- initApp() at top level -->` },
    },
  ],

  bestPractices: [
    "Default to `defer` or `type=\"module\"` for first-party scripts; use `async` only for independent scripts.",
    "Preconnect to at most a few critical third-party origins.",
    "Preload only critical, late-discovered resources (fonts, LCP background images) and always set `as` (plus `crossorigin` for fonts).",
    "Mark the LCP image with `fetchpriority=\"high\"`; never lazy-load it.",
    "Reserve space for images, embeds and ads to keep CLS under 0.1.",
    "Audit third-party scripts regularly; they are a leading cause of poor INP.",
    "Measure with field data (CrUX, RUM via the `web-vitals` library) as well as Lighthouse.",
  ],

  interview: [
    {
      question: "What is the difference between async and defer?",
      answer: "Both download without blocking the parser. `async` executes as soon as the download finishes, in no guaranteed order, possibly before parsing completes. `defer` executes after the document is parsed, in document order, before DOMContentLoaded. Module scripts behave like `defer` by default.",
      level: "beginner",
    },
    {
      question: "When does DOMContentLoaded fire compared to load?",
      answer: "DOMContentLoaded fires after the HTML is completely parsed and all deferred/module scripts have executed; it does not wait for images, iframes or async scripts. `load` fires on window after all dependent resources (images, stylesheets, iframes) have finished loading.",
      level: "intermediate",
    },
    {
      question: "preload vs prefetch vs preconnect?",
      answer: "preload: fetch a specific resource the current page needs soon, at the priority of its type (`as`). prefetch: fetch a resource likely needed by a future navigation, at lowest priority, into the HTTP cache. preconnect: establish DNS, TCP and TLS to an origin early without fetching anything.",
      level: "intermediate",
    },
    {
      question: "Why did INP replace FID?",
      answer: "FID measured only the input delay of the first interaction, ignoring processing and rendering time and all later interactions, so most sites passed it easily. INP measures the full latency from input to next paint for all interactions during the visit, better reflecting real responsiveness. The switch happened in March 2024.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "execution-order",
      title: "Predict script execution order",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`executionOrder(scripts)\`. Each script is \`{ id, mode, ms }\` where \`mode\` is \`"classic" | "async" | "defer" | "module"\` and \`ms\` is its download time (all downloads start at 0). Model parsing and execution as instantaneous:
- A classic script executes at \`max(parserTime, ms)\` and advances \`parserTime\` to that value.
- An async script executes at \`ms\`.
- After the last script tag, parsing ends at \`parserTime\`. Then defer and module scripts execute in document order, each at \`max(previous deferred time, parse end, ms)\`.
- \`"DOMContentLoaded"\` happens right after the last deferred script (or at parse end if there are none).

Return the ids (plus \`"DOMContentLoaded"\`) sorted by time; break ties by document order, with DOMContentLoaded after every script with the same time.`,
      requirements: ["Handle all four modes", "Keep deferred scripts in document order", "Insert DOMContentLoaded correctly", "Deterministic tie-breaking"],
      input: `executionOrder([{ id: "x", mode: "async", ms: 5 }, { id: "y", mode: "defer", ms: 1 }])`,
      expectedOutput: `[ 'y', 'DOMContentLoaded', 'x' ]`,
      starter: `function executionOrder(scripts) {
  // Document order is not execution order!
  return [...scripts.map((s) => s.id), "DOMContentLoaded"];
}
`,
      hints: [
        "Collect events `{ id, t, i }` where `i` is the document index (use `Infinity` for DOMContentLoaded).",
        "First pass: classic and async scripts. Second pass (after parsing): defer and module scripts.",
        "Sort with `(a, b) => a.t - b.t || a.i - b.i`.",
      ],
      tests: [
        { description: "async after a fast defer", call: `executionOrder([{ id: "x", mode: "async", ms: 5 }, { id: "y", mode: "defer", ms: 1 }])`, expected: ["y", "DOMContentLoaded", "x"] },
        { description: "classic blocks, deferred wait for parsing", call: `executionOrder([{ id: "a", mode: "classic", ms: 50 }, { id: "b", mode: "async", ms: 10 }, { id: "c", mode: "defer", ms: 30 }, { id: "d", mode: "async", ms: 200 }, { id: "e", mode: "module", ms: 20 }])`, expected: ["b", "a", "c", "e", "DOMContentLoaded", "d"] },
        { description: "deferred scripts keep document order even if the second downloads first", call: `executionOrder([{ id: "lib", mode: "defer", ms: 100 }, { id: "plugin", mode: "defer", ms: 10 }])`, expected: ["lib", "plugin", "DOMContentLoaded"] },
        { description: "two classic scripts", call: `executionOrder([{ id: "s1", mode: "classic", ms: 30 }, { id: "s2", mode: "classic", ms: 10 }])`, expected: ["s1", "s2", "DOMContentLoaded"], hidden: true },
        { description: "no scripts", call: `executionOrder([])`, expected: ["DOMContentLoaded"], hidden: true },
      ],
      solution: `function executionOrder(scripts) {
  const events = [];
  let parser = 0;
  scripts.forEach((s, i) => {
    if (s.mode === "classic") {
      parser = Math.max(parser, s.ms);
      events.push({ id: s.id, t: parser, i });
    } else if (s.mode === "async") {
      events.push({ id: s.id, t: s.ms, i });
    }
  });
  let t = parser;
  scripts.forEach((s, i) => {
    if (s.mode === "defer" || s.mode === "module") {
      t = Math.max(t, s.ms);
      events.push({ id: s.id, t, i });
    }
  });
  events.push({ id: "DOMContentLoaded", t, i: Infinity });
  return events.sort((a, b) => a.t - b.t || a.i - b.i).map((e) => e.id);
}`,
      explanation: "Classic scripts serialise the parser; async scripts are independent of it; deferred and module scripts form an ordered queue that starts only after parsing and is followed by DOMContentLoaded. In the second test, `s2` downloaded at 10ms but still waits for `s1` (30ms) because classic scripts block the parser in order.",
    },
    {
      kind: "self-check",
      id: "cwv-plan",
      title: "Write a Core Web Vitals improvement plan",
      difficulty: "medium",
      language: "text",
      prompt: "A news article page has field data: LCP 4.1 s (the hero image), INP 380 ms, CLS 0.27. The HTML has three classic scripts in the head, the hero is a lazy-loaded `<img>` without dimensions, ads are injected above the article after load, and a web font is loaded via a third-party CSS file. Write a prioritised plan with specific markup changes.",
      requirements: ["Address each metric", "Name the concrete HTML change and why it helps", "Say how you will verify"],
      hints: ["Which change helps LCP and CLS at the same time?", "INP is about main-thread work during interactions: which scripts can be deferred, split or removed?"],
      checklist: [
        "Hero image: remove `loading=\"lazy\"`, add `fetchpriority=\"high\"`, width/height and responsive srcset (LCP and CLS)",
        "Head scripts changed to `defer`/module, independent third parties to `async` (LCP, INP)",
        "Ad slots get reserved space (min-height or aspect-ratio) instead of injecting content above existing content (CLS)",
        "Font: preconnect or self-host, preload the WOFF2, and use `font-display` with metric overrides to limit shifts (LCP, CLS)",
        "Verification with field data (CrUX/RUM, 75th percentile) after release, not only Lighthouse",
      ],
      solution: `1. LCP 4.1s → hero <img>: drop loading="lazy", add fetchpriority="high", width/height, srcset/sizes in AVIF.
2. Render path: the three head scripts → defer (keep order); analytics → async. Self-host the font CSS or preconnect to the font origin; preload the main WOFF2 with crossorigin.
3. CLS 0.27 → reserve ad slots: <div class="ad-slot" style="min-height:250px">; never insert above content already on screen. Hero width/height also removes its shift. Use font-display: swap with size-adjust/ascent-override on a fallback @font-face to reduce font-swap shifts.
4. INP 380ms → profile interactions in the DevTools Performance panel; remove or delay non-essential third-party scripts; break long tasks (scheduler.yield or setTimeout chunks); keep event handlers small.
5. Verify: RUM with the web-vitals library, CrUX after 28 days, plus Lighthouse/WebPageTest lab runs for each change.`,
      explanation: "Each metric has distinct causes: LCP is about discovery and priority of the hero and blocking resources; CLS about reserved space and font swaps; INP about main-thread work. Field data at the 75th percentile is the source of truth.",
    },
  ],

  quiz: [
    {
      id: "q-defer-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`lib.js` (defer, downloads in 300ms) is before `app.js` (defer, downloads in 50ms). Which runs first?",
      options: ["app.js, because it downloaded first", "lib.js, because deferred scripts keep document order", "Unpredictable", "Neither runs until load"],
      answer: 1,
      explanation: "Deferred scripts always execute in document order after parsing, regardless of download completion.",
    },
    {
      id: "q-module",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`<script type=\"module\" src=\"app.js\">` blocks the HTML parser like a classic script.",
      answer: false,
      explanation: "Module scripts are deferred by default. Adding `async` makes them run as soon as they and their dependencies are ready.",
    },
    {
      id: "q-hint-choice",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your checkout page will need `checkout.js` after the user clicks \"Buy\" on the product page. Which hint fits on the product page?",
      options: ["preload", "prefetch", "preconnect", "dns-prefetch"],
      answer: 1,
      optionNotes: ["preload is for resources the current page needs now; it would compete with critical resources.", null, "preconnect only opens a connection; the script would still need downloading.", "Only resolves DNS."],
      explanation: "prefetch downloads resources for a likely future navigation at lowest priority.",
    },
    {
      id: "q-cwv",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are current Core Web Vitals? (Select all that apply)",
      options: ["LCP", "FID", "INP", "CLS"],
      answers: [0, 2, 3],
      optionNotes: [null, "FID was replaced by INP in March 2024.", null, null],
      explanation: "LCP (loading), INP (responsiveness) and CLS (visual stability).",
    },
    {
      id: "q-font-preload",
      format: "text",
      category: "bug",
      difficulty: "hard",
      prompt: "`<link rel=\"preload\" href=\"/f.woff2\" as=\"font\" type=\"font/woff2\">` causes the font to download twice. Which attribute is missing?",
      accepted: ["crossorigin", "crossorigin=\"anonymous\""],
      explanation: "Fonts are fetched in CORS mode. The preload must use `crossorigin` so its request matches the later font request and can be reused.",
    },
  ],

  recap: [
    "Classic scripts block parsing; async runs on arrival in any order; defer and module run after parsing in document order.",
    "DOMContentLoaded follows parsing and deferred scripts; load waits for all subresources.",
    "preconnect warms connections, preload fetches current-page critical resources (with `as`), prefetch fetches future-navigation resources.",
    "fetchpriority and loading=\"lazy\" fine-tune priority; never lazy-load the LCP image.",
    "Core Web Vitals: LCP ≤ 2.5 s, INP ≤ 200 ms (replaced FID in 2024), CLS ≤ 0.1, measured on real users at p75.",
  ],

  flashcards: [
    { id: "fc-async-defer", kind: "concept", front: "async vs defer in one line each?", back: "async: run when downloaded, unordered. defer: run after parsing, in order, before DOMContentLoaded." },
    { id: "fc-dcl", kind: "definition", front: "When does DOMContentLoaded fire?", back: "After the HTML is parsed and all deferred/module scripts have run (not waiting for images)." },
    { id: "fc-preload-font", kind: "syntax", front: "Correct font preload?", back: "`<link rel=\"preload\" href=\"/f.woff2\" as=\"font\" type=\"font/woff2\" crossorigin>`" },
    { id: "fc-inp", kind: "interview", front: "What does INP measure?", back: "Latency from user interactions to the next paint, across the whole visit (roughly the worst interaction)." },
  ],

  references: [
    { label: "MDN: <script> element", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/script" },
    { label: "MDN: rel=preload", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel/preload" },
    { label: "web.dev: Web Vitals", url: "https://web.dev/articles/vitals" },
    { label: "web.dev: INP", url: "https://web.dev/articles/inp" },
    { label: "WHATWG: Scripting", url: "https://html.spec.whatwg.org/multipage/scripting.html" },
  ],
};

export default lesson;
