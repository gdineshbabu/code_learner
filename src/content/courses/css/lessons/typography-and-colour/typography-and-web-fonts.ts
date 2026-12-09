import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "typography-and-web-fonts",
  title: "Typography and Web Fonts",
  level: "intermediate",
  minutes: 40,
  summary: "Build readable, fast-loading text: font stacks, @font-face and font-display, variable fonts, type scales with rem and clamp(), line-height, measure, and OpenType features.",
  objectives: [
    "Write robust font-family stacks and load custom fonts with @font-face, woff2 and font-display",
    "Use variable fonts through font-weight ranges and registered axes instead of many static files",
    "Build a modular, fluid type scale with rem and clamp()",
    "Control readability with line-height, measure (ch), letter-spacing, text-wrap and OpenType features",
  ],
  keyConcepts: ["font-family stack", "@font-face", "font-display: swap", "Variable fonts", "Type scale", "clamp() fluid type", "line-height and measure", "text-wrap: balance / pretty", "font-variant-numeric"],

  what: `**Typography in CSS** is the set of properties that decide which font is used and how text is laid out: \`font-family\`, \`font-size\`, \`font-weight\`, \`font-style\`, \`line-height\`, \`letter-spacing\`, \`text-wrap\` and the OpenType feature controls. **Web fonts** are font files the browser downloads, declared with an \`@font-face\` rule and then referenced by name in \`font-family\`.

Most of these properties **inherit** (see the previous module), so a well-designed type system is a handful of rules on \`body\` and headings, plus a scale of sizes that every component reuses.`,

  why: `Text is most of what users read on the web, and small typographic choices decide whether a page feels effortless or tiring. Too-long lines, cramped line-height and tiny sizes cut reading speed and break accessibility (WCAG 1.4.12 requires text to survive increased spacing; 1.4.4 requires zooming to 200%).

Web fonts also have a real performance cost: each file is a network request on the critical path, and a badly configured font causes **invisible text (FOIT)** or a **layout shift (CLS)** when it swaps in. Getting \`font-display\`, \`woff2\`, subsetting and preloading right is part of Core Web Vitals work, not decoration.`,

  how: `When the browser lays out text it walks the \`font-family\` list **per character**: for each glyph it uses the first family that is available *and* contains that glyph, falling back down the list (this is why emoji and CJK text still render with a Latin web font).

A family named in \`@font-face\` is only **downloaded when a rendered element actually needs it**. While it downloads, \`font-display\` decides what happens: block (invisible text for up to ~3s), swap (show the fallback immediately, swap when loaded), fallback or optional (short block, then give up for this page view).

Sizes go through the value pipeline: \`rem\` resolves against the root font size (16px by default, *changed by the user's browser setting*), \`em\` against the parent, and \`clamp(min, preferred, max)\` picks a viewport-dependent size between two limits.`,

  subtopics: [
    {
      title: "Font stacks and system-ui",
      body: `A **font stack** lists families in priority order and must end in a **generic family** (\`serif\`, \`sans-serif\`, \`monospace\`, \`system-ui\`, \`ui-monospace\`, \`cursive\`…). Generic names are keywords, so never quote them: \`"sans-serif"\` in quotes looks for a font literally named sans-serif.

\`system-ui\` uses the operating system's interface font (San Francisco on Apple platforms, Segoe UI on Windows, Roboto or Noto on Android), costs zero bytes, and matches native apps. \`ui-monospace\` does the same for code (SF Mono, Cascadia).`,
      code: {
        language: "css",
        code: `:root {
  --font-sans: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  --font-mono: ui-monospace, "Cascadia Code", "SF Mono", Menlo, Consolas, monospace;
}
body { font-family: var(--font-sans); }
code, kbd, pre { font-family: var(--font-mono); }`,
      },
    },
    {
      title: "@font-face, woff2, font-display and preload",
      body: `\`@font-face\` maps a family name to a file. Serve **woff2** only (Brotli-compressed, supported by every current browser); older formats are no longer needed. Declare \`font-weight\`/\`font-style\` so the browser picks the right file instead of synthesising fake bold or italic.

\`font-display: swap\` shows text immediately in a fallback and swaps when the font arrives, which is good for body text. \`optional\` uses the web font only if it is already cached or arrives almost instantly, giving zero layout shift. \`unicode-range\` splits a font into subsets so a Latin page never downloads Cyrillic glyphs.

Because fonts are discovered late (only after CSS is parsed and the element is styled), preload the one or two critical files: \`<link rel="preload" href="/fonts/inter.woff2" as="font" type="font/woff2" crossorigin>\`. The \`crossorigin\` attribute is required even for same-origin fonts, because fonts are always fetched in CORS mode.

To reduce the shift when a swap happens, tune the fallback with \`size-adjust\`, \`ascent-override\` and \`descent-override\` in a second \`@font-face\` that wraps a local font (frameworks such as Next.js \`next/font\` generate this automatically).`,
      code: {
        language: "css",
        code: `@font-face {
  font-family: "Inter";
  src: url("/fonts/inter-latin.woff2") format("woff2");
  font-weight: 100 900;          /* variable font: one file, a weight range */
  font-style: normal;
  font-display: swap;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+2000-206F;
}

/* Metric-matched fallback: reduces CLS when Inter swaps in */
@font-face {
  font-family: "Inter Fallback";
  src: local("Arial");
  size-adjust: 107%;
  ascent-override: 90%;
}
body { font-family: "Inter", "Inter Fallback", sans-serif; }`,
      },
    },
    {
      title: "Variable fonts",
      body: `A **variable font** stores continuous design axes in one file. Registered axes map to normal properties: \`wght\` → \`font-weight\` (any number 1–1000, e.g. 650), \`wdth\` → \`font-stretch\`, \`slnt\`/\`ital\` → \`font-style\`, \`opsz\` → \`font-optical-sizing\` (on by default). Custom axes (four uppercase letters, e.g. \`GRAD\`) are only reachable through \`font-variation-settings\`.

Prefer the high-level properties: \`font-variation-settings\` is **not** composable (setting it on a child replaces every axis the parent set) and it overrides \`font-weight\` for that axis, which breaks \`<strong>\` and \`:hover\` weight changes. One variable file usually replaces four to eight static files and can be smaller than two of them.`,
      code: {
        language: "css",
        code: `h1 { font-weight: 750; }                 /* any value in the declared range */
.condensed { font-stretch: 85%; }         /* wdth axis */
.label {
  --grade: 50;
  font-variation-settings: "GRAD" var(--grade); /* custom axis only */
}`,
      },
    },
    {
      title: "Type scales, rem and fluid sizes with clamp()",
      body: `A **type scale** multiplies a base size by a fixed ratio (1.2 minor third, 1.25 major third, 1.333 perfect fourth), giving a small set of harmonious sizes. Express sizes in **rem** so they respect the user's default font size; px sizes ignore that accessibility setting.

**Fluid type** grows with the viewport between limits: \`font-size: clamp(1rem, 0.6667rem + 1.6667vw, 2rem)\` is 16px at a 320px viewport and 32px at 1280px. Always include a \`rem\` term in the preferred value; pure \`vw\` text does not scale with browser zoom, which fails WCAG 1.4.4.`,
    },
    {
      title: "Line-height, measure, letter-spacing and text-wrap",
      body: `- **line-height**: use unitless values (1.5–1.7 for body, 1.1–1.25 for large headings) so they inherit as a factor.
- **Measure** (line length): 45–75 characters is comfortable. The \`ch\` unit is the width of "0" in the current font, so \`max-inline-size: 65ch\` approximates it.
- **letter-spacing**: add slight positive tracking to small uppercase labels (\`0.05em\`), slight negative tracking to very large headings. Use \`em\` so it scales with the size.
- **text-wrap: balance** evens out line lengths for short blocks such as headings (browsers limit it to a few lines for performance). **text-wrap: pretty** avoids a single orphaned word on the last line of paragraphs. Both are progressive enhancements: unsupported browsers just wrap normally.
- **hyphens: auto** needs a correct \`lang\` attribute on the element or an ancestor.`,
      code: {
        language: "css",
        code: `body { line-height: 1.6; }
.prose { max-inline-size: 65ch; }
h1, h2, h3 { line-height: 1.15; text-wrap: balance; }
p { text-wrap: pretty; }
.eyebrow { text-transform: uppercase; letter-spacing: 0.08em; font-size: 0.75rem; }`,
      },
    },
    {
      title: "OpenType features: font-variant-numeric and font-feature-settings",
      body: `Fonts carry optional features that CSS exposes through high-level properties: \`font-variant-numeric: tabular-nums\` (equal-width digits, so numbers in tables and counters do not jiggle), \`slashed-zero\`, \`oldstyle-nums\`, \`diagonal-fractions\`; \`font-variant-caps: small-caps\`; \`font-variant-ligatures\`. Like \`font-variation-settings\`, the low-level \`font-feature-settings: "tnum" 1\` is not composable, so use it only for features without a high-level property (stylistic sets such as \`"ss01"\`). A feature only works if the font actually contains it.`,
      code: {
        language: "css",
        code: `.price, td.numeric, .timer { font-variant-numeric: tabular-nums; }
.code-id { font-variant-numeric: slashed-zero; }
.brand { font-feature-settings: "ss01" 1; } /* stylistic set: no high-level property */`,
      },
    },
  ],

  syntax: {
    body: "A complete, inheritance-friendly type system:",
    code: {
      language: "css",
      code: `@font-face {
  font-family: "Inter";
  src: url("/fonts/inter.woff2") format("woff2");
  font-weight: 100 900;
  font-display: swap;
}

:root {
  --step--1: 0.8rem;
  --step-0: 1rem;
  --step-1: 1.25rem;
  --step-2: clamp(1.4rem, 1.2rem + 1vw, 1.95rem);
  --step-3: clamp(1.75rem, 1.4rem + 1.75vw, 2.45rem);
}

body {
  font-family: "Inter", system-ui, sans-serif;
  font-size: var(--step-0);
  line-height: 1.6;
}
h1 { font-size: var(--step-3); line-height: 1.1; font-weight: 750; text-wrap: balance; }
h2 { font-size: var(--step-2); line-height: 1.2; text-wrap: balance; }
small { font-size: var(--step--1); }
.prose { max-inline-size: 65ch; }
.prose p { text-wrap: pretty; }`,
    },
  },

  examples: [
    {
      id: "type-scale",
      title: "Generating a modular type scale",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const base = 16;
const ratio = 1.25; // "major third"
const names = ["sm", "base", "lg", "xl", "2xl", "3xl"];
names.forEach((name, i) => {
  const px = base * ratio ** (i - 1);
  console.log(name.padEnd(5), (px / 16).toFixed(3) + "rem", "=", px.toFixed(1) + "px");
});`,
      expectedOutput: `sm    0.800rem = 12.8px
base  1.000rem = 16.0px
lg    1.250rem = 20.0px
xl    1.563rem = 25.0px
2xl   1.953rem = 31.3px
3xl   2.441rem = 39.1px`,
      explanation: "Each step is the previous one times the ratio. Design tools and libraries such as Utopia generate exactly these numbers; you then store them as custom properties in rem so they follow the user's font-size preference.",
    },
    {
      id: "fluid-clamp",
      title: "How clamp() produces fluid type",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// font-size: clamp(1rem, 0.6667rem + 1.6667vw, 2rem)
function fluidSize(viewportPx) {
  const preferred = 0.6667 * 16 + (1.6667 / 100) * viewportPx;
  const clamped = Math.min(Math.max(preferred, 16), 32);
  return Math.round(clamped * 10) / 10;
}
for (const vw of [320, 800, 1280, 1920]) {
  console.log(vw + "px viewport →", fluidSize(vw) + "px");
}`,
      expectedOutput: `320px viewport → 16px
800px viewport → 24px
1280px viewport → 32px
1920px viewport → 32px`,
      explanation: "The preferred value is a straight line (intercept in rem + slope in vw) between two points: 16px at 320px wide and 32px at 1280px wide. `clamp()` stops it below the minimum and above the maximum. Because the intercept is in rem, zooming still enlarges the text.",
    },
    {
      id: "font-face-variable",
      title: "Loading a variable font without layout shift",
      level: "advanced",
      language: "html",
      code: `<head>
  <link rel="preload" href="/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin>
  <style>
    @font-face {
      font-family: "Inter";
      src: url("/fonts/inter-latin.woff2") format("woff2");
      font-weight: 100 900;
      font-display: optional;
    }
    body { font-family: "Inter", system-ui, sans-serif; }
    strong { font-weight: 650; }
  </style>
</head>`,
      explanation: "One variable file covers every weight. Preloading starts the download in parallel with CSS instead of after layout. `font-display: optional` means that if the font is not ready in roughly 100ms, this page view keeps the system font (no shift); the file still lands in the cache, so the next navigation uses Inter.",
    },
    {
      id: "readable-article",
      title: "Real-world: a readable article and data table",
      level: "real-world",
      language: "css",
      code: `.article {
  max-inline-size: 68ch;
  margin-inline: auto;
  font-size: clamp(1.0625rem, 1rem + 0.3vw, 1.25rem);
  line-height: 1.65;
  hyphens: auto;               /* requires <html lang="en"> */
}
.article h1 { font-size: clamp(2rem, 1.5rem + 2.5vw, 3.25rem); line-height: 1.1; letter-spacing: -0.02em; text-wrap: balance; }
.article p  { text-wrap: pretty; margin-block: 0 1em; }
.article .caption { font-size: 0.875rem; color: #475569; }

.stats td { font-variant-numeric: tabular-nums; text-align: end; }`,
      explanation: "The measure is capped in `ch`, body text grows slightly with the viewport, headings use tighter line-height and negative tracking at large sizes, and numbers in the table use tabular figures so columns line up.",
    },
  ],

  internals: `### Font matching and fallback

For each run of text the browser performs **font matching** (CSS Fonts Level 4): it filters the faces of the first available family by \`font-stretch\`, then \`font-style\`, then \`font-weight\`, picking the closest face, then checks per character whether that face has a glyph. If not, it tries the next family, and finally a system fallback font. If no bold face exists, the browser **synthesises** bold by smearing outlines (controllable with \`font-synthesis\`).

### Loading lifecycle

An \`@font-face\` rule is lazy. The font is requested only when style recalculation finds a rendered element whose text needs that face. The **font-display timeline** then has three periods: *block* (invisible fallback), *swap* (fallback visible, swap allowed) and *failure* (keep the fallback). \`swap\` has a tiny block and infinite swap period; \`optional\` has about 100ms of block and no swap period. A swap triggers re-layout of every affected text node, which is the layout shift you see.

### Shaping

After a face is chosen, a shaping engine (HarfBuzz in Chrome, Firefox and Android) turns characters into positioned glyphs, applying kerning, ligatures and the OpenType features you enabled. Line breaking then runs; \`text-wrap: balance\` re-runs it to find the narrowest width that keeps the same line count, which is why browsers cap it to short blocks.`,

  mistakes: [
    {
      title: "Quoting generic family names",
      explanation: "Generic families are keywords. In quotes they are treated as a font literally named that, so the fallback never applies.",
      wrong: { language: "css", code: `body { font-family: "Inter", "sans-serif"; }` },
      right: { language: "css", code: `body { font-family: "Inter", sans-serif; }` },
    },
    {
      title: "Using font-variation-settings for weight",
      explanation: "It overrides `font-weight` for the `wght` axis and is not composable, so `<strong>` and hover states stop changing weight.",
      wrong: { language: "css", code: `body { font-variation-settings: "wght" 400; }\nstrong { font-weight: 700; } /* has no effect */` },
      right: { language: "css", code: `body { font-weight: 400; }\nstrong { font-weight: 700; }` },
    },
    {
      title: "Viewport-only font sizes",
      explanation: "Text sized purely in `vw` ignores browser zoom and the user's default font size, failing WCAG 1.4.4.",
      wrong: { language: "css", code: `h1 { font-size: 5vw; }` },
      right: { language: "css", code: `h1 { font-size: clamp(2rem, 1.5rem + 2.5vw, 3.5rem); }` },
    },
    {
      title: "Preloading fonts without crossorigin",
      explanation: "Fonts are fetched in CORS mode. A preload without `crossorigin` does not match the real request, so the font downloads twice.",
      wrong: { language: "html", code: `<link rel="preload" href="/fonts/inter.woff2" as="font">` },
      right: { language: "html", code: `<link rel="preload" href="/fonts/inter.woff2" as="font" type="font/woff2" crossorigin>` },
    },
  ],

  bestPractices: [
    "Always end a font stack with a generic family; consider `system-ui` when brand fonts are not required.",
    "Serve only woff2, subset with `unicode-range`, and preload at most the one or two fonts used above the fold.",
    "Choose `font-display: swap` for body text and `optional` when zero layout shift matters more than the brand font on first view.",
    "Size text in rem (and clamp() with a rem term), never in px or pure vw.",
    "Keep line-height unitless and paragraphs around 45–75ch.",
    "Prefer high-level properties (`font-weight`, `font-variant-numeric`) over `font-variation-settings`/`font-feature-settings`.",
  ],

  interview: [
    {
      question: "What does `font-display` control, and which value would you pick for body text?",
      answer: "It controls what the browser shows while a web font downloads, through the block, swap and failure periods. `block` hides text for up to about 3s, `swap` shows a fallback immediately and swaps later, `fallback` gives a short block and a limited swap window, `optional` uses the font only if it arrives almost immediately. For body text `swap` (with a metric-adjusted fallback) keeps content readable; `optional` is best when avoiding layout shift is the priority.",
      level: "intermediate",
    },
    {
      question: "Why use rem rather than px for font sizes?",
      answer: "rem resolves against the root font size, which follows the user's browser font-size setting. px ignores that setting, so users who need larger text do not get it (zoom still works, but the preference does not). rem also avoids the compounding of nested em values.",
      level: "beginner",
    },
    {
      question: "What are the benefits and pitfalls of variable fonts?",
      answer: "One file covers a continuous range of weights, widths or other axes, reducing requests and often total bytes, and allows intermediate values such as 650. Pitfalls: you must declare the range in `@font-face` (`font-weight: 100 900`) or the browser treats it as a single weight, the file can be larger than one static weight if you only need one, and using `font-variation-settings` for registered axes breaks inheritance of `font-weight`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "fluid-clamp-generator",
      title: "Generate a fluid clamp() value",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`fluidClamp(minPx, maxPx, minViewport, maxViewport)\` returning a CSS \`clamp()\` string so that the font size is \`minPx\` at \`minViewport\` and \`maxPx\` at \`maxViewport\` (all in px, root font size 16px).

Format: \`clamp(<min>rem, <intercept>rem + <slope>vw, <max>rem)\` where the slope is \`(maxPx - minPx) / (maxViewport - minViewport) * 100\` (in vw), the intercept is \`minPx - slopePerPx * minViewport\` converted to rem, and every number is rounded to 4 decimal places with trailing zeros removed (use \`Number(x.toFixed(4))\`).`,
      requirements: ["Compute slope and intercept from the two points", "Convert px to rem by dividing by 16", "Round with Number(x.toFixed(4))"],
      input: `fluidClamp(16, 32, 320, 1280)`,
      expectedOutput: `"clamp(1rem, 0.6667rem + 1.6667vw, 2rem)"`,
      starter: `function fluidClamp(minPx, maxPx, minViewport, maxViewport) {
  return \`clamp(\${minPx}px, \${minPx}px, \${maxPx}px)\`;
}
`,
      hints: [
        "Slope per pixel of viewport: (maxPx - minPx) / (maxViewport - minViewport).",
        "Intercept in px: minPx - slope * minViewport. Divide by 16 for rem.",
        "vw is 1% of the viewport, so the vw coefficient is slope * 100.",
      ],
      tests: [
        { description: "16px→32px between 320 and 1280", call: `fluidClamp(16, 32, 320, 1280)`, expected: "clamp(1rem, 0.6667rem + 1.6667vw, 2rem)" },
        { description: "18px→24px between 400 and 1000", call: `fluidClamp(18, 24, 400, 1000)`, expected: "clamp(1.125rem, 0.875rem + 1vw, 1.5rem)" },
        { description: "large heading", call: `fluidClamp(32, 56, 360, 1440)`, expected: "clamp(2rem, 1.5rem + 2.2222vw, 3.5rem)", hidden: true },
      ],
      solution: `function fluidClamp(minPx, maxPx, minViewport, maxViewport) {
  const r = (x) => Number(x.toFixed(4));
  const slope = (maxPx - minPx) / (maxViewport - minViewport);
  const interceptPx = minPx - slope * minViewport;
  return \`clamp(\${r(minPx / 16)}rem, \${r(interceptPx / 16)}rem + \${r(slope * 100)}vw, \${r(maxPx / 16)}rem)\`;
}`,
      explanation: "The preferred value is the line through (minViewport, minPx) and (maxViewport, maxPx). Its slope in px per px of viewport becomes a vw coefficient when multiplied by 100, and the intercept is expressed in rem so the size still responds to zoom and user font settings.",
    },
    {
      kind: "self-check",
      id: "type-system",
      title: "Design a type system for a documentation site",
      difficulty: "medium",
      language: "css",
      prompt: "Write the typography CSS for a docs site using a self-hosted variable font \"Source Sans 3\" (weights 200–900) and a monospace stack for code. Include a 5-step scale as custom properties, fluid headings, readable paragraphs, tabular numbers in tables and balanced headings.",
      requirements: ["@font-face for a variable woff2 file", "Scale in rem with clamp() for headings", "Readable measure and line-height", "Numeric features for tables"],
      hints: ["Declare `font-weight: 200 900` in @font-face.", "Use `max-inline-size` in ch on the content column and `font-variant-numeric` for tables."],
      checklist: [
        "@font-face uses a woff2 source, a weight range and a `font-display` value",
        "Font stacks end with generic families (`sans-serif`, `monospace`), unquoted",
        "Sizes are rem-based; headings use clamp() with a rem term",
        "Body line-height is unitless (1.5–1.7) and paragraphs are capped around 65–75ch",
        "Tables use `font-variant-numeric: tabular-nums`; headings use `text-wrap: balance`",
      ],
      solution: `@font-face {
  font-family: "Source Sans 3";
  src: url("/fonts/source-sans-3.woff2") format("woff2");
  font-weight: 200 900;
  font-display: swap;
}
:root {
  --font-sans: "Source Sans 3", system-ui, sans-serif;
  --font-mono: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
  --step--1: 0.875rem;
  --step-0: 1.0625rem;
  --step-1: clamp(1.25rem, 1.15rem + 0.5vw, 1.5rem);
  --step-2: clamp(1.5rem, 1.3rem + 1vw, 2rem);
  --step-3: clamp(2rem, 1.6rem + 2vw, 2.75rem);
}
body { font-family: var(--font-sans); font-size: var(--step-0); line-height: 1.6; }
h1 { font-size: var(--step-3); font-weight: 750; line-height: 1.1; }
h2 { font-size: var(--step-2); font-weight: 650; line-height: 1.2; }
h3 { font-size: var(--step-1); font-weight: 600; line-height: 1.25; }
h1, h2, h3 { text-wrap: balance; }
.content { max-inline-size: 70ch; }
.content p { text-wrap: pretty; }
code, pre { font-family: var(--font-mono); font-size: 0.9em; }
small, .meta { font-size: var(--step--1); }
table { font-variant-numeric: tabular-nums; }`,
      explanation: "The variable font covers all weights in one file, so headings can use in-between weights. The scale lives in custom properties so components reuse it. Only headings are fluid; body text stays stable. Readability comes from measure, unitless line-height and wrapping controls.",
    },
  ],

  quiz: [
    {
      id: "q-generic",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "Why might `font-family: \"Roboto\", \"sans-serif\";` render in a serif font when Roboto fails to load?",
      options: ["Roboto must be listed last", "\"sans-serif\" in quotes is a family name, not the generic keyword", "font-family needs !important", "Generic families only work in @font-face"],
      answer: 1,
      explanation: "Quoted, it looks for a font named \"sans-serif\", finds none, and falls back to the browser default (usually serif).",
    },
    {
      id: "q-font-display",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your marketing page must have zero layout shift from fonts, and it is acceptable for first-time visitors to see the system font. Which `font-display` value fits?",
      options: ["block", "swap", "optional", "auto"],
      answer: 2,
      optionNotes: ["block hides text and still swaps later, causing a shift.", "swap always swaps in when the font arrives, causing a shift.", null, "auto is usually equivalent to block."],
      explanation: "`optional` has no swap period: if the font is not ready almost immediately it is not used for this page view, so nothing shifts.",
    },
    {
      id: "q-ch",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the declaration to limit paragraphs to about 65 characters per line: `max-inline-size: 65___;`",
      accepted: ["ch"],
      explanation: "`ch` is the advance width of the \"0\" glyph, a convenient proxy for character count.",
    },
    {
      id: "q-tabular",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`font-variant-numeric: tabular-nums` makes every digit the same width, so a ticking counter does not shift horizontally.",
      answer: true,
      explanation: "Tabular figures have equal advance widths, unlike proportional figures where 1 is narrower than 8.",
    },
    {
      id: "q-variable",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about variable fonts are true? (Select all that apply)",
      options: ["`font-weight: 650` works if the font's wght axis covers it", "The @font-face should declare a range such as `font-weight: 100 900`", "font-variation-settings is the recommended way to set weight", "One variable file can replace several static weight files"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Use font-weight; font-variation-settings is for custom axes and is not composable.", null],
      explanation: "Registered axes map to standard properties; declaring the range tells the browser the face covers every weight in it.",
    },
  ],

  recap: [
    "Font stacks fall back per character and must end with an unquoted generic family; system-ui costs nothing to load.",
    "@font-face + woff2 + font-display + unicode-range + preload (with crossorigin) give fast, stable web fonts.",
    "Variable fonts expose axes through font-weight, font-stretch and font-style; keep font-variation-settings for custom axes.",
    "Use rem-based scales and clamp() with a rem term for fluid headings.",
    "Unitless line-height, a 45–75ch measure, text-wrap: balance/pretty and tabular-nums make text readable.",
  ],

  flashcards: [
    { id: "fc-swap", kind: "definition", front: "`font-display: swap`", back: "Show fallback text immediately; swap to the web font whenever it loads." },
    { id: "fc-optional", kind: "concept", front: "Which font-display value avoids font-caused layout shift?", back: "`optional`: no swap period, the font is used only if ready almost instantly." },
    { id: "fc-preload", kind: "mistake", front: "Font preload downloads twice. Why?", back: "Missing `crossorigin`: fonts are fetched in CORS mode, so the preload does not match." },
    { id: "fc-ch", kind: "syntax", front: "Limit lines to ~65 characters", back: "`max-inline-size: 65ch;`" },
    { id: "fc-clamp", kind: "syntax", front: "Fluid heading between 2rem and 3.5rem", back: "`font-size: clamp(2rem, 1.5rem + 2.5vw, 3.5rem);`" },
  ],

  references: [
    { label: "MDN: @font-face", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/@font-face" },
    { label: "MDN: font-display", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/@font-face/font-display" },
    { label: "MDN: Variable fonts guide", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_fonts/Variable_fonts_guide" },
    { label: "MDN: text-wrap", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/text-wrap" },
    { label: "web.dev: Best practices for fonts", url: "https://web.dev/articles/font-best-practices" },
  ],
};

export default lesson;
