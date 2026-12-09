import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "flex-container-and-axes",
  title: "Flex Containers, Axes and Alignment",
  level: "beginner",
  minutes: 35,
  summary: "Turn an element into a flex container, understand the main and cross axes, and control direction, wrapping, alignment and gaps.",
  objectives: [
    "Create flex containers with display: flex and display: inline-flex",
    "Identify the main and cross axis for every flex-direction value",
    "Control wrapping with flex-wrap and the flex-flow shorthand",
    "Align items with justify-content, align-items and align-content, and space them with gap",
  ],
  keyConcepts: ["Flex container / flex item", "Main axis vs cross axis", "flex-direction", "flex-wrap / flex-flow", "justify-content", "align-items", "align-content", "gap"],

  what: `**Flexbox** (the CSS Flexible Box Layout module) is a one-dimensional layout system. Setting \`display: flex\` on an element makes it a **flex container**, and each of its direct children becomes a **flex item**. Items are laid out along a single line, the **main axis**, and can grow, shrink, wrap and be aligned along both that axis and the perpendicular **cross axis**.

"One-dimensional" means Flexbox thinks about one direction at a time: a row or a column. Even when items wrap onto several lines, each line is laid out independently. Two-dimensional layouts where rows and columns must line up are the job of Grid (next module).`,

  why: `Before Flexbox, horizontal layouts were built with floats, \`inline-block\` and table hacks: vertical centering needed tricks, equal-height columns needed faux backgrounds, and whitespace between inline-blocks caused mysterious gaps. Flexbox solves these everyday component problems directly: toolbars, nav bars, button groups, form rows, card footers and centering anything inside anything. It is the default tool for laying out the contents of a component, and it adapts to unknown content sizes, which matters when text is translated or user-generated.`,

  how: `The container defines a **main axis** from \`flex-direction\` (\`row\` = inline direction, left to right in English; \`column\` = block direction, top to bottom). The **cross axis** is perpendicular to it.

1. Items are collected into **flex lines**: one line by default (\`nowrap\`), or as many as needed with \`flex-wrap: wrap\`.
2. Each item's size along the main axis is resolved by the flexing algorithm (next lesson).
3. Leftover main-axis space in each line is distributed by \`justify-content\`.
4. Within each line, items are positioned on the cross axis by \`align-items\` (overridable per item with \`align-self\`); the default \`stretch\` makes them as tall as the line.
5. If there are several lines and extra cross-axis space, \`align-content\` distributes the lines.

\`gap\` inserts fixed space between items (and between lines) before any of this distribution happens.`,

  subtopics: [
    {
      title: "display: flex vs display: inline-flex",
      body: `Both create a flex container for the children. The difference is how the **container itself** behaves on the outside: \`flex\` makes it block-level (takes the full available width, starts on a new line), \`inline-flex\` makes it inline-level (shrink-wraps its content and sits in a line of text, like a button).

Only **direct children** become flex items. Grandchildren are laid out normally inside their parent unless that parent is also a flex container. Text directly inside a flex container is wrapped in an anonymous flex item. Inside a flex container, \`float\` and \`vertical-align\` on items have no effect, and margins between items do not collapse.`,
      code: {
        language: "css",
        code: `.toolbar { display: flex; }          /* block-level container */
.badge   { display: inline-flex; }   /* inline-level container, sits in text */`,
      },
    },
    {
      title: "Main axis, cross axis and flex-direction",
      body: `\`flex-direction\` sets the main axis and its direction:

| Value | Main axis | Cross axis |
|---|---|---|
| \`row\` (default) | inline direction (→ in LTR) | block direction (↓) |
| \`row-reverse\` | inline, reversed (←) | block (↓) |
| \`column\` | block direction (↓) | inline (→) |
| \`column-reverse\` | block, reversed (↑) | inline (→) |

Axes follow the **writing mode**: in a right-to-left language, \`row\` runs right to left, and in vertical writing modes \`row\` runs top to bottom. This is why alignment values are named \`start\`/\`end\`/\`flex-start\`/\`flex-end\` rather than left/right. Every alignment property refers to an axis, never to a physical direction: \`justify-content\` always works on the main axis, so it centres horizontally in a row and vertically in a column.`,
    },
    {
      title: "flex-wrap and flex-flow",
      body: `By default (\`flex-wrap: nowrap\`) all items stay on one line and shrink to fit; if they cannot shrink enough they overflow. \`flex-wrap: wrap\` lets items move onto new lines when the next item does not fit; \`wrap-reverse\` stacks the new lines in the opposite cross direction.

\`flex-flow\` is the shorthand for \`flex-direction\` and \`flex-wrap\`: \`flex-flow: row wrap\`. Wrapping is decided per item using its **hypothetical main size** (its flex-basis clamped by min/max), before growing, so \`flex: 1 1 200px\` with \`wrap\` means "put as many 200px items as fit on a line, then let them grow to fill it".`,
      code: {
        language: "css",
        code: `.tags { display: flex; flex-flow: row wrap; gap: 0.5rem; }`,
      },
    },
    {
      title: "justify-content: distributing main-axis space",
      body: `\`justify-content\` decides what happens to **positive free space** left over on each line after items are sized (if any item has \`flex-grow\`, there is usually no free space left and this property has no visible effect).

- \`flex-start\` / \`start\` (default \`normal\` behaves as start): pack at the start.
- \`flex-end\` / \`end\`, \`center\`.
- \`space-between\`: first and last item touch the edges, equal space between items.
- \`space-around\`: each item gets equal space on both sides (so edge gaps are half the inner gaps).
- \`space-evenly\`: every gap, including the edges, is equal.

\`flex-start\` follows the flex direction (it is the end in \`row-reverse\`), while \`start\` follows the writing mode. If items overflow, \`center\` can push content off the start edge where it cannot be scrolled to; \`safe center\` falls back to start in that case.`,
    },
    {
      title: "align-items, align-content and gap",
      body: `\`align-items\` positions items on the **cross axis within their line**: \`stretch\` (default: items without a fixed cross size fill the line), \`flex-start\`, \`flex-end\`, \`center\`, \`baseline\` (align first text baselines, ideal for mixing font sizes or a label with an input).

\`align-content\` only matters with **multiple lines** (\`flex-wrap: wrap\`) and spare cross space: it distributes the lines with the same keywords as \`justify-content\` plus \`stretch\` (the default, lines share the extra space). On a single-line nowrap container it has no effect.

\`gap\` (\`row-gap\` and \`column-gap\`) adds space **between** items and lines only, never at the outer edges, which replaces the old "margin on every item, negative margin on the container" trick. It has been supported for Flexbox in all major browsers since 2021.`,
      code: {
        language: "css",
        code: `.form-row {
  display: flex;
  align-items: baseline;   /* label text lines up with input text */
  gap: 0.75rem 1rem;       /* row-gap column-gap */
}`,
      },
    },
  ],

  syntax: {
    body: "All container properties with their defaults:",
    code: {
      language: "css",
      code: `.container {
  display: flex;               /* or inline-flex */
  flex-direction: row;         /* row | row-reverse | column | column-reverse */
  flex-wrap: nowrap;           /* nowrap | wrap | wrap-reverse */
  flex-flow: row nowrap;       /* shorthand for the two above */
  justify-content: normal;     /* flex-start | center | flex-end | space-between | space-around | space-evenly */
  align-items: normal;         /* behaves as stretch: stretch | flex-start | center | flex-end | baseline */
  align-content: normal;       /* multi-line only: stretch | flex-start | center | space-between ... */
  gap: 0;                      /* row-gap column-gap */
}`,
    },
  },

  examples: [
    {
      id: "basic-row",
      title: "A toolbar in three declarations",
      level: "basic",
      language: "html",
      code: `<div style="display: flex; align-items: center; gap: 0.5rem;">
  <button>Bold</button>
  <button>Italic</button>
  <span style="font-size: 2rem;">A</span>
</div>`,
      explanation: "The buttons and the span become flex items placed in a row with 0.5rem between them. `align-items: center` centres them vertically against the tallest item (the large `A`). Without `align-items`, the default `stretch` would make the buttons as tall as the line.",
    },
    {
      id: "justify-sim",
      title: "Simulating justify-content",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Returns the x offset of each item for a container width and item widths.
function justify(mode, container, widths) {
  const free = container - widths.reduce((a, b) => a + b, 0);
  const n = widths.length;
  let start = 0, between = 0;
  if (mode === "center") start = free / 2;
  if (mode === "flex-end") start = free;
  if (mode === "space-between") between = n > 1 ? free / (n - 1) : 0;
  if (mode === "space-around") { between = free / n; start = between / 2; }
  if (mode === "space-evenly") { between = free / (n + 1); start = between; }
  const xs = [];
  let x = start;
  for (const w of widths) { xs.push(x); x += w + between; }
  return xs;
}

for (const mode of ["flex-start", "center", "space-between", "space-around", "space-evenly"]) {
  console.log(mode.padEnd(13), justify(mode, 400, [100, 100, 80]));
}`,
      expectedOutput: `flex-start    [ 0, 100, 200 ]
center        [ 60, 160, 260 ]
space-between [ 0, 160, 320 ]
space-around  [ 20, 160, 300 ]
space-evenly  [ 30, 160, 290 ]`,
      explanation: "The 400px container has 120px of free space. `center` puts half (60px) before the first item. `space-between` splits it into 2 gaps of 60px. `space-around` gives each of 3 items 40px split 20/20, so edges get 20px and inner gaps 40px. `space-evenly` makes 4 equal gaps of 30px.",
    },
    {
      id: "column-axis",
      title: "Axes swap in a column",
      level: "advanced",
      language: "css",
      code: `.panel {
  display: flex;
  flex-direction: column;
  justify-content: center;   /* main axis is now vertical: centres top-to-bottom */
  align-items: flex-start;   /* cross axis is horizontal: items hug the left edge */
  min-height: 300px;         /* free main-axis space only exists if the column has a height */
}`,
      explanation: "In a column the main axis is vertical, so `justify-content` controls vertical placement and `align-items` horizontal. `justify-content` only has visible effect if the container is taller than its content, hence the `min-height`. `align-items: flex-start` also stops items stretching to full width, a common surprise in column layouts.",
    },
    {
      id: "real-world-header",
      title: "Real-world: a responsive page header",
      level: "real-world",
      language: "css",
      code: `.site-header {
  display: flex;
  flex-wrap: wrap;            /* nav drops below the logo on narrow screens */
  align-items: center;
  justify-content: space-between;
  gap: 1rem 2rem;
  padding: 1rem clamp(1rem, 4vw, 3rem);
}
.site-header nav ul {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1rem;
  list-style: none;
  margin: 0;
  padding: 0;
}`,
      explanation: "On wide screens the logo and nav sit at opposite ends (`space-between`). When the nav no longer fits, `wrap` moves it to a new line instead of overflowing, and the row-gap of 1rem separates the lines. No media query is needed. The nested list is its own flex container, showing that only direct children are flex items.",
    },
  ],

  visualization: {
    id: "css-flexbox",
    caption: "Switch `flex-direction` between row and column and watch which property moves items horizontally: `justify-content` always follows the main axis. Turn on wrapping with more items and observe that `align-content` only does something once there are two or more lines.",
  },

  internals: `### Formatting context

A flex container establishes a **flex formatting context** for its contents. That is why floats inside it are ignored, item margins never collapse with each other or with the container, and \`vertical-align\` has no effect. The container itself still participates in its parent's formatting context as a block (\`flex\`) or inline box (\`inline-flex\`).

### The layout algorithm, simplified

The spec's flex layout algorithm runs roughly in this order: generate anonymous items for loose text and drop \`display: none\` children; determine the available main and cross space; compute each item's **flex base size** and **hypothetical main size**; collect items into lines (wrap is decided here using hypothetical sizes); **resolve flexible lengths** per line (grow or shrink); compute cross sizes, stretching items where \`align-self: stretch\` applies; then distribute leftover main space (\`justify-content\`, auto margins) and cross space (\`align-content\`, \`align-items\`).

### Cost

Because item sizes can depend on content, the engine may measure each item's content (sometimes twice, e.g. for stretched items whose height depends on width). Deeply nested flex containers with content-sized items can therefore cost more layout work than a fixed grid, though for typical component layouts this is negligible.`,

  mistakes: [
    {
      title: "Expecting justify-content to centre vertically in a row",
      explanation: "`justify-content` works on the main axis. In a row that is horizontal. Vertical centring in a row is `align-items`.",
      wrong: { language: "css", code: `.hero { display: flex; justify-content: center; } /* only horizontal */` },
      right: { language: "css", code: `.hero { display: flex; justify-content: center; align-items: center; min-height: 60vh; }` },
    },
    {
      title: "Using align-content on a single line",
      explanation: "`align-content` distributes flex lines. With the default `nowrap` there is only one line, so it does nothing; use `align-items`.",
      wrong: { language: "css", code: `.row { display: flex; align-content: center; height: 200px; }` },
      right: { language: "css", code: `.row { display: flex; align-items: center; height: 200px; }` },
    },
    {
      title: "Spacing items with margins on every child",
      explanation: "Margins on items leave extra space at one edge and break when items wrap. `gap` only adds space between items and lines.",
      wrong: { language: "css", code: `.list > * { margin-right: 1rem; }\n.list > *:last-child { margin-right: 0; }` },
      right: { language: "css", code: `.list { display: flex; flex-wrap: wrap; gap: 1rem; }` },
    },
    {
      title: "Applying flex properties to grandchildren",
      explanation: "Only direct children are flex items. A wrapper element between the container and the elements you want to align breaks the layout.",
      wrong: { language: "html", code: `<nav style="display:flex"><div><a>One</a><a>Two</a></div></nav>` },
      right: { language: "html", code: `<nav style="display:flex"><a>One</a><a>Two</a></nav>` },
    },
  ],

  bestPractices: [
    "Use Flexbox for one-dimensional component layouts: toolbars, nav items, form rows, button groups.",
    "Space items with `gap`, not margins on children.",
    "Use `align-items: baseline` when aligning text of different sizes or labels with inputs.",
    "Add `flex-wrap: wrap` to rows whose content may not fit at narrow widths, instead of reaching for a media query.",
    "Think in axes (main/cross, start/end), not left/right, so layouts work in RTL and vertical writing modes.",
    "Inspect flex containers with the DevTools flexbox overlay to see lines, free space and gaps.",
  ],

  interview: [
    {
      question: "What is the difference between justify-content, align-items and align-content?",
      answer: "`justify-content` distributes free space along the main axis within each line. `align-items` positions items on the cross axis within their line (and can be overridden per item by `align-self`). `align-content` distributes the flex lines themselves along the cross axis, so it only has an effect when there are multiple lines and spare cross space.",
      level: "beginner",
    },
    {
      question: "Why is Flexbox described as one-dimensional when items can wrap onto several rows?",
      answer: "Each flex line is laid out independently: item sizes and positions in one line do not affect another, so columns do not line up across lines. Flexbox controls one axis at a time. When you need items aligned in both rows and columns simultaneously, use Grid.",
      level: "intermediate",
    },
    {
      question: "What is the difference between flex-start and start?",
      answer: "`flex-start` refers to the start of the flex direction, so in `row-reverse` it is the right edge in LTR. `start` refers to the start of the writing mode regardless of direction. They differ only for reversed directions.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "axes-for",
      title: "Map flex-direction to physical axes",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`axes(direction)\` for a left-to-right, horizontal writing mode. It returns \`{ main, cross, mainStart }\` where \`main\` and \`cross\` are \`"horizontal"\` or \`"vertical"\`, and \`mainStart\` is the physical edge where items begin: \`"left"\`, \`"right"\`, \`"top"\` or \`"bottom"\`.`,
      requirements: ["Handle row, row-reverse, column and column-reverse", "Default to row for unknown values"],
      input: `axes("column-reverse")`,
      expectedOutput: `{ main: "vertical", cross: "horizontal", mainStart: "bottom" }`,
      starter: `function axes(direction) {
  return { main: "horizontal", cross: "vertical", mainStart: "left" };
}
`,
      hints: [
        "Decide first whether the direction starts with `column`.",
        "The `-reverse` suffix only flips `mainStart`, not which axis is main.",
      ],
      tests: [
        { description: "row", call: `axes("row")`, expected: { main: "horizontal", cross: "vertical", mainStart: "left" } },
        { description: "column", call: `axes("column")`, expected: { main: "vertical", cross: "horizontal", mainStart: "top" } },
        { description: "row-reverse", call: `axes("row-reverse")`, expected: { main: "horizontal", cross: "vertical", mainStart: "right" } },
        { description: "column-reverse", call: `axes("column-reverse")`, expected: { main: "vertical", cross: "horizontal", mainStart: "bottom" }, hidden: true },
      ],
      solution: `function axes(direction) {
  const isColumn = direction.startsWith("column");
  const reversed = direction.endsWith("-reverse");
  const main = isColumn ? "vertical" : "horizontal";
  const cross = isColumn ? "horizontal" : "vertical";
  const mainStart = isColumn ? (reversed ? "bottom" : "top") : (reversed ? "right" : "left");
  return { main, cross, mainStart };
}`,
      explanation: "`column` swaps which axis is main; `-reverse` flips where the main axis starts. The cross axis is always the other one. In real CSS the physical results also depend on `direction` and `writing-mode`.",
    },
    {
      kind: "code",
      id: "space-around-gaps",
      title: "Compute the gaps produced by justify-content",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`gaps(mode, container, widths)\` that returns an array of **n + 1** numbers: the space before the first item, between each pair, and after the last item, for \`mode\` in \`"flex-start"\`, \`"center"\`, \`"space-between"\`, \`"space-around"\`, \`"space-evenly"\`. If free space is negative, treat it as 0 for the distributed modes and put all items at the start (spaces of 0, with the last entry equal to the (negative) free space).`,
      requirements: ["Return n + 1 numbers", "Handle one item for space-between (behaves like flex-start)", "Handle overflow"],
      input: `gaps("space-around", 400, [100, 100, 80])`,
      expectedOutput: `[20, 40, 40, 20]`,
      starter: `function gaps(mode, container, widths) {
  const free = container - widths.reduce((a, b) => a + b, 0);
  return [free / 2, 0, 0, free / 2];
}
`,
      hints: [
        "Compute `free` and an array of zeros of length n + 1.",
        "space-between: inner entries are free / (n - 1); space-around: inner are free / n, edges half that; space-evenly: all are free / (n + 1).",
        "For overflow, return n zeros followed by `free`.",
      ],
      tests: [
        { description: "space-around", call: `gaps("space-around", 400, [100, 100, 80])`, expected: [20, 40, 40, 20] },
        { description: "space-evenly", call: `gaps("space-evenly", 400, [100, 100, 80])`, expected: [30, 30, 30, 30] },
        { description: "space-between", call: `gaps("space-between", 300, [100, 100])`, expected: [0, 100, 0] },
        { description: "flex-start", call: `gaps("flex-start", 300, [100, 100])`, expected: [0, 0, 100] },
        { description: "center", call: `gaps("center", 300, [100])`, expected: [100, 100] },
        { description: "space-between with one item", call: `gaps("space-between", 300, [100])`, expected: [0, 200], hidden: true },
        { description: "overflow", call: `gaps("space-evenly", 150, [100, 100])`, expected: [0, 0, -50], hidden: true },
      ],
      solution: `function gaps(mode, container, widths) {
  const n = widths.length;
  const free = container - widths.reduce((a, b) => a + b, 0);
  const out = new Array(n + 1).fill(0);
  if (free < 0) { out[n] = free; return out; }
  if (mode === "center") { out[0] = free / 2; out[n] = free / 2; }
  else if (mode === "space-between" && n > 1) { for (let i = 1; i < n; i++) out[i] = free / (n - 1); }
  else if (mode === "space-around") {
    const each = free / n;
    for (let i = 1; i < n; i++) out[i] = each;
    out[0] = each / 2; out[n] = each / 2;
  }
  else if (mode === "space-evenly") { out.fill(free / (n + 1)); }
  else { out[n] = free; }
  return out;
}`,
      explanation: "Each mode is a rule for splitting the same free space. `space-around` gives every item equal margins on both sides, which is why edge gaps are half the inner gaps. With one item, `space-between` falls back to start alignment. Real browsers also fall back on overflow for the distributed modes.",
    },
    {
      kind: "self-check",
      id: "card-footer",
      title: "Lay out a card footer",
      difficulty: "easy",
      language: "css",
      prompt: "A card footer contains a price (`.price`, large text), a small 'per month' label (`.unit`) and a button. Write CSS so the price and label sit together on the left with their text baselines aligned, the button sits on the right, there is 0.5rem between the price and label, and on very narrow cards the button wraps below instead of overflowing.",
      requirements: ["Use Flexbox on the footer", "Baseline-align the text", "Allow wrapping"],
      hints: ["Group price and label in a wrapper that is itself a flex container.", "`justify-content: space-between` pushes the two groups apart."],
      checklist: [
        "The footer has `display: flex`, `flex-wrap: wrap` and a `gap`",
        "The footer uses `justify-content: space-between` (or an auto margin on the button)",
        "The price group uses `display: flex; align-items: baseline; gap: 0.5rem`",
        "The footer aligns its two groups with `align-items: center`",
      ],
      solution: `.card-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}
.card-footer .price-group {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
}
.price { font-size: 2rem; font-weight: 700; }
.unit  { font-size: 0.875rem; color: #64748b; }`,
      explanation: "Two nested flex containers each do one job: the footer spreads two groups apart and wraps them when needed; the price group aligns different font sizes on a common baseline.",
    },
  ],

  quiz: [
    {
      id: "q-direction-column",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "In `flex-direction: column`, which property centres items vertically?",
      options: ["align-items", "justify-content", "align-content", "vertical-align"],
      answer: 1,
      optionNotes: ["In a column, align-items works horizontally (cross axis).", null, "Only distributes multiple lines.", "Has no effect on flex items."],
      explanation: "The main axis of a column is vertical and `justify-content` always works on the main axis.",
    },
    {
      id: "q-space-evenly",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A 500px row contains two 100px items with `justify-content: space-evenly`. Where does the second item start?",
      options: ["200px", "300px", "400px", "250px"],
      answer: 1,
      explanation: "Free space is 300px split into 3 gaps of 100px: first item at 100px, second at 100 + 100 + 100 = 300px.",
    },
    {
      id: "q-align-content",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`align-content: center` has an effect on a `flex-wrap: nowrap` container.",
      answer: false,
      explanation: "A nowrap container has a single line; `align-content` only distributes multiple lines.",
    },
    {
      id: "q-gap-edges",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which statements about `gap` in a flex container are true? (Select all that apply)",
      options: ["It adds space between items", "It adds space between wrapped lines", "It adds space between the container edge and the first item", "It can be split into row-gap and column-gap"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "gap never applies at the outer edges; use padding on the container.", null],
      explanation: "`gap` only separates items and lines, never the edges.",
    },
    {
      id: "q-flow",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which shorthand property sets both `flex-direction` and `flex-wrap`?",
      accepted: ["flex-flow"],
      explanation: "`flex-flow: column wrap` sets both at once.",
    },
  ],

  recap: [
    "`display: flex` makes direct children flex items laid out along one main axis; `inline-flex` makes the container inline-level.",
    "`flex-direction` sets the main axis; the cross axis is perpendicular, and both follow the writing mode.",
    "`flex-wrap: wrap` allows multiple independent lines; `flex-flow` sets direction and wrap together.",
    "`justify-content` distributes main-axis free space; `align-items` positions items across each line; `align-content` distributes lines.",
    "`gap` spaces items and lines without affecting outer edges.",
  ],

  flashcards: [
    { id: "fc-main-axis", kind: "definition", front: "What defines the main axis of a flex container?", back: "`flex-direction` (row = inline direction, column = block direction), interpreted in the current writing mode." },
    { id: "fc-justify", kind: "concept", front: "Which axis does `justify-content` work on?", back: "Always the main axis." },
    { id: "fc-align-content", kind: "mistake", front: "Why does `align-content` do nothing?", back: "It only distributes multiple flex lines; add `flex-wrap: wrap` or use `align-items`." },
    { id: "fc-space-around", kind: "concept", front: "space-around vs space-evenly?", back: "space-around: equal space around each item (edges get half). space-evenly: all gaps including edges are equal." },
  ],

  references: [
    { label: "MDN: Basic concepts of flexbox", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_flexible_box_layout/Basic_concepts_of_flexbox" },
    { label: "MDN: Aligning items in a flex container", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_flexible_box_layout/Aligning_items_in_a_flex_container" },
    { label: "W3C: CSS Flexible Box Layout Module Level 1", url: "https://www.w3.org/TR/css-flexbox-1/" },
  ],
};

export default lesson;
