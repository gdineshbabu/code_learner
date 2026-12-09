import type { Lesson } from "@/types/content";

const pureFunctionsAndComposition: Lesson = {
  slug: "pure-functions-and-composition",
  title: "Pure Functions, Side Effects and Function Composition",
  level: "intermediate",
  minutes: 35,
  summary: "Write predictable functions without side effects, update data immutably, and build complex behaviour by composing small functions with compose and pipe.",
  objectives: [
    "Identify pure and impure functions and name the side effects that make a function impure",
    "Explain referential transparency and why pure functions are easier to test, cache and parallelise",
    "Update arrays and objects without mutation",
    "Implement and use `compose` and `pipe`, and recognise currying and partial application",
  ],
  keyConcepts: ["Pure function", "Side effect", "Referential transparency", "Immutability", "Function composition", "compose / pipe", "Point-free style", "Currying", "Partial application"],

  what: `A **pure function** satisfies two rules:

1. **Same inputs, same output.** Its result depends only on its arguments, never on hidden state such as global variables, the clock or random numbers.
2. **No side effects.** It does not change anything outside itself: no mutating arguments or globals, no I/O (network, files, DOM, console), no throwing based on external state.

**Function composition** is combining small functions into a bigger one, where the output of one becomes the input of the next: \`compose(f, g)(x)\` is \`f(g(x))\`. Pure functions compose safely because each step depends only on what it receives.`,

  why: `Most bugs come from state changing in ways the reader did not expect. Pure functions remove that whole category:

- **Testable:** call it with inputs, assert the output. No mocks, no setup, no teardown.
- **Predictable and debuggable:** you can reason about a call in isolation.
- **Cacheable:** a pure function's result can be memoised safely (React's \`useMemo\`, selector libraries).
- **Safe for frameworks:** React requires components and reducers to be pure during rendering; Redux reducers must return new state instead of mutating; React Strict Mode deliberately calls render functions twice to expose impurities.

Real programs *need* side effects (saving data, rendering, logging). The production approach is to keep a **pure core** of business logic and push side effects to a thin **imperative shell** at the edges. Composition then lets you build features by snapping small, tested pieces together.`,

  how: `Purity is a property you maintain by discipline; the engine does not enforce it.

- To avoid **hidden inputs**, pass everything the function needs as arguments (including "now" or a random seed, when relevant).
- To avoid **mutation**, create new values: \`[...arr, item]\` instead of \`push\`, \`{ ...obj, key: value }\` instead of assignment, \`toSorted()\` instead of \`sort()\`.
- To avoid **I/O**, return data that describes what should happen and let the caller perform it.

Composition works because functions are values. \`pipe(f, g, h)\` returns a new function that, when called with \`x\`, runs \`reduce\` over the list: \`x → f(x) → g(f(x)) → h(g(f(x)))\`. \`compose\` is the same with the list reversed (right to left, matching mathematical notation \`f ∘ g\`). Composition requires each function to take **one** input and return **one** output; **currying** and **partial application** adapt multi-argument functions to that shape.`,

  subtopics: [
    {
      title: "Pure functions and side effects",
      body: `Common side effects and hidden inputs that make a function impure:

| Impurity | Example |
|---|---|
| Mutating an argument | \`items.push(x)\`, \`user.age++\` |
| Reading or writing outer state | \`total += price\` on a module variable |
| Non-determinism | \`Date.now()\`, \`Math.random()\`, \`crypto.randomUUID()\` |
| I/O | \`console.log\`, \`fetch\`, DOM updates, \`localStorage\` |
| Mutating built-in methods | \`arr.sort()\`, \`arr.reverse()\`, \`arr.splice()\` |

Purity is about *observable* behaviour. A function can use local mutable variables and loops internally and still be pure, as long as nothing outside can observe the mutation.`,
    },
    {
      title: "Referential transparency",
      body: `An expression is **referentially transparent** if it can be replaced by its value without changing the program's behaviour. If \`add(2, 3)\` is pure, every occurrence can be replaced by \`5\`. That is what makes memoisation, common-subexpression elimination and safe refactoring possible.

\`getUserCount()\` that reads from a database is *not* referentially transparent: replacing it with today's value would break tomorrow.`,
    },
    {
      title: "Immutability: updating data without mutation",
      body: `Pure functions that "change" data return **new** arrays and objects. Modern JavaScript has non-mutating methods for almost everything:

| Mutating | Non-mutating alternative |
|---|---|
| \`arr.push(x)\` | \`[...arr, x]\` |
| \`arr.splice(i, 1)\` | \`arr.filter((_, j) => j !== i)\` or \`arr.toSpliced(i, 1)\` (ES2023) |
| \`arr.sort()\` / \`reverse()\` | \`arr.toSorted()\` / \`toReversed()\` (ES2023) |
| \`arr[i] = v\` | \`arr.with(i, v)\` (ES2023) |
| \`obj.key = v\` | \`{ ...obj, key: v }\` |
| \`delete obj.key\` | \`const { key, ...rest } = obj\` |

\`Object.freeze\` can enforce immutability at runtime, but it is shallow and mostly used in development or for constants.`,
    },
    {
      title: "Function composition: compose and pipe",
      body: `\`pipe\` applies functions **left to right** (reads like a recipe); \`compose\` applies them **right to left** (mirrors \`f(g(x))\`). Both are one-liners with \`reduce\`. Composed pipelines are easy to extend: add, remove or reorder steps without touching the others.

Writing \`pipe(trim, toLowerCase, slugify)\` without mentioning the data argument is called **point-free style**. It is concise for short pipelines but can hurt readability when overused; name intermediate functions well.

> [!NOTE]
> A native pipeline operator (\`|>\`) has been discussed in TC39 for years and is still a Stage 2 proposal. Until it lands, \`pipe\` helpers (or libraries such as Ramda and fp-ts) fill the gap.`,
      code: {
        language: "javascript",
        code: `const pipe = (...fns) => (input) => fns.reduce((value, fn) => fn(value), input);
const compose = (...fns) => (input) => fns.reduceRight((value, fn) => fn(value), input);`,
      },
    },
    {
      title: "Currying and partial application (preview)",
      body: `**Partial application** fixes some arguments of a function to produce a function of fewer arguments: \`const addTax = (rate) => (price) => price * (1 + rate)\`, then \`addTax(0.2)\` is ready for \`map\` or \`pipe\`. \`fn.bind(null, a)\` also partially applies.

**Currying** transforms an \`n\`-argument function into a chain of \`n\` one-argument functions: \`add(a, b, c)\` becomes \`add(a)(b)(c)\`. Both rely on closures, which get a full lesson in the Closures module.`,
    },
  ],

  syntax: {
    body: "Pure helpers, immutable updates, and a reusable `pipe`.",
    code: {
      language: "javascript",
      code: `// pure: depends only on inputs, changes nothing outside
const applyDiscount = (price, percent) => price * (1 - percent / 100);

// immutable updates
const addItem = (cart, item) => ({ ...cart, items: [...cart.items, item] });
const removeAt = (list, index) => list.filter((_, i) => i !== index);

// composition helpers
const pipe = (...fns) => (x) => fns.reduce((v, f) => f(v), x);
const compose = (...fns) => (x) => fns.reduceRight((v, f) => f(v), x);

// partial application to fit one-argument pipelines
const multiplyBy = (factor) => (n) => n * factor;
const process = pipe(multiplyBy(2), (n) => n + 1);
process(5); // 11`,
    },
  },

  examples: [
    {
      id: "pc-pure-vs-impure",
      title: "Spotting impurity",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `let taxRate = 0.2;

// Impure: hidden input (taxRate can change between calls)
function priceWithTaxImpure(price) {
  return price * (1 + taxRate);
}

// Pure: everything it needs is an argument
function priceWithTax(price, rate) {
  return price * (1 + rate);
}

console.log(priceWithTaxImpure(100), priceWithTax(100, 0.2));
taxRate = 0.25;
console.log(priceWithTaxImpure(100), priceWithTax(100, 0.2));

// Impure: mutates its argument
function addTagImpure(post, tag) {
  post.tags.push(tag);
  return post;
}
// Pure: returns a new object
const addTag = (post, tag) => ({ ...post, tags: [...post.tags, tag] });

const post = { title: "Hello", tags: ["intro"] };
const tagged = addTag(post, "js");
console.log(post.tags, tagged.tags);
addTagImpure(post, "oops");
console.log(post.tags);`,
      expectedOutput: `120 120
125 120
[ 'intro' ] [ 'intro', 'js' ]
[ 'intro', 'oops' ]`,
      explanation: "The impure version gives a different answer for the same argument after `taxRate` changes; the pure version cannot. `addTag` copies the post and its `tags` array, so the original is untouched, whereas `addTagImpure` silently modifies the caller's object. In a React app the impure version would also fail to trigger a re-render, because the object reference does not change.",
    },
    {
      id: "pc-pipe-compose",
      title: "Building a slug generator with pipe and compose",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const pipe = (...fns) => (input) => fns.reduce((value, fn) => fn(value), input);
const compose = (...fns) => (input) => fns.reduceRight((value, fn) => fn(value), input);

const trim = (s) => s.trim();
const lower = (s) => s.toLowerCase();
const stripAccents = (s) => s.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "");
const hyphenate = (s) => s.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const slugify = pipe(trim, lower, stripAccents, hyphenate);
const slugifyRtl = compose(hyphenate, stripAccents, lower, trim);

console.log(slugify("  Crème Brûlée: A Recipe!  "));
console.log(slugifyRtl("  Crème Brûlée: A Recipe!  "));
console.log(pipe()(42));`,
      expectedOutput: `creme-brulee-a-recipe
creme-brulee-a-recipe
42`,
      explanation: "Each step is a tiny pure function that is trivial to test alone. `pipe` lists them in execution order, `compose` in mathematical order, and both produce the same result. With no functions, `pipe()` is the identity function, because `reduce` simply returns the initial value.",
    },
    {
      id: "pc-memoize",
      title: "Purity makes caching safe",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function memoize(fn) {
  const cache = new Map();
  return (arg) => {
    if (cache.has(arg)) return cache.get(arg);
    const result = fn(arg);
    cache.set(arg, result);
    return result;
  };
}

let work = 0;
const slowSquare = (n) => {
  work++;
  return n * n;
};
const fastSquare = memoize(slowSquare);
console.log(fastSquare(9), fastSquare(9), fastSquare(4));
console.log("computations:", work);

// Caching an impure function returns stale data:
let stock = 5;
const getStock = memoize((sku) => stock);
console.log(getStock("A1"));
stock = 0;
console.log(getStock("A1"), "(stale, real stock is", stock + ")");`,
      expectedOutput: `81 81 16
computations: 2
5
5 (stale, real stock is 0)`,
      explanation: "Because `slowSquare` is pure, a stored result is always correct, so the second `fastSquare(9)` skips the work. `getStock` depends on outside state, so caching it is a bug: the memoised version keeps returning 5 after the stock changed. Only memoise referentially transparent functions.",
    },
    {
      id: "pc-pure-core",
      title: "Real-world: pure core, imperative shell",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// ---- Pure core: business rules, easy to unit test ----
const pipe = (...fns) => (x) => fns.reduce((v, f) => f(v), x);

const addLine = (sku, qty, price) => (cart) => ({
  ...cart,
  lines: [...cart.lines, { sku, qty, price }],
});
const applyCoupon = (code) => (cart) =>
  code === "SAVE10" ? { ...cart, discount: 0.1 } : cart;
const withTotals = (cart) => {
  const subtotal = cart.lines.reduce((sum, l) => sum + l.qty * l.price, 0);
  const total = Math.round(subtotal * (1 - cart.discount) * 100) / 100;
  return { ...cart, subtotal, total };
};

const checkout = pipe(
  addLine("book", 2, 12.5),
  addLine("pen", 3, 1.2),
  applyCoupon("SAVE10"),
  withTotals,
);

// ---- Imperative shell: side effects live at the edge ----
const emptyCart = Object.freeze({ lines: [], discount: 0 });
const result = checkout(emptyCart);
console.log(result.subtotal, result.total);
console.log(emptyCart.lines.length, result.lines.length);`,
      expectedOutput: `28.6 25.74
0 2`,
      explanation: "Every cart operation is a pure function from cart to cart, partially applied with its parameters so it fits `pipe`. The checkout flow is just a list of steps; adding shipping rules is one more function. The input cart is frozen and never modified. Only the shell (here `console.log`; in a real app an HTTP response or a database write) performs side effects. This is the same shape as Redux reducers and many backend domain layers.",
    },
  ],

  internals: `### Engines do not know your function is pure

JavaScript has no purity annotation. V8 can sometimes prove that a call has no side effects after inlining (and then eliminate or reorder work), but in general it must assume any call can mutate anything. Purity is a contract between developers, tooling and frameworks:

- **React** relies on it: Strict Mode in development double-invokes component bodies, initialisers and reducers to surface impure code.
- **Bundlers** use \`/*#__PURE__*/\` annotations and the \`sideEffects\` field in \`package.json\` to know which calls and modules can be removed by tree-shaking when unused.

### Cost of immutability

Spreading copies references, not deep data, so an immutable update of one property in a 10-key object allocates one new object of 10 slots; nested data is shared between old and new versions (**structural sharing**). Modern generational garbage collectors make these short-lived allocations cheap (see *Memory and Garbage Collection* in the Scope module). For very large collections updated in hot loops, a local mutable accumulator inside an otherwise pure function is a common, safe optimisation.

### How pipe evaluates

\`pipe(f, g, h)\` does nothing until called; it captures \`fns\` in a closure. On each call, \`reduce\` threads the value through the array, so a pipeline of \`n\` functions adds \`n\` ordinary calls. TurboFan can inline small steps, so well-written pipelines are rarely a performance concern.`,

  mistakes: [
    {
      title: "Using sort() or reverse() inside a 'pure' function",
      explanation: "`sort` and `reverse` mutate the array in place, so the caller's data changes order unexpectedly.",
      wrong: { language: "javascript", code: `const byPrice = (products) => products.sort((a, b) => a.price - b.price);` },
      right: { language: "javascript", code: `const byPrice = (products) => products.toSorted((a, b) => a.price - b.price);\n// before ES2023: [...products].sort(...)` },
    },
    {
      title: "Hidden time and randomness",
      explanation: "`Date.now()` or `Math.random()` inside business logic makes results non-repeatable and tests flaky. Inject them as arguments.",
      wrong: { language: "javascript", code: `function isExpired(token) {\n  return token.expiresAt < Date.now();\n}` },
      right: { language: "javascript", code: `function isExpired(token, now) {\n  return token.expiresAt < now;\n}\nisExpired(token, Date.now()); // the impure call lives at the edge` },
    },
    {
      title: "Composing in the wrong order",
      explanation: "`compose` runs right to left, `pipe` left to right. Mixing them up silently applies steps in the wrong order.",
      wrong: { language: "javascript", code: `const format = compose(trim, lower, addExclamation); // addExclamation runs FIRST` },
      right: { language: "javascript", code: `const format = pipe(trim, lower, addExclamation); // reads in execution order` },
    },
    {
      title: "Assuming Object.freeze makes data deeply immutable",
      explanation: "`Object.freeze` is shallow: nested objects remain mutable. In sloppy mode writes to frozen properties fail silently; in strict mode they throw.",
    },
  ],

  bestPractices: [
    "Keep business logic pure and push I/O, time, randomness and logging to the edges of the program.",
    "Pass dependencies such as `now`, configuration or IDs as arguments instead of reading globals.",
    "Use non-mutating methods (`toSorted`, `toReversed`, `with`, `toSpliced`, spread) when working with data you did not create.",
    "Compose small, well-named single-purpose functions; prefer `pipe` for readability because it lists steps in execution order.",
    "Only memoise functions that are referentially transparent.",
  ],

  interview: [
    {
      question: "What is a pure function? Is a function that uses a local loop variable pure?",
      answer: "A pure function returns the same output for the same inputs and has no observable side effects. Local mutation is fine: if a function creates an array, pushes into it in a loop and returns it, nothing outside can observe the mutation, so it is still pure.",
      level: "beginner",
    },
    {
      question: "Why does React require components and reducers to be pure?",
      answer: "React may call render functions multiple times, in any order, discard results (concurrent rendering), or reuse cached results. That is only safe if rendering has no side effects and depends only on props, state and context. Reducers must return new state so React can detect changes by reference comparison. Side effects belong in event handlers or effects.",
      level: "intermediate",
    },
    {
      question: "Implement `compose` and explain how it differs from `pipe`.",
      answer: "`const compose = (...fns) => (x) => fns.reduceRight((v, f) => f(v), x);` It applies functions right to left, so `compose(f, g)(x) === f(g(x))`. `pipe` uses `reduce` and applies them left to right, which matches reading order.",
      level: "intermediate",
    },
    {
      question: "What is the difference between currying and partial application?",
      answer: "Partial application fixes some arguments of a function and returns a function of the remaining ones (any arity). Currying converts an n-ary function into a sequence of unary functions, `f(a, b, c)` → `f(a)(b)(c)`. A curried function makes partial application trivial, but they are distinct ideas.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "pc-ex-immutable-task",
      title: "Immutable task updates",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write two **pure** functions. `toggleTask(tasks, id)` returns a new array where the task with that `id` has its `done` flag flipped (other tasks keep their identity). `removeTask(tasks, id)` returns a new array without that task. Neither may mutate the input array or any task object.",
      requirements: ["Return new arrays", "Copy only the task that changes", "Do not mutate inputs"],
      input: `toggleTask([{ id: 1, done: false }], 1)`,
      expectedOutput: `[{ id: 1, done: true }]`,
      starter: `function toggleTask(tasks, id) {
  const task = tasks.find((t) => t.id === id);
  task.done = !task.done;
  return tasks;
}

function removeTask(tasks, id) {
  const index = tasks.findIndex((t) => t.id === id);
  tasks.splice(index, 1);
  return tasks;
}
`,
      hints: ["`map` over the tasks and return `{ ...t, done: !t.done }` for the matching id, `t` otherwise.", "`filter` keeps every task whose id is different."],
      tests: [
        { description: "toggles the matching task", call: `toggleTask([{ id: 1, done: false }, { id: 2, done: true }], 1)`, expected: [{ id: 1, done: true }, { id: 2, done: true }] },
        { description: "removes the matching task", call: `removeTask([{ id: 1 }, { id: 2 }, { id: 3 }], 2)`, expected: [{ id: 1 }, { id: 3 }] },
        { description: "toggle does not mutate", call: `(() => { const t = [{ id: 1, done: false }]; toggleTask(t, 1); return t[0].done; })()`, expected: false },
        { description: "remove does not mutate", call: `(() => { const t = [{ id: 1 }, { id: 2 }]; removeTask(t, 1); return t.length; })()`, expected: 2, hidden: true },
        { description: "unchanged tasks keep identity", call: `(() => { const t = [{ id: 1, done: false }, { id: 2, done: false }]; const r = toggleTask(t, 1); return [r !== t, r[0] !== t[0], r[1] === t[1]]; })()`, expected: [true, true, true], hidden: true },
      ],
      solution: `function toggleTask(tasks, id) {
  return tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
}

function removeTask(tasks, id) {
  return tasks.filter((t) => t.id !== id);
}`,
      explanation: "`map` and `filter` always return new arrays. Only the changed task is copied with spread; the others are reused by reference (structural sharing), which is exactly what React and Redux expect: changed items get a new identity, unchanged ones keep theirs so memoised components can skip re-rendering.",
    },
    {
      kind: "code",
      id: "pc-ex-pipe",
      title: "Implement pipe and compose",
      difficulty: "medium",
      language: "javascript",
      prompt: "Implement `pipe(...fns)` (left to right) and `compose(...fns)` (right to left). Each returns a function of one argument. With no functions, both return the identity function.",
      requirements: ["Use rest parameters", "`pipe(f, g)(x)` equals `g(f(x))`", "`compose(f, g)(x)` equals `f(g(x))`", "Zero functions → identity"],
      input: "pipe((x) => x + 1, (x) => x * 2)(3)",
      expectedOutput: "8",
      starter: `function pipe(...fns) {
  return (x) => x;
}

function compose(...fns) {
  return (x) => x;
}
`,
      hints: ["`fns.reduce((value, fn) => fn(value), x)` runs left to right.", "`reduceRight` runs right to left, which is all `compose` needs."],
      tests: [
        { description: "pipe runs left to right", call: "pipe((x) => x + 1, (x) => x * 2)(3)", expected: 8 },
        { description: "compose runs right to left", call: "compose((x) => x + 1, (x) => x * 2)(3)", expected: 7 },
        { description: "works with strings", call: `pipe((s) => s.trim(), (s) => s.toUpperCase(), (s) => s + "!")("  hi ")`, expected: "HI!" },
        { description: "no functions is identity", call: "[pipe()(5), compose()(\"x\")]", expected: [5, "x"], hidden: true },
        { description: "pipelines are reusable", call: "(() => { const inc2 = pipe((x) => x + 1, (x) => x + 1); return [inc2(0), inc2(10)]; })()", expected: [2, 12], hidden: true },
      ],
      solution: `function pipe(...fns) {
  return (x) => fns.reduce((value, fn) => fn(value), x);
}

function compose(...fns) {
  return (x) => fns.reduceRight((value, fn) => fn(value), x);
}`,
      explanation: "Both helpers capture the list of functions and return a new function. When called, `reduce` threads the value through each step and returns the final result; with an empty list it returns the initial value unchanged, which is why zero functions yields the identity.",
    },
    {
      kind: "code",
      id: "pc-ex-purify",
      title: "Make it pure",
      difficulty: "hard",
      language: "javascript",
      prompt: "The starter `summarise` is impure: it sorts its input in place, reads a global `currency`, and uses `Date.now()`. Rewrite it as a pure function `summarise(transactions, { currency, now })` that returns `{ count, total, largest, label }` where `total` is the sum of amounts, `largest` is the largest amount (or `null` when empty), and `label` is a string of the form `\"<count> transactions, <currency><total> as of <now>\"` (for example `\"2 transactions, $25 as of 1000\"`). The input array must keep its original order.",
      requirements: ["No mutation of `transactions`", "No reading of globals or the clock", "Same output for the same inputs"],
      input: `summarise([{ amount: 5 }, { amount: 20 }], { currency: "$", now: 1000 })`,
      expectedOutput: `{ count: 2, total: 25, largest: 20, label: "2 transactions, $25 as of 1000" }`,
      starter: `var currency = "$";
function summarise(transactions) {
  transactions.sort((a, b) => b.amount - a.amount);
  const total = transactions.reduce((s, t) => s + t.amount, 0);
  const count = transactions.length;
  return {
    count,
    total,
    largest: count ? transactions[0].amount : null,
    label: \`\${count} transactions, \${currency}\${total} as of \${Date.now()}\`,
  };
}
`,
      hints: [
        "Take `{ currency, now }` as a destructured second parameter.",
        "You do not need sorting at all: `Math.max(...amounts)` or a `reduce` finds the largest.",
        "Handle the empty array before computing `largest`.",
      ],
      tests: [
        { description: "summarises transactions", call: `summarise([{ amount: 5 }, { amount: 20 }], { currency: "$", now: 1000 })`, expected: { count: 2, total: 25, largest: 20, label: "2 transactions, $25 as of 1000" } },
        { description: "does not reorder the input", call: `(() => { const t = [{ amount: 1 }, { amount: 9 }, { amount: 4 }]; summarise(t, { currency: "€", now: 0 }); return t.map((x) => x.amount); })()`, expected: [1, 9, 4] },
        { description: "empty input", call: `summarise([], { currency: "£", now: 5 })`, expected: { count: 0, total: 0, largest: null, label: "0 transactions, £0 as of 5" } },
        { description: "deterministic: same input, same output", call: `(() => { const t = [{ amount: 3 }]; const o = { currency: "$", now: 42 }; return JSON.stringify(summarise(t, o)) === JSON.stringify(summarise(t, o)); })()`, expected: true, hidden: true },
        { description: "currency comes from the argument", call: `summarise([{ amount: 2 }], { currency: "¥", now: 7 }).label`, expected: "1 transactions, ¥2 as of 7", hidden: true },
      ],
      solution: `function summarise(transactions, { currency, now }) {
  const count = transactions.length;
  const total = transactions.reduce((sum, t) => sum + t.amount, 0);
  const largest = count === 0
    ? null
    : transactions.reduce((max, t) => (t.amount > max ? t.amount : max), -Infinity);
  return {
    count,
    total,
    largest,
    label: \`\${count} transactions, \${currency}\${total} as of \${now}\`,
  };
}`,
      explanation: "All inputs are now explicit parameters, so tests can pass a fixed `now` and get repeatable output. Finding the maximum with `reduce` avoids the in-place `sort`, which also turns an O(n log n) step into O(n). The caller decides where `currency` and `Date.now()` come from, keeping the impure parts at the edge.",
    },
  ],

  quiz: [
    {
      id: "pc-q-pure",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which of these functions are pure? (Select all that apply)",
      options: [
        "`(a, b) => a + b`",
        "`(list) => list.sort()`",
        "`(user) => ({ ...user, active: true })`",
        "`() => Math.random() > 0.5`",
        "`(n) => { const out = []; for (let i = 0; i < n; i++) out.push(i); return out; }`",
      ],
      answers: [0, 2, 4],
      optionNotes: [null, "`sort` mutates the caller's array.", null, "Different result on each call.", null],
      explanation: "Pure functions depend only on inputs and have no observable side effects. Local mutation (option 5) is invisible to the caller, so it stays pure.",
    },
    {
      id: "pc-q-compose",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is the result?",
      code: { language: "javascript", code: `const compose = (...fns) => (x) => fns.reduceRight((v, f) => f(v), x);\nconst inc = (n) => n + 1;\nconst square = (n) => n * n;\ncompose(inc, square)(3);` },
      options: ["16", "10", "9", "7"],
      answer: 1,
      optionNotes: ["That would be `pipe(inc, square)`: (3 + 1)².", null, "Both functions run.", "Not a combination of these steps."],
      explanation: "`compose` runs right to left: `square(3)` = 9, then `inc(9)` = 10.",
    },
    {
      id: "pc-q-memo",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "It is always safe to memoise a function as long as it is called with the same arguments.",
      answer: false,
      explanation: "Memoisation is only safe for referentially transparent (pure) functions. A function that reads outside state can return different results for the same arguments, and a cache would serve stale values.",
    },
    {
      id: "pc-q-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After calling `cheapestFirst(products)`, the product list on screen is reordered unexpectedly elsewhere in the app. Why?",
      code: { language: "javascript", code: `const cheapestFirst = (products) =>\n  products.sort((a, b) => a.price - b.price);` },
      options: ["The comparator is reversed", "`sort` mutates the original array in place", "`sort` converts prices to strings", "Arrow functions cannot call `sort`"],
      answer: 1,
      explanation: "`Array.prototype.sort` sorts in place and returns the same array. Use `toSorted` or sort a copy (`[...products].sort(...)`).",
    },
    {
      id: "pc-q-side-effect",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Any observable change a function makes outside itself (mutating an argument, writing to the console, sending a request) is called a ____ ____.",
      accepted: ["side effect", "side-effect", "side effects"],
      explanation: "Side effects are what make a function impure. Pure functions only compute and return a value.",
    },
    {
      id: "pc-q-scenario",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A pricing function calls `Date.now()` to decide whether a sale is active, and its unit tests fail randomly near midnight. What is the best fix?",
      options: ["Retry the tests", "Pass the current time as a parameter and call `Date.now()` in the caller", "Cache the result of `Date.now()` in a module variable", "Use `new Date()` instead of `Date.now()`"],
      answer: 1,
      explanation: "Injecting time makes the function pure and deterministic: tests pass fixed timestamps, while production passes `Date.now()` from the edge.",
    },
  ],

  recap: [
    "Pure functions: same inputs → same output, and no observable side effects.",
    "Referential transparency means a call can be replaced by its value, enabling caching and safe refactoring.",
    "Update data immutably with spread, map, filter and ES2023's toSorted/toReversed/with/toSpliced.",
    "`pipe` composes left to right, `compose` right to left; both are one-line reduces.",
    "Partial application and currying adapt multi-argument functions to one-argument pipelines.",
    "Keep a pure core and push side effects (I/O, time, randomness) to the edges.",
  ],

  flashcards: [
    { id: "pc-fc-pure", kind: "definition", front: "Two rules of a pure function", back: "1) Same inputs always give the same output. 2) No observable side effects." },
    { id: "pc-fc-rt", kind: "concept", front: "Referential transparency", back: "An expression can be replaced by its value without changing program behaviour." },
    { id: "pc-fc-pipe", kind: "syntax", front: "One-line `pipe`", back: "`const pipe = (...fns) => (x) => fns.reduce((v, f) => f(v), x);`" },
    { id: "pc-fc-sort", kind: "mistake", front: "Why is `(arr) => arr.sort()` impure?", back: "`sort` mutates the input array in place. Use `toSorted()` or sort a copy." },
    { id: "pc-fc-partial", kind: "interview", front: "Currying vs partial application", back: "Partial application fixes some arguments. Currying turns `f(a, b, c)` into `f(a)(b)(c)`." },
  ],

  references: [
    { label: "MDN glossary: Side effect", url: "https://developer.mozilla.org/en-US/docs/Glossary/Side_effect" },
    { label: "react.dev: Keeping Components Pure", url: "https://react.dev/learn/keeping-components-pure" },
    { label: "MDN: Array.prototype.toSorted", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted" },
    { label: "TC39 pipeline operator proposal", url: "https://github.com/tc39/proposal-pipeline-operator" },
  ],
};

export default pureFunctionsAndComposition;
