import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "prefix-sums",
  title: "Prefix Sums, Difference Arrays and Range Queries",
  level: "intermediate",
  minutes: 45,
  summary: "Precompute cumulative sums so any range sum is one subtraction, count subarrays with a target sum using a hash map of prefixes, and apply range updates in O(1) with difference arrays.",
  objectives: [
    "Build 1D prefix sum arrays and answer range-sum queries in O(1)",
    "Count subarrays with sum k (including negatives) using prefix sums and a Map",
    "Build 2D prefix sums for rectangle queries on grids",
    "Apply many range updates efficiently with a difference array",
    "Generalise the idea to prefix XOR, prefix counts and prefix/suffix products",
  ],
  keyConcepts: ["Prefix array with leading 0", "Range sum = P[r + 1] − P[l]", "Prefix sum + hash map", "2D inclusion-exclusion", "Difference array", "Prefix XOR", "Precompute vs query trade-off"],

  what: `A **prefix sum** array stores, at each position, the total of all elements before it:

\`P[0] = 0\`, \`P[i + 1] = P[i] + a[i]\`

With it, the sum of any range \`a[l..r]\` (inclusive) is just **\`P[r + 1] − P[l]\`**: O(1) per query after O(n) preprocessing.

The idea generalises:

- **Prefix sums + hash map** answer "how many subarrays sum to k?", even with negative numbers.
- **2D prefix sums** give the sum of any rectangle of a grid in O(1).
- **Difference arrays** are the inverse: they record range **updates** in O(1) each and rebuild the final array with one prefix pass.
- Any **invertible** associative operation works: XOR (its own inverse), counts, and with care products.`,

  why: `Many systems answer the same kind of aggregate question over and over: "revenue between day 30 and day 90", "number of errors in this time range", "how many pixels are lit inside this rectangle". Recomputing each answer costs O(n) per query; with q queries that is O(n · q), which for 10⁵ × 10⁵ is 10¹⁰ operations. A prefix array makes it O(n + q).

Databases expose the same idea as cumulative window functions (\`SUM(x) OVER (ORDER BY day)\`), image processing uses 2D prefix sums under the name **summed-area table** (or integral image, used by the Viola–Jones face detector), and calendar or booking systems use difference arrays to apply thousands of overlapping reservations at once.`,

  how: `### Building and querying

1. Allocate \`P\` of length n + 1 with \`P[0] = 0\`. The extra leading zero removes every special case for ranges starting at 0.
2. Fill it left to right: \`P[i + 1] = P[i] + a[i]\`.
3. The sum of \`a[l..r]\` is \`P[r + 1] − P[l]\`: the total up to r minus the total before l.

### Counting subarrays with a target

A subarray \`a[l..r]\` sums to k exactly when \`P[r + 1] − P[l] = k\`, i.e. \`P[l] = P[r + 1] − k\`. Scan left to right, keep a Map from each prefix value seen so far to how many times it occurred, and for each new prefix add \`count[prefix − k]\`. Seed the map with \`{0: 1}\` for subarrays that start at index 0. This works with negative numbers, unlike a sliding window.

### Difference arrays

To add v to every element of \`[l, r]\`, do \`D[l] += v\` and \`D[r + 1] −= v\`. After all updates, the prefix sum of D gives each element's total increment. Each update is O(1); materialising is O(n).`,

  subtopics: [
    {
      title: "1D prefix sums and range queries",
      body: `Use a leading zero so that \`sum(l, r) = P[r + 1] − P[l]\` works for every 0 ≤ l ≤ r < n. Prefix arrays only work for **static** data: if values change between queries, each update costs O(n) to rebuild. For mixed updates and queries use a **Fenwick tree** (binary indexed tree) or **segment tree**, both O(log n) per operation.

Prefix sums of very large integers can exceed \`Number.MAX_SAFE_INTEGER\` (2⁵³ − 1 ≈ 9 · 10¹⁵); use \`BigInt\` or modular arithmetic when totals can get that large.`,
      code: {
        language: "javascript",
        code: `function buildPrefix(a) {
  const P = new Array(a.length + 1);
  P[0] = 0;
  for (let i = 0; i < a.length; i++) P[i + 1] = P[i] + a[i];
  return P;
}
const rangeSum = (P, l, r) => P[r + 1] - P[l]; // inclusive l..r`,
      },
    },
    {
      title: "Prefix sums with a hash map",
      body: `"Subarray sum equals k", "longest subarray with sum 0", "contiguous array with equal 0s and 1s" (map 0 → −1 first) and "subarray sums divisible by k" (store \`((P % k) + k) % k\`) all share one shape: scan once, look up a **complementary prefix** in a Map, then record the current prefix.

Store **counts** when the question is "how many", and **first index** when it is "longest" (keep the earliest occurrence so the span is maximal). Always look up before inserting, so a subarray never pairs a prefix with itself.`,
    },
    {
      title: "2D prefix sums (summed-area tables)",
      body: `For a grid, let \`S[i + 1][j + 1]\` be the sum of the rectangle from (0, 0) to (i, j). Build it with inclusion-exclusion:

\`S[i+1][j+1] = g[i][j] + S[i][j+1] + S[i+1][j] − S[i][j]\`

and query the rectangle with corners (r1, c1) to (r2, c2) as:

\`S[r2+1][c2+1] − S[r1][c2+1] − S[r2+1][c1] + S[r1][c1]\`

The subtracted strips overlap in the top-left block, which was removed twice and must be added back once.`,
    },
    {
      title: "Difference arrays for range updates",
      body: `A difference array \`D\` satisfies \`a[i] = D[0] + … + D[i]\`, so changing one D entry shifts a whole suffix of \`a\`. A range add on \`[l, r]\` is a +v at l and a −v at r + 1. Apply all k updates in O(k), then rebuild in O(n): O(n + k) instead of O(n · k).

Typical uses: car pooling / flight bookings (how many passengers per stop), counting how many intervals cover each point, and "maximum overlap" in scheduling (the "meeting rooms" family, also solvable by sorting endpoints as covered in module 12).`,
    },
    {
      title: "Prefix XOR and prefix/suffix products",
      body: `XOR is its own inverse (\`x ^ x = 0\`), so with \`X[i + 1] = X[i] ^ a[i]\` the XOR of \`a[l..r]\` is \`X[r + 1] ^ X[l]\`. Counting subarrays with XOR equal to k uses the same Map trick as sums.

Multiplication has no inverse when a value is 0, so "product of array except self" combines a **prefix product** from the left with a **suffix product** from the right instead of dividing (that exercise is in the Arrays lesson of module 02).`,
    },
  ],

  syntax: {
    body: "The three core formulas.",
    code: {
      language: "javascript",
      code: `// 1D: P has length n + 1, P[0] = 0
sum(l, r) = P[r + 1] - P[l];

// 2D: S has size (rows + 1) x (cols + 1)
rect(r1, c1, r2, c2) = S[r2 + 1][c2 + 1] - S[r1][c2 + 1] - S[r2 + 1][c1] + S[r1][c1];

// Difference array: add v to a[l..r]
D[l] += v;
D[r + 1] -= v; // D has length n + 1`,
    },
  },

  examples: [
    {
      id: "range-queries",
      title: "Answering many range-sum queries",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const sales = [5, 3, 8, 6, 1, 4, 7];
const P = [0];
for (const x of sales) P.push(P[P.length - 1] + x);
console.log("P = " + P.join(","));

const queries = [[0, 2], [2, 5], [6, 6], [0, 6]];
for (const [l, r] of queries) {
  console.log("sum(" + l + ".." + r + ") = " + (P[r + 1] - P[l]));
}`,
      expectedOutput: `P = 0,5,8,16,22,23,27,34
sum(0..2) = 16
sum(2..5) = 19
sum(6..6) = 7
sum(0..6) = 34`,
      explanation: "After one O(n) pass, every query is one subtraction. The leading 0 makes `sum(0..2)` = P[3] − P[0] work without a special case.",
    },
    {
      id: "subarray-sum-k",
      title: "Counting subarrays with sum k (negatives allowed)",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function subarraySum(nums, k) {
  const seen = new Map([[0, 1]]); // empty prefix
  let prefix = 0, count = 0;
  for (const x of nums) {
    prefix += x;
    count += seen.get(prefix - k) ?? 0;          // look up first
    seen.set(prefix, (seen.get(prefix) ?? 0) + 1); // then record
  }
  return count;
}

console.log(subarraySum([1, 1, 1], 2));
console.log(subarraySum([3, 4, 7, 2, -3, 1, 4, 2], 7));
console.log(subarraySum([1, -1, 1, -1], 0));`,
      expectedOutput: `2
4
4`,
      explanation: "Each prefix asks: how many earlier prefixes equal `prefix − k`? Every such earlier prefix marks the start of a subarray ending here with sum k. The seed `0 → 1` counts subarrays starting at index 0. O(n) time and O(n) space, with no requirement that values are positive.",
    },
    {
      id: "summed-area-table",
      title: "2D prefix sums for rectangle queries",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function buildSAT(grid) {
  const rows = grid.length, cols = grid[0].length;
  const S = Array.from({ length: rows + 1 }, () => new Array(cols + 1).fill(0));
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      S[i + 1][j + 1] = grid[i][j] + S[i][j + 1] + S[i + 1][j] - S[i][j];
    }
  }
  return (r1, c1, r2, c2) =>
    S[r2 + 1][c2 + 1] - S[r1][c2 + 1] - S[r2 + 1][c1] + S[r1][c1];
}

const grid = [
  [3, 0, 1, 4],
  [5, 6, 3, 2],
  [1, 2, 0, 1],
];
const rect = buildSAT(grid);
console.log(rect(0, 0, 2, 3)); // whole grid
console.log(rect(1, 1, 2, 2)); // 6 3 / 2 0
console.log(rect(0, 3, 2, 3)); // last column`,
      expectedOutput: `28
11
7`,
      explanation: "Inclusion-exclusion: take the big rectangle up to (r2, c2), remove the strip above and the strip to the left, then add back their overlap. Note `Array.from` with a factory so each row is a distinct array (module 02 showed the shared-row bug of `fill([])`).",
    },
    {
      id: "booking-difference",
      title: "Real-world: seats booked per flight with a difference array",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// bookings: [firstFlight, lastFlight, seats], flights are numbered 1..n
function corpFlightBookings(bookings, n) {
  const diff = new Array(n + 1).fill(0);
  for (const [first, last, seats] of bookings) {
    diff[first - 1] += seats;   // start adding at first
    diff[last] -= seats;        // stop after last
  }
  const totals = [];
  let running = 0;
  for (let i = 0; i < n; i++) {
    running += diff[i];
    totals.push(running);
  }
  return totals;
}

console.log(corpFlightBookings([[1, 2, 10], [2, 3, 20], [2, 5, 25]], 5));`,
      expectedOutput: `[ 10, 55, 45, 25, 25 ]`,
      explanation: "Each booking touches two cells regardless of how many flights it spans, and one prefix pass produces the totals. With k bookings and n flights this is O(n + k) instead of O(n · k). The same pattern counts concurrent users per minute from session start/end times.",
    },
  ],

  internals: `### Why the leading zero matters

Without \`P[0] = 0\`, the sum of \`a[0..r]\` needs a special case and the hash-map technique needs the \`{0: 1}\` seed added in a different form. Shifting indices by one is the standard way to make the empty prefix a real entry, which keeps every formula uniform.

### Precision and overflow

JavaScript numbers are IEEE-754 doubles. Integer prefix sums are exact up to 2⁵³ − 1; beyond that, adjacent integers cannot be represented and subtractions silently lose precision. Floating-point prefix sums accumulate rounding error, so \`P[r + 1] − P[l]\` for a small range late in a long array may differ slightly from summing the range directly. For money, keep integer cents; for huge totals, use \`BigInt\`.

### Typed arrays

For numeric data, \`Float64Array\` or \`Int32Array\` prefix arrays are contiguous, never change elements kind, and are zero-initialised, which avoids holes and gives predictable performance. Watch out: an \`Int32Array\` wraps around on overflow instead of growing.

### Beyond static data

A prefix array is the simplest point on a trade-off curve: O(1) query, O(n) update. A **Fenwick tree** stores partial prefix sums over power-of-two blocks to get O(log n) for both. A **segment tree** generalises to any associative operation (min, max, gcd), including those without an inverse, which prefix arrays cannot handle.`,

  mistakes: [
    {
      title: "Off-by-one in the range formula",
      explanation: "With a leading-zero prefix array the inclusive range [l, r] is `P[r + 1] − P[l]`. Writing `P[r] − P[l]` drops the last element; `P[r] − P[l − 1]` belongs to the version without a leading zero and breaks at l = 0.",
      wrong: { language: "javascript", code: `const sum = P[r] - P[l]; // misses a[r]` },
      right: { language: "javascript", code: `const sum = P[r + 1] - P[l];` },
    },
    {
      title: "Forgetting the {0: 1} seed",
      explanation: "Subarrays that start at index 0 match the empty prefix. Without the seed, `subarraySum([2], 2)` returns 0.",
      wrong: { language: "javascript", code: `const seen = new Map();` },
      right: { language: "javascript", code: `const seen = new Map([[0, 1]]);` },
    },
    {
      title: "Recording the prefix before looking it up",
      explanation: "If you insert the current prefix first, k = 0 counts the empty subarray at every position.",
      wrong: { language: "javascript", code: `seen.set(p, (seen.get(p) ?? 0) + 1);\ncount += seen.get(p - k) ?? 0;` },
      right: { language: "javascript", code: `count += seen.get(p - k) ?? 0;\nseen.set(p, (seen.get(p) ?? 0) + 1);` },
    },
    {
      title: "Negative remainders in \"divisible by k\" problems",
      explanation: "In JavaScript `-1 % 5 === -1`, so prefixes that are congruent mod k can get different keys. Normalise with `((p % k) + k) % k`.",
    },
  ],

  bestPractices: [
    "Use a prefix array of length n + 1 with P[0] = 0 and the inclusive formula P[r + 1] − P[l].",
    "Reach for prefix sums + Map whenever a sum condition involves negative numbers or exact targets.",
    "Store counts for \"how many\" questions and first indices for \"longest\" questions.",
    "Switch to a Fenwick or segment tree when values change between queries.",
    "Keep money in integer units and consider BigInt when prefix totals may exceed 2⁵³.",
  ],

  interview: [
    {
      question: "Why does \"subarray sum equals k\" need prefix sums instead of a sliding window?",
      answer: "A sliding window relies on monotonicity: shrinking must not increase the sum. With negative numbers that fails, so valid subarrays can be skipped. Prefix sums turn the condition into P[j] − P[i] = k, and a Map of previously seen prefix counts finds all matching i for each j in O(1). Total O(n) time and O(n) space.",
      level: "intermediate",
    },
    {
      question: "How would you support both point updates and range-sum queries efficiently?",
      answer: "A plain prefix array costs O(n) per update. Use a Fenwick tree (binary indexed tree): each index stores the sum of a block whose size is its lowest set bit, giving O(log n) update and prefix query, and range sum = prefix(r) − prefix(l − 1). A segment tree also gives O(log n) and supports operations without an inverse (min, max) and lazy range updates.",
      level: "advanced",
    },
    {
      question: "Find the longest contiguous subarray with an equal number of 0s and 1s.",
      answer: "Map 0 to −1 so the condition becomes \"sum = 0\". Scan with a running prefix and a Map from prefix to its **first** index (seeded with 0 → −1). When the current prefix was seen before at index i, the subarray (i, j] sums to 0; its length is j − i. Keeping the first occurrence maximises length. O(n) time, O(n) space.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "ps-pivot-index",
      title: "Find the pivot index",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`pivotIndex(nums)\` that returns the **leftmost** index i where the sum of elements strictly to the left equals the sum strictly to the right, or -1 if none exists. The sum of an empty side is 0.

**Constraints**
- 1 ≤ nums.length ≤ 10⁵; -1000 ≤ nums[i] ≤ 1000
- O(n) time, O(1) extra space

**Example:** \`pivotIndex([1, 7, 3, 6, 5, 6])\` → \`3\` (1 + 7 + 3 = 11 = 5 + 6).`,
      requirements: ["Return the leftmost pivot", "O(n) time with a running prefix, O(1) space"],
      input: "pivotIndex([1, 7, 3, 6, 5, 6])",
      expectedOutput: "3",
      starter: `function pivotIndex(nums) {
  return Math.floor(nums.length / 2);
}
`,
      hints: [
        "If you know the total and the sum to the left of i, what is the sum to the right?",
        "right = total − left − nums[i]. Keep `left` as a running prefix while scanning.",
        "Compare before adding nums[i] to `left`, and return as soon as they match to get the leftmost index.",
      ],
      tests: [
        { description: "example", call: "pivotIndex([1, 7, 3, 6, 5, 6])", expected: 3 },
        { description: "no pivot", call: "pivotIndex([1, 2, 3])", expected: -1 },
        { description: "pivot at index 0", call: "pivotIndex([2, 1, -1])", expected: 0 },
        { description: "single element", call: "pivotIndex([7])", expected: 0, hidden: true },
        { description: "leftmost of several", call: "pivotIndex([0, 0, 0])", expected: 0, hidden: true },
        { description: "negative values, pivot at end", call: "pivotIndex([-1, -1, 0, 1, 1, 0])", expected: 5, hidden: true },
      ],
      solution: `function pivotIndex(nums) {
  let total = 0;
  for (const x of nums) total += x;
  let left = 0;
  for (let i = 0; i < nums.length; i++) {
    if (left === total - left - nums[i]) return i;
    left += nums[i];
  }
  return -1;
}`,
      explanation: "The prefix sum before i is `left`, and the suffix after i is `total − left − nums[i]`, so no prefix array needs to be stored. **Time:** O(n), two passes. **Space:** O(1).",
    },
    {
      kind: "code",
      id: "ps-subarrays-div-k",
      title: "Subarray sums divisible by K",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`subarraysDivByK(nums, k)\` that returns the number of non-empty **contiguous** subarrays whose sum is divisible by \`k\`.

**Constraints**
- 1 ≤ nums.length ≤ 3 · 10⁴ (O(n²) is too slow)
- -10⁴ ≤ nums[i] ≤ 10⁴, 2 ≤ k ≤ 10⁴

**Example:** \`subarraysDivByK([4, 5, 0, -2, -3, 1], 5)\` → \`7\`.`,
      requirements: ["O(n) time", "Handle negative numbers correctly"],
      input: "subarraysDivByK([4, 5, 0, -2, -3, 1], 5)",
      expectedOutput: "7",
      starter: `function subarraysDivByK(nums, k) {
  let count = 0;
  for (const x of nums) if (x % k === 0) count++;
  return count;
}
`,
      hints: [
        "sum(l..r) is divisible by k exactly when P[r + 1] and P[l] have the same remainder mod k.",
        "Count how many prefixes have each remainder. Each new prefix pairs with every earlier prefix of the same remainder.",
        "Normalise remainders with `((p % k) + k) % k` because JavaScript's `%` can return negative values. Seed remainder 0 with count 1.",
      ],
      tests: [
        { description: "example", call: "subarraysDivByK([4, 5, 0, -2, -3, 1], 5)", expected: 7 },
        { description: "none divisible", call: "subarraysDivByK([5], 9)", expected: 0 },
        { description: "negative numbers", call: "subarraysDivByK([-1, 2, 9], 2)", expected: 2 },
        { description: "all zeros", call: "subarraysDivByK([0, 0, 0], 3)", expected: 6, hidden: true },
        { description: "negative prefix remainders must match positive ones", call: "subarraysDivByK([-3, 1, 2], 3)", expected: 3, hidden: true },
        { description: "30k elements", call: "subarraysDivByK(Array.from({ length: 30000 }, () => 7), 7)", expected: 450015000, hidden: true },
      ],
      solution: `function subarraysDivByK(nums, k) {
  const count = new Array(k).fill(0);
  count[0] = 1; // empty prefix
  let prefix = 0, total = 0;
  for (const x of nums) {
    prefix += x;
    const r = ((prefix % k) + k) % k;
    total += count[r];
    count[r]++;
  }
  return total;
}`,
      explanation: "Two prefixes with the same remainder differ by a multiple of k, so the subarray between them is divisible by k. Counting remainders turns the pair search into a lookup. Because remainders are in [0, k), an array of size k replaces the Map. **Time:** O(n + k). **Space:** O(k). In the last test every one of the n(n + 1)/2 subarrays qualifies.",
    },
    {
      kind: "code",
      id: "ps-range-addition",
      title: "Range additions then range queries",
      difficulty: "hard",
      language: "javascript",
      prompt: `An array of length \`n\` starts as all zeros. Write \`processOps(n, updates, queries)\`:

- \`updates\` is a list of \`[l, r, v]\`: add \`v\` to every index in \`[l, r]\` (inclusive).
- After **all** updates, \`queries\` is a list of \`[l, r]\`: return the sum of the final array over \`[l, r]\`.

Return an array with one answer per query.

**Constraints**
- 1 ≤ n ≤ 10⁵, up to 10⁵ updates and 10⁵ queries (O(n · q) is far too slow)
- 0 ≤ l ≤ r < n, -1000 ≤ v ≤ 1000

**Example:** \`processOps(5, [[1, 3, 2], [2, 4, 3]], [[0, 4], [2, 2]])\` → \`[15, 5]\` (final array \`[0, 2, 5, 5, 3]\`).`,
      requirements: ["Apply each update in O(1) with a difference array", "Answer each query in O(1) with a prefix array", "Overall O(n + u + q)"],
      input: "processOps(5, [[1, 3, 2], [2, 4, 3]], [[0, 4], [2, 2]])",
      expectedOutput: "[15, 5]",
      starter: `function processOps(n, updates, queries) {
  return queries.map(() => 0);
}
`,
      hints: [
        "First build a difference array of length n + 1: `diff[l] += v; diff[r + 1] -= v`.",
        "One prefix pass over diff gives the final values; a second prefix pass over the values gives prefix sums.",
        "Answer each query as `P[r + 1] - P[l]` with P[0] = 0.",
      ],
      tests: [
        { description: "example", call: "processOps(5, [[1, 3, 2], [2, 4, 3]], [[0, 4], [2, 2]])", expected: [15, 5] },
        { description: "no updates", call: "processOps(3, [], [[0, 2]])", expected: [0] },
        { description: "negative updates", call: "processOps(4, [[0, 3, 5], [1, 2, -7]], [[0, 0], [1, 2], [0, 3]])", expected: [5, -4, 6] },
        { description: "update touching the last index", call: "processOps(3, [[2, 2, 9]], [[2, 2], [0, 1]])", expected: [9, 0], hidden: true },
        { description: "100k updates and queries", call: "(() => { const n = 100000; const ups = Array.from({ length: n }, (_, i) => [0, i, 1]); const qs = Array.from({ length: n }, () => [n - 1, n - 1]); const r = processOps(n, ups, qs); return [r.length, r[0], processOps(n, ups, [[0, 0]])[0]]; })()", expected: [100000, 1, 100000], hidden: true },
      ],
      solution: `function processOps(n, updates, queries) {
  const diff = new Array(n + 1).fill(0);
  for (const [l, r, v] of updates) {
    diff[l] += v;
    diff[r + 1] -= v;
  }
  const P = new Array(n + 1).fill(0);
  let value = 0;
  for (let i = 0; i < n; i++) {
    value += diff[i];       // final a[i]
    P[i + 1] = P[i] + value; // prefix of final array
  }
  return queries.map(([l, r]) => P[r + 1] - P[l]);
}`,
      explanation: "The difference array records where each update starts and stops affecting values; its running sum reconstructs the final array. Accumulating again gives prefix sums for O(1) range queries. **Time:** O(n + u + q). **Space:** O(n). The two layers show that prefix sums and difference arrays are inverse operations.",
    },
  ],

  quiz: [
    {
      id: "ps-q1",
      format: "single",
      category: "completion",
      difficulty: "easy",
      prompt: "With `P[0] = 0` and `P[i + 1] = P[i] + a[i]`, the sum of `a[l..r]` (inclusive) is:",
      options: ["P[r] − P[l]", "P[r + 1] − P[l]", "P[r] − P[l − 1]", "P[r + 1] − P[l + 1]"],
      answer: 1,
      optionNotes: ["Misses a[r].", null, "That is the formula without the leading zero; breaks at l = 0.", "Misses a[l]."],
      explanation: "P[r + 1] is the sum of a[0..r]; subtract P[l], the sum of a[0..l − 1].",
    },
    {
      id: "ps-q2",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const d = new Array(6).fill(0);\nfor (const [l, r, v] of [[0, 2, 1], [1, 4, 2]]) { d[l] += v; d[r + 1] -= v; }\nlet run = 0;\nconsole.log(d.slice(0, 5).map((x) => (run += x)).join(","));` },
      options: ["1,3,3,2,2", "1,2,2,2,2", "1,3,3,2,0", "1,1,1,2,2"],
      answer: 0,
      explanation: "Index 0 gets +1; indices 1–2 get +1 and +2; indices 3–4 get +2: 1,3,3,2,2.",
    },
    {
      id: "ps-q3",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Prefix sums are a good choice when the array is updated frequently between range queries.",
      answer: false,
      explanation: "Every point update would require rebuilding O(n) prefix entries. Use a Fenwick tree or segment tree for O(log n) updates and queries.",
    },
    {
      id: "ps-q4",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`count([3], 3)` returns 0 instead of 1. What is missing?",
      code: { language: "javascript", code: `function count(nums, k) {\n  const seen = new Map();\n  let p = 0, c = 0;\n  for (const x of nums) {\n    p += x;\n    c += seen.get(p - k) ?? 0;\n    seen.set(p, (seen.get(p) ?? 0) + 1);\n  }\n  return c;\n}` },
      options: ["`p` must start at k", "The map must be seeded with the empty prefix: `new Map([[0, 1]])`", "Lookup must happen after insertion", "`p - k` should be `k - p`"],
      answer: 1,
      explanation: "Subarrays starting at index 0 pair with the empty prefix (sum 0), which must be counted once before the scan.",
    },
    {
      id: "ps-q5",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which tasks fit prefix sums or difference arrays? (Select all that apply)",
      options: [
        "Sum of pixel values inside many rectangles of a fixed image",
        "Number of subarrays whose XOR equals k",
        "Minimum value in many ranges of a static array",
        "Number of meetings in progress at each minute of the day",
      ],
      answers: [0, 1, 3],
      optionNotes: [null, null, "min has no inverse, so P[r] and P[l] cannot be subtracted; use a sparse table or segment tree.", null],
      explanation: "Prefix techniques require an invertible operation (sum, XOR, count). Range minimum needs a different structure.",
    },
  ],

  recap: [
    "Prefix array with a leading 0: range sum = P[r + 1] − P[l], O(n) build and O(1) per query.",
    "Prefix sums + Map count subarrays with an exact sum, even with negative numbers; seed {0: 1} and look up before inserting.",
    "2D prefix sums answer rectangle sums with inclusion-exclusion (summed-area table).",
    "Difference arrays apply range updates in O(1) each; one prefix pass materialises the result.",
    "Works for any invertible operation (sum, XOR, counts); use Fenwick or segment trees for dynamic data or min/max.",
  ],

  flashcards: [
    { id: "ps-fc1", kind: "syntax", front: "Inclusive range sum with leading-zero prefix array", back: "`P[r + 1] - P[l]`" },
    { id: "ps-fc2", kind: "concept", front: "Subarray sum equals k: what do you look up?", back: "How many earlier prefixes equal `prefix - k`." },
    { id: "ps-fc3", kind: "definition", front: "Difference array", back: "An array whose prefix sums give the values; a range add [l, r] is `D[l] += v; D[r+1] -= v`." },
    { id: "ps-fc4", kind: "syntax", front: "2D rectangle query", back: "`S[r2+1][c2+1] - S[r1][c2+1] - S[r2+1][c1] + S[r1][c1]`" },
    { id: "ps-fc5", kind: "mistake", front: "Remainder keys for negative prefixes", back: "`-1 % 5 === -1` in JS; normalise with `((p % k) + k) % k`." },
  ],

  references: [
    { label: "MDN: Number.MAX_SAFE_INTEGER", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/MAX_SAFE_INTEGER" },
    { label: "MDN: Remainder (%)", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Remainder" },
    { label: "cp-algorithms: Fenwick Tree", url: "https://cp-algorithms.com/data_structures/fenwick.html" },
    { label: "PostgreSQL docs: Window Functions", url: "https://www.postgresql.org/docs/17/tutorial-window.html" },
  ],
};

export default lesson;
