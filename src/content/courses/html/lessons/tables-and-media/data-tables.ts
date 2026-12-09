import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "data-tables",
  title: "Data Tables: Structure, Headers and the Table Model",
  level: "intermediate",
  minutes: 30,
  summary: "Mark up tabular data so that browsers, screen readers and scrapers understand which header describes each cell, including spanning cells and complex headers.",
  objectives: [
    "Structure a table with caption, thead, tbody, tfoot, th and td",
    "Associate header cells with data cells using scope and headers/id",
    "Predict how colspan and rowspan place cells in the table grid",
    "Make wide tables usable on small screens without breaking semantics",
  ],
  keyConcepts: ["caption", "th vs td", "scope", "headers attribute", "colspan / rowspan", "Table model", "Layout tables"],

  what: `An HTML **table** presents data that has a real two-dimensional relationship: every cell is meaningful because of its **row** and its **column**. A price list, a timetable or a comparison of plans are tables; a page layout is not.

A table is built from rows (\`<tr>\`) containing **header cells** (\`<th>\`) and **data cells** (\`<td>\`), grouped into a head (\`<thead>\`), one or more bodies (\`<tbody>\`) and an optional foot (\`<tfoot>\`). A \`<caption>\` gives the table its accessible name.

Cells can span several columns or rows with \`colspan\` and \`rowspan\`. The browser resolves all of this into a rectangular grid called the **table model**.`,

  why: `Sighted users read a table by glancing up to the column header and left to the row header. Screen reader users cannot glance: the screen reader announces those headers for them, but **only if the markup says which headers belong to which cell**. A table of \`<td>\`s styled to look like headers is just a list of numbers when read aloud.

Correct table markup also helps search engines and data tools extract information, lets browsers repeat \`<thead>\` on every printed page, and gives CSS meaningful hooks. Historically tables were abused for page layout (before CSS floats, Flexbox and Grid); that pattern is harmful for accessibility and responsive design and is obsolete.`,

  how: `When the parser reads a \`<table>\`, it runs the **table-building algorithm**: each \`<tr>\` becomes a row, and each cell is placed in the first free slot of that row, occupying \`colspan × rowspan\` slots. Slots already filled by a \`rowspan\` from an earlier row are skipped. The result is a grid with a fixed number of columns.

Assistive technologies then compute, for every data cell, the list of **header cells** that apply to it:

1. If the cell has a \`headers\` attribute, the listed \`<th id>\`s are its headers.
2. Otherwise, \`<th scope="col">\` headers above it and \`<th scope="row">\` headers to its left apply.
3. Without \`scope\`, browsers guess using heuristics (a \`<th>\` in the first row is usually a column header), which is unreliable for anything non-trivial.

The \`<caption>\` becomes the table's accessible name, so a screen reader can announce "Table, Quarterly revenue, 4 columns, 5 rows" before reading cells.`,

  subtopics: [
    {
      title: "Row groups: thead, tbody, tfoot",
      body: `\`<thead>\` holds header rows, \`<tbody>\` the data rows and \`<tfoot>\` summary rows such as totals. You may have **several \`<tbody>\` elements** to group related rows (for example one per department). If you omit \`<tbody>\`, the parser inserts one automatically, which is why a CSS selector like \`table > tr\` never matches in an HTML document.

Since HTML5, \`<tfoot>\` may be written after the \`<tbody>\`; it is always rendered at the bottom. When printing long tables, browsers can repeat \`<thead>\` and \`<tfoot>\` on every page.`,
    },
    {
      title: "scope for simple tables, headers/id for complex ones",
      body: `For a table with one header row and/or one header column, add \`scope="col"\` to column headers and \`scope="row"\` to row headers. \`scope="colgroup"\` and \`scope="rowgroup"\` make a header apply to a group of columns or rows.

When a data cell depends on headers that are not simply "above" and "to the left" (multi-level headers, irregular spans), give every \`<th>\` an \`id\` and list the relevant ids in the cell's \`headers\` attribute. This is verbose, so first ask whether the data can be split into two simpler tables.`,
      code: {
        language: "html",
        code: `<tr>
  <th id="q1" scope="col">Q1</th>
  <th id="q2" scope="col">Q2</th>
</tr>
<tr>
  <th id="north" scope="row">North</th>
  <td headers="north q1">120</td>
  <td headers="north q2">135</td>
</tr>`,
      },
    },
    {
      title: "colspan, rowspan and colgroup",
      body: `\`colspan="2"\` makes a cell cover two columns; \`rowspan="3"\` makes it extend down three rows. The cells of later rows shift right to skip slots that are already occupied. \`<colgroup>\` and \`<col span>\` describe columns, mainly so you can style a whole column (only \`background\`, \`border\`, \`width\` and \`visibility\` apply to columns) or set widths with \`table-layout: fixed\`.`,
    },
    {
      title: "Layout tables and responsive tables",
      body: `Using \`<table>\` for page layout makes screen readers announce rows and columns that mean nothing, forces a source order that does not match reading order, and cannot reflow on small screens. Use CSS Grid or Flexbox for layout.

Wide *data* tables are legitimately wide. The robust responsive pattern is a scrollable wrapper: \`<div class="table-scroll" role="region" aria-labelledby="cap" tabindex="0">\` with \`overflow-x: auto\`. The \`tabindex\` lets keyboard users scroll it, and the role/label give the scroll area a name. Changing a table's \`display\` to \`block\` or \`grid\` in CSS can remove its table semantics in some browsers, so avoid that or re-add roles explicitly.`,
    },
  ],

  syntax: {
    body: "A complete, accessible data table:",
    code: {
      language: "html",
      code: `<table>
  <caption>Monthly plans compared</caption>
  <thead>
    <tr>
      <th scope="col">Plan</th>
      <th scope="col">Price</th>
      <th scope="col">Storage</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th scope="row">Basic</th>
      <td>$5</td>
      <td>10 GB</td>
    </tr>
    <tr>
      <th scope="row">Pro</th>
      <td>$12</td>
      <td>100 GB</td>
    </tr>
  </tbody>
</table>`,
    },
  },

  examples: [
    {
      id: "basic-table",
      title: "A simple table with a caption and column headers",
      level: "basic",
      language: "html",
      code: `<table>
  <caption>Opening hours</caption>
  <thead>
    <tr><th scope="col">Day</th><th scope="col">Open</th><th scope="col">Close</th></tr>
  </thead>
  <tbody>
    <tr><th scope="row">Monday</th><td>09:00</td><td>17:00</td></tr>
    <tr><th scope="row">Saturday</th><td>10:00</td><td>14:00</td></tr>
  </tbody>
</table>`,
      explanation: "Renders a three-column grid with bold, centred header cells (the default `th` style). When a screen reader user moves to the cell `14:00`, it announces something like \"Saturday, Close, 14:00\" because the cell has a row header and a column header.",
    },
    {
      id: "spanning",
      title: "colspan and rowspan in a timetable",
      level: "intermediate",
      language: "html",
      code: `<table>
  <caption>Workshop schedule</caption>
  <tr><th scope="col">Time</th><th scope="col">Room A</th><th scope="col">Room B</th></tr>
  <tr><th scope="row">09:00</th><td colspan="2">Keynote (both rooms)</td></tr>
  <tr><th scope="row">10:00</th><td rowspan="2">Deep dive: CSS Grid</td><td>Forms</td></tr>
  <tr><th scope="row">11:00</th><td>Accessibility</td></tr>
</table>`,
      explanation: "The keynote cell spans both room columns. The CSS Grid session spans the 10:00 and 11:00 rows of Room A, so the 11:00 row contains only two cells in the source: the row header and `Accessibility`, which the table model places in the Room B column because Room A is already occupied.",
    },
    {
      id: "table-model-js",
      title: "Modelling the table grid in JavaScript",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Each row lists its cells; a cell may span columns/rows.
const rows = [
  [{ text: "Time" }, { text: "A" }, { text: "B" }],
  [{ text: "09" }, { text: "Keynote", colspan: 2 }],
  [{ text: "10" }, { text: "Grid", rowspan: 2 }, { text: "Forms" }],
  [{ text: "11" }, { text: "A11y" }],
];

const grid = [];
rows.forEach((row, r) => {
  grid[r] = grid[r] || [];
  let c = 0;
  for (const cell of row) {
    while (grid[r][c] !== undefined) c++; // skip slots taken by rowspans
    for (let dr = 0; dr < (cell.rowspan || 1); dr++) {
      grid[r + dr] = grid[r + dr] || [];
      for (let dc = 0; dc < (cell.colspan || 1); dc++) grid[r + dr][c + dc] = cell.text;
    }
    c += cell.colspan || 1;
  }
});
grid.forEach((row) => console.log(row.join(" | ")));`,
      expectedOutput: `Time | A | B
09 | Keynote | Keynote
10 | Grid | Forms
11 | Grid | A11y`,
      explanation: "This is a simplified version of the HTML table-building algorithm. Each cell goes in the first free slot of its row and fills `colspan × rowspan` slots. In row 3, slot A is already filled by `Grid` from the previous row, so `A11y` lands in column B.",
    },
    {
      id: "complex-headers",
      title: "Multi-level headers with headers/id",
      level: "advanced",
      language: "html",
      code: `<table>
  <caption>Sales by region and quarter (units)</caption>
  <thead>
    <tr>
      <td></td>
      <th id="h2025" colspan="2" scope="colgroup">2025</th>
    </tr>
    <tr>
      <td></td>
      <th id="q1">Q1</th>
      <th id="q2">Q2</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th id="eu">Europe</th>
      <td headers="eu h2025 q1">410</td>
      <td headers="eu h2025 q2">455</td>
    </tr>
  </tbody>
</table>`,
      explanation: "Two header rows create a hierarchy (year → quarter). The `headers` attribute lists every relevant header id, so the cell `455` is announced as \"Europe, 2025, Q2, 455\". The empty top-left cells are `<td>`, not `<th>`, because they label nothing.",
    },
    {
      id: "responsive-wrapper",
      title: "Real-world: a scrollable, keyboard-accessible table region",
      level: "real-world",
      language: "html",
      code: `<div class="table-scroll" role="region" aria-labelledby="orders-cap" tabindex="0">
  <table>
    <caption id="orders-cap">Recent orders</caption>
    <!-- many columns -->
  </table>
</div>

<style>
  .table-scroll { overflow-x: auto; max-width: 100%; }
  .table-scroll:focus-visible { outline: 3px solid #2563eb; }
  thead th { position: sticky; top: 0; background: white; }
</style>`,
      explanation: "On a phone the table keeps its columns and the wrapper scrolls horizontally instead of the whole page. `tabindex=\"0\"` lets keyboard users focus the region and scroll with arrow keys; `role=\"region\"` plus the caption's id gives it an announced name. Sticky header cells stay visible while scrolling vertically.",
    },
  ],

  internals: `### The table-building algorithm

The HTML parser has special *insertion modes* for tables ("in table", "in table body", "in row", "in cell"). Content that is not allowed inside a table, such as text or a \`<div>\` placed directly between rows, is **foster-parented**: moved to just *before* the table in the DOM. That is why stray text inside a \`<table>\` appears above it on the page.

The parser also inserts an implied \`<tbody>\` when a \`<tr>\` appears directly inside \`<table>\`, so the DOM always has \`table > tbody > tr\` even if the source does not.

### Forming the grid

The table model assigns every cell a set of slots \`(x, y)\`. A cell with \`rowspan="0"\` extends to the end of its row group. If spans overlap, the spec defines this as a *table model error*, and browsers resolve it in an implementation-defined but consistent way, so overlapping spans render unpredictably.

### Header association in the accessibility tree

Browsers expose tables to assistive technology as \`table\`, \`row\`, \`columnheader\`, \`rowheader\` and \`cell\` roles. For each cell, the browser computes the header list (explicit \`headers\`, then \`scope\`, then heuristics). If a table *looks* like a layout table (no \`th\`, no caption, a single row, nested tables), browsers may decide it is presentational and drop the table semantics.

### Layout

CSS lays tables out with the table layout algorithm. With the default \`table-layout: auto\`, column widths depend on the content of **every** cell, so the browser must read the whole table before finalising widths. \`table-layout: fixed\` uses only the first row and column widths, which is faster for huge tables and prevents jumpy rendering.`,

  mistakes: [
    {
      title: "Styling td to look like a header",
      explanation: "Bold text is not a header for assistive technology. Use `<th>` with the right `scope` so headers are announced.",
      wrong: { language: "html", code: `<tr><td class="bold">Name</td><td class="bold">Email</td></tr>` },
      right: { language: "html", code: `<tr><th scope="col">Name</th><th scope="col">Email</th></tr>` },
    },
    {
      title: "Using tables for page layout",
      explanation: "Layout tables create meaningless row/column announcements and cannot reflow. Use CSS Grid or Flexbox. If you inherit legacy layout tables, add `role=\"presentation\"` to remove table semantics.",
      wrong: { language: "html", code: `<table><tr><td><nav>…</nav></td><td><main>…</main></td></tr></table>` },
      right: { language: "html", code: `<div class="layout"><nav>…</nav><main>…</main></div>\n<style>.layout { display: grid; grid-template-columns: 14rem 1fr; }</style>` },
    },
    {
      title: "Forgetting the caption (or using a heading outside the table instead)",
      explanation: "A heading above a table is not programmatically tied to it. `<caption>` becomes the table's accessible name, which screen reader users hear when they jump between tables.",
      wrong: { language: "html", code: `<h3>Invoices</h3>\n<table>…</table>` },
      right: { language: "html", code: `<table>\n  <caption>Invoices</caption>\n  …\n</table>` },
    },
    {
      title: "Selecting table > tr in CSS or JS",
      explanation: "The parser inserts an implied `<tbody>`, so `tr` elements are never direct children of `table` in an HTML document.",
      wrong: { language: "css", code: `table > tr:nth-child(odd) { background: #f5f5f5; }` },
      right: { language: "css", code: `tbody > tr:nth-child(odd) { background: #f5f5f5; }` },
    },
  ],

  bestPractices: [
    "Use tables only for tabular data; use CSS Grid or Flexbox for layout.",
    "Always add a `<caption>` (it can be visually styled or visually hidden, but keep it in the markup).",
    "Use `<th>` with `scope=\"col\"`/`scope=\"row\"` for simple tables; reach for `headers`/`id` only when a table genuinely has multi-level headers.",
    "Prefer splitting a very complex table into several simple ones over intricate `headers` markup.",
    "Wrap wide tables in a focusable, labelled scroll region instead of letting the whole page scroll horizontally.",
    "Right-align numeric columns and use `font-variant-numeric: tabular-nums` so digits line up.",
  ],

  interview: [
    {
      question: "How does a screen reader know which header belongs to a data cell?",
      answer: "The browser computes header associations and exposes them in the accessibility tree. It uses the cell's `headers` attribute if present (a list of `th` ids), otherwise `th` elements with `scope=\"col\"` above it and `scope=\"row\"` to its left (or colgroup/rowgroup scopes), and falls back to heuristics when scope is missing.",
      level: "beginner",
    },
    {
      question: "Why does text placed directly inside a table appear above it?",
      answer: "The HTML parser's table insertion modes do not allow text or most elements between rows. Such content is foster-parented: inserted into the DOM immediately before the `<table>` element. The page therefore shows it above the table.",
      level: "intermediate",
    },
    {
      question: "What is the difference between `table-layout: auto` and `fixed`?",
      answer: "With `auto`, column widths are computed from the content of all cells, so the browser needs the whole table and widths can change as content loads. With `fixed`, widths come from the table width and the first row/`col` elements only, which is faster and predictable for large tables, at the cost of possible overflow in later rows.",
      level: "advanced",
    },
    {
      question: "How would you make a 12-column data table usable on a phone?",
      answer: "Keep the table semantics and wrap it in a horizontally scrollable container with `overflow-x: auto`, `tabindex=\"0\"`, `role=\"region\"` and an accessible name. Optionally make the first column sticky. Avoid converting cells to `display: block` cards unless you restore the roles, because some browsers drop table semantics when display changes.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "column-count",
      title: "Count the columns of a table with spans",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `columnCount(rows)` where `rows` is an array of rows and each row is an array of cells `{ colspan?, rowspan? }` (both default to 1). Return the number of columns in the resulting table grid. Cells are placed in the first free slot of their row, skipping slots already occupied by `rowspan` cells from earlier rows.",
      requirements: ["Default colspan and rowspan to 1", "Account for slots occupied by rowspans from earlier rows", "Return the widest row of the resulting grid"],
      input: "columnCount([[{}, { rowspan: 2 }], [{}, {}]])",
      expectedOutput: "3",
      starter: `function columnCount(rows) {
  // Hint: count colspans per row... but what about rowspans from above?
  return Math.max(...rows.map((row) => row.length));
}
`,
      hints: [
        "Keep a 2D array of occupied slots, like the example in this lesson.",
        "For each cell, advance the column index while `grid[r][c]` is already filled, then mark `colspan × rowspan` slots.",
        "At the end, the answer is the maximum row length in the grid (use 0 for an empty table).",
      ],
      tests: [
        { description: "simple 2×2", call: "columnCount([[{}, {}], [{}, {}]])", expected: 2 },
        { description: "colspan widens a row", call: "columnCount([[{ colspan: 3 }], [{}, {}]])", expected: 3 },
        { description: "rowspan pushes the next row's cells right", call: "columnCount([[{}, { rowspan: 2 }], [{}, {}]])", expected: 3 },
        { description: "empty table", call: "columnCount([])", expected: 0 },
        { description: "rowspan in first column", call: "columnCount([[{ rowspan: 3 }, {}], [{}], [{}, { colspan: 2 }]])", expected: 4, hidden: true },
      ],
      solution: `function columnCount(rows) {
  const grid = [];
  rows.forEach((row, r) => {
    grid[r] = grid[r] || [];
    let c = 0;
    for (const cell of row) {
      while (grid[r][c]) c++;
      const cs = cell.colspan || 1;
      const rs = cell.rowspan || 1;
      for (let dr = 0; dr < rs; dr++) {
        grid[r + dr] = grid[r + dr] || [];
        for (let dc = 0; dc < cs; dc++) grid[r + dr][c + dc] = true;
      }
      c += cs;
    }
  });
  return grid.reduce((max, row) => Math.max(max, row.length), 0);
}`,
      explanation: "The grid records which slots are occupied. A `rowspan` marks slots in later rows before those rows are processed, so their cells skip to the right. The widest grid row is the table's column count. Note that rows added only by a rowspan (beyond the source rows) are counted too, mirroring how browsers extend the grid.",
    },
    {
      kind: "self-check",
      id: "accessible-timetable",
      title: "Mark up an accessible timetable",
      difficulty: "easy",
      language: "html",
      prompt: "Build a table for a bus timetable: columns are three stops (Station, Market, Harbour); rows are three departures (07:00, 07:30, 08:00) whose row headers are the departure times. The last row of the body should be followed by a footer row saying \"Times are approximate\" spanning all columns.",
      requirements: ["Use caption, thead, tbody and tfoot", "Use th with correct scope for both column and row headers", "The footer cell spans the full width"],
      hints: ["There are 4 columns in total: the row-header column plus three stops.", "The footer cell needs `colspan=\"4\"`."],
      checklist: [
        "A `<caption>` describes the table (for example \"Route 12 weekday departures\")",
        "Column headers are `<th scope=\"col\">` inside `<thead>`, including an empty or labelled top-left header",
        "Each departure time is a `<th scope=\"row\">` at the start of its row",
        "`<tfoot>` contains one `<td colspan=\"4\">` with the note",
        "No cell uses inline styles or `<b>` to fake a header",
      ],
      solution: `<table>
  <caption>Route 12 weekday departures</caption>
  <thead>
    <tr>
      <th scope="col">Departure</th>
      <th scope="col">Station</th>
      <th scope="col">Market</th>
      <th scope="col">Harbour</th>
    </tr>
  </thead>
  <tbody>
    <tr><th scope="row">07:00</th><td>07:00</td><td>07:12</td><td>07:25</td></tr>
    <tr><th scope="row">07:30</th><td>07:30</td><td>07:42</td><td>07:55</td></tr>
    <tr><th scope="row">08:00</th><td>08:00</td><td>08:14</td><td>08:28</td></tr>
  </tbody>
  <tfoot>
    <tr><td colspan="4">Times are approximate</td></tr>
  </tfoot>
</table>`,
      explanation: "Each stop time is associated with its departure (row header) and stop (column header), so a screen reader announces \"07:30, Market, 07:42\". The footer spans all four columns of the grid.",
    },
  ],

  quiz: [
    {
      id: "q-caption",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What does `<caption>` provide that a heading above the table does not?",
      options: ["Bold styling", "The table's accessible name, programmatically tied to the table", "Sorting behaviour", "A sticky header"],
      answer: 1,
      explanation: "The caption is part of the table and becomes its accessible name. A separate heading is not associated with the table.",
    },
    {
      id: "q-tr-selector",
      format: "boolean",
      category: "bug",
      difficulty: "medium",
      prompt: "In an HTML page written as `<table><tr><td>1</td></tr></table>`, the selector `table > tr` matches the row.",
      answer: false,
      explanation: "The parser inserts an implied `<tbody>`, so the DOM is `table > tbody > tr`. Use `tbody > tr` or just `tr`.",
    },
    {
      id: "q-rowspan-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "In which column does the cell `C` end up?",
      code: { language: "html", code: `<table>\n  <tr><td rowspan="2">A</td><td>B</td></tr>\n  <tr><td>C</td></tr>\n</table>` },
      options: ["Column 1", "Column 2", "Column 3", "It overlaps A"],
      answer: 1,
      explanation: "`A` occupies column 1 in both rows, so in row 2 the first free slot is column 2.",
    },
    {
      id: "q-scope",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the attribute so this header applies to the cells in its row: `<th ___=\"row\">Pro plan</th>`",
      accepted: ["scope"],
      explanation: "`scope=\"row\"` makes a header cell apply to the data cells in its row.",
    },
    {
      id: "q-layout-table",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which are problems with using `<table>` for page layout? (Select all that apply)",
      options: ["Screen readers announce meaningless rows and columns", "Layout cannot reflow easily on small screens", "Tables cannot contain links", "Source order is forced by the grid"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Tables can contain any flow content in cells, including links.", null],
      explanation: "Layout tables pollute the accessibility tree, resist responsive reflow and lock content into a grid source order. Links inside tables are perfectly valid.",
    },
  ],

  recap: [
    "Tables are for two-dimensional data, never for page layout.",
    "Use `caption`, `thead`/`tbody`/`tfoot`, `th` and `td`; the caption is the table's accessible name.",
    "`scope=\"col\"`/`\"row\"` handles simple tables; `headers` + `id` handles multi-level headers.",
    "colspan/rowspan cells occupy multiple slots; later cells move to the next free slot.",
    "The parser inserts an implied `tbody` and foster-parents stray content before the table.",
    "Make wide tables scroll inside a focusable, labelled region.",
  ],

  flashcards: [
    { id: "fc-th-scope", kind: "syntax", front: "How do you mark a row header?", back: "`<th scope=\"row\">…</th>` at the start of the row." },
    { id: "fc-foster", kind: "concept", front: "What is foster parenting in HTML tables?", back: "The parser moves content that is not allowed inside a table (such as stray text) to just before the `<table>` element." },
    { id: "fc-headers", kind: "definition", front: "What does the `headers` attribute on `<td>` contain?", back: "A space-separated list of the ids of the `<th>` elements that describe the cell." },
    { id: "fc-layout", kind: "mistake", front: "Why not use tables for layout?", back: "Meaningless table semantics for assistive tech, no responsive reflow, and forced source order. Use Grid/Flexbox." },
  ],

  references: [
    { label: "MDN: HTML table basics", url: "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content/HTML_table_basics" },
    { label: "W3C WAI: Tables tutorial", url: "https://www.w3.org/WAI/tutorials/tables/" },
    { label: "WHATWG: Tabular data", url: "https://html.spec.whatwg.org/multipage/tables.html" },
  ],
};

export default lesson;
