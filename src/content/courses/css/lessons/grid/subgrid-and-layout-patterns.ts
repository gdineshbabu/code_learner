import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "subgrid-and-layout-patterns",
  title: "Subgrid, Overlap and Real-world Grid Patterns",
  level: "advanced",
  minutes: 40,
  summary: "Align nested content across siblings with subgrid, layer items in the same cell, build page and component layouts with Grid, decide between Grid and Flexbox, and understand the status of masonry layout.",
  objectives: [
    "Use subgrid so nested elements align to the parent grid's tracks",
    "Overlap items by placing them in the same grid area and control stacking",
    "Choose between Grid and Flexbox for a given component",
    "Apply progressive enhancement with @supports for newer grid features such as masonry",
  ],
  keyConcepts: ["subgrid", "Inherited line names and gaps", "Overlapping items (same area)", "z-index in grid", "Grid vs Flexbox", "Content-out vs layout-in", "Masonry / grid-lanes", "@supports"],

  what: `**Subgrid** (\`grid-template-columns: subgrid\` and/or \`grid-template-rows: subgrid\`) lets a grid item that is itself a grid **reuse its parent's tracks** instead of defining its own. Its children then line up with elements in sibling items: every card's title, body and footer share row heights; every form field's label lines up in a common column.

This lesson also covers patterns that make Grid more than a page skeleton: **overlapping** items by placing them in the same area (for image captions or hero banners without absolute positioning), choosing **Grid vs Flexbox**, and the current status of **masonry** layout, which is still experimental and must be treated as a progressive enhancement.`,

  why: `Design systems are full of "line these things up" requirements: card footers aligned along a row, form labels in a column, pricing tables with comparable feature rows. Without subgrid each nested grid sizes itself independently, so you end up with fixed heights, JavaScript that measures elements, or flattening the HTML (losing semantics like \`<article>\` or \`<fieldset>\`).

Overlap via grid areas replaces fragile \`position: absolute\` layering that ignores content size, and knowing when to use Flexbox instead keeps components simpler. Understanding what is Baseline today (subgrid since 2023) versus experimental (masonry) prevents shipping layouts that only work in one browser.`,

  how: `When an item declares \`grid-template-rows: subgrid\`, it **does not create its own row tracks**. It occupies, say, \`grid-row: span 3\` in the parent and its children are placed into those three parent rows. The parent's track sizing algorithm then takes the subgrid's children into account, so the tallest title among all cards determines the title row height for every card in that row.

Subgridded axes inherit the parent's **line names** and **gap** (the subgrid may override the gap). The other axis can still be an independent template. Overlap works because Grid allows any number of items in the same cell: items placed in the same area stack in paint order (DOM order), which \`z-index\` can change because grid items create stacking contexts when \`z-index\` is not \`auto\`, even without \`position\`.`,

  subtopics: [
    {
      title: "Subgrid for aligned cards",
      body: `Give the parent grid implicit rows and let each card span the number of internal sections, then subgrid the rows:

- Parent: \`grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr))\`.
- Card: \`display: grid; grid-row: span 3; grid-template-rows: subgrid;\`.

Every card in the same visual row shares three row tracks, so headings, bodies and footers align regardless of text length. Subgrid has been **Baseline** (Chrome/Edge 117, Firefox 71, Safari 16) since September 2023.`,
      code: {
        language: "css",
        code: `.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(16rem, 100%), 1fr));
  gap: 1.5rem;
}
.card {
  display: grid;
  grid-row: span 3;              /* image/title, body, footer */
  grid-template-rows: subgrid;   /* reuse the parent's rows */
  row-gap: 0.75rem;              /* a subgrid may override the inherited gap */
}`,
      },
    },
    {
      title: "Subgrid for forms and named lines",
      body: `For a form where each field is a \`<div>\` or \`<fieldset>\` containing a label and an input, make the form a two-column grid and each field \`grid-column: 1 / -1; grid-template-columns: subgrid;\`. Labels from different fields now share one column sized to the longest label (\`max-content\`), while the markup keeps one wrapper per field for error messages and spacing.

Line names declared on the parent are visible inside the subgrid, and a subgrid can add its own: \`grid-template-columns: subgrid [label-start] [input-start]\`.`,
      code: {
        language: "css",
        code: `form { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 1rem; }
.field { display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; }
.field .error { grid-column: 2; }`,
      },
    },
    {
      title: "Overlapping items in the same area",
      body: `Place two items in the same cell, e.g. \`grid-area: 1 / 1\` for both, and they overlap. Unlike absolute positioning, both items still contribute to the cell's size, so a hero container grows if its overlaid text gets longer. Use the alignment properties to position the overlay (\`align-self: end\`) and \`z-index\` to control which is on top.

This "stack" pattern (\`grid-template-areas: "stack"\` with every child in \`stack\`) is a robust replacement for many absolute-positioning layouts.`,
      code: {
        language: "css",
        code: `.hero { display: grid; }
.hero > * { grid-area: 1 / 1; }          /* all children share the one cell */
.hero img { width: 100%; height: 100%; object-fit: cover; }
.hero .caption { align-self: end; z-index: 1; padding: 2rem; background: rgb(0 0 0 / 0.6); color: white; }`,
      },
    },
    {
      title: "Grid or Flexbox?",
      body: `| Use Grid when… | Use Flexbox when… |
|---|---|
| You control rows **and** columns (2D) | Items flow in one direction (1D) |
| Items must line up across rows | Each row/line is independent |
| Layout is defined first, content placed in it ("layout-in") | Content size drives the layout ("content-out") |
| Overlap, areas, spanning | Toolbars, nav bars, button groups, tags, media objects |

They combine well: a Grid page with Flexbox inside a header. A rule of thumb: if you are adding \`width: 33.33%\` to flex items to make them line up in a second row, you want Grid.`,
    },
    {
      title: "Masonry: status and progressive enhancement",
      body: `A Pinterest-style masonry layout (columns of items with different heights packed without row alignment) is being standardised in CSS Grid Level 3. After years of debate the CSS Working Group settled on a new display type, \`display: grid-lanes\` (earlier drafts and browser experiments used \`grid-template-rows: masonry\`). It is **not Baseline**: only experimental or preview implementations exist, so production code must treat it as an enhancement.

Use \`@supports\` to opt in and keep a regular grid (or CSS multi-column) as the default. Avoid JavaScript masonry libraries unless the order of items truly does not matter, because column-first placement changes reading order.`,
      code: {
        language: "css",
        code: `.wall {                      /* baseline: a normal grid */
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
  gap: 1rem;
}
@supports (display: grid-lanes) {
  .wall { display: grid-lanes; }   /* experimental masonry */
}`,
      },
    },
  ],

  syntax: {
    body: "Subgrid on one or both axes, and the stack pattern:",
    code: {
      language: "css",
      code: `.parent { display: grid; grid-template-columns: repeat(4, 1fr); grid-auto-rows: auto; }

.child-rows {
  grid-row: span 3;               /* must span the parent tracks it will reuse */
  display: grid;
  grid-template-rows: subgrid;    /* rows from the parent */
  grid-template-columns: 1fr auto;/* columns are its own */
}

.child-both {
  grid-column: 1 / -1;
  grid-row: span 2;
  display: grid;
  grid-template: subgrid / subgrid; /* rows / columns */
}

.stack { display: grid; grid-template-areas: "stack"; }
.stack > * { grid-area: stack; }`,
    },
  },

  examples: [
    {
      id: "stack-overlay",
      title: "Caption over an image without absolute positioning",
      level: "basic",
      language: "html",
      code: `<style>
  .photo { display: grid; max-width: 40rem; }
  .photo > * { grid-area: 1 / 1; }
  .photo figcaption { align-self: end; padding: 1rem; color: white;
                      background: linear-gradient(transparent, rgb(0 0 0 / 0.7)); }
</style>
<figure class="photo">
  <img src="harbour.jpg" alt="Fishing boats in a harbour at dusk" />
  <figcaption>Harbour at dusk</figcaption>
</figure>`,
      explanation: "Both children occupy the single cell; the caption is aligned to the bottom with `align-self: end`. If the caption grows to several lines, the cell grows too, which an absolutely positioned caption could not do.",
    },
    {
      id: "subgrid-heights",
      title: "What subgrid does to row heights",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Three cards in one row, each with [title, body, footer] content heights (px)
const cards = [
  [28, 120, 40],
  [56, 80, 40],   // two-line title
  [28, 160, 64],  // long body, two-line footer
];

// Without subgrid: every card sizes its own rows independently
cards.forEach((c, i) => console.log("card", i + 1, "footer starts at", c[0] + c[1]));

// With subgrid: the parent's row tracks are shared, each row = tallest item in it
const shared = [0, 1, 2].map((row) => Math.max(...cards.map((c) => c[row])));
console.log("shared rows:", shared);
console.log("every footer starts at", shared[0] + shared[1]);`,
      expectedOutput: `card 1 footer starts at 148
card 2 footer starts at 136
card 3 footer starts at 188
shared rows: [ 56, 160, 64 ]
every footer starts at 216`,
      explanation: "Independent nested grids produce footers at 148, 136 and 188px, so buttons are ragged. With subgrid, the parent's track sizing sees all cards' sections, so each row is as tall as its tallest participant and every footer starts at the same offset.",
    },
    {
      id: "subgrid-form",
      title: "Form fields aligned with a column subgrid",
      level: "advanced",
      language: "html",
      code: `<style>
  .form { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 0.75rem 1rem; }
  .field { grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; align-items: baseline; }
  .field .hint { grid-column: 2; font-size: 0.875rem; color: #475569; }
</style>
<form class="form">
  <div class="field">
    <label for="n">Name</label><input id="n" autocomplete="name" />
  </div>
  <div class="field">
    <label for="e">Email address</label><input id="e" type="email" autocomplete="email" />
    <p class="hint" id="e-hint">We never share your email.</p>
  </div>
</form>`,
      explanation: "Each `.field` wrapper spans both parent columns and adopts them with `subgrid`, so the label column is as wide as \"Email address\" for every field. The hint is placed in column 2 under the input. The markup keeps one wrapper per field, which is convenient for validation states and `:has()` selectors.",
    },
    {
      id: "dashboard-pattern",
      title: "Real-world: responsive dashboard combining areas, spans and Flexbox",
      level: "real-world",
      language: "css",
      code: `.dashboard {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(auto-fill, minmax(min(18rem, 100%), 1fr));
  grid-auto-rows: minmax(10rem, auto);
}
.dashboard .kpi-row {             /* KPIs: a 1D row of equal tiles → Flexbox */
  grid-column: 1 / -1;
  display: flex; flex-wrap: wrap; gap: 1rem;
}
.dashboard .kpi-row > * { flex: 1 1 10rem; }
.dashboard .main-chart { grid-column: span 2; grid-row: span 2; }
.dashboard .widget { display: grid; grid-row: span 2; grid-template-rows: subgrid; }

@container (width < 40rem) {
  .dashboard .main-chart { grid-column: 1 / -1; }
}`,
      explanation: "The page skeleton is Grid (two-dimensional, spanning tiles), the KPI strip is Flexbox (one dimension, wrapping), and widgets subgrid their header and body rows so their headers align. Wrapping the dashboard in a container (`container-type: inline-size`) lets the container query collapse the chart span without knowing the viewport width.",
    },
  ],

  visualization: {
    id: "css-grid",
    caption: "Place two items on the same lines to see them overlap, then change their order and z-index. Turn on the line numbers and imagine a nested grid spanning three rows: with subgrid, its children would sit on exactly these lines.",
  },

  internals: `### How subgrid participates in track sizing

A subgridded axis has no tracks of its own. During the parent's track sizing, the subgrid's items are treated as if they were items of the parent spanning the corresponding parent tracks, with the subgrid's own margin, border and padding added as extra contributions at the edge tracks. That is how a two-line title in one card enlarges the shared title row for all cards. Because of this, subgrids cannot use the implicit grid in the subgridded axis: if a subgrid has more children than the tracks it spans, the extra items are placed in the last track.

### Stacking and paint order in grid

Grid items paint in **order-modified document order**. A grid item with \`z-index\` other than \`auto\` forms a stacking context even if it is \`position: static\` (the same rule applies to flex items), which is why overlaid captions can be lifted with \`z-index\` alone. See the stacking-context lesson in the positioning module for the full rules.

### Why masonry took years

Masonry breaks Grid's core rule that items align in both axes; it is grid in one axis and "pack into the shortest column" in the other. Debate centred on whether it belonged in Grid (\`grid-template-rows: masonry\`) or as a new layout mode, and on performance: packing requires measuring each item's size before placing the next, which interacts with intrinsic track sizing. The agreed direction (\`display: grid-lanes\`) reuses grid track definitions for the "lanes" while placing items along the other axis.`,

  mistakes: [
    {
      title: "Forgetting to span parent tracks with a subgrid",
      explanation: "A subgrid only gets as many tracks as it spans. A card with `grid-template-rows: subgrid` but no `grid-row: span 3` occupies one parent row, so its three children pile into that single row.",
      wrong: { language: "css", code: `.card { display: grid; grid-template-rows: subgrid; }` },
      right: { language: "css", code: `.card { display: grid; grid-row: span 3; grid-template-rows: subgrid; }` },
    },
    {
      title: "Overlapping with absolute positioning that ignores content size",
      explanation: "An absolutely positioned caption is out of flow; if it grows taller than the image, it overflows. Same-cell grid placement keeps both in flow.",
      wrong: { language: "css", code: `.photo { position: relative; }\n.photo figcaption { position: absolute; bottom: 0; } /* long caption spills out */` },
      right: { language: "css", code: `.photo { display: grid; }\n.photo > * { grid-area: 1 / 1; }\n.photo figcaption { align-self: end; }` },
    },
    {
      title: "Shipping experimental masonry without a fallback",
      explanation: "Browsers that do not support the value drop the declaration; if the rest of the layout depends on it, the gallery breaks. Put the baseline layout first and enhance inside `@supports`.",
      wrong: { language: "css", code: `.wall { display: grid-lanes; grid-template-columns: repeat(4, 1fr); }` },
      right: { language: "css", code: `.wall { display: grid; grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr)); }\n@supports (display: grid-lanes) { .wall { display: grid-lanes; } }` },
    },
    {
      title: "Using Grid for a simple wrapping row of tags",
      explanation: "Grid forces tags into equal columns. Content-sized items that wrap independently are a Flexbox job.",
      wrong: { language: "css", code: `.tags { display: grid; grid-template-columns: repeat(auto-fill, minmax(6rem, 1fr)); }` },
      right: { language: "css", code: `.tags { display: flex; flex-wrap: wrap; gap: 0.5rem; }` },
    },
  ],

  bestPractices: [
    "Use subgrid instead of fixed heights or JavaScript measuring to align nested content across siblings.",
    "Prefer the grid stack pattern (`grid-area: 1 / 1`) over absolute positioning for overlays that must respect content size.",
    "Pick Grid for two-dimensional, layout-first structures and Flexbox for one-dimensional, content-first groups; nest them freely.",
    "Wrap experimental features such as masonry in `@supports` with a solid baseline layout.",
    "Keep DOM order equal to reading order even when placement makes visual reordering easy.",
  ],

  interview: [
    {
      question: "What problem does subgrid solve that nested grids cannot?",
      answer: "A nested grid sizes its tracks independently of the parent and of its siblings, so content in different cards cannot align. A subgrid adopts the parent's tracks in one or both axes, so its children participate in the parent's track sizing and line up with children of sibling subgrids, e.g. card footers on a shared row line.",
      level: "advanced",
    },
    {
      question: "How do you decide between Grid and Flexbox?",
      answer: "Grid for two-dimensional layouts where rows and columns both matter, when items must align across rows, or when you want to define the layout first and place content into it. Flexbox for one-dimensional flows where content size drives distribution, such as nav bars, toolbars and wrapping tag lists. Real UIs combine both.",
      level: "intermediate",
    },
    {
      question: "How can you overlap elements with Grid, and why is that often better than absolute positioning?",
      answer: "Place them in the same grid area, e.g. `grid-area: 1 / 1` for all children, and adjust with alignment and `z-index`. Every item stays in flow, so the cell grows to fit the largest item, whereas absolutely positioned content is removed from flow and can overflow its container.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "shared-rows",
      title: "Compute subgrid row heights",
      difficulty: "easy",
      language: "javascript",
      prompt: `Cards are placed in a grid with \`columns\` columns (row flow). Each card subgrids the parent's rows, and \`cards[i]\` is an array of content heights for its sections (all cards have the same number of sections).

Write \`subgridRows(cards, columns)\` returning, for each visual row of cards, the array of shared section heights (the maximum per section among cards in that row).`,
      requirements: ["Group cards into visual rows of `columns` cards", "Take the max per section index within each group", "Return one array per visual row"],
      input: `subgridRows([[20, 100], [40, 60], [20, 80]], 2)`,
      expectedOutput: `[[40, 100], [20, 80]]`,
      starter: `function subgridRows(cards, columns) {
  return cards;
}
`,
      hints: [
        "Slice the cards into chunks: `cards.slice(i, i + columns)`.",
        "For each chunk, map section index `s` to `Math.max(...chunk.map((c) => c[s]))`.",
      ],
      tests: [
        { description: "two rows of cards", call: `subgridRows([[20, 100], [40, 60], [20, 80]], 2)`, expected: [[40, 100], [20, 80]] },
        { description: "single row", call: `subgridRows([[28, 120, 40], [56, 80, 40], [28, 160, 64]], 3)`, expected: [[56, 160, 64]] },
        { description: "one column means no sharing", call: `subgridRows([[1, 2], [3, 4]], 1)`, expected: [[1, 2], [3, 4]], hidden: true },
      ],
      solution: `function subgridRows(cards, columns) {
  const rows = [];
  for (let i = 0; i < cards.length; i += columns) {
    const chunk = cards.slice(i, i + columns);
    rows.push(chunk[0].map((_, s) => Math.max(...chunk.map((c) => c[s]))));
  }
  return rows;
}`,
      explanation: "Each visual row of cards shares the same parent row tracks, and an `auto` track is as tall as its tallest item. Cards in different visual rows use different parent tracks, so they do not affect each other.",
    },
    {
      kind: "code",
      id: "parse-areas",
      title: "Parse and validate grid-template-areas",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`parseAreas(rows)\` where \`rows\` is an array of strings like \`["header header", "nav main"]\`.

Return an object mapping each area name to \`{ rowStart, rowEnd, colStart, colEnd }\` **grid line numbers** (1-based, end lines exclusive like CSS). Ignore \`.\` cells. Return \`null\` if the template is invalid: rows with different cell counts, or any area that is not a filled rectangle.`,
      requirements: ["Split rows on whitespace", "Compute bounding boxes per name", "Verify every cell in the bounding box has that name", "Return null for invalid templates"],
      input: `parseAreas(["header header", "nav main"])`,
      expectedOutput: `{ header: { rowStart: 1, rowEnd: 2, colStart: 1, colEnd: 3 }, nav: {...}, main: {...} }`,
      starter: `function parseAreas(rows) {
  const result = {};
  rows.forEach((row, r) => {
    row.split(" ").forEach((name, c) => {
      result[name] = { rowStart: r + 1, rowEnd: r + 2, colStart: c + 1, colEnd: c + 2 };
    });
  });
  return result;
}
`,
      hints: [
        "Build a 2D array with `row.trim().split(/\\s+/)` and check all rows have the same length.",
        "For each name track min/max row and column indices.",
        "Then loop over each bounding box and return null if any cell has a different name. Ends are max index + 2 because lines are 1-based and exclusive.",
      ],
      tests: [
        { description: "simple layout", call: `parseAreas(["header header", "nav main"])`, expected: { header: { rowStart: 1, rowEnd: 2, colStart: 1, colEnd: 3 }, nav: { rowStart: 2, rowEnd: 3, colStart: 1, colEnd: 2 }, main: { rowStart: 2, rowEnd: 3, colStart: 2, colEnd: 3 } } },
        { description: "dots are ignored and extra spaces allowed", call: `parseAreas(["a  a", ".  b"])`, expected: { a: { rowStart: 1, rowEnd: 2, colStart: 1, colEnd: 3 }, b: { rowStart: 2, rowEnd: 3, colStart: 2, colEnd: 3 } } },
        { description: "L-shaped area is invalid", call: `parseAreas(["a a b", "a c c"])`, expected: null },
        { description: "ragged rows are invalid", call: `parseAreas(["a a", "b c d"])`, expected: null, hidden: true },
        { description: "disconnected cells with the same name are invalid", call: `parseAreas(["a b a"])`, expected: null, hidden: true },
        { description: "area spanning rows", call: `parseAreas(["nav main", "nav foot"])`, expected: { nav: { rowStart: 1, rowEnd: 3, colStart: 1, colEnd: 2 }, main: { rowStart: 1, rowEnd: 2, colStart: 2, colEnd: 3 }, foot: { rowStart: 2, rowEnd: 3, colStart: 2, colEnd: 3 } }, hidden: true },
      ],
      solution: `function parseAreas(rows) {
  const grid = rows.map((row) => row.trim().split(/\\s+/));
  if (grid.some((cells) => cells.length !== grid[0].length)) return null;
  const boxes = {};
  grid.forEach((cells, r) => {
    cells.forEach((name, c) => {
      if (name === ".") return;
      const b = boxes[name] || (boxes[name] = { r0: r, r1: r, c0: c, c1: c });
      b.r0 = Math.min(b.r0, r); b.r1 = Math.max(b.r1, r);
      b.c0 = Math.min(b.c0, c); b.c1 = Math.max(b.c1, c);
    });
  });
  const result = {};
  for (const [name, b] of Object.entries(boxes)) {
    for (let r = b.r0; r <= b.r1; r++) {
      for (let c = b.c0; c <= b.c1; c++) {
        if (grid[r][c] !== name) return null;
      }
    }
    result[name] = { rowStart: b.r0 + 1, rowEnd: b.r1 + 2, colStart: b.c0 + 1, colEnd: b.c1 + 2 };
  }
  return result;
}`,
      explanation: "This is the validation the CSS parser performs: equal cell counts per row and one filled rectangle per name, otherwise the whole declaration is invalid. Lines are numbered from 1 and the end line is one past the last cell, which is why areas also define `name-start` / `name-end` lines usable in line-based placement.",
    },
    {
      kind: "self-check",
      id: "pricing-table",
      title: "Align a pricing table with subgrid",
      difficulty: "hard",
      language: "css",
      prompt: "Three `<article class=\"plan\">` elements each contain `h3`, `.price`, `ul.features` and `a.cta`. Style `.plans` so that on wide screens the three plans sit side by side and the h3s, prices, feature lists and CTA buttons each align on shared rows across plans, while each plan keeps its own border and background. Stack the plans on narrow screens. Make the recommended plan (`.plan.recommended`) visually overlap with a \"Most popular\" badge placed in the same cell as its heading.",
      requirements: ["Use subgrid on rows", "No fixed heights", "Badge overlap via same-cell placement, not position: absolute"],
      hints: ["Each plan needs `grid-row: span 4` and `grid-template-rows: subgrid`.", "Put the badge in the heading row with `grid-row: 1; grid-column: 1;` and align it to the end."],
      checklist: [
        "`.plans` is a grid with responsive columns (auto-fit/auto-fill or a media/container query)",
        "Each `.plan` is `display: grid` with `grid-row: span 4` and `grid-template-rows: subgrid`",
        "No `height` or `min-height` values are used to align sections",
        "The badge shares the heading's cell (same row/column) and is aligned with `justify-self`/`align-self`",
        "The CTA row is aligned at the same vertical position in all three plans",
      ],
      solution: `.plans {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr));
  gap: 1.5rem;
}
.plan {
  display: grid;
  grid-row: span 4;                 /* h3, price, features, cta */
  grid-template-rows: subgrid;
  grid-template-columns: minmax(0, 1fr);
  row-gap: 1rem;
  padding: 1.5rem;
  border: 1px solid #cbd5e1;
  border-radius: 0.75rem;
}
.plan .cta { align-self: end; justify-self: stretch; }
.plan .badge {
  grid-row: 1;
  grid-column: 1;                   /* same cell as the h3 */
  justify-self: end;
  align-self: start;
  z-index: 1;
}`,
      explanation: "Each plan spans four parent rows and reuses them, so the tallest heading, price block, feature list and CTA in a visual row set the height for all plans. The badge shares the heading's cell instead of being absolutely positioned, so it can never overflow the card. On narrow screens auto-fit produces one column and each plan simply takes four rows of its own.",
    },
  ],

  quiz: [
    {
      id: "q-subgrid-span",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Each card has `display: grid; grid-template-rows: subgrid;` and three children, but all three children overlap in one row. Why?",
      options: ["Subgrid is not supported in any browser", "The card does not span three parent rows", "Subgrid only works for columns", "The parent must use grid-template-areas"],
      answer: 1,
      optionNotes: ["Subgrid has been Baseline since 2023.", null, "Both axes support subgrid.", "Areas are not required."],
      explanation: "A subgrid gets only the tracks it spans; add `grid-row: span 3`. Extra children in a subgridded axis go into the last track.",
    },
    {
      id: "q-overlap",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "How do you make two grid items overlap?",
      options: ["Give both negative margins", "Place them in the same grid area or overlapping lines", "Grid items can never overlap", "Use grid-auto-flow: dense"],
      answer: 1,
      explanation: "Grid allows multiple items to occupy the same cells; they stack in paint order, adjustable with z-index.",
    },
    {
      id: "q-grid-vs-flex",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which components are better suited to Flexbox than Grid? (Select all that apply)",
      options: ["A wrapping list of tags of different widths", "A page shell with header, sidebar, main and footer", "A horizontal toolbar with a spacer pushing items right", "A calendar month view"],
      answers: [0, 2],
      optionNotes: [null, "Two-dimensional layout with named regions: Grid.", null, "Rows and columns must align: Grid."],
      explanation: "One-dimensional, content-sized groups suit Flexbox; two-dimensional aligned structures suit Grid.",
    },
    {
      id: "q-masonry",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Native CSS masonry layout is Baseline and safe to use without a fallback.",
      answer: false,
      explanation: "Masonry (now heading towards `display: grid-lanes`) is still experimental; use `@supports` and a regular grid as the baseline.",
    },
    {
      id: "q-subgrid-keyword",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete so a nested grid reuses its parent's columns: `grid-template-columns: ______;`",
      accepted: ["subgrid"],
      explanation: "The `subgrid` keyword replaces a track list in either axis.",
    },
  ],

  recap: [
    "`subgrid` makes a nested grid reuse the parent's tracks, line names and gap in that axis.",
    "A subgrid must span the parent tracks it will use (`grid-row: span N`).",
    "Items placed in the same area overlap and stay in flow; control stacking with z-index.",
    "Grid for 2D, layout-first structures; Flexbox for 1D, content-first groups.",
    "Masonry (`display: grid-lanes`) is experimental: enhance with `@supports` over a normal grid.",
  ],

  flashcards: [
    { id: "fc-subgrid", kind: "definition", front: "What does `grid-template-rows: subgrid` do?", back: "The item adopts the parent grid's row tracks it spans, so its children align with siblings' children." },
    { id: "fc-stack", kind: "syntax", front: "Grid stack pattern for overlays?", back: "`.x { display: grid } .x > * { grid-area: 1 / 1 }`" },
    { id: "fc-span-sub", kind: "mistake", front: "Subgrid children all in one row?", back: "The subgrid item must span enough parent tracks (`grid-row: span 3`)." },
    { id: "fc-masonry", kind: "concept", front: "Is CSS masonry production-ready?", back: "No; experimental (`display: grid-lanes`). Use `@supports` with a grid fallback." },
  ],

  references: [
    { label: "MDN: Subgrid", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout/Subgrid" },
    { label: "MDN: Relationship of grid layout to other layout methods", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout/Relationship_of_grid_layout_with_other_layout_methods" },
    { label: "MDN: Masonry layout", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout/Masonry_layout" },
    { label: "W3C: CSS Grid Layout Module Level 3", url: "https://www.w3.org/TR/css-grid-3/" },
  ],
};

export default lesson;
