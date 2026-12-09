import type { Lesson } from "@/types/content";

const nestedLoopsAndOptimization: Lesson = {
  slug: "nested-loops-and-optimization",
  title: "Nested Loops and Loop Optimisation",
  level: "intermediate",
  minutes: 35,
  summary: "Work with nested loops over grids and pairs, understand their O(n·m) cost, and apply the loop optimisations that actually matter.",
  objectives: [
    "Write nested loops to traverse 2D grids and generate pairs without duplicates",
    "Estimate the cost of nested loops with Big-O (O(n·m), O(n²))",
    "Exit nested loops early with labels or by extracting a function",
    "Optimise loops by reducing algorithmic work (Set/Map lookups, early exit, hoisting invariants) and know which micro-optimisations engines already do",
  ],
  keyConcepts: ["Nested loop", "2D grid traversal", "Pairs (i < j)", "O(n²) complexity", "Loop-invariant hoisting", "Set/Map lookup", "Early exit", "Measure before optimising"],

  what: `A **nested loop** is a loop inside another loop's body. For every iteration of the outer loop, the inner loop runs **completely**. Nested loops are the natural way to walk two-dimensional data (rows and columns of a grid, a matrix, a spreadsheet), to compare every item with every other item, or to combine two lists.

**Loop optimisation** means making loops do less work: fewer iterations, cheaper iterations, or stopping sooner. The big wins almost always come from changing the *algorithm* (for example, replacing an inner search loop with a \`Set\` lookup), not from rewriting syntax.`,

  why: `Nested loops multiply. An outer loop over 1,000 orders with an inner loop over 1,000 customers runs the body **1,000,000** times. At 10,000 × 10,000 it is 100 million: seconds of CPU, a frozen browser tab, or a Node.js server that stops answering other requests while it grinds.

This is one of the most common real performance bugs: code that works fine with test data (50 rows) and falls over in production (50,000 rows). Recognising the O(n²) shape, and knowing the standard fix of indexing one side in a \`Map\` or \`Set\`, is a core skill for interviews and for everyday work on data processing, rendering lists, and API handlers.`,

  how: `The total work of nested loops is the product of their iteration counts:

- Outer runs \`n\` times, inner runs \`m\` times → the body runs \`n × m\` times: **O(n·m)**.
- Both loop over the same array of length \`n\` → **O(n²)**. Looping only over pairs with \`j > i\` halves the work (n(n−1)/2) but is still O(n²).
- Three levels over the same data → O(n³).

To make nested loops cheaper you can:

1. **Remove a level** by precomputing a lookup structure: build a \`Set\`/\`Map\` from one list in O(m), then each lookup is O(1) on average, so the total becomes O(n + m).
2. **Exit early** with \`break\`, \`return\` or a labeled \`break\` when the answer is known.
3. **Hoist invariant work** (anything that does not change between iterations, such as building a regex, parsing config or computing \`toLowerCase()\` of a fixed string) out of the loop.
4. **Shrink the inner range** (e.g. \`j = i + 1\`) so you do not revisit pairs.

Then **measure**. Engines already perform many micro-optimisations (they keep \`arr.length\` in a register, inline small functions, eliminate bounds checks), so syntax tweaks rarely matter; reducing the number of iterations always does.`,

  subtopics: [
    {
      title: "Nested loops over 2D grids",
      body: `A grid is usually an array of rows, where each row is an array of cells. The outer loop picks a row (\`r\`), the inner loop walks that row's columns (\`c\`), and \`grid[r][c]\` is a cell. Iterating **row by row** matches how the data is stored, which is also the most cache-friendly order.

Use \`grid[r].length\` for the inner bound so jagged grids (rows of different lengths) still work. When you need neighbours, check bounds before reading \`grid[r + dr]?.[c + dc]\`.`,
      code: {
        language: "javascript",
        code: `const grid = [
  [1, 2, 3],
  [4, 5, 6],
];
for (let r = 0; r < grid.length; r++) {
  for (let c = 0; c < grid[r].length; c++) {
    console.log(\`(\${r},\${c}) = \${grid[r][c]}\`);
  }
}`,
      },
    },
    {
      title: "Pairs, combinations and Big-O",
      body: `To compare every element with every other element **once**, start the inner loop at \`j = i + 1\`. That skips comparing an element with itself and avoids visiting both \`(a, b)\` and \`(b, a)\`. The body runs n(n−1)/2 times.

Big-O ignores constant factors, so both "all pairs" and "unique pairs" are O(n²). Rough intuition for how many inner-body executions are acceptable on the main thread: tens of thousands are instant, millions take noticeable milliseconds, hundreds of millions take seconds.

| n | n² | Typical feel |
|---|---|---|
| 100 | 10,000 | instant |
| 10,000 | 100,000,000 | seconds |
| 100,000 | 10,000,000,000 | unusable |`,
      code: {
        language: "javascript",
        code: `const people = ["Ada", "Alan", "Grace"];
for (let i = 0; i < people.length; i++) {
  for (let j = i + 1; j < people.length; j++) {
    console.log(people[i], "&", people[j]);
  }
}
// Ada & Alan, Ada & Grace, Alan & Grace`,
      },
    },
    {
      title: "Breaking out of nested loops",
      body: `A plain \`break\` only exits the **innermost** loop. To stop both loops when you have found what you need:

- **Labeled break**: \`search: for (...) { for (...) { if (hit) break search; } }\`.
- **Extract a function** and \`return\` from inside the inner loop. This is usually the clearest, because the function's name documents what the loops compute and the result is returned directly.
- A **flag** variable checked by the outer loop works but is the noisiest option.`,
      code: {
        language: "javascript",
        code: `function findCell(grid, target) {
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] === target) return [r, c]; // exits both loops
    }
  }
  return null;
}`,
      },
    },
    {
      title: "Optimisation 1: replace the inner loop with a Set or Map",
      body: `The most valuable loop optimisation is removing a nesting level. If the inner loop exists only to *find* something (does this id exist? which customer has this id?), build a \`Set\` or \`Map\` once before the outer loop. Lookups in a hash-based \`Set\`/\`Map\` take constant time on average, so O(n·m) becomes O(n + m).

Watch for hidden inner loops: \`array.includes\`, \`indexOf\`, \`find\` and \`filter\` inside a loop are each a full loop. \`orders.filter(o => ids.includes(o.customerId))\` is O(n·m).`,
      code: {
        language: "javascript",
        code: `// O(n·m): includes() scans the whole array for every order
const slow = orders.filter((o) => vipIds.includes(o.customerId));

// O(n + m): one pass to build the Set, one pass to filter
const vip = new Set(vipIds);
const fast = orders.filter((o) => vip.has(o.customerId));`,
      },
    },
    {
      title: "Optimisation 2: hoist invariants, exit early, and what does not matter",
      body: `**Hoist loop invariants**: work whose result is the same on every iteration (creating a \`RegExp\` or \`Intl.NumberFormat\`, normalising a search term, reading a config value) belongs before the loop. Allocating objects inside a hot loop also creates garbage-collection pressure.

**Exit early**: stop as soon as the answer is known (\`break\`, \`return\`, \`some\`, \`find\`).

**What usually does not matter**: caching \`arr.length\` in a variable, \`i++\` vs \`++i\`, or \`for\` vs \`for...of\` over arrays. Optimising compilers handle these. The old advice to cache \`length\` mattered in pre-2010 engines and still matters only for *live* collections like DOM \`HTMLCollection\`s, where \`.length\` is recomputed.

**Measure** with \`performance.now()\`, DevTools' Performance panel, or \`node --cpu-prof\` on realistic data before and after a change.`,
      code: {
        language: "javascript",
        code: `// Before: a new RegExp and lowercased term on every iteration
for (const line of lines) {
  if (new RegExp(term.toLowerCase(), "i").test(line)) hits++;
}

// After: invariant work hoisted out of the loop
const pattern = new RegExp(term.toLowerCase(), "i");
for (const line of lines) {
  if (pattern.test(line)) hits++;
}`,
      },
    },
  ],

  syntax: {
    body: "The general shapes of nested loops: full product, unique pairs, and a labeled early exit.",
    code: {
      language: "javascript",
      code: `// Every combination: n × m iterations
for (const a of listA) {
  for (const b of listB) { /* ... */ }
}

// Unique pairs within one list: n(n-1)/2 iterations
for (let i = 0; i < list.length; i++) {
  for (let j = i + 1; j < list.length; j++) { /* list[i], list[j] */ }
}

// Early exit from both loops
outer: for (const row of grid) {
  for (const cell of row) {
    if (cell === target) break outer;
  }
}`,
    },
  },

  examples: [
    {
      id: "nest-multiplication-table",
      title: "A multiplication table with nested loops",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const size = 4;
for (let row = 1; row <= size; row++) {
  let line = "";
  for (let col = 1; col <= size; col++) {
    line += String(row * col).padStart(4);
  }
  console.log(line);
}`,
      expectedOutput: `   1   2   3   4
   2   4   6   8
   3   6   9  12
   4   8  12  16`,
      explanation: "For each of the 4 rows, the inner loop runs all 4 columns, so the body runs 16 times. The inner loop builds one string per row and the outer loop prints it. Note `line` is declared inside the outer loop so it resets for every row.",
    },
    {
      id: "nest-grid-neighbours",
      title: "Counting neighbours in a grid",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Count mines adjacent to each cell (like Minesweeper).
const field = [
  ["*", ".", "."],
  [".", ".", "*"],
  [".", ".", "."],
];

const counts = [];
for (let r = 0; r < field.length; r++) {
  const row = [];
  for (let c = 0; c < field[r].length; c++) {
    if (field[r][c] === "*") {
      row.push("*");
      continue;
    }
    let mines = 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        if (field[r + dr]?.[c + dc] === "*") mines++;
      }
    }
    row.push(String(mines));
  }
  counts.push(row.join(" "));
}
console.log(counts.join("\\n"));`,
      expectedOutput: `* 2 1
1 2 *
0 1 1`,
      explanation: "Four loops are nested, but the two inner ones always run 3 × 3 times, so the total work is still proportional to the number of cells: O(rows × cols × 9) = O(rows × cols). Optional chaining (`field[r + dr]?.[c + dc]`) safely returns `undefined` for out-of-bounds rows; out-of-bounds columns already return `undefined`. Big-O is about how work grows with input size, not about how many loops you see.",
    },
    {
      id: "nest-labeled-search",
      title: "Early exit from nested loops: label vs function",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const seats = [
  ["taken", "taken", "free"],
  ["free", "taken", "free"],
];

// Option 1: labeled break
let found = null;
let checks = 0;
search: for (let r = 0; r < seats.length; r++) {
  for (let c = 0; c < seats[r].length; c++) {
    checks++;
    if (seats[r][c] === "free") {
      found = [r, c];
      break search;
    }
  }
}
console.log(found, "after", checks, "checks");

// Option 2: a function with return (usually clearer)
function firstFree(grid) {
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] === "free") return [r, c];
    }
  }
  return null;
}
console.log(firstFree(seats));`,
      expectedOutput: `[ 0, 2 ] after 3 checks
[ 0, 2 ]`,
      explanation: "Both versions stop after the third cell instead of checking all six. A plain `break` would only leave the inner loop, and the outer loop would continue with row 1 (overwriting `found` with a later seat if you were not careful). The function version needs no label or flag and has a descriptive name.",
    },
    {
      id: "nest-set-optimisation",
      title: "From O(n·m) to O(n + m) with a Set",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const n = 3000;
const listA = Array.from({ length: n }, (_, i) => i * 2);  // even numbers
const listB = Array.from({ length: n }, (_, i) => i * 3);  // multiples of 3

// Nested version: count comparisons instead of timing them
let nestedComparisons = 0;
let nestedCommon = 0;
for (const a of listA) {
  for (const b of listB) {
    nestedComparisons++;
    if (a === b) {
      nestedCommon++;
      break;
    }
  }
}

// Set version: one pass to build, one pass to probe
let setOperations = 0;
const setB = new Set();
for (const b of listB) {
  setB.add(b);
  setOperations++;
}
let setCommon = 0;
for (const a of listA) {
  setOperations++;
  if (setB.has(a)) setCommon++;
}

console.log("common values:", nestedCommon, setCommon);
console.log("nested comparisons > 4 million:", nestedComparisons > 4_000_000);
console.log("set operations:", setOperations);`,
      expectedOutput: `common values: 1000 1000
nested comparisons > 4 million: true
set operations: 6000`,
      explanation: "Both approaches find the 1000 multiples of 6 that appear in both lists. The nested version performs millions of comparisons (even with `break` on a hit, every miss scans all of `listB`); the Set version performs 6000 operations. Counting operations makes the difference visible without depending on machine speed. With 100,000 items the nested loop would do billions of comparisons, while the Set version would do 200,000.",
    },
    {
      id: "nest-join-orders",
      title: "Real-world: joining orders to customers",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const customers = [
  { id: "c1", name: "Ada", country: "UK" },
  { id: "c2", name: "Linus", country: "FI" },
  { id: "c3", name: "Grace", country: "US" },
];
const orders = [
  { id: 101, customerId: "c2", total: 30 },
  { id: 102, customerId: "c1", total: 12.5 },
  { id: 103, customerId: "c2", total: 7.5 },
  { id: 104, customerId: "c9", total: 99 }, // unknown customer
];

// Index customers by id ONCE: O(m)
const byId = new Map();
for (const customer of customers) byId.set(customer.id, customer);

// Invariant work hoisted: one formatter, not one per order
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

// Single pass over orders: O(n), each lookup O(1)
const totalsByCountry = new Map();
const orphans = [];
for (const order of orders) {
  const customer = byId.get(order.customerId);
  if (!customer) {
    orphans.push(order.id);
    continue;
  }
  const prev = totalsByCountry.get(customer.country) ?? 0;
  totalsByCountry.set(customer.country, prev + order.total);
}

for (const [country, total] of totalsByCountry) {
  console.log(country, money.format(total));
}
console.log("orders with unknown customer:", orphans);`,
      expectedOutput: `FI $37.50
UK $12.50
orders with unknown customer: [ 104 ]`,
      explanation: "This is the in-memory equivalent of a SQL join. The naive version (`customers.find(...)` inside the orders loop) is O(n·m). Building a `Map` index first makes it O(n + m), and hoisting the `Intl.NumberFormat` avoids creating a formatter per row. Data-processing code in API handlers, reports and front-end tables uses this pattern constantly. A `Map` also preserves insertion order, which is why `FI` (first seen in order 101) prints before `UK`.",
    },
  ],

  visualization: {
    id: "dsa-big-o",
    caption: "Compare how O(n), O(n log n) and O(n²) grow as n increases. Notice that at small n the curves are close, which is why nested-loop performance bugs often only appear with production-sized data.",
  },

  internals: `### What engines optimise for you

- **Length and bounds checks.** In optimised code (TurboFan/Maglev in V8), \`arr.length\` in a loop condition is a cheap field load, and when the engine can prove \`i < arr.length\`, it removes the per-access bounds check. Caching \`length\` manually gives no measurable gain on arrays.
- **Loop-invariant code motion (LICM).** The optimiser hoists some invariant computations out of loops automatically, but only when it can prove they have no side effects. It cannot hoist a \`new RegExp(...)\`, a function call, or a property read through a getter, which is why manual hoisting of *expensive* invariant work still matters.
- **Inlining.** Small callbacks such as the arrow function passed to \`map\` or \`filter\` are usually inlined into the loop in hot code, so array methods are close to hand-written loops once optimised.
- **Elements kinds.** V8 tracks what an array contains (small integers, doubles, or arbitrary values; packed or holey). Loops over packed arrays of one kind are fastest. Creating holes (\`arr[1000] = x\` on an empty array) or mixing types transitions the array to a more generic, slower kind, and it never transitions back.

### What engines cannot do for you

No engine will turn an O(n²) algorithm into O(n). Algorithmic changes (indexing with \`Map\`/\`Set\`, sorting then using two pointers, early exit) dominate any micro-optimisation by orders of magnitude.

### Memory access order

Iterating a 2D array row by row reads each row's backing store sequentially, which is CPU-cache friendly. Column-first traversal jumps between rows on every step. For large numeric grids, storing data in a single flat \`Float64Array\` indexed as \`r * cols + c\` gives the best locality.

> [!TIP]
> When a loop is genuinely hot and still too slow after algorithmic fixes, move it off the main thread (Web Worker / worker thread) so it cannot block the UI or other requests.`,

  mistakes: [
    {
      title: "Hidden O(n²): includes/find/indexOf inside a loop",
      explanation: "Array search methods are loops. Calling them inside another loop (or inside `filter`/`map`) multiplies the work. Build a `Set` or `Map` first.",
      wrong: { language: "javascript", code: `const unique = [];\nfor (const x of items) {\n  if (!unique.includes(x)) unique.push(x); // O(n²)\n}` },
      right: { language: "javascript", code: `const unique = [...new Set(items)]; // O(n)` },
    },
    {
      title: "Using break when you meant to exit both loops",
      explanation: "`break` exits only the innermost loop. The outer loop keeps running and may overwrite the result or do unnecessary work.",
      wrong: { language: "javascript", code: `for (const row of grid) {\n  for (const cell of row) {\n    if (cell === target) { found = cell; break; } // outer loop continues\n  }\n}` },
      right: { language: "javascript", code: `outer: for (const row of grid) {\n  for (const cell of row) {\n    if (cell === target) { found = cell; break outer; }\n  }\n}` },
    },
    {
      title: "Comparing each pair twice (and with itself)",
      explanation: "Starting the inner loop at `0` visits `(i, i)` and both `(a, b)` and `(b, a)`. For symmetric checks (duplicates, collisions, distances), start at `j = i + 1`.",
      wrong: { language: "javascript", code: `for (let i = 0; i < n; i++)\n  for (let j = 0; j < n; j++)\n    if (items[i] === items[j]) dupes++; // counts self-matches too` },
      right: { language: "javascript", code: `for (let i = 0; i < n; i++)\n  for (let j = i + 1; j < n; j++)\n    if (items[i] === items[j]) dupes++;` },
    },
    {
      title: "Micro-optimising without measuring",
      explanation: "Rewriting `for...of` into a cached-length `for` loop or `++i` rarely changes anything in a modern engine, and makes code harder to read. Profile with realistic data, find the actual hot spot, and look for algorithmic wins first.",
    },
  ],

  bestPractices: [
    "Before writing a nested loop, ask whether one side can be turned into a `Set` or `Map` lookup.",
    "Treat `includes`, `indexOf`, `find` and `filter` inside a loop as a nested loop.",
    "Use `j = i + 1` for unique pairs and symmetric comparisons.",
    "Extract nested search loops into a named function and `return` early; use labels sparingly.",
    "Hoist expensive invariant work (regexes, formatters, parsing, normalisation) out of loops.",
    "Measure with realistic data sizes (`performance.now()`, DevTools Performance, `node --cpu-prof`) before and after optimising.",
  ],

  interview: [
    {
      question: "Given two arrays, how do you find their intersection efficiently?",
      answer: "Put the smaller array into a `Set` (O(m)), then iterate the other array and keep items where `set.has(x)` (O(n)). Total O(n + m) time and O(m) extra space, compared with O(n·m) for nested loops or `filter` + `includes`. If both arrays are already sorted, two pointers give O(n + m) with O(1) extra space.",
      level: "intermediate",
    },
    {
      question: "What is the time complexity of comparing every pair of elements in an array?",
      answer: "O(n²). Checking unique pairs with `j = i + 1` performs n(n−1)/2 comparisons, which halves the work but is still quadratic because Big-O drops constant factors. With 10,000 items that is about 50 million comparisons.",
      level: "beginner",
    },
    {
      question: "Is caching `array.length` in a for loop a useful optimisation today?",
      answer: "For normal arrays, no: optimising JIT compilers treat `length` as a cheap load and eliminate redundant bounds checks. It mattered in old engines and still matters for live DOM collections (`HTMLCollection`) whose length is recomputed, or when the loop body changes the array length (where it changes semantics, not just speed). Algorithmic changes and avoiding work inside the loop matter far more.",
      level: "intermediate",
    },
    {
      question: "A report endpoint is fast in staging and times out in production. The code loops over orders and calls `customers.find(c => c.id === order.customerId)` for each. What is wrong and how do you fix it?",
      answer: "It is an O(n·m) nested loop hidden in `find`: staging has small data, production has large data, so work grows quadratically. Build a `Map` from customer id to customer once, then look up each order in O(1), making the whole thing O(n + m). Also consider doing the join in the database with an indexed query, and moving heavy processing off the request thread.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "nest-transpose",
      title: "Transpose a matrix",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `transpose(matrix)` that returns a **new** matrix whose rows are the columns of the input. For a `rows × cols` input, the output is `cols × rows`. Assume every row has the same length. An empty matrix returns `[]`.",
      requirements: ["Use nested loops", "Do not mutate the input", "Handle an empty matrix"],
      input: "transpose([[1, 2, 3], [4, 5, 6]])",
      expectedOutput: "[[1, 4], [2, 5], [3, 6]]",
      starter: `function transpose(matrix) {
  const result = [];
  // outer loop over columns, inner loop over rows
  return result;
}
`,
      hints: [
        "The number of output rows is `matrix[0].length` (when the matrix is not empty).",
        "For each column `c`, build a new row by looping over every input row `r` and pushing `matrix[r][c]`.",
        "Guard: `if (matrix.length === 0) return [];`.",
      ],
      tests: [
        { description: "2x3 becomes 3x2", call: "transpose([[1, 2, 3], [4, 5, 6]])", expected: [[1, 4], [2, 5], [3, 6]] },
        { description: "square matrix", call: "transpose([[1, 2], [3, 4]])", expected: [[1, 3], [2, 4]] },
        { description: "empty matrix", call: "transpose([])", expected: [] },
        { description: "single row", call: "transpose([[7, 8, 9]])", expected: [[7], [8], [9]], hidden: true },
        { description: "does not mutate input", call: "(() => { const m = [[1, 2]]; transpose(m); return m; })()", expected: [[1, 2]], hidden: true },
      ],
      solution: `function transpose(matrix) {
  if (matrix.length === 0) return [];
  const rows = matrix.length;
  const cols = matrix[0].length;
  const result = [];
  for (let c = 0; c < cols; c++) {
    const newRow = [];
    for (let r = 0; r < rows; r++) {
      newRow.push(matrix[r][c]);
    }
    result.push(newRow);
  }
  return result;
}`,
      explanation: "The outer loop picks a column, the inner loop collects that column's value from every row, producing one output row. The body runs `rows × cols` times, which is optimal because every cell must be copied. Building new arrays leaves the input untouched.",
    },
    {
      kind: "code",
      id: "nest-two-sum",
      title: "Two-sum: from O(n²) to O(n)",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `twoSum(nums, target)` that returns the indices `[i, j]` (with `i < j`) of the **first** pair whose values add up to `target`, where \"first\" means the pair with the smallest `j`, and for that `j` the smallest `i`. Return `null` if none exists. The brute-force answer is two nested loops (`j` from 1, `i` from 0 to `j - 1`), which is O(n²). Write an **O(n)** version instead, using a `Map` from each value to the index where it was first seen.",
      requirements: ["Single pass over the array", "Use a Map for lookups", "Return the pair with the smallest j (then smallest i)", "Return null when no pair exists"],
      input: "twoSum([2, 7, 11, 15], 9)",
      expectedOutput: "[0, 1]",
      starter: `function twoSum(nums, target) {
  const seen = new Map(); // value -> first index where it appeared
  // One pass: for each nums[j], check whether its complement was seen,
  // then remember nums[j].
  return null;
}
`,
      hints: [
        "Walk `j` from left to right. For each value you need its complement: `target - nums[j]`.",
        "If the complement has already been seen, you have found a pair; otherwise remember `nums[j]` with its index.",
        "Only store an index the first time a value is seen (`if (!seen.has(v)) seen.set(v, j)`) so `i` is the smallest possible.",
      ],
      tests: [
        { description: "basic case", call: "twoSum([2, 7, 11, 15], 9)", expected: [0, 1] },
        { description: "pair not at the start", call: "twoSum([3, 2, 4], 6)", expected: [1, 2] },
        { description: "duplicate values", call: "twoSum([3, 3], 6)", expected: [0, 1] },
        { description: "no pair", call: "twoSum([1, 2, 3], 100)", expected: null },
        { description: "smallest j, then smallest i", call: "twoSum([1, 4, 1, 4, 3], 5)", expected: [0, 1], hidden: true },
        { description: "200,000 numbers, pair at the end", call: "(() => { const a = Array.from({ length: 200000 }, (_, k) => k * 2); a.push(1, 1000000); return twoSum(a, 1000001); })()", expected: [200000, 200001], hidden: true },
      ],
      solution: `function twoSum(nums, target) {
  const seen = new Map(); // value -> first index where it appeared
  for (let j = 0; j < nums.length; j++) {
    const complement = target - nums[j];
    if (seen.has(complement)) return [seen.get(complement), j];
    if (!seen.has(nums[j])) seen.set(nums[j], j);
  }
  return null;
}`,
      explanation: "The inner loop of the brute-force version asks \"has a matching value appeared before j?\". A `Map` answers that in O(1), so one pass suffices: O(n) time, O(n) space. Checking the complement *before* storing the current value prevents pairing an element with itself, and storing only the first index of each value guarantees the smallest `i`. On the 200,000-item test (an odd target, so no two even numbers can match) the nested-loop version would perform about 20 billion additions; the Map version does 200,002 lookups.",
    },
    {
      kind: "code",
      id: "nest-island-count",
      title: "Count islands in a grid",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `countIslands(grid)` where `grid` is an array of strings made of `\"#\"` (land) and `\".\"` (water). An island is a group of land cells connected **horizontally or vertically**. Return the number of islands. Do not mutate the input. Use nested loops to scan every cell and an explicit stack (an array) to flood-fill each new island.",
      requirements: ["Scan cells with nested loops", "Flood-fill with an explicit stack, not recursion", "Track visited cells without mutating the input", "Diagonal neighbours do not connect"],
      input: "countIslands([\"##..\", \"#..#\", \"..##\"])",
      expectedOutput: "2",
      starter: `function countIslands(grid) {
  let islands = 0;
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] === "#") islands++; // counts cells, not islands
    }
  }
  return islands;
}
`,
      hints: [
        "Keep a `visited` structure, e.g. a `Set` of `\"r,c\"` strings or a 2D array of booleans.",
        "When the scan finds an unvisited `#`, increment the count, push it on a stack and mark it visited.",
        "While the stack is not empty, pop a cell and push its 4 neighbours that are in bounds, land, and not yet visited.",
      ],
      tests: [
        { description: "two islands", call: "countIslands([\"##..\", \"#..#\", \"..##\"])", expected: 2 },
        { description: "diagonals do not connect", call: "countIslands([\"#.\", \".#\"])", expected: 2 },
        { description: "all water", call: "countIslands([\"...\", \"...\"])", expected: 0 },
        { description: "empty grid", call: "countIslands([])", expected: 0, hidden: true },
        { description: "one big snake-shaped island", call: "countIslands([\"#####\", \"....#\", \"#####\", \"#....\", \"#####\"])", expected: 1, hidden: true },
        { description: "large grid (no stack overflow)", call: "countIslands(Array.from({ length: 300 }, () => \"#\".repeat(300)))", expected: 1, hidden: true },
      ],
      solution: `function countIslands(grid) {
  const visited = grid.map((row) => new Array(row.length).fill(false));
  const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // hoisted invariant
  let islands = 0;

  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] !== "#" || visited[r][c]) continue;
      islands++;
      const stack = [[r, c]];
      visited[r][c] = true;
      while (stack.length > 0) {
        const [cr, cc] = stack.pop();
        for (const [dr, dc] of directions) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (nr < 0 || nr >= grid.length || nc < 0 || nc >= grid[nr].length) continue;
          if (grid[nr][nc] !== "#" || visited[nr][nc]) continue;
          visited[nr][nc] = true;
          stack.push([nr, nc]);
        }
      }
    }
  }
  return islands;
}`,
      explanation: "The nested scan visits every cell once. Each time it meets unvisited land, a new island starts, and the `while` loop flood-fills it, marking all connected land as visited so the scan skips it later. Every cell is pushed at most once, so the total work is O(rows × cols) despite four levels of looping. An explicit stack avoids `RangeError` from deep recursion on the 300 × 300 test (90,000 connected cells). Marking cells visited when *pushing* (not when popping) prevents pushing the same cell many times.",
    },
  ],

  quiz: [
    {
      id: "nest-q-count",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "How many times does the inner body run?",
      code: { language: "javascript", code: `let count = 0;\nfor (let i = 0; i < 4; i++) {\n  for (let j = i + 1; j < 4; j++) {\n    count++;\n  }\n}\nconsole.log(count);` },
      options: ["16", "6", "10", "12"],
      answer: 1,
      optionNotes: ["That would be with `j` starting at 0.", null, "That would include pairs with `j = i` (4·5/2).", "That would be every ordered pair without self-pairs (4·3)."],
      explanation: "Unique pairs of 4 items: 4·3/2 = 6 (j runs 3, 2, 1, 0 times).",
    },
    {
      id: "nest-q-break",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this log?",
      code: { language: "javascript", code: `const out = [];\nfor (let i = 0; i < 3; i++) {\n  for (let j = 0; j < 3; j++) {\n    if (j === 1) break;\n    out.push(\`\${i}\${j}\`);\n  }\n}\nconsole.log(out);` },
      options: ["[ '00' ]", "[ '00', '10', '20' ]", "[ '00', '01', '02' ]", "[]"],
      answer: 1,
      optionNotes: ["`break` exits only the inner loop; the outer loop continues.", null, "The inner loop stops when j is 1.", "j = 0 is pushed before the break."],
      explanation: "An unlabeled `break` exits only the innermost loop, so each outer iteration pushes `i0` and then moves on.",
    },
    {
      id: "nest-q-complexity",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What is the time complexity of `a.filter(x => b.includes(x))` where `a` has n items and `b` has m items?",
      options: ["O(n)", "O(n + m)", "O(n · m)", "O(log n)"],
      answer: 2,
      optionNotes: ["`includes` is itself a loop over `b`.", "That is the complexity after converting `b` to a Set.", null, "Nothing here halves the search space."],
      explanation: "`includes` scans `b` linearly for every element of `a`. Converting `b` to a `Set` makes it O(n + m).",
    },
    {
      id: "nest-q-optimisations",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "A loop over 500,000 log lines is too slow. Which changes are likely to give a **significant** speed-up? (Select all that apply)",
      options: [
        "Move `new RegExp(pattern)` from inside the loop to before it",
        "Replace a `knownIps.includes(ip)` check inside the loop with a Set lookup",
        "Change `i++` to `++i`",
        "Stop the loop as soon as the needed result is found",
      ],
      answers: [0, 1, 3],
      explanation: "Hoisting an expensive invariant, removing a hidden inner loop and exiting early all reduce real work. `i++` vs `++i` compiles to the same thing when the value is unused.",
    },
    {
      id: "nest-q-length",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In modern engines, caching `arr.length` in a local variable before a `for` loop over a normal array typically makes the loop much faster.",
      answer: false,
      explanation: "Optimising compilers already treat `length` as a cheap load and remove redundant bounds checks. It can matter for live DOM collections, but not for ordinary arrays.",
    },
    {
      id: "nest-q-label-name",
      format: "text",
      category: "concept",
      difficulty: "medium",
      prompt: "What is the name of the optimisation where work that gives the same result on every iteration is moved before the loop? (Three words, or its acronym.)",
      accepted: ["loop-invariant code motion", "loop invariant code motion", "LICM", "hoisting", "loop invariant hoisting"],
      explanation: "Loop-invariant code motion (hoisting). Engines do it for simple, side-effect-free expressions; you must do it manually for expensive calls like creating a `RegExp` or `Intl` formatter.",
    },
  ],

  recap: [
    "In nested loops the inner loop runs fully for every outer iteration: work = n × m (O(n²) on the same data).",
    "Use `j = i + 1` for unique pairs; it halves the work but is still O(n²).",
    "`break` exits only the inner loop; use a label or extract a function and `return` to exit both.",
    "The biggest optimisation is algorithmic: replace inner search loops (including hidden ones like `includes`/`find`) with a `Set` or `Map`.",
    "Hoist expensive invariant work and exit early; do not bother with `length` caching or `++i`.",
    "Measure with realistic data before and after optimising.",
  ],

  flashcards: [
    { id: "nest-fc-cost", kind: "concept", front: "Cost of a loop of n inside a loop of m?", back: "n × m executions of the inner body: O(n·m), or O(n²) over the same data." },
    { id: "nest-fc-pairs", kind: "syntax", front: "How do you loop over each unique pair once?", back: "`for (i = 0; i < n; i++) for (j = i + 1; j < n; j++)`" },
    { id: "nest-fc-set", kind: "interview", front: "Standard fix for an O(n·m) lookup loop?", back: "Index one side in a `Set`/`Map` (O(m)), then do O(1) lookups while looping the other side: O(n + m)." },
    { id: "nest-fc-hidden", kind: "mistake", front: "Why is `filter` + `includes` a nested loop?", back: "`includes` linearly scans its array on every call, so it runs once per filtered element." },
    { id: "nest-fc-licm", kind: "definition", front: "Loop-invariant code motion?", back: "Moving computations whose result does not change between iterations out of the loop." },
  ],

  references: [
    { label: "MDN: Loops and iteration", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Loops_and_iteration" },
    { label: "MDN: label (labeled statements)", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/label" },
    { label: "MDN: Set", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set" },
    { label: "V8 blog: Elements kinds in V8", url: "https://v8.dev/blog/elements-kinds" },
    { label: "MDN: performance.now()", url: "https://developer.mozilla.org/en-US/docs/Web/API/Performance/now" },
  ],
};

export default nestedLoopsAndOptimization;
