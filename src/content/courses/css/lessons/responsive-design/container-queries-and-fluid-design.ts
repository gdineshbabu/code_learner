import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "container-queries-and-fluid-design",
  title: "Container Queries, Fluid Design and Responsive Media",
  level: "advanced",
  minutes: 40,
  summary: "Make components respond to their own container with @container and cq units, build intrinsic layouts that need no breakpoints, and serve responsive images with srcset, sizes, aspect-ratio and object-fit.",
  objectives: [
    "Declare query containers with container-type and container-name and query them with @container",
    "Size things relative to a container with cqi, cqw and related units",
    "Build intrinsic, breakpoint-free layouts with auto-fit grids, flex-wrap and clamp()",
    "Serve correctly sized images with srcset/sizes and prevent layout shift with aspect-ratio and object-fit",
  ],
  keyConcepts: ["container-type: inline-size", "container-name", "@container", "cqi / cqw / cqh / cqmin", "Style queries", "Intrinsic layout", "Fluid typography", "srcset / sizes", "aspect-ratio / object-fit"],

  what: `**Container queries** let an element adapt to the size of a chosen ancestor (its *container*) rather than the viewport. You mark an element as a query container with \`container-type: inline-size\`, then write \`@container (width >= 30rem) { … }\` rules for its descendants. **Container query units** (\`cqi\`, \`cqw\`, \`cqh\`, \`cqb\`, \`cqmin\`, \`cqmax\`) size things as a percentage of that container.

**Fluid and intrinsic design** is the broader approach: let content, \`clamp()\`, \`min()\`, auto-fitting grids and wrapping flex rows decide the layout, so fewer breakpoints are needed at all. **Responsive media** completes the picture: images that download at the right resolution (\`srcset\`, \`sizes\`, \`<picture>\`) and keep their shape (\`aspect-ratio\`, \`object-fit\`).

Size container queries and cq units are Baseline since February 2023 in all major engines.`,

  why: `Media queries answer "how wide is the window?", but a card component does not know where it will be placed: the same card might sit in a 300px sidebar and a 900px main column on the same page. With media queries you end up writing context-specific overrides (\`.sidebar .card\`, \`.main .card\`) that break when the design changes. Container queries make components truly portable: they carry their own responsive rules.

Images are usually the heaviest bytes on a page. Sending a 2400px hero to a 375px phone wastes bandwidth and slows Largest Contentful Paint, while missing dimensions cause Cumulative Layout Shift as images load. Responsive images fix both Core Web Vitals.`,

  how: `Querying an element's size while its own descendants determine that size would be circular, so \`container-type\` applies **size containment**: \`inline-size\` means the container's width is computed *without* looking at its children (it gets its width from its parent, as block elements normally do). Layout can then compute the container's width first, evaluate the \`@container\` conditions, style the descendants and lay them out, with no loop. \`container-type: size\` contains both axes, so the container must get its height from outside (otherwise it collapses to 0).

An \`@container\` rule queries the **nearest ancestor** that is a size container (optionally filtered by name). It never queries the element itself, which is why you style the children of the container, not the container.

For images, the browser's preload scanner reads \`srcset\` and \`sizes\` before CSS and layout exist, computes the slot width from \`sizes\`, multiplies by the device pixel ratio and picks the smallest candidate that is large enough.`,

  subtopics: [
    {
      title: "Declaring containers and writing @container rules",
      body: `\`container-type\` values: \`inline-size\` (query width, the usual choice), \`size\` (query width and height; the container needs an explicit height), \`normal\` (not a size container, but can still be used for style queries). \`container-name\` gives it one or more names; the shorthand is \`container: card / inline-size\`.

\`@container card (width >= 30rem) { … }\` matches against the nearest ancestor named \`card\`; without a name it uses the nearest size container of any name. Conditions support the same range syntax and \`and\`/\`or\`/\`not\` as media queries, with features \`width\`, \`height\`, \`inline-size\`, \`block-size\`, \`aspect-ratio\` and \`orientation\`.

Because of containment, a container with \`container-type: inline-size\` must not rely on its content for its width: inside a flex row or as a float with \`width: auto\`, it may shrink to 0. Give it a width from the outside (block layout, a grid track, \`flex: 1\`).`,
      code: {
        language: "css",
        code: `.card-slot { container: card / inline-size; }

.card { display: grid; gap: 1rem; }
@container card (width >= 32rem) {
  .card { grid-template-columns: 12rem 1fr; }   /* image beside text */
}
@container card (width >= 50rem) {
  .card h2 { font-size: 1.75rem; }
}`,
      },
    },
    {
      title: "Container query units",
      body: `Inside a size container, \`1cqi\` is 1% of the container's inline size, \`1cqb\` 1% of its block size, \`cqw\`/\`cqh\` the physical equivalents, and \`cqmin\`/\`cqmax\` the smaller/larger. If no ancestor container exists, they fall back to the **small viewport** units (\`svw\`, \`svh\`).

They enable component-level fluid type: \`font-size: clamp(1rem, 0.5rem + 3cqi, 2rem)\` grows with the card, not the window. As with vw-based type, always keep a rem term so the text still responds to zoom.`,
    },
    {
      title: "Style queries: current status",
      body: `\`@container style(--variant: compact) { … }\` queries the **computed value of a custom property** on the container. Every element is a style container by default, so no \`container-type\` is needed. As of late 2025, style queries for custom properties ship in Chromium (since 111) and Safari (18), with Firefox support in progress, so treat them as progressive enhancement. Querying regular properties (e.g. \`style(display: flex)\`) is specified but not implemented anywhere.

They are useful for theming: a parent sets \`--theme: dark\` and descendants restyle without extra classes. Scroll-state queries (\`@container scroll-state(stuck: top)\`) are a newer Chromium-only addition for sticky headers.`,
    },
    {
      title: "Intrinsic layouts without breakpoints",
      body: `Many layouts can respond to available space with no queries at all:

- **Auto-fitting grid**: \`grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr))\` fits as many ≥16rem columns as possible; the inner \`min()\` prevents overflow on very narrow screens.
- **Wrapping flex "sidebar"**: a sidebar with \`flex: 1 1 15rem\` and main content with \`flex: 999 1 30rem\` sit side by side when there is room and stack when there is not.
- **Fluid spacing and type**: \`clamp()\` for font sizes and gaps (see *CSS Units*).
- **Measure**: \`width: min(100% - 2rem, 70ch)\` centres readable content at any size.

The rule of thumb: use intrinsic techniques first, container queries for component-level changes in structure, and media queries for page-level changes and user preferences.`,
      code: {
        language: "css",
        code: `.auto-grid {
  display: grid;
  gap: clamp(1rem, 3vw, 2rem);
  grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr));
}
.with-sidebar { display: flex; flex-wrap: wrap; gap: 1rem; }
.with-sidebar > aside { flex: 1 1 15rem; }
.with-sidebar > main  { flex: 999 1 30rem; min-width: 0; }`,
      },
    },
    {
      title: "Responsive images: srcset, sizes, picture, aspect-ratio, object-fit",
      body: `- **Resolution switching**: \`srcset="hero-480.webp 480w, hero-960.webp 960w, hero-1920.webp 1920w"\` lists candidates with their intrinsic widths; \`sizes="(width >= 64rem) 50vw, 100vw"\` tells the browser how wide the slot will be. On a 375px phone at 3× DPR the slot is 375px, so it needs 1125 device pixels and picks the 1920w file; on a 2× phone it picks 960w.
- **Art direction**: \`<picture>\` with \`<source media="…">\` swaps differently cropped images; \`<source type="image/avif">\` offers modern formats with fallbacks.
- **Preventing layout shift**: always set \`width\` and \`height\` attributes. Browsers map them to a default \`aspect-ratio\`, reserving space before the image loads. In CSS, \`img { max-width: 100%; height: auto; }\` keeps them fluid.
- **\`aspect-ratio: 16 / 9\`** sizes any box (videos, embeds, cards) without the old padding hack.
- **\`object-fit: cover | contain\`** controls how a replaced element's content fills its box; \`object-position\` picks the focal point.
- \`loading="lazy"\` for below-the-fold images, and \`fetchpriority="high"\` for the LCP image.`,
      code: {
        language: "html",
        code: `<img
  src="hero-960.webp"
  srcset="hero-480.webp 480w, hero-960.webp 960w, hero-1920.webp 1920w"
  sizes="(width >= 64rem) 50vw, 100vw"
  width="1920" height="1080"
  alt="Team collaborating around a whiteboard"
  fetchpriority="high">`,
      },
    },
  ],

  syntax: {
    body: "The container query and responsive media toolkit:",
    code: {
      language: "css",
      code: `/* 1. declare a container */
.sidebar, .main { container-type: inline-size; }
.product        { container: product / inline-size; }

/* 2. query it (nearest container, or by name) */
@container (width >= 28rem) { .card { flex-direction: row; } }
@container product (24rem <= width < 40rem) { .price { font-size: 1.5rem; } }

/* 3. size relative to it */
.card h3 { font-size: clamp(1rem, 0.75rem + 2cqi, 1.75rem); }

/* 4. style query (custom properties only) */
@container style(--tone: inverted) { .card { background: #0f172a; color: #fff; } }

/* 5. media */
img, video { max-width: 100%; height: auto; }
.thumb { aspect-ratio: 1; object-fit: cover; object-position: 50% 30%; }`,
    },
  },

  examples: [
    {
      id: "portable-card",
      title: "A card that adapts to its slot",
      level: "basic",
      language: "css",
      code: `.slot { container-type: inline-size; }

.card { display: flex; flex-direction: column; gap: 0.75rem; }
.card img { aspect-ratio: 4 / 3; object-fit: cover; width: 100%; }

@container (width >= 30rem) {
  .card { flex-direction: row; align-items: center; }
  .card img { width: 40%; }
}`,
      explanation: "Placed in a narrow sidebar slot the card stacks; placed in a wide main column it goes horizontal, on the same page at the same viewport width. The card's CSS never mentions where it lives.",
    },
    {
      id: "srcset-picker",
      title: "How the browser picks a srcset candidate",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const candidates = [480, 960, 1440, 1920]; // the "w" descriptors
function pick(slotCssPx, dpr) {
  const needed = slotCssPx * dpr;
  const fit = candidates.find((w) => w >= needed);
  return fit ?? candidates[candidates.length - 1];
}
// sizes="(width >= 64rem) 50vw, 100vw", 16px root → breakpoint 1024px
function slotWidth(viewport) {
  return viewport >= 1024 ? viewport * 0.5 : viewport;
}
for (const [vw, dpr] of [[375, 2], [375, 3], [1280, 1], [1440, 2]]) {
  const slot = slotWidth(vw);
  console.log(vw + "px @" + dpr + "x: slot " + slot + "px → " + pick(slot, dpr) + "w");
}`,
      expectedOutput: `375px @2x: slot 375px → 960w
375px @3x: slot 375px → 1440w
1280px @1x: slot 640px → 960w
1440px @2x: slot 720px → 1440w`,
      explanation: "The browser evaluates `sizes` to get the slot width in CSS px, multiplies by the device pixel ratio, and picks a candidate at least that wide. (The spec lets browsers choose differently, e.g. a cached larger image or a smaller one on slow connections, but this is the baseline behaviour.) Without `sizes`, the slot defaults to `100vw`, so desktop browsers download needlessly large images for half-width slots.",
    },
    {
      id: "cqi-type",
      title: "Computing container-relative font sizes",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// .card h3 { font-size: clamp(1rem, 0.75rem + 2cqi, 1.75rem); } with 16px root
function fontSize(containerInline) {
  const cqi = containerInline / 100;
  const preferred = 0.75 * 16 + 2 * cqi;
  return Math.max(16, Math.min(preferred, 28));
}
console.log("sidebar 280px:", fontSize(280) + "px");
console.log("main 640px:", fontSize(640) + "px");
console.log("hero 1200px:", fontSize(1200) + "px");`,
      expectedOutput: `sidebar 280px: 17.6px
main 640px: 24.8px
hero 1200px: 28px`,
      explanation: "The same component gets three heading sizes on one page because `cqi` is relative to each card's own container, not the viewport. The clamp keeps it within a readable range.",
    },
    {
      id: "product-grid-real",
      title: "Real-world: product listing with intrinsic grid, container queries and responsive images",
      level: "real-world",
      language: "css",
      code: `.products {
  display: grid;
  gap: 1.5rem;
  grid-template-columns: repeat(auto-fill, minmax(min(15rem, 100%), 1fr));
}
.products > li { container: product / inline-size; }

.product img {
  width: 100%;
  height: auto;
  aspect-ratio: 1;
  object-fit: cover;
  border-radius: 0.5rem;
}
.product .meta { display: grid; gap: 0.25rem; }

@container product (width >= 22rem) {
  .product .meta { grid-template-columns: 1fr auto; align-items: baseline; }
  .product .price { font-size: 1.25rem; }
}

/* HTML: <img srcset="p-320.avif 320w, p-640.avif 640w" sizes="(width >= 64rem) 25vw, (width >= 40rem) 50vw, 100vw"
          width="640" height="640" loading="lazy" alt="…"> */`,
      explanation: "The grid decides how many columns fit with no breakpoints. Each grid item is a named container, so the price layout adapts to the actual tile width, whatever the column count. Images are square with `object-fit: cover`, carry width/height to reserve space (no CLS), lazy-load, and use `sizes` that approximates the tile width at each layout.",
    },
  ],

  visualization: {
    id: "css-grid",
    caption: "Change the number of columns and track sizes to see how an auto-fitting grid redistributes items as the container narrows. This is the intrinsic layout technique that removes many breakpoints; container queries then adapt what each item looks like inside its track.",
  },

  internals: `### Containment breaks the cycle

Without containment, a container query could change a child's size, which changes the container's size, which flips the query again: an infinite loop. \`container-type: inline-size\` applies \`contain: inline-size layout style\`: the container's inline size is computed as if it had no content, layout inside it cannot affect the outside, and counters/quotes are scoped. The engine lays out the container, evaluates its queries, then restyles and lays out descendants in a second pass. Nested containers repeat this top-down.

### Cost

Each container adds a style-and-layout pass for its subtree when its size changes, so declare containers on component wrappers, not on every element. Resizing a container only invalidates rules inside its \`@container\` blocks, which is more targeted than a viewport-wide media query change.

### Image selection and the preload scanner

\`sizes\` exists because the preload scanner fetches images before CSS is parsed and layout has run; it cannot know the slot width. That is why \`sizes\` uses media conditions and viewport units, and why \`sizes="auto"\` (Chromium 126+) only works with \`loading="lazy"\`: lazy images wait for layout anyway, so the browser can use the real slot width.

### Width/height attributes and aspect-ratio

The UA stylesheet maps \`width\`/\`height\` attributes on \`img\` to \`aspect-ratio: auto W / H\`. With \`height: auto\` in CSS, the box gets a correct height from its width before the image bytes arrive, eliminating layout shift. Once the image loads, \`auto\` lets the image's natural ratio take over.`,

  mistakes: [
    {
      title: "Querying the container itself",
      explanation: "`@container` rules match descendants of a container. A rule that targets the container element queries its *own* ancestor container, which may not exist.",
      wrong: { language: "css", code: `.card { container-type: inline-size; }\n@container (width >= 30rem) { .card { flex-direction: row; } }` },
      right: { language: "css", code: `.card { container-type: inline-size; }\n@container (width >= 30rem) { .card__inner { flex-direction: row; } }` },
    },
    {
      title: "Container collapsing to zero width",
      explanation: "With inline-size containment, an element whose width comes from its content (a flex item with `flex: none`, an inline-block, an absolutely positioned box) shrinks to 0.",
      wrong: { language: "css", code: `.toolbar { display: flex; }\n.toolbar > .search { container-type: inline-size; } /* 0px wide */` },
      right: { language: "css", code: `.toolbar { display: flex; }\n.toolbar > .search { container-type: inline-size; flex: 1; }` },
    },
    {
      title: "Using container-type: size without a height",
      explanation: "`size` contains both axes, so the container ignores its content's height and becomes 0px tall unless given a height.",
      wrong: { language: "css", code: `.panel { container-type: size; }` },
      right: { language: "css", code: `.panel { container-type: inline-size; } /* or give it a height */` },
    },
    {
      title: "srcset without sizes",
      explanation: "With `w` descriptors and no `sizes`, the browser assumes the image fills the viewport and downloads a much larger file than a half-width slot needs.",
      wrong: { language: "html", code: `<img srcset="a-480.jpg 480w, a-1920.jpg 1920w" src="a-480.jpg" alt="">` },
      right: { language: "html", code: `<img srcset="a-480.jpg 480w, a-1920.jpg 1920w" sizes="(width >= 64rem) 33vw, 100vw" src="a-480.jpg" width="1920" height="1280" alt="">` },
    },
  ],

  bestPractices: [
    "Reach for intrinsic layouts (auto-fit grids, flex-wrap, clamp) first; add queries only for structural changes.",
    "Use container queries for components and media queries for page layout and user preferences.",
    "Declare `container-type: inline-size` on a wrapper and style its children.",
    "Name containers (`container: card / inline-size`) when components nest, to avoid matching the wrong ancestor.",
    "Include a rem term in clamp() with cqi or vw so text still scales with zoom.",
    "Always set width and height on images and videos; use `aspect-ratio` for other embeds.",
    "Provide `srcset` + `sizes` for content images, modern formats via `<picture>`, `loading=\"lazy\"` below the fold and `fetchpriority=\"high\"` on the LCP image.",
  ],

  interview: [
    {
      question: "When would you use a container query instead of a media query?",
      answer: "When a component's layout should depend on the space it is given rather than the viewport, e.g. a card used in both a sidebar and a main column. Media queries remain the right tool for page-level layout and for user/environment features like colour scheme or reduced motion, which containers do not have.",
      level: "intermediate",
    },
    {
      question: "Why does `container-type` require containment?",
      answer: "To avoid a cycle: if the container's size depended on children whose styles depend on the container's size, the result could oscillate. Inline-size containment makes the container's width independent of its content, so the browser can size the container, evaluate the query, then style and lay out descendants.",
      level: "advanced",
    },
    {
      question: "Explain `srcset` and `sizes`.",
      answer: "`srcset` lists image candidates with intrinsic widths (`960w`) or density descriptors (`2x`). `sizes` lists media conditions with the slot width the image will occupy. The browser computes slot width × device pixel ratio and picks an appropriate candidate before layout runs, which is why the information must be in HTML.",
      level: "intermediate",
    },
    {
      question: "How do you prevent images from causing layout shift?",
      answer: "Set `width` and `height` attributes (the browser derives an aspect ratio and reserves space) and use `height: auto` with `max-width: 100%` in CSS, or set `aspect-ratio` explicitly for boxes like video embeds.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "nearest-container",
      title: "Find the container an @container rule queries",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`queryContainer(ancestors, name)\`.

\`ancestors\` is the list of the element's ancestors from **nearest to farthest**. Each is \`{ id, containerType, containerNames }\` where \`containerType\` is \`"normal"\`, \`"inline-size"\` or \`"size"\` and \`containerNames\` is an array of strings.

Return the \`id\` of the ancestor a size query (\`@container [name] (width …)\`) would match: the nearest ancestor whose type is \`inline-size\` or \`size\` and, when \`name\` is given, whose names include it. Return \`null\` if none.`,
      requirements: ["Skip non-size containers", "Filter by name when provided", "Return the nearest match or null"],
      input: `queryContainer([{ id: "a", containerType: "normal", containerNames: [] }, { id: "b", containerType: "inline-size", containerNames: ["card"] }], undefined)`,
      expectedOutput: `"b"`,
      starter: `function queryContainer(ancestors, name) {
  return ancestors.length ? ancestors[0].id : null;
}
`,
      hints: [
        "Use `Array.prototype.find`.",
        "A candidate needs `containerType !== \"normal\"`, and if `name` is truthy, `containerNames.includes(name)`.",
      ],
      tests: [
        { description: "skips normal ancestors", call: `queryContainer([{ id: "a", containerType: "normal", containerNames: [] }, { id: "b", containerType: "inline-size", containerNames: ["card"] }], undefined)`, expected: "b" },
        { description: "filters by name", call: `queryContainer([{ id: "x", containerType: "inline-size", containerNames: ["inner"] }, { id: "y", containerType: "size", containerNames: ["layout", "card"] }], "card")`, expected: "y" },
        { description: "no container gives null", call: `queryContainer([{ id: "a", containerType: "normal", containerNames: ["card"] }], "card")`, expected: null, hidden: true },
        { description: "empty ancestor list", call: `queryContainer([], undefined)`, expected: null, hidden: true },
      ],
      solution: `function queryContainer(ancestors, name) {
  const match = ancestors.find(
    (a) => a.containerType !== "normal" && (!name || a.containerNames.includes(name))
  );
  return match ? match.id : null;
}`,
      explanation: "Size queries look up the ancestor chain for the nearest size container, optionally filtered by name. A named element with `container-type: normal` is only a style container, so it is skipped for size queries. When nothing matches, the rule simply does not apply (and cq units fall back to small viewport units).",
    },
    {
      kind: "self-check",
      id: "responsive-media-object",
      title: "Build a portable media-object component",
      difficulty: "hard",
      language: "css",
      prompt: "Build an article teaser (image, title, excerpt, meta) that is used in three places: a 280px sidebar, a two-column grid on the home page, and full width at the top of the page. It must stack below 26rem of available width, put the image on the left from 26rem, and enlarge the title from 45rem, without any media queries. Images must not cause layout shift and must not distort. Also write the `<img>` markup for a teaser image that is 100vw on phones and about 33vw on desktops (64rem and wider).",
      requirements: ["Use a named container", "Use cqi for the title size", "No @media rules", "Responsive img markup with srcset and sizes"],
      hints: ["Wrap the teaser in an element with `container: teaser / inline-size`.", "`object-fit: cover` with `aspect-ratio` keeps images undistorted at any width."],
      checklist: [
        "A wrapper declares `container: teaser / inline-size` (or container-type + container-name)",
        "Two `@container teaser` rules at 26rem and 45rem; no `@media` rules",
        "Title uses `clamp()` with a rem term and a cqi term",
        "Image has `aspect-ratio`, `object-fit: cover`, `width: 100%` (or a set width) and `height: auto`/fixed ratio",
        "`<img>` has width, height, alt, srcset with w descriptors and `sizes=\"(width >= 64rem) 33vw, 100vw\"`",
      ],
      solution: `.teaser-wrap { container: teaser / inline-size; }

.teaser { display: grid; gap: 0.75rem; }
.teaser img {
  width: 100%;
  height: auto;
  aspect-ratio: 3 / 2;
  object-fit: cover;
  border-radius: 0.5rem;
}
.teaser h3 {
  font-size: clamp(1.1rem, 0.8rem + 1.5cqi, 2rem);
  line-height: 1.2;
}

@container teaser (width >= 26rem) {
  .teaser { grid-template-columns: 40% 1fr; align-items: start; }
}
@container teaser (width >= 45rem) {
  .teaser { grid-template-columns: 1fr 1fr; gap: 1.5rem; }
  .teaser h3 { font-size: clamp(1.5rem, 1rem + 2cqi, 2.5rem); }
}

/*
<div class="teaser-wrap">
  <article class="teaser">
    <img src="t-640.webp"
         srcset="t-320.webp 320w, t-640.webp 640w, t-1280.webp 1280w"
         sizes="(width >= 64rem) 33vw, 100vw"
         width="1280" height="853" loading="lazy" alt="Diagram of the new build pipeline">
    <div><h3>…</h3><p>…</p></div>
  </article>
</div>
*/`,
      explanation: "The component's behaviour depends only on its container, so it can be dropped anywhere. cqi-based title sizes give proportional typography across contexts; the rem term keeps zoom working. The image reserves space through width/height and aspect-ratio, and object-fit prevents distortion when the ratio changes.",
    },
  ],

  quiz: [
    {
      id: "q-container-type",
      format: "single",
      category: "completion",
      difficulty: "easy",
      prompt: "Which declaration makes `.slot` a container that `@container (width >= 30rem)` can query?",
      options: ["`display: container`", "`container-type: inline-size`", "`contain: paint`", "`position: relative`"],
      answer: 1,
      explanation: "`container-type: inline-size` (or `size`) creates a size query container.",
    },
    {
      id: "q-cqi-fallback",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "What does `5cqi` resolve against when no ancestor is a size container?",
      options: ["0", "The small viewport (like 5svi)", "The parent element's width", "The declaration is invalid"],
      answer: 1,
      explanation: "Container query units fall back to small viewport units when there is no eligible container.",
    },
    {
      id: "q-sizes",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A gallery shows images at one-third of the page width on desktop, but Lighthouse reports desktop browsers download 1920px files. The `<img>` has `srcset` with 480w/960w/1920w. What is missing?",
      options: ["`loading=\"lazy\"`", "A `sizes` attribute", "`object-fit: cover`", "`decoding=\"async\"`"],
      answer: 1,
      explanation: "Without `sizes`, the browser assumes `100vw` and picks a large candidate.",
    },
    {
      id: "q-style-queries",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Style queries need `container-type: inline-size` on the ancestor before `@container style(--x: y)` works.",
      answer: false,
      explanation: "Every element is a style container by default; `container-type` is only needed for size queries.",
    },
    {
      id: "q-collapse-bug",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "A `.search` flex item with `flex: none` and `container-type: inline-size` renders 0px wide. Why?",
      options: ["Flex items cannot be containers", "Inline-size containment ignores content, and flex: none sizes the item from its content", "cq units are not supported in flex", "Containers need display: block"],
      answer: 1,
      explanation: "Containment computes the inline size as if empty. Give it a width from outside, e.g. `flex: 1`.",
    },
  ],

  recap: [
    "`container-type: inline-size` + `@container (…)` lets descendants respond to the container's width.",
    "Name containers to target a specific ancestor; @container never queries the element itself.",
    "cqi/cqw/cqh/cqmin/cqmax size relative to the container and fall back to small viewport units.",
    "Style queries test custom properties; they are progressive enhancement (not yet in Firefox).",
    "Intrinsic layouts (auto-fit minmax, flex-wrap, clamp) remove many breakpoints.",
    "srcset + sizes choose the right image size; width/height + aspect-ratio prevent layout shift; object-fit avoids distortion.",
  ],

  flashcards: [
    { id: "fc-container-shorthand", kind: "syntax", front: "Shorthand to name a container `card` and make it an inline-size container?", back: "`container: card / inline-size;`" },
    { id: "fc-containment", kind: "concept", front: "Why does a size container need containment?", back: "So its size does not depend on its content, avoiding a cycle with the query results." },
    { id: "fc-auto-fit", kind: "syntax", front: "Breakpoint-free responsive grid columns?", back: "`repeat(auto-fit, minmax(min(16rem, 100%), 1fr))`" },
    { id: "fc-sizes", kind: "mistake", front: "srcset with w descriptors but no sizes downloads…", back: "Images sized for 100vw, usually far too large for narrower slots." },
  ],

  references: [
    { label: "MDN: CSS container queries", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_containment/Container_queries" },
    { label: "MDN: Responsive images", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Guides/Responsive_images" },
    { label: "MDN: aspect-ratio", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/aspect-ratio" },
    { label: "W3C: CSS Containment Level 3", url: "https://www.w3.org/TR/css-contain-3/" },
  ],
};

export default lesson;
