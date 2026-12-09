import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "implicit-grid-and-auto-placement",
  title: "Implicit Grid, Auto-placement, Intrinsic Sizing and Alignment",
  level: "intermediate",
  minutes: 40,
  summary: "Let the grid grow by itself with implicit tracks and grid-auto-flow, build responsive card grids with auto-fill/auto-fit and minmax(), size tracks by content, and align items and tracks.",
  objectives: [
    "Explain the difference between explicit and implicit tracks and size implicit tracks with grid-auto-rows/columns",
    "Predict auto-placement for row, column and dense flow",
    "Choose between auto-fill and auto-fit for media-query-free responsive grids",
    "Size tracks with min-content, max-content, auto and fit-content(), and align items and tracks with the box alignment properties",
  ],
  keyConcepts: ["Explicit vs implicit grid", "grid-auto-rows / grid-auto-columns", "grid-auto-flow: row | column | dense", "repeat(auto-fill | auto-fit, minmax())", "min-content / max-content / fit-content()", "justify-items / align-items / place-items", "justify-content / align-content", "justify-self / align-self"],

  what: `The **explicit grid** is the set of tracks you declare with \`grid-template-*\`. When there are more items than explicit cells, or an item is placed outside the declared lines, the browser adds **implicit tracks**. Their size comes from \`grid-auto-rows\` and \`grid-auto-columns\` (default \`auto\`).

The **auto-placement algorithm** decides where items without an explicit position go. \`grid-auto-flow\` controls it: fill row by row (default), column by column, and optionally \`dense\` to back-fill holes.

On top of placement, Grid supports **intrinsic track sizes** (\`min-content\`, \`max-content\`, \`fit-content()\`), the **auto-repeat** forms \`repeat(auto-fill, …)\` and \`repeat(auto-fit, …)\`, and the **box alignment** properties that position items within their areas and tracks within the container.`,

  why: `Most real grids hold a variable amount of content: a product list from an API, a photo gallery, search results. You cannot declare one row per item in CSS, and you rarely want a media query for every possible width.

Implicit rows and \`grid-auto-rows\` let the grid grow with the data. \`repeat(auto-fill, minmax(16rem, 1fr))\` produces as many columns as fit, which is a complete responsive card grid in one line with no breakpoints. Content-based sizing (\`max-content\` labels, \`fit-content(20rem)\` sidebars) lets layouts adapt to text length and translation, and alignment replaces old centring hacks.`,

  how: `**Auto-placement** keeps a cursor. For each item without a definite position (in order-modified document order), it moves the cursor forward along the flow direction until the item's span fits in unoccupied cells, adding implicit tracks if it runs off the end. In the default *sparse* mode, the cursor never moves backwards, so holes left by wide items stay empty. In \`dense\` mode the search restarts from the beginning of the grid for each item, so later small items fill earlier holes.

**Auto-repeat**: for \`repeat(auto-fill, minmax(200px, 1fr))\` the browser computes how many 200px tracks (plus gaps) fit in the container, creates that many, and then expands them with the fr maximum. \`auto-fit\` does the same but then **collapses empty repeated tracks** to 0, so the remaining items stretch across the full width.

**Alignment**: \`justify-*\` acts along the inline (row) axis, \`align-*\` along the block (column) axis. \`*-items\` / \`*-self\` position an item inside its grid area; \`*-content\` distributes the tracks inside the container when they do not fill it.`,

  subtopics: [
    {
      title: "Explicit vs implicit tracks",
      body: `With \`grid-template-columns: repeat(3, 1fr)\` and no row template, every row is implicit. Without \`grid-auto-rows\` each implicit row is \`auto\` (sized to its tallest item). Set \`grid-auto-rows: minmax(8rem, auto)\` to give rows a minimum height that can still grow, or a list such as \`grid-auto-rows: 100px 200px\` to alternate.

Placing an item at \`grid-column: 5\` in a three-column grid creates implicit columns 4 and 5 sized by \`grid-auto-columns\`. Implicit lines are numbered positively, but negative numbers still refer only to the explicit grid.`,
      code: {
        language: "css",
        code: `.gallery {
  display: grid;
  grid-template-columns: repeat(4, 1fr);  /* explicit columns */
  grid-auto-rows: minmax(10rem, auto);    /* implicit rows: at least 10rem */
  gap: 0.75rem;
}`,
      },
    },
    {
      title: "grid-auto-flow: row, column and dense",
      body: `- \`row\` (default): fill each row left to right, then add rows.
- \`column\`: fill each column top to bottom, then add **implicit columns** (sized by \`grid-auto-columns\`). Useful for horizontally scrolling carousels: \`grid-auto-flow: column; grid-auto-columns: 80%; overflow-x: auto;\`.
- \`dense\` (combine as \`row dense\`): back-fill holes with later items. This changes **visual** order relative to DOM order, so only use it when order does not carry meaning (e.g. a photo wall), never for content that is read or tabbed through in sequence.`,
      code: {
        language: "css",
        code: `.carousel {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: min(80%, 20rem);
  gap: 1rem;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
}
.carousel > * { scroll-snap-align: start; }`,
      },
    },
    {
      title: "auto-fill vs auto-fit",
      body: `Both create as many repeated tracks as fit. The difference only shows when there are **fewer items than tracks**:

| | 2 items in a 1000px container, \`minmax(200px, 1fr)\` |
|---|---|
| \`auto-fill\` | 4 tracks are kept; the 2 items occupy the first two, empty tracks still take space |
| \`auto-fit\` | the 2 empty tracks collapse; the 2 items stretch to fill the width |

Choose \`auto-fill\` when cards should keep a consistent width regardless of count, \`auto-fit\` when a few items should spread out. Wrap the minimum in \`min()\` (\`minmax(min(16rem, 100%), 1fr)\`) so a single column never overflows a container narrower than 16rem.`,
      code: {
        language: "css",
        code: `.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(16rem, 100%), 1fr));
  gap: 1rem;
}`,
      },
    },
    {
      title: "Intrinsic track sizes: min-content, max-content, auto, fit-content()",
      body: `- \`min-content\`: the smallest size without overflow: the longest unbreakable word or widest image.
- \`max-content\`: the size the content wants with no wrapping at all.
- \`auto\`: as a maximum behaves like \`max-content\` but can also be stretched by \`justify-content: normal\`; as a minimum it is the item's automatic minimum size (usually min-content).
- \`fit-content(20rem)\`: \`max-content\` but capped at 20rem: \`min(max-content, max(min-content, 20rem))\`.

A label/value form is a classic use: \`grid-template-columns: max-content 1fr\` sizes the label column to the longest label in any row.`,
      code: {
        language: "css",
        code: `.settings {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 0.5rem 1rem;
  align-items: baseline;
}
.layout { grid-template-columns: fit-content(18rem) minmax(0, 1fr); }`,
      },
    },
    {
      title: "Aligning items and tracks",
      body: `| Property | Set on | Axis | Moves |
|---|---|---|---|
| \`justify-items\` / \`justify-self\` | container / item | inline (row) | item inside its area |
| \`align-items\` / \`align-self\` | container / item | block (column) | item inside its area |
| \`justify-content\` | container | inline | the whole set of column tracks |
| \`align-content\` | container | block | the whole set of row tracks |

Values include \`start\`, \`end\`, \`center\`, \`stretch\` (default for items without an aspect ratio) and, for content, \`space-between\`, \`space-around\`, \`space-evenly\`. Shorthands: \`place-items: <align> <justify>\`, \`place-content\` and \`place-self\`. \`place-items: center\` on a grid container is the shortest way to centre a single child in both directions.`,
      code: {
        language: "css",
        code: `.center { display: grid; place-items: center; min-height: 100dvh; }
.toolbar { display: grid; grid-auto-flow: column; justify-content: space-between; }
.badge { justify-self: end; align-self: start; }`,
      },
    },
  ],

  syntax: {
    body: "Implicit grid, auto-repeat, intrinsic sizes and alignment together:",
    code: {
      language: "css",
      code: `.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(15rem, 100%), 1fr));
  grid-auto-rows: minmax(12rem, auto);   /* size of implicit rows */
  grid-auto-flow: row dense;             /* row | column | [row|column] dense */
  gap: 1rem;
  place-items: stretch;                  /* align-items justify-items */
  justify-content: center;               /* when tracks are narrower than the container */
}
.grid > .wide { grid-column: span 2; }
.grid > .tag  { place-self: start end; } /* align-self justify-self */

.form { grid-template-columns: max-content minmax(0, 1fr) fit-content(12rem); }`,
    },
  },

  examples: [
    {
      id: "auto-rows",
      title: "Implicit rows with a minimum height",
      level: "basic",
      language: "css",
      code: `.notes {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-auto-rows: minmax(6rem, auto);
  gap: 1rem;
}
/* 7 notes → 3 implicit rows; a long note grows its row beyond 6rem */`,
      explanation: "Only columns are declared. Rows are created on demand as items arrive and each is at least 6rem tall, growing for longer content. Without `grid-auto-rows`, short notes would make visually uneven, cramped rows.",
    },
    {
      id: "auto-fill-vs-fit",
      title: "Simulating auto-fill and auto-fit",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// repeat(auto-fill | auto-fit, minmax(200px, 1fr)), gap 16px, container 1000px
const container = 1000, min = 200, gap = 16;

// How many min-size tracks + gaps fit?  n*min + (n-1)*gap <= container
const tracks = Math.max(1, Math.floor((container + gap) / (min + gap)));
console.log("repeated tracks:", tracks);

function widths(items, mode) {
  const used = mode === "auto-fit" ? Math.min(items, tracks) : tracks; // auto-fit collapses empties
  const size = (container - gap * (used - 1)) / used;
  return { mode, columns: used, itemWidth: size };
}

console.log(widths(2, "auto-fill"));
console.log(widths(2, "auto-fit"));
console.log(widths(9, "auto-fit"));`,
      expectedOutput: `repeated tracks: 4
{ mode: 'auto-fill', columns: 4, itemWidth: 238 }
{ mode: 'auto-fit', columns: 2, itemWidth: 492 }
{ mode: 'auto-fit', columns: 4, itemWidth: 238 }`,
      explanation: "Both keywords compute the same track count (4). With only 2 items, auto-fill keeps 4 tracks so the items stay 238px wide; auto-fit collapses the 2 empty tracks (and their gaps) so each item becomes 492px. With 9 items there are no empty tracks, so the two behave identically.",
    },
    {
      id: "dense-gallery",
      title: "Dense packing for a photo wall",
      level: "advanced",
      language: "css",
      code: `.wall {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
  grid-auto-rows: 10rem;
  grid-auto-flow: row dense;
  gap: 4px;
}
.wall .landscape { grid-column: span 2; }
.wall .portrait  { grid-row: span 2; }
.wall img { width: 100%; height: 100%; object-fit: cover; }`,
      explanation: "Without `dense`, a wide photo that does not fit at the end of a row leaves a hole and moves to the next row. With `dense`, later square photos back-fill the holes. This is acceptable here because the photos have no reading order; it would be an accessibility problem for articles or form fields.",
    },
    {
      id: "definition-list",
      title: "Real-world: a key/value summary with max-content and alignment",
      level: "real-world",
      language: "html",
      code: `<style>
  .summary {
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr) auto;
    gap: 0.5rem 1.5rem;
    align-items: baseline;
  }
  .summary dt { font-weight: 600; }
  .summary dd { margin: 0; }
  .summary .edit { justify-self: end; }
</style>
<dl class="summary">
  <dt>Shipping address</dt><dd>12 Long Street, Springfield</dd><a class="edit" href="#addr">Edit</a>
  <dt>Payment</dt><dd>Visa ending 4242</dd><a class="edit" href="#pay">Edit</a>
</dl>`,
      explanation: "The label column is exactly as wide as the longest label in *any* row, something Flexbox cannot do because each flex line is independent. Values take the remaining space and wrap safely thanks to `minmax(0, 1fr)`. `align-items: baseline` lines up text of different sizes, and the edit links are pushed to the end of their cells.",
    },
  ],

  visualization: {
    id: "css-grid",
    caption: "Add and remove items and switch the template to `repeat(auto-fill, minmax(…))` and then `auto-fit`. With few items, notice that auto-fill keeps empty tracks while auto-fit collapses them. Toggle `dense` with a spanning item to see holes being back-filled.",
  },

  internals: `### The auto-placement algorithm

Placement runs in phases: (1) items with a definite row **and** column are placed; (2) items locked to a row (definite row, auto column) are placed in that row; (3) the implicit grid is sized to fit all definite positions; (4) remaining items are placed with the cursor. In sparse mode the cursor only moves forward, so DOM order is preserved along the flow; in dense mode each search starts at the grid's first cell. Items are processed in **order-modified document order**, so the \`order\` property also affects placement, and both \`order\` and \`dense\` create a mismatch between visual and accessibility order.

### Counting auto-repeat tracks

For \`auto-fill\`/\`auto-fit\`, the browser needs a definite container size (or max-size). It uses each repeated track's *max* sizing function if that is definite, otherwise its *min*; with \`minmax(200px, 1fr)\` the max is flexible, so the min (200px) is used. It then takes the largest count that does not overflow, with at least one repetition. With \`auto-fit\`, after placement any repeated track with no items is treated as \`0px\` and the gutters on either side collapse.

### Track sizing with intrinsic sizes

Each track gets a *base size* (from its min sizing function) and a *growth limit* (from its max). Items spanning a single track contribute first, then items spanning more tracks, distributing their extra size across spanned tracks. Free space then grows tracks up to their growth limits, flexible tracks are expanded, and finally \`auto\` tracks may be stretched by \`justify-content\` / \`align-content: normal\`. Content-sized grids can require multiple layout passes, so very large grids with many \`auto\` tracks are more expensive to lay out than grids of fixed or fr tracks.`,

  mistakes: [
    {
      title: "Using auto-fit when cards should keep a consistent width",
      explanation: "With auto-fit and only one or two results, the cards stretch to the full width and look broken. auto-fill keeps empty tracks so cards stay card-sized.",
      wrong: { language: "css", code: `.results { grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); } /* 1 result = full-width card */` },
      right: { language: "css", code: `.results { grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr)); }` },
    },
    {
      title: "A fixed minimum overflowing small screens",
      explanation: "`minmax(20rem, 1fr)` forces at least 20rem even on a 320px viewport, causing horizontal scrolling.",
      wrong: { language: "css", code: `grid-template-columns: repeat(auto-fill, minmax(20rem, 1fr));` },
      right: { language: "css", code: `grid-template-columns: repeat(auto-fill, minmax(min(20rem, 100%), 1fr));` },
    },
    {
      title: "Using dense flow for meaningful content",
      explanation: "`dense` reorders items visually but not in the DOM, so keyboard focus jumps around and screen readers read a different order from what is seen (WCAG 1.3.2 / 2.4.3).",
      wrong: { language: "css", code: `.form-fields { display: grid; grid-auto-flow: row dense; }` },
      right: { language: "css", code: `.form-fields { display: grid; } /* keep sparse flow; place spanning fields deliberately */` },
    },
    {
      title: "Confusing justify-items with justify-content",
      explanation: "`justify-items` moves items within their cells. If the tracks themselves are narrower than the container (e.g. fixed-size columns), you need `justify-content` to move the tracks.",
      wrong: { language: "css", code: `.grid { grid-template-columns: repeat(3, 200px); justify-items: center; } /* grid still hugs the left */` },
      right: { language: "css", code: `.grid { grid-template-columns: repeat(3, 200px); justify-content: center; }` },
    },
  ],

  bestPractices: [
    "Use `repeat(auto-fill, minmax(min(X, 100%), 1fr))` for responsive card grids before reaching for media queries.",
    "Always set `grid-auto-rows` (often `minmax(<min>, auto)`) when rows are implicit and should look even.",
    "Reserve `dense` and `order` for content without a reading order.",
    "Use `max-content` / `fit-content()` for label and sidebar columns so translations and longer text are handled automatically.",
    "Remember the axes: justify = inline/row axis, align = block/column axis; *-items/self move items, *-content moves tracks.",
    "Prefer `place-items: center` over absolute positioning and transforms for centring.",
  ],

  interview: [
    {
      question: "What is the difference between auto-fill and auto-fit?",
      answer: "Both create as many repeated tracks as fit the container. auto-fill keeps all of them even when empty, so items keep their track width. auto-fit collapses empty repeated tracks to zero after placement, so items with a flexible max (like `1fr`) stretch to fill the row. They differ only when there are fewer items than tracks.",
      level: "intermediate",
    },
    {
      question: "What is the implicit grid and how do you control it?",
      answer: "Tracks the browser creates automatically when items are auto-placed beyond the explicit grid or positioned outside it. `grid-auto-rows` and `grid-auto-columns` size them, and `grid-auto-flow` decides whether new rows or columns are added and whether holes are back-filled with `dense`.",
      level: "intermediate",
    },
    {
      question: "Why is `grid-auto-flow: dense` an accessibility concern?",
      answer: "It changes the visual position of items without changing the DOM order. Keyboard tab order and screen readers follow the DOM, so users see one order and navigate another. It is fine for decorative galleries but not for content with a logical sequence.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "auto-fill-count",
      title: "Count auto-fill columns",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`autoFillColumns(container, minTrack, gap)\` returning how many tracks \`repeat(auto-fill, minmax(<minTrack>px, 1fr))\` creates in a container of \`container\` px with a \`gap\` px column gap.

The count is the largest \`n\` such that \`n * minTrack + (n - 1) * gap <= container\`, but never less than 1.`,
      requirements: ["Include gaps between tracks only", "Return at least 1", "Return an integer"],
      input: `autoFillColumns(1000, 200, 16)`,
      expectedOutput: `4`,
      starter: `function autoFillColumns(container, minTrack, gap) {
  return Math.floor(container / minTrack);
}
`,
      hints: [
        "Add one gap to the container: n tracks have n - 1 gaps, so n * (min + gap) <= container + gap.",
        "Return `Math.max(1, Math.floor((container + gap) / (minTrack + gap)))`.",
      ],
      tests: [
        { description: "four 200px tracks with 16px gaps in 1000px", call: `autoFillColumns(1000, 200, 16)`, expected: 4 },
        { description: "exact fit including gaps", call: `autoFillColumns(620, 200, 10)`, expected: 3 },
        { description: "no gap", call: `autoFillColumns(1000, 250, 0)`, expected: 4 },
        { description: "container smaller than one track", call: `autoFillColumns(150, 200, 16)`, expected: 1, hidden: true },
        { description: "gaps push the count down", call: `autoFillColumns(800, 200, 20)`, expected: 3, hidden: true },
      ],
      solution: `function autoFillColumns(container, minTrack, gap) {
  return Math.max(1, Math.floor((container + gap) / (minTrack + gap)));
}`,
      explanation: "n tracks need n × min + (n − 1) × gap. Adding one gap to both sides gives n × (min + gap) ≤ container + gap. The spec guarantees at least one repetition, which is why a fixed minimum can overflow narrow containers unless you wrap it in `min(…, 100%)`.",
    },
    {
      kind: "code",
      id: "auto-place",
      title: "Simulate sparse and dense auto-placement",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`autoPlace(columns, spans, dense)\` for a grid with \`columns\` explicit columns and \`grid-auto-flow: row\` (or \`row dense\` when \`dense\` is true).

- \`spans\` lists each item's column span (all items are one row tall, and every span is ≤ columns).
- Return an array of \`[row, column]\` start positions (1-based) in item order.
- **Sparse**: keep a cursor that only moves forward. After placing an item, the cursor sits just after it in the same row.
- **Dense**: search for each item from row 1, column 1.`,
      requirements: ["Track occupied cells", "Sparse cursor never moves backwards", "Dense restarts the search at the first cell", "Rows are added as needed"],
      input: `autoPlace(3, [1, 3, 1, 2, 1], false)`,
      expectedOutput: `[[1,1],[2,1],[3,1],[3,2],[4,1]]`,
      starter: `function autoPlace(columns, spans, dense) {
  return spans.map((_, i) => [Math.floor(i / columns) + 1, (i % columns) + 1]);
}
`,
      hints: [
        "Store occupied cells in a Set of strings like `\"row,col\"`.",
        "Write `fits(row, col, span)` that checks `col + span - 1 <= columns` and that every cell is free.",
        "Scan positions starting at the cursor (sparse) or at [1, 1] (dense): increment the column, wrapping to the next row's column 1.",
      ],
      tests: [
        { description: "sparse placement leaves holes", call: `autoPlace(3, [1, 3, 1, 2, 1], false)`, expected: [[1, 1], [2, 1], [3, 1], [3, 2], [4, 1]] },
        { description: "dense placement back-fills holes", call: `autoPlace(3, [1, 3, 1, 2, 1], true)`, expected: [[1, 1], [2, 1], [1, 2], [3, 1], [1, 3]] },
        { description: "all single-span items flow row by row", call: `autoPlace(2, [1, 1, 1], false)`, expected: [[1, 1], [1, 2], [2, 1]] },
        { description: "wide item wraps in sparse mode", call: `autoPlace(4, [3, 2, 1], false)`, expected: [[1, 1], [2, 1], [2, 3]], hidden: true },
        { description: "dense fills the gap after a wrapped item", call: `autoPlace(4, [3, 2, 1], true)`, expected: [[1, 1], [2, 1], [1, 4]], hidden: true },
      ],
      solution: `function autoPlace(columns, spans, dense) {
  const taken = new Set();
  const fits = (row, col, span) => {
    if (col + span - 1 > columns) return false;
    for (let c = col; c < col + span; c++) if (taken.has(row + "," + c)) return false;
    return true;
  };
  let cursor = [1, 1];
  const result = [];
  for (const span of spans) {
    let [row, col] = dense ? [1, 1] : cursor;
    while (!fits(row, col, span)) {
      col++;
      if (col > columns) { col = 1; row++; }
    }
    for (let c = col; c < col + span; c++) taken.add(row + "," + c);
    result.push([row, col]);
    cursor = [row, col + span];
  }
  return result;
}`,
      explanation: "This is a simplified version of step 4 of the spec's auto-placement algorithm for single-row items. The only difference between sparse and dense is where the search starts: sparse continues from the last placed item, preserving visual order; dense restarts from the top-left, so small items jump backwards into holes.",
    },
    {
      kind: "self-check",
      id: "product-grid",
      title: "Build a breakpoint-free product grid",
      difficulty: "medium",
      language: "css",
      prompt: "Style a `<ul class=\"products\">` of product cards so that: cards are at least 14rem wide (but never overflow a 300px phone), there are as many columns as fit, a single search result does not stretch to full width, rows have a minimum height of 18rem, featured cards (`.featured`) span two columns when there is room, and the price inside each card sticks to the bottom-right of the card.",
      requirements: ["No media queries", "Use auto-fill and min()", "Use grid-auto-rows and alignment properties"],
      hints: ["`minmax(min(14rem, 100%), 1fr)` handles tiny screens.", "Make the card itself a grid with `grid-template-rows: auto 1fr auto` and use `justify-self: end` for the price."],
      checklist: [
        "`grid-template-columns: repeat(auto-fill, minmax(min(14rem, 100%), 1fr))`",
        "`grid-auto-rows: minmax(18rem, auto)` (or equivalent)",
        "`.featured { grid-column: span 2; }` and no `dense` (order matters for shopping results)",
        "Each card is a grid or flex column whose last row holds the price, aligned with `justify-self: end` or `margin-left: auto`",
        "The list resets `list-style`, `padding` and `margin` while keeping `role=\"list\"` for Safari list semantics",
      ],
      solution: `.products {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(14rem, 100%), 1fr));
  grid-auto-rows: minmax(18rem, auto);
  gap: 1.25rem;
}
.products > .featured { grid-column: span 2; }

.product-card {
  display: grid;
  grid-template-rows: auto 1fr auto;  /* image, body, price */
  height: 100%;
}
.product-card .price { justify-self: end; align-self: end; font-weight: 700; }`,
      explanation: "auto-fill keeps empty tracks so one result stays card-sized. `min()` keeps the minimum from overflowing small screens. In a one-column layout `span 2` would create an implicit column; if that is a concern, scope the span with a container query. Sparse flow keeps cards in DOM order for keyboard and screen-reader users.",
    },
  ],

  quiz: [
    {
      id: "q-auto-fit",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A tag list should spread its 1–3 tags across the full width, but wrap into more rows as tags are added. Which template fits?",
      options: ["`repeat(auto-fill, minmax(8rem, 1fr))`", "`repeat(auto-fit, minmax(8rem, 1fr))`", "`repeat(3, 1fr)`", "`repeat(auto-fit, 8rem)`"],
      answer: 1,
      optionNotes: ["Empty tracks are kept, so few tags do not spread out.", null, "Fixed at three columns; never wraps into more columns on wide screens.", "Fixed 8rem tracks cannot stretch."],
      explanation: "auto-fit collapses empty tracks so the existing tags expand with `1fr`.",
    },
    {
      id: "q-implicit",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which property sizes rows created automatically for extra items?",
      options: ["grid-template-rows", "grid-auto-rows", "grid-auto-flow", "row-gap"],
      answer: 1,
      explanation: "`grid-auto-rows` sizes implicit rows; `grid-template-rows` sizes explicit ones.",
    },
    {
      id: "q-dense-output",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "In `grid-template-columns: repeat(3, 1fr)` with sparse row flow, items have column spans 2, 2, 1. Where does the third item start?",
      options: ["Row 1, column 3", "Row 2, column 3", "Row 3, column 1", "Row 2, column 1"],
      answer: 1,
      explanation: "Item 1 takes row 1 columns 1–2. Item 2 needs 2 columns; column 3 is too narrow, so it goes to row 2 columns 1–2, and the cursor moves to row 2 column 3. Item 3 fits there. With `dense` it would back-fill row 1 column 3.",
    },
    {
      id: "q-place-items",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`place-items: center` on a grid container centres each item within its grid area both horizontally and vertically.",
      answer: true,
      explanation: "It sets `align-items: center` and `justify-items: center`.",
    },
    {
      id: "q-fit-content",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which track-sizing function sizes a column to its content but never wider than 18rem? Complete: `grid-template-columns: ____(18rem) 1fr;`",
      accepted: ["fit-content"],
      explanation: "`fit-content(18rem)` = min(max-content, max(min-content, 18rem)).",
    },
  ],

  recap: [
    "Implicit tracks are created for extra or out-of-range items and sized with `grid-auto-rows` / `grid-auto-columns`.",
    "`grid-auto-flow` chooses row or column filling; `dense` back-fills holes but breaks visual/DOM order parity.",
    "`repeat(auto-fill | auto-fit, minmax(min(X, 100%), 1fr))` builds responsive grids without media queries.",
    "auto-fill keeps empty tracks; auto-fit collapses them.",
    "`min-content`, `max-content`, `auto` and `fit-content()` size tracks from their content.",
    "justify = inline axis, align = block axis; *-items/*-self move items, *-content moves tracks.",
  ],

  flashcards: [
    { id: "fc-fill-fit", kind: "concept", front: "auto-fill vs auto-fit?", back: "Same track count; auto-fit collapses empty tracks so items stretch." },
    { id: "fc-auto-rows", kind: "syntax", front: "Implicit rows at least 8rem but growable?", back: "`grid-auto-rows: minmax(8rem, auto);`" },
    { id: "fc-dense", kind: "mistake", front: "Risk of `grid-auto-flow: dense`?", back: "Visual order differs from DOM/tab order; avoid for meaningful content." },
    { id: "fc-content-vs-items", kind: "definition", front: "justify-content vs justify-items in Grid?", back: "justify-content moves the column tracks in the container; justify-items moves items inside their cells." },
  ],

  references: [
    { label: "MDN: Auto-placement in grid layout", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout/Auto-placement_in_grid_layout" },
    { label: "MDN: repeat()", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/repeat" },
    { label: "MDN: Box alignment in grid layout", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout/Box_alignment_in_grid_layout" },
    { label: "W3C: CSS Grid Layout Level 2 — Track Sizing Algorithm", url: "https://www.w3.org/TR/css-grid-2/#algo-track-sizing" },
  ],
};

export default lesson;
