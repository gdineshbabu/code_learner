import type { Lesson } from "@/types/content";

const closurePatterns: Lesson = {
  slug: "closure-patterns",
  title: "Closure Patterns: Data Privacy, Function Factories and Memoization",
  level: "intermediate",
  minutes: 35,
  summary: "Apply closures to real problems: private state with the module pattern, configurable function factories, partial application and memoization caches.",
  objectives: [
    "Hide internal state behind a public API using closures (module pattern)",
    "Build function factories that specialise behaviour from configuration",
    "Implement partial application and currying with closures",
    "Write a correct memoize helper and explain cache keys, eviction and when memoization hurts",
  ],
  keyConcepts: ["Module pattern", "IIFE", "Data privacy", "Function factory", "Partial application", "Currying", "Memoization", "Cache key"],

  what: `Once you understand *what* a closure is, a handful of recurring **patterns** cover most real-world uses:

- **Data privacy** (the *module pattern*): variables declared in an outer function are invisible to the outside world; only the functions you return can touch them.
- **Function factories**: a function that takes configuration and returns a new, specialised function (\`makeMultiplier(2)\`, \`createValidator(rules)\`).
- **Partial application and currying**: fixing some arguments of a function now and supplying the rest later.
- **Memoization**: caching a function's results in a closure-held \`Map\` so repeated calls with the same input are instant.

Each pattern is the same mechanism, a function remembering its environment, used for a different goal.`,

  why: `These patterns solve everyday engineering problems:

- **Encapsulation without classes.** Before ES2022 private fields (\`#x\`), closures were the *only* way to make truly private state in JavaScript. They are still the lightest way to expose a minimal API, and they cannot be bypassed with reflection.
- **Configuration once, use many times.** Factories avoid passing the same options to every call and keep call sites small (\`const log = createLogger("db")\`).
- **Performance.** Memoization turns repeated expensive computations (recursive algorithms, parsing, derived data in UI selectors) into cache lookups. Libraries like Reselect and React's \`useMemo\` are built on this idea.
- **Composable APIs.** Partial application lets you build specific functions out of general ones, which is the foundation of functional-style code with \`map\`, \`filter\` and pipelines.`,

  how: `Every pattern follows the same three steps:

1. **An outer function runs** and creates an environment holding parameters (configuration) and local variables (state, caches).
2. **Inner functions are created** inside that call; their [[Environment]] slot points to the outer environment.
3. **The inner functions escape**: they are returned, placed on an object, or registered as callbacks. The outer environment stays alive as long as they do.

What differs is *what* the environment holds:

| Pattern | Environment holds | Inner function does |
|---|---|---|
| Module / privacy | mutable state | reads/writes state through a controlled API |
| Factory | configuration | uses configuration on every call |
| Partial application | some arguments | combines them with the remaining arguments |
| Memoization | a cache \`Map\` | checks the cache before computing |`,

  subtopics: [
    {
      title: "Closure examples you already use",
      body: `Closures appear everywhere, often without being named:

- \`array.filter((item) => item.price < maxPrice)\`: the arrow reads \`maxPrice\` from the enclosing scope.
- \`button.addEventListener("click", () => setCount(count + 1))\`: the handler remembers \`count\` and \`setCount\`.
- \`setTimeout(() => retry(attempt + 1), delay)\`: the timer callback remembers \`attempt\`.
- \`app.use(rateLimit({ max: 100 }))\`: the middleware returned by \`rateLimit\` remembers its options and its request counters.

Recognising these as closures explains their behaviour, including the bugs covered in the next lessons.`,
    },
    {
      title: "Data privacy and the module pattern",
      body: `The **module pattern** wraps state in a function scope and returns an object of functions (the public API). Historically it was written as an **IIFE** (Immediately Invoked Function Expression) so the scope was created once at load time:

\`\`\`js
const idGenerator = (function () {
  let lastId = 0;               // private
  return { next: () => ++lastId };
})();
\`\`\`

Today ES modules give each file its own scope, so top-level \`let\` in a module is already private to that module. The pattern is still common for *instances*: a factory like \`createStore()\` that returns an object of methods over private state.

**Closures vs \`#private\` fields:** both are truly private. Closures create new function objects per instance (slightly more memory), while class methods live once on the prototype. Closure-based privacy has no syntax for "same-class access" and does not work with \`instanceof\`; private fields do. Use whichever fits the design.`,
    },
    {
      title: "Function factories",
      body: `A **function factory** returns a new function specialised by its arguments. The configuration is read every time the produced function runs, but you only pass it once.

Factories are ideal for validators (\`minLength(8)\`), formatters (\`currencyFormatter("EUR")\`), API clients (\`createClient({ baseUrl, token })\`), and middleware. Because each call to the factory creates a new environment, factories also give each produced function its own independent state when needed.`,
      code: {
        language: "javascript",
        code: `const minLength = (n) => (value) => value.length >= n || \`Must be at least \${n} characters\`;
const matches = (re, msg) => (value) => re.test(value) || msg;

const passwordRules = [minLength(8), matches(/\\d/, "Must contain a digit")];
const errors = passwordRules.map((rule) => rule("abc")).filter((r) => r !== true);
// [ 'Must be at least 8 characters', 'Must contain a digit' ]`,
      },
    },
    {
      title: "Partial application and currying",
      body: `**Partial application** fixes some arguments of a function and returns a function that takes the rest. **Currying** transforms an n-argument function into a chain of one-argument functions: \`f(a, b, c)\` becomes \`f(a)(b)(c)\`.

Both are implemented with closures: each intermediate function remembers the arguments collected so far. \`Function.prototype.bind\` performs partial application too (\`add.bind(null, 5)\`), but also fixes \`this\`, which is covered in the Advanced Concepts module.

A generic \`curry\` uses \`fn.length\` (the number of declared parameters) to know when enough arguments have been collected. \`fn.length\` ignores rest parameters and parameters after the first one with a default value, so generic currying works best on simple fixed-arity functions.`,
    },
    {
      title: "Memoization",
      body: `**Memoization** caches a pure function's results keyed by its arguments. The cache lives in a closure so it persists between calls and is invisible to callers.

Things to decide in production:

- **Cache key.** A single primitive argument can be used directly as a \`Map\` key. Multiple arguments need a derived key (e.g. \`JSON.stringify(args)\` or nested maps). Object arguments compare by reference in a \`Map\`, so two equal-looking objects are different keys.
- **Purity.** Only memoize functions whose result depends solely on their arguments. Memoizing \`getCurrentPrice(id)\` returns stale data.
- **Eviction.** An unbounded cache is a memory leak in a long-running server. Use an LRU limit, a TTL, or a \`WeakMap\` keyed by objects so entries disappear with their keys.
- **Cost.** Hashing arguments and storing results has overhead; memoize only work that is actually expensive and repeated.`,
    },
  ],

  syntax: {
    body: "The canonical shapes of the four patterns:",
    code: {
      language: "javascript",
      code: `// Module pattern: private state + public API
function createStore(initial) {
  let state = initial;
  return { get: () => state, set: (next) => { state = next; } };
}

// Factory: configuration captured once
const makeMultiplier = (factor) => (x) => x * factor;

// Partial application
const partial = (fn, ...preset) => (...rest) => fn(...preset, ...rest);

// Memoization
function memoize(fn) {
  const cache = new Map();
  return (arg) => {
    if (!cache.has(arg)) cache.set(arg, fn(arg));
    return cache.get(arg);
  };
}`,
    },
  },

  examples: [
    {
      id: "cp-factory-basic",
      title: "Function factory: multipliers and formatters",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const makeMultiplier = (factor) => (x) => x * factor;

const double = makeMultiplier(2);
const triple = makeMultiplier(3);
console.log(double(21), triple(7));

function makeCurrencyFormatter(symbol, decimals = 2) {
  return (amount) => symbol + amount.toFixed(decimals);
}
const usd = makeCurrencyFormatter("$");
const btc = makeCurrencyFormatter("₿", 6);
console.log([5, 12.5].map(usd));
console.log(btc(0.5));`,
      expectedOutput: `42 21
[ '$5.00', '$12.50' ]
₿0.500000`,
      explanation: "Each factory call creates an environment holding `factor` (or `symbol`/`decimals`). The returned function uses that configuration on every call. Because the produced functions take a single argument, they plug straight into `map`.",
    },
    {
      id: "cp-module-pattern",
      title: "Data privacy: a store whose state cannot be modified directly",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function createTodoStore() {
  let nextId = 1;
  const todos = new Map(); // private
  const listeners = new Set();

  const notify = () => listeners.forEach((fn) => fn(todos.size));

  return {
    add(title) {
      const todo = { id: nextId++, title, done: false };
      todos.set(todo.id, todo);
      notify();
      return todo.id;
    },
    toggle(id) {
      const todo = todos.get(id);
      if (todo) todos.set(id, { ...todo, done: !todo.done });
    },
    list: () => [...todos.values()].map((t) => ({ ...t })), // copies only
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn); // unsubscribe closure
    },
  };
}

const store = createTodoStore();
const unsubscribe = store.subscribe((n) => console.log("todos:", n));
const id = store.add("Write tests");
store.add("Ship");
store.toggle(id);
unsubscribe();
store.add("Not announced");

const snapshot = store.list();
snapshot[0].title = "hacked"; // only changes the copy
console.log(store.list()[0]);
console.log(store.todos);`,
      expectedOutput: `todos: 1
todos: 2
{ id: 1, title: 'Write tests', done: true }
undefined`,
      explanation: "`todos`, `nextId` and `listeners` exist only in the factory's environment. The public methods are the only way to reach them, and `list` returns copies so callers cannot mutate internal objects. `subscribe` returns another closure that remembers which listener to remove, the same shape as Redux's `store.subscribe`.",
    },
    {
      id: "cp-partial-curry",
      title: "Partial application and a generic curry",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const partial = (fn, ...preset) => (...rest) => fn(...preset, ...rest);

function request(method, baseUrl, path) {
  return method + " " + baseUrl + path;
}
const getFromApi = partial(request, "GET", "https://api.example.com");
console.log(getFromApi("/users"));

function curry(fn) {
  return function curried(...args) {
    if (args.length >= fn.length) return fn(...args);
    return (...more) => curried(...args, ...more); // closure collects args
  };
}

const volume = curry((l, w, h) => l * w * h);
console.log(volume(2)(3)(4), volume(2, 3)(4), volume(2)(3, 4));`,
      expectedOutput: `GET https://api.example.com/users
24 24 24`,
      explanation: "`partial` remembers `fn` and `preset`. `curry` returns `curried`, which either calls `fn` once it has `fn.length` arguments or returns a new closure that remembers the arguments collected so far. Each intermediate function holds its own `args` array.",
    },
    {
      id: "cp-memoize-fib",
      title: "Memoization: from exponential to linear",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function memoize(fn) {
  const cache = new Map();
  const memo = (n) => {
    if (cache.has(n)) return cache.get(n);
    const result = fn(n);
    cache.set(n, result);
    return result;
  };
  memo.cacheSize = () => cache.size;
  return memo;
}

let slowCalls = 0;
function slowFib(n) {
  slowCalls++;
  return n < 2 ? n : slowFib(n - 1) + slowFib(n - 2);
}
console.log(slowFib(25), "calls:", slowCalls);

let fastCalls = 0;
const fastFib = memoize((n) => {
  fastCalls++;
  return n < 2 ? n : fastFib(n - 1) + fastFib(n - 2); // recursion goes through the cache
});
console.log(fastFib(25), "calls:", fastCalls, "cached:", fastFib.cacheSize());
console.log(fastFib(90));`,
      expectedOutput: `75025 calls: 242785
75025 calls: 26 cached: 26
2880067194370816000`,
      explanation: "Naive Fibonacci recomputes the same subproblems exponentially many times. The memoized version calls the underlying function exactly once per distinct `n` (0 to 25 = 26 calls), because the recursive calls go through `fastFib`, which checks the closure-held `Map` first. Note that fib(90) exceeds `Number.MAX_SAFE_INTEGER`, so the printed value is already rounded: use BigInt when exact large integers matter.",
    },
    {
      id: "cp-memoize-lru",
      title: "Real-world: memoize with multi-argument keys and an LRU limit",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function memoizeLRU(fn, { max = 100, key = (...args) => JSON.stringify(args) } = {}) {
  const cache = new Map(); // Map keeps insertion order: oldest entry first
  let hits = 0;
  let misses = 0;

  function memoized(...args) {
    const k = key(...args);
    if (cache.has(k)) {
      hits++;
      const value = cache.get(k);
      cache.delete(k); // move to the "most recent" end
      cache.set(k, value);
      return value;
    }
    misses++;
    const value = fn(...args);
    cache.set(k, value);
    if (cache.size > max) cache.delete(cache.keys().next().value); // evict oldest
    return value;
  }
  memoized.stats = () => ({ hits, misses, size: cache.size });
  return memoized;
}

const shippingQuote = memoizeLRU((country, weightKg) => {
  // imagine an expensive rate-table lookup here
  const base = { DE: 4, US: 9, JP: 12 }[country] ?? 20;
  return base + Math.ceil(weightKg) * 1.5;
}, { max: 2 });

console.log(shippingQuote("DE", 2.2));
console.log(shippingQuote("DE", 2.2)); // hit
console.log(shippingQuote("US", 1));
console.log(shippingQuote("JP", 1));   // evicts DE (least recently used)
console.log(shippingQuote("DE", 2.2)); // miss again
console.log(shippingQuote.stats());`,
      expectedOutput: `8.5
8.5
10.5
13.5
8.5
{ hits: 1, misses: 4, size: 2 }`,
      explanation: "The closure holds the cache, the counters and the options. A `Map` iterates in insertion order, so deleting and re-inserting an entry on a hit moves it to the end, and the first key is always the least recently used. Bounding the cache prevents unbounded memory growth in long-running processes, which is the main production risk of naive memoization.",
    },
  ],

  visualization: {
    id: "js-closure",
    caption: "Create two counters from the same factory and watch two separate environments appear on the heap. Methods returned from one factory call all point at the same environment; a second call creates a new one.",
  },

  internals: `### One environment per factory call, one function object per closure

Every call to a factory allocates a new context (for captured variables) and new function objects for each inner function. A module-pattern object with five methods therefore allocates five function objects **per instance**, whereas a class allocates its methods **once** on the prototype. For a few thousand instances this is irrelevant; for millions of small objects in a hot path, prototype methods (or private fields) use less memory.

V8 shares the compiled code (the *SharedFunctionInfo* and bytecode) between all function objects created from the same source. Only the small closure object and the context are per instance.

### Why memoization works

A memoized function trades memory for time. Lookup in a \`Map\` is amortised O(1) (V8 uses a deterministic hash table), so a cache hit avoids re-running the original function entirely. For recursive problems with overlapping subproblems (Fibonacci, edit distance, path counting) this changes the complexity class, from O(φⁿ) to O(n) for Fibonacci. This is the top-down form of **dynamic programming**.

### Cache keys and identity

\`Map\` uses SameValueZero: primitives compare by value, objects by reference. \`JSON.stringify(args)\` produces a value-based key but is O(size of args), ignores \`undefined\`, functions and symbols, and depends on property order. For object arguments, a \`WeakMap\` keyed by the object lets entries be garbage-collected with the object, which is how many selector libraries avoid leaks.`,

  mistakes: [
    {
      title: "Memoizing an impure function",
      explanation: "If the result depends on anything other than the arguments (time, network, mutable globals), the cache returns stale data forever.",
      wrong: {
        language: "javascript",
        code: `const getPrice = memoize((productId) => priceTable[productId]);
priceTable.p1 = 20;
getPrice("p1"); // 20
priceTable.p1 = 25;
getPrice("p1"); // still 20`,
      },
      right: {
        language: "javascript",
        code: `// Memoize the pure part, or include the changing input in the key
const priceWithTax = memoize((price) => Math.round(price * 1.2 * 100) / 100);
priceWithTax(priceTable.p1);`,
      },
    },
    {
      title: "Unbounded caches in long-running processes",
      explanation: "A memoization cache keyed by user input (IDs, search queries) grows forever on a server and eventually crashes the process with an out-of-memory error. Add a size limit (LRU), a TTL, or key by objects with a WeakMap.",
      wrong: {
        language: "javascript",
        code: `const renderProfile = memoize((userId) => expensiveRender(userId));
// millions of distinct userIds → millions of cached entries, never freed`,
      },
      right: {
        language: "javascript",
        code: `const renderProfile = memoizeLRU((userId) => expensiveRender(userId), { max: 1000 });`,
      },
    },
    {
      title: "Using object arguments as Map keys and expecting value equality",
      explanation: "A Map compares objects by reference. Calling a memoized function with a freshly created but equal object is a cache miss every time, so the cache only grows.",
      wrong: {
        language: "javascript",
        code: `const area = memoize((rect) => rect.w * rect.h);
area({ w: 2, h: 3 });
area({ w: 2, h: 3 }); // miss: different object`,
      },
      right: {
        language: "javascript",
        code: `const area = memoize((key) => { const [w, h] = key.split("x").map(Number); return w * h; });
area("2x3");
area("2x3"); // hit: primitive key`,
      },
    },
    {
      title: "Leaking internal state through returned references",
      explanation: "Returning an internal array or object from a closure-based module gives callers a reference they can mutate, defeating the privacy you built. Return copies or frozen views.",
      wrong: { language: "javascript", code: `function createLog() {\n  const entries = [];\n  return { add: (e) => entries.push(e), all: () => entries };\n}\ncreateLog().all().length = 0; // wipes internal state` },
      right: { language: "javascript", code: `function createLog() {\n  const entries = [];\n  return { add: (e) => entries.push(e), all: () => [...entries] };\n}` },
    },
  ],

  bestPractices: [
    "Expose the smallest possible API from a closure-based module and return copies of internal collections.",
    "Name factory outputs after what they do (`isAdult`, `formatEur`), not after how they were made.",
    "Only memoize pure, expensive, repeatedly called functions; measure before and after.",
    "Always bound caches in servers (LRU size, TTL) or key them by objects with a `WeakMap`.",
    "Make recursive memoized functions call the memoized wrapper, otherwise inner calls bypass the cache.",
    "Prefer ES modules for singleton privacy and factories or `#private` fields for per-instance privacy.",
  ],

  interview: [
    {
      question: "How can you create private variables in JavaScript?",
      answer: "With closures: declare variables inside a function and return functions that access them (module pattern / factory). Nothing outside can reach the variables. Since ES2022 classes can also use `#private` fields and methods. ES modules make top-level declarations private to the module unless exported. Underscore prefixes (`_x`) and symbols are only conventions, not real privacy.",
      level: "beginner",
    },
    {
      question: "Implement `memoize`. What are the pitfalls?",
      answer: "Return a wrapper that checks a closure-held `Map` for the argument key, computes and stores on a miss, and returns the cached value. Pitfalls: only valid for pure functions; multi-argument and object arguments need a deliberate key strategy (`JSON.stringify` has costs and edge cases; objects compare by reference); caches must be bounded in long-running processes; recursive functions must call the memoized version; and `undefined` results need `has` checks rather than truthiness checks.",
      level: "intermediate",
    },
    {
      question: "What is the difference between currying and partial application?",
      answer: "Currying converts a function of n arguments into n nested unary functions (`f(a)(b)(c)`). Partial application fixes any number of arguments now and returns a function expecting the rest (`partial(f, a)(b, c)`). Both rely on closures to remember the supplied arguments. `bind` performs partial application (and fixes `this`).",
      level: "intermediate",
    },
    {
      question: "Closure-based privacy vs class private fields: what are the trade-offs?",
      answer: "Both are truly private. Closures allocate new function objects per instance and do not support `instanceof` or same-class access to another instance's private state; they work in any JavaScript version. Private fields keep methods on the prototype (less memory per instance), allow brand checks (`#x in obj`) and access to other instances of the same class, and integrate with inheritance. Pick closures for small functional APIs, classes for many instances or hierarchies.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "cp-ex-once",
      title: "Implement once(fn)",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `once(fn)` that returns a new function. The first time it is called it calls `fn` with the same arguments and returns its result. Every later call returns that **same first result** without calling `fn` again. This is useful for initialisation code (connecting to a database, loading config).",
      requirements: ["`fn` is called at most once", "Later calls return the first result", "Arguments are forwarded on the first call", "Works even if the first result is `undefined`"],
      input: "const init = once((x) => x * 2); init(5); init(100);",
      expectedOutput: "10",
      starter: `function once(fn) {
  return function (...args) {
    return fn(...args);
  };
}
`,
      hints: [
        "You need two closure variables: whether `fn` has run, and its result.",
        "Use a boolean flag instead of checking whether `result` is truthy or undefined.",
        "After the first call, you can also drop the reference to `fn` so it can be garbage-collected.",
      ],
      tests: [
        { description: "returns the first result", call: "(() => { const f = once((x) => x * 2); f(5); return f(100); })()", expected: 10 },
        { description: "calls fn only once", call: "(() => { let n = 0; const f = once(() => ++n); f(); f(); f(); return n; })()", expected: 1 },
        { description: "forwards all arguments", call: "once((a, b, c) => a + b + c)(1, 2, 3)", expected: 6 },
        { description: "undefined first result is still cached", call: "(() => { let n = 0; const f = once(() => { n++; }); f(); f(); return n; })()", expected: 1, hidden: true },
      ],
      solution: `function once(fn) {
  let called = false;
  let result;
  return function (...args) {
    if (!called) {
      called = true;
      result = fn(...args);
      fn = null; // release the original function
    }
    return result;
  };
}`,
      explanation: "`called` and `result` persist in the closure. A boolean flag is needed because a result of `undefined` (or `0`, `\"\"`) would otherwise look like 'not called yet'. Setting `fn = null` lets the garbage collector free whatever the original function captured. Lodash's `_.once` works the same way.",
    },
    {
      kind: "code",
      id: "cp-ex-memoize",
      title: "Memoize with multiple arguments",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `memoize(fn)` that caches results for **any number of primitive arguments**. Calls with the same arguments in the same order must return the cached result without calling `fn`. The returned function must also have a `clear()` method that empties the cache. Note that `1` and `\"1\"` are different arguments.",
      requirements: ["Cache keyed by all arguments", "`fn(1)` and `fn(\"1\")` are different cache entries", "`memoized.clear()` empties the cache", "Cached `undefined` results are not recomputed"],
      input: "const add = memoize((a, b) => a + b); add(1, 2); add(1, 2);",
      expectedOutput: "3 (fn called once)",
      starter: `function memoize(fn) {
  const cache = new Map();
  const memoized = (...args) => fn(...args);
  memoized.clear = () => {};
  return memoized;
}
`,
      hints: [
        "Build a key from all arguments. `JSON.stringify(args)` keeps types apart: `[1]` vs `[\"1\"]`.",
        "Use `cache.has(key)` rather than checking the cached value, so `undefined` results are cached too.",
        "`clear` just needs to call `cache.clear()`; it can reach the cache through the closure.",
      ],
      tests: [
        { description: "same result for repeated calls", call: "(() => { const add = memoize((a, b) => a + b); add(1, 2); return add(1, 2); })()", expected: 3 },
        { description: "fn called once per distinct argument list", call: "(() => { let n = 0; const f = memoize((a, b) => { n++; return a * b; }); f(2, 3); f(2, 3); f(3, 2); return n; })()", expected: 2 },
        { description: "number and string arguments are distinct", call: "(() => { const f = memoize((x) => typeof x); return [f(1), f('1')]; })()", expected: ["number", "string"] },
        { description: "clear() empties the cache", call: "(() => { let n = 0; const f = memoize(() => ++n); f(); f.clear(); f(); return n; })()", expected: 2 },
        { description: "undefined results are cached", call: "(() => { let n = 0; const f = memoize(() => { n++; }); f(1); f(1); return n; })()", expected: 1, hidden: true },
      ],
      solution: `function memoize(fn) {
  const cache = new Map();
  const memoized = (...args) => {
    const key = JSON.stringify(args);
    if (cache.has(key)) return cache.get(key);
    const result = fn(...args);
    cache.set(key, result);
    return result;
  };
  memoized.clear = () => cache.clear();
  return memoized;
}`,
      explanation: "The cache `Map` lives in the closure shared by `memoized` and `clear`. `JSON.stringify(args)` produces `'[1]'` for the number and `'[\"1\"]'` for the string, so types do not collide, and argument order is preserved. Using `has` instead of a truthiness check caches falsy and `undefined` results correctly.",
    },
    {
      kind: "code",
      id: "cp-ex-curry",
      title: "Generic curry",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `curry(fn)` that returns a curried version of `fn`. The curried function accepts arguments in any grouping (`f(1)(2)(3)`, `f(1, 2)(3)`, `f(1)(2, 3)`, `f(1, 2, 3)`) and calls `fn` once it has received at least `fn.length` arguments. Intermediate functions must be **reusable**: `const add1 = f(1); add1(2)(3); add1(10)(20);` must both work independently.",
      requirements: ["Use `fn.length` to know when to call `fn`", "Support any grouping of arguments", "Partially applied functions are reusable (no shared mutable argument list)"],
      input: "const add3 = curry((a, b, c) => a + b + c); add3(1)(2)(3);",
      expectedOutput: "6",
      starter: `function curry(fn) {
  const args = [];
  return function curried(...more) {
    args.push(...more);
    if (args.length >= fn.length) return fn(...args);
    return curried;
  };
}
`,
      hints: [
        "The starter shares one `args` array across every call: that breaks reuse. Each partial application needs its own copy.",
        "Make `curried` take all arguments so far as its parameters, and return a new arrow that calls `curried(...args, ...more)`.",
        "The base case: `if (args.length >= fn.length) return fn(...args);`",
      ],
      tests: [
        { description: "one at a time", call: "curry((a, b, c) => a + b + c)(1)(2)(3)", expected: 6 },
        { description: "mixed grouping", call: "(() => { const f = curry((a, b, c) => [a, b, c]); return [f(1, 2)(3), f(1)(2, 3), f(1, 2, 3)]; })()", expected: [[1, 2, 3], [1, 2, 3], [1, 2, 3]] },
        { description: "partials are reusable", call: "(() => { const f = curry((a, b, c) => a * 100 + b * 10 + c); const p = f(1); return [p(2)(3), p(4)(5)]; })()", expected: [123, 145] },
        { description: "fresh curried functions do not share state", call: "(() => { const f = curry((a, b) => a - b); f(10); return f(5)(1); })()", expected: 4, hidden: true },
      ],
      solution: `function curry(fn) {
  return function curried(...args) {
    if (args.length >= fn.length) return fn(...args);
    return (...more) => curried(...args, ...more);
  };
}`,
      explanation: "Each intermediate arrow closes over its own `args` array (a new array created by the rest parameter on every call) rather than mutating a shared one. That makes partially applied functions immutable and reusable. The starter fails because all calls push into the same closure-held array, a classic example of unintended shared closure state.",
    },
  ],

  quiz: [
    {
      id: "cp-q-factory-output",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is logged?",
      code: { language: "javascript", code: `const add = (a) => (b) => a + b;\nconst add10 = add(10);\nconsole.log(add10(5), add(1)(1));` },
      options: ["15 2", "15 11", "NaN NaN", "10 1"],
      answer: 0,
      explanation: "`add(10)` returns a function remembering `a = 10`, so `add10(5)` is 15. `add(1)(1)` creates a separate closure with `a = 1`, giving 2.",
    },
    {
      id: "cp-q-privacy",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does the last line print?",
      code: {
        language: "javascript",
        code: `function createWallet() {
  let coins = 5;
  return { spend() { coins--; return coins; } };
}
const w = createWallet();
w.coins = 100;
w.spend();
console.log(w.spend(), w.coins);`,
      },
      options: ["3 100", "98 98", "3 3", "4 100"],
      answer: 0,
      optionNotes: [null, "`w.coins` is a new, unrelated property; `spend` uses the closure variable.", "`w.coins` was set to 100 and is never changed by `spend`.", "`spend` has been called twice."],
      explanation: "Assigning `w.coins` creates an ordinary property on the object. The closure variable `coins` is untouched by it: it goes 5 → 4 → 3.",
    },
    {
      id: "cp-q-memo-pure",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "It is safe to memoize a function that reads the current time with `Date.now()`.",
      answer: false,
      explanation: "Memoization assumes the result depends only on the arguments. A time-dependent function would return a stale cached value.",
    },
    {
      id: "cp-q-memo-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "This memoized function is called with values that often return `0`. What is the bug?",
      code: {
        language: "javascript",
        code: `function memoize(fn) {
  const cache = {};
  return (n) => cache[n] || (cache[n] = fn(n));
}`,
      },
      options: [
        "Falsy results such as 0 are never treated as cached, so fn re-runs",
        "Objects cannot be used as caches",
        "The arrow function cannot access cache",
        "cache is recreated on every call",
      ],
      answer: 0,
      optionNotes: [null, "Plain objects work for string/number keys (with prototype-key caveats).", "Arrow functions close over `cache` like any function.", "`cache` is created once per `memoize` call, not per wrapper call."],
      explanation: "`cache[n] || …` treats `0`, `\"\"`, `false` and `undefined` as misses. Use `n in cache` / `Map#has` to test presence. A `Map` also avoids collisions with inherited keys like `\"constructor\"`.",
    },
    {
      id: "cp-q-eviction",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "A Node.js API memoizes `renderReport(userId)` with an unbounded `Map`. Memory grows until the process restarts. Which fixes are appropriate? (Select all that apply)",
      options: ["Add an LRU size limit", "Add a time-to-live for each entry", "Switch to a plain object instead of a Map", "Cache in a shared store such as Redis with expiry if instances must share results"],
      answers: [0, 1, 3],
      explanation: "The problem is unbounded growth. LRU limits and TTLs bound memory; an external cache with expiry moves the data out of the process. A plain object grows exactly the same way.",
    },
    {
      id: "cp-q-curry-term",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Transforming `f(a, b, c)` into `f(a)(b)(c)` is called ____.",
      accepted: ["currying", "curry"],
      explanation: "Currying converts a multi-argument function into a chain of unary functions, each closing over the arguments received so far.",
    },
  ],

  recap: [
    "Module pattern: private variables in a function scope, exposed only through returned functions.",
    "Function factories capture configuration once and return specialised functions.",
    "Partial application fixes some arguments now; currying turns f(a, b, c) into f(a)(b)(c).",
    "Memoization stores results in a closure-held Map; it only suits pure, expensive, repeated work.",
    "Bound your caches (LRU/TTL/WeakMap) and choose cache keys deliberately.",
    "Return copies of internal state so callers cannot break encapsulation.",
  ],

  flashcards: [
    { id: "cp-fc-module", kind: "definition", front: "What is the module pattern?", back: "A function (often an IIFE or factory) whose local variables are private and whose returned object of functions is the public API." },
    { id: "cp-fc-factory", kind: "concept", front: "What is a function factory?", back: "A function that returns new functions specialised by the factory's arguments, which the returned functions remember via closure." },
    { id: "cp-fc-memo", kind: "definition", front: "What is memoization?", back: "Caching a pure function's results by argument so repeated calls return the cached value instead of recomputing." },
    { id: "cp-fc-memo-pitfall", kind: "mistake", front: "Why is `cache[n] || compute(n)` a buggy memo check?", back: "Falsy results (0, '', false, undefined) look like misses. Check presence with `Map#has`." },
    { id: "cp-fc-curry", kind: "syntax", front: "One-line curried add of two numbers?", back: "`const add = (a) => (b) => a + b;`" },
  ],

  references: [
    { label: "MDN: Closures (practical closures, emulating private methods)", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Closures" },
    { label: "MDN: IIFE", url: "https://developer.mozilla.org/en-US/docs/Glossary/IIFE" },
    { label: "MDN: Map", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map" },
    { label: "MDN: Function.length", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/length" },
  ],
};

export default closurePatterns;
