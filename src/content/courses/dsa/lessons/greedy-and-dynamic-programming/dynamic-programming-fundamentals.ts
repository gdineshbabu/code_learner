import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "dynamic-programming-fundamentals",
  title: "Dynamic Programming Fundamentals: Memoization, Tabulation and 1D Problems",
  level: "advanced",
  minutes: 60,
  summary: "Turn exponential recursion into polynomial algorithms by caching overlapping subproblems, top-down with memoization or bottom-up with tabulation, and apply it to classic one-dimensional problems.",
  objectives: [
    "Recognise overlapping subproblems and optimal substructure",
    "Define a DP state, a recurrence and base cases in words before coding",
    "Convert a recursive solution to memoization and then to bottom-up tabulation",
    "Reduce space by keeping only the previous states a recurrence needs",
    "Solve climbing stairs, house robber, coin change and longest increasing subsequence",
  ],
  keyConcepts: ["Overlapping subproblems", "Optimal substructure", "State", "Recurrence (transition)", "Base case", "Memoization (top-down)", "Tabulation (bottom-up)", "Space optimisation", "Answer reconstruction"],

  what: `**Dynamic programming (DP)** solves a problem by combining answers to smaller instances of the same problem, **computing each distinct subproblem only once** and storing its answer. It applies when a problem has:

- **Optimal substructure**: the best answer for a problem is built from best answers to its subproblems.
- **Overlapping subproblems**: a naive recursion would solve the same subproblems again and again.

There are two equivalent ways to implement it:

- **Memoization (top-down)**: write the natural recursion and cache results in a \`Map\` or array; the cache is filled on demand.
- **Tabulation (bottom-up)**: allocate a table indexed by the state and fill it in an order where every dependency is computed first; no recursion.

This lesson covers one-dimensional DP (state = one index or amount); the next lesson covers 2D states such as grids, two strings and knapsack.`,

  why: `Without DP, many natural recursions are exponential: naive Fibonacci makes about 1.6ⁿ calls, so \`fib(50)\` takes billions of calls, while the DP version takes 50 steps. DP underpins real systems: diff tools and Git use edit-distance/LCS variants, spell checkers rank corrections by edit distance, bioinformatics aligns DNA sequences, compilers choose optimal instruction sequences, routers use Bellman-Ford (a DP over path length), and pricing engines optimise bundles with knapsack variants.

It is also the most feared interview topic. The good news: almost every DP problem follows the same recipe, and the hard part, defining the state, becomes easy with practice.`,

  how: `### The recipe

1. **Define the state** in words: "\`dp[i]\` = the best answer considering only the first i items" or "\`dp[a]\` = fewest coins to make amount a".
2. **Write the recurrence**: how \`dp[i]\` is built from smaller states. Usually "consider the last decision": take or skip item i, which coin was used last, which element precedes i.
3. **Base cases**: the smallest states with known answers (\`dp[0] = 0\`).
4. **Order of computation**: dependencies first (increasing i for tabulation; recursion handles it automatically for memoization).
5. **Answer location**: \`dp[n]\`, or the maximum over all states.
6. **Optimise space** if each state only depends on the last one or two.

Complexity is **(number of states) × (work per state)**. Coin change has \`amount + 1\` states and tries every coin per state: O(amount · coins).`,

  subtopics: [
    {
      title: "From recursion to memoization to tabulation",
      body: `Climbing stairs (1 or 2 steps at a time) has the recurrence \`ways(n) = ways(n − 1) + ways(n − 2)\`. The naive recursion recomputes \`ways(n − 2)\` inside \`ways(n − 1)\`, and so on, for O(2ⁿ) calls. Adding a cache makes each n computed once: O(n). Tabulation fills an array from the base cases upward, and since each value only needs the previous two, two variables suffice: O(1) space.`,
      code: { language: "javascript", code: `// memoized\nconst memo = new Map();\nfunction ways(n) {\n  if (n <= 1) return 1;\n  if (memo.has(n)) return memo.get(n);\n  const r = ways(n - 1) + ways(n - 2);\n  memo.set(n, r);\n  return r;\n}\n\n// tabulated, O(1) space\nfunction waysIter(n) {\n  let prev = 1, cur = 1;          // ways(0), ways(1)\n  for (let i = 2; i <= n; i++) [prev, cur] = [cur, prev + cur];\n  return cur;\n}` },
    },
    {
      title: "Take-or-skip decisions: house robber",
      body: `"Rob houses in a row, never two adjacent ones, maximising the total." State: \`dp[i]\` = best total using houses 0 … i. Last decision: either skip house i (\`dp[i − 1]\`) or rob it (\`dp[i − 2] + nums[i]\`). Recurrence: \`dp[i] = max(dp[i − 1], dp[i − 2] + nums[i])\`. Greedy rules like "take every other house" or "take the biggest first" fail on inputs such as [2, 1, 1, 2] (answer 4: houses 0 and 3). This take-or-skip shape reappears in scheduling, stock trading and knapsack problems.`,
    },
    {
      title: "Unbounded choices: coin change",
      body: `State: \`dp[a]\` = fewest coins to make amount a (Infinity if impossible). The last coin used is some c ≤ a, leaving amount a − c: \`dp[a] = min over coins c of dp[a − c] + 1\`, with \`dp[0] = 0\`. Each amount is computed once from smaller amounts, so the loop order is increasing a. Counting the **number of ways** instead uses \`+\` instead of \`min\`, and the loop order (coins outer vs amounts outer) decides whether you count combinations or ordered sequences.`,
    },
    {
      title: "Subsequence DP: longest increasing subsequence",
      body: `State: \`dp[i]\` = length of the longest increasing subsequence **ending at** index i. Recurrence: \`dp[i] = 1 + max(dp[j])\` over j < i with \`nums[j] < nums[i]\` (or 1 if none). The answer is the maximum over all i, not \`dp[n − 1]\`, because the best subsequence can end anywhere. This is O(n²). A cleverer O(n log n) method keeps \`tails[k]\` = smallest possible tail of an increasing subsequence of length k + 1 and binary-searches where each number goes (patience sorting).`,
    },
    {
      title: "Reconstructing the answer",
      body: `DP tables store values (lengths, counts, costs). To return the actual choice (which coins, which houses), store a **parent pointer** with each state (\`from[a] = coin used\`) or walk the finished table backwards, re-checking which transition produced each value. This mirrors \`prev[]\` in Dijkstra (Module 11).`,
    },
  ],

  syntax: {
    body: "A bottom-up template for one-dimensional DP.",
    code: {
      language: "javascript",
      code: `function solve(input) {
  const n = input.length;
  const dp = new Array(n + 1).fill(INITIAL); // 0, Infinity, -Infinity, false...
  dp[0] = BASE;                              // smallest subproblem
  for (let i = 1; i <= n; i++) {
    // dp[i] = combine(dp[smaller states], input[i - 1])
  }
  return dp[n];                              // or Math.max(...dp)
}`,
    },
  },

  examples: [
    {
      id: "dp-fib-call-counts",
      title: "Overlapping subproblems: counting calls",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `let naiveCalls = 0;
function fibNaive(n) {
  naiveCalls++;
  return n < 2 ? n : fibNaive(n - 1) + fibNaive(n - 2);
}

let memoCalls = 0;
function fibMemo(n, memo = new Map()) {
  memoCalls++;
  if (n < 2) return n;
  if (memo.has(n)) return memo.get(n);
  const r = fibMemo(n - 1, memo) + fibMemo(n - 2, memo);
  memo.set(n, r);
  return r;
}

console.log(fibNaive(25), "naive calls:", naiveCalls);
console.log(fibMemo(25), "memo calls:", memoCalls);
console.log(fibMemo(90));`,
      expectedOutput: `75025 naive calls: 242785
75025 memo calls: 49
2880067194370816000`,
      explanation: "The naive recursion makes 242,785 calls for n = 25 because the same values are recomputed in different branches. With a cache, each n from 2 to 25 does real work once and every other call is a cache hit: 49 calls. `fib(90)` is instant with memoization (note it exceeds 2⁵³, so the printed value is already rounded; use BigInt for exact large values).",
    },
    {
      id: "dp-house-robber",
      title: "House robber: tabulation with O(1) space",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function rob(nums) {
  let skipPrev = 0; // best total up to i - 2
  let best = 0;     // best total up to i - 1
  for (const value of nums) {
    [skipPrev, best] = [best, Math.max(best, skipPrev + value)];
  }
  return best;
}

console.log(rob([1, 2, 3, 1]));
console.log(rob([2, 7, 9, 3, 1]));
console.log(rob([2, 1, 1, 2]));`,
      expectedOutput: `4
12
4`,
      explanation: "`dp[i] = max(dp[i - 1], dp[i - 2] + nums[i])` only needs the last two values, so two variables replace the array. [2, 1, 1, 2] shows why \"every other house\" fails: the best plan robs houses 0 and 3, which are three apart.",
    },
    {
      id: "dp-coin-change-reconstruct",
      title: "Coin change with reconstruction of the coins used",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function coinChange(coins, amount) {
  const dp = new Array(amount + 1).fill(Infinity);
  const lastCoin = new Array(amount + 1).fill(0);
  dp[0] = 0;
  for (let a = 1; a <= amount; a++) {
    for (const c of coins) {
      if (c <= a && dp[a - c] + 1 < dp[a]) {
        dp[a] = dp[a - c] + 1;
        lastCoin[a] = c;
      }
    }
  }
  if (dp[amount] === Infinity) return null;
  const used = [];
  for (let a = amount; a > 0; a -= lastCoin[a]) used.push(lastCoin[a]);
  return used;
}

console.log(coinChange([1, 3, 4], 6));
console.log(coinChange([2, 5], 11));
console.log(coinChange([2], 3));`,
      expectedOutput: `[ 3, 3 ]
[ 2, 2, 2, 5 ]
null`,
      explanation: "Each amount is solved once from smaller amounts, so this is O(amount · coins). `lastCoin[a]` records which coin achieved the optimum; walking it back from the target lists the coins. The [1, 3, 4] case is exactly where the greedy algorithm from the previous lesson fails.",
    },
    {
      id: "dp-lis-two-ways",
      title: "Real-world: longest increasing subsequence for version ordering",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// O(n²) DP: dp[i] = LIS length ending at i
function lisQuadratic(nums) {
  const dp = new Array(nums.length).fill(1);
  for (let i = 0; i < nums.length; i++) {
    for (let j = 0; j < i; j++) if (nums[j] < nums[i]) dp[i] = Math.max(dp[i], dp[j] + 1);
  }
  return Math.max(0, ...dp);
}

// O(n log n): tails[k] = smallest tail of an increasing subsequence of length k + 1
function lisFast(nums) {
  const tails = [];
  for (const x of nums) {
    let lo = 0, hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (tails[mid] < x) lo = mid + 1; else hi = mid;
    }
    tails[lo] = x;
  }
  return tails.length;
}

// Which list items are already in order? Items NOT in the LIS must be moved.
const order = [3, 1, 2, 7, 4, 5, 9, 6];
console.log(lisQuadratic(order), lisFast(order));
console.log("minimum moves to sort:", order.length - lisFast(order));`,
      expectedOutput: `5 5
minimum moves to sort: 3`,
      explanation: "The LIS (for example 1, 2, 4, 5, 6) is the largest set of items already in relative order; everything else must move. Virtual-DOM list diffing (Vue 3, Inferno) uses exactly this LIS computation to move the fewest DOM nodes when a keyed list is reordered. The binary-search version is what those libraries use.",
    },
  ],

  internals: `### Memoization vs tabulation

| | Memoization (top-down) | Tabulation (bottom-up) |
|---|---|---|
| Code shape | The recursion plus a cache | Loops over a table |
| Computes | Only reachable states | Every state in the table |
| Recursion depth | Up to the number of states: can overflow the stack (roughly 10⁴ frames in V8 by default) | None |
| Space optimisation | Hard | Easy (keep only needed rows) |

Start with whichever is clearer; convert to tabulation when depth or speed matters.

### Cache keys

For a single integer state, an array is faster than a \`Map\`. For tuple states, avoid \`JSON.stringify([i, j])\` in hot paths; encode as \`i * (m + 1) + j\` or use a 2D array. Objects or arrays used directly as \`Map\` keys compare by reference, so \`memo.get([1, 2])\` never hits.

### Why "programming"

Richard Bellman coined the term in the 1950s; "programming" meant planning (as in a schedule of decisions), not writing code. The core idea, Bellman's principle of optimality, says an optimal policy's remaining decisions are optimal for the state they start from: optimal substructure.`,

  mistakes: [
    {
      title: "Using arrays or objects as memo keys",
      explanation: "`Map` compares object keys by identity, so a freshly created array never matches a stored one and the cache never hits.",
      wrong: { language: "javascript", code: `if (memo.has([i, j])) return memo.get([i, j]); // always a miss` },
      right: { language: "javascript", code: `const key = i * (cols + 1) + j;     // or \`\${i},\${j}\`\nif (memo.has(key)) return memo.get(key);` },
    },
    {
      title: "Wrong initial value for min/max DP",
      explanation: "Initialising a minimisation table with 0 makes every state look free. Use `Infinity` for min problems (and check for it at the end), `-Infinity` for max problems, and set the base case explicitly.",
      wrong: { language: "javascript", code: `const dp = new Array(amount + 1).fill(0);` },
      right: { language: "javascript", code: `const dp = new Array(amount + 1).fill(Infinity);\ndp[0] = 0;` },
    },
    {
      title: "Returning dp[n] when the answer can end anywhere",
      explanation: "For \"ending at i\" states (LIS, maximum subarray), the best answer may end before the last index. Return the maximum over all states.",
    },
    {
      title: "Sharing a module-level memo across different inputs",
      explanation: "A cache keyed only by index but declared outside the function returns stale answers when the function is called with a different array. Create the memo per call (or include the input in the key).",
    },
  ],

  bestPractices: [
    "Write the state definition as a sentence before writing code.",
    "Derive the recurrence from the last decision (take/skip, last coin, previous element).",
    "Start with memoized recursion for clarity, then convert to tabulation for depth safety and speed.",
    "Use typed arrays or plain arrays for integer states; avoid string keys in hot loops.",
    "Reduce space to O(1) or O(row) when each state depends only on a fixed window of previous states.",
    "State complexity as states × transitions per state.",
  ],

  interview: [
    {
      question: "How do you recognise that a problem needs dynamic programming?",
      answer: "Signals: it asks for an optimum (min/max), a count of ways, or feasibility (can you…?) over sequences or choices; a brute-force recursion would branch over decisions (take/skip, which split) and revisit the same sub-states; and greedy rules have counterexamples. Then define the state as the minimal information that determines the rest of the answer.",
      level: "intermediate",
    },
    {
      question: "What is the difference between memoization and tabulation, and when would you choose each?",
      answer: "Memoization adds a cache to the top-down recursion and computes only the states actually reached; it is quick to write but uses the call stack, which can overflow for deep states (n ≈ 10⁴+ in JavaScript). Tabulation fills a table bottom-up in dependency order with loops; it has no recursion limit, lower overhead and makes space optimisation easy, but computes every state. Same time complexity in most problems.",
      level: "intermediate",
    },
    {
      question: "Explain the O(n log n) longest increasing subsequence algorithm.",
      answer: "Maintain `tails`, where `tails[k]` is the smallest possible last element of an increasing subsequence of length k + 1. `tails` is always sorted, so for each number binary-search the first tail ≥ it and replace it (or append if none). Replacing keeps tails as small as possible, which only makes future extensions easier. The length of `tails` is the LIS length (the array itself is not necessarily a valid subsequence).",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "dp-house-robber-ex",
      title: "House robber",
      difficulty: "easy",
      language: "javascript",
      prompt: `Houses along a street contain \`nums[i]\` money. Adjacent houses have connected alarms, so you cannot rob two adjacent houses. Return the maximum amount you can rob.

**Constraints**
- 0 ≤ nums.length ≤ 10⁵, 0 ≤ nums[i] ≤ 400

**Example:** \`rob([2, 7, 9, 3, 1])\` → \`12\` (2 + 9 + 1)`,
      requirements: ["O(n) time", "O(1) extra space", "An empty street returns 0"],
      input: "rob([2, 7, 9, 3, 1])",
      expectedOutput: "12",
      starter: `function rob(nums) {
  // takes every other house starting at 0
  let total = 0;
  for (let i = 0; i < nums.length; i += 2) total += nums[i];
  return total;
}
`,
      hints: [
        "For house i, you either rob it or you do not. What is the best total in each case?",
        "best(i) = max(best(i − 1), best(i − 2) + nums[i]).",
        "Only the previous two values are needed: keep two variables and update them in each iteration.",
      ],
      tests: [
        { description: "example", call: "rob([2, 7, 9, 3, 1])", expected: 12 },
        { description: "skip two in a row", call: "rob([2, 1, 1, 2])", expected: 4 },
        { description: "empty", call: "rob([])", expected: 0 },
        { description: "single house", call: "rob([5])", expected: 5, hidden: true },
        { description: "100000 houses", call: "rob(Array.from({ length: 100000 }, (_, i) => i % 3 === 0 ? 10 : 1))", expected: 333340, hidden: true },
      ],
      solution: `function rob(nums) {
  let prev2 = 0, prev1 = 0;
  for (const x of nums) {
    const cur = Math.max(prev1, prev2 + x);
    prev2 = prev1;
    prev1 = cur;
  }
  return prev1;
}`,
      explanation: "`prev1` is the best total for houses so far and `prev2` the best total excluding the previous house. Robbing the current house adds to `prev2`; skipping it keeps `prev1`. **Time:** O(n). **Space:** O(1).",
    },
    {
      kind: "code",
      id: "dp-coin-change-ex",
      title: "Coin change (fewest coins)",
      difficulty: "medium",
      language: "javascript",
      prompt: `Given coin denominations \`coins\` (unlimited supply of each) and an \`amount\`, return the fewest coins needed to make that amount, or \`-1\` if it cannot be made.

**Constraints**
- 1 ≤ coins.length ≤ 12, 1 ≤ coins[i] ≤ 2³¹ − 1, 0 ≤ amount ≤ 10⁴

**Example:** \`coinChange([1, 3, 4], 6)\` → \`2\` (3 + 3)`,
      requirements: ["O(amount · coins.length) time", "Return -1 when impossible", "amount 0 needs 0 coins"],
      input: "coinChange([1, 3, 4], 6)",
      expectedOutput: "2",
      starter: `function coinChange(coins, amount) {
  // greedy: largest coin first (not optimal in general)
  const sorted = [...coins].sort((a, b) => b - a);
  let count = 0;
  for (const c of sorted) {
    count += Math.floor(amount / c);
    amount %= c;
  }
  return amount === 0 ? count : -1;
}
`,
      hints: [
        "Let dp[a] be the fewest coins for amount a. What was the last coin added?",
        "dp[a] = min over coins c ≤ a of dp[a − c] + 1, with dp[0] = 0 and everything else starting at Infinity.",
        "Fill dp for a = 1 … amount in increasing order; return -1 if dp[amount] is still Infinity.",
      ],
      tests: [
        { description: "greedy fails", call: "coinChange([1, 3, 4], 6)", expected: 2 },
        { description: "impossible", call: "coinChange([2], 3)", expected: -1 },
        { description: "zero amount", call: "coinChange([1], 0)", expected: 0 },
        { description: "greedy gets stuck but a solution exists", call: "coinChange([5, 2], 6)", expected: 3, hidden: true },
        { description: "large amount", call: "coinChange([186, 419, 83, 408], 6249)", expected: 20, hidden: true },
      ],
      solution: `function coinChange(coins, amount) {
  const dp = new Array(amount + 1).fill(Infinity);
  dp[0] = 0;
  for (let a = 1; a <= amount; a++) {
    for (const c of coins) {
      if (c <= a && dp[a - c] + 1 < dp[a]) dp[a] = dp[a - c] + 1;
    }
  }
  return dp[amount] === Infinity ? -1 : dp[amount];
}`,
      explanation: "Every optimal solution for amount a ends with some coin c, and the rest must be an optimal solution for a − c (optimal substructure). Trying every coin covers all possibilities. **Time:** O(amount · coins). **Space:** O(amount).",
    },
    {
      kind: "code",
      id: "dp-lis-ex",
      title: "Longest increasing subsequence",
      difficulty: "hard",
      language: "javascript",
      prompt: `Return the length of the longest **strictly** increasing subsequence of \`nums\` (elements in order, not necessarily contiguous).

**Constraints**
- 0 ≤ nums.length ≤ 10⁵, -10⁹ ≤ nums[i] ≤ 10⁹
- Aim for O(n log n); an O(n²) solution is too slow for the largest hidden test.

**Example:** \`lengthOfLIS([10, 9, 2, 5, 3, 7, 101, 18])\` → \`4\` (2, 3, 7, 18)`,
      requirements: ["Strictly increasing", "O(n log n) time", "Empty input returns 0"],
      input: "lengthOfLIS([10, 9, 2, 5, 3, 7, 101, 18])",
      expectedOutput: "4",
      starter: `function lengthOfLIS(nums) {
  // longest increasing *contiguous* run, which is a different problem
  let best = nums.length ? 1 : 0, run = 1;
  for (let i = 1; i < nums.length; i++) {
    run = nums[i] > nums[i - 1] ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}
`,
      hints: [
        "O(n²) first: dp[i] = 1 + max(dp[j]) over j < i with nums[j] < nums[i]. The answer is max(dp).",
        "For O(n log n), keep `tails[k]` = smallest possible last value of an increasing subsequence of length k + 1. It stays sorted.",
        "For each x, binary-search the first index with tails[idx] ≥ x (lower bound) and set tails[idx] = x. The answer is tails.length.",
      ],
      tests: [
        { description: "example", call: "lengthOfLIS([10, 9, 2, 5, 3, 7, 101, 18])", expected: 4 },
        { description: "duplicates are not increasing", call: "lengthOfLIS([7, 7, 7, 7])", expected: 1 },
        { description: "empty", call: "lengthOfLIS([])", expected: 0 },
        { description: "not contiguous", call: "lengthOfLIS([0, 1, 0, 3, 2, 3])", expected: 4, hidden: true },
        { description: "100000 elements", call: "lengthOfLIS(Array.from({ length: 100000 }, (_, i) => i % 2 === 0 ? i : -i))", expected: 50000, hidden: true },
      ],
      solution: `function lengthOfLIS(nums) {
  const tails = [];
  for (const x of nums) {
    let lo = 0, hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (tails[mid] < x) lo = mid + 1;
      else hi = mid;
    }
    tails[lo] = x;
  }
  return tails.length;
}`,
      explanation: "`tails` is sorted, and replacing the first tail ≥ x with x keeps every length's tail as small as possible without changing which lengths are achievable. Using lower bound (`<`) instead of upper bound enforces strictness, so equal values replace rather than extend. **Time:** O(n log n). **Space:** O(n).",
    },
  ],

  quiz: [
    {
      id: "dp1-q1",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which two properties make a problem suitable for dynamic programming? (Select all that apply)",
      options: ["Overlapping subproblems", "Optimal substructure", "Sorted input", "A greedy-choice property"],
      answers: [0, 1],
      optionNotes: [null, null, "Sorting is irrelevant to DP applicability.", "If the greedy choice is safe, a greedy algorithm is usually simpler than DP."],
      explanation: "DP needs subproblems that recur (so caching helps) and an optimum built from optimal sub-answers.",
    },
    {
      id: "dp1-q2",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const dp = [1, 1];\nfor (let i = 2; i <= 5; i++) dp[i] = dp[i - 1] + dp[i - 2];\nconsole.log(dp[5]);` },
      options: ["5", "8", "13", "6"],
      answer: 1,
      explanation: "The table is 1, 1, 2, 3, 5, 8: the number of ways to climb 5 stairs with steps of 1 or 2.",
    },
    {
      id: "dp1-q3",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "This memoized function is still exponential. Why?",
      code: { language: "javascript", code: `function count(i, j, memo = new Map()) {\n  if (i === 0 || j === 0) return 1;\n  if (memo.has([i, j])) return memo.get([i, j]);\n  const r = count(i - 1, j, memo) + count(i, j - 1, memo);\n  memo.set([i, j], r);\n  return r;\n}` },
      options: ["The base case is wrong", "Array keys are compared by reference, so the cache never hits", "The memo should be global", "Map cannot store numbers"],
      answer: 1,
      explanation: "Each `[i, j]` literal is a new object. Use a string or numeric key such as `i * 1000 + j`.",
    },
    {
      id: "dp1-q4",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Bottom-up tabulation avoids the risk of stack overflow that deep memoized recursion has.",
      answer: true,
      explanation: "Tabulation uses loops, so its depth is constant regardless of the number of states.",
    },
    {
      id: "dp1-q5",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "What is the time complexity of the coin change DP for amount A and k coin types?",
      options: ["O(A)", "O(A · k)", "O(kᴬ)", "O(A log k)"],
      answer: 1,
      explanation: "There are A + 1 states and each tries k coins.",
    },
  ],

  recap: [
    "DP = recursion over subproblems + caching, valid when subproblems overlap and optimal substructure holds.",
    "Recipe: state in words, recurrence from the last decision, base cases, computation order, answer location.",
    "Memoization is top-down and lazy; tabulation is bottom-up, stack-safe and easy to space-optimise.",
    "Complexity = number of states × work per state.",
    "Classic 1D patterns: Fibonacci/stairs, take-or-skip (house robber), unbounded choice (coin change), ending-at-i (LIS).",
  ],

  flashcards: [
    { id: "dp1-fc1", kind: "definition", front: "Overlapping subproblems", back: "A naive recursion solves the same subproblem many times; caching each answer once removes the repetition." },
    { id: "dp1-fc2", kind: "concept", front: "Memoization vs tabulation", back: "Memoization: recursion + cache, computes reached states. Tabulation: loops fill a table in dependency order, no recursion." },
    { id: "dp1-fc3", kind: "syntax", front: "Coin change recurrence", back: "`dp[a] = min(dp[a - c] + 1)` over coins c ≤ a; `dp[0] = 0`, others start at Infinity." },
    { id: "dp1-fc4", kind: "interview", front: "House robber recurrence", back: "`dp[i] = max(dp[i - 1], dp[i - 2] + nums[i])`, O(1) space with two variables." },
    { id: "dp1-fc5", kind: "mistake", front: "`memo.get([i, j])` never hits", back: "Arrays are compared by reference; encode the state as a number or string." },
  ],

  references: [
    { label: "Introduction to Algorithms (CLRS), Chapter 14: Dynamic Programming", url: "https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/" },
    { label: "cp-algorithms: Introduction to Dynamic Programming", url: "https://cp-algorithms.com/dynamic_programming/intro-to-dp.html" },
    { label: "cp-algorithms: Longest increasing subsequence", url: "https://cp-algorithms.com/sequences/longest_increasing_subsequence.html" },
  ],
};

export default lesson;
