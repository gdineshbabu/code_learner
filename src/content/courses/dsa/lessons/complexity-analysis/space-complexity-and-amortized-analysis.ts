import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "space-complexity-and-amortized-analysis",
  title: "Space Complexity and Amortized Analysis",
  level: "beginner",
  minutes: 35,
  summary: "Measure the extra memory an algorithm needs, including the recursion stack, and understand why dynamic-array push is O(1) amortized.",
  objectives: [
    "Distinguish auxiliary space from input space",
    "Count the memory used by the recursion call stack",
    "Rewrite algorithms in place to use O(1) extra space",
    "Explain amortized O(1) using a growing dynamic array",
  ],
  keyConcepts: ["Auxiliary space", "In-place algorithm", "Recursion stack space", "Time-space trade-off", "Amortized analysis", "Geometric growth"],

  what: `**Space complexity** describes how much *extra* memory an algorithm needs as the input grows. Like time complexity, it is written in Big O: an algorithm that copies its input into a new array uses O(n) extra space; one that only keeps a few counters uses O(1).

**Amortized analysis** describes the average cost per operation over a long *sequence* of operations, even when a few individual operations are expensive. The classic example is \`array.push\`: occasionally it must copy every element into a bigger buffer, yet averaged over many pushes each one costs O(1).`,

  why: `Memory is a real limit. A Lambda function may have 128 MB; a browser tab that allocates a copy of a 50 MB dataset on every keystroke will stutter as the garbage collector works. Knowing the space cost tells you:

- whether an algorithm can process a large file at all, or must stream it;
- when trading memory for speed is worthwhile (a hash set turns O(n²) into O(n) at the cost of O(n) memory);
- why deep recursion crashes with a stack overflow while the equivalent loop does not.

Amortized reasoning explains why dynamic arrays, hash maps that resize and many queue designs are fast in practice despite occasional expensive steps.`,

  how: `To find space complexity, count memory that **grows with the input** and that the algorithm allocates itself:

1. **New data structures**: arrays, maps, sets, strings built from the input.
2. **Recursion depth**: each active call holds a stack frame, so recursion d levels deep uses O(d) stack space even if it allocates nothing else.
3. **Copies made by built-ins**: \`slice\`, spread, \`concat\`, \`split\`, \`map\` and \`filter\` all allocate new arrays.

The input itself is usually not counted: we report **auxiliary space**. An algorithm that uses O(1) auxiliary space and modifies its input directly is called **in place**.

For amortized cost, add up the total work of n operations and divide by n. If n pushes cost at most 3n element copies in total, each push is O(1) amortized.`,

  subtopics: [
    {
      title: "Auxiliary space vs total space",
      body: `**Total space** includes the input; **auxiliary space** is only the extra memory. Summing an array is O(n) total but O(1) auxiliary. When someone asks for "space complexity" in an interview they almost always mean auxiliary space; say so explicitly to avoid confusion.

The output can also matter: returning a new sorted array requires O(n) memory for the result. Many people do not count required output; state your convention.`,
    },
    {
      title: "Recursion uses stack space",
      body: `A recursive function that calls itself n levels deep keeps n frames alive at once. Each frame stores parameters, locals and a return address. So a recursive sum of an array is O(n) space even though it creates no arrays, and it overflows the stack (around 10,000 frames in many engines) on large inputs.

Balanced divide-and-conquer recursion (merge sort, binary search) only goes O(log n) deep, so its stack cost is small. JavaScript engines do not reliably perform tail-call optimisation (only Safari implements it), so convert deep linear recursion to a loop.`,
      code: {
        language: "javascript",
        code: `function sumRec(arr, i = 0) {       // O(n) stack frames
  if (i === arr.length) return 0;
  return arr[i] + sumRec(arr, i + 1);
}
function sumLoop(arr) {             // O(1) extra space
  let total = 0;
  for (const x of arr) total += x;
  return total;
}`,
      },
    },
    {
      title: "Time-space trade-offs",
      body: `Many optimisations spend memory to save time: caching results (memoisation), building a hash set for O(1) lookups, precomputing prefix sums. The reverse also happens: sorting in place to avoid a hash set saves memory but costs O(n log n) time.

Choose based on constraints. If n is 10⁷ integers, a \`Set\` of all of them may use hundreds of megabytes in V8; a sort-based approach on a typed array may be the only option that fits.`,
    },
    {
      title: "Amortized O(1): the doubling dynamic array",
      body: `A dynamic array keeps a fixed-capacity buffer. When it fills up, it allocates a buffer **twice as large** and copies everything across. That copy is O(n), but it happens only at sizes 1, 2, 4, 8, … The total copying for n pushes is 1 + 2 + 4 + … + n/2 + n < 2n, so n pushes cost O(n) in total, which is **O(1) amortized per push**.

Growth must be **geometric** (multiply by a factor > 1). Growing by a constant (+10 slots) makes the total copying quadratic.`,
    },
  ],

  syntax: {
    body: "Annotate both resources. A good complexity statement names the variables and gives time and auxiliary space separately.",
    code: {
      language: "javascript",
      code: `/**
 * Returns a new array without duplicates, keeping first occurrences.
 * Time:  O(n)  - one pass, O(1) average Set operations
 * Space: O(n)  - the Set and the result array (auxiliary)
 */
function dedupe(items) {
  const seen = new Set();
  return items.filter((x) => (seen.has(x) ? false : (seen.add(x), true)));
}`,
    },
  },

  examples: [
    {
      id: "in-place-vs-copy",
      title: "In-place reversal vs copying",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function reversedCopy(arr) {
  const out = [];                           // O(n) extra space
  for (let i = arr.length - 1; i >= 0; i--) out.push(arr[i]);
  return out;
}

function reverseInPlace(arr) {
  let left = 0;
  let right = arr.length - 1;               // O(1) extra space
  while (left < right) {
    [arr[left], arr[right]] = [arr[right], arr[left]];
    left++;
    right--;
  }
  return arr;
}

const a = [1, 2, 3, 4];
console.log(reversedCopy(a), a);
console.log(reverseInPlace(a), a);`,
      expectedOutput: `[ 4, 3, 2, 1 ] [ 1, 2, 3, 4 ]
[ 4, 3, 2, 1 ] [ 4, 3, 2, 1 ]`,
      explanation: "Both are O(n) time. The copy leaves the input untouched but allocates n new slots. The in-place version swaps from both ends with two indices, using O(1) extra memory but **mutating** the caller's array, which is why it must be documented.",
    },
    {
      id: "stack-depth",
      title: "Recursion depth is memory",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function sumRec(arr, i = 0) {
  if (i === arr.length) return 0;
  return arr[i] + sumRec(arr, i + 1);
}

const small = Array.from({ length: 1000 }, () => 1);
const huge = Array.from({ length: 1000000 }, () => 1);

console.log(sumRec(small));
try {
  sumRec(huge);
} catch (e) {
  console.log(e.name + ": the call stack ran out of space");
}
let total = 0;
for (const x of huge) total += x;
console.log(total);`,
      expectedOutput: `1000
RangeError: the call stack ran out of space
1000000`,
      explanation: "The recursive sum holds one frame per element, so a million elements exceed the engine's stack limit. The loop computes the same total with O(1) extra space. Stack memory is much smaller than heap memory, so O(n) recursion depth is a practical hazard, not just a theoretical cost.",
    },
    {
      id: "amortized-push",
      title: "Counting copies in a doubling array",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function simulate(n, grow) {
  let capacity = 1;
  let size = 0;
  let copies = 0;
  for (let i = 0; i < n; i++) {
    if (size === capacity) {
      copies += size;          // move every element to the new buffer
      capacity = grow(capacity);
    }
    size++;
  }
  return copies;
}

for (const n of [1000, 10000, 100000]) {
  const doubling = simulate(n, (c) => c * 2);
  const plusTen = simulate(n, (c) => c + 10);
  console.log(n, doubling, (doubling / n).toFixed(2), plusTen);
}`,
      expectedOutput: `1000 1023 1.02 49600
10000 16383 1.64 4996000
100000 131071 1.31 499960000`,
      explanation: "With doubling, the total copies stay below 2n, so the average copies per push is a small constant: O(1) amortized. Growing by a fixed 10 slots makes copies grow quadratically (about n²/20). Real engines grow arrays geometrically for exactly this reason (V8 uses roughly 1.5× plus a small constant).",
    },
    {
      id: "streaming",
      title: "Real-world: streaming statistics in O(1) space",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Process log lines one at a time instead of collecting them all.
function* readLines() {
  const lines = ["200 12ms", "500 340ms", "200 8ms", "404 3ms", "200 15ms"];
  for (const line of lines) yield line; // imagine a huge file here
}

const stats = { count: 0, errors: 0, maxMs: 0, totalMs: 0 };
for (const line of readLines()) {
  const [status, ms] = line.split(" ");
  const duration = parseInt(ms, 10);
  stats.count++;
  if (status.startsWith("5")) stats.errors++;
  stats.maxMs = Math.max(stats.maxMs, duration);
  stats.totalMs += duration;
}
console.log(stats.count, stats.errors, stats.maxMs, stats.totalMs / stats.count);`,
      expectedOutput: "5 1 340 75.6",
      explanation: "Keeping only running aggregates means memory does not grow with the number of lines, so the same code handles a 20 GB log file. Node.js streams and async iterators apply this idea to files and network data.",
    },
  ],

  internals: `### Where memory lives in a JavaScript engine

- **Stack**: one frame per active call with parameters, locals and the return address. Fast, small (typically about 1 MB in V8), freed automatically when the function returns.
- **Heap**: objects, arrays, strings and closures. Managed by the garbage collector. V8's generational GC quickly collects short-lived objects but large, long-lived allocations cost time to trace and copy.

### How V8 grows arrays

A JavaScript array is backed by a contiguous *elements store*. When \`push\` runs out of capacity, V8 allocates a new store of roughly \`old + old/2 + 16\` slots and copies the elements: geometric growth, hence amortized O(1). Popping does not shrink immediately; stores are trimmed later. Packed arrays of small integers (SMIs) or doubles are stored unboxed; mixing types can force a slower, generic representation.

### Amortized vs average

*Average-case* complexity averages over possible **inputs** (e.g. hash map lookups assuming a good hash function). *Amortized* complexity averages over a **sequence of operations** on the same structure and is a worst-case guarantee for that sequence: no input can make n pushes cost more than O(n) total.`,

  mistakes: [
    {
      title: "Forgetting the recursion stack when stating space",
      explanation: "A recursive DFS or recursive list traversal that allocates nothing still uses O(depth) memory. On a degenerate tree or long list, depth is n.",
    },
    {
      title: "Using slice/spread inside recursion",
      explanation: "Passing `arr.slice(1)` to each recursive call copies the array at every level: O(n²) time and memory. Pass an index instead.",
      wrong: { language: "javascript", code: `function sum(arr) {\n  if (arr.length === 0) return 0;\n  return arr[0] + sum(arr.slice(1)); // copies n-1, n-2, ... elements\n}` },
      right: { language: "javascript", code: `function sum(arr, i = 0) {\n  if (i === arr.length) return 0;\n  return arr[i] + sum(arr, i + 1); // no copies\n}` },
    },
    {
      title: "Mutating an input the caller still needs",
      explanation: "In-place algorithms save memory but change the argument. `arr.sort()` and `arr.reverse()` mutate; `toSorted()` and `toReversed()` (ES2023) return copies. Document mutation or copy defensively at API boundaries.",
      wrong: { language: "javascript", code: `function median(values) {\n  values.sort((a, b) => a - b); // caller's array is now reordered\n  return values[values.length >> 1];\n}` },
      right: { language: "javascript", code: `function median(values) {\n  const sorted = values.toSorted((a, b) => a - b);\n  return sorted[sorted.length >> 1];\n}` },
    },
  ],

  bestPractices: [
    "Always state space alongside time, and say whether you count the output and the input.",
    "Prefer indices over `slice`/spread when recursing or iterating over sub-arrays.",
    "Convert recursion that can be O(n) deep into an explicit loop or stack in production code.",
    "Stream large data (generators, Node.js streams) instead of loading everything into memory.",
    "Grow buffers geometrically (×1.5 or ×2) when you implement your own dynamic structures.",
  ],

  interview: [
    {
      question: "What is the space complexity of a recursive binary search? Of an iterative one?",
      answer: "Recursive: O(log n), because the recursion goes log n levels deep and each level holds a frame. Iterative: O(1), since it only keeps `lo`, `hi` and `mid`. Both are O(log n) time.",
      level: "beginner",
    },
    {
      question: "Explain why `push` on a dynamic array is O(1) amortized even though resizing is O(n).",
      answer: "Capacity doubles on each resize, so resizes happen at sizes 1, 2, 4, …, n. Total copy work is 1 + 2 + … + n < 2n. Spread across n pushes, that is fewer than 2 copies per push plus the O(1) write: constant amortized. If the array grew by a constant amount instead, total work would be O(n²).",
      level: "intermediate",
    },
    {
      question: "When would you choose an O(n log n)-time, O(1)-space algorithm over an O(n)-time, O(n)-space one?",
      answer: "When memory is the binding constraint: embedded devices, very large inputs that barely fit in RAM, serverless functions with small memory limits, or when the extra allocation would trigger expensive garbage collection in a hot path. Also when n is small enough that log n is a negligible factor.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "sp-reverse-in-place",
      title: "Reverse an array in place",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`reverseInPlace(arr)\` that reverses the array **in place** using O(1) extra space, and returns the same array object. Do not use \`arr.reverse()\`, \`slice\`, spread or a second array.

**Constraints**
- 0 ≤ arr.length ≤ 10⁵

**Example:** \`reverseInPlace([1, 2, 3])\` → \`[3, 2, 1]\`.`,
      requirements: ["Mutate and return the same array", "O(1) extra space", "Do not call `reverse`"],
      input: "reverseInPlace([1, 2, 3])",
      expectedOutput: "[3, 2, 1]",
      starter: `function reverseInPlace(arr) {
  // Swap elements from both ends.
}
`,
      hints: [
        "Use two indices: one at the start and one at the end.",
        "Swap `arr[left]` and `arr[right]`, then move them towards each other.",
        "Stop when `left >= right`; the middle element of an odd-length array stays put.",
      ],
      tests: [
        { description: "odd length", call: "reverseInPlace([1, 2, 3])", expected: [3, 2, 1] },
        { description: "even length", call: "reverseInPlace(['a', 'b', 'c', 'd'])", expected: ["d", "c", "b", "a"] },
        { description: "returns the same object", call: "(() => { const a = [1, 2]; return reverseInPlace(a) === a && a[0] === 2; })()", expected: true },
        { description: "empty array", call: "reverseInPlace([])", expected: [], hidden: true },
        { description: "does not call Array.prototype.reverse", call: "(() => { const orig = Array.prototype.reverse; let used = false; Array.prototype.reverse = function () { used = true; return orig.call(this); }; reverseInPlace([1, 2, 3, 4, 5]); Array.prototype.reverse = orig; return used; })()", expected: false, hidden: true },
      ],
      solution: `function reverseInPlace(arr) {
  let left = 0;
  let right = arr.length - 1;
  while (left < right) {
    const tmp = arr[left];
    arr[left] = arr[right];
    arr[right] = tmp;
    left++;
    right--;
  }
  return arr;
}`,
      explanation: "Each swap fixes two positions, so the loop runs n/2 times. Only two indices and one temporary are allocated. **Time:** O(n). **Space:** O(1) auxiliary.",
    },
    {
      kind: "code",
      id: "sp-dynamic-array",
      title: "Build a dynamic array with geometric growth",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement a class \`DynamicArray\` backed by a **fixed-size** buffer (\`new Array(capacity)\`) that doubles when full.

- \`constructor()\` starts with \`capacity = 1\`, \`length = 0\`, \`copies = 0\`.
- \`push(value)\`: if full, allocate a buffer of twice the capacity, copy every element (add 1 to \`copies\` per element moved), then store the value.
- \`get(index)\`: return the element, or \`undefined\` if out of range.
- \`pop()\`: remove and return the last element (\`undefined\` when empty). Do not shrink.
- \`toArray()\`: return a plain array of the current elements.

Expose \`length\`, \`capacity\` and \`copies\` as properties.

**Constraints:** up to 10⁵ pushes per test. **Example:** after pushing 5 values, \`capacity\` is 8 and \`copies\` is 7 (1 + 2 + 4).`,
      requirements: ["Use a fixed-size buffer and copy on growth", "Double the capacity when full", "Track `copies`, `length` and `capacity`"],
      input: "const d = new DynamicArray(); [1,2,3,4,5].forEach(x => d.push(x)); [d.capacity, d.copies]",
      expectedOutput: "[8, 7]",
      starter: `class DynamicArray {
  constructor() {
    this.capacity = 1;
    this.length = 0;
    this.copies = 0;
    this.buffer = new Array(1);
  }
  push(value) {}
  get(index) {}
  pop() {}
  toArray() {
    return [];
  }
}
`,
      hints: [
        "In `push`, check `this.length === this.capacity` before writing.",
        "To grow: create `new Array(this.capacity * 2)`, copy indices 0..length-1, increment `copies` for each, then swap buffers.",
        "`pop` should decrement `length`, read the value, and clear the slot so the garbage collector can reclaim it.",
      ],
      tests: [
        { description: "capacity and copies after 5 pushes", call: "(() => { const d = new DynamicArray(); [1, 2, 3, 4, 5].forEach((x) => d.push(x)); return [d.length, d.capacity, d.copies]; })()", expected: [5, 8, 7] },
        { description: "get and toArray", call: "(() => { const d = new DynamicArray(); d.push('a'); d.push('b'); d.push('c'); return [d.get(1), d.get(3) === undefined, d.toArray()]; })()", expected: ["b", true, ["a", "b", "c"]] },
        { description: "pop returns last and shrinks length", call: "(() => { const d = new DynamicArray(); d.push(1); d.push(2); return [d.pop(), d.pop(), d.pop() === undefined, d.length, d.capacity]; })()", expected: [2, 1, true, 0, 2] },
        { description: "copies stay below 2n for 100,000 pushes", call: "(() => { const d = new DynamicArray(); for (let i = 0; i < 100000; i++) d.push(i); return [d.capacity, d.copies, d.copies < 2 * 100000, d.get(99999)]; })()", expected: [131072, 131071, true, 99999], hidden: true },
        { description: "negative index is out of range", call: "(() => { const d = new DynamicArray(); d.push(7); return d.get(-1) === undefined; })()", expected: true, hidden: true },
      ],
      solution: `class DynamicArray {
  constructor() {
    this.capacity = 1;
    this.length = 0;
    this.copies = 0;
    this.buffer = new Array(1);
  }

  push(value) {
    if (this.length === this.capacity) this.grow();
    this.buffer[this.length] = value;
    this.length++;
  }

  grow() {
    const next = new Array(this.capacity * 2);
    for (let i = 0; i < this.length; i++) {
      next[i] = this.buffer[i];
      this.copies++;
    }
    this.buffer = next;
    this.capacity *= 2;
  }

  get(index) {
    if (index < 0 || index >= this.length) return undefined;
    return this.buffer[index];
  }

  pop() {
    if (this.length === 0) return undefined;
    this.length--;
    const value = this.buffer[this.length];
    this.buffer[this.length] = undefined; // release the reference
    return value;
  }

  toArray() {
    const out = [];
    for (let i = 0; i < this.length; i++) out.push(this.buffer[i]);
    return out;
  }
}`,
      explanation: "Resizes happen when length reaches 1, 2, 4, …, so total copies for n pushes are 1 + 2 + … + 2^k < 2n (131,071 for 100,000 pushes). **Time:** `push` O(1) amortized (O(n) worst case for a single push), `get`/`pop` O(1), `toArray` O(n). **Space:** O(capacity) ≤ O(2n). Clearing the popped slot matters in garbage-collected languages: otherwise the buffer keeps a reference and the object can never be freed.",
    },
    {
      kind: "code",
      id: "sp-rotate",
      title: "Rotate an array in place by k",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`rotate(nums, k)\` that rotates the array to the **right** by \`k\` steps **in place** with O(1) extra space, and returns \`nums\`.

**Constraints**
- 0 ≤ nums.length ≤ 10⁵, 0 ≤ k ≤ 10⁹ (k may exceed the length)
- No second array, no \`slice\`/\`splice\`/spread/\`unshift\`.

**Example:** \`rotate([1, 2, 3, 4, 5, 6, 7], 3)\` → \`[5, 6, 7, 1, 2, 3, 4]\`.`,
      requirements: ["Rotate right by k", "Handle k larger than the length", "O(n) time and O(1) extra space"],
      input: "rotate([1, 2, 3, 4, 5, 6, 7], 3)",
      expectedOutput: "[5, 6, 7, 1, 2, 3, 4]",
      starter: `function rotate(nums, k) {
  // Rotating one step at a time is O(n·k): too slow for large k.
  return nums;
}
`,
      hints: [
        "Rotating by `k` is the same as rotating by `k % n`.",
        "Try reversing the whole array, then look at the first k and the last n-k elements.",
        "Reverse all, reverse the first k, reverse the rest. Write a helper `reverse(nums, i, j)` that swaps inwards.",
      ],
      tests: [
        { description: "example", call: "rotate([1, 2, 3, 4, 5, 6, 7], 3)", expected: [5, 6, 7, 1, 2, 3, 4] },
        { description: "k larger than length", call: "rotate([1, 2, 3], 4)", expected: [3, 1, 2] },
        { description: "k = 0 and k = n", call: "[rotate([1, 2], 0), rotate([1, 2], 2)]", expected: [[1, 2], [1, 2]] },
        { description: "empty array", call: "rotate([], 5)", expected: [], hidden: true },
        { description: "large array, huge k", call: "(() => { const a = Array.from({ length: 100000 }, (_, i) => i); rotate(a, 1000000007); return [a[0], a[1], a[99999]]; })()", expected: [99993, 99994, 99992], hidden: true },
        { description: "same object returned", call: "(() => { const a = [1, 2, 3]; return rotate(a, 1) === a; })()", expected: true, hidden: true },
      ],
      solution: `function rotate(nums, k) {
  const n = nums.length;
  if (n === 0) return nums;
  k %= n;
  reverse(nums, 0, n - 1); // [7,6,5,4,3,2,1]
  reverse(nums, 0, k - 1); // [5,6,7,4,3,2,1]
  reverse(nums, k, n - 1); // [5,6,7,1,2,3,4]
  return nums;
}

function reverse(nums, i, j) {
  while (i < j) {
    const tmp = nums[i];
    nums[i] = nums[j];
    nums[j] = tmp;
    i++;
    j--;
  }
}`,
      explanation: "Reversing the whole array moves the last k elements to the front, but in reverse order, and the first n-k to the back, also reversed. Reversing each part separately fixes the order. Reducing `k %= n` first handles huge k. **Time:** O(n), each element is swapped at most twice. **Space:** O(1). (1,000,000,007 mod 100,000 = 7, so element 0 moves to index 7 and index 0 holds 99,993.)",
    },
  ],

  quiz: [
    {
      id: "sp-q1",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the auxiliary space complexity of this function?",
      code: { language: "javascript", code: `function max(arr) {\n  let best = -Infinity;\n  for (const x of arr) if (x > best) best = x;\n  return best;\n}` },
      options: ["O(1)", "O(log n)", "O(n)", "O(n²)"],
      answer: 0,
      explanation: "It keeps a single variable regardless of the input size. The input itself is not counted in auxiliary space.",
    },
    {
      id: "sp-q2",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "A recursive function walks a linked list of n nodes, recursing once per node and allocating nothing. What is its space complexity?",
      options: ["O(1)", "O(log n)", "O(n)", "It depends on the garbage collector"],
      answer: 2,
      optionNotes: ["The frames themselves take memory.", "The depth is n, not log n.", null, "Stack frames are not garbage collected; they are popped on return."],
      explanation: "n nested calls are active at the deepest point, each holding a stack frame: O(n) space.",
    },
    {
      id: "sp-q3",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "If a dynamic array grows by a fixed 100 slots each time it fills up, `push` is still O(1) amortized.",
      answer: false,
      explanation: "Copies happen every 100 pushes and cost 100, 200, 300, …, summing to about n²/200: O(n) amortized per push. Only geometric growth gives O(1) amortized.",
    },
    {
      id: "sp-q4",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why is this function O(n²) in time and memory?",
      code: { language: "javascript", code: `function count(arr) {\n  if (arr.length === 0) return 0;\n  return 1 + count(arr.slice(1));\n}` },
      options: ["`arr.length` is O(n)", "`slice(1)` copies the remaining array at every level", "Adding 1 is O(n)", "It is actually O(n)"],
      answer: 1,
      explanation: "Each call copies n-1, n-2, … elements: about n²/2 copies in total. Passing an index avoids the copies.",
    },
    {
      id: "sp-q5",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "An algorithm that transforms its input using only O(1) extra memory is called an ____ algorithm (two words).",
      accepted: ["in place", "in-place"],
      explanation: "In-place algorithms modify the input directly instead of allocating a proportional amount of new memory.",
    },
  ],

  recap: [
    "Space complexity counts extra memory that grows with input; report auxiliary space and say so.",
    "Recursion depth costs stack memory: O(depth) even without allocations.",
    "`slice`, spread, `map`, `filter` and string concatenation allocate new memory.",
    "Amortized analysis averages the cost of a sequence of operations; doubling arrays give O(1) amortized push.",
    "Trade memory for time (hash sets, caches) or time for memory (in-place sorting) based on constraints.",
  ],

  flashcards: [
    { id: "sp-fc1", kind: "definition", front: "Auxiliary space", back: "Extra memory an algorithm allocates, excluding its input." },
    { id: "sp-fc2", kind: "concept", front: "Total copies for n pushes into a doubling array?", back: "Fewer than 2n, so each push is O(1) amortized." },
    { id: "sp-fc3", kind: "mistake", front: "Why avoid `arr.slice(1)` in recursion?", back: "It copies the array at every call: O(n²) time and memory. Pass an index instead." },
    { id: "sp-fc4", kind: "interview", front: "Amortized vs average-case?", back: "Amortized: average over a sequence of operations (a worst-case guarantee). Average-case: expectation over possible inputs." },
  ],

  references: [
    { label: "V8 blog: Elements kinds in V8", url: "https://v8.dev/blog/elements-kinds" },
    { label: "MDN: Memory management", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Memory_management" },
    { label: "Introduction to Algorithms (CLRS), Chapter 16: Amortized Analysis", url: "https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/" },
  ],
};

export default lesson;
