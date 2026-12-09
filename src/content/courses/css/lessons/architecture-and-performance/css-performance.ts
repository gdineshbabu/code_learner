import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "css-performance",
  title: "CSS Performance: Rendering, Loading and Measuring",
  level: "expert",
  minutes: 45,
  summary: "Make CSS load and render fast: render-blocking stylesheets and critical CSS, the style → layout → paint → composite pipeline, layout thrashing, containment and content-visibility, will-change, font loading, and how to measure with DevTools.",
  objectives: [
    "Explain why CSS blocks rendering and shorten the critical rendering path with critical CSS and media attributes",
    "Describe the style, layout, paint and composite stages and which properties trigger each",
    "Avoid layout thrashing and use containment and content-visibility to limit rendering work",
    "Load web fonts without invisible text or layout shifts",
    "Measure CSS cost with the DevTools Performance panel, selector stats and Coverage",
  ],
  keyConcepts: ["Critical rendering path", "Render-blocking CSS", "Critical CSS", "Style recalc → layout → paint → composite", "Layout thrashing", "contain / content-visibility", "will-change", "font-display", "Coverage & Performance panels"],

  what: `**CSS performance** has two halves. **Loading performance** is about how quickly the browser can show the first meaningful pixels: stylesheets are **render-blocking**, so their size, number and request chains directly delay First Contentful Paint and Largest Contentful Paint. **Rendering performance** is about how much work each frame costs after load: when styles or the DOM change, the browser may need to recalculate styles, re-run layout, repaint and recomposite, and doing too much of that causes jank and slow interactions (poor INP).`,

  why: `CSS is on the critical path of every page. A 200 KB unused framework stylesheet, an \`@import\` chain or a slow font can add seconds to first render on a mid-range phone over 4G, and those seconds show up directly in Core Web Vitals, search ranking and conversion. After load, animating \`width\` instead of \`transform\`, or reading \`offsetHeight\` inside a loop that writes styles, can drop a 60 fps animation to 10 fps or freeze a click handler for hundreds of milliseconds. Knowing what each kind of change costs lets you choose the cheap option by default.`,

  how: `**Loading.** The browser parses HTML into the DOM and CSS into the CSSOM. It will not paint until the CSSOM for all render-blocking stylesheets is complete, because painting with partial styles would flash unstyled content. Stylesheets also block script execution: a classic \`<script>\` after a \`<link rel="stylesheet">\` waits for the CSS, since the script might read computed styles.

**Rendering.** Each frame can run up to five stages: **JavaScript** → **Style** (match selectors, compute values for changed elements) → **Layout** (geometry of boxes) → **Paint** (record drawing commands into layers) → **Composite** (the GPU assembles layers). What you change decides where the pipeline starts: changing \`width\` or \`font-size\` starts at layout and runs everything after it; changing \`color\` or \`background\` skips layout but repaints; changing \`transform\` or \`opacity\` on an element with its own compositor layer can skip layout *and* paint entirely.`,

  subtopics: [
    {
      title: "Render-blocking CSS and the critical rendering path",
      body: `Every \`<link rel="stylesheet">\` in the \`<head>\` whose \`media\` matches is render-blocking. To shorten the path:

- **Ship less CSS.** Remove unused rules (Coverage panel, utility-first frameworks, per-route CSS splitting as Next.js does automatically).
- **Avoid \`@import\` in CSS.** The imported file is only discovered after the importing file downloads and parses, creating a serial chain. Use multiple \`<link>\` tags or let the bundler concatenate.
- **Use the \`media\` attribute.** \`<link rel="stylesheet" href="print.css" media="print">\` is still downloaded, but at low priority and **without blocking rendering**. The same applies to \`media="(min-width: 64rem)"\` on a narrow screen.
- **Inline critical CSS.** Put the styles needed for above-the-fold content in a \`<style>\` in the \`<head>\` (ideally within the first ~14 KB of HTML so it arrives in the first round trips), and load the rest without blocking.
- **Preload late-discovered resources** like fonts or CSS referenced only from other CSS: \`<link rel="preload" href="/fonts/inter.woff2" as="font" type="font/woff2" crossorigin>\`.`,
      code: {
        language: "html",
        code: `<head>
  <style>/* critical: layout shell, header, hero, above-the-fold typography */</style>
  <link rel="preload" href="/css/site.css" as="style">
  <link rel="stylesheet" href="/css/site.css" media="print" onload="this.media='all'">
  <noscript><link rel="stylesheet" href="/css/site.css"></noscript>
  <link rel="stylesheet" href="/css/print.css" media="print">
</head>`,
      },
    },
    {
      title: "Style recalc, layout, paint and composite",
      body: `| Change | Pipeline stages | Examples |
|---|---|---|
| Geometry | style → **layout** → paint → composite | \`width\`, \`height\`, \`margin\`, \`top\`, \`font-size\`, \`display\`, adding DOM nodes |
| Paint-only | style → **paint** → composite | \`color\`, \`background-color\`, \`box-shadow\`, \`border-radius\`, \`visibility\` |
| Composite-only | style → **composite** | \`transform\`, \`opacity\`, (often) \`filter\` on a composited layer |

**Style recalculation** cost scales with *number of elements affected × rules to match*. Toggling a class on \`<body>\` can invalidate the whole tree; toggling it on a leaf only that subtree. **Layout** cost scales with the number of boxes whose geometry must be recomputed; a change inside a flex or grid container can re-lay out siblings and ancestors. **Paint** cost scales with the area repainted and the complexity of effects (large blurs and shadows are expensive). For animations, aim for composite-only properties so the work runs on the compositor thread even when the main thread is busy.`,
    },
    {
      title: "Layout thrashing (forced synchronous layout)",
      body: `Browsers batch style and layout work until the next frame. But if JavaScript **writes** a style and then **reads** a layout property (\`offsetHeight\`, \`getBoundingClientRect()\`, \`scrollTop\`, \`getComputedStyle(el).width\`), the browser must run style and layout *immediately* to return a correct answer. Doing write-read-write-read in a loop forces a layout on every iteration: **layout thrashing**.

The fix is to batch: do all reads first, then all writes, or schedule writes in \`requestAnimationFrame\`. DevTools flags these in the Performance panel as purple Layout events with a red corner and the warning "Forced reflow".`,
      code: {
        language: "javascript",
        code: `// Thrashing: each iteration reads layout after the previous write
for (const el of items) el.style.height = el.offsetWidth / 2 + "px";

// Batched: one layout for all reads, then writes are applied together
const widths = items.map((el) => el.offsetWidth);
items.forEach((el, i) => { el.style.height = widths[i] / 2 + "px"; });`,
      },
    },
    {
      title: "Containment: contain and content-visibility",
      body: `**\`contain\`** promises the browser that an element's subtree is independent, so work can be scoped to it:

- \`contain: layout\`: internal layout does not affect the outside.
- \`contain: paint\`: descendants never paint outside the box (like \`overflow: clip\`).
- \`contain: size\` / \`inline-size\`: the element's size does not depend on its children (required by size container queries).
- \`contain: content\` = layout + paint + style; \`contain: strict\` adds size.

**\`content-visibility: auto\`** goes further: the browser **skips style, layout and paint** for off-screen elements entirely, until they approach the viewport. Because skipped elements would otherwise have zero height (making the scrollbar jump), pair it with \`contain-intrinsic-size\`, ideally with the \`auto\` keyword so the browser remembers the last rendered size: \`contain-intrinsic-size: auto 600px\`. It is Baseline since 2024 and is one of the highest-impact single declarations for long pages (feeds, documentation, product lists). Skipped content stays in the DOM, so it remains findable with Ctrl+F and accessible.`,
      code: {
        language: "css",
        code: `.feed-item {
  content-visibility: auto;
  contain-intrinsic-size: auto 480px; /* placeholder height, remembered after first render */
}
.widget { contain: content; } /* changes inside cannot trigger layout outside */`,
      },
    },
    {
      title: "will-change and compositor layers",
      body: `\`will-change: transform\` (or \`opacity\`) hints that a property will animate, so the browser can promote the element to its own compositor layer ahead of time, avoiding a repaint when the animation starts. Caveats:

- Each layer costs GPU memory (width × height × 4 bytes, more on high-DPI screens). Promoting hundreds of elements can make performance *worse*, especially on mobile.
- \`will-change\` creates a **stacking context** and a containing block for fixed-position descendants (for \`transform\`), which can change layout and z-index behaviour.
- Use it on a few elements, just before an animation (e.g. on hover of the parent, or set from JS) and remove it afterwards. Never \`* { will-change: transform; }\`.

Browsers already promote elements during active transform/opacity animations, so \`will-change\` is only needed when you measured a first-frame hitch.`,
    },
    {
      title: "Font loading and layout shifts",
      body: `Web fonts are discovered late (only when a matching element is styled) and block text rendering by default for up to ~3 seconds (FOIT: flash of invisible text). Control it with \`font-display\` in \`@font-face\`:

- \`swap\`: show fallback immediately, swap when loaded (FOUT; good for body text).
- \`optional\`: use the font only if it arrives very quickly (~100 ms), otherwise keep the fallback for this page view; no layout shift.
- \`fallback\`: short block, short swap window.

Reduce cost and shifts: self-host **WOFF2**, **subset** to the characters you need (\`unicode-range\`), **preload** the one or two critical files, prefer one **variable font** over many static weights, and match the fallback's metrics with \`size-adjust\`, \`ascent-override\` and \`descent-override\` so swapping causes no Cumulative Layout Shift. Next.js \`next/font\` automates all of this.`,
      code: {
        language: "css",
        code: `@font-face {
  font-family: "Inter";
  src: url("/fonts/inter-var-latin.woff2") format("woff2");
  font-weight: 100 900;
  font-display: swap;
  unicode-range: U+0000-00FF, U+2000-206F;
}
@font-face {               /* metric-matched fallback to avoid CLS */
  font-family: "Inter Fallback";
  src: local("Arial");
  size-adjust: 107%;
  ascent-override: 90%;
}
body { font-family: "Inter", "Inter Fallback", sans-serif; }`,
      },
    },
    {
      title: "Selector cost and measuring",
      body: `Selector matching is rarely the bottleneck today: engines match right to left, index rules by their rightmost class/id/tag, and use Bloom filters to skip most ancestor checks. What still costs is **how many elements are invalidated** by a change and very broad selectors such as \`*\`, unqualified attribute selectors, or \`:has()\` anchored high in the tree (\`body:has(...)\`), which make the browser re-check large subtrees when unrelated DOM changes. Do not micro-optimise selectors without data.

**Measure:**

- **Performance panel** (Chrome DevTools): record an interaction; look at Recalculate Style, Layout, Paint and Composite events, their duration and "elements affected". Enable **"CSS selector stats"** in the panel settings to see which selectors took the most matching time.
- **Coverage panel**: shows the percentage of each CSS file that was unused on the current page.
- **Rendering panel**: Paint flashing, Layout Shift Regions, Layer borders, and emulating \`prefers-reduced-motion\`.
- **Lighthouse / PageSpeed Insights**: render-blocking resources, unused CSS, LCP and CLS from lab and field data.`,
    },
  ],

  syntax: {
    body: "The main performance-related CSS and HTML tools in one place:",
    code: {
      language: "css",
      code: `/* Loading (HTML): <link rel="stylesheet" href="x.css" media="(min-width: 64rem)">
                   <link rel="preload" href="/f.woff2" as="font" type="font/woff2" crossorigin> */

.offscreen-section { content-visibility: auto; contain-intrinsic-size: auto 800px; }
.isolated-widget   { contain: content; }
.sidebar           { contain: inline-size; container-type: inline-size; }

.drawer {            /* composite-only animation */
  transform: translateX(-100%);
  transition: transform 200ms ease-out;
}
.drawer.is-open { transform: translateX(0); }
.menu-trigger:hover + .drawer { will-change: transform; } /* hint shortly before use */

@font-face { font-family: "Brand"; src: url("/brand.woff2") format("woff2"); font-display: optional; }`,
    },
  },

  examples: [
    {
      id: "thrash-sim",
      title: "Simulating layout thrashing vs batching",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A fake rendering engine: writes mark layout dirty, reads force a layout if dirty.
class FakeEngine {
  constructor() { this.dirty = false; this.forced = 0; this.frameLayouts = 0; }
  writeStyle() { this.dirty = true; }
  readLayout() {
    if (this.dirty) { this.forced++; this.dirty = false; } // synchronous layout
    return 200;
  }
  endFrame() { if (this.dirty) { this.frameLayouts++; this.dirty = false; } }
}

function interleaved(engine, n) {
  for (let i = 0; i < n; i++) {
    const width = engine.readLayout();
    engine.writeStyle(width / 2);
  }
  engine.endFrame();
}

function batched(engine, n) {
  const widths = [];
  for (let i = 0; i < n; i++) widths.push(engine.readLayout());
  for (let i = 0; i < n; i++) engine.writeStyle(widths[i] / 2);
  engine.endFrame();
}

for (const [name, fn] of [["interleaved", interleaved], ["batched", batched]]) {
  const engine = new FakeEngine();
  fn(engine, 100);
  console.log(\`\${name}: forced=\${engine.forced}, end-of-frame=\${engine.frameLayouts}\`);
}`,
      expectedOutput: `interleaved: forced=99, end-of-frame=1
batched: forced=0, end-of-frame=1`,
      explanation: "In the interleaved loop every read after the first finds the layout dirty and forces a synchronous layout: 99 extra layouts for 100 items. Batching reads before writes leaves one layout at the end of the frame. On a real page each forced layout can cost milliseconds, so the difference is between a smooth interaction and a frozen one.",
    },
    {
      id: "import-chain",
      title: "Cost of an @import chain on first render",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Times in ms on a slow mobile connection (round trip ≈ 150 ms).
const html = 300;          // HTML arrives and <head> is parsed
const cssDownload = 150;   // each stylesheet: one round trip + transfer

// main.css contains @import "theme.css", which contains @import "components.css"
const importChain = html + cssDownload * 3;

// three <link> tags in the HTML: discovered together, downloaded in parallel
const parallelLinks = html + cssDownload;

// critical CSS inlined in the HTML, rest loaded non-blocking
const inlinedCritical = html + 0;

console.log("@import chain  :", importChain, "ms before first paint");
console.log("parallel links :", parallelLinks, "ms before first paint");
console.log("inline critical:", inlinedCritical, "ms before first paint");`,
      expectedOutput: `@import chain  : 750 ms before first paint
parallel links : 450 ms before first paint
inline critical: 300 ms before first paint`,
      explanation: "Each `@import` is discovered only after its parent stylesheet has been downloaded and parsed, so round trips add up serially. Linking files directly lets the preload scanner fetch them in parallel, and inlining critical CSS removes the blocking request from the critical path entirely. Real numbers vary, but the shape (serial vs parallel vs none) is what matters.",
    },
    {
      id: "animate-cheap",
      title: "Animating a composite-only property",
      level: "advanced",
      language: "css",
      code: `/* Expensive: changes geometry every frame → layout + paint + composite */
.toast-slow { position: fixed; bottom: 1rem; left: -320px; transition: left 300ms; }
.toast-slow.is-visible { left: 1rem; }

/* Cheap: transform runs on the compositor; main-thread work does not block it */
.toast {
  position: fixed; bottom: 1rem; left: 1rem;
  transform: translateX(calc(-100% - 2rem));
  opacity: 0;
  transition: transform 300ms ease-out, opacity 300ms;
}
.toast.is-visible { transform: none; opacity: 1; }

@media (prefers-reduced-motion: reduce) {
  .toast { transition: opacity 150ms; }
}`,
      explanation: "Both toasts look the same, but `left` forces layout and paint on every frame while `transform` and `opacity` only recomposite an existing layer. In the Performance panel the first shows purple Layout and green Paint bars on every frame; the second shows almost no main-thread work.",
    },
    {
      id: "long-page",
      title: "Real-world: speeding up a long product listing",
      level: "real-world",
      language: "html",
      code: `<head>
  <!-- 1. Inline only what the first screen needs -->
  <style>
    body { margin: 0; font-family: "Inter", "Inter Fallback", system-ui, sans-serif; }
    .header { display: flex; align-items: center; height: 4rem; padding-inline: 1rem; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr)); gap: 1rem; }
  </style>
  <!-- 2. Fonts: preload the single variable font file -->
  <link rel="preload" href="/fonts/inter-var-latin.woff2" as="font" type="font/woff2" crossorigin>
  <!-- 3. Full stylesheet without blocking render -->
  <link rel="stylesheet" href="/css/site.css" media="print" onload="this.media='all'">
</head>
<body>
  <!-- 4. Each block of 24 products is skipped until near the viewport -->
  <section class="grid" style="content-visibility: auto; contain-intrinsic-size: auto 1800px">…</section>
  <section class="grid" style="content-visibility: auto; contain-intrinsic-size: auto 1800px">…</section>
</body>`,
      explanation: "Inlining the shell lets the first screen paint after one round trip; the main stylesheet loads in the background (the `media=\"print\"` trick makes it non-blocking, and `onload` switches it on). Preloading the font avoids late discovery. `content-visibility: auto` lets the browser skip style, layout and paint for the hundreds of products below the fold, often cutting initial rendering time several-fold on long pages, while `contain-intrinsic-size: auto` keeps the scrollbar stable.",
    },
  ],

  visualization: {
    id: "css-animation",
    caption: "Animate the same movement with a layout property and with `transform`. Watch which pipeline stages run on each frame: geometry changes re-run layout and paint, while transform and opacity can be handled by the compositor alone.",
  },

  internals: `### How the CSSOM blocks rendering

The HTML parser hands \`<link rel="stylesheet">\` to the network stack and keeps parsing, but the renderer will not produce a first frame while any render-blocking sheet is pending. A **preload scanner** looks ahead in the raw HTML to start downloads early, but it cannot see URLs inside CSS (\`@import\`, \`url()\` for fonts and backgrounds), which is why those are discovered late.

### Style invalidation

Engines do not recompute every element's style on each change. When a class, attribute or DOM node changes, **invalidation sets** derived from your selectors determine which elements may now match differently. A class used only in \`.card.active\` invalidates just that element; a class used in \`.theme-dark .x\` invalidates descendants; selectors like \`:has()\` require tracking in the opposite direction, so engines limit and cache that work. Large DOMs (tens of thousands of nodes) make every invalidation more expensive, which is why DOM size is a common Lighthouse warning.

### Layers, tiles and the compositor

Paint does not draw pixels directly; it records display lists per **layer**. The compositor thread rasterises layers into GPU tiles and combines them each frame. An element on its own layer can be moved (\`transform\`) or faded (\`opacity\`) by changing a layer property without re-recording paint, even while the main thread runs JavaScript. That is why those properties animate smoothly and why each layer costs memory.

### content-visibility internals

With \`content-visibility: auto\`, an off-screen element gets size, layout, paint and style containment and its subtree is not rendered. An internal IntersectionObserver-like mechanism tracks proximity to the viewport (with a margin) and renders the subtree just before it becomes visible. \`contain-intrinsic-size: auto <length>\` stores the last rendered size so re-skipping a section does not change the scroll height.`,

  mistakes: [
    {
      title: "Chaining @import inside CSS",
      explanation: "Each import is discovered only after the parent file arrives, so first render waits for several sequential round trips.",
      wrong: { language: "css", code: `/* main.css */\n@import url("reset.css");\n@import url("theme.css");\n@import url("components.css");` },
      right: { language: "html", code: `<link rel="stylesheet" href="/css/reset.css">\n<link rel="stylesheet" href="/css/theme.css">\n<link rel="stylesheet" href="/css/components.css">\n<!-- or let the bundler concatenate them into one file -->` },
    },
    {
      title: "Animating layout properties",
      explanation: "Animating `width`, `height`, `top`, `left` or `margin` runs layout and paint every frame, and stutters whenever the main thread is busy.",
      wrong: { language: "css", code: `.panel { transition: height 300ms; }\n.panel.open { height: 400px; }` },
      right: { language: "css", code: `.panel { transform: scaleY(0); transform-origin: top; transition: transform 300ms; }\n.panel.open { transform: scaleY(1); }\n/* or animate grid-template-rows: 0fr → 1fr for real content height, accepting layout cost on one element */` },
    },
    {
      title: "Blanket will-change",
      explanation: "Promoting every element to its own layer exhausts GPU memory and can slow down compositing, and it creates stacking contexts everywhere.",
      wrong: { language: "css", code: `* { will-change: transform; }` },
      right: { language: "css", code: `.carousel:hover .carousel__track { will-change: transform; }` },
    },
    {
      title: "content-visibility without an intrinsic size",
      explanation: "Skipped sections have zero height, so the scrollbar shrinks and jumps as sections render while the user scrolls.",
      wrong: { language: "css", code: `.section { content-visibility: auto; }` },
      right: { language: "css", code: `.section { content-visibility: auto; contain-intrinsic-size: auto 900px; }` },
    },
    {
      title: "Reading layout in a write loop",
      explanation: "Interleaving style writes and layout reads forces a synchronous layout per iteration (layout thrashing).",
      wrong: { language: "javascript", code: `cards.forEach((c) => { c.style.width = c.parentElement.offsetWidth / 3 + "px"; });` },
      right: { language: "javascript", code: `const w = container.offsetWidth / 3;\ncards.forEach((c) => { c.style.width = w + "px"; });\n/* better still: let CSS do it with grid or flex */` },
    },
  ],

  bestPractices: [
    "Measure first: record with the Performance panel on a throttled CPU (4x–6x) and a mobile network profile before optimising.",
    "Keep render-blocking CSS small; split per route, remove unused rules (Coverage) and never chain `@import`.",
    "Inline critical above-the-fold CSS for content-heavy entry pages and load the rest without blocking.",
    "Animate only `transform` and `opacity` (and `filter` with care); respect `prefers-reduced-motion`.",
    "Batch DOM reads before writes; prefer CSS layout (flex, grid, container queries) over JavaScript measurement.",
    "Use `content-visibility: auto` with `contain-intrinsic-size: auto …` for long pages, and `contain` for independent widgets.",
    "Self-host subsetted WOFF2 fonts, preload the critical one, choose a `font-display` strategy and add metric overrides to prevent CLS.",
  ],

  interview: [
    {
      question: "Why is CSS render-blocking, and how do you reduce its impact?",
      answer: "The browser needs the complete CSSOM to know how anything looks; painting earlier would show unstyled content that then jumps. So it waits for all matching stylesheets in the head. Reduce the impact by shipping less CSS (remove unused rules, split per route), avoiding `@import` chains, using `media` attributes so non-matching sheets do not block, inlining critical CSS and loading the rest asynchronously, and serving CSS from the same origin with compression and long cache lifetimes.",
      level: "intermediate",
    },
    {
      question: "What is layout thrashing and how do you fix it?",
      answer: "It is repeatedly forcing synchronous layout by alternating style writes and layout reads (`offsetWidth`, `getBoundingClientRect`) in the same task. Each read after a write makes the browser recompute layout immediately. Fix it by reading all values first and writing afterwards, scheduling writes in `requestAnimationFrame`, caching measurements, or replacing JavaScript measurement with CSS layout. DevTools shows it as Layout events marked 'Forced reflow'.",
      level: "advanced",
    },
    {
      question: "Which CSS properties are cheap to animate and why?",
      answer: "`transform` and `opacity` (and often `filter`). If the element has its own compositor layer, changing them only changes how the compositor draws an already-painted layer, so no style-driven layout or repaint is needed and the animation can run on the compositor thread even when the main thread is busy. Geometry properties like `width` or `top` trigger layout and paint every frame.",
      level: "intermediate",
    },
    {
      question: "What does content-visibility: auto do, and what is the catch?",
      answer: "It applies containment and lets the browser skip style, layout and paint for an element's contents while it is far from the viewport, rendering them just in time. This can drastically reduce initial rendering work for long pages. The catch is that skipped content has no size, so you need `contain-intrinsic-size` (preferably with `auto`) to keep scroll height stable; also, measuring skipped elements from JavaScript forces them to render, which removes the benefit.",
      level: "expert",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "render-blocking",
      title: "Which stylesheets block rendering?",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`blockingStylesheets(links, viewportWidth)\` that returns the \`href\`s of links that block first render, in order.

Each link is \`{ rel, href, media? }\`. A link blocks rendering if \`rel === "stylesheet"\` **and** its media query matches. Media rules (a simplified subset):
- missing \`media\`, \`"all"\` or \`"screen"\` match;
- \`"print"\` does not match;
- \`"(min-width: Npx)"\` matches if \`viewportWidth >= N\`; \`"(max-width: Npx)"\` matches if \`viewportWidth <= N\`;
- conditions joined with \`" and "\` must all match;
- a comma-separated list matches if **any** item matches;
- anything else does not match.`,
      requirements: ["Ignore links whose rel is not stylesheet (e.g. preload)", "Evaluate and/comma combinations", "Return hrefs in document order"],
      input: `blockingStylesheets([{ rel: "stylesheet", href: "a.css" }, { rel: "stylesheet", href: "p.css", media: "print" }], 375)`,
      expectedOutput: `["a.css"]`,
      starter: `function blockingStylesheets(links, viewportWidth) {
  return links.map((l) => l.href);
}
`,
      hints: [
        "Split the job: `matches(media, width)` for a whole media attribute, and a helper for a single condition.",
        "For the list: `media.split(\",\").some(...)`; for each item: `item.split(\" and \").every(...)`.",
        "Use a regex like `/^\\((min|max)-width:\\s*(\\d+)px\\)$/` after trimming each condition.",
      ],
      tests: [
        { description: "default and print", call: `blockingStylesheets([{ rel: "stylesheet", href: "a.css" }, { rel: "stylesheet", href: "p.css", media: "print" }], 375)`, expected: ["a.css"] },
        { description: "preload is not render-blocking", call: `blockingStylesheets([{ rel: "preload", href: "late.css" }, { rel: "stylesheet", href: "main.css", media: "all" }], 1024)`, expected: ["main.css"] },
        { description: "min-width depends on viewport", call: `blockingStylesheets([{ rel: "stylesheet", href: "desktop.css", media: "(min-width: 1024px)" }, { rel: "stylesheet", href: "mobile.css", media: "(max-width: 767px)" }], 375)`, expected: ["mobile.css"] },
        { description: "and combinations", call: `blockingStylesheets([{ rel: "stylesheet", href: "tablet.css", media: "screen and (min-width: 768px) and (max-width: 1023px)" }], 800)`, expected: ["tablet.css"] },
        { description: "and combination out of range", call: `blockingStylesheets([{ rel: "stylesheet", href: "tablet.css", media: "screen and (min-width: 768px) and (max-width: 1023px)" }], 1200)`, expected: [], hidden: true },
        { description: "comma list matches if any item matches", call: `blockingStylesheets([{ rel: "stylesheet", href: "x.css", media: "print, (min-width: 600px)" }, { rel: "stylesheet", href: "y.css", media: "print, (max-width: 300px)" }], 700)`, expected: ["x.css"], hidden: true },
        { description: "unknown media does not match", call: `blockingStylesheets([{ rel: "stylesheet", href: "z.css", media: "(orientation: portrait)" }], 700)`, expected: [], hidden: true },
      ],
      solution: `function conditionMatches(cond, width) {
  const c = cond.trim();
  if (c === "all" || c === "screen") return true;
  const m = c.match(/^\\((min|max)-width:\\s*(\\d+)px\\)$/);
  if (!m) return false;
  const n = Number(m[2]);
  return m[1] === "min" ? width >= n : width <= n;
}

function mediaMatches(media, width) {
  if (media === undefined || media.trim() === "") return true;
  return media.split(",").some((item) => item.split(" and ").every((cond) => conditionMatches(cond, width)));
}

function blockingStylesheets(links, viewportWidth) {
  return links
    .filter((l) => l.rel === "stylesheet" && mediaMatches(l.media, viewportWidth))
    .map((l) => l.href);
}`,
      explanation: "This mirrors the browser's decision: only stylesheets whose media currently matches are render-blocking; others (print, wider breakpoints) are still downloaded, but at low priority and without delaying first paint. A comma in a media query list means OR and `and` means AND. Splitting CSS by media query is therefore a real loading optimisation, not only an organisational one.",
    },
    {
      kind: "self-check",
      id: "perf-audit",
      title: "Audit and fix a slow page's CSS",
      difficulty: "hard",
      language: "css",
      prompt: `A blog article page has: a \`<link>\` to \`main.css\` (180 KB, 85% unused according to Coverage) which \`@import\`s \`fonts.css\`; fonts loaded from four static weight files without \`font-display\`; a sticky header whose shadow is animated by transitioning \`box-shadow\` and \`top\` on scroll; a comments section with 300 comments below the article; and a "read progress" bar implemented by setting \`style.width\` from a scroll listener that also reads \`document.body.offsetHeight\` each time. Write the fixes (HTML head, CSS and a short JS change) and note how you would verify each one.`,
      requirements: ["Address loading (render-blocking, @import, unused CSS, fonts)", "Address rendering (animation properties, long content, thrashing)", "Name a DevTools measurement for each fix"],
      hints: [
        "Fonts: one variable WOFF2, preload, font-display and a metric-matched fallback.",
        "Progress bar: `transform: scaleX(var(--progress))` and read the document height once (or on resize).",
        "Comments: `content-visibility: auto` with an intrinsic size.",
      ],
      checklist: [
        "The `@import` is removed and fonts CSS is inlined or linked directly; the font file is preloaded",
        "Critical article CSS is inlined or unused CSS is removed/split, verified with the Coverage panel",
        "`@font-face` uses a variable WOFF2 file with `font-display` and a fallback with `size-adjust`, verified by CLS in Lighthouse",
        "The header shadow animates via `opacity` on a pseudo-element (or is not animated) instead of `box-shadow`/`top`",
        "The comments section uses `content-visibility: auto` and `contain-intrinsic-size: auto …`",
        "The progress bar uses `transform: scaleX()` and does not read layout on every scroll event, verified by no 'Forced reflow' warnings in the Performance panel",
      ],
      solution: `<!-- head -->
<link rel="preload" href="/fonts/source-serif-var.woff2" as="font" type="font/woff2" crossorigin>
<style>/* critical: header, article typography, layout shell (≈ 8 KB) */</style>
<link rel="stylesheet" href="/css/article.css" media="print" onload="this.media='all'">

/* article.css: generated per route, unused rules removed */
@font-face {
  font-family: "Source Serif";
  src: url("/fonts/source-serif-var.woff2") format("woff2");
  font-weight: 200 900;
  font-display: swap;
}
@font-face { font-family: "Serif Fallback"; src: local("Georgia"); size-adjust: 104%; ascent-override: 92%; }
body { font-family: "Source Serif", "Serif Fallback", Georgia, serif; }

.header { position: sticky; top: 0; }
.header::after {
  content: ""; position: absolute; inset: auto 0 -8px 0; height: 8px;
  background: linear-gradient(rgb(0 0 0 / 0.15), transparent);
  opacity: 0; transition: opacity 200ms;
}
.header.is-scrolled::after { opacity: 1; }

.comments { content-visibility: auto; contain-intrinsic-size: auto 4000px; }

.progress { position: fixed; inset: 0 0 auto 0; height: 4px; background: currentColor;
  transform-origin: left; transform: scaleX(var(--progress, 0)); }

// JS: read layout once, write only a custom property per frame
let max = document.documentElement.scrollHeight - innerHeight;
addEventListener("resize", () => { max = document.documentElement.scrollHeight - innerHeight; });
addEventListener("scroll", () => {
  requestAnimationFrame(() => {
    bar.style.setProperty("--progress", String(scrollY / max));
  });
}, { passive: true });

/* Verify: Lighthouse (render-blocking, unused CSS, LCP, CLS), Coverage panel (unused bytes),
   Performance panel (no Forced reflow, no Layout/Paint during scroll), Rendering > Paint flashing. */`,
      explanation: "Loading fixes remove the serial `@import`, cut unused bytes and make fonts load early and swap without shifting layout. Rendering fixes move animations to composite-only properties (opacity on a pseudo-element, transform for the progress bar), stop reading layout on every scroll, and let the browser skip the 300 off-screen comments. Each change is verified with a specific tool, so the optimisation is proven rather than assumed. (Where supported, a scroll-driven animation, `animation-timeline: scroll()`, can replace the progress-bar JavaScript entirely.)",
    },
  ],

  quiz: [
    {
      id: "q-media-print",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`<link rel=\"stylesheet\" href=\"print.css\" media=\"print\">` is not downloaded at all when viewing the page on screen.",
      answer: false,
      explanation: "It is downloaded, but at low priority and without blocking rendering. Non-matching media only removes the render-blocking behaviour.",
    },
    {
      id: "q-pipeline",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Changing which property is most likely to skip both layout and paint?",
      options: ["`width`", "`background-color`", "`transform`", "`font-size`"],
      answer: 2,
      optionNotes: ["Geometry: layout + paint.", "Paint-only: skips layout but repaints.", null, "Changes text metrics and geometry: layout + paint."],
      explanation: "`transform` (and `opacity`) on a composited layer only requires compositing.",
    },
    {
      id: "q-thrash",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why is this loop slow?",
      code: { language: "javascript", code: `for (const row of rows) {\n  row.style.height = row.scrollHeight + "px";\n}` },
      options: ["`scrollHeight` is deprecated", "Each iteration reads layout after the previous iteration's style write, forcing a synchronous layout every time", "Setting `style.height` triggers a network request", "`for...of` is slower than `forEach`"],
      answer: 1,
      explanation: "That is layout thrashing. Read all `scrollHeight` values first, then write all heights.",
    },
    {
      id: "q-cv",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the declaration that should accompany `content-visibility: auto` to keep scroll height stable: `______: auto 600px;`",
      accepted: ["contain-intrinsic-size"],
      explanation: "`contain-intrinsic-size` provides a placeholder size; with `auto` the browser remembers the last rendered size.",
    },
    {
      id: "q-perf-scenario",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "LCP on mobile is 4.2 s and Lighthouse reports a render-blocking 220 KB stylesheet plus a late-discovered font. Which actions help? (Select all that apply)",
      options: ["Inline critical CSS and load the full stylesheet without blocking", "Preload the WOFF2 font used by the LCP text", "Add `will-change: transform` to the LCP element", "Remove unused CSS found with the Coverage panel"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "will-change affects animation compositing, not loading; it does not make the first paint earlier.", null],
      explanation: "LCP here is limited by loading: less render-blocking CSS and earlier font discovery move first and largest paint earlier.",
    },
  ],

  recap: [
    "Matching stylesheets are render-blocking; keep them small, avoid `@import` chains, use `media`, and inline critical CSS.",
    "Changes start the pipeline at layout (geometry), paint (colours, shadows) or composite (transform, opacity).",
    "Interleaving style writes and layout reads causes layout thrashing; batch reads then writes.",
    "`contain` scopes work to a subtree; `content-visibility: auto` + `contain-intrinsic-size` skips off-screen rendering.",
    "`will-change` is a targeted hint with memory and stacking-context costs, not a global speed-up.",
    "Fonts: WOFF2, subset, preload, `font-display`, metric overrides; measure everything with Performance, Coverage and Lighthouse.",
  ],

  flashcards: [
    { id: "fc-render-blocking", kind: "concept", front: "Does a `media=\"print\"` stylesheet block screen rendering?", back: "No. It downloads at low priority without blocking." },
    { id: "fc-composite", kind: "definition", front: "Which properties can animate on the compositor alone?", back: "`transform` and `opacity` (often `filter`)." },
    { id: "fc-thrash", kind: "mistake", front: "What is layout thrashing?", back: "Alternating style writes and layout reads, forcing a synchronous layout each time." },
    { id: "fc-cv", kind: "syntax", front: "Skip rendering off-screen sections safely?", back: "`content-visibility: auto; contain-intrinsic-size: auto 800px;`" },
    { id: "fc-import", kind: "interview", front: "Why avoid `@import` in CSS?", back: "Imported files are discovered only after the parent downloads, creating serial round trips on the critical path." },
  ],

  references: [
    { label: "web.dev: Render-blocking CSS", url: "https://web.dev/articles/critical-rendering-path/render-blocking-css" },
    { label: "web.dev: content-visibility", url: "https://web.dev/articles/content-visibility" },
    { label: "MDN: CSS performance optimization", url: "https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Performance/CSS" },
    { label: "MDN: contain", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/contain" },
    { label: "MDN: will-change", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/will-change" },
    { label: "Chrome DevTools: Performance panel", url: "https://developer.chrome.com/docs/devtools/performance" },
  ],
};

export default lesson;
