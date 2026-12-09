import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "critical-rendering-path",
  title: "Browser Rendering and the Critical Rendering Path",
  level: "advanced",
  minutes: 40,
  summary: "Follow the bytes of an HTML response to pixels on screen: DOM, CSSOM, render tree, layout, paint and compositing, and learn which resources block each step.",
  objectives: [
    "Describe each stage of the rendering pipeline from bytes to pixels",
    "Explain why CSS is render-blocking and classic scripts are parser-blocking",
    "Identify which DOM/CSS changes trigger layout, paint or compositing only",
    "Shorten the critical rendering path of a real page",
  ],
  keyConcepts: ["DOM", "CSSOM", "Render tree", "Layout (reflow)", "Paint", "Compositing", "Render-blocking", "Parser-blocking", "Preload scanner"],

  what: `The **critical rendering path (CRP)** is the sequence of steps a browser performs to turn HTML, CSS and JavaScript into the first pixels on screen:

1. Parse HTML into the **DOM** (Document Object Model).
2. Parse CSS into the **CSSOM** (CSS Object Model).
3. Combine them into a **render tree** of visible nodes with computed styles.
4. **Layout**: compute the size and position of every box.
5. **Paint**: record drawing commands (text, colours, borders, images) into layers.
6. **Composite**: combine layers on the GPU into the final frame.

The resources the browser must fetch and process before it can render anything are **critical resources**. The fewer and smaller they are, the sooner the user sees content.`,

  why: `Users judge speed by when they first see meaningful content (First Contentful Paint, Largest Contentful Paint) and by whether the page responds when they interact (Interaction to Next Paint). A page can download quickly and still stay blank for seconds because a stylesheet in the head is slow, or a synchronous script blocks the parser.

Understanding the pipeline also explains everyday performance bugs after load: why animating \`top\` is janky while animating \`transform\` is smooth, why reading \`offsetHeight\` inside a loop is slow (layout thrashing), and why a huge DOM makes every style change expensive.`,

  how: `**DOM construction is incremental.** The HTML parser converts bytes → characters → tokens → nodes → DOM tree as data streams in. It can start before the whole document arrives.

**CSS blocks rendering.** The browser will not render content until it has the CSSOM for stylesheets that apply, because painting unstyled content and then restyling it would cause a flash of unstyled content (FOUC) and wasted work. So \`<link rel="stylesheet">\` in the head is **render-blocking** (unless its \`media\` does not match, e.g. \`media="print"\`).

**Classic scripts block parsing.** When the parser meets \`<script src>\` without \`async\`, \`defer\` or \`type="module"\`, it **stops**, downloads and executes the script, because the script might call \`document.write\` or read the DOM. Worse, the script must also wait for any pending stylesheets, since it may read computed styles. A slow CSS file therefore delays scripts, which delays parsing.

**The preload scanner** mitigates this: while the main parser is blocked, a lightweight secondary parser scans ahead in the raw HTML and starts downloading discoverable resources (\`<img src>\`, \`<link>\`, \`<script src>\`). Resources hidden in CSS (\`background-image\`, \`@import\`, fonts) or inserted by JavaScript are not visible to it.

After the render tree is built, **layout** computes geometry, **paint** produces display lists, and the **compositor** (on a separate thread) assembles layers. Later changes re-enter the pipeline at the earliest affected stage.`,

  subtopics: [
    {
      title: "DOM, CSSOM and the render tree",
      body: `The DOM contains every node, including \`<head>\`, \`<script>\` and elements with \`display: none\`. The render tree contains only nodes that produce boxes: elements with \`display: none\` (and their descendants) are excluded, while \`visibility: hidden\` elements are included because they still take up space. Pseudo-elements like \`::before\` appear in the render tree even though they are not in the DOM.

The CSSOM is the parsed form of all stylesheets. Style calculation matches selectors against each element and resolves the cascade to compute final values for every property.`,
    },
    {
      title: "Layout, paint and composite: the cost of changes",
      body: `When something changes, the browser redoes work from the earliest affected stage:

| Change | Layout | Paint | Composite |
|---|---|---|---|
| \`width\`, \`height\`, \`top\`, \`margin\`, \`font-size\`, adding DOM nodes | ✔ | ✔ | ✔ |
| \`color\`, \`background-color\`, \`box-shadow\`, \`visibility\` | – | ✔ | ✔ |
| \`transform\`, \`opacity\` (on a composited layer) | – | – | ✔ |

Layout is usually the most expensive because one change can affect the geometry of many other boxes. Transform and opacity animations can run on the compositor thread, so they stay smooth even when the main thread is busy.`,
    },
    {
      title: "Forced synchronous layout (layout thrashing)",
      body: `Browsers batch style and layout work and perform it once per frame. If JavaScript **writes** a style and then **reads** a geometry property (\`offsetWidth\`, \`getBoundingClientRect()\`, \`scrollTop\`), the browser must perform layout immediately to answer accurately. Doing this repeatedly in a loop (write, read, write, read) forces many layouts per frame. Batch reads first, then writes, or use \`requestAnimationFrame\`.`,
      code: {
        language: "javascript",
        code: `// Thrashing: layout forced on every iteration
for (const el of items) {
  el.style.width = box.offsetWidth + "px"; // read after previous write
}

// Batched: one layout
const width = box.offsetWidth;          // read once
for (const el of items) el.style.width = width + "px"; // then write`,
      },
    },
    {
      title: "Measuring the critical path",
      body: `Useful metrics: **TTFB** (server response time), **FCP** (first text/image painted), **LCP** (largest content element painted). In Chrome DevTools, the Performance panel shows parsing, style, layout, paint and composite tasks on the main thread, and the Network panel marks render-blocking requests. Lighthouse lists "Render-blocking resources" with estimated savings.

Three levers shorten the CRP: **fewer critical resources** (inline small critical CSS, defer non-critical JS), **fewer critical bytes** (minify, compress, remove unused CSS) and **shorter critical path length** (fewer sequential round trips, e.g. avoid CSS \`@import\` chains, preconnect to required origins).`,
    },
  ],

  syntax: {
    body: "How head markup affects the critical path:",
    code: {
      language: "html",
      code: `<head>
  <!-- Render-blocking: needed before first paint -->
  <link rel="stylesheet" href="/css/main.css">

  <!-- Not render-blocking: media does not match the screen -->
  <link rel="stylesheet" href="/css/print.css" media="print">

  <!-- Parser-blocking: the parser stops here until downloaded and executed -->
  <script src="/js/legacy-widget.js"></script>

  <!-- Not parser-blocking: download in parallel, run after parsing -->
  <script src="/js/app.js" defer></script>
</head>`,
    },
  },

  examples: [
    {
      id: "dom-vs-render-tree",
      title: "DOM vs render tree",
      level: "basic",
      language: "html",
      code: `<body>
  <h1>Orders</h1>
  <p class="hint" style="display: none">Loading…</p>
  <p style="visibility: hidden">Reserved space</p>
  <script>/* analytics */</script>
</body>`,
      explanation: "The DOM contains all four elements in the body. The render tree contains the `h1` and the visibility-hidden paragraph (it is invisible but still occupies space in layout). The `display: none` paragraph and the `script` produce no boxes, so they are not in the render tree.",
    },
    {
      id: "script-blocks-js",
      title: "Simulating parser blocking",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Each head resource: how long it takes (ms) and whether it blocks the parser.
const head = [
  { name: "main.css", ms: 120, kind: "css" },
  { name: "analytics.js", ms: 80, kind: "script" },        // classic script
  { name: "app.js", ms: 200, kind: "script", defer: true },
];

// All downloads start at t=0 thanks to the preload scanner.
const cssReady = Math.max(0, ...head.filter((r) => r.kind === "css").map((r) => r.ms));
let parserTime = 0;
for (const r of head) {
  if (r.kind === "script" && !r.defer && !r.async) {
    // a classic script waits for its download AND for pending CSS, then runs
    parserTime = Math.max(parserTime, r.ms, cssReady);
    console.log("parser blocked by " + r.name + " until " + parserTime + "ms");
  }
}
console.log("first paint possible at " + Math.max(parserTime, cssReady) + "ms (ignoring body parsing)");`,
      expectedOutput: `parser blocked by analytics.js until 120ms
first paint possible at 120ms (ignoring body parsing)`,
      explanation: "The classic script finishes downloading at 80ms but cannot execute until the CSSOM is ready at 120ms, because it might query styles. The deferred `app.js` does not block parsing or first paint at all. This is a simplified model; real browsers also account for bandwidth sharing and execution time.",
    },
    {
      id: "pipeline-cost",
      title: "Animating geometry vs transform",
      level: "advanced",
      language: "css",
      code: `/* Janky: every frame changes geometry → style + layout + paint + composite */
.toast-slow { position: relative; animation: slide-left 300ms ease-out; }
@keyframes slide-left { from { left: 100%; } to { left: 0; } }

/* Smooth: compositor-only → can run off the main thread */
.toast-fast { animation: slide-in 300ms ease-out; }
@keyframes slide-in { from { transform: translateX(100%); } to { transform: none; } }`,
      explanation: "Both toasts look the same. Animating `left` forces layout on every frame for the element and possibly its neighbours; on a busy main thread frames are dropped. Animating `transform` only changes how an already-painted layer is composited, so the GPU-backed compositor thread can animate it at the display's refresh rate.",
    },
    {
      id: "critical-css",
      title: "Real-world: inlining critical CSS and loading the rest asynchronously",
      level: "real-world",
      language: "html",
      code: `<head>
  <style>
    /* Critical CSS: only what is needed for above-the-fold content (~10 KB) */
    body { margin: 0; font-family: system-ui, sans-serif; }
    .site-header { display: flex; align-items: center; height: 4rem; }
    .hero { min-height: 60vh; display: grid; place-items: center; }
  </style>
  <link rel="preload" href="/css/full.css" as="style">
  <link rel="stylesheet" href="/css/full.css" media="print" onload="this.media='all'">
  <noscript><link rel="stylesheet" href="/css/full.css"></noscript>
</head>`,
      explanation: "The first render needs no external CSS round trip: critical rules arrive in the HTML. The full stylesheet downloads with high priority but is initially non-blocking (`media=\"print\"`) and switches to `all` once loaded. This trades some complexity for faster FCP/LCP; frameworks and build tools can extract critical CSS automatically. Use it when CSS is large; for small sites a single small stylesheet is simpler and fine.",
    },
  ],

  visualization: {
    id: "html-dom-tree",
    caption: "Watch the parser turn markup into a DOM tree node by node. Notice which nodes would not appear in the render tree (head, script, display:none) and how implied elements are inserted.",
  },

  internals: `### Inside Chromium's rendering pipeline (RenderingNG)

1. **Parse** (main thread): the HTML tokenizer and tree builder create DOM nodes; CSS is parsed into style sheets.
2. **Style**: selectors are matched (right to left, using bloom filters on ancestors) and computed styles produced.
3. **Layout**: builds an immutable *fragment tree* with positions and sizes. LayoutNG caches results so unchanged subtrees are reused.
4. **Pre-paint**: builds *property trees* (transform, clip, effect, scroll) that describe how content is transformed and clipped.
5. **Paint**: records display items (draw text, draw rect) into lists; nothing is rasterised yet.
6. **Commit and layerize**: the result is copied to the **compositor thread**, which decides layers.
7. **Raster**: display lists are turned into pixels (tiles), usually on the GPU.
8. **Draw/activate**: the compositor produces a frame for the display.

Because steps 6–8 run on the compositor thread, scrolling and \`transform\`/\`opacity\` animations can continue smoothly even while JavaScript is busy on the main thread.

### Why CSS blocks scripts

A script might execute \`getComputedStyle(el)\`. To return a correct answer, the browser must have applied all stylesheets that precede the script. Therefore execution of a parser-blocking script waits for pending stylesheets, which is why a slow CSS file can delay the *parsing* of everything after it.

### Incremental rendering

Browsers can paint before the whole document is parsed: once critical CSS is ready, the content parsed so far can be rendered while the rest streams in. Streaming server rendering (e.g. React Suspense streaming) exploits this by flushing the head and shell early.`,

  mistakes: [
    {
      title: "Synchronous scripts in the head",
      explanation: "A classic script in the head blocks parsing of the whole body until it downloads and runs. Use `defer` (or `type=\"module\"`, which defers by default).",
      wrong: { language: "html", code: `<head>\n  <script src="/js/app.js"></script>\n</head>` },
      right: { language: "html", code: `<head>\n  <script src="/js/app.js" defer></script>\n</head>` },
    },
    {
      title: "CSS @import chains",
      explanation: "`@import` inside CSS is discovered only after the parent stylesheet downloads and parses, adding a sequential round trip per level, invisible to the preload scanner.",
      wrong: { language: "css", code: `/* main.css */\n@import url("base.css");\n@import url("components.css");` },
      right: { language: "html", code: `<link rel="stylesheet" href="/css/base.css">\n<link rel="stylesheet" href="/css/components.css">\n<!-- or bundle them into one file at build time -->` },
    },
    {
      title: "Interleaving DOM reads and writes",
      explanation: "Reading layout after a write forces synchronous layout; in a loop this multiplies the cost (layout thrashing).",
      wrong: { language: "javascript", code: `cards.forEach((c) => {\n  c.style.height = c.scrollHeight + "px"; // read, write, read, write…\n});` },
      right: { language: "javascript", code: `const heights = cards.map((c) => c.scrollHeight); // all reads\ncards.forEach((c, i) => (c.style.height = heights[i] + "px")); // all writes` },
    },
  ],

  bestPractices: [
    "Keep render-blocking CSS small; inline critical CSS for large sites and avoid `@import` chains.",
    "Load scripts with `defer` or `type=\"module\"`; use `async` only for independent scripts such as analytics.",
    "Make important resources discoverable in the HTML so the preload scanner finds them early.",
    "Animate `transform` and `opacity` rather than geometry properties.",
    "Batch DOM reads before writes; schedule visual updates with `requestAnimationFrame`.",
    "Keep the DOM reasonably small (Lighthouse warns above ~1,400 nodes); large DOMs slow style and layout.",
  ],

  interview: [
    {
      question: "Walk through what happens between receiving HTML and the first paint.",
      answer: "The parser builds the DOM incrementally while the preload scanner fetches discoverable resources. CSS is parsed into the CSSOM; rendering waits for render-blocking stylesheets. Classic scripts pause parsing and wait for preceding CSS before executing. Once DOM (so far) and CSSOM are ready, the browser computes styles, builds the render tree (visible boxes), runs layout, paints display lists, rasterises and composites layers into a frame.",
      level: "intermediate",
    },
    {
      question: "Why is CSS considered render-blocking but not parser-blocking?",
      answer: "The parser can continue building the DOM while CSS downloads, but the browser will not render until the CSSOM is complete, to avoid a flash of unstyled content. However, a classic script after a stylesheet must wait for it, so CSS can indirectly block parsing through scripts.",
      level: "advanced",
    },
    {
      question: "What is the difference between reflow and repaint?",
      answer: "Reflow (layout) recalculates geometry: sizes and positions of boxes, triggered by changes like width, font-size or DOM insertions. Repaint redraws pixels without geometry changes, such as colour or shadow changes. Reflow is generally more expensive and implies a repaint. Transform/opacity changes can skip both and only re-composite.",
      level: "intermediate",
    },
    {
      question: "What is the preload scanner and what can defeat it?",
      answer: "A secondary, lightweight HTML parser that looks ahead while the main parser is blocked and starts fetching resources referenced in markup. Resources it cannot see are discovered late: CSS background images, fonts, `@import`ed stylesheets, and anything injected by JavaScript (including client-rendered images).",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "classify-blocking",
      title: "Classify blocking resources",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`classify(resources)\` for a list of resources found in the \`<head>\`. Each is \`{ id, type, media?, async?, defer?, module? }\` where \`type\` is \`"css"\`, \`"script"\`, \`"img"\` or \`"font"\`. Return \`{ renderBlocking, parserBlocking }\`, two arrays of ids in input order:
- A stylesheet is **render-blocking** unless its \`media\` is \`"print"\`.
- A script is **parser-blocking** (and also render-blocking, since it is in the head) when it has none of \`async\`, \`defer\`, \`module\`.
- Images and fonts block neither.`,
      requirements: ["Treat missing media as \"all\"", "Module scripts are deferred by default", "Preserve input order"],
      input: `classify([{ id: "a", type: "css" }, { id: "b", type: "script" }, { id: "c", type: "script", defer: true }])`,
      expectedOutput: `{ renderBlocking: [ 'a', 'b' ], parserBlocking: [ 'b' ] }`,
      starter: `function classify(resources) {
  return {
    renderBlocking: resources.filter((r) => r.type === "css").map((r) => r.id),
    parserBlocking: [],
  };
}
`,
      hints: [
        "Write `isBlockingScript = (r) => r.type === \"script\" && !r.async && !r.defer && !r.module`.",
        "A resource is render-blocking if it is a non-print stylesheet OR a blocking script.",
      ],
      tests: [
        { description: "css + classic script + deferred script", call: `classify([{ id: "a", type: "css" }, { id: "b", type: "script" }, { id: "c", type: "script", defer: true }])`, expected: { renderBlocking: ["a", "b"], parserBlocking: ["b"] } },
        { description: "print stylesheet does not block", call: `classify([{ id: "p", type: "css", media: "print" }, { id: "s", type: "css", media: "screen" }])`, expected: { renderBlocking: ["s"], parserBlocking: [] } },
        { description: "module and async scripts do not block", call: `classify([{ id: "m", type: "script", module: true }, { id: "x", type: "script", async: true }, { id: "i", type: "img" }])`, expected: { renderBlocking: [], parserBlocking: [] } },
        { description: "mixed order is preserved", call: `classify([{ id: "j1", type: "script" }, { id: "f", type: "font" }, { id: "c1", type: "css", media: "all" }, { id: "j2", type: "script" }])`, expected: { renderBlocking: ["j1", "c1", "j2"], parserBlocking: ["j1", "j2"] }, hidden: true },
      ],
      solution: `function classify(resources) {
  const isBlockingScript = (r) => r.type === "script" && !r.async && !r.defer && !r.module;
  const isBlockingCss = (r) => r.type === "css" && (r.media || "all") !== "print";
  return {
    renderBlocking: resources.filter((r) => isBlockingCss(r) || isBlockingScript(r)).map((r) => r.id),
    parserBlocking: resources.filter(isBlockingScript).map((r) => r.id),
  };
}`,
      explanation: "Stylesheets whose media query matches must be applied before first paint. Classic head scripts stop the parser, and because nothing after them is parsed (including the body), they also delay rendering. `async`, `defer` and module scripts download in parallel without stopping the parser. This mirrors what Lighthouse reports as render-blocking resources (real browsers evaluate the media query rather than checking for `print` only).",
    },
    {
      kind: "self-check",
      id: "optimise-head",
      title: "Optimise a slow head",
      difficulty: "hard",
      language: "html",
      prompt: `Rewrite this head to minimise time to first paint without changing behaviour. The carousel script is needed only after the DOM is parsed; analytics is independent; \`fonts.css\` loads a web font from \`https://fonts.example.com\`.

\`\`\`html
<head>
  <script src="/js/jquery.js"></script>
  <script src="/js/carousel.js"></script>
  <script src="https://analytics.example/a.js"></script>
  <link rel="stylesheet" href="/css/main.css">
  <link rel="stylesheet" href="/css/print.css">
  <link rel="stylesheet" href="https://fonts.example.com/fonts.css">
</head>
\`\`\``,
      requirements: ["No parser-blocking scripts", "Correct execution order for dependent scripts", "Fewer render-blocking requests and round trips"],
      hints: ["`defer` preserves order between deferred scripts; `async` does not.", "The print stylesheet needs `media=\"print\"`; the font origin benefits from `preconnect`."],
      checklist: [
        "jQuery and carousel use `defer` (in that order) so carousel still runs after jQuery",
        "Analytics uses `async`",
        "Stylesheets are listed before scripts and `print.css` has `media=\"print\"`",
        "A `<link rel=\"preconnect\">` to the font origin (with `crossorigin` for the font files' origin if different)",
        "You can explain which requests remain render-blocking (main.css, fonts.css) and why",
      ],
      solution: `<head>
  <link rel="preconnect" href="https://fonts.example.com">
  <link rel="stylesheet" href="/css/main.css">
  <link rel="stylesheet" href="https://fonts.example.com/fonts.css">
  <link rel="stylesheet" href="/css/print.css" media="print">
  <script src="/js/jquery.js" defer></script>
  <script src="/js/carousel.js" defer></script>
  <script src="https://analytics.example/a.js" async></script>
</head>`,
      explanation: "Deferred scripts download in parallel and execute in document order after parsing, so dependencies are preserved and the parser never stops. The print stylesheet no longer blocks screen rendering. Preconnect starts DNS/TCP/TLS to the font host early. Only `main.css` and `fonts.css` remain render-blocking; self-hosting the font CSS would remove another origin from the critical path.",
    },
  ],

  quiz: [
    {
      id: "q-render-tree",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these appear in the render tree? (Select all that apply)",
      options: ["An element with `visibility: hidden`", "An element with `display: none`", "A `::before` pseudo-element with content", "The `<head>` element"],
      answers: [0, 2],
      optionNotes: [null, "display:none elements generate no boxes.", null, "head is display:none by default."],
      explanation: "The render tree contains boxes. Visibility-hidden elements still occupy space; pseudo-elements generate boxes; display:none (including head) does not.",
    },
    {
      id: "q-css-blocking",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Why does a stylesheet in the head delay the execution of a classic script that follows it?",
      options: ["Browsers download only one file at a time", "The script might read computed styles, so it must wait for the CSSOM", "CSS files are executed like scripts", "It doesn't; they are independent"],
      answer: 1,
      explanation: "Scripts can query styles (`getComputedStyle`, `offsetWidth`), so the browser makes them wait until preceding stylesheets are applied.",
    },
    {
      id: "q-cheapest",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "Which property change is typically cheapest to animate?",
      options: ["`width`", "`margin-left`", "`transform`", "`box-shadow`"],
      answer: 2,
      optionNotes: ["Triggers layout.", "Triggers layout.", null, "Triggers paint every frame."],
      explanation: "`transform` (and `opacity`) can be handled by the compositor without layout or paint.",
    },
    {
      id: "q-thrash",
      format: "boolean",
      category: "bug",
      difficulty: "medium",
      prompt: "Reading `el.offsetHeight` immediately after setting `el.style.width` can force the browser to perform layout synchronously.",
      answer: true,
      explanation: "The browser must recalculate layout to return an accurate geometry value after a pending style change. In loops this is layout thrashing.",
    },
    {
      id: "q-media-print",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the attribute that makes this stylesheet non-render-blocking for screens: `<link rel=\"stylesheet\" href=\"print.css\" ___=\"print\">`",
      accepted: ["media"],
      explanation: "Stylesheets whose `media` does not match are still downloaded (at low priority) but do not block rendering.",
    },
  ],

  recap: [
    "Pipeline: DOM + CSSOM → render tree → layout → paint → composite.",
    "CSS is render-blocking; classic scripts are parser-blocking and wait for preceding CSS.",
    "The preload scanner fetches resources in markup early; CSS backgrounds, @import and JS-inserted resources are found late.",
    "Changes re-enter the pipeline at layout, paint or composite; transform/opacity are cheapest.",
    "Avoid layout thrashing by batching reads before writes.",
    "Shorten the CRP: fewer critical resources, fewer bytes, fewer sequential round trips.",
  ],

  flashcards: [
    { id: "fc-crp", kind: "definition", front: "What is the critical rendering path?", back: "The steps from HTML/CSS/JS to first pixels: DOM, CSSOM, render tree, layout, paint, composite." },
    { id: "fc-render-tree", kind: "concept", front: "DOM vs render tree?", back: "The render tree holds only nodes that generate boxes (no display:none, no head/script) plus pseudo-elements." },
    { id: "fc-compositor", kind: "concept", front: "Which properties can animate on the compositor only?", back: "`transform` and `opacity` (plus some filters), when the element is on its own layer." },
    { id: "fc-thrash", kind: "mistake", front: "What is layout thrashing?", back: "Alternating DOM writes and layout reads, forcing synchronous layout repeatedly in one frame." },
  ],

  references: [
    { label: "MDN: Critical rendering path", url: "https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/Critical_rendering_path" },
    { label: "web.dev: Understand the critical path", url: "https://web.dev/learn/performance/understanding-the-critical-path" },
    { label: "Chrome for Developers: RenderingNG architecture", url: "https://developer.chrome.com/docs/chromium/renderingng-architecture" },
    { label: "web.dev: Avoid large, complex layouts and layout thrashing", url: "https://web.dev/articles/avoid-large-complex-layouts-and-layout-thrashing" },
  ],
};

export default lesson;
