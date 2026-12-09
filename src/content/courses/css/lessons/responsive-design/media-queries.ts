import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "media-queries",
  title: "Media Queries and User-Preference Features",
  level: "intermediate",
  minutes: 35,
  summary: "Adapt styles to the viewport and the user's environment with mobile-first media queries, range syntax, and preference features such as prefers-color-scheme and prefers-reduced-motion.",
  objectives: [
    "Set up the viewport meta tag and explain why responsive CSS fails without it",
    "Write mobile-first breakpoints with the modern range syntax and rem/em units",
    "Respond to user preferences: colour scheme, reduced motion, contrast",
    "Target input capabilities (hover, pointer), orientation and print",
  ],
  keyConcepts: ["Viewport meta tag", "Mobile-first", "min-width / range syntax", "Breakpoints in em/rem", "prefers-color-scheme", "prefers-reduced-motion", "hover / pointer", "@media print", "and / or / not"],

  what: `A **media query** is a condition about the device or environment. Rules inside \`@media (condition) { … }\` apply only while the condition is true, and the browser re-evaluates it live as the window resizes or settings change.

Media queries test **media features**: viewport \`width\` and \`height\`, \`orientation\`, \`resolution\`, input capabilities (\`hover\`, \`pointer\`), and **user preferences** such as \`prefers-color-scheme\`, \`prefers-reduced-motion\` and \`prefers-contrast\`. They can also target a **media type**: \`screen\` or \`print\`.

They are the original tool of *responsive web design* (Ethan Marcotte, 2010), alongside fluid grids and flexible images.`,

  why: `One stylesheet must serve a 360px phone, a 1440px laptop, a 4K monitor, a printer and a screen reader user who has enabled reduced motion. Media queries let you change layout when the viewport is too narrow for a sidebar, swap to a dark palette when the OS is in dark mode, disable parallax for users with vestibular disorders and remove navigation chrome when printing. Respecting preference features is not only polish: WCAG 2.3.3 (Animation from Interactions) and good contrast practices depend on them.`,

  how: `The browser keeps a list of every media query used in the document. Whenever an input changes (viewport resize, rotation, zoom, OS theme switch, printing) it re-evaluates the queries; if any result flips, the affected rules are added to or removed from the cascade and a style recalculation runs. Media queries do **not** add specificity: a rule inside \`@media\` competes exactly like one outside it, so source order still matters.

Width in media queries is the **layout viewport** width in CSS px. On phones that width is 980px by default unless the page includes \`<meta name="viewport" content="width=device-width, initial-scale=1">\`, which is why that tag is a prerequisite for every responsive site.

Media queries also apply to \`<link media="…">\`, \`<source media="…">\` in \`<picture>\`, and \`window.matchMedia()\` in JavaScript.`,

  subtopics: [
    {
      title: "The viewport meta tag",
      body: `Mobile browsers render pages without a viewport tag at a virtual width of ~980px and zoom out, so desktop sites remain usable. This means \`@media (width < 600px)\` never matches on a phone. The fix lives in HTML:

\`\`\`html
<meta name="viewport" content="width=device-width, initial-scale=1">
\`\`\`

Do **not** add \`maximum-scale=1\` or \`user-scalable=no\`: they block pinch-zoom, which fails WCAG 1.4.4 (Resize Text). Add \`viewport-fit=cover\` only when you handle \`env(safe-area-inset-*)\`.`,
    },
    {
      title: "Mobile-first and the range syntax",
      body: `**Mobile-first** means the base styles (outside any query) are for the smallest screen, and \`min-width\` queries *add* complexity as space grows. Base styles are simpler (single column), small devices download and apply less override CSS, and layouts degrade safely.

Media Queries Level 4 added a **range syntax** (Baseline since 2023) that is clearer than \`min-\`/\`max-\` prefixes and avoids off-by-one gaps:

\`\`\`css
@media (min-width: 48rem) { … }          /* classic */
@media (width >= 48rem) { … }             /* range syntax, same meaning */
@media (40rem <= width < 64rem) { … }     /* a band, no 0.02px hacks */
\`\`\`

With classic syntax, \`max-width: 767px\` and \`min-width: 768px\` leave a gap at 767.5px on fractional-zoom devices; \`width < 48rem\` and \`width >= 48rem\` do not.`,
    },
    {
      title: "Choosing breakpoints and units",
      body: `Choose breakpoints where **your content** breaks (a line becomes too long, a card too narrow), not at device widths, which change every year. Three or four are usually enough.

Write breakpoints in \`em\` or \`rem\`. In media queries both are relative to the **initial** font size (the browser default, normally 16px), not to your \`html\` font-size rule. Because they scale with the user's default font size, a user with a 24px default gets the narrow layout sooner, which is exactly what their larger text needs. Pixel breakpoints ignore that preference.`,
    },
    {
      title: "User-preference media features",
      body: `- \`prefers-color-scheme: dark | light\`: the OS or browser theme. Combine with \`color-scheme: light dark\` so form controls and scrollbars follow, and \`light-dark()\` for paired colours.
- \`prefers-reduced-motion: reduce\`: the user asked for less motion. Remove large movements, parallax and auto-playing animations; keep subtle opacity fades.
- \`prefers-contrast: more | less\`: increase borders and contrast. \`forced-colors: active\` detects Windows High Contrast mode, where the browser replaces your colours with system colours.
- \`prefers-reduced-transparency\` and \`prefers-reduced-data\` exist but have partial support; treat them as progressive enhancement.`,
      code: {
        language: "css",
        code: `:root { color-scheme: light dark; --bg: #fff; --fg: #0f172a; }
@media (prefers-color-scheme: dark) {
  :root { --bg: #0b1120; --fg: #e2e8f0; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}`,
      },
    },
    {
      title: "Input, orientation, print and logical operators",
      body: `- \`hover: hover\` and \`pointer: fine | coarse\` describe the **primary** input; \`any-hover\`/\`any-pointer\` check any input. Use \`(hover: hover)\` to avoid sticky hover effects on touch screens, and \`(pointer: coarse)\` to enlarge tap targets.
- \`orientation: portrait | landscape\` compares viewport height and width (a desktop window can be "portrait").
- \`@media print\` lets you hide navigation, show link URLs with \`a[href]::after { content: " (" attr(href) ")" }\`, and avoid page breaks inside cards with \`break-inside: avoid\`.
- Logic: \`and\` combines, a comma means **or**, \`not\` negates a whole query, and Level 4 adds \`or\` and \`not (…)\` inside conditions: \`@media (hover: hover) and (width >= 60rem)\`, \`@media not (pointer: coarse)\`.`,
    },
  ],

  syntax: {
    body: "Typical media query patterns, mobile-first:",
    code: {
      language: "css",
      code: `/* base: small screens */
.layout { display: grid; gap: 1rem; }

@media (width >= 40rem) { .layout { grid-template-columns: 1fr 1fr; } }
@media (width >= 64rem) { .layout { grid-template-columns: 16rem 1fr 1fr; } }

@media (40rem <= width < 64rem) { .sidebar { display: none; } }
@media (hover: hover) and (pointer: fine) { .card:hover { translate: 0 -2px; } }
@media (prefers-color-scheme: dark) { :root { --surface: #111827; } }
@media (prefers-reduced-motion: no-preference) { .hero { animation: float 6s infinite; } }
@media print { nav, .ads { display: none; } }`,
    },
  },

  examples: [
    {
      id: "mobile-first-nav",
      title: "Mobile-first navigation",
      level: "basic",
      language: "css",
      code: `.nav { display: flex; flex-direction: column; gap: 0.5rem; }
.nav a { padding: 0.75rem 1rem; }     /* big tap targets by default */

@media (width >= 48rem) {
  .nav { flex-direction: row; gap: 1.5rem; }
  .nav a { padding: 0.25rem 0; }
}`,
      explanation: "Base styles describe the phone layout. At 48rem (768px at default font size) and above, the nav becomes a row. Nothing needs undoing for small screens, and a user with a larger default font size switches to the row layout only when there is genuinely room.",
    },
    {
      id: "match-breakpoint",
      title: "Simulating which breakpoint rules apply",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Breakpoints in em are relative to the browser's default font size.
const breakpoints = [{ name: "sm", minEm: 0 }, { name: "md", minEm: 48 }, { name: "lg", minEm: 64 }];
function active(viewportPx, defaultFontPx) {
  return breakpoints
    .filter((b) => viewportPx >= b.minEm * defaultFontPx)
    .map((b) => b.name);
}
console.log(active(800, 16));   // default settings
console.log(active(800, 24));   // user prefers larger text
console.log(active(1100, 16));`,
      expectedOutput: `[ 'sm', 'md' ]
[ 'sm' ]
[ 'sm', 'md', 'lg' ]`,
      explanation: "In a mobile-first stylesheet every matching min-width query applies, layered on top of each other. With an em breakpoint, the same 800px window gets the single-column layout when the user's default font is 24px, because 48em is then 1152px. Pixel breakpoints would force the two-column layout and squeeze the larger text.",
    },
    {
      id: "matchmedia",
      title: "Reacting to media queries in JavaScript",
      level: "advanced",
      language: "javascript",
      code: `const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function setupCarousel() {
  carousel.autoplay = !reduceMotion.matches;
}
setupCarousel();
// Re-run when the user changes the OS setting while the page is open
reduceMotion.addEventListener("change", setupCarousel);`,
      explanation: "`matchMedia()` returns a `MediaQueryList` whose `matches` is the current result and which fires `change` events. Use it for behaviour that CSS cannot express (autoplay, choosing a chart library's animation option). Do not use it for layout; resize listeners and JS-driven layout are slower than CSS media queries.",
    },
    {
      id: "print-stylesheet",
      title: "Real-world: print and high-contrast support for an article",
      level: "real-world",
      language: "css",
      code: `@media print {
  @page { margin: 2cm; }
  header nav, footer, .share, .comments { display: none; }
  body { font: 11pt/1.5 Georgia, serif; color: #000; background: none; }
  article a[href^="http"]::after { content: " (" attr(href) ")"; font-size: 0.85em; }
  figure, pre, table { break-inside: avoid; }
  h2, h3 { break-after: avoid; }
}

@media (prefers-contrast: more) {
  :root { --border: #000; --muted-text: #1f2937; }
}
@media (forced-colors: active) {
  .badge { border: 1px solid CanvasText; } /* backgrounds are removed, keep a visible edge */
}`,
      explanation: "Print styles remove interactive chrome, use physical units (pt and cm are appropriate on paper), expose link targets, and control page breaks. In forced-colours mode the browser strips background colours, so components that rely on background alone for shape need a border using system colours like `CanvasText`.",
    },
  ],

  internals: `### Evaluation and invalidation

Engines collect all media queries into a set and cache their results. On a viewport change they re-evaluate only the queries, compare to cached results and, if any changed, mark the affected stylesheets' rules as changed. This triggers style recalculation for elements those rules could match. Because resizing across a breakpoint invalidates many rules at once, a single resize can cause a larger recalculation than continuous fluid units would.

### The layout viewport vs the visual viewport

\`width\` in media queries uses the **layout viewport**. Pinch-zoom changes only the visual viewport, so pinch-zooming does not trigger breakpoints, while browser zoom (Ctrl/Cmd +) shrinks the layout viewport in CSS px and does trigger them. That is why desktop zoom to 200% often shows the mobile layout.

### em in media queries

Media queries are evaluated outside any element, so \`em\` and \`rem\` there use the **initial value** of \`font-size\` (the user's default, normally 16px), not your \`html { font-size }\`. Safari historically had a bug with rem in queries, which is one reason many style guides prefer \`em\` for breakpoints.

### Stylesheets with non-matching media

\`<link rel="stylesheet" media="print" href="print.css">\` is still downloaded, but at low priority and without blocking rendering, because it does not apply to the screen.`,

  mistakes: [
    {
      title: "Missing viewport meta tag",
      explanation: "Without it, phones lay the page out at ~980px and none of your small-screen queries match.",
      wrong: { language: "html", code: `<head>\n  <link rel="stylesheet" href="styles.css">\n</head>` },
      right: { language: "html", code: `<head>\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <link rel="stylesheet" href="styles.css">\n</head>` },
    },
    {
      title: "Desktop-first overrides that undo everything",
      explanation: "Starting with the desktop layout forces mobile styles to reset widths, floats and columns, which is more CSS and easier to break.",
      wrong: { language: "css", code: `.grid { display: grid; grid-template-columns: repeat(4, 1fr); }\n@media (max-width: 767px) { .grid { grid-template-columns: 1fr; } }` },
      right: { language: "css", code: `.grid { display: grid; }\n@media (width >= 48rem) { .grid { grid-template-columns: repeat(4, 1fr); } }` },
    },
    {
      title: "Hover-only interactions",
      explanation: "On touch screens `:hover` is emulated on tap and can stick. Content revealed only on hover becomes unreachable for keyboard and touch users.",
      wrong: { language: "css", code: `.card .actions { display: none; }\n.card:hover .actions { display: flex; }` },
      right: { language: "css", code: `.card .actions { display: flex; }\n@media (hover: hover) {\n  .card:not(:hover, :focus-within) .actions { opacity: 0; }\n}` },
    },
    {
      title: "Media query placed before the base rule",
      explanation: "Media queries add no specificity. A later base rule with equal specificity overrides the query.",
      wrong: { language: "css", code: `@media (width >= 48rem) { .title { font-size: 2rem; } }\n.title { font-size: 1.5rem; } /* always wins */` },
      right: { language: "css", code: `.title { font-size: 1.5rem; }\n@media (width >= 48rem) { .title { font-size: 2rem; } }` },
    },
  ],

  bestPractices: [
    "Always include `<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">` and never disable zoom.",
    "Write base styles for small screens and add `min-width` / `width >=` queries as space grows.",
    "Put breakpoints where the content breaks, in em or rem, and keep them few.",
    "Honour `prefers-reduced-motion`, `prefers-color-scheme` and `forced-colors` as part of every component.",
    "Gate hover-only effects with `(hover: hover)` and enlarge targets under `(pointer: coarse)`.",
    "Prefer fluid units and container queries over adding another breakpoint for one component.",
    "Ship a print stylesheet for content pages (articles, invoices, docs).",
  ],

  interview: [
    {
      question: "What does \"mobile-first\" mean in CSS and why is it preferred?",
      answer: "Base styles target the smallest screen and `min-width` queries progressively enhance the layout for larger viewports. The base case is the simplest layout, small devices process fewer overrides, and if a query fails the result is still a usable single-column layout.",
      level: "beginner",
    },
    {
      question: "Why are em-based breakpoints recommended over px?",
      answer: "In media queries, em and rem refer to the user's default font size. If the user increases it, em breakpoints scale too, so layouts switch to narrower designs when the text needs more room. Pixel breakpoints ignore the preference and can squeeze enlarged text into columns that are too narrow.",
      level: "intermediate",
    },
    {
      question: "How do you support dark mode with CSS only?",
      answer: "Define colours as custom properties, override them inside `@media (prefers-color-scheme: dark)`, and set `color-scheme: light dark` on `:root` so built-in UI (form controls, scrollbars) adapts. Optionally use `light-dark()` for paired values. A manual toggle can set a `data-theme` attribute that overrides the media query.",
      level: "intermediate",
    },
    {
      question: "What is the difference between `hover` and `any-hover`?",
      answer: "`hover` describes the primary input mechanism; `any-hover` is true if any available input can hover. A touchscreen laptop with a trackpad has `hover: hover` if the trackpad is primary; a phone with a Bluetooth mouse may have `hover: none` but `any-hover: hover`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "eval-media",
      title: "Evaluate a range-syntax width query",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`matchesWidth(query, viewportPx, defaultFontPx = 16)\` for queries of the forms:
- \`"(width >= 48em)"\`, \`"(width < 600px)"\`, \`"(width <= 30rem)"\`, \`"(width > 40em)"\`
- the band form \`"(40em <= width < 64em)"\`

Units are \`px\`, \`em\` and \`rem\` (em and rem both use \`defaultFontPx\`). Return \`true\` or \`false\`.`,
      requirements: ["Parse both the single and band forms", "Convert em/rem using the default font size", "Support <, <=, >, >="],
      input: `matchesWidth("(width >= 48em)", 800)`,
      expectedOutput: "true",
      starter: `function matchesWidth(query, viewportPx, defaultFontPx = 16) {
  return viewportPx >= 768;
}
`,
      hints: [
        "Write `toPx(\"48em\")` using a regex like /^([\\d.]+)(px|em|rem)$/.",
        "Write `compare(a, op, b)` that handles the four operators.",
        "For the band, test `compare(lo, op1, width) && compare(width, op2, hi)`.",
      ],
      tests: [
        { description: "simple min-width", call: `matchesWidth("(width >= 48em)", 800)`, expected: true },
        { description: "em breakpoint with larger default font", call: `matchesWidth("(width >= 48em)", 800, 24)`, expected: false },
        { description: "strict less-than in px", call: `[matchesWidth("(width < 600px)", 600), matchesWidth("(width < 600px)", 599.5)]`, expected: [false, true] },
        { description: "band form", call: `[matchesWidth("(40em <= width < 64em)", 640), matchesWidth("(40em <= width < 64em)", 1024), matchesWidth("(40em <= width < 64em)", 900)]`, expected: [true, false, true], hidden: true },
        { description: "rem and greater-than", call: `[matchesWidth("(width > 30rem)", 480), matchesWidth("(width <= 30rem)", 480)]`, expected: [false, true], hidden: true },
      ],
      solution: `function matchesWidth(query, viewportPx, defaultFontPx = 16) {
  const toPx = (v) => {
    const m = /^([\\d.]+)(px|em|rem)$/.exec(v);
    const n = parseFloat(m[1]);
    return m[2] === "px" ? n : n * defaultFontPx;
  };
  const compare = (a, op, b) =>
    op === "<" ? a < b : op === "<=" ? a <= b : op === ">" ? a > b : a >= b;
  const inner = query.trim().replace(/^\\(|\\)$/g, "").trim();
  const parts = inner.split(/\\s+/);
  if (parts.length === 3) {
    return compare(viewportPx, parts[1], toPx(parts[2]));
  }
  const [lo, op1, , op2, hi] = parts;
  return compare(toPx(lo), op1, viewportPx) && compare(viewportPx, op2, toPx(hi));
}`,
      explanation: "The range syntax is a plain mathematical comparison, which is why it avoids the gaps that `max-width: 767px` / `min-width: 768px` pairs leave at fractional widths. Converting em using the user's default font size shows why em breakpoints adapt to user preferences.",
    },
    {
      kind: "self-check",
      id: "preference-aware-card",
      title: "Make a card component preference-aware",
      difficulty: "medium",
      language: "css",
      prompt: "You have a `.card` with a white background, a hover lift animation (`transform: translateY(-4px)` with a 200ms transition) and a light grey border. Write CSS so that it: supports dark mode; does not move for users who prefer reduced motion; only lifts on devices that can hover; has a stronger border when the user prefers more contrast; remains visible in Windows forced-colours mode; and lays out two cards per row from 40rem upwards (one per row below).",
      requirements: ["Use custom properties for colours", "Use at least four different media features", "Mobile-first layout"],
      hints: ["Put colours in custom properties on :root and override them in media queries.", "Wrap the transition and hover transform in `(prefers-reduced-motion: no-preference) and (hover: hover)`."],
      checklist: [
        "Colours come from custom properties overridden in `@media (prefers-color-scheme: dark)` and `color-scheme: light dark` is set",
        "The transform/transition only exist inside `(prefers-reduced-motion: no-preference)` and `(hover: hover)` conditions",
        "`@media (prefers-contrast: more)` darkens/thickens the border",
        "`@media (forced-colors: active)` gives the card a border using a system colour such as CanvasText",
        "The grid is one column by default and two columns inside `@media (width >= 40rem)`",
      ],
      solution: `:root {
  color-scheme: light dark;
  --card-bg: #fff;
  --card-fg: #0f172a;
  --card-border: #e2e8f0;
}
@media (prefers-color-scheme: dark) {
  :root { --card-bg: #1e293b; --card-fg: #e2e8f0; --card-border: #334155; }
}
@media (prefers-contrast: more) {
  :root { --card-border: currentColor; }
}

.cards { display: grid; gap: 1rem; }
@media (width >= 40rem) { .cards { grid-template-columns: repeat(2, 1fr); } }

.card {
  background: var(--card-bg);
  color: var(--card-fg);
  border: 1px solid var(--card-border);
  border-radius: 0.5rem;
  padding: 1rem;
}
@media (prefers-reduced-motion: no-preference) and (hover: hover) {
  .card { transition: transform 200ms ease; }
  .card:hover { transform: translateY(-4px); }
}
@media (forced-colors: active) {
  .card { border: 1px solid CanvasText; }
}`,
      explanation: "Every environmental adaptation is a media query that changes a small set of values. Custom properties keep the overrides tiny. Motion is opt-in (`no-preference`) instead of opt-out, so a missing feature defaults to the safe, static design.",
    },
  ],

  quiz: [
    {
      id: "q-viewport",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "Your `@media (width < 40rem)` styles never apply on real phones but work in a narrow desktop window. What is the most likely cause?",
      options: ["Phones do not support media queries", "The viewport meta tag is missing", "rem is not allowed in media queries", "The query needs `screen and`"],
      answer: 1,
      explanation: "Without `width=device-width`, phones report a ~980px layout viewport.",
    },
    {
      id: "q-range",
      format: "single",
      category: "completion",
      difficulty: "easy",
      prompt: "Which query is equivalent to `@media (min-width: 64em)`?",
      options: ["`@media (width > 64em)`", "`@media (width >= 64em)`", "`@media (64em > width)`", "`@media (width: 64em+)`"],
      answer: 1,
      explanation: "`min-width` is inclusive, so it maps to `>=`.",
    },
    {
      id: "q-specificity",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Rules inside a matching `@media` block get extra specificity so they override rules outside it.",
      answer: false,
      explanation: "Media queries only make rules conditional. Specificity and source order decide the winner as usual.",
    },
    {
      id: "q-features",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are user-preference media features? (Select all that apply)",
      options: ["prefers-reduced-motion", "prefers-color-scheme", "orientation", "prefers-contrast"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Orientation is derived from the viewport's dimensions, not a user preference.", null],
      explanation: "The `prefers-*` features reflect settings the user chose in their OS or browser.",
    },
    {
      id: "q-em-breakpoint",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "`html { font-size: 62.5%; }` is set, and the browser default is 16px. At what viewport width does `@media (width >= 50rem)` start matching?",
      options: ["500px", "800px", "It depends on the element", "Never"],
      answer: 1,
      optionNotes: ["That would use your 10px html font size, but media queries ignore author styles.", null, "Queries are evaluated without an element.", null],
      explanation: "rem in media queries uses the initial font size (the user's default, 16px), so 50rem = 800px.",
    },
  ],

  recap: [
    "Responsive design needs the viewport meta tag; never disable zoom.",
    "Mobile-first: base styles for small screens, `width >=` queries to enhance.",
    "Range syntax (`width >= 48rem`, `40rem <= width < 64rem`) is clearer and gap-free.",
    "em/rem breakpoints use the user's default font size and adapt to their preferences.",
    "prefers-color-scheme, prefers-reduced-motion, prefers-contrast and forced-colors make components inclusive.",
    "hover/pointer target input capability; @media print styles paper output.",
  ],

  flashcards: [
    { id: "fc-viewport-meta", kind: "syntax", front: "The responsive viewport meta tag?", back: "`<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">`" },
    { id: "fc-mobile-first", kind: "concept", front: "Mobile-first media queries use…", back: "`min-width` (or `width >=`) queries layered on small-screen base styles." },
    { id: "fc-em-mq", kind: "concept", front: "What does 1em mean inside a media query?", back: "The browser's initial font size (user default, usually 16px), not the html font-size rule." },
    { id: "fc-hover", kind: "mistake", front: "How to avoid sticky hover effects on touch screens?", back: "Wrap them in `@media (hover: hover)`." },
  ],

  references: [
    { label: "MDN: Using media queries", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_media_queries/Using_media_queries" },
    { label: "MDN: prefers-reduced-motion", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion" },
    { label: "MDN: Viewport meta tag", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Viewport_meta_tag" },
    { label: "W3C: Media Queries Level 4", url: "https://www.w3.org/TR/mediaqueries-4/" },
  ],
};

export default lesson;
