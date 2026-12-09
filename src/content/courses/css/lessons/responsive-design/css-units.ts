import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "css-units",
  title: "CSS Units, calc() and Comparison Functions",
  level: "intermediate",
  minutes: 35,
  summary: "Choose the right unit for each job (px, em, rem, %, ch, lh, viewport units including dvh/svh/lvh) and combine them with calc(), min(), max() and clamp().",
  objectives: [
    "Distinguish absolute, font-relative, percentage and viewport-relative units",
    "Explain what a percentage resolves against for width, height, padding, margin and transforms",
    "Use the small, large and dynamic viewport units to avoid mobile 100vh bugs",
    "Combine units with calc(), min(), max() and clamp() to express fluid constraints",
  ],
  keyConcepts: ["Absolute vs relative units", "em vs rem", "Percentage reference boxes", "ch, ex, lh, rlh", "vw / vh / vmin / vmax", "svh / lvh / dvh", "calc()", "min() / max() / clamp()"],

  what: `A CSS **length** is a number plus a unit. Units fall into four families:

- **Absolute**: \`px\` (and the rarely used \`cm\`, \`mm\`, \`in\`, \`pt\`, \`pc\`, all defined as fixed multiples of px).
- **Font-relative**: \`em\` (the element's font size), \`rem\` (the root font size), \`ch\` (width of "0"), \`ex\` (x-height), \`lh\`/\`rlh\` (line height of the element / root), \`cap\`, \`ic\`.
- **Percentages**: relative to something chosen per property, usually the containing block.
- **Viewport-relative**: \`vw\`, \`vh\`, \`vmin\`, \`vmax\` and their small/large/dynamic variants (\`svh\`, \`lvh\`, \`dvh\` …), plus container units (covered in the container-queries lesson).

Math functions, \`calc()\`, \`min()\`, \`max()\` and \`clamp()\`, mix these units in one value that the browser resolves at layout time.`,

  why: `Units decide how a design reacts when something changes: the user's default font size, the viewport width, the browser's collapsing address bar or the width of the column a component lands in. Pixel-only layouts break when a low-vision user sets their browser font to 24px, because text grows but the px containers do not. Using \`100vh\` for a full-screen mobile hero famously hides the bottom of the content behind the browser toolbar. Picking the right unit, and capping it with \`clamp()\`, is what makes a layout resilient instead of fragile.`,

  how: `During computed-value resolution (see *Inheritance and Computed Values*), font-relative units are converted to px: \`em\` multiplies the element's own font size (or, for the \`font-size\` property itself, the **parent's** font size), \`rem\` multiplies the root element's font size. Viewport units are converted using the current viewport size. Percentages often cannot be resolved until layout, because they depend on the containing block's size, so they stay as percentages in the computed value and become px in the **used** value.

\`calc()\` builds an expression tree that is simplified as far as possible at computed-value time (e.g. \`calc(1rem + 2rem)\` → 48px) and finished at layout time when percentages are known. \`clamp(MIN, VAL, MAX)\` is exactly \`max(MIN, min(VAL, MAX))\`: it resolves the preferred value and then pins it inside the range.`,

  subtopics: [
    {
      title: "px, em and rem: which one when",
      body: `- **px** is a *reference pixel*, about 1/96 inch at arm's length. It is not a hardware pixel: on a 3× phone screen 1px covers 3×3 device pixels. Good for hairline borders, shadows and things that must not scale with text.
- **rem** is relative to the root (\`html\`) font size, which is 16px by default and **follows the user's browser font setting**. Use it for font sizes, spacing scales and media-query breakpoints so the whole layout scales with user preferences.
- **em** is relative to the current element's font size. Use it when something should scale with *this component's* text: icon size next to a label, padding inside a button, \`letter-spacing\`. Be careful: em on \`font-size\` compounds in nested elements (1.2em inside 1.2em = 1.44× the base).

Never set \`html { font-size: 62.5% }\` purely to make "1rem = 10px" maths easy without understanding it: it works, but every component must then set font sizes explicitly, and third-party widgets expecting 16px become tiny.`,
      code: {
        language: "css",
        code: `.button {
  font-size: 1rem;          /* follows the user's preferred size */
  padding: 0.5em 1em;       /* scales with the button's own text */
  border: 1px solid;        /* hairline stays a hairline */
}
.button.large { font-size: 1.25rem; } /* padding grows automatically */`,
      },
    },
    {
      title: "What a percentage is relative to",
      body: `A percentage means nothing until you know its reference:

| Property | 100% means |
|---|---|
| \`width\`, \`left\`/\`right\`, \`margin-*\`, **\`padding-*\` (all four!)** | containing block **width** (inline size) |
| \`height\`, \`top\`/\`bottom\` | containing block height, but only if that height is definite; otherwise \`height: %\` behaves as \`auto\` |
| \`font-size\` | parent's font size |
| \`line-height\` | the element's own font size |
| \`transform: translate()\` | the element's **own** border box |
| \`background-position\` | (container − image) size |
| \`border-radius\` | the element's own box, per axis |

The vertical padding/margin quirk is why the old "padding-top: 56.25%" trick produced 16:9 boxes; today \`aspect-ratio: 16 / 9\` replaces it.`,
    },
    {
      title: "Other font-relative units: ch, ex, lh, rlh",
      body: `- \`ch\` is the advance width of the "0" glyph. \`max-width: 65ch\` gives a comfortable measure (line length) of roughly 60–75 characters for body text, independent of font size.
- \`ex\` is the font's x-height; occasionally useful for aligning icons with lowercase text.
- \`lh\` is the element's computed line-height and \`rlh\` the root's. \`margin-block: 1lh\` creates vertical rhythm that exactly matches one line of text. Supported in all evergreen browsers since 2023.
- \`cap\` (cap height) and \`ic\` (CJK ideograph width) round out the set.`,
    },
    {
      title: "Viewport units and the mobile toolbar problem",
      body: `\`1vw\` is 1% of the viewport width and \`1vh\` 1% of the viewport height; \`vmin\`/\`vmax\` use the smaller/larger of the two.

On mobile, the browser's address bar collapses as you scroll, so the viewport height changes. Historically \`vh\` used the **largest** possible height, so \`height: 100vh\` overflowed when the toolbar was visible. CSS Values 4 added three variants (Baseline 2023):

- \`svh\` (small): viewport with all UI expanded; content always fits.
- \`lvh\` (large): viewport with UI retracted; same as classic \`vh\`.
- \`dvh\` (dynamic): tracks the current size and updates as toolbars move.

Each exists for width and logical axes too (\`svw\`, \`dvi\`, \`lvb\` …). Prefer \`min-height: 100svh\` for heroes (stable, never clipped) and use \`dvh\` only when you really want it to resize live, since that causes relayout while scrolling.

Also note \`100vw\` includes the vertical scrollbar width on desktop, so \`width: 100vw\` causes horizontal scrolling; \`width: 100%\` usually is what you want.`,
    },
    {
      title: "calc(), min(), max() and clamp()",
      body: `- \`calc(100% - 2rem)\` mixes units. The \`+\` and \`-\` operators **must** be surrounded by spaces (\`calc(100%-2rem)\` is invalid); \`*\` and \`/\` need one side to be a plain number.
- \`min(a, b, …)\` picks the smallest: \`width: min(100%, 70ch)\` is "full width, but never wider than 70ch", a one-line replacement for \`width: 100%; max-width: 70ch\`.
- \`max(a, b, …)\` picks the largest: \`padding: max(1rem, env(safe-area-inset-left))\` respects notches but keeps a minimum.
- \`clamp(min, preferred, max)\`: the preferred value is used when it lies inside the range. \`font-size: clamp(1rem, 0.5rem + 2vw, 2rem)\` is fluid between two limits.

They nest freely and accept \`var()\`, so tokens such as \`calc(var(--space) * 2)\` are common.`,
      code: {
        language: "css",
        code: `.page   { width: min(100% - 2rem, 72rem); margin-inline: auto; }
.sidebar { flex-basis: max(16rem, 25%); }
h1      { font-size: clamp(1.75rem, 1rem + 3vw, 3.5rem); }
.stack > * + * { margin-block-start: calc(var(--space, 1rem) * 1.5); }`,
      },
    },
  ],

  syntax: {
    body: "A cheat sheet of units and math functions:",
    code: {
      language: "css",
      code: `/* absolute */          border-width: 1px;
/* root-relative */     font-size: 1.125rem;  gap: 1.5rem;
/* element-relative */  padding: 0.75em 1.25em;
/* measure */           max-width: 65ch;
/* rhythm */            margin-block: 1lh;
/* viewport */          min-height: 100svh;  font-size: 4vmin;
/* percentage */        width: 50%;  transform: translateX(-50%);
/* math */              width: calc(100% - 2rem);
                        width: min(100%, 60rem);
                        font-size: clamp(1rem, 0.8rem + 1vw, 1.5rem);`,
    },
  },

  examples: [
    {
      id: "em-vs-rem",
      title: "em compounds, rem does not",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Nested lists, each with font-size: 1.2em vs 1.2rem. Root font size 16px.
const root = 16;
let emSize = root;
for (let depth = 1; depth <= 3; depth++) {
  emSize = emSize * 1.2;           // em multiplies the PARENT's size
  const remSize = root * 1.2;      // rem always multiplies the root
  console.log("depth " + depth + ": em=" + emSize.toFixed(2) + "px rem=" + remSize.toFixed(2) + "px");
}`,
      expectedOutput: `depth 1: em=19.20px rem=19.20px
depth 2: em=23.04px rem=19.20px
depth 3: em=27.65px rem=19.20px`,
      explanation: "For `font-size`, `em` is relative to the parent's computed font size, so each nesting level multiplies again. `rem` is anchored to the root, so nested items stay the same size. This is why font sizes are usually set in rem and component-internal spacing in em.",
    },
    {
      id: "clamp-sim",
      title: "Resolving clamp() at different viewport widths",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// font-size: clamp(1rem, 0.5rem + 2vw, 2rem) with a 16px root
const rem = 16;
function clamp(min, val, max) { return Math.max(min, Math.min(val, max)); }
for (const vw of [320, 768, 1280, 1920]) {
  const preferred = 0.5 * rem + (2 / 100) * vw;
  const used = clamp(1 * rem, preferred, 2 * rem);
  console.log(vw + "px viewport → preferred " + preferred.toFixed(1) + "px, used " + used.toFixed(1) + "px");
}`,
      expectedOutput: `320px viewport → preferred 14.4px, used 16.0px
768px viewport → preferred 23.4px, used 23.4px
1280px viewport → preferred 33.6px, used 32.0px
1920px viewport → preferred 46.4px, used 32.0px`,
      explanation: "`clamp(MIN, VAL, MAX)` is `max(MIN, min(VAL, MAX))`. On a small phone the preferred value is below the minimum, so the minimum wins; between roughly 400px and 1200px the text grows fluidly; on large screens it is capped. The rem part of the preferred value keeps it responsive to user font settings.",
    },
    {
      id: "percent-reference",
      title: "Percentages resolve against different boxes",
      level: "advanced",
      language: "css",
      code: `.parent { width: 800px; height: 200px; position: relative; }
.child {
  width: 50%;                 /* 400px: parent width */
  padding-top: 10%;           /* 80px: ALSO parent width, not height! */
  height: 50%;                /* 100px: parent height (definite here) */
  transform: translateX(-50%);/* -200px: half of the CHILD's own width */
  border-radius: 50%;         /* ellipse: 50% of child width / 50% of child height */
}`,
      explanation: "Vertical padding and margin percentages refer to the containing block's *width*, a rule that keeps them resolvable before heights are known. Transforms refer to the element's own box, which is why `left: 50%; translate: -50%` centres an element of unknown width.",
    },
    {
      id: "mobile-hero",
      title: "Real-world: a mobile-safe full-height hero",
      level: "real-world",
      language: "css",
      code: `.hero {
  min-height: 100vh;    /* fallback for very old browsers */
  min-height: 100svh;   /* never hidden behind the expanded toolbar */
  padding: clamp(1.5rem, 5vw, 4rem);
  padding-bottom: max(1.5rem, env(safe-area-inset-bottom));
  display: grid;
  place-content: center;
}
.hero h1 {
  font-size: clamp(2rem, 1rem + 5vw, 4.5rem);
  max-width: 20ch;      /* keep headlines to a readable width */
}`,
      explanation: "The duplicate `min-height` declaration is a progressive-enhancement fallback: browsers that do not understand `svh` keep the first. `env(safe-area-inset-bottom)` (with `viewport-fit=cover` in the viewport meta tag) keeps content clear of the iPhone home indicator.",
    },
  ],

  internals: `### When each unit is resolved

Font-relative and viewport units are absolutized during **computed-value** time, so a child inherits px, not \`em\`. Percentages for box sizes usually survive into the computed value and are resolved during **layout**, which is why \`getComputedStyle(el).width\` must force layout to answer.

### calc() simplification

The engine parses \`calc()\` into a tree, then simplifies: same-unit terms are summed, relative lengths are converted to px, and what remains is a sum like \`50% + -32px\`. That reduced form is what the computed value holds (DevTools shows \`calc(50% - 32px)\`). At layout the percentage is known and a single px number results. Type checking happens at parse time: \`calc(1px * 2px)\` is invalid because the result would be length², so the whole declaration is dropped.

### Viewport units and relayout

\`dvh\` values change whenever the browser UI animates, which can trigger layout on every frame of a scroll gesture on mobile. \`svh\` and \`lvh\` are constant for a given orientation, so they are cheaper and avoid content jumping. Root font-size changes (user zoom or preference) invalidate every rem-based value in the document, which is fine because it is rare.

### Rounding

Used values are fractional (\`33.3333px\`); the painter snaps edges to device pixels. Borders are snapped to whole device pixels, which is why a \`0.5px\` border may render as 1 device pixel or disappear depending on the device pixel ratio.`,

  mistakes: [
    {
      title: "100vh hero clipped on mobile",
      explanation: "Classic `vh` equals the large viewport, so with the toolbar visible the bottom of the hero is hidden.",
      wrong: { language: "css", code: `.hero { height: 100vh; }` },
      right: { language: "css", code: `.hero { min-height: 100svh; } /* or 100dvh if it must track the toolbar */` },
    },
    {
      title: "No spaces around + and - in calc()",
      explanation: "Without whitespace, `100%-2rem` is parsed as a single token and the whole declaration is invalid, so it is silently ignored.",
      wrong: { language: "css", code: `.box { width: calc(100%-2rem); }` },
      right: { language: "css", code: `.box { width: calc(100% - 2rem); }` },
    },
    {
      title: "Using px for font sizes",
      explanation: "px font sizes ignore the user's default font-size preference (browser zoom still works, but the preference does not). rem respects both.",
      wrong: { language: "css", code: `body { font-size: 16px; } h1 { font-size: 40px; }` },
      right: { language: "css", code: `body { font-size: 1rem; } h1 { font-size: 2.5rem; }` },
    },
    {
      title: "width: 100vw causing horizontal scroll",
      explanation: "On desktop, `100vw` includes the vertical scrollbar, so the element is wider than the available space.",
      wrong: { language: "css", code: `.banner { width: 100vw; }` },
      right: { language: "css", code: `.banner { width: 100%; } /* or margin-inline: calc(50% - 50cqi) inside a container */` },
    },
  ],

  bestPractices: [
    "Use rem for font sizes, spacing tokens and breakpoints so layouts honour the user's font-size preference.",
    "Use em for values that should scale with a component's own text (button padding, icon size).",
    "Keep px for borders, outlines and shadows that should stay crisp hairlines.",
    "Limit text line length with `max-width: 60ch`–`75ch`.",
    "Prefer `min-height: 100svh` over `height: 100vh` for full-screen sections.",
    "Express constraints with `min()`, `max()` and `clamp()` instead of extra media queries.",
    "Always include a rem component in fluid `clamp()` preferred values so zoom still enlarges text (WCAG 1.4.4).",
  ],

  interview: [
    {
      question: "What is the difference between em and rem?",
      answer: "`rem` is relative to the root element's font size, so it is the same everywhere in the document. `em` is relative to the current element's font size (and, when used on `font-size` itself, to the parent's font size), so it compounds when nested. Use rem for global scales, em for values that should scale with a component's own text.",
      level: "beginner",
    },
    {
      question: "Why does `height: 100vh` misbehave on mobile and how do you fix it?",
      answer: "Mobile browsers have collapsible toolbars, and `vh` was defined against the largest viewport (toolbars hidden). With toolbars visible the element is taller than the visible area. Use `100svh` (small viewport, always fits), `100dvh` (tracks the current size, at the cost of relayout while scrolling) or `100lvh` explicitly.",
      level: "intermediate",
    },
    {
      question: "What does `padding-top: 50%` resolve against?",
      answer: "The **width** of the containing block. All four padding and margin percentages use the inline size of the containing block, so heights can be computed without circular dependencies. This was the basis of the old aspect-ratio hack, now replaced by the `aspect-ratio` property.",
      level: "intermediate",
    },
    {
      question: "Rewrite `clamp(a, b, c)` using min() and max().",
      answer: "`max(a, min(b, c))`. The minimum wins even if it is larger than the maximum.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "resolve-length",
      title: "Resolve a length to pixels",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`toPx(value, ctx)\` that converts a CSS length string to a number of pixels.

\`ctx\` is \`{ fontSize, rootFontSize, viewportWidth, viewportHeight, containerWidth }\`.

Support the units \`px\`, \`em\` (× fontSize), \`rem\` (× rootFontSize), \`vw\`, \`vh\`, \`vmin\`, \`vmax\` (percent of the viewport) and \`%\` (percent of containerWidth). Values may be negative or decimal, e.g. \`"-0.5rem"\`. Return \`NaN\` for unknown units.`,
      requirements: ["Parse the number and unit", "Support all listed units", "Return NaN for unsupported units"],
      input: `toPx("1.5rem", { fontSize: 20, rootFontSize: 16, viewportWidth: 1000, viewportHeight: 800, containerWidth: 600 })`,
      expectedOutput: "24",
      starter: `function toPx(value, ctx) {
  return parseFloat(value);
}
`,
      hints: [
        "A regular expression such as /^(-?[\\d.]+)([a-z%]+)$/ splits number and unit.",
        "Use a lookup object from unit to multiplier, e.g. `vw: ctx.viewportWidth / 100`.",
        "vmin uses Math.min(viewportWidth, viewportHeight) / 100; vmax uses Math.max.",
      ],
      tests: [
        { description: "rem uses the root font size", call: `toPx("1.5rem", { fontSize: 20, rootFontSize: 16, viewportWidth: 1000, viewportHeight: 800, containerWidth: 600 })`, expected: 24 },
        { description: "em uses the element font size", call: `toPx("2em", { fontSize: 20, rootFontSize: 16, viewportWidth: 1000, viewportHeight: 800, containerWidth: 600 })`, expected: 40 },
        { description: "vw and percentages", call: `[toPx("10vw", { fontSize: 16, rootFontSize: 16, viewportWidth: 1000, viewportHeight: 800, containerWidth: 600 }), toPx("50%", { fontSize: 16, rootFontSize: 16, viewportWidth: 1000, viewportHeight: 800, containerWidth: 600 })]`, expected: [100, 300] },
        { description: "vmin and vmax", call: `[toPx("10vmin", { fontSize: 16, rootFontSize: 16, viewportWidth: 1000, viewportHeight: 800, containerWidth: 600 }), toPx("10vmax", { fontSize: 16, rootFontSize: 16, viewportWidth: 1000, viewportHeight: 800, containerWidth: 600 })]`, expected: [80, 100], hidden: true },
        { description: "negative decimals", call: `toPx("-0.5rem", { fontSize: 16, rootFontSize: 16, viewportWidth: 1000, viewportHeight: 800, containerWidth: 600 })`, expected: -8, hidden: true },
        { description: "unknown unit gives NaN", call: `Number.isNaN(toPx("3furlongs", { fontSize: 16, rootFontSize: 16, viewportWidth: 1000, viewportHeight: 800, containerWidth: 600 }))`, expected: true, hidden: true },
      ],
      solution: `function toPx(value, ctx) {
  const match = /^(-?[\\d.]+)([a-z%]+)$/.exec(value.trim());
  if (!match) return NaN;
  const n = parseFloat(match[1]);
  const factors = {
    px: 1,
    em: ctx.fontSize,
    rem: ctx.rootFontSize,
    vw: ctx.viewportWidth / 100,
    vh: ctx.viewportHeight / 100,
    vmin: Math.min(ctx.viewportWidth, ctx.viewportHeight) / 100,
    vmax: Math.max(ctx.viewportWidth, ctx.viewportHeight) / 100,
    "%": ctx.containerWidth / 100,
  };
  const factor = factors[match[2]];
  return factor === undefined ? NaN : n * factor;
}`,
      explanation: "This mirrors how an engine absolutizes lengths: each unit is a multiplier against some context value. Font-relative units need the element's (or root's) font size, viewport units need the viewport, and percentages need the reference box chosen by the property; here we model the common width-based case.",
    },
    {
      kind: "code",
      id: "fluid-clamp",
      title: "Generate a fluid clamp() expression",
      difficulty: "hard",
      language: "javascript",
      prompt: `Fluid type grows linearly from \`minSize\` px at \`minVw\` px viewport to \`maxSize\` px at \`maxVw\` px viewport.

Write \`fluidClamp(minSize, maxSize, minVw, maxVw)\` that returns the string \`"clamp(MINrem, INTERCEPTrem + SLOPEvw, MAXrem)"\` assuming a 16px root. Compute:
- \`slope = (maxSize - minSize) / (maxVw - minVw)\`
- \`intercept = minSize - slope * minVw\` (in px)
- \`SLOPEvw\` is \`slope * 100\`.

Round every number to **3 decimals** and drop trailing zeros (use \`Number(x.toFixed(3))\`).`,
      requirements: ["Compute slope and intercept", "Convert px to rem for MIN, INTERCEPT and MAX", "Format the string exactly"],
      input: "fluidClamp(16, 24, 320, 1280)",
      expectedOutput: `"clamp(1rem, 0.833rem + 0.833vw, 1.5rem)"`,
      starter: `function fluidClamp(minSize, maxSize, minVw, maxVw) {
  return "clamp(" + minSize + "px, 2vw, " + maxSize + "px)";
}
`,
      hints: [
        "Write a helper `const r = (x) => Number(x.toFixed(3));`.",
        "rem values are px / 16.",
        "Slope 8/960 = 0.008333 → 0.833vw; intercept 16 - 0.008333*320 = 13.333px → 0.833rem.",
      ],
      tests: [
        { description: "16px → 24px between 320 and 1280", call: "fluidClamp(16, 24, 320, 1280)", expected: "clamp(1rem, 0.833rem + 0.833vw, 1.5rem)" },
        { description: "32px → 64px between 400 and 1200", call: "fluidClamp(32, 64, 400, 1200)", expected: "clamp(2rem, 1rem + 4vw, 4rem)" },
        { description: "20px → 28px between 360 and 1440", call: "fluidClamp(20, 28, 360, 1440)", expected: "clamp(1.25rem, 1.083rem + 0.741vw, 1.75rem)", hidden: true },
      ],
      solution: `function fluidClamp(minSize, maxSize, minVw, maxVw) {
  const r = (x) => Number(x.toFixed(3));
  const slope = (maxSize - minSize) / (maxVw - minVw);
  const intercept = minSize - slope * minVw;
  return "clamp(" + r(minSize / 16) + "rem, " + r(intercept / 16) + "rem + " + r(slope * 100) + "vw, " + r(maxSize / 16) + "rem)";
}`,
      explanation: "A fluid value is the line y = intercept + slope × viewport through two points. `1vw` is 1% of the viewport, so the slope per px is multiplied by 100 to express it in vw. Keeping the intercept in rem means the value still grows when the user increases their default font size, which is important for accessibility.",
    },
  ],

  quiz: [
    {
      id: "q-padding-pct",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "A child of a 600px wide, 300px tall container has `padding-bottom: 10%`. How tall is that padding?",
      options: ["30px", "60px", "10% of the child's own height", "It is ignored"],
      answer: 1,
      optionNotes: ["That would be 10% of the height, but padding percentages always use the width.", null, "Padding never refers to the element's own size.", null],
      explanation: "All padding and margin percentages resolve against the containing block's inline size (width in horizontal writing modes).",
    },
    {
      id: "q-clamp-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "With a 16px root and a 500px viewport, what is `clamp(1rem, 4vw, 2rem)`?",
      options: ["16px", "20px", "32px", "4vw is invalid inside clamp"],
      answer: 1,
      explanation: "4vw = 20px, which lies between 16px and 32px, so the preferred value is used.",
    },
    {
      id: "q-calc-bug",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "Why is `width: calc(100%-20px)` ignored?",
      options: ["calc cannot mix % and px", "The minus sign needs spaces around it", "Percentages are not allowed in width", "calc needs a fallback"],
      answer: 1,
      explanation: "`+` and `-` inside calc() must be surrounded by whitespace, otherwise the tokens are parsed as a number/dimension and the declaration is invalid.",
    },
    {
      id: "q-svh",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`100svh` is the viewport height when the mobile browser's toolbars are fully expanded, so content sized with it is never hidden behind them.",
      answer: true,
      explanation: "`svh` is the small viewport; `lvh` is the large one (toolbars retracted) and `dvh` tracks the current state.",
    },
    {
      id: "q-measure-unit",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete `p { max-width: 65__; }` with the unit based on the width of the \"0\" character.",
      accepted: ["ch"],
      explanation: "`ch` is ideal for limiting line length (measure).",
    },
  ],

  recap: [
    "px is a reference pixel; rem follows the root and the user's font preference; em follows the element's own font size and compounds.",
    "Percentages have a per-property reference: padding and margin always use the containing block's width.",
    "ch limits line length, lh/rlh give vertical rhythm.",
    "Use svh/lvh/dvh instead of vh on mobile; 100vw includes the scrollbar.",
    "calc() mixes units (spaces around + and -); min(), max() and clamp() express limits without media queries.",
  ],

  flashcards: [
    { id: "fc-rem", kind: "definition", front: "What is 1rem?", back: "The computed font size of the root (`html`) element, 16px by default and adjusted by user preferences." },
    { id: "fc-clamp", kind: "syntax", front: "`clamp(a, b, c)` equals…", back: "`max(a, min(b, c))`." },
    { id: "fc-padding", kind: "concept", front: "Vertical padding percentages refer to…", back: "The containing block's width (inline size)." },
    { id: "fc-dvh", kind: "mistake", front: "Fix a mobile `height: 100vh` hero that gets cut off.", back: "Use `min-height: 100svh` (or `100dvh`)." },
  ],

  references: [
    { label: "MDN: CSS values and units", url: "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Styling_basics/Values_and_units" },
    { label: "MDN: clamp()", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/clamp" },
    { label: "MDN: length (viewport units)", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/length" },
    { label: "W3C: CSS Values and Units Level 4", url: "https://www.w3.org/TR/css-values-4/" },
  ],
};

export default lesson;
