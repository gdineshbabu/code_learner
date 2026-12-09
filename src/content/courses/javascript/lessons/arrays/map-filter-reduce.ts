import type { Lesson } from "@/types/content";

const mapFilterReduce: Lesson = {
  slug: "map-filter-reduce",
  title: "map, filter, reduce and forEach: How Higher-Order Array Methods Work",
  level: "intermediate",
  minutes: 35,
  summary: "Transform, select and aggregate data with map, filter and reduce, understand exactly how the engine runs them, and know when forEach is the right tool.",
  objectives: [
    "Use map, filter and reduce to express transformations without manual loops",
    "Explain the callback arguments (element, index, array) and the return value of each method",
    "Describe the specification algorithm, including hole skipping and the length snapshot",
    "Implement map, filter and reduce yourself",
    "Choose between forEach, map and reduce, and avoid reduce when a simpler method is clearer",
  ],
  keyConcepts: ["Higher-order function", "Callback", "map", "filter", "reduce", "Accumulator", "Initial value", "forEach", "Method chaining", "Pure function"],

  what: `\`map\`, \`filter\`, \`reduce\` and \`forEach\` are **higher-order methods** on \`Array.prototype\`: each takes a function (a *callback*) and calls it once per element.

- **\`map(fn)\`** returns a **new array of the same length** containing \`fn(element)\` for each element. *Transform.*
- **\`filter(fn)\`** returns a **new array** containing only the elements for which \`fn\` returned a truthy value. *Select.*
- **\`reduce(fn, initial)\`** walks the array carrying an **accumulator** and returns a **single value** (a number, object, Map, even another array). *Aggregate.*
- **\`forEach(fn)\`** calls \`fn\` for each element and returns \`undefined\`. *Side effects only.*

None of them modify the original array (unless your callback does).`,

  why: `Most data work in real applications is a pipeline: take API records, drop the ones you do not need, reshape the rest, and compute totals. Writing each step as a manual \`for\` loop mixes *what* you want with *how* to index, push and accumulate, and that is where off-by-one errors and accidental mutations hide.

These methods name the intent: a reviewer seeing \`filter\` knows the output is a subset; seeing \`map\` knows the length is unchanged. They return new arrays, which fits immutable state updates in React, Redux and server-side request handling. They also compose: \`orders.filter(isPaid).map(toInvoice)\` reads like a sentence.`,

  how: `All four methods follow the same skeleton in the ECMAScript specification:

1. Convert \`this\` to an object \`O\` and read \`len = O.length\` **once**, at the start.
2. Throw a \`TypeError\` if the callback is not callable.
3. For \`k = 0 … len - 1\`: if \`O\` **has a property** \`k\` (holes are skipped), read the value and call \`callback(value, k, O)\`.
4. Collect results according to the method: \`map\` writes \`result[k]\`, \`filter\` pushes when the result is truthy, \`reduce\` replaces the accumulator, \`forEach\` discards it.

Because \`len\` is captured up front, elements pushed during iteration are **not visited**; elements deleted before being reached **are skipped**; and changes to not-yet-visited elements **are seen**.

\`reduce\` has one extra rule: with no initial value, the **first present element** becomes the accumulator and iteration starts at the next index. If the array is empty and no initial value is given, it throws \`TypeError: Reduce of empty array with no initial value\`.`,

  subtopics: [
    {
      title: "map: one output per input",
      body: `\`map\` always returns an array of the **same length** as the input. The callback receives \`(element, index, array)\` and its return value becomes the new element. If you forget to \`return\` (for example by using braces in an arrow function), you get an array of \`undefined\`.

Use \`map\` when every input produces exactly one output. If some inputs should produce nothing, combine \`filter\` + \`map\`, or use \`flatMap\` (covered in *slice, splice, sort and flat*).`,
      code: {
        language: "javascript",
        code: `const prices = [10, 20, 30];
const withTax = prices.map((p) => p * 1.2);          // [ 12, 24, 36 ]
const labels = prices.map((p, i) => \`#\${i + 1}: \${p}\`); // [ '#1: 10', ... ]`,
      },
    },
    {
      title: "filter: keep what matches",
      body: `\`filter\` returns a new array with the elements whose callback result is **truthy**. The output length is between 0 and the input length; the elements themselves are the **same references**, not copies.

A handy idiom is \`arr.filter(Boolean)\`, which removes all falsy values (\`0\`, \`""\`, \`null\`, \`undefined\`, \`NaN\`, \`false\`). Be careful: it also removes legitimate zeros and empty strings.`,
      code: {
        language: "javascript",
        code: `const users = [{ name: "Ada", active: true }, { name: "Bob", active: false }];
const active = users.filter((u) => u.active);
active[0] === users[0]; // true: same object, not a copy`,
      },
    },
    {
      title: "reduce: fold a list into one value",
      body: `\`reduce((acc, element, index, array) => newAcc, initialValue)\` threads an accumulator through every element. The value you return becomes \`acc\` for the next call; the last returned value is the result.

**Always pass an initial value** unless you are sure the array is non-empty and the accumulator has the same type as the elements. Without it, an empty array throws, and a single-element array returns that element **without ever calling your callback**.

Common shapes: sums and products, counting/grouping into an object or \`Map\`, indexing by id, and composing functions. For grouping, \`Object.groupBy\` and \`Map.groupBy\` (ES2024) are clearer than a hand-written reduce. \`reduceRight\` does the same from the last index to the first.`,
      code: {
        language: "javascript",
        code: `const total = [5, 10, 15].reduce((sum, n) => sum + n, 0); // 30
const byId = [{ id: "a", v: 1 }, { id: "b", v: 2 }]
  .reduce((acc, item) => { acc[item.id] = item; return acc; }, {});`,
      },
    },
    {
      title: "forEach vs map",
      body: `\`forEach\` exists for **side effects** (logging, writing to the DOM, pushing into an external structure). It returns \`undefined\`, so it cannot be chained, and it cannot be stopped early.

Using \`map\` for side effects (ignoring its result) allocates a useless array and misleads readers, who expect a transformation. Using \`forEach\` + \`push\` to build a new array is a manual \`map\`. Rule of thumb: **if you use the return value, use \`map\`/\`filter\`/\`reduce\`; if you do not, use \`forEach\` or \`for...of\`.**`,
    },
    {
      title: "Chaining and pure callbacks",
      body: `Each method returns a new array, so they chain: \`data.filter(...).map(...).reduce(...)\`. Every step allocates an intermediate array and loops again; for normal data sizes (thousands of items) this cost is negligible and readability wins. For very large arrays or hot paths, a single \`reduce\` or \`for\` loop avoids the intermediates (see *Mutation and Performance*).

Keep callbacks **pure**: compute a result from the arguments and do not mutate the array being iterated or outside state. Pure callbacks make pipelines predictable and easy to test.`,
    },
  ],

  syntax: {
    body: "Signatures (the optional `thisArg` sets `this` inside a non-arrow callback):",
    code: {
      language: "javascript",
      code: `const mapped   = array.map((element, index, array) => newValue, thisArg);
const kept     = array.filter((element, index, array) => keep, thisArg);
const result   = array.reduce((accumulator, element, index, array) => nextAcc, initialValue);
const fromEnd  = array.reduceRight((accumulator, element) => nextAcc, initialValue);
array.forEach((element, index, array) => { /* side effect */ }, thisArg); // returns undefined`,
    },
  },

  examples: [
    {
      id: "mfr-basic",
      title: "Transform, select, aggregate",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const numbers = [1, 2, 3, 4, 5, 6];

const doubled = numbers.map((n) => n * 2);
const evens = numbers.filter((n) => n % 2 === 0);
const sum = numbers.reduce((acc, n) => acc + n, 0);

console.log(doubled);
console.log(evens);
console.log(sum);
console.log(numbers); // unchanged
console.log(numbers.forEach((n) => n)); // forEach returns undefined`,
      expectedOutput: `[ 2, 4, 6, 8, 10, 12 ]
[ 2, 4, 6 ]
21
[ 1, 2, 3, 4, 5, 6 ]
undefined`,
      explanation: "`map` keeps the length, `filter` shrinks it, `reduce` collapses the array to one number. The original array is untouched. `forEach` has no useful return value, which is why it cannot be chained.",
    },
    {
      id: "mfr-reduce-initial",
      title: "reduce with and without an initial value",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const calls = [];
const sumNoInit = [10, 20, 30].reduce((acc, n, i) => {
  calls.push(\`acc=\${acc} n=\${n} i=\${i}\`);
  return acc + n;
});
console.log(sumNoInit, calls);

console.log([42].reduce(() => "never called"));
console.log([].reduce((a, b) => a + b, 0));

try {
  [].reduce((a, b) => a + b);
} catch (err) {
  console.log(err.name);
}

// Accumulator type differs from element type: initial value is required
const lengths = ["a", "bb", "ccc"].reduce((acc, word) => acc + word.length, 0);
console.log(lengths);`,
      expectedOutput: `60 [ 'acc=10 n=20 i=1', 'acc=30 n=30 i=2' ]
42
0
TypeError
6`,
      explanation: "Without an initial value, the first element becomes the accumulator and the callback starts at index 1, so it runs only twice. A single-element array returns that element without calling the callback at all. An empty array with no initial value throws a `TypeError`. When the accumulator is a different type (a number built from strings), the initial value is mandatory: without it, `acc` would start as `\"a\"` and you would get `\"a23\"`.",
    },
    {
      id: "mfr-polyfills",
      title: "Writing map, filter and reduce yourself",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function myMap(array, fn) {
  const len = array.length;              // length captured once
  const result = new Array(len);
  for (let k = 0; k < len; k++) {
    if (k in array) result[k] = fn(array[k], k, array); // skip holes
  }
  return result;
}

function myFilter(array, fn) {
  const result = [];
  for (let k = 0; k < array.length; k++) {
    if (k in array && fn(array[k], k, array)) result.push(array[k]);
  }
  return result;
}

function myReduce(array, fn, ...init) {
  const len = array.length;
  let k = 0;
  let acc;
  if (init.length > 0) {
    acc = init[0];
  } else {
    while (k < len && !(k in array)) k++;   // find first present element
    if (k >= len) throw new TypeError("Reduce of empty array with no initial value");
    acc = array[k++];
  }
  for (; k < len; k++) {
    if (k in array) acc = fn(acc, array[k], k, array);
  }
  return acc;
}

console.log(myMap([1, , 3], (x) => x * 10));
console.log(myFilter([5, 12, 8, 130], (x) => x > 10));
console.log(myReduce([1, 2, 3], (a, b) => a + b));
console.log(myReduce([], (a, b) => a + b, "init"));

// Same behaviour as the built-in when the array grows during iteration
const live = [1, 2, 3];
const seen = live.map((x) => { live.push(x); return x; });
console.log(seen, live.length);`,
      expectedOutput: `[ 10, <1 empty item>, 30 ]
[ 12, 130 ]
6
init
[ 1, 2, 3 ] 6`,
      explanation: "These follow the specification closely: length is read once, holes are skipped with `k in array`, and `reduce` distinguishes *no initial value* from *initial value `undefined`* by counting arguments (that is why it uses `...init`). The last lines show the length snapshot in the built-in `map`: elements pushed during iteration are not visited, so `map` produced three results while the array grew to six.",
    },
    {
      id: "mfr-chain",
      title: "Real-world: an order report pipeline",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const orders = [
  { id: 1, customer: "ada", status: "paid", items: [{ price: 20, qty: 2 }] },
  { id: 2, customer: "bob", status: "cancelled", items: [{ price: 99, qty: 1 }] },
  { id: 3, customer: "ada", status: "paid", items: [{ price: 5, qty: 4 }, { price: 10, qty: 1 }] },
  { id: 4, customer: "cy", status: "paid", items: [{ price: 50, qty: 1 }] },
];

const orderTotal = (order) =>
  order.items.reduce((sum, item) => sum + item.price * item.qty, 0);

const paid = orders
  .filter((o) => o.status === "paid")
  .map((o) => ({ id: o.id, customer: o.customer, total: orderTotal(o) }));
console.log(paid);

const revenueByCustomer = paid.reduce((acc, o) => {
  acc[o.customer] = (acc[o.customer] ?? 0) + o.total;
  return acc;
}, {});
console.log(revenueByCustomer);

const grandTotal = paid.reduce((sum, o) => sum + o.total, 0);
console.log("grand total:", grandTotal);`,
      expectedOutput: `[ { id: 1, customer: 'ada', total: 40 }, { id: 3, customer: 'ada', total: 30 }, { id: 4, customer: 'cy', total: 50 } ]
{ ada: 70, cy: 50 }
grand total: 120`,
      explanation: "Each stage has one job: `filter` selects paid orders, `map` reshapes them into report rows (with a nested `reduce` for the line items), and a final `reduce` groups revenue by customer. The `?? 0` handles the first time a customer is seen. This is the shape of most reporting, analytics and API-response transformations.",
    },
  ],

  visualization: {
    id: "js-array-methods",
    caption: "Pick map, filter or reduce and step through the input. Watch the callback run once per element: map writes one output per input, filter drops elements whose callback returns false, and reduce carries a single accumulator from step to step.",
  },

  internals: `### The shared algorithm

Every iteration method in the specification (\`Array.prototype.map\`, \`filter\`, \`forEach\`, \`reduce\`, \`some\`, \`every\` …) is **generic**: it works on any object with a \`length\` and indexed properties, not only real arrays. That is why \`Array.prototype.map.call("abc", (c) => c.toUpperCase())\` works.

The steps, simplified for \`map\`:

1. \`O = ToObject(this)\`, \`len = LengthOfArrayLike(O)\`.
2. If \`callback\` is not callable, throw \`TypeError\`.
3. \`A = ArraySpeciesCreate(O, len)\`: a new array of the same length (subclasses can override the constructor via \`Symbol.species\`).
4. For each \`k < len\`: if \`HasProperty(O, k)\`, call \`callback.call(thisArg, O[k], k, O)\` and define \`A[k]\` with the result.

\`HasProperty\` checks the prototype chain too, so a hole can be "filled" by an inherited index property: an obscure edge case, and one more reason to avoid holes.

### How fast are they in V8?

V8 implements these builtins in **Torque/CodeStubAssembler** with fast paths for packed arrays. When a call site such as \`arr.map(fn)\` is hot, TurboFan can **inline** the builtin and the callback into the caller, producing machine code close to a hand-written loop. The fast path bails out for holey arrays, arrays with unusual prototypes, or callbacks that change the array's shape.

### Allocation

\`map\` pre-allocates its result with the final length. \`filter\` does not know the output size and grows the result as it pushes. Each chained call allocates a new intermediate array that becomes garbage immediately; modern generational garbage collectors handle short-lived objects cheaply, but very large pipelines can still cause GC pressure.

> [!NOTE]
> **Iterator helpers** (ES2025: \`Iterator.prototype.map\`, \`filter\`, \`take\` …, available in Node.js 22+) process elements lazily one at a time without intermediate arrays: \`arr.values().filter(f).map(g).toArray()\`.`,

  mistakes: [
    {
      title: "Forgetting to return from a map callback",
      explanation: "An arrow function with a block body `{ }` needs an explicit `return`. Without it every element becomes `undefined`. Returning an object literal from a concise arrow needs parentheses.",
      wrong: { language: "javascript", code: `const names = users.map((u) => { u.name.toUpperCase(); });\nconst rows = users.map((u) => { id: u.id }); // block, not object!` },
      right: { language: "javascript", code: `const names = users.map((u) => u.name.toUpperCase());\nconst rows = users.map((u) => ({ id: u.id }));` },
    },
    {
      title: "reduce without an initial value",
      explanation: "Throws on empty arrays and gives wrong types when the accumulator differs from the elements. Always pass the initial value explicitly.",
      wrong: { language: "javascript", code: `const total = cart.reduce((sum, item) => sum + item.price); // [object Object]10...` },
      right: { language: "javascript", code: `const total = cart.reduce((sum, item) => sum + item.price, 0);` },
    },
    {
      title: "Passing a function that takes extra parameters (the parseInt trap)",
      explanation: "`map` passes `(element, index, array)`. `parseInt` treats the second argument as the radix, so `[\"10\", \"10\", \"10\"].map(parseInt)` gives `[ 10, NaN, 2 ]`. Wrap the call to pass only what you mean.",
      wrong: { language: "javascript", code: `["10", "10", "10"].map(parseInt); // [ 10, NaN, 2 ]` },
      right: { language: "javascript", code: `["10", "10", "10"].map((s) => Number.parseInt(s, 10)); // [ 10, 10, 10 ]` },
    },
    {
      title: "Using map for side effects",
      explanation: "If the returned array is ignored, `map` is the wrong method: it allocates an array nobody uses and signals a transformation that does not exist.",
      wrong: { language: "javascript", code: `users.map((u) => sendEmail(u));` },
      right: { language: "javascript", code: `for (const u of users) sendEmail(u);\n// or: users.forEach(sendEmail);` },
    },
    {
      title: "Mutating the accumulator's source objects in a callback",
      explanation: "`filter` and `map` return arrays that share object references with the input. Mutating `item` inside the callback silently modifies the original data as well.",
      wrong: { language: "javascript", code: `const discounted = products.map((p) => { p.price *= 0.9; return p; }); // original changed` },
      right: { language: "javascript", code: `const discounted = products.map((p) => ({ ...p, price: p.price * 0.9 }));` },
    },
  ],

  bestPractices: [
    "Pick the most specific method: `map` to transform, `filter` to select, `find`/`some` to search, `reduce` only to aggregate.",
    "Always pass an initial value to `reduce`.",
    "Keep callbacks pure: return new objects (`{ ...item, field }`) instead of mutating elements.",
    "Name non-trivial callbacks (`const isPaid = (o) => o.status === \"paid\"`) so pipelines read like prose and the pieces are unit-testable.",
    "Prefer `Object.groupBy`/`Map.groupBy` over a hand-written grouping `reduce` in modern runtimes.",
    "Do not pass functions with optional extra parameters (like `parseInt`) directly as callbacks; wrap them.",
    "Optimise a long chain into one loop only after profiling shows it matters.",
  ],

  interview: [
    {
      question: "What is the difference between map and forEach?",
      answer: "`map` returns a new array of the same length containing the callback results; `forEach` returns `undefined` and is used purely for side effects. Both skip holes, both read `length` once at the start, and neither can be stopped early with `break`.",
      level: "beginner",
    },
    {
      question: "What happens when you call reduce on an empty array?",
      answer: "With an initial value, `reduce` returns the initial value without calling the callback. Without one, it throws `TypeError: Reduce of empty array with no initial value`. Also note that with one element and no initial value, it returns that element without calling the callback.",
      level: "intermediate",
    },
    {
      question: "Why does `[\"1\", \"2\", \"3\"].map(parseInt)` return `[1, NaN, NaN]`?",
      answer: "`map` calls the callback with `(element, index, array)`. So the calls are `parseInt(\"1\", 0)` (radix 0 means auto, giving 1), `parseInt(\"2\", 1)` (radix 1 is invalid, giving NaN) and `parseInt(\"3\", 2)` (3 is not a binary digit, giving NaN). Use `.map(Number)` or `.map((s) => parseInt(s, 10))`.",
      level: "intermediate",
    },
    {
      question: "Implement Array.prototype.map from scratch. What edge cases matter?",
      answer: "Read `length` once, validate that the callback is a function, create a result of the same length, loop `k` from 0 to `len - 1`, and only call the callback when `k in array` so holes are preserved. Pass `(value, k, array)` and respect `thisArg`. Elements appended during iteration must not be visited.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "mfr-stats",
      title: "Summary statistics with reduce",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `stats(numbers)` that returns `{ min, max, sum, avg }` using a **single** `reduce` pass. For an empty array return `{ min: null, max: null, sum: 0, avg: null }`.",
      requirements: ["Use one reduce call for min, max and sum", "Compute avg from sum and length", "Handle the empty array"],
      input: "stats([4, 1, 7])",
      expectedOutput: "{ min: 1, max: 7, sum: 12, avg: 4 }",
      starter: `function stats(numbers) {
  // return { min, max, sum, avg }
}
`,
      hints: [
        "Start the accumulator as `{ min: Infinity, max: -Infinity, sum: 0 }`.",
        "In each step return a new accumulator with `Math.min`, `Math.max` and `sum + n`.",
        "Return early for an empty array, before the Infinity values can leak out.",
      ],
      tests: [
        { description: "basic", call: "stats([4, 1, 7])", expected: { min: 1, max: 7, sum: 12, avg: 4 } },
        { description: "negative numbers", call: "stats([-2, -8])", expected: { min: -8, max: -2, sum: -10, avg: -5 } },
        { description: "single element", call: "stats([5])", expected: { min: 5, max: 5, sum: 5, avg: 5 } },
        { description: "empty array", call: "stats([])", expected: { min: null, max: null, sum: 0, avg: null }, hidden: true },
      ],
      solution: `function stats(numbers) {
  if (numbers.length === 0) return { min: null, max: null, sum: 0, avg: null };
  const { min, max, sum } = numbers.reduce(
    (acc, n) => ({
      min: Math.min(acc.min, n),
      max: Math.max(acc.max, n),
      sum: acc.sum + n,
    }),
    { min: Infinity, max: -Infinity, sum: 0 },
  );
  return { min, max, sum, avg: sum / numbers.length };
}`,
      explanation: "The accumulator is an object carrying three running values, so one pass computes all of them. Starting `min` at `Infinity` and `max` at `-Infinity` makes the first element win both comparisons. The empty-array guard is needed because otherwise the identity values would be returned. (`Math.min(...numbers)` also works but can hit argument-count limits on huge arrays.)",
    },
    {
      kind: "code",
      id: "mfr-implement-map",
      title: "Implement map and filter",
      difficulty: "medium",
      language: "javascript",
      prompt: "Implement `map(array, fn)` and `filter(array, fn)` **without** using the built-in `map`, `filter`, `reduce` or `forEach`. Both must pass `(element, index, array)` to `fn`, skip holes, and not visit elements appended during iteration. `map` must preserve holes in its result; `filter` returns a dense array.",
      requirements: ["Use a plain loop", "Pass element, index and array to the callback", "Skip holes (`k in array`)", "Snapshot the length before looping"],
      input: "map([1, 2, 3], (x, i) => x * i)",
      expectedOutput: "[ 0, 2, 6 ]",
      starter: `function map(array, fn) {
  const result = [];
  return result;
}

function filter(array, fn) {
  const result = [];
  return result;
}
`,
      hints: [
        "Store `const len = array.length` before the loop.",
        "Create the `map` result with `new Array(len)` so untouched indices stay holes.",
        "Use `if (k in array)` before calling the callback.",
      ],
      tests: [
        { description: "map uses index", call: "map([1, 2, 3], (x, i) => x * i)", expected: [0, 2, 6] },
        { description: "filter keeps truthy results", call: "filter([1, 2, 3, 4], (x) => x % 2 === 0)", expected: [2, 4] },
        { description: "callback receives the array", call: "map([1, 2], (x, i, arr) => arr.length)", expected: [2, 2] },
        { description: "map preserves holes", call: "(() => { const r = map([1, , 3], (x) => x); return [r.length, 1 in r]; })()", expected: [3, false], hidden: true },
        { description: "filter skips holes", call: "filter([1, , 3], () => true)", expected: [1, 3], hidden: true },
        { description: "does not visit appended elements", call: "(() => { const a = [1, 2]; return map(a, (x) => { a.push(0); return x; }).length; })()", expected: 2, hidden: true },
      ],
      solution: `function map(array, fn) {
  const len = array.length;
  const result = new Array(len);
  for (let k = 0; k < len; k++) {
    if (k in array) result[k] = fn(array[k], k, array);
  }
  return result;
}

function filter(array, fn) {
  const len = array.length;
  const result = [];
  for (let k = 0; k < len; k++) {
    if (k in array) {
      const value = array[k];
      if (fn(value, k, array)) result.push(value);
    }
  }
  return result;
}`,
      explanation: "Snapshotting `len` prevents the loop from chasing elements appended by the callback, exactly as the specification does. `k in array` detects holes. `new Array(len)` gives `map` a result of the correct length whose skipped indices remain holes, while `filter` pushes, producing a dense array. Reading `value` before calling `fn` mirrors the spec, which pushes the value read before the callback ran.",
    },
    {
      kind: "code",
      id: "mfr-inventory",
      title: "Inventory report pipeline",
      difficulty: "hard",
      language: "javascript",
      prompt: "Given products `{ sku, category, price, stock }`, write `lowStockReport(products, threshold)` that returns an array of `{ category, skus, restockCost }` for products whose `stock` is **below** `threshold`. `restockCost` is the sum of `price * (threshold - stock)` for that category. Categories appear in the order they are first encountered; `skus` are in input order. Do not mutate the input.",
      requirements: ["Use filter to select low-stock products", "Aggregate per category", "Preserve first-seen category order", "Do not mutate the input"],
      input: `lowStockReport([
  { sku: "A1", category: "pens", price: 2, stock: 1 },
  { sku: "B1", category: "ink", price: 10, stock: 9 },
  { sku: "A2", category: "pens", price: 3, stock: 4 },
], 5)`,
      expectedOutput: "[ { category: 'pens', skus: [ 'A1', 'A2' ], restockCost: 11 } ]",
      starter: `function lowStockReport(products, threshold) {
  return [];
}
`,
      hints: [
        "First `filter` by `stock < threshold`.",
        "Reduce into a `Map` keyed by category: Maps keep insertion order.",
        "Finally convert with `[...map.values()]`.",
      ],
      tests: [
        {
          description: "groups low-stock products by category",
          call: `lowStockReport([{ sku: "A1", category: "pens", price: 2, stock: 1 }, { sku: "B1", category: "ink", price: 10, stock: 9 }, { sku: "A2", category: "pens", price: 3, stock: 4 }], 5)`,
          expected: [{ category: "pens", skus: ["A1", "A2"], restockCost: 11 }],
        },
        {
          description: "keeps first-seen category order",
          call: `lowStockReport([{ sku: "X", category: "b", price: 1, stock: 0 }, { sku: "Y", category: "a", price: 2, stock: 1 }, { sku: "Z", category: "b", price: 5, stock: 2 }], 3)`,
          expected: [{ category: "b", skus: ["X", "Z"], restockCost: 8 }, { category: "a", skus: ["Y"], restockCost: 4 }],
        },
        { description: "nothing below threshold", call: `lowStockReport([{ sku: "Q", category: "c", price: 1, stock: 10 }], 5)`, expected: [] },
        {
          description: "does not mutate the input",
          call: `(() => { const p = [{ sku: "A", category: "c", price: 1, stock: 0 }]; lowStockReport(p, 2); return p; })()`,
          expected: [{ sku: "A", category: "c", price: 1, stock: 0 }],
          hidden: true,
        },
      ],
      solution: `function lowStockReport(products, threshold) {
  const groups = products
    .filter((p) => p.stock < threshold)
    .reduce((acc, p) => {
      const group = acc.get(p.category) ?? { category: p.category, skus: [], restockCost: 0 };
      acc.set(p.category, {
        ...group,
        skus: [...group.skus, p.sku],
        restockCost: group.restockCost + p.price * (threshold - p.stock),
      });
      return acc;
    }, new Map());
  return [...groups.values()];
}`,
      explanation: "`filter` narrows to the products that matter, then `reduce` folds them into a `Map`, which preserves insertion order so categories come out in first-seen order. Each step builds new group objects rather than mutating the products. Spreading `values()` turns the Map into the required array. In ES2024 runtimes, `Map.groupBy` could do the grouping step, followed by a `map` for the totals.",
    },
  ],

  quiz: [
    {
      id: "mfr-q-map-return",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this log?",
      code: { language: "javascript", code: `console.log([1, 2, 3].map((n) => { n * 2; }));` },
      options: ["[ 2, 4, 6 ]", "[ undefined, undefined, undefined ]", "[ 1, 2, 3 ]", "undefined"],
      answer: 1,
      explanation: "The arrow function has a block body and no `return`, so each call returns `undefined`. `map` still produces an array of the same length.",
    },
    {
      id: "mfr-q-parseint",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `[\"10\", \"10\", \"10\"].map(parseInt)` return?",
      options: ["[ 10, 10, 10 ]", "[ 10, NaN, 2 ]", "[ NaN, NaN, NaN ]", "[ 10, NaN, NaN ]"],
      answer: 1,
      explanation: "`parseInt` receives the index as its radix: `parseInt(\"10\", 0)` is 10 (auto radix), `parseInt(\"10\", 1)` is NaN (invalid radix), `parseInt(\"10\", 2)` is 2 (binary 10).",
    },
    {
      id: "mfr-q-reduce-single",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`[7].reduce(fn)` (no initial value) calls `fn` once.",
      answer: false,
      explanation: "With no initial value the first element becomes the accumulator and iteration starts at index 1. There is no index 1, so `fn` is never called and `7` is returned.",
    },
    {
      id: "mfr-q-bug-total",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "This should return the cart total but returns a string like `\"[object Object]15\"`. Why?",
      code: { language: "javascript", code: `const cart = [{ price: 10 }, { price: 15 }];\nconst total = cart.reduce((sum, item) => sum + item.price);` },
      options: [
        "`reduce` cannot sum object properties",
        "No initial value, so `sum` starts as the first object, which is coerced to a string",
        "`item.price` is a string",
        "`reduce` iterates from right to left",
      ],
      answer: 1,
      explanation: "Without an initial value, `sum` begins as `{ price: 10 }`. `object + 15` converts the object to `\"[object Object]\"` and concatenates. Pass `0` as the initial value.",
    },
    {
      id: "mfr-q-which-method",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "You need an array of user ids from an array of user objects. Which method expresses this best?",
      options: ["forEach", "filter", "map", "reduce"],
      answer: 2,
      explanation: "One output per input is exactly `map`: `users.map((u) => u.id)`. `reduce` could do it but obscures intent; `forEach` would need a manual `push`.",
    },
    {
      id: "mfr-q-grow",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "What is logged?",
      code: { language: "javascript", code: `const a = [1, 2, 3];\nconst r = a.filter((x) => { a.push(x); return true; });\nconsole.log(r.length, a.length);` },
      options: ["3 6", "6 6", "Infinite loop", "3 3"],
      answer: 0,
      explanation: "`filter` reads `length` (3) once before iterating, so the three pushed elements are never visited. The result has 3 elements; the array grew to 6.",
    },
    {
      id: "mfr-q-filter-ref",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the expression that removes every falsy value from `arr`: `arr.filter(____)`",
      accepted: ["Boolean", "(x) => x", "x => x", "(x) => !!x", "x => !!x"],
      explanation: "`Boolean` as a callback converts each element to `true` or `false`. It removes `0`, `\"\"`, `null`, `undefined`, `NaN` and `false`.",
    },
  ],

  recap: [
    "`map` transforms (same length), `filter` selects (same references, fewer elements), `reduce` aggregates to any single value.",
    "`forEach` is for side effects: it returns `undefined` and cannot be chained or stopped.",
    "All of them read `length` once, skip holes and pass `(element, index, array)` to the callback.",
    "Always give `reduce` an initial value; without it empty arrays throw and single-element arrays skip the callback.",
    "Callbacks should be pure: build new objects instead of mutating elements.",
    "Chaining is readable and usually fast enough; collapse into one pass only when profiling says so.",
  ],

  flashcards: [
    { id: "mfr-fc-map", kind: "definition", front: "What does `map` return?", back: "A **new** array of the same length containing the callback's return value for each element (holes preserved)." },
    { id: "mfr-fc-reduce", kind: "syntax", front: "Signature of `reduce`", back: "`arr.reduce((acc, el, i, arr) => nextAcc, initialValue)`" },
    { id: "mfr-fc-empty", kind: "mistake", front: "`[].reduce((a, b) => a + b)`", back: "Throws `TypeError: Reduce of empty array with no initial value`. Pass an initial value." },
    { id: "mfr-fc-parseint", kind: "interview", front: "`[\"1\",\"2\",\"3\"].map(parseInt)`", back: "`[1, NaN, NaN]`: the index is passed as the radix." },
    { id: "mfr-fc-snapshot", kind: "concept", front: "Does `map` visit elements pushed during iteration?", back: "No. `length` is read once before the loop starts." },
  ],

  references: [
    { label: "MDN: Array.prototype.map()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/map" },
    { label: "MDN: Array.prototype.filter()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/filter" },
    { label: "MDN: Array.prototype.reduce()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce" },
    { label: "MDN: Array.prototype.forEach()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/forEach" },
    { label: "ECMAScript: Array.prototype.map", url: "https://tc39.es/ecma262/#sec-array.prototype.map" },
  ],
};

export default mapFilterReduce;
