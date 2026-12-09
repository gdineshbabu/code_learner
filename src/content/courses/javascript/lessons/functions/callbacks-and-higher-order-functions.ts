import type { Lesson } from "@/types/content";

const callbacksAndHigherOrderFunctions: Lesson = {
  slug: "callbacks-and-higher-order-functions",
  title: "Callbacks and Higher-Order Functions",
  level: "intermediate",
  minutes: 35,
  summary: "Treat functions as values: pass them as callbacks, return them from other functions, and use map, filter and reduce to express data transformations.",
  objectives: [
    "Explain what it means for functions to be first-class values",
    "Write and use synchronous and asynchronous callbacks, and recognise the error-first convention",
    "Use map, filter, reduce, some, every and find fluently",
    "Write your own higher-order functions, including ones that return functions",
  ],
  keyConcepts: ["First-class functions", "Callback", "Synchronous vs asynchronous callback", "Error-first callback", "Higher-order function", "map / filter / reduce", "Function factory"],

  what: `In JavaScript, functions are **first-class values**: they can be stored in variables, put in arrays and objects, passed as arguments and returned from other functions, exactly like numbers or strings.

Two ideas build on that:

- A **callback** is a function you pass to another function so that it can *call you back*: once per item (\`array.map(fn)\`), when an event happens (\`button.addEventListener("click", fn)\`), or when an operation finishes (\`setTimeout(fn, 1000)\`).
- A **higher-order function (HOF)** is a function that **takes a function as an argument, returns a function, or both**. \`map\`, \`filter\`, \`reduce\`, \`setTimeout\` and \`addEventListener\` are all higher-order functions.`,

  why: `Higher-order functions let you separate *what varies* from *what stays the same*. A loop that filters users, a loop that filters orders and a loop that filters log lines share the same structure; only the test differs. \`filter(test)\` writes the loop once and lets you pass in the test.

This is how most real JavaScript is structured:

- **Data processing:** pipelines of \`map\`/\`filter\`/\`reduce\` over API responses.
- **Events and async work:** DOM events, Node.js streams, timers and (before promises) all I/O are callback based.
- **Reusable behaviour:** middleware in Express, React hooks and components that accept render functions, retry/debounce/memoize wrappers.

Reading and writing HOFs fluently is a prerequisite for promises, closures, React and functional programming.`,

  how: `Because a function is just an object, passing \`fn\` passes a **reference** to that function object; nothing is called yet. The receiving function decides **when**, **how often** and **with which arguments** to invoke it.

- A **synchronous callback** is invoked before the higher-order function returns (\`map\`, \`forEach\`, \`sort\`). It runs on the current call stack.
- An **asynchronous callback** is stored and invoked later, after the current code has finished and the call stack is empty (\`setTimeout\`, event listeners, Node's \`fs.readFile\`). It is scheduled through the event loop (covered in the Asynchronous JavaScript module).

A HOF that **returns** a function creates the new function inside its own scope. The returned function remembers that scope (its *closure*), so it can use the HOF's parameters long after the HOF has returned. Closures get a full lesson later; here it is enough to know that "the inner function can still see the outer variables".`,

  subtopics: [
    {
      title: "Functions as first-class values",
      body: `Anything you can do with a value, you can do with a function: assign it, store it in a data structure, pass it, return it, and even attach properties to it. This enables patterns such as a **lookup table of handlers** instead of a long \`switch\`, or storing validators in an array and running all of them.

Note the difference between \`fn\` (the function itself) and \`fn()\` (the result of calling it). Passing \`handler()\` to \`addEventListener\` calls the handler immediately and passes its *return value*, a very common bug.`,
      code: {
        language: "javascript",
        code: `const operations = {
  add: (a, b) => a + b,
  sub: (a, b) => a - b,
  mul: (a, b) => a * b,
};
const run = (op, a, b) => operations[op](a, b);
run("mul", 6, 7); // 42`,
      },
    },
    {
      title: "Callbacks: synchronous and asynchronous",
      body: `Whether a callback is sync or async changes the order in which code runs. \`[1, 2].forEach(log)\` finishes logging before the next line; \`setTimeout(log, 0)\` logs after **all** current synchronous code. Mixing the two for the same API (sometimes calling back synchronously, sometimes later) produces bugs that are hard to reproduce, so well-designed APIs are consistently one or the other.

Node.js core APIs historically used **error-first callbacks**: the callback's first parameter is an error (or \`null\`), the following ones are results: \`fs.readFile(path, (err, data) => { if (err) ... })\`. Deeply nesting such callbacks leads to "callback hell", which promises and \`async\`/\`await\` were designed to solve.`,
    },
    {
      title: "Built-in array HOFs: map, filter, reduce and friends",
      body: `| Method | Callback returns | Result |
|---|---|---|
| \`map(fn)\` | new value | new array, same length |
| \`filter(fn)\` | boolean (truthy) | new array of items that passed |
| \`reduce(fn, init)\` | next accumulator | a single value of any type |
| \`find(fn)\` / \`findIndex(fn)\` | boolean | first match / its index (or \`undefined\` / \`-1\`) |
| \`some(fn)\` / \`every(fn)\` | boolean | \`true\` if any / all pass (short-circuits) |
| \`forEach(fn)\` | ignored | \`undefined\`: only for side effects |

Callbacks receive \`(element, index, array)\`; \`reduce\` receives \`(accumulator, element, index, array)\`. None of these mutate the original array (unlike \`sort\` and \`reverse\`; use \`toSorted\`/\`toReversed\` from ES2023 for non-mutating versions).`,
    },
    {
      title: "Writing your own higher-order functions",
      body: `Any time you see the same structure with a different "middle", you can extract a HOF. Two common shapes:

1. **Taking a function:** \`repeat(n, fn)\`, \`retry(fn, attempts)\`, \`groupBy(items, keyFn)\`.
2. **Returning a function** (a *function factory* or *decorator*): \`multiplier(3)\` returns \`x => x * 3\`; \`logged(fn)\` returns a version of \`fn\` that logs every call; \`once(fn)\` returns a version that runs only the first time.

Decorators should forward all arguments (\`...args\`) and the return value, so the wrapped function behaves exactly like the original except for the added behaviour.`,
      code: {
        language: "javascript",
        code: `function once(fn) {
  let called = false;
  let result;
  return (...args) => {
    if (!called) {
      called = true;
      result = fn(...args);
    }
    return result;
  };
}
const init = once(() => console.log("connecting..."));
init(); init(); // logs once`,
      },
    },
  ],

  syntax: {
    body: "Passing a callback, receiving one, and returning a function.",
    code: {
      language: "javascript",
      code: `// passing a callback (no parentheses: pass the function, do not call it)
[3, 1, 2].map(double);
setTimeout(() => console.log("later"), 100);

// receiving a callback
function forEachKey(obj, callback) {
  for (const key of Object.keys(obj)) callback(key, obj[key]);
}

// returning a function (function factory)
function greaterThan(limit) {
  return (value) => value > limit;
}
[5, 12, 8].filter(greaterThan(7)); // [12, 8]

// reduce: (accumulator, item) => next accumulator, with an initial value
[1, 2, 3].reduce((sum, n) => sum + n, 0); // 6`,
    },
  },

  examples: [
    {
      id: "hof-sync-async",
      title: "Synchronous vs asynchronous callbacks",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `console.log("1. start");

[10, 20].forEach((n) => console.log("2. sync callback", n));

setTimeout(() => console.log("4. async callback"), 0);

console.log("3. end of script");`,
      expectedOutput: `1. start
2. sync callback 10
2. sync callback 20
3. end of script
4. async callback`,
      explanation: "`forEach` calls its callback immediately, on the current call stack, before returning. `setTimeout` only *registers* its callback; it runs after all synchronous code has finished, even with a 0ms delay.",
    },
    {
      id: "hof-map-filter-reduce",
      title: "A map → filter → reduce pipeline",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const orders = [
  { id: 1, status: "paid", amount: 40 },
  { id: 2, status: "refunded", amount: 15 },
  { id: 3, status: "paid", amount: 25.5 },
  { id: 4, status: "paid", amount: 100 },
];

const paidAmounts = orders
  .filter((order) => order.status === "paid")
  .map((order) => order.amount);

const revenue = paidAmounts.reduce((sum, amount) => sum + amount, 0);
const hasLargeOrder = orders.some((order) => order.amount >= 100);
const firstRefund = orders.find((order) => order.status === "refunded");

console.log(paidAmounts);
console.log(revenue);
console.log(hasLargeOrder, firstRefund.id);
console.log(orders.length);`,
      expectedOutput: `[ 40, 25.5, 100 ]
165.5
true 2
4`,
      explanation: "Each method takes a callback describing *one item's* treatment and handles the looping itself. `filter` keeps paid orders, `map` extracts amounts and `reduce` folds them into a total, starting from `0`. `some` and `find` stop at the first match. The original array is untouched.",
    },
    {
      id: "hof-factory",
      title: "Functions that return functions",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function multiplier(factor) {
  return (n) => n * factor;
}

const double = multiplier(2);
const triple = multiplier(3);
console.log(double(5), triple(5));
console.log([1, 2, 3].map(triple));

function logged(fn) {
  return (...args) => {
    const result = fn(...args);
    console.log(\`\${fn.name}(\${args.join(", ")}) -> \${result}\`);
    return result;
  };
}

function add(a, b) {
  return a + b;
}
const loggedAdd = logged(add);
const total = loggedAdd(2, 3) + loggedAdd(10, 20);
console.log(total);`,
      expectedOutput: `10 15
[ 3, 6, 9 ]
add(2, 3) -> 5
add(10, 20) -> 30
35`,
      explanation: "`multiplier` is a factory: each call returns a new function that remembers its own `factor`. `logged` is a decorator: it returns a function with the same inputs and output as `fn`, plus logging. Forwarding `...args` and returning `result` keeps the wrapper transparent to callers.",
    },
    {
      id: "hof-reduce-group",
      title: "reduce for grouping and indexing",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const people = [
  { name: "Ada", team: "core" },
  { name: "Linus", team: "infra" },
  { name: "Grace", team: "core" },
];

function groupBy(items, keyFn) {
  return items.reduce((groups, item) => {
    const key = keyFn(item);
    (groups[key] ??= []).push(item.name);
    return groups;
  }, {});
}

console.log(groupBy(people, (p) => p.team));
console.log(groupBy(people, (p) => p.name.length));

// Built-in since ES2024:
const grouped = Object.groupBy(people, (p) => p.team);
console.log(grouped.core.length);`,
      expectedOutput: `{ core: [ 'Ada', 'Grace' ], infra: [ 'Linus' ] }
{ '3': [ 'Ada' ], '5': [ 'Linus', 'Grace' ] }
2`,
      explanation: "`reduce` can build any shape, not just numbers. Here the accumulator is an object of arrays; `??=` creates each group on first use. The key function is itself a callback, so the same `groupBy` works for any grouping rule. ES2024 added `Object.groupBy` (and `Map.groupBy`), available in Node.js 21+ and current browsers. Note that numeric keys print quoted, because object keys are always strings.",
    },
    {
      id: "hof-retry",
      title: "Real-world: a retry wrapper for flaky operations",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `async function retry(operation, { attempts = 3, onRetry = () => {} } = {}) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await operation(attempt);
    } catch (error) {
      lastError = error;
      if (attempt < attempts) onRetry(error, attempt);
    }
  }
  throw lastError;
}

// Simulated flaky API: fails twice, then succeeds.
let calls = 0;
async function fetchProfile() {
  calls++;
  if (calls < 3) throw new Error("503 Service Unavailable");
  return { id: 7, name: "Ada" };
}

const profile = await retry(fetchProfile, {
  onRetry: (error, attempt) => console.log(\`attempt \${attempt} failed: \${error.message}\`),
});
console.log(profile);

try {
  await retry(async () => { throw new Error("always down"); }, { attempts: 2 });
} catch (error) {
  console.log("gave up:", error.message);
}`,
      expectedOutput: `attempt 1 failed: 503 Service Unavailable
attempt 2 failed: 503 Service Unavailable
{ id: 7, name: 'Ada' }
gave up: always down`,
      explanation: "`retry` is a higher-order function twice over: it receives the `operation` to run and an optional `onRetry` callback to report failures. The first call fails twice, reports both failures through `onRetry`, and resolves on the third attempt. The second call passes no `onRetry`, so the default no-op callback runs silently, and after two attempts the last error is rethrown to the caller. Production versions add exponential backoff (`await sleep(2 ** attempt * 100)`) and only retry errors that are worth retrying, such as timeouts and 503s.",
    },
  ],

  visualization: {
    id: "js-array-methods",
    caption: "Feed an array through map, filter and reduce and watch the callback run once per element. Notice that map keeps the length, filter keeps a subset, and reduce carries a single accumulator from step to step.",
  },

  internals: `### Function references and call sites

Passing \`fn\` copies a reference to the same heap-allocated function object; nothing is duplicated. \`map\` then performs ordinary calls \`fn(element, index, array)\` with \`this\` set to \`undefined\` (or the optional \`thisArg\`). That is why passing an object method (\`arr.map(obj.method)\`) loses its \`this\`: the HOF calls a plain function, not \`obj.method()\`.

### How engines optimise array HOFs

In V8, \`map\`, \`filter\`, \`forEach\`, \`reduce\` and friends are implemented as builtins written in Torque/CSA, and TurboFan can **inline** both the builtin and a small callback into the calling function. Once optimised, a \`map\` with a simple arrow often runs about as fast as a hand-written \`for\` loop. Performance only degrades when the callback is **megamorphic** (many different functions or object shapes flow through the same call site), which blocks inlining.

### Sparse arrays and holes

Array HOFs skip *holes* (\`[1, , 3]\`): the callback is not called for missing indices, while a \`for\` loop visits them as \`undefined\`. \`map\` preserves holes in its output.

### Asynchronous callbacks

\`setTimeout\` and event listeners hand the callback to the host (browser or Node.js). When the timer fires or the event occurs, the host queues a **task**; the event loop pushes the callback onto the empty call stack later. The callback keeps its surrounding scope alive in the meantime, which is how it can still read variables from the function that registered it.`,

  mistakes: [
    {
      title: "Calling the callback instead of passing it",
      explanation: "`fn()` evaluates immediately and passes the result. Pass `fn`, or wrap it in an arrow when you need to supply arguments.",
      wrong: { language: "javascript", code: `button.addEventListener("click", save(form)); // runs save now\nsetTimeout(refresh(), 1000);                   // passes refresh's return value` },
      right: { language: "javascript", code: `button.addEventListener("click", () => save(form));\nsetTimeout(refresh, 1000);` },
    },
    {
      title: "Forgetting to return from a map or reduce callback",
      explanation: "With a block body, a missing `return` gives `undefined`: `map` produces an array of `undefined`, and `reduce`'s accumulator becomes `undefined` after the first step.",
      wrong: { language: "javascript", code: `const names = users.map((u) => { u.name.trim(); });\nconst total = items.reduce((sum, i) => { sum + i.price; }, 0);` },
      right: { language: "javascript", code: `const names = users.map((u) => u.name.trim());\nconst total = items.reduce((sum, i) => sum + i.price, 0);` },
    },
    {
      title: "reduce without an initial value",
      explanation: "Without an initial value, `reduce` uses the first element as the accumulator and throws a TypeError on an empty array. Always pass the initial value.",
      wrong: { language: "javascript", code: `[].reduce((sum, n) => sum + n); // TypeError: Reduce of empty array with no initial value` },
      right: { language: "javascript", code: `[].reduce((sum, n) => sum + n, 0); // 0` },
    },
    {
      title: "Passing a function that expects different parameters",
      explanation: "HOFs pass extra arguments (index, array). `parseInt` takes a radix as its second parameter, so it receives the index as radix.",
      wrong: { language: "javascript", code: `["10", "10", "10"].map(parseInt); // [10, NaN, 2]` },
      right: { language: "javascript", code: `["10", "10", "10"].map((s) => parseInt(s, 10)); // [10, 10, 10]\n// or .map(Number)` },
    },
  ],

  bestPractices: [
    "Choose the most specific method: `find` for one item, `some`/`every` for yes/no questions, `filter` for subsets, `map` for transformation, `reduce` only for folding into one value.",
    "Keep callbacks pure (no mutation of outer state) in `map`/`filter`/`reduce`; use `forEach` or a loop when the point is a side effect.",
    "Name non-trivial callbacks (`const isActive = (u) => u.active`) so pipelines read like sentences and stack traces are meaningful.",
    "Wrap functions with extra or optional parameters in an arrow (`map((s) => parseInt(s, 10))`) to control exactly which arguments they receive.",
    "In decorators and wrappers, forward `...args`, the return value and errors unchanged.",
  ],

  interview: [
    {
      question: "What is a higher-order function? Give examples.",
      answer: "A function that takes one or more functions as arguments, returns a function, or both. Built-in examples: `Array.prototype.map`, `filter`, `reduce`, `setTimeout`, `addEventListener`, `Function.prototype.bind`. Custom examples: `debounce`, `once`, `memoize`, Express middleware factories.",
      level: "beginner",
    },
    {
      question: "Why does `['1', '2', '3'].map(parseInt)` return `[1, NaN, NaN]`?",
      answer: "`map` calls the callback with `(element, index, array)`. `parseInt` interprets its second argument as the radix: `parseInt('1', 0)` uses the default radix 10 → 1, `parseInt('2', 1)` has an invalid radix → NaN, `parseInt('3', 2)` is not a valid binary digit → NaN.",
      level: "intermediate",
    },
    {
      question: "What is the difference between a synchronous and an asynchronous callback, and why should an API not mix them?",
      answer: "A synchronous callback runs before the HOF returns, on the same call stack. An asynchronous callback is invoked later from the event loop. If an API sometimes calls back synchronously (e.g. from a cache) and sometimes asynchronously, code after the call runs in an unpredictable order relative to the callback (the so-called \"Zalgo\" problem). Make it consistently async, for example by deferring cached results with `queueMicrotask` or returning a promise.",
      level: "advanced",
    },
    {
      question: "Is `forEach` slower than a `for` loop?",
      answer: "Usually not meaningfully in optimised code: V8 inlines the builtin and small callbacks. Differences appear in cold code or megamorphic call sites. The real differences are semantic: `forEach` cannot `break` or `await` sequentially, and it skips holes. Choose for readability and semantics, and measure before optimising.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "hof-ex-my-filter",
      title: "Implement filter yourself",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `myFilter(array, predicate)` that behaves like `array.filter(predicate)`: it returns a **new** array with the elements for which `predicate(element, index, array)` returns a truthy value. Do not use the built-in `filter`.",
      requirements: ["Do not call `Array.prototype.filter`", "Pass `(element, index, array)` to the predicate", "Return a new array and do not mutate the input"],
      input: "myFilter([1, 2, 3, 4], (n) => n % 2 === 0)",
      expectedOutput: "[2, 4]",
      starter: `function myFilter(array, predicate) {
  const result = [];
  return result;
}
`,
      hints: ["Loop with a `for` loop and keep an index `i`.", "Call `predicate(array[i], i, array)` and `push` the element when the result is truthy."],
      tests: [
        { description: "keeps even numbers", call: "myFilter([1, 2, 3, 4], (n) => n % 2 === 0)", expected: [2, 4] },
        { description: "predicate receives the index", call: `myFilter(["a", "b", "c", "d"], (_, i) => i > 1)`, expected: ["c", "d"] },
        { description: "truthy return values count", call: `myFilter([0, "x", "", null, 5], (v) => v)`, expected: ["x", 5] },
        { description: "does not mutate input", call: "(() => { const a = [1, 2, 3]; myFilter(a, () => false); return a; })()", expected: [1, 2, 3], hidden: true },
        { description: "predicate receives the array", call: "myFilter([1, 2, 3], (n, i, arr) => arr.length === 3)", expected: [1, 2, 3], hidden: true },
      ],
      solution: `function myFilter(array, predicate) {
  const result = [];
  for (let i = 0; i < array.length; i++) {
    if (predicate(array[i], i, array)) {
      result.push(array[i]);
    }
  }
  return result;
}`,
      explanation: "This is essentially what the built-in does (minus hole handling and `thisArg`): loop once, ask the callback about each element, collect the ones that pass. Writing it yourself makes it clear that `filter` is just a loop with a pluggable test, and that the callback receives three arguments.",
    },
    {
      kind: "code",
      id: "hof-ex-pipeline",
      title: "Report from raw data",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `topCustomers(orders, minTotal)` that takes orders shaped `{ customer, amount }` and returns an array of customer names whose **total spend** is at least `minTotal`, sorted by total descending (ties: alphabetical by name). Use array HOFs (`reduce`, `filter`, `map`, `sort`/`toSorted`) rather than manual index loops.",
      requirements: ["Sum amounts per customer", "Keep customers with total >= minTotal", "Sort by total descending, then by name ascending", "Return names only"],
      input: `topCustomers([{ customer: "ann", amount: 50 }, { customer: "bob", amount: 30 }, { customer: "ann", amount: 20 }, { customer: "cy", amount: 70 }], 60)`,
      expectedOutput: `["ann", "cy"]`,
      starter: `function topCustomers(orders, minTotal) {
  return orders.map((o) => o.customer);
}
`,
      hints: [
        "First build totals with `reduce` into an object: `totals[o.customer] = (totals[o.customer] ?? 0) + o.amount`.",
        "Then `Object.entries(totals)` gives `[name, total]` pairs to `filter`, sort and `map`.",
        "Comparator: `(a, b) => b[1] - a[1] || a[0].localeCompare(b[0])`.",
      ],
      tests: [
        { description: "ties sort alphabetically", call: `topCustomers([{ customer: "ann", amount: 50 }, { customer: "bob", amount: 30 }, { customer: "ann", amount: 20 }, { customer: "cy", amount: 70 }], 60)`, expected: ["ann", "cy"] },
        { description: "sorted by total descending", call: `topCustomers([{ customer: "a", amount: 10 }, { customer: "b", amount: 40 }, { customer: "c", amount: 25 }], 0)`, expected: ["b", "c", "a"] },
        { description: "no qualifying customers", call: `topCustomers([{ customer: "a", amount: 10 }], 100)`, expected: [] },
        { description: "empty input", call: "topCustomers([], 0)", expected: [], hidden: true },
        { description: "threshold is inclusive", call: `topCustomers([{ customer: "z", amount: 5 }, { customer: "z", amount: 5 }], 10)`, expected: ["z"], hidden: true },
      ],
      solution: `function topCustomers(orders, minTotal) {
  const totals = orders.reduce((acc, { customer, amount }) => {
    acc[customer] = (acc[customer] ?? 0) + amount;
    return acc;
  }, {});

  return Object.entries(totals)
    .filter(([, total]) => total >= minTotal)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name]) => name);
}`,
      explanation: "`reduce` folds the orders into a lookup of totals, then a pipeline filters, sorts and projects the names. The comparator returns the total difference, falling back to `localeCompare` when it is `0` (falsy). `Object.entries` creates a fresh array, so `sort` mutating it does not affect any input.",
    },
    {
      kind: "code",
      id: "hof-ex-memo-counter",
      title: "Decorator: count calls",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `withCallCount(fn)` that returns a new function behaving exactly like `fn` (same arguments, same return value) and exposing a `calls` property on the returned function that counts how many times it has been called.",
      requirements: ["Return a new function", "Forward all arguments and the return value", "Expose and update a `calls` property on the returned function"],
      input: "const f = withCallCount(Math.max); f(1, 5); f(2); f.calls",
      expectedOutput: "2",
      starter: `function withCallCount(fn) {
  return fn;
}
`,
      hints: ["Create `const wrapped = (...args) => { ... }` and set `wrapped.calls = 0` before returning it.", "Inside, increment `wrapped.calls` and `return fn(...args)`."],
      tests: [
        { description: "counts calls", call: "(() => { const f = withCallCount(Math.max); f(1, 5); f(2); return f.calls; })()", expected: 2 },
        { description: "forwards arguments and return value", call: "withCallCount((a, b, c) => a + b + c)(1, 2, 3)", expected: 6 },
        { description: "starts at zero", call: "withCallCount(() => 1).calls", expected: 0 },
        { description: "independent counters", call: "(() => { const g = (x) => x; const a = withCallCount(g); const b = withCallCount(g); a(1); a(2); b(3); return [a.calls, b.calls]; })()", expected: [2, 1], hidden: true },
      ],
      solution: `function withCallCount(fn) {
  const wrapped = (...args) => {
    wrapped.calls++;
    return fn(...args);
  };
  wrapped.calls = 0;
  return wrapped;
}`,
      explanation: "Functions are objects, so the wrapper can carry its own `calls` property. Each call to `withCallCount` creates a new wrapper with its own counter. Forwarding with `...args` keeps the wrapper transparent: it works for any number of arguments. This is the core of spy utilities such as `vi.fn()` / `jest.fn()`.",
    },
  ],

  quiz: [
    {
      id: "hof-q-order",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "In what order are the letters logged?",
      code: { language: "javascript", code: `setTimeout(() => console.log("A"), 0);\n[1].forEach(() => console.log("B"));\nconsole.log("C");` },
      options: ["A B C", "B C A", "B A C", "C B A"],
      answer: 1,
      optionNotes: ["`setTimeout` callbacks never run before the current script finishes.", null, "The timer callback waits until all synchronous code is done.", "`forEach` runs its callback immediately, before the next line."],
      explanation: "`forEach` calls back synchronously (B), then the script logs C, and only then does the event loop run the timer callback (A).",
    },
    {
      id: "hof-q-definition",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which of these are higher-order functions? (Select all that apply)",
      options: ["`Array.prototype.map`", "`Math.max`", "`(f) => (x) => f(f(x))`", "`setTimeout`"],
      answers: [0, 2, 3],
      optionNotes: [null, "`Math.max` takes and returns numbers only.", null, null],
      explanation: "A HOF takes and/or returns a function. `map` and `setTimeout` take callbacks; the arrow in option 3 both takes a function `f` and returns a new function that applies it twice.",
    },
    {
      id: "hof-q-reduce",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this return?",
      code: { language: "javascript", code: `["a", "bb", "ccc"].reduce((acc, s) => acc + s.length, 0);` },
      options: ["\"0abbccc\"", "6", "3", "\"abbccc\""],
      answer: 1,
      explanation: "The accumulator starts at `0` and adds each string's length: 0 + 1 + 2 + 3 = 6.",
    },
    {
      id: "hof-q-parseint",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "`[\"7\", \"8\", \"9\"].map(parseInt)` returns `[7, NaN, NaN]`. What is the cause?",
      options: ["`parseInt` cannot parse single digits", "`map` passes the index as `parseInt`'s radix argument", "`map` skips some elements", "Strings must be trimmed first"],
      answer: 1,
      explanation: "The callback receives `(element, index, array)`. `parseInt(\"8\", 1)` has an invalid radix and `parseInt(\"9\", 2)` has an invalid binary digit. Use `.map(Number)` or `.map((s) => parseInt(s, 10))`.",
    },
    {
      id: "hof-q-foreach-return",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`forEach` returns a new array containing the values returned by its callback.",
      answer: false,
      explanation: "`forEach` always returns `undefined`. Use `map` to collect transformed values.",
    },
    {
      id: "hof-q-complete",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which array method returns `true` as soon as **one** element passes the test and stops checking the rest?",
      accepted: ["some", "Array.prototype.some", ".some", "some()"],
      explanation: "`some` short-circuits on the first truthy callback result; `every` short-circuits on the first falsy one.",
    },
  ],

  recap: [
    "Functions are first-class values: store, pass and return them like any other value.",
    "A callback is a function passed to be called later; sync callbacks run before the HOF returns, async ones run from the event loop.",
    "A higher-order function takes and/or returns functions: map, filter, reduce, setTimeout, addEventListener.",
    "Pass `fn`, not `fn()`; wrap in an arrow to control arguments.",
    "Function factories and decorators return new functions that remember their creation scope.",
    "Always give `reduce` an initial value and always `return` from map/reduce callbacks.",
  ],

  flashcards: [
    { id: "hof-fc-def", kind: "definition", front: "Higher-order function", back: "A function that takes a function as an argument, returns a function, or both." },
    { id: "hof-fc-first-class", kind: "concept", front: "What does 'functions are first-class' mean?", back: "Functions are values: they can be assigned, stored in data structures, passed as arguments and returned." },
    { id: "hof-fc-error-first", kind: "concept", front: "Error-first callback convention", back: "Node.js style: `(err, result) => {}`. `err` is `null` on success; check it before using the result." },
    { id: "hof-fc-reduce", kind: "syntax", front: "Sum an array with reduce", back: "`nums.reduce((sum, n) => sum + n, 0)`: always pass the initial value." },
    { id: "hof-fc-call-vs-pass", kind: "mistake", front: "`setTimeout(update(), 1000)`: what is wrong?", back: "`update()` runs immediately and its return value is passed. Pass `update` or `() => update()`." },
  ],

  references: [
    { label: "MDN: Callback function", url: "https://developer.mozilla.org/en-US/docs/Glossary/Callback_function" },
    { label: "MDN: First-class function", url: "https://developer.mozilla.org/en-US/docs/Glossary/First-class_Function" },
    { label: "MDN: Array.prototype.reduce", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce" },
    { label: "MDN: Object.groupBy", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/groupBy" },
  ],
};

export default callbacksAndHigherOrderFunctions;
