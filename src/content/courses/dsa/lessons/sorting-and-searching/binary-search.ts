import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "binary-search",
  title: "Searching and Binary Search: Bounds, Invariants and Searching the Answer Space",
  level: "intermediate",
  minutes: 50,
  summary: "Go from linear search to bug-free binary search: loop invariants, lower and upper bounds, rotated arrays, 2D matrices and binary search on the answer.",
  objectives: [
    "Choose between linear search, hashing and binary search for a lookup problem",
    "Write binary search from a loop invariant without off-by-one errors",
    "Implement lower bound and upper bound to find insertion points, first/last occurrences and counts",
    "Apply binary search to rotated arrays, 2D matrices and monotonic predicates over an answer range",
  ],
  keyConcepts: ["Linear search", "Binary search", "Loop invariant", "Half-open interval", "Lower bound / upper bound", "Overflow-safe midpoint", "Monotonic predicate", "Binary search on the answer", "Rotated sorted array"],

  what: `**Searching** means finding an element (or the position where it would be) in a collection.

- **Linear search** checks elements one by one: O(n), works on any data, and is what \`includes\`, \`indexOf\` and \`find\` do.
- **Hash lookup** (Set/Map, see the Hash Maps module) answers "is x present?" in O(1) average, but knows nothing about order.
- **Binary search** works on **sorted** data (or any monotonic yes/no question): compare with the middle element and throw away half of the remaining range each step, finding the answer in **O(log n)**: at most 20 steps for a million elements, 30 for a billion.

Binary search is not only "find x in an array". Its general form finds the **boundary** where a monotonic condition flips from false to true, which powers insertion points, range queries, and "minimise the maximum" optimisation problems.`,

  why: `Sorted data is everywhere: database B-tree indexes, sorted log files, timestamps, version histories, price tables. Binary search is how you query it without scanning. \`git bisect\` binary-searches commit history to find the commit that introduced a bug; database engines binary-search inside index pages; autocomplete finds the first word with a given prefix in a sorted dictionary.

Unlike a hash set, binary search answers **ordered** questions: "first element ≥ x", "how many values lie in [a, b)", "the closest timestamp before t". And binary search on the answer turns hard optimisation problems ("smallest capacity that ships everything in D days") into a series of easy yes/no checks. It is also famously easy to get subtly wrong, so interviewers love it.`,

  how: `Keep a search range that is **guaranteed to contain the answer** (the invariant), and shrink it by about half each iteration:

1. Pick \`mid\` in the middle of the current range.
2. Ask a question about \`mid\` whose answer tells you on which side the answer lies.
3. Move \`lo\` or \`hi\` past or onto \`mid\`, keeping the invariant true.
4. Stop when the range is empty or has a single candidate.

Each step halves the range, so after k steps n/2ᵏ candidates remain: k = ⌈log₂ n⌉ steps suffice. The bugs come from mismatching the range convention (closed \`[lo, hi]\` vs half-open \`[lo, hi)\`), the loop condition and the updates. Pick **one** template, state its invariant, and derive every line from it.`,

  subtopics: [
    {
      title: "Linear search vs binary search",
      body: `Linear search is O(n) per query but needs no preparation. Binary search is O(log n) per query but requires sorted data, which costs O(n log n) to produce once. With q queries: linear costs O(q · n); sort-then-search costs O(n log n + q log n). Sorting pays off once q is more than about log n. If you only need membership and no ordering, a Set is simpler and O(1). If the data changes constantly, keep it in a balanced BST or B-tree (Trees module) instead of re-sorting an array.`,
    },
    {
      title: "The closed-interval template: find an exact match",
      body: `Invariant: if the target exists, it is in \`nums[lo..hi]\` (inclusive). The range is non-empty while \`lo <= hi\`. Because \`mid\` has been checked, both updates exclude it: \`lo = mid + 1\` or \`hi = mid - 1\`. When the loop ends, the range is empty and the target is absent.

Compute the midpoint as \`lo + ((hi - lo) >> 1)\` or \`(lo + hi) >>> 1\`. In languages with fixed-size integers, \`(lo + hi) / 2\` can overflow (a real bug in Java's library for nine years). JavaScript numbers do not overflow at array sizes, but \`>> 1\` breaks above 2³¹ while \`Math.floor((lo + hi) / 2)\` is always safe.`,
      code: {
        language: "javascript",
        code: `function binarySearch(nums, target) {
  let lo = 0, hi = nums.length - 1;
  while (lo <= hi) {
    const mid = lo + ((hi - lo) >> 1);
    if (nums[mid] === target) return mid;
    if (nums[mid] < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}`,
      },
    },
    {
      title: "Lower bound and upper bound (half-open template)",
      body: `Most real problems ask for a **boundary**, not an exact match:

- **lower bound**: first index i with \`nums[i] >= target\` (the insertion point that keeps the array sorted, placing target before equal elements).
- **upper bound**: first index i with \`nums[i] > target\`.

Use the half-open range \`[lo, hi)\` with \`hi = nums.length\`, loop \`while (lo < hi)\`, and update \`lo = mid + 1\` when mid is too small or \`hi = mid\` when mid could be the answer. The loop ends with \`lo === hi\`, the boundary itself. From these two you get everything: first occurrence (\`lowerBound\`, if it holds target), last occurrence (\`upperBound - 1\`), count of target (\`upper - lower\`), and range counts for [a, b).`,
    },
    {
      title: "Binary search on a monotonic predicate",
      body: `Generalise: given a predicate \`ok(x)\` that is false, false, …, false, true, true, … over a range, find the first true. Arrays are just one source of predicates (\`ok(i) = nums[i] >= target\`). The predicate can be anything monotonic:

- First bad version: \`ok(v) = isBad(v)\`.
- Integer square root: last x with x² ≤ n.
- **Binary search on the answer**: "can we ship all packages in D days with capacity c?" If capacity c works, any larger capacity works too, so the predicate is monotonic in c. Binary-search c between max(weight) and sum(weights), checking feasibility greedily in O(n) each time: O(n log S) total.

The recipe: identify the answer range, prove monotonicity, write \`ok\`, then search for the boundary.`,
      code: {
        language: "javascript",
        code: `// first x in [lo, hi] where ok(x) is true (assumes ok(hi) is true)
function firstTrue(lo, hi, ok) {
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (ok(mid)) hi = mid;    // mid may be the answer
    else lo = mid + 1;        // answer is strictly right of mid
  }
  return lo;
}`,
      },
    },
    {
      title: "Rotated sorted arrays and 2D matrices",
      body: `A sorted array rotated at an unknown pivot (\`[4, 5, 6, 7, 0, 1, 2]\`) is not globally sorted, but for any \`mid\` **at least one half is sorted**. Compare \`nums[lo]\` with \`nums[mid]\` to find which half is sorted, check whether the target lies inside that half's value range, and discard the other half: still O(log n) when values are distinct (duplicates can force O(n) in the worst case).

A matrix whose rows are sorted and where each row starts after the previous row ends is one sorted array of length rows × cols in disguise: index \`k\` maps to \`matrix[Math.floor(k / cols)][k % cols]\`. If only rows and columns are sorted independently, use the **staircase search** from the top-right corner instead (O(rows + cols)).`,
    },
  ],

  syntax: {
    body: "Two templates cover almost every binary search. Pick one convention and do not mix them.",
    code: {
      language: "javascript",
      code: `// 1) Exact match, closed interval [lo, hi]
let lo = 0, hi = n - 1;
while (lo <= hi) {
  const mid = (lo + hi) >>> 1;
  if (a[mid] === x) return mid;
  if (a[mid] < x) lo = mid + 1; else hi = mid - 1;
}

// 2) Boundary, half-open interval [lo, hi): first index where cond is true
let left = 0, right = n;
while (left < right) {
  const mid = (left + right) >>> 1;
  if (cond(mid)) right = mid; else left = mid + 1;
}
// left === right === first index with cond(true), or n if none`,
    },
  },

  examples: [
    {
      id: "trace-binary-search",
      title: "Tracing the search range",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function binarySearch(nums, target) {
  let lo = 0, hi = nums.length - 1;       // search space: [lo, hi]
  while (lo <= hi) {
    const mid = lo + ((hi - lo) >> 1);
    console.log("lo=" + lo + " hi=" + hi + " mid=" + mid + " nums[mid]=" + nums[mid]);
    if (nums[mid] === target) return mid;
    if (nums[mid] < target) lo = mid + 1; // target is right of mid
    else hi = mid - 1;                    // target is left of mid
  }
  return -1;
}

const sorted = [2, 5, 8, 12, 16, 23, 38, 56, 72, 91];
console.log("found at", binarySearch(sorted, 23));
console.log("found at", binarySearch(sorted, 40));`,
      expectedOutput: `lo=0 hi=9 mid=4 nums[mid]=16
lo=5 hi=9 mid=7 nums[mid]=56
lo=5 hi=6 mid=5 nums[mid]=23
found at 5
lo=0 hi=9 mid=4 nums[mid]=16
lo=5 hi=9 mid=7 nums[mid]=56
lo=5 hi=6 mid=5 nums[mid]=23
lo=6 hi=6 mid=6 nums[mid]=38
found at -1`,
      explanation: "Ten elements need at most ⌈log₂ 11⌉ = 4 probes. Searching for 40, the range shrinks to the single element 38; since 38 < 40, `lo` becomes 7 > `hi` = 6, the range is empty and the loop ends. At that moment `lo` (7) is exactly where 40 would be inserted, which is why the same loop also gives insertion points.",
    },
    {
      id: "lower-upper-bound",
      title: "Lower bound, upper bound and counting occurrences",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// First index i with nums[i] >= target (nums.length if none)
function lowerBound(nums, target) {
  let lo = 0, hi = nums.length;          // answer is in [lo, hi]
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (nums[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

// First index i with nums[i] > target
function upperBound(nums, target) {
  let lo = 0, hi = nums.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (nums[mid] <= target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

const nums = [1, 2, 2, 2, 5, 7, 7, 9];
for (const t of [2, 7, 6, 0, 10]) {
  const lo = lowerBound(nums, t), hi = upperBound(nums, t);
  console.log("target " + t + ": lower=" + lo + " upper=" + hi + " count=" + (hi - lo));
}`,
      expectedOutput: `target 2: lower=1 upper=4 count=3
target 7: lower=5 upper=7 count=2
target 6: lower=5 upper=5 count=0
target 0: lower=0 upper=0 count=0
target 10: lower=8 upper=8 count=0`,
      explanation: "The two functions differ only in `<` vs `<=`. For a missing value (6) both return its insertion point (5), so the count is 0. For values outside the array they return 0 or `nums.length`, which is why the half-open template starts with `hi = nums.length`. Counting occurrences this way is O(log n) no matter how many duplicates there are.",
    },
    {
      id: "answer-space-and-matrix",
      title: "Binary search on the answer and in a matrix",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Largest integer r with r * r <= n: binary search on the answer.
function isqrt(n) {
  let lo = 0, hi = n;            // answer in [lo, hi]
  let steps = 0;
  while (lo < hi) {
    steps++;
    const mid = Math.ceil((lo + hi) / 2); // upper mid: avoids an infinite loop when lo = mid
    if (mid * mid <= n) lo = mid;   // mid works: answer is mid or larger
    else hi = mid - 1;              // mid too big
  }
  return [lo, steps];
}

for (const n of [0, 1, 15, 16, 1000000, 2147395599]) {
  const [r, steps] = isqrt(n);
  console.log("isqrt(" + n + ") = " + r + " in " + steps + " steps");
}

// Search a row-major sorted matrix as if it were one flat sorted array.
function searchMatrix(matrix, target) {
  const rows = matrix.length, cols = matrix[0].length;
  let lo = 0, hi = rows * cols - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    const value = matrix[Math.floor(mid / cols)][mid % cols];
    if (value === target) return [Math.floor(mid / cols), mid % cols];
    if (value < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return null;
}
const grid = [
  [1, 3, 5, 7],
  [10, 11, 16, 20],
  [23, 30, 34, 60],
];
console.log(searchMatrix(grid, 16), searchMatrix(grid, 13));`,
      expectedOutput: `isqrt(0) = 0 in 0 steps
isqrt(1) = 1 in 1 steps
isqrt(15) = 3 in 4 steps
isqrt(16) = 4 in 4 steps
isqrt(1000000) = 1000 in 20 steps
isqrt(2147395599) = 46339 in 31 steps
[ 1, 2 ] null`,
      explanation: "`isqrt` never touches an array: it searches the range of possible answers using the monotonic predicate `mid² ≤ n` and finds the **last** true. Because the update is `lo = mid`, the midpoint must round **up**; with a rounded-down mid and lo = hi − 1, `lo = mid` would make no progress and loop forever. The matrix search maps a flat index to (row, column), giving O(log(rows · cols)).",
    },
    {
      id: "log-range-query",
      title: "Real-world: time-range queries over sorted logs",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const logs = [
  { ts: 1000, msg: "boot" },
  { ts: 1004, msg: "connect db" },
  { ts: 1010, msg: "GET /" },
  { ts: 1010, msg: "GET /api/users" },
  { ts: 1017, msg: "POST /api/orders" },
  { ts: 1023, msg: "GET /health" },
  { ts: 1031, msg: "shutdown" },
];

// First index whose timestamp is >= t (logs are sorted by ts).
function firstAtOrAfter(entries, t) {
  let lo = 0, hi = entries.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (entries[mid].ts < t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

// All entries with from <= ts < to, in O(log n + k).
function range(entries, from, to) {
  return entries.slice(firstAtOrAfter(entries, from), firstAtOrAfter(entries, to));
}

console.log(range(logs, 1005, 1020).map((e) => e.ts + " " + e.msg));
console.log(range(logs, 1010, 1011).length, range(logs, 2000, 3000).length);`,
      expectedOutput: `[ '1010 GET /', '1010 GET /api/users', '1017 POST /api/orders' ]
2 0`,
      explanation: "Append-only logs, metrics and event streams are naturally sorted by time, so two lower-bound searches find a half-open time window in O(log n), plus O(k) to copy the k matching entries. Time-series databases and Kafka's offset index use the same idea on disk. Half-open windows `[from, to)` compose cleanly: consecutive windows never double-count an entry.",
    },
  ],

  visualization: {
    id: "dsa-binary-search",
    caption: "Watch `lo`, `mid` and `hi` move over a sorted array. Notice that each comparison discards half of the remaining candidates, and try a target that is absent to see where `lo` ends up: that final position is the insertion point (lower bound).",
  },

  internals: `### Why log₂ n steps

Each iteration keeps at most ⌈r/2⌉ of r candidates. Starting from n, after k iterations at most n/2ᵏ remain, so the loop runs ⌊log₂ n⌋ + 1 times at most. Binary search is optimal for comparison-based search in a sorted array: a decision tree with n + 1 possible outcomes needs depth log₂(n + 1).

### Proving termination and correctness

Correct binary search rests on three facts: the invariant holds initially; each iteration preserves it; each iteration strictly shrinks the range. The classic infinite loop appears when an update can leave the range unchanged: with \`lo < hi\`, \`mid = floor((lo + hi) / 2)\` and the update \`lo = mid\`, a two-element range never shrinks. The fix is to pair \`lo = mid\` with an **upper** midpoint, or (better) rephrase the predicate so that you update \`hi = mid\` / \`lo = mid + 1\`.

### Memory access and the real cost

On large arrays, binary search jumps across memory and incurs a cache miss for most of its first steps, so it is far from "free". Databases use **B-trees** with hundreds of keys per node: they binary-search inside a node that fits in one disk page or cache line group, then follow a single pointer, reducing the number of slow memory or disk reads from log₂ n to log₂₅₆ n. Libraries such as C++ \`std::lower_bound\` and Python's \`bisect\` implement exactly the half-open lower/upper bound shown in this lesson; JavaScript has no built-in binary search, so you write it yourself or use a library.

### Exponential (galloping) search

When the array is unbounded or the target is likely near the start, probe indices 1, 2, 4, 8 … until you pass the target, then binary-search the last interval. That costs O(log i) where i is the target's position. TimSort's galloping mode (Sorting lesson) uses exactly this.`,

  mistakes: [
    {
      title: "Mixing interval conventions",
      explanation: "Using `hi = nums.length` (half-open) with `while (lo <= hi)` (closed) reads `nums[nums.length]`, which is `undefined` in JavaScript, and can loop or return a wrong index. Pick one convention and derive all three lines (init, condition, updates) from it.",
      wrong: { language: "javascript", code: `let lo = 0, hi = nums.length;\nwhile (lo <= hi) {\n  const mid = (lo + hi) >>> 1; // mid can equal nums.length\n  if (nums[mid] === t) return mid;\n  if (nums[mid] < t) lo = mid + 1; else hi = mid - 1;\n}` },
      right: { language: "javascript", code: `let lo = 0, hi = nums.length - 1; // closed [lo, hi]\nwhile (lo <= hi) {\n  const mid = (lo + hi) >>> 1;\n  if (nums[mid] === t) return mid;\n  if (nums[mid] < t) lo = mid + 1; else hi = mid - 1;\n}` },
    },
    {
      title: "`lo = mid` with a rounded-down midpoint",
      explanation: "When `hi = lo + 1`, `mid` equals `lo`, so `lo = mid` changes nothing and the loop never ends.",
      wrong: { language: "javascript", code: `while (lo < hi) {\n  const mid = Math.floor((lo + hi) / 2);\n  if (ok(mid)) lo = mid; else hi = mid - 1;\n}` },
      right: { language: "javascript", code: `while (lo < hi) {\n  const mid = Math.ceil((lo + hi) / 2); // round up\n  if (ok(mid)) lo = mid; else hi = mid - 1;\n}` },
    },
    {
      title: "Binary-searching unsorted data or a non-monotonic predicate",
      explanation: "Binary search silently returns wrong answers if the array is not sorted by the same key and order you compare with (e.g. sorted descending, or sorted by name but searched by id), or if the predicate is not monotonic. Assert or document the precondition; sort with the same comparator you search with.",
    },
    {
      title: "Returning on the first match when you need the first occurrence",
      explanation: "The exact-match template returns *some* index of the target. With duplicates, `[2, 2, 2]` may return index 1. Use lower bound for the first occurrence and upper bound − 1 for the last.",
    },
  ],

  bestPractices: [
    "Write the invariant as a comment (\"answer is in [lo, hi)\") before writing the loop.",
    "Prefer the half-open lower-bound template: it handles duplicates, insertion points and absent targets uniformly.",
    "Test the edge cases every time: empty array, one element, target smaller than all, larger than all, and all duplicates.",
    "For optimisation problems, look for a monotonic yes/no question and binary-search the answer range.",
    "Use a Set or Map instead when you only need membership and do not care about order.",
    "Keep the data sorted by the same key and comparator that the search uses.",
  ],

  interview: [
    {
      question: "How do you find the first and last position of a target in a sorted array with duplicates?",
      answer: "Run two boundary searches. First = lowerBound(target), the first index with value ≥ target; if it is out of range or the value differs, the target is absent. Last = upperBound(target) − 1, where upperBound is the first index with value > target. Both are O(log n), independent of the number of duplicates; scanning outward from a match would be O(n) in the worst case.",
      level: "intermediate",
    },
    {
      question: "What is 'binary search on the answer'? Give an example.",
      answer: "Instead of searching an array, you search the range of possible answers using a monotonic feasibility check. Example: minimum ship capacity to deliver packages in D days. If capacity c is feasible, so is c + 1, so feasibility is monotonic. Binary-search c in [max(weights), sum(weights)] and check each candidate greedily in O(n), for O(n log(sum)) total. Similar problems: Koko eating bananas, split array largest sum, minimum time to finish jobs.",
      level: "advanced",
    },
    {
      question: "How do you search in a rotated sorted array in O(log n)?",
      answer: "At each step, one of the halves [lo, mid] or [mid, hi] is sorted; compare nums[lo] with nums[mid] to tell which. If the target lies within the sorted half's value range, search there; otherwise search the other half. With distinct values this is O(log n). With duplicates, nums[lo] === nums[mid] gives no information and you can only shrink by one, so the worst case becomes O(n).",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "bs-search-insert",
      title: "Search insert position",
      difficulty: "easy",
      language: "javascript",
      prompt: `Given a sorted array of numbers (ascending, duplicates allowed) and a target, write \`searchInsert(nums, target)\` that returns the **first** index where \`target\` is found, or, if it is absent, the index where it would be inserted to keep the array sorted.

**Constraints**
- 0 ≤ nums.length ≤ 10⁶
- Must use O(log n) comparisons (tests check this by counting array reads through a Proxy).

**Examples:**
- \`searchInsert([1, 3, 5, 6], 5)\` → \`2\`
- \`searchInsert([1, 3, 5, 6], 2)\` → \`1\`
- \`searchInsert([1, 2, 2, 2, 3], 2)\` → \`1\``,
      requirements: ["Return the lower bound (first index with nums[i] >= target)", "O(log n) time", "Handle empty arrays and targets outside the range"],
      input: "searchInsert([1, 3, 5, 6], 2)",
      expectedOutput: "1",
      starter: `function searchInsert(nums, target) {
  return nums.indexOf(target);
}
`,
      hints: [
        "You are looking for the first index i where nums[i] >= target. If no such index exists, the answer is nums.length.",
        "Use a half-open range: lo = 0, hi = nums.length, loop while lo < hi.",
        "If nums[mid] < target, the answer is right of mid (lo = mid + 1); otherwise mid could be the answer (hi = mid).",
      ],
      tests: [
        { description: "found", call: "searchInsert([1, 3, 5, 6], 5)", expected: 2 },
        { description: "insert in the middle", call: "searchInsert([1, 3, 5, 6], 2)", expected: 1 },
        { description: "before all and after all", call: "[searchInsert([1, 3, 5, 6], 0), searchInsert([1, 3, 5, 6], 7)]", expected: [0, 4] },
        { description: "first of duplicates", call: "searchInsert([1, 2, 2, 2, 3], 2)", expected: 1 },
        { description: "empty array", call: "searchInsert([], 4)", expected: 0, hidden: true },
        { description: "uses O(log n) reads on 1,000,000 elements", call: "(() => { const data = Array.from({ length: 1000000 }, (_, i) => i * 2); let reads = 0; const p = new Proxy(data, { get(t, k) { if (typeof k === 'string' && /^\\d+$/.test(k)) reads++; return t[k]; } }); const r = searchInsert(p, 1234567); return [r, reads <= 40]; })()", expected: [617284, true], hidden: true },
      ],
      solution: `function searchInsert(nums, target) {
  let lo = 0, hi = nums.length; // answer in [lo, hi]
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (nums[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}`,
      explanation: "This is lower bound. The invariant is: every index before `lo` holds a value < target, and every index from `hi` on holds a value ≥ target. When `lo === hi`, that position is the first value ≥ target, which is both the first occurrence and the insertion point. **Time:** O(log n), about 20 reads for a million elements. **Space:** O(1).",
    },
    {
      kind: "code",
      id: "bs-rotated",
      title: "Search in a rotated sorted array",
      difficulty: "medium",
      language: "javascript",
      prompt: `An ascending array of **distinct** integers was rotated at an unknown index, e.g. \`[0, 1, 2, 4, 5, 6, 7]\` became \`[4, 5, 6, 7, 0, 1, 2]\`. Write \`searchRotated(nums, target)\` that returns the index of \`target\`, or \`-1\` if absent, in **O(log n)**.

**Constraints**
- 1 ≤ nums.length ≤ 10⁶, values distinct
- The rotation may be 0 (array fully sorted).
- Tests count array reads: a linear scan fails.

**Example:** \`searchRotated([4, 5, 6, 7, 0, 1, 2], 0)\` → \`4\``,
      requirements: ["O(log n) time", "Return -1 when absent", "Work for rotation 0 and for one or two elements"],
      input: "searchRotated([4, 5, 6, 7, 0, 1, 2], 0)",
      expectedOutput: "4",
      starter: `function searchRotated(nums, target) {
  let lo = 0, hi = nums.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if (nums[mid] === target) return mid;
    if (nums[mid] < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}
`,
      hints: [
        "For any mid, at least one of nums[lo..mid] or nums[mid..hi] is sorted. Which comparison tells you which one?",
        "If nums[lo] <= nums[mid], the left half is sorted. Then the target is in it exactly when nums[lo] <= target < nums[mid].",
        "Otherwise the right half is sorted: the target is in it when nums[mid] < target <= nums[hi]. Discard the half that cannot contain it.",
      ],
      tests: [
        { description: "target in the right part", call: "searchRotated([4, 5, 6, 7, 0, 1, 2], 0)", expected: 4 },
        { description: "target in the left part", call: "searchRotated([4, 5, 6, 7, 0, 1, 2], 5)", expected: 1 },
        { description: "absent", call: "searchRotated([4, 5, 6, 7, 0, 1, 2], 3)", expected: -1 },
        { description: "not rotated and tiny arrays", call: "[searchRotated([1, 2, 3], 3), searchRotated([1], 0), searchRotated([3, 1], 1)]", expected: [2, -1, 1], hidden: true },
        { description: "O(log n) reads on 1,000,000 elements", call: "(() => { const n = 1000000, k = 654321; const data = Array.from({ length: n }, (_, i) => (i + k) % n); let reads = 0; const p = new Proxy(data, { get(t, key) { if (typeof key === 'string' && /^\\d+$/.test(key)) reads++; return t[key]; } }); return [searchRotated(p, 10), searchRotated(p, 999999), reads <= 200]; })()", expected: [345689, 345678, true], hidden: true },
      ],
      solution: `function searchRotated(nums, target) {
  let lo = 0, hi = nums.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if (nums[mid] === target) return mid;
    if (nums[lo] <= nums[mid]) {
      // left half [lo, mid] is sorted
      if (nums[lo] <= target && target < nums[mid]) hi = mid - 1;
      else lo = mid + 1;
    } else {
      // right half [mid, hi] is sorted
      if (nums[mid] < target && target <= nums[hi]) lo = mid + 1;
      else hi = mid - 1;
    }
  }
  return -1;
}`,
      explanation: "Rotation breaks global order but not local order: the rotation point lies in at most one half, so the other half is sorted and its value range tells you definitively whether the target can be there. Each iteration discards half the range. `<=` in `nums[lo] <= nums[mid]` matters when lo === mid (a one-element left half). **Time:** O(log n). **Space:** O(1).",
    },
    {
      kind: "code",
      id: "bs-ship-capacity",
      title: "Minimum ship capacity (binary search on the answer)",
      difficulty: "hard",
      language: "javascript",
      prompt: `Packages with the given \`weights\` must be shipped **in order** within \`days\` days. Each day the ship loads consecutive packages until adding the next one would exceed its capacity. Write \`shipWithinDays(weights, days)\` that returns the **minimum capacity** that ships everything in at most \`days\` days.

**Constraints**
- 1 ≤ days ≤ weights.length ≤ 5 · 10⁴
- 1 ≤ weights[i] ≤ 500
- Trying every capacity from max to sum is too slow for the largest tests.

**Example:** \`shipWithinDays([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5)\` → \`15\` (days: [1..5], [6, 7], [8], [9], [10]).`,
      requirements: ["Return the minimum feasible capacity", "O(n log(sum of weights)) time", "Packages keep their order and cannot be split"],
      input: "shipWithinDays([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5)",
      expectedOutput: "15",
      starter: `function shipWithinDays(weights, days) {
  return Math.max(...weights);
}
`,
      hints: [
        "The answer lies between max(weights) (the heaviest package must fit) and sum(weights) (ship everything in one day).",
        "Write canShip(capacity): greedily fill each day and count days used; it is monotonic (if c works, c + 1 works).",
        "Binary-search the smallest capacity for which canShip is true: if canShip(mid), hi = mid, else lo = mid + 1.",
      ],
      tests: [
        { description: "example", call: "shipWithinDays([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5)", expected: 15 },
        { description: "three days", call: "shipWithinDays([3, 2, 2, 4, 1, 4], 3)", expected: 6 },
        { description: "heaviest package dominates", call: "shipWithinDays([1, 2, 3, 1, 1], 4)", expected: 3 },
        { description: "one day ships everything", call: "shipWithinDays([5, 5, 5], 1)", expected: 15, hidden: true },
        { description: "one package per day", call: "shipWithinDays([7, 2, 9], 3)", expected: 9, hidden: true },
        { description: "50,000 packages in 3 days", call: "shipWithinDays(Array.from({ length: 50000 }, (_, i) => (i % 500) + 1), 3)", expected: 4175070, hidden: true },
      ],
      solution: `function shipWithinDays(weights, days) {
  let lo = 0, hi = 0;
  for (const w of weights) {
    lo = Math.max(lo, w);
    hi += w;
  }
  const canShip = (capacity) => {
    let used = 1, load = 0;
    for (const w of weights) {
      if (load + w > capacity) {
        used++;
        load = 0;
      }
      load += w;
    }
    return used <= days;
  };
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (canShip(mid)) hi = mid; // mid works; maybe smaller works too
    else lo = mid + 1;          // mid too small
  }
  return lo;
}`,
      explanation: "Feasibility is monotonic in capacity, so the minimum feasible capacity is the boundary between 'too small' and 'enough', found with the first-true template. Greedy loading is optimal for a fixed capacity because delaying a package to the next day never helps. **Time:** O(n · log(sum − max)), about 50,000 × 25 steps for the largest test. **Space:** O(1).",
    },
  ],

  quiz: [
    {
      id: "bs-q1",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "At most how many comparisons does binary search need on a sorted array of 1,000,000 elements?",
      options: ["About 10", "About 20", "About 1,000", "About 500,000"],
      answer: 1,
      explanation: "2²⁰ ≈ 1.05 million, so about ⌈log₂(10⁶ + 1)⌉ = 20 comparisons.",
    },
    {
      id: "bs-q2",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `function f(a, t) {\n  let lo = 0, hi = a.length;\n  while (lo < hi) {\n    const mid = (lo + hi) >>> 1;\n    if (a[mid] <= t) lo = mid + 1; else hi = mid;\n  }\n  return lo;\n}\nconsole.log(f([1, 3, 3, 3, 8], 3));` },
      options: ["1", "3", "4", "5"],
      answer: 2,
      optionNotes: ["That is the lower bound (first index ≥ 3).", "That is the last occurrence; upper bound is one past it.", null, "Only if every element were ≤ 3."],
      explanation: "With `<=` this is upper bound: the first index whose value is > 3, which is index 4 (value 8).",
    },
    {
      id: "bs-q3",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "This search for the last x with x² ≤ n sometimes never terminates. Why?",
      code: { language: "javascript", code: `let lo = 0, hi = n;\nwhile (lo < hi) {\n  const mid = Math.floor((lo + hi) / 2);\n  if (mid * mid <= n) lo = mid;\n  else hi = mid - 1;\n}` },
      options: [
        "mid * mid overflows",
        "When hi = lo + 1, mid equals lo, so lo = mid makes no progress",
        "The condition should be lo <= hi",
        "hi should start at n + 1",
      ],
      answer: 1,
      explanation: "An update of `lo = mid` must be paired with an upper midpoint, `Math.ceil((lo + hi) / 2)`, so the range always shrinks.",
    },
    {
      id: "bs-q4",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Binary search on the answer requires the feasibility check to be monotonic: once a candidate works, every larger (or every smaller) candidate also works.",
      answer: true,
      explanation: "Binary search finds the single boundary where the predicate flips. Without monotonicity there may be several flips and halving can discard the true answer.",
    },
    {
      id: "bs-q5",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which problems are good fits for binary search? (Select all that apply)",
      options: [
        "Find the first commit that broke the build, given a test that passes before it and fails after",
        "Find the minimum speed to finish reading all books within H hours",
        "Check whether a user id exists in an unsorted list once",
        "Count values in [a, b) in a sorted array",
      ],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Unsorted data with a single query: a linear scan (or a Set for many queries) is the right tool.", null],
      explanation: "Commit history (git bisect) and speed feasibility are monotonic predicates; range counts are two bound searches. Sorting first for one lookup costs more than scanning.",
    },
  ],

  recap: [
    "Binary search halves a sorted (or monotonic) search space each step: O(log n).",
    "State the invariant and pick one convention: closed [lo, hi] with `lo <= hi`, or half-open [lo, hi) with `lo < hi`.",
    "Lower bound = first index ≥ target; upper bound = first index > target; their difference counts occurrences.",
    "Pair `lo = mid` with an upper midpoint, or prefer `hi = mid` / `lo = mid + 1` to avoid infinite loops.",
    "Binary search on the answer: find the boundary of a monotonic feasibility check over a numeric range.",
    "Rotated arrays: one half is always sorted; a row-major sorted matrix is a flat sorted array.",
  ],

  flashcards: [
    { id: "bs-fc1", kind: "definition", front: "Lower bound", back: "The first index i with nums[i] >= target; equals nums.length if none. Also the insertion point." },
    { id: "bs-fc2", kind: "syntax", front: "Half-open boundary template", back: "`lo = 0, hi = n; while (lo < hi) { mid = (lo + hi) >>> 1; if (cond(mid)) hi = mid; else lo = mid + 1; }`" },
    { id: "bs-fc3", kind: "mistake", front: "Infinite loop in binary search", back: "`lo = mid` with a rounded-down mid on a two-element range. Round mid up or restructure the predicate." },
    { id: "bs-fc4", kind: "concept", front: "Binary search on the answer", back: "Search the range of possible answers with a monotonic yes/no check (e.g. 'can ship with capacity c?'). Cost: O(check · log range)." },
    { id: "bs-fc5", kind: "interview", front: "Rotated sorted array search idea", back: "One half around mid is always sorted; test whether the target lies in that half's range and discard the other half." },
  ],

  references: [
    { label: "Google Research: Nearly all binary searches and mergesorts are broken", url: "https://research.google/blog/extra-extra-read-all-about-it-nearly-all-binary-searches-and-mergesorts-are-broken/" },
    { label: "Python docs: bisect (lower/upper bound reference implementation)", url: "https://docs.python.org/3/library/bisect.html" },
    { label: "cp-algorithms: Binary search", url: "https://cp-algorithms.com/num_methods/binary_search.html" },
    { label: "Git documentation: git bisect", url: "https://git-scm.com/docs/git-bisect" },
  ],
};

export default lesson;
