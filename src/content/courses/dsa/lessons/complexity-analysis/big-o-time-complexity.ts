import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "big-o-time-complexity",
  title: "Big O Notation and Time Complexity",
  level: "beginner",
  minutes: 35,
  summary: "Describe how an algorithm's running time grows with input size using Big O, and analyse loops, nested loops and halving loops.",
  objectives: [
    "Explain what Big O, Big Theta and Big Omega describe",
    "Rank the common growth classes from O(1) to O(n!)",
    "Derive the time complexity of loops, nested loops and halving loops",
    "Distinguish best, average and worst case and say which one interviews ask for",
  ],
  keyConcepts: ["Asymptotic analysis", "Big O (upper bound)", "Big Θ (tight bound)", "Big Ω (lower bound)", "Growth classes", "Dominant term", "Worst case"],

  what: `**Complexity analysis** describes how the cost of an algorithm grows as its input grows. Instead of measuring seconds (which depend on the machine, the engine and the moon phase), we count the number of basic steps as a function of the input size **n**.

**Big O notation** is the language for that growth. \`O(n)\` means "the work grows at most proportionally to n"; \`O(n²)\` means "doubling the input roughly quadruples the work". Big O deliberately ignores constant factors and small inputs: it answers *how does this scale?*, not *how fast is it today?*.

**Time complexity** is Big O applied to the number of steps an algorithm performs.`,

  why: `Code that is fast on your 20-row test fixture can take hours on a production table with 10 million rows. Complexity analysis lets you predict that **before** you ship:

- An \`O(n²)\` duplicate check on 100,000 records is about 10¹⁰ comparisons (tens of seconds in JavaScript); an \`O(n)\` version with a \`Set\` takes milliseconds.
- It gives teams a shared vocabulary to compare designs ("this endpoint is linear in the number of orders").
- Interviews use it to check whether you can reason about scalability, not just produce a working answer.`,

  how: `To find the time complexity of a piece of code:

1. **Pick the input size.** Usually n = array length or string length. With two inputs, keep both (\`O(n + m)\`, \`O(n · m)\`).
2. **Count how many times the innermost work runs.** A single loop over n items runs n times; a loop nested inside another runs n × n times; a loop that halves its range each time runs about log₂ n times.
3. **Add sequential parts, multiply nested parts.** Two loops one after the other are \`O(n + n) = O(n)\`; a loop inside a loop is \`O(n · n) = O(n²)\`.
4. **Keep the dominant term and drop constants.** \`3n² + 10n + 7\` becomes \`O(n²)\` because for large n the n² term dwarfs the others.
5. **Account for hidden loops.** Built-ins such as \`includes\`, \`indexOf\`, \`slice\`, \`shift\`, spread and \`sort\` are not free: they loop internally.`,

  subtopics: [
    {
      title: "Big O, Big Θ and Big Ω",
      body: `Formally, f(n) is **O(g(n))** if there are constants c and n₀ such that f(n) ≤ c · g(n) for all n ≥ n₀. It is an **upper bound**. **Ω(g(n))** is the matching **lower bound** and **Θ(g(n))** means both: the growth is *exactly* g(n) up to constants.

In everyday engineering and interviews, people say "Big O" but usually mean the tight bound of the **worst case**. Saying linear search is O(n³) is technically true (it is an upper bound) but useless; give the tightest bound you can justify.`,
    },
    {
      title: "The common growth classes",
      body: `From fastest to slowest growth:

| Class | Name | Typical example | n = 1,000,000 |
|---|---|---|---|
| O(1) | constant | array index, \`Map.get\` | 1 step |
| O(log n) | logarithmic | binary search | ~20 steps |
| O(n) | linear | one pass over an array | 10⁶ |
| O(n log n) | linearithmic | merge sort, \`Array.prototype.sort\` | ~2·10⁷ |
| O(n²) | quadratic | all pairs, nested loops | 10¹² |
| O(2ⁿ) | exponential | all subsets | infeasible past n ≈ 40 |
| O(n!) | factorial | all permutations | infeasible past n ≈ 12 |

A useful rule of thumb: a JavaScript engine does roughly 10⁸ simple operations per second. Compare that with your input limits to see which classes are acceptable.`,
    },
    {
      title: "Logarithms: halving and doubling loops",
      body: `Any loop whose range is **multiplied or divided by a constant** each iteration runs O(log n) times. Starting at n and halving, you reach 1 after log₂ n steps; for n = 1,000,000 that is only 20. The base of the logarithm does not matter in Big O because log₂ n and log₁₀ n differ by a constant factor.`,
      code: {
        language: "javascript",
        code: `let steps = 0;
for (let i = n; i > 1; i = Math.floor(i / 2)) {
  steps++; // runs about log2(n) times
}`,
      },
    },
    {
      title: "Best, average and worst case",
      body: `The same algorithm can behave differently on different inputs of the same size. Linear search finds the target at index 0 in the **best case** (O(1)) but scans everything in the **worst case** (O(n)). Quick sort is O(n log n) on **average** but O(n²) in the worst case.

Unless told otherwise, state the **worst case**: it is the guarantee you can promise to users. Mention the average case when it differs materially (hash maps, quick sort).`,
    },
  ],

  syntax: {
    body: "There is no code syntax for Big O, but there is a reliable annotation habit: write the cost of each line, then combine (add for sequence, multiply for nesting).",
    code: {
      language: "javascript",
      code: `function example(items) {           // n = items.length
  let total = 0;                     // O(1)
  for (const x of items) total += x; // O(n)
  for (const a of items) {           // O(n) iterations ...
    for (const b of items) {         //   ... × O(n) iterations
      if (a + b === total) return true; // O(1)
    }
  }
  return false;                      // O(1)
}
// O(1) + O(n) + O(n²) + O(1) = O(n²)`,
    },
  },

  examples: [
    {
      id: "count-steps",
      title: "Counting steps for different growth classes",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function linear(n) {
  let steps = 0;
  for (let i = 0; i < n; i++) steps++;
  return steps;
}
function quadratic(n) {
  let steps = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) steps++;
  return steps;
}
function logarithmic(n) {
  let steps = 0;
  for (let i = n; i > 1; i = Math.floor(i / 2)) steps++;
  return steps;
}

for (const n of [10, 100, 1000]) {
  console.log(n, linear(n), quadratic(n), logarithmic(n));
}`,
      expectedOutput: `10 10 100 3
100 100 10000 6
1000 1000 1000000 9`,
      explanation: "Multiplying n by 10 multiplies the linear count by 10, the quadratic count by 100, and adds only about 3 to the logarithmic count. That difference in *growth*, not the absolute numbers, is what Big O captures.",
    },
    {
      id: "hidden-loop",
      title: "Hidden loops inside built-ins",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Looks like one loop, but includes() scans the result array: O(n²)
function uniqueSlow(items) {
  const result = [];
  for (const x of items) {
    if (!result.includes(x)) result.push(x);
  }
  return result;
}

// Set lookups are O(1) on average: O(n) overall
function uniqueFast(items) {
  const seen = new Set();
  const result = [];
  for (const x of items) {
    if (!seen.has(x)) {
      seen.add(x);
      result.push(x);
    }
  }
  return result;
}

const data = [3, 1, 3, 2, 1, 4];
console.log(uniqueSlow(data));
console.log(uniqueFast(data));`,
      expectedOutput: `[ 3, 1, 2, 4 ]
[ 3, 1, 2, 4 ]`,
      explanation: "Both functions return the same result, but `Array.prototype.includes` is a linear scan, so `uniqueSlow` performs up to n²/2 comparisons. Replacing the array lookup with a `Set` lookup removes the inner loop. Always ask what a built-in does internally before calling it inside a loop.",
    },
    {
      id: "two-inputs",
      title: "Two independent inputs: O(n + m) vs O(n · m)",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// For each user, check if they are banned. users: n, banned: m.
function activeUsersSlow(users, banned) {
  return users.filter((u) => !banned.includes(u)); // O(n · m)
}

function activeUsersFast(users, banned) {
  const bannedSet = new Set(banned);                 // O(m)
  return users.filter((u) => !bannedSet.has(u));     // O(n)
}                                                    // total O(n + m)

const users = ["ada", "alan", "grace", "linus"];
const banned = ["alan", "linus"];
console.log(activeUsersSlow(users, banned));
console.log(activeUsersFast(users, banned));`,
      expectedOutput: `[ 'ada', 'grace' ]
[ 'ada', 'grace' ]`,
      explanation: "When there are two inputs, keep both variables. Collapsing them into a single n hides the real cost: with 1,000,000 users and 10,000 banned names, O(n · m) is 10¹⁰ steps while O(n + m) is about a million.",
    },
    {
      id: "real-world-timing",
      title: "Real-world: measuring growth, not milliseconds",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Count comparisons instead of timing, so the result is deterministic.
function hasDuplicateQuadratic(arr) {
  let comparisons = 0;
  for (let i = 0; i < arr.length; i++) {
    for (let j = i + 1; j < arr.length; j++) {
      comparisons++;
      if (arr[i] === arr[j]) return { found: true, comparisons };
    }
  }
  return { found: false, comparisons };
}

for (const n of [1000, 2000, 4000]) {
  const arr = Array.from({ length: n }, (_, i) => i); // no duplicates: worst case
  console.log(n, hasDuplicateQuadratic(arr).comparisons);
}`,
      expectedOutput: `1000 499500
2000 1999000
4000 7998000`,
      explanation: "Doubling n roughly quadruples the comparisons (n(n-1)/2), the signature of O(n²). In production profiling you would plot timings at several input sizes and look at the *ratio*, which reveals the growth class even though absolute times vary between machines.",
    },
  ],

  visualization: {
    id: "dsa-big-o",
    caption: "Drag the input size and compare the curves. Notice how O(n log n) stays close to O(n) while O(n²) and O(2ⁿ) leave the chart almost immediately.",
  },

  internals: `### Why constants are dropped

Big O describes the shape of growth on an idealised machine where each basic operation costs one unit. Real costs differ: a cache miss can be 100× slower than an addition, and V8 may compile a hot loop to a few machine instructions. Those differences are **constant factors**, and for large enough n they never beat a better growth class. That is why an O(n log n) sort in an interpreted language beats a hand-tuned O(n²) sort in C once n reaches the thousands.

### When constants *do* matter

- **Small inputs.** Insertion sort (O(n²)) beats merge sort for n below ~20, which is why V8's TimSort uses binary insertion sort on short runs.
- **Same class, different constants.** Two O(n) algorithms can differ 10× because of memory access patterns: iterating a packed array is much faster than chasing linked-list pointers spread around the heap.

### Cost model of common JavaScript operations

| Operation | Cost |
|---|---|
| \`arr[i]\`, \`arr.push\`, \`arr.pop\`, \`arr.length\` | O(1) (push is amortised) |
| \`arr.shift\`, \`arr.unshift\`, \`arr.splice(i, …)\` | O(n): elements are moved |
| \`includes\`, \`indexOf\`, \`find\`, \`filter\`, \`map\` | O(n) |
| \`slice\`, spread \`[...arr]\`, \`concat\` | O(k) for k copied elements |
| \`arr.sort()\` | O(n log n) comparisons |
| \`Map\`/\`Set\` get, set, has, delete | O(1) average |
| \`str + str\`, \`str.slice\` | O(length) in the worst case |`,

  mistakes: [
    {
      title: "Ignoring the cost of built-in methods",
      explanation: "`indexOf`, `includes`, `shift` and `splice` loop internally. Calling them inside a loop silently turns O(n) code into O(n²).",
      wrong: { language: "javascript", code: `while (queue.length) {\n  const item = queue.shift(); // O(n) each time → O(n²) total\n  process(item);\n}` },
      right: { language: "javascript", code: `for (let head = 0; head < queue.length; head++) {\n  const item = queue[head]; // O(1): move an index instead\n  process(item);\n}` },
    },
    {
      title: "Collapsing two different inputs into one n",
      explanation: "If a function receives two arrays of different sizes, its complexity must mention both. `O(n · m)` and `O(n + m)` behave very differently when one input is large.",
    },
    {
      title: "Counting nested loops blindly",
      explanation: "Nested loops are not always O(n²). If the inner pointer never moves backwards (as in two-pointer or sliding-window code), each element is visited a constant number of times in total, so the whole thing is O(n). Count total work, not loop keywords.",
      wrong: { language: "text", code: "Two nested loops → must be O(n²)" },
      right: { language: "javascript", code: `let j = 0;\nfor (let i = 0; i < n; i++) {\n  while (j < n && ok(i, j)) j++; // j only moves forward: O(n) total\n}` },
    },
  ],

  bestPractices: [
    "State complexity with named variables (`n = users.length`, `m = banned.length`), and both time and space.",
    "Estimate operations from the input limits before coding: 10⁵ elements rules out O(n²) but allows O(n log n).",
    "Replace repeated linear lookups (`includes`, `find`) with a `Set` or `Map` built once.",
    "Profile with realistic data sizes; check the *ratio* of timings when n doubles to confirm the growth class.",
    "Prefer the simplest algorithm whose complexity fits the constraints; optimise only what measurements show is hot.",
  ],

  interview: [
    {
      question: "What is the difference between O(n) and O(log n)? Give an example of each.",
      answer: "O(n) work grows proportionally with the input, e.g. summing an array. O(log n) work grows with the number of times you can halve the input, e.g. binary search on a sorted array: 1,000,000 elements need about 20 steps.",
      level: "beginner",
    },
    {
      question: "Why do we drop constants and lower-order terms in Big O?",
      answer: "Big O describes asymptotic growth: for large n, the highest-order term dominates and constant factors depend on hardware and implementation rather than the algorithm. 5n² + 100n and n² both quadruple when n doubles. Constants still matter in practice for small n or when comparing algorithms of the same class.",
      level: "beginner",
    },
    {
      question: "Is the following O(n²)? `for (i...) { while (j < n && cond) j++; }`",
      answer: "No, if `j` is never reset. The inner loop's total iterations across the whole outer loop are bounded by n because `j` only increases, so total work is O(n + n) = O(n). This amortised reasoning is the basis of two-pointer and sliding-window techniques.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "bo-has-duplicate",
      title: "Contains duplicate in linear time",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`hasDuplicate(nums)\` that returns \`true\` if any value appears at least twice in the array and \`false\` otherwise. Your solution must run in **O(n)** time.

**Constraints**
- 0 ≤ nums.length ≤ 10⁵
- Values are integers (may be negative).

**Example:** \`hasDuplicate([1, 2, 3, 1])\` → \`true\`.`,
      requirements: ["Return a boolean", "Run in O(n) time (no nested loops, no `includes` in a loop)", "Handle an empty array"],
      input: "hasDuplicate([1, 2, 3, 1])",
      expectedOutput: "true",
      starter: `function hasDuplicate(nums) {
  // Track values you have already seen.
}
`,
      hints: [
        "A nested loop comparing all pairs is O(n²). What data structure answers 'have I seen this before?' in O(1)?",
        "Use a `Set`. For each number, check `seen.has(x)` before adding it.",
        "Return `true` as soon as you find a value already in the set; return `false` after the loop.",
      ],
      tests: [
        { description: "finds a duplicate", call: "hasDuplicate([1, 2, 3, 1])", expected: true },
        { description: "all distinct", call: "hasDuplicate([1, 2, 3, 4])", expected: false },
        { description: "empty array", call: "hasDuplicate([])", expected: false },
        { description: "negative duplicates", call: "hasDuplicate([-5, 0, 7, -5])", expected: true, hidden: true },
        { description: "100,000 distinct values (must be fast)", call: "hasDuplicate(Array.from({ length: 100000 }, (_, i) => i))", expected: false, hidden: true },
      ],
      solution: `function hasDuplicate(nums) {
  const seen = new Set();
  for (const x of nums) {
    if (seen.has(x)) return true;
    seen.add(x);
  }
  return false;
}`,
      explanation: "Each element is checked and inserted once, and `Set` operations are O(1) on average, so the loop is O(n). **Time:** O(n). **Space:** O(n) for the set in the worst case (all distinct). A sort-based alternative uses O(1) extra space but O(n log n) time and mutates or copies the input: a classic time/space trade-off.",
    },
    {
      kind: "code",
      id: "bo-two-sum",
      title: "Two Sum: from O(n²) to O(n)",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`twoSum(nums, target)\` that returns the indices \`[i, j]\` (with \`i < j\`) of the two numbers that add up to \`target\`. Exactly one valid pair exists. Return the pair whose **j is smallest**; if several pairs share that j, return the one with the smallest i.

**Constraints**
- 2 ≤ nums.length ≤ 10⁵
- Values and target are integers.
- O(n²) is too slow for the largest tests.

**Example:** \`twoSum([2, 7, 11, 15], 9)\` → \`[0, 1]\`.`,
      requirements: ["Return `[i, j]` with i < j", "Run in O(n) time", "Do not use the same element twice"],
      input: "twoSum([2, 7, 11, 15], 9)",
      expectedOutput: "[0, 1]",
      starter: `function twoSum(nums, target) {
  return [];
}
`,
      hints: [
        "For each index j, the value you need is `target - nums[j]`. Have you seen it earlier?",
        "Store each value's index in a `Map` as you go: value → first index.",
        "Check the map *before* inserting the current value, so you never pair an element with itself. Keep only the first index of each value so i is smallest.",
      ],
      tests: [
        { description: "basic example", call: "twoSum([2, 7, 11, 15], 9)", expected: [0, 1] },
        { description: "pair not at the start", call: "twoSum([3, 2, 4], 6)", expected: [1, 2] },
        { description: "same value twice", call: "twoSum([3, 3], 6)", expected: [0, 1] },
        { description: "negatives and zero", call: "twoSum([-3, 4, 3, 90], 0)", expected: [0, 2], hidden: true },
        { description: "large input with pair at the end", call: "(() => { const a = Array.from({ length: 100000 }, (_, i) => i * 2); a.push(1, 3); return twoSum(a, 4); })()", expected: [0, 2], hidden: true },
      ],
      solution: `function twoSum(nums, target) {
  const firstIndex = new Map(); // value -> first index where it appeared
  for (let j = 0; j < nums.length; j++) {
    const need = target - nums[j];
    if (firstIndex.has(need)) return [firstIndex.get(need), j];
    if (!firstIndex.has(nums[j])) firstIndex.set(nums[j], j);
  }
  return [];
}`,
      explanation: "Scanning j from left to right and returning at the first match gives the smallest j. The map stores the earliest index of each value, giving the smallest i. Checking before inserting prevents using the same element twice. In the large test, `0 + 4` is found when j reaches the value 4 at index 2. **Time:** O(n), one pass with O(1) average map operations. **Space:** O(n) for the map. The brute force with two nested loops is O(n²) time and O(1) space.",
    },
    {
      kind: "code",
      id: "bo-max-profit",
      title: "Best time to buy and sell (single pass)",
      difficulty: "hard",
      language: "javascript",
      prompt: `\`prices[i]\` is a stock's price on day i. Write \`maxProfit(prices)\` returning the maximum profit from buying on one day and selling on a **later** day. If no profit is possible, return \`0\`.

The brute force checks every (buy, sell) pair in O(n²). Your solution must be **O(n) time and O(1) extra space**.

**Constraints**
- 0 ≤ prices.length ≤ 10⁵
- 0 ≤ prices[i] ≤ 10⁴

**Example:** \`maxProfit([7, 1, 5, 3, 6, 4])\` → \`5\` (buy at 1, sell at 6).`,
      requirements: ["Sell strictly after buying", "Return 0 when prices only fall", "O(n) time, O(1) space"],
      input: "maxProfit([7, 1, 5, 3, 6, 4])",
      expectedOutput: "5",
      starter: `function maxProfit(prices) {
  let best = 0;
  // Compare every buy day with every later sell day?
  return best;
}
`,
      hints: [
        "If you sell on day j, which buy day is best? The one with the lowest price *before* j.",
        "Keep a running minimum price seen so far while scanning left to right.",
        "At each day: `best = Math.max(best, price - minSoFar)`, then `minSoFar = Math.min(minSoFar, price)`.",
      ],
      tests: [
        { description: "classic example", call: "maxProfit([7, 1, 5, 3, 6, 4])", expected: 5 },
        { description: "prices only fall", call: "maxProfit([7, 6, 4, 3, 1])", expected: 0 },
        { description: "empty and single day", call: "[maxProfit([]), maxProfit([5])]", expected: [0, 0] },
        { description: "minimum appears after the maximum", call: "maxProfit([2, 9, 1, 4])", expected: 7, hidden: true },
        { description: "large rising input", call: "maxProfit(Array.from({ length: 100000 }, (_, i) => i % 10001))", expected: 10000, hidden: true },
      ],
      solution: `function maxProfit(prices) {
  let minSoFar = Infinity;
  let best = 0;
  for (const price of prices) {
    best = Math.max(best, price - minSoFar); // sell today
    minSoFar = Math.min(minSoFar, price);    // or remember a cheaper buy day
  }
  return best;
}`,
      explanation: "For a fixed sell day, the optimal buy day is the cheapest earlier day, so one variable summarising the prefix (its minimum) replaces the inner loop. Computing the profit *before* updating the minimum guarantees buy < sell. With `minSoFar = Infinity`, the first day yields `-Infinity` profit, which `Math.max` ignores. **Time:** O(n). **Space:** O(1). This 'carry a summary of the prefix' idea reappears in Kadane's algorithm and dynamic programming.",
    },
  ],

  quiz: [
    {
      id: "bo-q1",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the time complexity of this function?",
      code: { language: "javascript", code: `function f(arr) {\n  for (let i = 0; i < arr.length; i++) console.log(arr[i]);\n  for (let i = 0; i < arr.length; i++) console.log(arr[i]);\n}` },
      options: ["O(1)", "O(n)", "O(2n²)", "O(n²)"],
      answer: 1,
      optionNotes: ["The loops depend on the array length.", null, "Sequential loops add, they do not multiply.", "The loops are sequential, not nested."],
      explanation: "Two sequential loops cost n + n = 2n steps, and dropping the constant gives O(n).",
    },
    {
      id: "bo-q2",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `let count = 0;\nfor (let i = 1; i < 64; i *= 2) count++;\nconsole.log(count);` },
      options: ["6", "7", "32", "64"],
      answer: 0,
      explanation: "i takes the values 1, 2, 4, 8, 16, 32 (six values) before reaching 64. A doubling loop runs log₂ n times: the signature of O(log n).",
    },
    {
      id: "bo-q3",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these operations are O(n) for an array of length n? (Select all that apply)",
      options: ["`arr.push(x)`", "`arr.shift()`", "`arr.includes(x)`", "`arr[arr.length - 1]`", "`[...arr]`"],
      answers: [1, 2, 4],
      optionNotes: ["push is amortised O(1).", null, null, "Indexing is O(1).", null],
      explanation: "`shift` moves every remaining element down one slot, `includes` scans linearly and spread copies every element. `push` and indexing are constant time.",
    },
    {
      id: "bo-q4",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "An O(n log n) algorithm is always faster than an O(n²) algorithm, for every input size.",
      answer: false,
      explanation: "Big O describes growth for large n. For small inputs, constant factors can make the O(n²) algorithm faster, which is why production sorts switch to insertion sort for short runs.",
    },
    {
      id: "bo-q5",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Simplify `O(4n³ + 200n² + n log n + 9)` to its Big O class.",
      accepted: ["O(n^3)", "O(n³)", "n^3", "n³"],
      explanation: "Keep the dominant term and drop its constant: n³ grows faster than n², n log n and constants.",
    },
    {
      id: "bo-q6",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "An API must process up to 200,000 items per request within about one second in Node.js. Which complexity should you aim for?",
      options: ["O(2ⁿ)", "O(n²)", "O(n log n) or better", "Any: Node.js is fast enough"],
      answer: 2,
      explanation: "n² = 4·10¹⁰ operations, far beyond the ~10⁸ simple operations per second you can expect. n log n ≈ 3.5·10⁶, comfortably fast.",
    },
  ],

  recap: [
    "Big O describes how cost grows with input size; it ignores constants and lower-order terms.",
    "Sequential steps add, nested steps multiply; halving loops are O(log n).",
    "O(1) < O(log n) < O(n) < O(n log n) < O(n²) < O(2ⁿ) < O(n!).",
    "Use separate variables for separate inputs: O(n + m) is not O(n · m).",
    "Built-ins like `includes`, `shift`, `splice` and spread hide loops.",
    "Quote the worst case by default; mention average case when it differs.",
  ],

  flashcards: [
    { id: "bo-fc1", kind: "definition", front: "What does O(g(n)) mean formally?", back: "f(n) ≤ c · g(n) for some constant c and all n ≥ n₀: an asymptotic **upper bound**." },
    { id: "bo-fc2", kind: "concept", front: "Why is a halving loop O(log n)?", back: "Starting at n and halving each time reaches 1 after log₂ n iterations." },
    { id: "bo-fc3", kind: "mistake", front: "Why is `queue.shift()` in a loop a performance bug?", back: "`shift` is O(n) because it moves every element; n shifts cost O(n²). Use a head index or a ring buffer." },
    { id: "bo-fc4", kind: "interview", front: "Rough operations-per-second budget for interview estimates?", back: "About 10⁸ simple operations per second. Compare with the input limits to pick a target complexity." },
  ],

  references: [
    { label: "Introduction to Algorithms (CLRS), Chapter 3: Characterizing Running Times", url: "https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/" },
    { label: "Algorithms, 4th ed. (Sedgewick & Wayne): Analysis of Algorithms", url: "https://algs4.cs.princeton.edu/14analysis/" },
    { label: "MDN: Array", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array" },
  ],
};

export default lesson;
