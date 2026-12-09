import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "grid-tracks-and-placement",
  title: "Grid Tracks, Lines and Placement",
  level: "intermediate",
  minutes: 40,
  summary: "Define two-dimensional layouts with display: grid, explicit tracks (px, %, fr, repeat, minmax), gaps, line-based placement with span and negative numbers, named lines and grid-template-areas.",
  objectives: [
    "Create an explicit grid with grid-template-columns, grid-template-rows and gap",
    "Explain how the fr unit shares leftover space and how minmax() constrains tracks",
    "Place items by line numbers, negative line numbers, span and named lines",
    "Describe a page layout visually with grid-template-areas",
  ],
  keyConcepts: ["Grid container / grid item", "Tracks, lines, cells, areas", "fr unit", "repeat() and minmax()", "gap", "grid-column / grid-row", "Negative line numbers and span", "grid-template-areas"],

  what: `**CSS Grid Layout** is a two-dimensional layout system: you define **rows and columns at the same time** on a container, and then place the container's children into the cells of that grid. Setting \`display: grid\` (or \`inline-grid\`) makes an element a **grid container**; its direct children become **grid items**.

The grid is made of **tracks** (rows and columns), separated by numbered **grid lines**. The intersection of one row and one column is a **cell**; any rectangle of cells is a **grid area**. You size tracks with \`grid-template-columns\` / \`grid-template-rows\` and add space between them with \`gap\`.`,

  why: `Before Grid, two-dimensional layouts were built with floats, tables or nested Flexbox rows, all of which couple the layout to the HTML structure and break when content changes size. A dashboard with a sidebar spanning two rows, a header across the top and cards aligned in both directions needed wrapper divs and magic numbers.

Grid moves the layout into CSS: the HTML stays semantic and flat, the container describes the structure, and items are placed by line or by name. Columns line up across rows automatically, the \`fr\` unit removes percentage arithmetic with gutters, and a media query can rearrange the whole page by rewriting one \`grid-template-areas\` declaration.`,

  how: `Layout happens in three steps:

1. **Define the explicit grid.** \`grid-template-columns: 240px 1fr 2fr\` creates three column tracks and four column lines (1 to 4). Rows work the same way. \`gap\` inserts gutters between tracks (never at the outer edges).
2. **Place items.** Each item is put into an area, either explicitly (\`grid-column: 2 / 4\`, \`grid-area: sidebar\`) or by the **auto-placement** algorithm, which fills the next free cell in row order.
3. **Size the tracks.** The *track sizing algorithm* resolves fixed sizes first (px, %, em), then content-based sizes (\`auto\`, \`min-content\`, \`max-content\`), and finally distributes the remaining free space to \`fr\` tracks in proportion to their flex factors.

Items are then aligned inside their areas (by default they **stretch** to fill the area in both directions).`,

  subtopics: [
    {
      title: "Tracks, the fr unit, repeat() and minmax()",
      body: `Track sizes can be any length, a percentage of the container, a content keyword (\`auto\`, \`min-content\`, \`max-content\`) or a **flexible length** in \`fr\`.

- \`1fr\` means "one share of the **leftover** space after fixed tracks and gaps are removed". \`1fr 2fr\` splits it 1:2. Because gaps are subtracted first, \`repeat(3, 1fr)\` with a gap gives three equal columns with no percentage maths.
- \`1fr\` is really \`minmax(auto, 1fr)\`: a flexible track never shrinks below its content's minimum size. A long URL can therefore make a \`1fr\` column wider than its siblings. Use \`minmax(0, 1fr)\` to allow truly equal columns.
- \`repeat(4, 1fr)\` repeats a pattern; \`repeat(2, 100px 1fr)\` repeats a pair.
- \`minmax(200px, 1fr)\` sets a track's minimum and maximum: at least 200px, at most one share of free space.`,
      code: {
        language: "css",
        code: `.layout {
  display: grid;
  grid-template-columns: 240px minmax(0, 1fr) 2fr; /* fixed, flexible, flexible */
  grid-template-rows: auto 1fr auto;               /* header, content, footer */
  gap: 1.5rem 1rem;                                /* row-gap column-gap */
  min-height: 100dvh;
}`,
      },
    },
    {
      title: "Line-based placement, span and negative numbers",
      body: `Lines are numbered from 1 at the start edge. They are also numbered **negatively from the end**: \`-1\` is always the last line of the *explicit* grid. So \`grid-column: 1 / -1\` spans the full width whatever the column count.

- \`grid-column: 2 / 4\` → from line 2 to line 4 (two columns).
- \`grid-column: 2 / span 3\` → start at line 2, cover three tracks.
- \`grid-row: span 2\` → let auto-placement choose the start, but take two rows.
- \`grid-area: 1 / 1 / 3 / 2\` → row-start / column-start / row-end / column-end.

In a right-to-left document, line 1 is on the right: Grid is writing-mode aware.`,
      code: {
        language: "css",
        code: `.hero    { grid-column: 1 / -1; }          /* full width */
.feature { grid-column: span 2; grid-row: span 2; }
.aside   { grid-column: -2 / -1; }          /* always the last column */`,
      },
    },
    {
      title: "Named lines",
      body: `Line names go in square brackets inside the track list: \`grid-template-columns: [full-start] 1fr [content-start] minmax(0, 60rem) [content-end] 1fr [full-end]\`. Items can then use \`grid-column: content\`, because a pair of lines named \`content-start\` / \`content-end\` implicitly defines an area called \`content\`.

This "full-bleed" pattern lets article text sit in a readable centre column while images break out with \`grid-column: full\`, without wrapper elements. A line can have several names: \`[sidebar-end main-start]\`.`,
      code: {
        language: "css",
        code: `.article {
  display: grid;
  grid-template-columns:
    [full-start] 1fr
    [content-start] minmax(0, 65ch) [content-end]
    1fr [full-end];
}
.article > * { grid-column: content; }
.article > .bleed { grid-column: full; }`,
      },
    },
    {
      title: "grid-template-areas",
      body: `\`grid-template-areas\` draws the layout as ASCII art. Each string is a row; each word is a cell; repeating a name across adjacent cells creates a **rectangular** area; a \`.\` is an empty cell. Items join an area with \`grid-area: name\`.

Rules: every row must have the same number of cells, and each named area must be a single rectangle (an L-shape makes the whole declaration invalid). Naming areas also creates named lines (\`header-start\`, \`header-end\`), so line-based and area-based placement can be mixed.`,
      code: {
        language: "css",
        code: `.page {
  display: grid;
  grid-template-columns: 220px 1fr;
  grid-template-rows: auto 1fr auto;
  grid-template-areas:
    "header header"
    "nav    main"
    "footer footer";
}
.page > header { grid-area: header; }
.page > nav    { grid-area: nav; }
.page > main   { grid-area: main; }
.page > footer { grid-area: footer; }`,
      },
    },
    {
      title: "gap and the grid shorthand",
      body: `\`gap\` (formerly \`grid-gap\`, which remains a legacy alias) is shorthand for \`row-gap\` and \`column-gap\`. Gaps are gutters between tracks only: they never appear before the first or after the last track, which is why grid layouts need no negative-margin hacks.

The \`grid-template\` shorthand combines rows, columns and areas, and \`grid\` additionally resets the implicit-grid properties. Both are compact but easy to misread; most teams write the longhands.`,
    },
  ],

  syntax: {
    body: "The core grid properties on the container and on items:",
    code: {
      language: "css",
      code: `/* Container */
.grid {
  display: grid;                                   /* or inline-grid */
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-template-rows: auto 1fr;
  grid-template-areas: "a a b" "c d b";
  gap: 1rem;                                       /* row-gap + column-gap */
}

/* Items */
.item-1 { grid-column: 1 / 3; grid-row: 1; }       /* start / end lines */
.item-2 { grid-column: 2 / span 2; }               /* start + track count */
.item-3 { grid-column: 1 / -1; }                   /* full explicit width */
.item-4 { grid-area: b; }                          /* by area name */`,
    },
  },

  examples: [
    {
      id: "three-columns",
      title: "A three-column grid with gaps",
      level: "basic",
      language: "html",
      code: `<style>
  .cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; }
  .cards > div { padding: 1rem; background: #e0f2fe; }
</style>
<div class="cards">
  <div>1</div><div>2</div><div>3</div>
  <div>4</div><div>5</div>
</div>`,
      explanation: "Five items flow into a three-column grid: 1–3 fill the first row, 4–5 start the second. The fifth item does not stretch to fill the row; the sixth cell simply stays empty. Columns are equal because each gets one share of the space left after the two 1rem gaps.",
    },
    {
      id: "fr-resolution",
      title: "How the fr unit resolves",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// grid-template-columns: 240px 1fr 2fr; gap: 24px; container width 960px
const container = 960;
const gap = 24;
const fixed = 240;
const frFactors = [1, 2];

const gaps = gap * (1 + frFactors.length - 1);   // 3 tracks → 2 gaps
const free = container - fixed - gaps;
const frSize = free / frFactors.reduce((a, b) => a + b, 0);

console.log("free space:", free);
console.log("1fr =", frSize + "px");
console.log("columns:", [fixed, ...frFactors.map((f) => f * frSize)]);`,
      expectedOutput: `free space: 672
1fr = 224px
columns: [ 240, 224, 448 ]`,
      explanation: "Fixed tracks and gaps are subtracted first; the remaining 672px is divided by the sum of the flex factors (3). This is why fr tracks never overflow because of gaps, unlike `33.33%` columns plus gutters.",
    },
    {
      id: "negative-lines",
      title: "Negative line numbers and span",
      level: "advanced",
      language: "css",
      code: `.dashboard {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  grid-auto-rows: 160px;
  gap: 1rem;
}
.dashboard .title   { grid-column: 1 / -1; }          /* lines 1 → 5 */
.dashboard .chart   { grid-column: span 3; grid-row: span 2; }
.dashboard .alerts  { grid-column: -2 / -1; grid-row: 2 / span 2; }

@media (width < 48rem) {
  .dashboard { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .dashboard .chart { grid-column: 1 / -1; }          /* still full width */
}`,
      explanation: "`1 / -1` and `-2 / -1` keep meaning \"full width\" and \"last column\" when the media query halves the column count, so items need no per-breakpoint rewrites. `span` lets the size be declared independently of the start position.",
    },
    {
      id: "holy-grail-areas",
      title: "Real-world: an app shell with grid-template-areas",
      level: "real-world",
      language: "css",
      code: `.app {
  display: grid;
  min-height: 100dvh;
  grid-template-columns: 1fr;
  grid-template-rows: auto auto 1fr auto;
  grid-template-areas: "header" "nav" "main" "footer";
}
.app > header { grid-area: header; }
.app > nav    { grid-area: nav; }
.app > main   { grid-area: main; min-width: 0; }
.app > footer { grid-area: footer; }

@media (width >= 64rem) {
  .app {
    grid-template-columns: 16rem minmax(0, 1fr);
    grid-template-rows: auto 1fr auto;
    grid-template-areas:
      "header header"
      "nav    main"
      "footer footer";
  }
}`,
      explanation: "Mobile is a single column; the desktop layout is one declaration that redraws the map. The HTML order (header, nav, main, footer) stays logical for keyboard and screen-reader users. `min-width: 0` and `minmax(0, 1fr)` stop wide content such as code blocks from blowing out the main column.",
    },
  ],

  visualization: {
    id: "css-grid",
    caption: "Change the column and row templates and the gap, then move an item by editing its start and end lines. Watch the line numbers along the edges: negative numbers count back from the end, and `span` changes the size without changing the start.",
  },

  internals: `### The grid formatting context

A grid container establishes a new **grid formatting context**. Floats do not intrude, margins of the container do not collapse with its items' margins, and \`float\`, \`clear\` and \`vertical-align\` have no effect on grid items. Each item is **blockified**: an inline \`<span>\` placed in a grid computes to \`display: block\`.

### Placement before sizing

The engine first runs **placement**: it resolves every item to a definite area, creating implicit tracks if an item is placed beyond the explicit grid. Only then does the **track sizing algorithm** run, once for columns and then for rows (and possibly again when row sizes change content widths). It initialises each track's base size and growth limit, resolves intrinsic sizes from the items spanning it, maximises tracks up to their growth limits, then **expands flexible tracks**: it finds the size of \`1fr\` such that the fr tracks fill the free space without any fr track going below its base size.

### Why 1fr can be unequal

Because \`1fr\` is \`minmax(auto, 1fr)\`, its base size is the items' *min-content* contribution. If one column contains an unbreakable string, its base size exceeds the computed fr size and the algorithm treats that track as inflexible, redistributing the rest. \`minmax(0, 1fr)\` sets the base size to 0, so all fr tracks are equal and the long content overflows (or wraps with \`overflow-wrap: anywhere\`) instead.`,

  mistakes: [
    {
      title: "Using percentages plus gap",
      explanation: "Percentage tracks do not account for gaps, so three 33.33% columns plus two gaps overflow the container.",
      wrong: { language: "css", code: `.grid { display: grid; grid-template-columns: 33.33% 33.33% 33.33%; gap: 2rem; } /* overflows by 4rem */` },
      right: { language: "css", code: `.grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 2rem; }` },
    },
    {
      title: "Expecting 1fr columns to always be equal",
      explanation: "`1fr` has an automatic minimum, so a long word or wide image makes its column wider. Use `minmax(0, 1fr)` when columns must be equal.",
      wrong: { language: "css", code: `.cols { grid-template-columns: 1fr 1fr; } /* a long URL widens one column */` },
      right: { language: "css", code: `.cols { grid-template-columns: repeat(2, minmax(0, 1fr)); }\n.cols > * { overflow-wrap: anywhere; }` },
    },
    {
      title: "Non-rectangular or ragged grid-template-areas",
      explanation: "If rows have different cell counts, or an area forms an L-shape, the whole declaration is invalid and silently ignored.",
      wrong: { language: "css", code: `grid-template-areas:\n  "header header"\n  "nav main main"     /* 3 cells vs 2 */\n  "nav footer";` },
      right: { language: "css", code: `grid-template-areas:\n  "header header"\n  "nav    main"\n  "nav    footer";` },
    },
    {
      title: "Treating -1 as the last implicit line",
      explanation: "Negative numbers count from the end of the explicit grid only. With no `grid-template-columns`, `1 / -1` spans just the single implicit column.",
      wrong: { language: "css", code: `.list { display: grid; grid-auto-flow: column; }\n.list .banner { grid-column: 1 / -1; } /* only spans one column */` },
      right: { language: "css", code: `.list { display: grid; grid-template-columns: repeat(4, 1fr); }\n.list .banner { grid-column: 1 / -1; }` },
    },
  ],

  bestPractices: [
    "Use `gap` instead of margins on items for gutters.",
    "Prefer `minmax(0, 1fr)` for columns that must stay equal and must not be blown out by content.",
    "Use `1 / -1` for full-width items so they survive column-count changes.",
    "Describe page-level layouts with `grid-template-areas`; it is self-documenting and easy to change per breakpoint.",
    "Keep source order meaningful; do not use placement to reorder content in a way that confuses keyboard and screen-reader order.",
    "Inspect grids with the DevTools grid overlay (line numbers, names and areas).",
  ],

  interview: [
    {
      question: "What does the fr unit represent and how is it different from a percentage?",
      answer: "`fr` is a share of the free space left after fixed-size tracks, content-sized tracks and gaps are subtracted. Percentages are relative to the container's full size and ignore gaps, so percentage columns plus gaps overflow. Also, `1fr` has an automatic minimum (`minmax(auto, 1fr)`) so it will not shrink below its content.",
      level: "intermediate",
    },
    {
      question: "When would you choose grid-template-areas over line numbers?",
      answer: "For page or component skeletons where each item has a semantic role (header, sidebar, main). Areas are readable, and a media query can rearrange the layout by redefining only the template. Line numbers suit repetitive or data-driven placement such as spanning cards or a calendar.",
      level: "intermediate",
    },
    {
      question: "Why might a `1fr` column be wider than the other `1fr` columns?",
      answer: "Because `1fr` is `minmax(auto, 1fr)`: its minimum is the min-content size of its items. An unbreakable string or a fixed-width image raises that minimum. Using `minmax(0, 1fr)` removes the content minimum.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "resolve-tracks",
      title: "Resolve fixed and fr tracks",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`resolveTracks(container, gap, tracks)\` that returns the pixel size of each track.

- \`tracks\` is an array of strings, each either \`"<n>px"\` or \`"<n>fr"\` (n may be a decimal).
- Subtract fixed tracks and the gaps between tracks from \`container\`, then divide the remaining space between fr tracks in proportion to their factors.
- If the free space is negative, fr tracks get 0.
- Round each result to 2 decimal places (\`Math.round(x * 100) / 100\`).`,
      requirements: ["Parse px and fr tracks", "Account for (tracks - 1) gaps", "Clamp negative free space to 0", "Round to 2 decimals"],
      input: `resolveTracks(960, 24, ["240px", "1fr", "2fr"])`,
      expectedOutput: `[240, 224, 448]`,
      starter: `function resolveTracks(container, gap, tracks) {
  const share = container / tracks.length;
  return tracks.map(() => share);
}
`,
      hints: [
        "Split tracks into fixed sizes and fr factors with `parseFloat` and `endsWith`.",
        "free = container - sum(fixed) - gap * (tracks.length - 1); frSize = free / sum(factors).",
        "Use `Math.max(0, free)` and guard against a factor sum of 0.",
      ],
      tests: [
        { description: "fixed plus fr tracks", call: `resolveTracks(960, 24, ["240px", "1fr", "2fr"])`, expected: [240, 224, 448] },
        { description: "equal fr tracks with gaps", call: `resolveTracks(1000, 20, ["1fr", "1fr", "1fr", "1fr"])`, expected: [235, 235, 235, 235] },
        { description: "only fixed tracks", call: `resolveTracks(500, 10, ["100px", "200px"])`, expected: [100, 200] },
        { description: "fractional factors", call: `resolveTracks(700, 0, ["100px", "0.5fr", "1fr"])`, expected: [100, 200, 400], hidden: true },
        { description: "negative free space clamps fr to 0", call: `resolveTracks(300, 20, ["200px", "200px", "1fr"])`, expected: [200, 200, 0], hidden: true },
        { description: "rounds to two decimals", call: `resolveTracks(1000, 0, ["1fr", "1fr", "1fr"])`, expected: [333.33, 333.33, 333.33], hidden: true },
      ],
      solution: `function resolveTracks(container, gap, tracks) {
  let fixed = 0;
  let factors = 0;
  for (const t of tracks) {
    if (t.endsWith("fr")) factors += parseFloat(t);
    else fixed += parseFloat(t);
  }
  const free = Math.max(0, container - fixed - gap * (tracks.length - 1));
  const frSize = factors > 0 ? free / factors : 0;
  return tracks.map((t) => {
    const size = t.endsWith("fr") ? parseFloat(t) * frSize : parseFloat(t);
    return Math.round(size * 100) / 100;
  });
}`,
      explanation: "This mirrors the final step of the track sizing algorithm in the simple case where no item imposes a content minimum: fixed tracks and gutters claim their space first, and the leftover is the \"free space\" shared by flex factor. Real browsers also respect each fr track's min-content base size, which is why `minmax(0, 1fr)` matters.",
    },
    {
      kind: "self-check",
      id: "magazine-layout",
      title: "Build a magazine layout with areas and named lines",
      difficulty: "medium",
      language: "css",
      prompt: "Write CSS for an `<article class=\"story\">` whose children are `h1`, `.lede`, `figure`, `p` (several) and `aside.pullquote`. On wide screens: a full-bleed figure, body text in a centred column of at most 65ch, and the pull quote in a right margin column next to the text. On narrow screens everything stacks in the text column.",
      requirements: ["Use named lines for full-bleed and content columns", "Use negative or named lines rather than hard-coded counts", "Keep source order unchanged"],
      hints: ["Define `[full-start] … [content-start] … [content-end] … [full-end]` lines.", "Add an extra named column for the margin on wide screens inside a media query."],
      checklist: [
        "`.story` is `display: grid` with named lines for full and content",
        "All children default to `grid-column: content`",
        "The figure uses `grid-column: full` (or `1 / -1`)",
        "The content column uses `minmax(0, 65ch)` or similar",
        "On wide screens the pull quote is placed in a separate margin column by name; on narrow screens it stays in the content column",
      ],
      solution: `.story {
  display: grid;
  column-gap: 2rem;
  grid-template-columns:
    [full-start] minmax(1rem, 1fr)
    [content-start] minmax(0, 65ch) [content-end]
    minmax(1rem, 1fr) [full-end];
}
.story > * { grid-column: content; }
.story > figure { grid-column: full; }

@media (width >= 72rem) {
  .story {
    grid-template-columns:
      [full-start] 1fr
      [content-start] minmax(0, 65ch) [content-end margin-start]
      16rem [margin-end] 1fr [full-end];
  }
  .story > .pullquote { grid-column: margin; grid-row: span 3; }
}`,
      explanation: "Named lines make the intent obvious and survive changes to the number of columns. A line can carry two names (`content-end margin-start`). The pull quote stays in its source position, so reading order is unaffected; only its visual column changes on wide screens.",
    },
  ],

  quiz: [
    {
      id: "q-fr",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A 1000px grid has `grid-template-columns: 200px 1fr 1fr` and `gap: 50px`. How wide is each fr column?",
      options: ["400px", "350px", "300px", "333px"],
      answer: 1,
      optionNotes: ["That ignores the two gaps.", null, "That subtracts the gaps twice.", "That treats all three columns as flexible."],
      explanation: "1000 − 200 − 2 × 50 = 700px of free space, shared by 2fr → 350px each.",
    },
    {
      id: "q-neg",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "In a grid with `grid-template-columns: repeat(5, 1fr)`, what does `grid-column: 1 / -1` do?",
      options: ["Places the item in column 1 only", "Spans all five columns", "Spans four columns", "It is invalid"],
      answer: 1,
      explanation: "`-1` is the last explicit line (line 6 here), so the item spans from the first to the last line.",
    },
    {
      id: "q-areas-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why is this layout ignored?",
      code: { language: "css", code: `grid-template-areas:\n  "a a b"\n  "a c c"\n  "d d d";` },
      options: ["Area names must be longer than one letter", "Area `a` is not a rectangle", "Rows must be on one line", "`d` is used three times"],
      answer: 1,
      explanation: "`a` covers cells (1,1), (1,2) and (2,1): an L-shape. Every named area must form a rectangle, otherwise the declaration is invalid.",
    },
    {
      id: "q-minmax",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "`1fr` is equivalent to `minmax(0, 1fr)`.",
      answer: false,
      explanation: "`1fr` is `minmax(auto, 1fr)`; its minimum is the content's minimum size, so content can make a 1fr column wider.",
    },
    {
      id: "q-span",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the declaration so an item starts at line 2 and covers three columns: `grid-column: 2 / ____ 3;`",
      accepted: ["span"],
      explanation: "`span n` counts tracks from the start line.",
    },
  ],

  recap: [
    "`display: grid` creates a grid formatting context; direct children become grid items.",
    "Tracks are sized with lengths, percentages, content keywords, `fr`, `repeat()` and `minmax()`.",
    "`fr` shares free space after fixed tracks and gaps; `1fr` = `minmax(auto, 1fr)`.",
    "Place items with line numbers (negative from the end), `span`, named lines or `grid-template-areas`.",
    "`gap` adds gutters between tracks only.",
    "Areas must be rectangles and every row of the template needs the same number of cells.",
  ],

  flashcards: [
    { id: "fc-fr", kind: "definition", front: "What is `1fr`?", back: "One share of the free space left after fixed tracks and gaps; really `minmax(auto, 1fr)`." },
    { id: "fc-full-width", kind: "syntax", front: "Make an item span the whole explicit grid width?", back: "`grid-column: 1 / -1;`" },
    { id: "fc-equal", kind: "mistake", front: "Why is one of my `1fr` columns wider?", back: "Content minimum (auto). Use `minmax(0, 1fr)`." },
    { id: "fc-areas", kind: "concept", front: "Constraint on grid-template-areas?", back: "Equal cell count per row; every named area must be a rectangle; `.` is an empty cell." },
  ],

  references: [
    { label: "MDN: Basic concepts of grid layout", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout/Basic_concepts_of_grid_layout" },
    { label: "MDN: grid-template-areas", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/grid-template-areas" },
    { label: "MDN: Grid layout using named grid lines", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout/Grid_layout_using_named_grid_lines" },
    { label: "W3C: CSS Grid Layout Module Level 2", url: "https://www.w3.org/TR/css-grid-2/" },
  ],
};

export default lesson;
