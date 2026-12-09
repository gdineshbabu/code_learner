import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "problem-solving-framework",
  title: "A Problem-Solving Framework and Pattern Recognition",
  level: "advanced",
  minutes: 50,
  summary: "A repeatable method for coding interviews: clarify, derive the target complexity from constraints, map signals to patterns, start from brute force, optimise, and test deliberately.",
  objectives: [
    "Follow a structured process from problem statement to tested solution",
    "Use input-size constraints to infer the required time complexity",
    "Map problem signals (sorted input, contiguous range, top-k, dependencies…) to the patterns from earlier modules",
    "Optimise from brute force by removing repeated work",
    "Communicate trade-offs and test with edge cases before declaring a solution done",
  ],
  keyConcepts: ["Clarifying questions", "Constraints → complexity", "Brute force first", "Bottleneck, unnecessary and duplicated work (BUD)", "Pattern signals", "Edge cases", "Dry run", "Trade-off discussion"],

  what: `Most interview problems are variations of a few dozen patterns you have already met in this course: hashing, two pointers, sliding window, prefix sums, binary search, stacks, heaps, BFS/DFS, topological sort, union-find, backtracking, greedy and dynamic programming. What separates strong candidates is not memorising more problems but having a **process**:

1. **Understand**: restate the problem, ask clarifying questions, work an example by hand.
2. **Bound**: read the constraints and decide what complexity is acceptable.
3. **Match**: look for signals that point to a known pattern.
4. **Plan**: describe a brute-force solution, then improve it.
5. **Implement**: write clean code with meaningful names.
6. **Review and test**: dry-run an example, then edge cases; state time and space complexity.

This lesson turns that process into a checklist and a signal-to-pattern map you can apply to unfamiliar problems.`,

  why: `In a 45-minute interview you are evaluated on problem solving, communication, code quality and verification, not only on whether the final code passes. Candidates who jump straight into code often solve the wrong problem, pick a pattern that cannot meet the constraints, or run out of time debugging. A deliberate process makes you faster under pressure and gives the interviewer evidence for every criterion.

The same habits pay off on the job: clarifying requirements, estimating data sizes before choosing an algorithm, starting with the simplest correct version, and writing tests for edge cases are exactly how production incidents are avoided.`,

  how: `### Constraints tell you the target complexity

A JavaScript engine performs roughly 10⁸ simple operations per second. Typical limits:

| n up to | Acceptable complexity | Typical techniques |
|---|---|---|
| 10–12 | O(n!) | permutations, backtracking |
| 20–25 | O(2ⁿ) | subsets, bitmask DP |
| 100–500 | O(n³) | triple loops, interval DP, Floyd-Warshall |
| 10³–5·10³ | O(n²) | 2D DP, all pairs |
| 10⁵–10⁶ | O(n log n) or O(n) | sorting, heaps, binary search, two pointers, hashing, sliding window |
| 10⁹ and beyond | O(log n) or O(1) | binary search on the answer, math |

### Optimise brute force with BUD

From a brute-force solution, look for **B**ottlenecks (the step that dominates), **U**nnecessary work (computing things you never use) and **D**uplicated work (recomputing the same values). Each maps to tools: precompute with a hash map or prefix sum, sort once to enable two pointers or binary search, cache with DP, or maintain a window instead of recomputing it.`,

  subtopics: [
    {
      title: "Clarifying questions worth asking",
      body: `- **Input shape and size**: can the array be empty? Up to how many elements? Values negative? Duplicates?
- **Output**: return indices or values? Any valid answer or a specific one? Order of results?
- **Mutability**: may I modify the input?
- **Special cases**: ties, no solution (return -1, null, throw?), Unicode in strings, integer overflow (values above 2⁵³ in JavaScript need BigInt).
- **Performance**: is it called once or millions of times (precomputation may be worth it)?

Write the answers down as comments; they become your test cases.`,
    },
    {
      title: "Signal → pattern map",
      body: `| Signal in the problem | Likely pattern (module) |
|---|---|
| "Find a pair/complement", "seen before", counting | Hash map / set (3) |
| Sorted array, pair or triplet with target sum | Two pointers (8) |
| Longest/shortest **contiguous** subarray or substring with a condition | Sliding window (8) |
| Many range-sum queries, "subarray sum equals k" | Prefix sums + hash map (8) |
| Sorted input, or "minimum value such that…" monotonic condition | Binary search / on the answer (7) |
| Matching brackets, "next greater", undo | Stack / monotonic stack (5) |
| Top-k, k-th largest, merge k sorted, running median | Heap (10) |
| Prefix search, autocomplete, word dictionary | Trie (10) |
| Hierarchy, recursion on children | Tree DFS/BFS (9) |
| Shortest steps, grid, "minimum moves" (unweighted) | BFS (11) |
| Dependencies, prerequisites, ordering | Topological sort (11) |
| Groups merging over time, "connected?" | Union-find (11) |
| "All combinations / permutations / subsets" | Backtracking (6) |
| Min/max/count over choices with overlapping subproblems | Dynamic programming (12) |
| Intervals, scheduling | Sort + greedy / sweep line (12, 13) |
| "Without extra space", parity, single element among pairs | Bit manipulation (13) |`,
    },
    {
      title: "Testing like an interviewer",
      body: `After coding, **dry-run** the given example line by line, tracking variables in a small table. Then test categories, not random inputs: empty and single-element input; all equal elements; already sorted and reverse sorted; negative numbers and zero; the answer at the very start or very end; no valid answer; maximum sizes (think about complexity and recursion depth). Many bugs are off-by-one errors in loop bounds or window edges: check the first and last iteration explicitly.`,
    },
    {
      title: "Communicating trade-offs",
      body: `State complexity precisely (\`O(n log n)\` time for the sort, \`O(n)\` extra space for the map). When two approaches exist, say why you chose one: "the hash map is O(n) time but O(n) space; sorting with two pointers is O(n log n) time but O(1) extra space if mutation is allowed." Mention what you would do with more time (streaming input, concurrency, very large data that does not fit in memory). Interviewers value an honest, reasoned "this is the bottleneck" over silence.`,
    },
  ],

  syntax: {
    body: "A template for working through a problem. Writing the plan as comments first keeps you and the interviewer aligned.",
    code: {
      language: "javascript",
      code: `/**
 * Problem: <one-sentence restatement>
 * Clarified: n ≤ 1e5, values may be negative, return -1 if none, input may not be mutated
 * Target: O(n log n) or better
 * Brute force: check every pair → O(n²), too slow
 * Insight: <the observation that removes the repeated work>
 * Plan: 1) ... 2) ... 3) ...
 * Complexity: O(n) time, O(n) space
 */
function solve(input) {
  // implementation follows the plan
}

// Tests: example, empty, single element, all equal, answer at the end, no answer`,
    },
  },

  examples: [
    {
      id: "framework-brute-to-optimal",
      title: "From brute force to optimal: longest substring without repeats",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Brute force: check every substring → O(n³) (O(n²) substrings × O(n) check)
function bruteForce(s) {
  let best = 0;
  for (let i = 0; i < s.length; i++) {
    for (let j = i; j < s.length; j++) {
      if (new Set(s.slice(i, j + 1)).size === j - i + 1) best = Math.max(best, j - i + 1);
    }
  }
  return best;
}

// Duplicated work: each window is rebuilt from scratch. Keep one window and slide it.
function slidingWindow(s) {
  const lastSeen = new Map();
  let best = 0, left = 0;
  for (let right = 0; right < s.length; right++) {
    const prev = lastSeen.get(s[right]);
    if (prev !== undefined && prev >= left) left = prev + 1;
    lastSeen.set(s[right], right);
    best = Math.max(best, right - left + 1);
  }
  return best;
}

for (const s of ["abcabcbb", "bbbbb", "pwwkew", ""]) {
  console.log(JSON.stringify(s), bruteForce(s), slidingWindow(s));
}`,
      expectedOutput: `"abcabcbb" 3 3
"bbbbb" 1 1
"pwwkew" 3 3
"" 0 0`,
      explanation: "The brute force is a correct baseline and a test oracle. The duplicated work is rebuilding a set for overlapping substrings; the signal \"longest contiguous substring with a condition\" points to a sliding window, which makes it O(n). Running both on the same inputs is a quick way to gain confidence in the optimised version.",
    },
    {
      id: "framework-constraints",
      title: "Reading constraints: which complexity fits?",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const OPS_PER_SECOND = 1e8;
const budgets = {
  "O(n!)": (n) => { let f = 1; for (let i = 2; i <= n; i++) f *= i; return f; },
  "O(2^n)": (n) => 2 ** n,
  "O(n^2)": (n) => n * n,
  "O(n log n)": (n) => n * Math.log2(n),
};

function feasible(n) {
  return Object.entries(budgets)
    .filter(([, cost]) => cost(n) / OPS_PER_SECOND <= 1)
    .map(([name]) => name);
}

for (const n of [10, 20, 5000, 100000]) console.log(n, feasible(n));`,
      expectedOutput: `10 [ 'O(n!)', 'O(2^n)', 'O(n^2)', 'O(n log n)' ]
20 [ 'O(2^n)', 'O(n^2)', 'O(n log n)' ]
5000 [ 'O(n^2)', 'O(n log n)' ]
100000 [ 'O(n log n)' ]`,
      explanation: "With about 10⁸ simple operations per second, n = 20 rules out factorial algorithms but allows subsets (about 10⁶), n = 5,000 allows quadratic DP (2.5 · 10⁷), and n = 10⁵ requires O(n log n) or better. Doing this estimate aloud in an interview shows why you are reaching for a particular pattern.",
    },
    {
      id: "framework-same-problem-patterns",
      title: "One problem, three patterns: pair with target sum",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const nums = [8, 3, 11, 5, 1, 7];
const target = 12;

// 1) Hash map: O(n) time, O(n) space, works on unsorted input, returns original indices
function withMap(a, t) {
  const seen = new Map();
  for (let i = 0; i < a.length; i++) {
    if (seen.has(t - a[i])) return [seen.get(t - a[i]), i];
    seen.set(a[i], i);
  }
  return null;
}

// 2) Sort + two pointers: O(n log n) time, O(1) extra if mutation allowed, returns values
function withTwoPointers(a, t) {
  const s = [...a].sort((x, y) => x - y);
  let l = 0, r = s.length - 1;
  while (l < r) {
    const sum = s[l] + s[r];
    if (sum === t) return [s[l], s[r]];
    if (sum < t) l++; else r--;
  }
  return null;
}

// 3) Sort + binary search for each complement: O(n log n)
function withBinarySearch(a, t) {
  const s = [...a].sort((x, y) => x - y);
  for (let i = 0; i < s.length; i++) {
    let lo = i + 1, hi = s.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (s[mid] === t - s[i]) return [s[i], s[mid]];
      if (s[mid] < t - s[i]) lo = mid + 1; else hi = mid - 1;
    }
  }
  return null;
}

console.log(withMap(nums, target), withTwoPointers(nums, target), withBinarySearch(nums, target));`,
      expectedOutput: "[ 2, 4 ] [ 1, 11 ] [ 1, 11 ]",
      explanation: "All three find the pair 11 + 1, but in different forms: the hash map returns the original indices [2, 4] (the first complement met while scanning left to right), while the sorted approaches return values because sorting destroys the original positions. 5 + 7 is another valid pair, so which answer is returned depends on scan order. Choosing between them depends on clarifications: are indices needed, is the input already sorted, is memory constrained? Saying this out loud is the trade-off discussion interviewers look for.",
    },
    {
      id: "framework-edge-case-harness",
      title: "Real-world: a tiny randomized test harness against a brute-force oracle",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Deterministic pseudo-random generator so the run is reproducible
function rng(seed) {
  return () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
}

function maxSubarrayBrute(a) {
  let best = -Infinity;
  for (let i = 0; i < a.length; i++) {
    let sum = 0;
    for (let j = i; j < a.length; j++) best = Math.max(best, (sum += a[j]));
  }
  return best;
}

function maxSubarrayKadane(a) {
  let best = a[0], cur = a[0];
  for (let i = 1; i < a.length; i++) {
    cur = Math.max(a[i], cur + a[i]);
    best = Math.max(best, cur);
  }
  return best;
}

const rand = rng(42);
let failures = 0;
for (let t = 0; t < 500; t++) {
  const len = 1 + Math.floor(rand() * 8);
  const arr = Array.from({ length: len }, () => Math.floor(rand() * 21) - 10);
  if (maxSubarrayBrute(arr) !== maxSubarrayKadane(arr)) failures++;
}
console.log("random tests:", 500, "failures:", failures);
console.log("all negative:", maxSubarrayKadane([-3, -1, -2]));`,
      expectedOutput: `random tests: 500 failures: 0
all negative: -1`,
      explanation: "Comparing an optimised function with a slow but obviously correct one on many small random inputs (\"differential\" or property-based testing) catches edge cases you did not think of, such as all-negative arrays. A seeded generator keeps failures reproducible. Libraries like fast-check do this at scale in production code bases.",
    },
  ],

  internals: `### Why patterns transfer

Each pattern removes a specific kind of repeated work: hashing replaces a search with a lookup; two pointers and sliding windows exploit monotonicity so each index moves at most n times; prefix sums precompute range answers; binary search halves a monotonic search space; heaps maintain a partial order cheaply; DP caches overlapping subproblems; union-find amortizes connectivity. When you recognise **which kind of repeated work** a brute force does, the matching tool follows.

### Estimating real running time in JavaScript

The 10⁸ operations-per-second rule is rough: V8's optimising compiler (TurboFan) makes tight numeric loops over packed arrays very fast, while allocation-heavy code (creating arrays or strings in inner loops, \`slice\`, spread, \`JSON.stringify\` keys) can be 10–100× slower. Recursion is limited to roughly 10⁴ frames by default, so deep recursions on 10⁵-element inputs need an explicit stack.

### Interview evaluation

Interviewers typically score problem solving (did you find an efficient approach and justify it?), coding (clean, idiomatic, correct), communication (did you explain and respond to hints?) and verification (did you test and find your own bugs?). The framework produces evidence for each.`,

  mistakes: [
    {
      title: "Coding before understanding",
      explanation: "Starting to type immediately often solves a slightly different problem (indices vs values, subarray vs subsequence). Spend the first few minutes restating the problem and working an example by hand.",
    },
    {
      title: "Ignoring the constraints",
      explanation: "An O(n²) solution for n = 10⁵ (10¹⁰ steps) will time out no matter how clean it is. Read the limits first and name the target complexity before choosing a pattern.",
    },
    {
      title: "Optimising before having anything correct",
      explanation: "Jumping to a clever approach without a baseline leaves you with nothing when the clever idea has a flaw. State the brute force (and its complexity) first, then improve it step by step.",
    },
    {
      title: "Testing only the happy path",
      explanation: "Running the provided example proves little. Explicitly test empty input, a single element, duplicates, negatives and the answer at the boundaries.",
      wrong: { language: "javascript", code: `console.log(solve([2, 7, 11, 15], 9)); // looks right, done` },
      right: { language: "javascript", code: `for (const [input, expected] of [\n  [[[2, 7, 11, 15], 9], [0, 1]],\n  [[[], 1], null],\n  [[[3, 3], 6], [0, 1]],\n]) console.log(JSON.stringify(solve(...input)) === JSON.stringify(expected));` },
    },
  ],

  bestPractices: [
    "Restate the problem and confirm input/output formats before designing anything.",
    "Translate constraints into a target complexity and say it aloud.",
    "Describe the brute force and its cost, then remove bottlenecks and duplicated work.",
    "Name the pattern and why it applies (\"contiguous + longest → sliding window\").",
    "Write small helper functions with clear names instead of one dense block.",
    "Dry-run, test edge-case categories, and finish with time and space complexity.",
  ],

  interview: [
    {
      question: "You are stuck and cannot see an efficient solution. What do you do?",
      answer: "Say so and keep reasoning out loud: implement or describe the brute force to have a correct baseline; identify its bottleneck; try simplifying the problem (sorted input? only positive numbers? smaller k?) and solve the simpler version; work more examples by hand looking for structure; walk the pattern list (could a hash map, sort, heap or DP help?). Interviewers often give hints when they can follow your thinking.",
      level: "beginner",
    },
    {
      question: "How do you decide between a hash map and sorting for a pair-finding problem?",
      answer: "Hash map: O(n) time, O(n) space, preserves original indices and works on unsorted data. Sorting + two pointers: O(n log n) time, O(1) extra space if the input may be mutated, and generalises to 3-sum/k-sum with duplicate skipping. Choose based on clarifications: whether indices are needed, memory limits, whether the data is already sorted, and whether the operation is repeated.",
      level: "intermediate",
    },
    {
      question: "How do you verify a solution without running it?",
      answer: "Dry-run the example while tracking variables in a table; check loop invariants (what is true at the start of each iteration); test the first and last iterations for off-by-one errors; run through edge-case categories (empty, one element, duplicates, negatives, no answer); and reason about worst-case complexity and recursion depth against the constraints.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "fw-nearby-duplicate",
      title: "Duplicate within distance k",
      difficulty: "easy",
      language: "javascript",
      prompt: `Return \`true\` if there are two **distinct** indices \`i\` and \`j\` with \`nums[i] === nums[j]\` and \`|i − j| ≤ k\`.

**Constraints**
- 1 ≤ nums.length ≤ 10⁵, 0 ≤ k ≤ 10⁵
- An O(n · k) scan is too slow when both are large.

**Example:** \`containsNearbyDuplicate([1, 2, 3, 1], 3)\` → \`true\``,
      requirements: ["O(n) time", "O(min(n, k)) extra space", "k = 0 always returns false"],
      input: "containsNearbyDuplicate([1, 2, 3, 1], 3)",
      expectedOutput: "true",
      starter: `function containsNearbyDuplicate(nums, k) {
  // only checks adjacent elements
  for (let i = 1; i < nums.length; i++) if (nums[i] === nums[i - 1]) return true;
  return false;
}
`,
      hints: [
        "Signals: \"seen before\" (hash set) and \"within distance k\" (a window of size k).",
        "Keep a Set of the last k values. Before adding nums[i], check whether it is already in the set.",
        "When the window grows beyond k elements, delete nums[i − k] from the set.",
      ],
      tests: [
        { description: "example", call: "containsNearbyDuplicate([1, 2, 3, 1], 3)", expected: true },
        { description: "too far apart", call: "containsNearbyDuplicate([1, 2, 3, 1, 2, 3], 2)", expected: false },
        { description: "k = 0", call: "containsNearbyDuplicate([1, 1], 0)", expected: false },
        { description: "non-adjacent duplicate", call: "containsNearbyDuplicate([1, 0, 1, 1], 1)", expected: true, hidden: true },
        { description: "large input", call: "containsNearbyDuplicate(Array.from({ length: 100000 }, (_, i) => i % 50000), 49999)", expected: false, hidden: true },
      ],
      solution: `function containsNearbyDuplicate(nums, k) {
  const window = new Set();
  for (let i = 0; i < nums.length; i++) {
    if (window.has(nums[i])) return true;
    window.add(nums[i]);
    if (window.size > k) window.delete(nums[i - k]);
  }
  return false;
}`,
      explanation: "The set holds exactly the values at indices i − k … i − 1, so a hit means a duplicate within distance k. Removing the value that falls out of the window keeps it at most k elements. **Time:** O(n). **Space:** O(min(n, k)). In the large hidden test each duplicate is exactly 50,000 apart, one more than k.",
    },
    {
      kind: "code",
      id: "fw-product-less-than-k",
      title: "Subarrays with product less than k",
      difficulty: "medium",
      language: "javascript",
      prompt: `Given an array of **positive** integers \`nums\` and an integer \`k\`, return the number of contiguous subarrays whose product is **strictly less** than \`k\`.

**Constraints**
- 1 ≤ nums.length ≤ 3 · 10⁴, 1 ≤ nums[i] ≤ 1000, 0 ≤ k ≤ 10⁶

**Example:** \`numSubarrayProductLessThanK([10, 5, 2, 6], 100)\` → \`8\``,
      requirements: ["O(n) time", "O(1) extra space", "k ≤ 1 returns 0"],
      input: "numSubarrayProductLessThanK([10, 5, 2, 6], 100)",
      expectedOutput: "8",
      starter: `function numSubarrayProductLessThanK(nums, k) {
  // counts single elements only
  return nums.filter((x) => x < k).length;
}
`,
      hints: [
        "Signals: contiguous subarrays, positive numbers (product only grows as the window grows): sliding window.",
        "Extend `right`, multiply into `product`, and shrink from the left while `product >= k`.",
        "For each right, every subarray ending at right and starting in [left, right] is valid: add `right − left + 1`.",
      ],
      tests: [
        { description: "example", call: "numSubarrayProductLessThanK([10, 5, 2, 6], 100)", expected: 8 },
        { description: "k = 0", call: "numSubarrayProductLessThanK([1, 2, 3], 0)", expected: 0 },
        { description: "k = 1", call: "numSubarrayProductLessThanK([1, 1, 1], 1)", expected: 0 },
        { description: "all ones", call: "numSubarrayProductLessThanK([1, 1, 1], 2)", expected: 6, hidden: true },
        { description: "30000 elements", call: "numSubarrayProductLessThanK(new Array(30000).fill(2), 1000)", expected: 269964, hidden: true },
      ],
      solution: `function numSubarrayProductLessThanK(nums, k) {
  if (k <= 1) return 0;
  let product = 1, left = 0, count = 0;
  for (let right = 0; right < nums.length; right++) {
    product *= nums[right];
    while (product >= k) product /= nums[left++];
    count += right - left + 1;
  }
  return count;
}`,
      explanation: "Because all numbers are positive, shrinking the window can only decrease the product, so the valid window for each `right` is found by moving `left` forward monotonically. Counting `right − left + 1` new subarrays per step avoids enumerating them. Each index enters and leaves once: **O(n)** time, **O(1)** space. With k ≤ 1 no product of positive integers qualifies.",
    },
    {
      kind: "code",
      id: "fw-trapping-rain-water",
      title: "Trapping rain water",
      difficulty: "hard",
      language: "javascript",
      prompt: `\`height[i]\` is the height of a bar of width 1. Return how much water is trapped between the bars after rain.

**Constraints**
- 0 ≤ height.length ≤ 10⁵, 0 ≤ height[i] ≤ 10⁵
- Try to reach O(n) time and O(1) extra space.

**Example:** \`trap([0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1])\` → \`6\``,
      requirements: ["O(n) time", "O(1) extra space for full marks (O(n) prefix arrays are acceptable)", "Empty input returns 0"],
      input: "trap([0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1])",
      expectedOutput: "6",
      starter: `function trap(height) {
  // counts local dips of depth one only
  let water = 0;
  for (let i = 1; i < height.length - 1; i++) {
    if (height[i - 1] > height[i] && height[i + 1] > height[i]) water++;
  }
  return water;
}
`,
      hints: [
        "Water above bar i = min(highest bar to its left, highest bar to its right) − height[i], if positive.",
        "Prefix maxima from the left and suffix maxima from the right give an O(n) time, O(n) space solution.",
        "For O(1) space, use two pointers: the side with the smaller running maximum is the limiting side, so its water is determined; process it and move that pointer inward.",
      ],
      tests: [
        { description: "example", call: "trap([0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1])", expected: 6 },
        { description: "deep basin", call: "trap([4, 2, 0, 3, 2, 5])", expected: 9 },
        { description: "empty", call: "trap([])", expected: 0 },
        { description: "monotonic: nothing trapped", call: "trap([1, 2, 3, 4, 5])", expected: 0, hidden: true },
        { description: "100000 bars", call: "trap(Array.from({ length: 100000 }, (_, i) => (i === 0 || i === 99999) ? 100000 : i % 7))", expected: 9999500009, hidden: true },
      ],
      solution: `function trap(height) {
  let left = 0, right = height.length - 1;
  let leftMax = 0, rightMax = 0, water = 0;
  while (left < right) {
    if (height[left] < height[right]) {
      leftMax = Math.max(leftMax, height[left]);
      water += leftMax - height[left];
      left++;
    } else {
      rightMax = Math.max(rightMax, height[right]);
      water += rightMax - height[right];
      right--;
    }
  }
  return water;
}`,
      explanation: "Water at a bar is limited by the smaller of the tallest bars on each side. If `height[left] < height[right]`, there is a bar on the right at least as tall as anything seen on the left, so the left side is the limiting side and `leftMax − height[left]` is exact. Each step settles one bar. **Time:** O(n). **Space:** O(1). The pattern combination (prefix maxima → two pointers) is typical of hard interview problems.",
    },
  ],

  quiz: [
    {
      id: "fw-q1",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "Constraints say n ≤ 10⁵. Which complexity should you aim for?",
      options: ["O(2ⁿ)", "O(n²)", "O(n log n) or better", "O(n³)"],
      answer: 2,
      explanation: "n² = 10¹⁰ operations is far beyond the ~10⁸ per second budget; O(n log n) ≈ 1.7 · 10⁶ is comfortable.",
    },
    {
      id: "fw-q2",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "\"Find the length of the longest contiguous subarray with at most two distinct values.\" Which pattern fits first?",
      options: ["Binary search", "Sliding window with a hash map of counts", "Topological sort", "Union-find"],
      answer: 1,
      explanation: "Longest + contiguous + a condition that becomes invalid as the window grows and valid again as it shrinks: sliding window.",
    },
    {
      id: "fw-q3",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are good clarifying questions for \"return two numbers that sum to a target\"? (Select all that apply)",
      options: [
        "Should I return indices or values?",
        "Can the same element be used twice?",
        "What is my favourite sorting algorithm?",
        "Is there always exactly one answer, and what if there is none?",
      ],
      answers: [0, 1, 3],
      explanation: "Each of these changes the implementation or the return value; the third is irrelevant to requirements.",
    },
    {
      id: "fw-q4",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Describing a brute-force solution before optimising wastes interview time and should be skipped.",
      answer: false,
      explanation: "A brute force establishes correctness, a baseline complexity and a test oracle, and often reveals the repeated work to optimise. Mention it briefly, then improve it.",
    },
    {
      id: "fw-q5",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "\"Return the minimum number of days needed so that m bouquets can be made\", with day values up to 10⁹. Which pattern is suggested?",
      options: ["Dynamic programming over days", "Binary search on the answer with a feasibility check", "BFS over days", "Backtracking"],
      answer: 1,
      explanation: "\"Minimum value such that a condition holds\" with a monotonic condition (more days never hurts) and a huge range: binary search on the answer, O(n log maxDay).",
    },
  ],

  recap: [
    "Process: understand → bound (constraints) → match a pattern → brute force → optimise → implement → test.",
    "About 10⁸ simple operations per second: n ≤ 20 allows 2ⁿ, n ≤ 5,000 allows n², n ≤ 10⁶ needs n log n.",
    "Optimise brute force by removing bottlenecks, unnecessary work and duplicated work.",
    "Map signals to patterns: contiguous → window, sorted → two pointers/binary search, top-k → heap, dependencies → topological sort, overlapping choices → DP.",
    "Dry-run and test edge-case categories; finish by stating time and space complexity and trade-offs.",
  ],

  flashcards: [
    { id: "fw-fc1", kind: "concept", front: "n ≤ 10⁵: target complexity?", back: "O(n log n) or O(n)." },
    { id: "fw-fc2", kind: "concept", front: "BUD optimisation", back: "Look for Bottlenecks, Unnecessary work and Duplicated work in the brute force." },
    { id: "fw-fc3", kind: "interview", front: "Signal: \"minimum value such that a monotonic condition holds\"", back: "Binary search on the answer." },
    { id: "fw-fc4", kind: "interview", front: "Signal: \"longest/shortest contiguous subarray with a condition\"", back: "Sliding window (two pointers moving in the same direction)." },
    { id: "fw-fc5", kind: "mistake", front: "Testing only the given example", back: "Test empty, single, duplicates, negatives, boundaries and no-answer cases." },
  ],

  references: [
    { label: "Tech Interview Handbook: Coding interview techniques", url: "https://www.techinterviewhandbook.org/coding-interview-techniques/" },
    { label: "Tech Interview Handbook: Algorithms study cheatsheet", url: "https://www.techinterviewhandbook.org/algorithms/study-cheatsheet/" },
    { label: "fast-check: property-based testing for JavaScript", url: "https://fast-check.dev/" },
  ],
};

export default lesson;
