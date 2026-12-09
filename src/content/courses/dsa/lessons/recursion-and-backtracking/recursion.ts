import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "recursion",
  title: "Recursion: Base Cases, Recursion Trees and Divide and Conquer",
  level: "intermediate",
  minutes: 45,
  summary: "Think recursively: define a base case and a smaller subproblem, trace the call stack, analyse recursion trees, and apply divide and conquer.",
  objectives: [
    "Write recursive functions with a correct base case and progress towards it",
    "Trace recursive calls on the call stack and draw recursion trees",
    "Derive the time and space cost of recursive algorithms",
    "Apply divide and conquer (fast exponentiation, Towers of Hanoi) and convert recursion to iteration",
  ],
  keyConcepts: ["Base case", "Recursive case", "Call stack frames", "Recursion tree", "Divide and conquer", "Master theorem (intuition)", "Tail calls", "Recursion to iteration"],

  what: `**Recursion** is when a function solves a problem by calling itself on a **smaller instance** of the same problem. Every recursive function has two parts:

- A **base case**: an input small enough to answer directly (an empty array, n = 0, a leaf node).
- A **recursive case**: reduce the problem, call yourself on the smaller piece(s), and combine the results.

If every call makes progress towards a base case, the recursion terminates. Recursion is the natural way to express problems defined in terms of themselves: trees, nested data, permutations, and divide-and-conquer algorithms like merge sort.`,

  why: `Many structures in real software are recursive: file systems (folders contain folders), the DOM, JSON documents, ASTs in compilers and linters, org charts, comment threads. Code that walks them is shortest and clearest when it is recursive.

Recursion is also the gateway to the most important algorithmic paradigms in this course: **divide and conquer** (merge sort, quick sort, binary search), **backtracking** (subsets, permutations, N-Queens), **tree and graph traversal** (DFS) and **dynamic programming** (which starts as recursion plus memoisation).`,

  how: `When a recursive function runs, every call gets its own **stack frame** with its own parameters and locals. Calls nest until a base case returns; then frames pop one by one, each combining the result of the call it made.

To write one reliably, use the "recursive leap of faith":

1. **Define** exactly what \`f(input)\` returns.
2. **Handle the base case(s)** directly.
3. **Assume** \`f\` already works for smaller inputs, and express \`f(input)\` using those results.
4. **Check progress**: every recursive call must get strictly closer to a base case.

Cost analysis uses a **recursion tree**: each node is a call, labelled with the work done outside recursive calls. Total time = sum over all nodes; stack space = the tree's **depth**.`,

  subtopics: [
    {
      title: "Linear recursion and the call stack",
      body: `\`factorial(n) = n × factorial(n − 1)\` with base case \`factorial(0) = 1\` makes a chain of n calls. Time O(n), and also **O(n) stack space** because all n frames are alive at the deepest point. JavaScript engines limit stack depth (typically ~10,000 frames), so linear recursion over large inputs can throw \`RangeError: Maximum call stack size exceeded\`.`,
      code: {
        language: "javascript",
        code: `function factorial(n) {
  if (n <= 1) return 1;          // base case
  return n * factorial(n - 1);   // smaller subproblem
}`,
      },
    },
    {
      title: "Branching recursion and recursion trees",
      body: `Naive Fibonacci, \`fib(n) = fib(n − 1) + fib(n − 2)\`, calls itself twice per level. Its recursion tree has about φⁿ ≈ 1.618ⁿ nodes: exponential time, even though the depth (and therefore stack space) is only O(n). The waste comes from recomputing the same subproblems; memoisation fixes that and is the bridge to dynamic programming.

General rule: **calls ≈ branching^depth**. Two branches and depth n give O(2ⁿ).`,
    },
    {
      title: "Divide and conquer",
      body: `Split the input into parts, solve each recursively, and combine. The cost follows a recurrence:

- Binary search: T(n) = T(n/2) + O(1) → **O(log n)**
- Fast power: T(n) = T(n/2) + O(1) → **O(log n)**
- Merge sort: T(n) = 2T(n/2) + O(n) → **O(n log n)** (log n levels, O(n) work per level)
- Towers of Hanoi: T(n) = 2T(n − 1) + O(1) → **O(2ⁿ)**

The *Master theorem* formalises the halving cases: compare the work at the root with the number of leaves.`,
    },
    {
      title: "Tail calls and converting recursion to iteration",
      body: `A **tail call** is a recursive call that is the very last action (\`return f(n - 1, acc * n)\`). ES2015 specifies proper tail calls, but only Safari's JavaScriptCore implements them; V8 (Chrome, Node.js) and SpiderMonkey do not. So in JavaScript, deep recursion must be converted to a loop (for tail recursion) or to an explicit stack (for general recursion).`,
      code: {
        language: "javascript",
        code: `// recursive DFS over nested arrays → explicit stack
function sumNested(arr) {
  let total = 0;
  const stack = [arr];
  while (stack.length) {
    const item = stack.pop();
    if (Array.isArray(item)) stack.push(...item);
    else total += item;
  }
  return total;
}`,
      },
    },
  ],

  syntax: {
    body: "The general shape of a recursive function.",
    code: {
      language: "javascript",
      code: `function solve(problem) {
  if (isSmallEnough(problem)) {      // 1. base case(s)
    return directAnswer(problem);
  }
  const parts = split(problem);      // 2. make it smaller
  const results = parts.map(solve);  // 3. trust the recursion
  return combine(results);           // 4. build the answer
}`,
    },
  },

  examples: [
    {
      id: "trace-calls",
      title: "Tracing calls and returns",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function sumTo(n, depth = 0) {
  const pad = "  ".repeat(depth);
  console.log(pad + "sumTo(" + n + ")");
  if (n === 0) return 0;
  const result = n + sumTo(n - 1, depth + 1);
  console.log(pad + "returns " + result);
  return result;
}

sumTo(3);`,
      expectedOutput: `sumTo(3)
  sumTo(2)
    sumTo(1)
      sumTo(0)
    returns 1
  returns 3
returns 6`,
      explanation: "Calls go down until the base case n = 0, then results bubble back up as frames pop. Each frame keeps its own `n` and waits for the call it made. The indentation shows stack depth: O(n) frames at the deepest point.",
    },
    {
      id: "fib-calls",
      title: "Counting calls in a branching recursion",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `let calls = 0;
function fib(n) {
  calls++;
  if (n < 2) return n;
  return fib(n - 1) + fib(n - 2);
}

for (const n of [10, 20, 25]) {
  calls = 0;
  const value = fib(n);
  console.log("fib(" + n + ") = " + value + " using " + calls + " calls");
}`,
      expectedOutput: `fib(10) = 55 using 177 calls
fib(20) = 6765 using 21891 calls
fib(25) = 75025 using 242785 calls`,
      explanation: "Each increase of n by 5 multiplies the calls by about 11 (≈ 1.618⁵). The same subproblems (fib(2), fib(3) …) are recomputed thousands of times. Caching them (memoisation) reduces this to O(n) calls, as shown in the Dynamic Programming lessons.",
    },
    {
      id: "deep-clone-json",
      title: "Recursion over nested data: deep clone of JSON",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function deepClone(value) {
  if (value === null || typeof value !== "object") return value; // base case: primitive
  if (Array.isArray(value)) return value.map(deepClone);
  const copy = {};
  for (const [key, v] of Object.entries(value)) copy[key] = deepClone(v);
  return copy;
}

const original = { user: { name: "Ada", tags: ["admin", { level: 2 }] }, active: true };
const clone = deepClone(original);
clone.user.tags[1].level = 99;
console.log(original.user.tags[1].level, clone.user.tags[1].level);
console.log(JSON.stringify(clone));`,
      expectedOutput: `2 99
{"user":{"name":"Ada","tags":["admin",{"level":99}]},"active":true}`,
      explanation: "The data's shape is recursive (objects contain objects), so the code is too: primitives are the base case, arrays and objects recurse into children. The built-in `structuredClone` does this natively and also handles cycles, Maps, Sets and Dates.",
    },
    {
      id: "folder-sizes",
      title: "Real-world: total size of a folder tree",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const fsTree = {
  name: "project",
  children: [
    { name: "README.md", size: 4 },
    {
      name: "src",
      children: [
        { name: "index.js", size: 12 },
        { name: "lib", children: [{ name: "util.js", size: 7 }] },
      ],
    },
    { name: "logo.png", size: 120 },
  ],
};

function du(node, path = "") {
  const here = path + "/" + node.name;
  if (!node.children) return node.size;            // file: base case
  let total = 0;
  for (const child of node.children) total += du(child, here);
  console.log(String(total).padStart(4) + "  " + here);
  return total;
}

du(fsTree);`,
      expectedOutput: `   7  /project/src/lib
  19  /project/src
 143  /project`,
      explanation: "This mirrors the Unix `du` command: a folder's size is the sum of its children's sizes, which are computed recursively. Folders print after their contents (post-order), because a folder's total is only known once its children return.",
    },
  ],

  internals: `### What a frame costs

Each call allocates a frame with the return address, saved registers, arguments and locals. V8's default stack is about 984 KB on 64-bit systems; the maximum depth therefore depends on frame size (more locals → fewer frames). Node.js lets you raise it with \`--stack-size\`, but that is a band-aid: prefer iteration for unbounded depth.

### Why engines skip tail-call optimisation

Proper tail calls replace the current frame instead of pushing a new one, making tail recursion O(1) space. V8 implemented and then removed them (2016) because they erase frames from stack traces, complicate debugging and \`Error.stack\`, and interact badly with other optimisations. Only Safari ships them today.

### Recursion and closures

Recursive inner functions often capture outer variables (a result array, a memo map). That is efficient: the closure is created once and each call only pushes a small frame. Creating new arrays or slices at every level, on the other hand, adds O(n) work per call and is a common hidden cost.

### Analysing recurrences

Write T(n) in terms of smaller T's and solve by drawing the recursion tree: count levels, multiply by work per level. For T(n) = aT(n/b) + O(nᵈ): if d > log_b a the root dominates (O(nᵈ)); if equal, every level contributes (O(nᵈ log n)); if smaller, the leaves dominate (O(n^(log_b a))).`,

  mistakes: [
    {
      title: "Missing or unreachable base case",
      explanation: "If the base case is never reached (e.g. it checks `n === 0` but n can go negative or be fractional), the recursion runs until the stack overflows.",
      wrong: { language: "javascript", code: `function countdown(n) {\n  if (n === 0) return;\n  countdown(n - 2); // odd n skips 0 forever\n}` },
      right: { language: "javascript", code: `function countdown(n) {\n  if (n <= 0) return;\n  countdown(n - 2);\n}` },
    },
    {
      title: "Forgetting to return the recursive result",
      explanation: "Calling the function recursively without `return` discards the result, and the outer call returns `undefined`.",
      wrong: { language: "javascript", code: `function last(arr, i = 0) {\n  if (i === arr.length - 1) return arr[i];\n  last(arr, i + 1); // result thrown away\n}` },
      right: { language: "javascript", code: `function last(arr, i = 0) {\n  if (i === arr.length - 1) return arr[i];\n  return last(arr, i + 1);\n}` },
    },
    {
      title: "Recomputing overlapping subproblems",
      explanation: "Branching recursion that solves the same subproblem repeatedly (naive Fibonacci, grid paths) is exponential. Cache results by argument (memoisation) or build them bottom-up.",
    },
  ],

  bestPractices: [
    "State precisely what the function returns before writing it; trust that contract for smaller inputs.",
    "Put base cases first and make sure every recursive call shrinks the input.",
    "Pass indices or bounds instead of slicing arrays and strings at each level.",
    "Analyse both time (number of calls × work per call) and space (maximum depth).",
    "Convert to iteration or an explicit stack when depth can exceed a few thousand.",
  ],

  interview: [
    {
      question: "What are the two essential parts of a recursive function?",
      answer: "A base case that returns directly without recursing, and a recursive case that calls the function on a strictly smaller input and combines the result. Every chain of calls must reach a base case.",
      level: "beginner",
    },
    {
      question: "What is the space complexity of recursive DFS on a tree with n nodes?",
      answer: "O(h), where h is the tree's height, because at most h frames are on the stack at once. For a balanced tree that is O(log n); for a degenerate (linked-list-shaped) tree it is O(n).",
      level: "intermediate",
    },
    {
      question: "How do you compute xⁿ in O(log n) multiplications?",
      answer: "Fast exponentiation (exponentiation by squaring): if n is even, xⁿ = (x^(n/2))²; if odd, xⁿ = x · xⁿ⁻¹. Compute x^(n/2) once and square it. Each step halves n, giving O(log n) multiplications. Handle n = 0 (return 1) and negative n (1 / x^(−n)).",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "rec-fast-power",
      title: "Fast exponentiation",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`power(x, n)\` that computes xⁿ for an **integer** n (possibly negative) using **O(log |n|)** multiplications. Do not use \`**\` or \`Math.pow\`.

**Constraints**
- -10⁹ ≤ n ≤ 10⁹ (a linear loop would be far too slow)
- x is a number; results are compared exactly for the small cases.

**Example:** \`power(2, 10)\` → \`1024\`; \`power(2, -2)\` → \`0.25\`.`,
      requirements: ["Handle n = 0, negative n and odd n", "O(log n) recursion depth", "No `**` or `Math.pow`"],
      input: "power(2, 10)",
      expectedOutput: "1024",
      starter: `function power(x, n) {
  let result = 1;
  for (let i = 0; i < n; i++) result *= x;
  return result;
}
`,
      hints: [
        "x¹⁰ = (x⁵)². Compute the half power once and square it.",
        "If n is odd: xⁿ = x · (x^((n−1)/2))². Base case: n = 0 → 1.",
        "For negative n, return `1 / power(x, -n)`.",
      ],
      tests: [
        { description: "2^10", call: "power(2, 10)", expected: 1024 },
        { description: "odd exponent", call: "power(3, 5)", expected: 243 },
        { description: "zero and negative exponent", call: "[power(5, 0), power(2, -2)]", expected: [1, 0.25] },
        { description: "huge exponent with x = 1 and -1", call: "[power(1, 1000000000), power(-1, 999999999)]", expected: [1, -1], hidden: true },
        { description: "does not use ** or Math.pow", call: "/\\*\\*|Math\\.pow/.test(power.toString())", expected: false, hidden: true },
        { description: "large exponent overflows to Infinity quickly", call: "power(2, 2000)", expected: Infinity, hidden: true },
      ],
      solution: `function power(x, n) {
  if (n === 0) return 1;
  if (n < 0) return 1 / power(x, -n);
  const half = power(x, Math.floor(n / 2)); // compute once
  return n % 2 === 0 ? half * half : half * half * x;
}`,
      explanation: "Each call halves n, so the recursion depth and the number of multiplications are O(log n): about 30 levels for n = 10⁹. Computing `half` once is essential; writing `power(x, n/2) * power(x, n/2)` would make two calls per level and bring the cost back to O(n). **Time:** O(log n). **Space:** O(log n) stack frames. Note that `Infinity` is a valid number result and deep-equal compares it correctly.",
    },
    {
      kind: "code",
      id: "rec-flatten",
      title: "Flatten nested arrays to a given depth",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`flattenDepth(arr, depth = Infinity)\` that flattens nested arrays up to \`depth\` levels, like \`Array.prototype.flat(depth)\`, **without** calling \`flat\` or \`flatMap\`.

**Constraints**
- Total number of elements ≤ 10⁵; nesting depth ≤ 1,000.
- Do not mutate the input; holes are not used in tests.

**Examples:**
- \`flattenDepth([1, [2, [3, [4]]]], 1)\` → \`[1, 2, [3, [4]]]\`
- \`flattenDepth([1, [2, [3, [4]]]])\` → \`[1, 2, 3, 4]\``,
      requirements: ["Recursive solution with a depth parameter", "Do not use flat/flatMap", "Preserve order"],
      input: "flattenDepth([1, [2, [3, [4]]]], 1)",
      expectedOutput: "[1, 2, [3, [4]]]",
      starter: `function flattenDepth(arr, depth = Infinity) {
  return arr;
}
`,
      hints: [
        "Base case: when `depth` is 0, the array is returned as-is (copied).",
        "Otherwise, for each element: if it is an array, append the result of `flattenDepth(element, depth - 1)`; else append the element.",
        "Push into one shared output array (via a helper) instead of concatenating at every level, which avoids O(n · depth) copying.",
      ],
      tests: [
        { description: "depth 1", call: "flattenDepth([1, [2, [3, [4]]]], 1)", expected: [1, 2, [3, [4]]] },
        { description: "full flatten by default", call: "flattenDepth([1, [2, [3, [4]]]])", expected: [1, 2, 3, 4] },
        { description: "depth 0 copies without flattening", call: "(() => { const a = [1, [2]]; const r = flattenDepth(a, 0); return [r, r !== a]; })()", expected: [[1, [2]], true] },
        { description: "empty arrays disappear", call: "flattenDepth([[], [[]], 1, [2, []]])", expected: [1, 2], hidden: true },
        { description: "does not mutate input or use flat", call: "(() => { const a = [1, [2, [3]]]; flattenDepth(a); return [JSON.stringify(a), /\\.flat/.test(flattenDepth.toString())]; })()", expected: ["[1,[2,[3]]]", false], hidden: true },
        { description: "nesting depth 1000", call: "(() => { let a = [1]; for (let i = 0; i < 999; i++) a = [a, i]; const r = flattenDepth(a); return [r.length, r[0], r[999]]; })()", expected: [1000, 1, 998], hidden: true },
      ],
      solution: `function flattenDepth(arr, depth = Infinity) {
  const out = [];
  function walk(items, remaining) {
    for (const item of items) {
      if (Array.isArray(item) && remaining > 0) walk(item, remaining - 1);
      else out.push(item);
    }
  }
  walk(arr, depth);
  return out;
}`,
      explanation: "The recursion mirrors the nesting: an array element with remaining depth is walked one level deeper, anything else is emitted. Sharing one output array means every element is pushed exactly once. **Time:** O(n + a) for n elements and a nested arrays. **Space:** O(d) stack for nesting depth d (plus the output). For unbounded depth, an explicit stack avoids overflow.",
    },
    {
      kind: "code",
      id: "rec-hanoi",
      title: "Towers of Hanoi move list",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`hanoi(n, from = "A", to = "C", via = "B")\` that returns the **list of moves** that transfers n disks from peg \`from\` to peg \`to\`, never placing a larger disk on a smaller one. Each move is a string \`"A->C"\`.

The optimal solution has exactly 2ⁿ − 1 moves; tests check the exact sequence produced by the standard recursive strategy.

**Constraints**
- 0 ≤ n ≤ 16

**Example:** \`hanoi(2)\` → \`["A->B", "A->C", "B->C"]\`.`,
      requirements: ["Return exactly 2ⁿ − 1 moves", "Standard recursive order", "n = 0 returns an empty list"],
      input: "hanoi(2)",
      expectedOutput: `["A->B", "A->C", "B->C"]`,
      starter: `function hanoi(n, from = "A", to = "C", via = "B") {
  return [];
}
`,
      hints: [
        "To move n disks from A to C, the largest disk must move from A to C exactly once. Where must the other n − 1 disks be at that moment?",
        "Move n − 1 disks from `from` to `via` (using `to`), move disk n from `from` to `to`, then move n − 1 disks from `via` to `to` (using `from`).",
        "Collect moves into a shared array in a helper to avoid concatenating arrays at every level.",
      ],
      tests: [
        { description: "n = 1", call: "hanoi(1)", expected: ["A->C"] },
        { description: "n = 2", call: "hanoi(2)", expected: ["A->B", "A->C", "B->C"] },
        { description: "n = 3", call: "hanoi(3)", expected: ["A->C", "A->B", "C->B", "A->C", "B->A", "B->C", "A->C"] },
        { description: "n = 0", call: "hanoi(0)", expected: [], hidden: true },
        { description: "n = 16 has 65535 valid moves", call: "(() => { const moves = hanoi(16); const pegs = { A: Array.from({ length: 16 }, (_, i) => 16 - i), B: [], C: [] }; for (const m of moves) { const [f, t] = m.split('->'); const d = pegs[f].pop(); if (pegs[t].length && pegs[t].at(-1) < d) return 'illegal'; pegs[t].push(d); } return [moves.length, pegs.C.length]; })()", expected: [65535, 16], hidden: true },
      ],
      solution: `function hanoi(n, from = "A", to = "C", via = "B") {
  const moves = [];
  function move(k, src, dst, tmp) {
    if (k === 0) return;
    move(k - 1, src, tmp, dst); // clear the way
    moves.push(src + "->" + dst); // move the largest of the k disks
    move(k - 1, tmp, dst, src); // stack the rest on top
  }
  move(n, from, to, via);
  return moves;
}`,
      explanation: "The largest disk can only move when the other n − 1 disks are on the spare peg, which gives T(n) = 2T(n − 1) + 1 = 2ⁿ − 1 moves, provably optimal. **Time:** O(2ⁿ), proportional to the output. **Space:** O(n) recursion depth plus the output list. The hidden test replays all moves and verifies no larger disk is ever placed on a smaller one.",
    },
  ],

  quiz: [
    {
      id: "rec-q1",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does `f(4)` return?",
      code: { language: "javascript", code: `function f(n) {\n  if (n === 0) return 0;\n  return n + f(n - 1);\n}` },
      options: ["4", "10", "24", "It overflows the stack"],
      answer: 1,
      explanation: "4 + 3 + 2 + 1 + 0 = 10.",
    },
    {
      id: "rec-q2",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What is the time complexity of the naive recursive Fibonacci `fib(n) = fib(n-1) + fib(n-2)`?",
      options: ["O(n)", "O(n log n)", "O(n²)", "Exponential, about O(1.618ⁿ)"],
      answer: 3,
      explanation: "Each call branches twice and subproblems are recomputed; the number of calls grows like the Fibonacci numbers themselves.",
    },
    {
      id: "rec-q3",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Node.js eliminates the stack frames of tail-recursive functions, so tail recursion never overflows.",
      answer: false,
      explanation: "V8 does not implement proper tail calls. Only Safari's JavaScriptCore does. Deep tail recursion still overflows in Node.js and Chrome.",
    },
    {
      id: "rec-q4",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why does `power(2, 1000000)` take so long with this code?",
      code: { language: "javascript", code: `function power(x, n) {\n  if (n === 0) return 1;\n  if (n % 2 === 0) return power(x, n / 2) * power(x, n / 2);\n  return x * power(x, n - 1);\n}` },
      options: ["Multiplication is slow", "It calls power twice per halving step, so total calls are O(n)", "The base case is wrong", "Odd exponents loop forever"],
      answer: 1,
      explanation: "Two calls per level doubles the work at each of log n levels: 2^(log n) = n calls. Compute the half once and square it.",
    },
    {
      id: "rec-q5",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Merge sort satisfies T(n) = 2T(n/2) + O(n). What is its time complexity? (Big O)",
      accepted: ["O(n log n)", "n log n", "O(nlogn)", "nlogn"],
      explanation: "There are log n levels in the recursion tree and each level does O(n) total work.",
    },
  ],

  recap: [
    "Recursion = base case + recursive case on a strictly smaller input.",
    "Each call has its own frame; stack space equals the maximum depth.",
    "Draw the recursion tree: time = total work over all nodes, space = depth.",
    "Branching recursion with overlapping subproblems is exponential until memoised.",
    "Divide and conquer halves problems for logarithmic depth (binary search, fast power, merge sort).",
    "JavaScript (V8) has no tail-call optimisation: convert deep recursion to loops or explicit stacks.",
  ],

  flashcards: [
    { id: "rec-fc1", kind: "definition", front: "Base case", back: "An input the function answers directly without recursing; every call chain must reach one." },
    { id: "rec-fc2", kind: "concept", front: "Stack space of recursion", back: "O(maximum depth): the number of frames alive at once." },
    { id: "rec-fc3", kind: "interview", front: "Recurrence of Towers of Hanoi and its solution", back: "T(n) = 2T(n − 1) + 1 → 2ⁿ − 1 moves." },
    { id: "rec-fc4", kind: "mistake", front: "`return f(n/2) * f(n/2)` problem", back: "Two identical recursive calls per level; compute once and reuse, or the algorithm loses its logarithmic cost." },
  ],

  references: [
    { label: "MDN: Recursion (glossary)", url: "https://developer.mozilla.org/en-US/docs/Glossary/Recursion" },
    { label: "cp-algorithms: Binary exponentiation", url: "https://cp-algorithms.com/algebra/binary-exp.html" },
    { label: "Introduction to Algorithms (CLRS), Chapter 4: Divide-and-Conquer", url: "https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/" },
  ],
};

export default lesson;
