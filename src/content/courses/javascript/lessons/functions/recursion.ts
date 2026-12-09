import type { Lesson } from "@/types/content";

const recursion: Lesson = {
  slug: "recursion",
  title: "Recursion: Base Cases, the Call Stack, Memoisation and Iteration",
  level: "intermediate",
  minutes: 40,
  summary: "Solve problems by having a function call itself: base and recursive cases, how frames pile up on the call stack, recursion over trees, memoisation, and converting recursion to iteration.",
  objectives: [
    "Write recursive functions with a correct base case and a recursive case that makes progress",
    "Trace how recursive calls push and pop frames on the call stack",
    "Use recursion to walk nested data such as trees, menus and JSON",
    "Speed up overlapping recursion with memoisation",
    "Explain why JavaScript engines do not reliably optimise tail calls, and convert deep recursion to iteration with an explicit stack",
  ],
  keyConcepts: ["Base case", "Recursive case", "Call stack depth", "Stack overflow", "Tree traversal", "Memoisation", "Tail call optimisation", "Explicit stack"],

  what: `**Recursion** is when a function solves a problem by calling **itself** on a smaller version of the same problem.

Every correct recursive function has two parts:

- a **base case**: an input small enough to answer directly, without another call (an empty list, \`n === 0\`, a leaf node);
- a **recursive case**: break the input into a smaller piece, call the function on it, and combine the result.

\`\`\`js
function sum(list) {
  if (list.length === 0) return 0;          // base case
  return list[0] + sum(list.slice(1));       // recursive case: smaller list
}
\`\`\``,

  why: `Some data is recursive by nature: a folder contains folders, a comment has replies that have replies, a JSON value can contain JSON values, a DOM element contains elements, an AST contains expressions. Code that mirrors that shape is usually shorter and clearer as recursion than as loops with manual bookkeeping.

Recursion is everywhere in production code: rendering nested menus and comment threads in React, deep-cloning or diffing objects, walking file trees in build tools, parsers and compilers (Babel, TypeScript, ESLint all walk ASTs recursively), and divide-and-conquer algorithms such as merge sort and quicksort.

It also has real limits in JavaScript: every call uses a stack frame, the stack is small (roughly ten thousand frames in V8 for simple functions), and engines do not reliably optimise tail calls. Knowing when to switch to iteration is part of using recursion professionally.`,

  how: `Each call to a function, including a call to itself, pushes a **new frame** on the call stack (see *How JavaScript Executes* in Module 1) with its own parameters and local variables. The frames are independent: \`n\` in one call is a different binding from \`n\` in the next. (The Scope module's *Execution Context* lesson explains what a frame contains.)

Execution proceeds in two phases:

1. **Winding:** calls keep pushing frames, each with a smaller input, until one reaches the base case.
2. **Unwinding:** the base case returns a value; its frame is popped, and the caller resumes, combines that value with its own work and returns; and so on back to the original call.

If the base case is never reached, frames keep piling up until the engine throws \`RangeError: Maximum call stack size exceeded\`. The maximum depth depends on the engine and on how large each frame is (more locals and arguments means fewer frames fit).`,

  subtopics: [
    {
      title: "Base case and recursive case",
      body: `Checklist for a recursive function:

1. **Is there a base case** for the smallest valid input (and for invalid input such as negative numbers)?
2. **Does every recursive call make progress** toward the base case (smaller number, shorter array, a child node)?
3. **Is the result combined correctly** when the call returns?

Write the base case first. Most infinite recursion bugs are a missing base case, a base case that can be skipped (\`n === 0\` when \`n\` can be negative or fractional), or a recursive call on the *same* input.`,
      code: {
        language: "javascript",
        code: `function factorial(n) {
  if (!Number.isInteger(n) || n < 0) throw new RangeError("n must be a non-negative integer");
  if (n <= 1) return 1;          // base case
  return n * factorial(n - 1);   // progress: n gets smaller
}`,
      },
    },
    {
      title: "Recursion and the call stack",
      body: `\`factorial(4)\` builds four frames before anything is multiplied:

\`\`\`text
factorial(4) → waits for factorial(3)
  factorial(3) → waits for factorial(2)
    factorial(2) → waits for factorial(1)
      factorial(1) → returns 1           (base case)
    factorial(2) → returns 2 * 1 = 2
  factorial(3) → returns 3 * 2 = 6
factorial(4) → returns 4 * 6 = 24
\`\`\`

Memory use is proportional to the **depth** of recursion, not the total number of calls. A recursive sum over a 100,000-element array would need 100,000 frames and overflow; a recursive walk over a balanced tree of a million nodes is only about 20 frames deep and is perfectly safe.`,
    },
    {
      title: "Recursing over trees and nested data",
      body: `For tree-shaped data the recursive structure falls out naturally: handle the current node, then recurse into each child, typically with \`map\`, \`reduce\` or a \`for...of\` loop. The base case is often implicit: a node with no children simply does not recurse.

This pattern covers file trees, nested categories, organisation charts, comment threads, nested JSON (deep clone, deep equal, collect all keys) and the DOM.`,
      code: {
        language: "javascript",
        code: `function countNodes(node) {
  // base case is implicit: no children → the reduce returns 1
  return (node.children ?? []).reduce((total, child) => total + countNodes(child), 1);
}`,
      },
    },
    {
      title: "Memoisation for overlapping subproblems",
      body: `Naive recursive Fibonacci (\`fib(n - 1) + fib(n - 2)\`) recomputes the same values over and over: \`fib(25)\` makes about 240,000 calls and the count grows exponentially (roughly 1.6ⁿ). **Memoisation** stores each result the first time it is computed, so every subproblem is solved once, giving linear time.

Memoisation only helps when subproblems **overlap** and the function is **pure** (see the previous lesson). It does not reduce recursion *depth*.`,
    },
    {
      title: "Recursion vs iteration, tail calls and explicit stacks",
      body: `Any recursion can be rewritten as a loop. Linear recursion (one call per step) becomes a simple loop with an accumulator. Branching recursion (trees) becomes a loop with an **explicit stack** (an array you \`push\` and \`pop\`) or a queue for breadth-first order. The explicit stack lives on the heap, so it can hold millions of entries without overflowing.

A **tail call** is a call that is the very last action of a function (\`return go(n - 1, acc * n)\`). ES2015 specified *proper tail calls*, which would let engines reuse the frame and make such recursion unbounded. In practice **only Safari's JavaScriptCore implements it**; V8 (Chrome, Node.js) and SpiderMonkey (Firefox) do not, and there are no plans to. So in JavaScript, never rely on tail-call optimisation: if the depth can be large or is controlled by user input, use iteration.

> [!TIP]
> Recursion is the right choice when depth is naturally bounded (trees, parsers, divide and conquer) and the recursive version is clearer. Use iteration for long linear sequences.`,
    },
  ],

  syntax: {
    body: "The general shape of a recursive function, plus the iterative explicit-stack equivalent for tree walks.",
    code: {
      language: "javascript",
      code: `function solve(input) {
  if (isSmallEnough(input)) {   // 1. base case(s) first
    return directAnswer(input);
  }
  const smaller = shrink(input); // 2. make progress
  const partial = solve(smaller); // 3. recursive call
  return combine(input, partial); // 4. combine on the way back up
}

// Iterative tree walk with an explicit stack (no recursion depth limit)
function walk(root, visit) {
  const stack = [root];
  while (stack.length > 0) {
    const node = stack.pop();
    visit(node);
    for (const child of node.children ?? []) stack.push(child);
  }
}`,
    },
  },

  examples: [
    {
      id: "rec-trace",
      title: "Watching recursion wind and unwind",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function factorial(n, depth = 0) {
  const indent = "  ".repeat(depth);
  console.log(\`\${indent}factorial(\${n})\`);
  if (n <= 1) {
    console.log(\`\${indent}base case -> 1\`);
    return 1;
  }
  const result = n * factorial(n - 1, depth + 1);
  console.log(\`\${indent}returns \${result}\`);
  return result;
}

factorial(4);`,
      expectedOutput: `factorial(4)
  factorial(3)
    factorial(2)
      factorial(1)
      base case -> 1
    returns 2
  returns 6
returns 24`,
      explanation: "The indentation is the stack depth. All four frames exist at the same time when the base case is reached. Each multiplication happens on the way back up, as frames are popped in reverse order. Every frame has its own `n` and `result`.",
    },
    {
      id: "rec-tree",
      title: "Recursing over a nested folder structure",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const project = {
  name: "src",
  children: [
    { name: "index.js", size: 120 },
    {
      name: "components",
      children: [
        { name: "Button.jsx", size: 300 },
        { name: "Modal.jsx", size: 800 },
        { name: "icons", children: [{ name: "close.svg", size: 50 }] },
      ],
    },
    { name: "empty", children: [] },
  ],
};

function totalSize(node) {
  if (!node.children) return node.size; // base case: a file
  return node.children.reduce((sum, child) => sum + totalSize(child), 0);
}

function listFiles(node, path = "") {
  const here = path ? \`\${path}/\${node.name}\` : node.name;
  if (!node.children) return [here];
  return node.children.flatMap((child) => listFiles(child, here));
}

console.log(totalSize(project));
console.log(listFiles(project));`,
      expectedOutput: `1270
[ 'src/index.js', 'src/components/Button.jsx', 'src/components/Modal.jsx', 'src/components/icons/close.svg' ]`,
      explanation: "The code mirrors the data: a file is a base case, a folder is the sum (or concatenation) of its children's results. The empty folder needs no special handling, because reducing an empty array returns the initial value `0` and `flatMap` over it returns `[]`. The recursion depth equals the folder nesting depth, not the number of files.",
    },
    {
      id: "rec-memo",
      title: "Memoisation turns exponential into linear",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `let naiveCalls = 0;
function fibNaive(n) {
  naiveCalls++;
  return n < 2 ? n : fibNaive(n - 1) + fibNaive(n - 2);
}

let memoCalls = 0;
function fibMemo(n, cache = new Map()) {
  memoCalls++;
  if (n < 2) return n;
  if (cache.has(n)) return cache.get(n);
  const value = fibMemo(n - 1, cache) + fibMemo(n - 2, cache);
  cache.set(n, value);
  return value;
}

console.log(fibNaive(25), "calls:", naiveCalls);
console.log(fibMemo(25), "calls:", memoCalls);
console.log(fibMemo(50));`,
      expectedOutput: `75025 calls: 242785
75025 calls: 49
12586269025`,
      explanation: "The naive version solves `fib(23)` twice, `fib(22)` three times and so on, so the call count explodes. Passing one shared `Map` down the recursion means each `n` is computed once: 49 calls instead of 242,785. `fibMemo(50)` returns instantly, whereas `fibNaive(50)` would need about 40 billion calls. Note the default parameter creates a fresh cache only for the top-level call.",
    },
    {
      id: "rec-overflow-iterative",
      title: "When recursion overflows: switching to an explicit stack",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// A linked chain 100,000 levels deep (think: a long reply thread)
let chain = { value: 0, next: null };
for (let i = 1; i < 100_000; i++) chain = { value: i, next: chain };

function sumRecursive(node) {
  if (node === null) return 0;
  return node.value + sumRecursive(node.next);
}

function sumIterative(node) {
  let total = 0;
  while (node !== null) {
    total += node.value;
    node = node.next;
  }
  return total;
}

try {
  sumRecursive(chain);
} catch (error) {
  console.log("recursive:", error.name);
}
console.log("iterative:", sumIterative(chain));`,
      expectedOutput: `recursive: RangeError
iterative: 4999950000`,
      explanation: "The recursive version needs one frame per node; 100,000 frames exceed V8's stack limit. Writing it in tail-call form would not help in Chrome or Node.js, because V8 does not implement proper tail calls. The loop keeps a single frame and finishes easily. Use recursion when depth is bounded; use loops (or an explicit stack array) when depth depends on data size.",
    },
    {
      id: "rec-comments",
      title: "Real-world: rendering a nested comment thread",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const comments = [
  { id: 1, parentId: null, author: "ada", text: "Great article" },
  { id: 2, parentId: 1, author: "linus", text: "Agreed" },
  { id: 3, parentId: 2, author: "ada", text: "Thanks!" },
  { id: 4, parentId: null, author: "grace", text: "One question..." },
  { id: 5, parentId: 1, author: "grace", text: "Same here" },
];

// 1. Build an index of children once (flat API data → tree): O(n)
const childrenOf = new Map();
for (const c of comments) {
  if (!childrenOf.has(c.parentId)) childrenOf.set(c.parentId, []);
  childrenOf.get(c.parentId).push(c);
}

// 2. Recursively render, with a depth guard for malicious or cyclic data
function renderThread(parentId = null, depth = 0, maxDepth = 50) {
  if (depth > maxDepth) return ["  ".repeat(depth) + "…"];
  const replies = childrenOf.get(parentId) ?? [];
  return replies.flatMap((c) => [
    \`\${"  ".repeat(depth)}\${c.author}: \${c.text}\`,
    ...renderThread(c.id, depth + 1, maxDepth),
  ]);
}

console.log(renderThread().join("\\n"));`,
      expectedOutput: `ada: Great article
  linus: Agreed
    ada: Thanks!
  grace: Same here
grace: One question...`,
      explanation: "APIs usually return comments as a flat list with `parentId`. Building a `Map` of children first avoids scanning the whole list at every level (which would be O(n²)). The renderer recurses per reply, which matches how a React `<Comment>` component renders its own `<Comment>` children. The `maxDepth` guard protects against corrupted data with cycles or abusive nesting.",
    },
  ],

  visualization: {
    id: "js-call-stack",
    caption: "Step through `factorial(4)`: watch a new frame with its own `n` pushed for each recursive call, the base case return, and the frames popping one by one as each multiplication completes.",
  },

  internals: `### Frames and stack limits

Each recursive call creates a new execution context (Module 5) and a machine stack frame containing the return address, saved registers, arguments and locals that could not be kept in registers. V8's default stack size is about 984 KB on 64-bit systems (\`node --stack-size\` can change it, at the risk of crashing the process with a native stack overflow). A minimal function fits roughly 10,000 frames; a function with many locals or arguments fits fewer. Browsers differ, so never design around an exact number.

### Proper tail calls (PTC)

ES2015 requires that a call in tail position (\`return f(x)\`) in strict mode reuse the current frame. JavaScriptCore (Safari) ships it. V8 implemented it behind a flag and then removed it, and SpiderMonkey never shipped it: implementers argued that disappearing frames break stack traces and DevTools, and that it can slow down normal code. An alternative "syntactic tail calls" proposal was abandoned. Practical consequence: **treat JavaScript as having no tail-call optimisation**.

### Optimising recursive functions

The JIT can optimise recursive functions like any others, and V8 can inline a bounded number of recursive calls. Memoisation trades memory (one cache entry per subproblem) for time. A trampoline (returning a thunk that a loop keeps calling) emulates tail calls at the cost of extra allocations; an explicit stack array is usually clearer and faster.`,

  mistakes: [
    {
      title: "Base case that can be skipped",
      explanation: "If the input can jump past the base case (negative numbers, fractions, odd step sizes), recursion never stops.",
      wrong: { language: "javascript", code: `function countdown(n) {\n  if (n === 0) return;\n  countdown(n - 2); // countdown(5) goes 5, 3, 1, -1, -3, ... forever\n}` },
      right: { language: "javascript", code: `function countdown(n) {\n  if (n <= 0) return;\n  countdown(n - 2);\n}` },
    },
    {
      title: "Forgetting to return the recursive result",
      explanation: "Calling recursively without `return` discards the value; the outer call returns `undefined`.",
      wrong: { language: "javascript", code: `function findById(node, id) {\n  if (node.id === id) return node;\n  for (const child of node.children) findById(child, id); // result lost\n}` },
      right: { language: "javascript", code: `function findById(node, id) {\n  if (node.id === id) return node;\n  for (const child of node.children) {\n    const found = findById(child, id);\n    if (found) return found;\n  }\n  return null;\n}` },
    },
    {
      title: "Recursing over long linear data",
      explanation: "Recursion over each element of a large array or long linked list overflows the stack, and slicing arrays at each step is O(n²). Use a loop.",
      wrong: { language: "javascript", code: `const sum = (arr) => (arr.length ? arr[0] + sum(arr.slice(1)) : 0);\nsum(bigArray); // RangeError for ~10k+ items, and O(n²) copying` },
      right: { language: "javascript", code: `const sum = (arr) => arr.reduce((total, n) => total + n, 0);` },
    },
    {
      title: "Relying on tail-call optimisation",
      explanation: "Rewriting in tail-call form does not prevent stack overflow in Chrome, Node.js or Firefox. Only Safari implements proper tail calls.",
    },
  ],

  bestPractices: [
    "Write and test the base case(s) first, including invalid input.",
    "Use recursion for naturally recursive, bounded-depth data (trees, nested JSON, ASTs); use loops for long linear sequences.",
    "Add a depth limit when recursing over untrusted or user-generated data to avoid stack exhaustion and cycles.",
    "Memoise recursive functions with overlapping subproblems, passing the cache down or wrapping the function.",
    "Avoid `slice`/spread copies at every level; pass indices or accumulators instead.",
  ],

  interview: [
    {
      question: "What are the two essential parts of a recursive function, and what happens if one is missing?",
      answer: "A base case that returns without recursing and a recursive case that calls the function on a smaller input. Without a reachable base case, frames accumulate until the engine throws `RangeError: Maximum call stack size exceeded`.",
      level: "beginner",
    },
    {
      question: "Does JavaScript support tail-call optimisation?",
      answer: "The ES2015 specification requires proper tail calls in strict mode, but only JavaScriptCore (Safari) implements them. V8 and SpiderMonkey do not, citing debugging (lost stack frames) and performance concerns. In practice you must assume no TCO and convert deep recursion to iteration.",
      level: "intermediate",
    },
    {
      question: "How would you convert a recursive tree traversal into an iterative one?",
      answer: "Replace the call stack with an explicit array: push the root, then loop while the array is not empty, popping a node, processing it and pushing its children (in reverse order to preserve left-to-right depth-first order). Use a queue (shift) instead for breadth-first order. The array lives on the heap, so depth is limited only by memory.",
      level: "intermediate",
    },
    {
      question: "What is the time complexity of naive recursive Fibonacci, and how does memoisation change it?",
      answer: "Naive Fibonacci is O(φⁿ) ≈ O(1.6ⁿ) because it recomputes overlapping subproblems. Memoising each `fib(k)` makes it O(n) time and O(n) space; an iterative two-variable version is O(n) time and O(1) space.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "rec-ex-sum-nested",
      title: "Sum a nested array",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write a recursive function `sumNested(value)` that sums every number in an arbitrarily nested array, e.g. `[1, [2, [3, 4]], 5]` → `15`. Non-number, non-array values (strings, `null`) are ignored. Do not use `Array.prototype.flat`.",
      requirements: ["Use recursion for nested arrays", "Ignore values that are neither numbers nor arrays", "Do not use `flat`"],
      input: "sumNested([1, [2, [3, 4]], 5])",
      expectedOutput: "15",
      starter: `function sumNested(value) {
  let total = 0;
  for (const item of value) {
    total += item;
  }
  return total;
}
`,
      hints: [
        "Base cases: a number returns itself; anything that is not an array returns 0.",
        "Recursive case: `value.reduce((sum, item) => sum + sumNested(item), 0)`.",
      ],
      tests: [
        { description: "nested numbers", call: "sumNested([1, [2, [3, 4]], 5])", expected: 15 },
        { description: "empty arrays", call: "sumNested([[], [[]], []])", expected: 0 },
        { description: "ignores non-numbers", call: `sumNested([1, "2", null, [3, ["x", 4]]])`, expected: 8 },
        { description: "deeply nested single value", call: "sumNested([[[[[[[[[[42]]]]]]]]]])", expected: 42, hidden: true },
        { description: "plain number input", call: "sumNested(7)", expected: 7, hidden: true },
      ],
      solution: `function sumNested(value) {
  if (typeof value === "number") return value;   // base case
  if (!Array.isArray(value)) return 0;           // base case: ignore
  return value.reduce((sum, item) => sum + sumNested(item), 0);
}`,
      explanation: "The function handles one level and delegates nested arrays to itself. Numbers and non-arrays are the base cases. Empty arrays reduce to the initial `0`. The starter fails because `+=` on an array concatenates strings instead of recursing.",
    },
    {
      kind: "code",
      id: "rec-ex-paths",
      title: "Collect all leaf paths of an object",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `leafPaths(obj)` that returns the dotted paths of every **leaf** value in a nested plain object, in key order. A leaf is any value that is not a non-null plain object (arrays count as leaves). For example `{ a: 1, b: { c: 2, d: { e: 3 } } }` → `[\"a\", \"b.c\", \"b.d.e\"]`. An empty nested object produces no paths.",
      requirements: ["Recurse into nested objects", "Treat arrays, null and primitives as leaves", "Join path segments with dots"],
      input: "leafPaths({ a: 1, b: { c: 2, d: { e: 3 } } })",
      expectedOutput: `["a", "b.c", "b.d.e"]`,
      starter: `function leafPaths(obj) {
  return Object.keys(obj);
}
`,
      hints: [
        "Use a helper `walk(value, prefix)` or give `leafPaths` a second parameter `prefix = \"\"`.",
        "For each `[key, value]` in `Object.entries(obj)`, build `path = prefix ? prefix + \".\" + key : key`.",
        "If `value` is a non-null object and not an array, recurse; otherwise the path is a leaf.",
      ],
      tests: [
        { description: "nested object", call: "leafPaths({ a: 1, b: { c: 2, d: { e: 3 } } })", expected: ["a", "b.c", "b.d.e"] },
        { description: "arrays and null are leaves", call: "leafPaths({ tags: [1, 2], owner: null, meta: { ok: true } })", expected: ["tags", "owner", "meta.ok"] },
        { description: "empty object", call: "leafPaths({})", expected: [] },
        { description: "empty nested objects produce nothing", call: "leafPaths({ a: {}, b: { c: {} }, d: 0 })", expected: ["d"], hidden: true },
        { description: "deep path", call: "leafPaths({ x: { y: { z: { w: \"deep\" } } } })", expected: ["x.y.z.w"], hidden: true },
      ],
      solution: `function leafPaths(obj, prefix = "") {
  return Object.entries(obj).flatMap(([key, value]) => {
    const path = prefix ? prefix + "." + key : key;
    const isBranch = value !== null && typeof value === "object" && !Array.isArray(value);
    return isBranch ? leafPaths(value, path) : [path];
  });
}`,
      explanation: "Each call handles one object level and passes the accumulated path down. Leaves return a one-element array; branches return whatever their recursive call returns, and `flatMap` merges the results in key order. Empty objects yield `[]` from `Object.entries`, so they disappear naturally. This is the core of tools that flatten config files or build form field names.",
    },
    {
      kind: "code",
      id: "rec-ex-max-depth",
      title: "Tree depth without stack overflow",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `maxDepth(root)` that returns the depth of a tree where each node is `{ children: [...] }` (`children` may be missing). A single node has depth 1; `null` has depth 0. The function must work for trees **100,000 levels deep**, so it must not use recursion: use an explicit stack of `[node, depth]` pairs.",
      requirements: ["No recursion (use a loop and an array as a stack)", "Missing `children` means a leaf", "`maxDepth(null)` is 0", "Handles extremely deep trees"],
      input: "maxDepth({ children: [{}, { children: [{}] }] })",
      expectedOutput: "3",
      starter: `function maxDepth(root) {
  if (!root) return 0;
  const childDepths = (root.children ?? []).map(maxDepth);
  return 1 + Math.max(0, ...childDepths);
}
`,
      hints: [
        "Start with `const stack = [[root, 1]]` and `let best = 0`.",
        "Loop while the stack is not empty: pop `[node, depth]`, update `best`, and push `[child, depth + 1]` for each child.",
        "The starter works for small trees but overflows the call stack on the deep test.",
      ],
      tests: [
        { description: "small tree", call: "maxDepth({ children: [{}, { children: [{}] }] })", expected: 3 },
        { description: "single node", call: "maxDepth({})", expected: 1 },
        { description: "null root", call: "maxDepth(null)", expected: 0 },
        { description: "wide tree", call: "maxDepth({ children: Array.from({ length: 1000 }, () => ({ children: [{}] })) })", expected: 3, hidden: true },
        { description: "100,000 levels deep", call: "(() => { let node = {}; for (let i = 1; i < 100000; i++) node = { children: [node] }; return maxDepth(node); })()", expected: 100000, hidden: true },
      ],
      solution: `function maxDepth(root) {
  if (!root) return 0;
  let best = 0;
  const stack = [[root, 1]];
  while (stack.length > 0) {
    const [node, depth] = stack.pop();
    if (depth > best) best = depth;
    for (const child of node.children ?? []) {
      stack.push([child, depth + 1]);
    }
  }
  return best;
}`,
      explanation: "The array replaces the call stack: each entry records a node and the depth at which it was found. Because the array lives on the heap, it can grow to 100,000 entries where the call stack (about 10,000 frames in V8) cannot. The recursive starter is correct but throws `RangeError` on the deep test, which is exactly the trade-off between recursion's clarity and iteration's robustness.",
    },
  ],

  quiz: [
    {
      id: "rec-q-output",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this log?",
      code: { language: "javascript", code: `function f(n) {\n  if (n === 0) return "";\n  return f(n - 1) + n;\n}\nconsole.log(f(3));` },
      options: ["321", "123", "6", "0123"],
      answer: 1,
      optionNotes: ["The recursive call happens *before* `n` is appended, so smaller numbers come first.", null, "The `+` concatenates onto a string, not adds.", "The base case returns an empty string, not \"0\"."],
      explanation: "`f(3)` = `f(2) + 3` = `(f(1) + 2) + 3` = `((\"\" + 1) + 2) + 3` = \"123\". Work after the recursive call happens while unwinding.",
    },
    {
      id: "rec-q-overflow",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`halve(10)` throws `RangeError: Maximum call stack size exceeded`. Why?",
      code: { language: "javascript", code: `function halve(n) {\n  if (n === 1) return 0;\n  return 1 + halve(n / 2);\n}` },
      options: ["Division is not allowed in recursion", "10 / 2 / 2 = 2.5, so n never equals 1 exactly", "The function has no return statement", "The stack limit is lower than 4"],
      answer: 1,
      explanation: "10 → 5 → 2.5 → 1.25 → 0.625 → … never hits exactly 1. Use `n <= 1` as the base case (or `Math.floor`).",
    },
    {
      id: "rec-q-tco",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Writing a recursive function in tail-call form (`return go(n - 1, acc)`) prevents stack overflow in Node.js.",
      answer: false,
      explanation: "V8 does not implement proper tail calls, so every call still adds a frame. Only Safari's JavaScriptCore implements them.",
    },
    {
      id: "rec-q-depth",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "A recursive function visits every node of a **balanced** binary tree with 1,000,000 nodes. Roughly how many frames are on the stack at most?",
      options: ["About 20", "About 1,000", "About 500,000", "About 1,000,000"],
      answer: 0,
      explanation: "Stack usage equals the recursion depth, which for a balanced binary tree is about log₂(1,000,000) ≈ 20. Frames are popped as each subtree finishes, so total calls do not accumulate.",
    },
    {
      id: "rec-q-memo",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Memoisation helps a recursive function when… (Select all that apply)",
      options: ["The same subproblems are solved repeatedly", "The function is pure", "The recursion is too deep and overflows", "Results can be keyed by the arguments"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Memoisation reduces repeated work, not recursion depth.", null],
      explanation: "Memoisation caches results by argument, which pays off with overlapping subproblems and is only correct for pure functions. It does not reduce the maximum stack depth of the first computation.",
    },
    {
      id: "rec-q-name",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "The condition that stops a recursive function from calling itself again is called the ____ case.",
      accepted: ["base", "base case"],
      explanation: "The base case returns a result directly. Without a reachable base case, recursion never terminates.",
    },
  ],

  recap: [
    "Recursion = base case (answer directly) + recursive case (smaller input, combine result).",
    "Each call pushes a frame; memory grows with recursion depth, not total calls.",
    "Recursion fits tree-shaped data: files, comments, JSON, ASTs, the DOM.",
    "Memoise pure recursive functions with overlapping subproblems to go from exponential to linear time.",
    "Only Safari implements proper tail calls; assume no TCO in JavaScript.",
    "For deep or data-dependent depth, use loops or an explicit stack array on the heap.",
  ],

  flashcards: [
    { id: "rec-fc-parts", kind: "definition", front: "The two parts of every recursive function", back: "A **base case** that returns directly and a **recursive case** that calls itself on a smaller input." },
    { id: "rec-fc-overflow", kind: "concept", front: "What limits recursion depth in JavaScript?", back: "The call stack size. Too many frames → `RangeError: Maximum call stack size exceeded` (around 10k frames in V8 for small functions)." },
    { id: "rec-fc-tco", kind: "interview", front: "Which engines implement proper tail calls?", back: "Only JavaScriptCore (Safari). V8 (Chrome, Node.js) and SpiderMonkey (Firefox) do not." },
    { id: "rec-fc-explicit", kind: "syntax", front: "Iterative depth-first walk skeleton", back: "`const stack = [root]; while (stack.length) { const n = stack.pop(); visit(n); stack.push(...(n.children ?? [])); }`" },
    { id: "rec-fc-return", kind: "mistake", front: "A recursive search returns `undefined` although it finds the node. Likely cause?", back: "The recursive call's result is not returned (`findById(child)` instead of `const found = findById(child); if (found) return found;`)." },
  ],

  references: [
    { label: "MDN: Recursion (glossary)", url: "https://developer.mozilla.org/en-US/docs/Glossary/Recursion" },
    { label: "MDN: Functions: recursion", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Functions#recursion" },
    { label: "MDN: Too much recursion / call stack exceeded", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Errors/Too_much_recursion" },
    { label: "WebKit blog: ECMAScript 6 proper tail calls", url: "https://webkit.org/blog/6240/ecmascript-6-proper-tail-calls-in-webkit/" },
  ],
};

export default recursion;
