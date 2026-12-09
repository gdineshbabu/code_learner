import type { Lesson } from "@/types/content";

const whatIsAClosure: Lesson = {
  slug: "what-is-a-closure",
  title: "What Is a Closure? Lexical Environments and How Closures Work Internally",
  level: "intermediate",
  minutes: 30,
  summary: "Understand closures from the inside: lexical environments, the hidden [[Environment]] slot on every function, and why captured variables outlive the call that created them.",
  objectives: [
    "Define a closure precisely in terms of functions and lexical environments",
    "Explain lexical (static) scoping and how it differs from dynamic scoping",
    "Describe environment records, the outer reference and the [[Environment]] slot",
    "Predict which variables a closure sees and when it sees their current values",
    "Explain how engines allocate captured variables and the memory consequences",
  ],
  keyConcepts: ["Closure", "Lexical environment", "Environment record", "[[Environment]] slot", "Outer reference", "Live binding", "Context allocation"],

  what: `A **closure** is a function together with the **lexical environment** it was created in. In JavaScript every function is a closure: when a function is created, it stores a hidden reference to the scope that surrounds it. Whenever the function later runs, wherever it runs, it can read and write the variables from that surrounding scope.

The interesting case is when a function **outlives** the call that created it. A function returned from another function still has access to the outer function's local variables, even though the outer function has already returned and its stack frame is gone.

\`\`\`js
function makeGreeter(greeting) {
  return function (name) {
    return greeting + ", " + name; // greeting comes from the outer scope
  };
}
const hello = makeGreeter("Hello");
hello("Ada"); // "Hello, Ada": makeGreeter finished long ago
\`\`\``,

  why: `Closures are how JavaScript gives functions **memory** and **privacy** without classes:

- **State that survives between calls**: counters, caches, rate limiters, "run once" guards.
- **Private data**: variables that no outside code can reach, only the functions you hand out.
- **Configuration captured once**: function factories such as \`makeLogger("api")\` or \`createValidator(schema)\`.
- **Callbacks that remember context**: every event handler, timer callback and promise \`.then\` relies on closures to access the variables that were in scope when it was registered.

React hooks, Express middleware factories, debounce/throttle utilities, module patterns and memoization are all built on closures. Misunderstanding them causes some of the most common real bugs: stale values in callbacks, the classic \`var\` loop bug and memory leaks.`,

  how: `JavaScript uses **lexical scoping**: the scope a function can see is determined by *where the function is written* in the source code, not where it is called from.

1. Every time a scope is entered (a function call, a block, the script), the engine creates a **lexical environment**: an **environment record** that stores the bindings (variables, functions, parameters) plus an **outer reference** to the enclosing environment.
2. When a function object is **created**, the engine stores the current lexical environment in the function's internal **[[Environment]]** slot.
3. When the function is **called**, a new environment is created for that call, and its outer reference is set to the function's [[Environment]], *not* to the caller's environment.
4. Identifier lookup walks this chain: the current record, then its outer, then that one's outer, up to the global environment.
5. Environments are ordinary heap objects. As long as some reachable function still references an environment through [[Environment]], the garbage collector keeps it, together with its variables, alive.

That last point is the whole trick: a closure does not copy values, it keeps a **reference to the live environment**. Reads see the current value, and writes are visible to every other closure sharing that environment.`,

  subtopics: [
    {
      title: "Lexical environment and environment records",
      body: `The ECMAScript specification models scope with **Environment Records**. A *declarative* record holds \`let\`, \`const\`, \`class\`, function parameters and function declarations; a *function* environment record additionally tracks \`this\`, \`super\` and \`new.target\`; the *global* record combines an object record (backed by \`globalThis\`) with a declarative record for top-level \`let\`/\`const\`.

Each record has an \`[[OuterEnv]]\` field. The resulting linked list is the **scope chain**. A block such as \`{ let x; }\` or a \`for (let i …)\` loop body creates its own declarative record, which is why block-scoped variables can be captured *per iteration*.`,
      code: {
        language: "javascript",
        code: `const appName = "shop";          // global declarative record

function checkout(cartId) {      // function record: cartId
  const tax = 0.2;               // same function record
  if (cartId) {
    const label = "#" + cartId;  // block record, outer → checkout's record
    return () => appName + label + tax; // captures the block record
  }
}`,
      },
    },
    {
      title: "Lexical (static) vs dynamic scope",
      body: `In a *dynamically* scoped language, a free variable is resolved by looking at the **caller**. JavaScript is *lexically* scoped: a free variable is resolved by looking at where the function was **defined**. This is why you can reason about a function by reading the code around it, without knowing every place it will be called from.

The one JavaScript feature that *looks* dynamic is \`this\` in ordinary functions, which depends on how the function is called. \`this\` is not a variable lookup; it is covered in the Advanced Concepts module. Arrow functions do not have their own \`this\` and resolve it lexically, just like variables.`,
    },
    {
      title: "The [[Environment]] slot: closures are created at function creation time",
      body: `A closure is formed when the **function object is created**, not when it is called. Each evaluation of a function expression or arrow function creates a **new function object** with its own [[Environment]].

So calling \`makeCounter()\` three times creates three different inner functions, each pointing at a different environment with its own \`count\`. Two inner functions created in the **same** call share **one** environment and therefore share state.`,
      code: {
        language: "javascript",
        code: `function makePair() {
  let value = 0;
  return {
    inc: () => ++value,  // both arrows share the same environment
    get: () => value,
  };
}
const a = makePair();
const b = makePair();    // a brand-new environment
a.inc(); a.inc();
console.log(a.get(), b.get()); // 2 0`,
      },
    },
    {
      title: "Closures capture variables (bindings), not values",
      body: `A closure holds a reference to the environment, so it always sees the **current** value of a captured variable. If the variable changes after the closure is created, the closure sees the change. This is a frequent surprise: people expect a "snapshot" at creation time.

If you genuinely need a snapshot, copy the value into a new binding (for example a \`const\` inside the scope, or a parameter of a factory function) at the moment you create the closure.`,
    },
    {
      title: "Memory: what a closure keeps alive",
      body: `Because environments live on the heap, a long-lived closure keeps its captured environment alive. Modern engines (V8, SpiderMonkey, JavaScriptCore) only keep variables that are actually referenced by *some* inner function, but all inner functions created in the same scope **share one context object**. If one long-lived callback references a small variable and a short-lived one references a 50 MB array in the same scope, the array can stay alive as long as the long-lived callback does.

> [!WARNING]
> Closures registered on long-lived objects (global event emitters, \`setInterval\`, caches, DOM nodes) are a classic source of memory leaks. Unregister listeners and clear intervals when the owner is done.`,
    },
  ],

  syntax: {
    body: "Any function that references a variable from an enclosing scope forms a closure. The usual shape is an outer function that declares state and returns (or registers) inner functions that use it.",
    code: {
      language: "javascript",
      code: `function outer(config) {        // 1. outer scope with parameters/locals
  let state = config.initial;    // 2. state lives in outer's environment

  function inner(delta) {        // 3. inner captures outer's environment
    state += delta;              //    reads and writes the live binding
    return state;
  }

  return inner;                  // 4. inner escapes: the environment survives
}

const step = outer({ initial: 10 });
step(5);  // 15
step(5);  // 20 (same environment, updated state)`,
    },
  },

  examples: [
    {
      id: "wc-basic-counter",
      title: "A counter whose state survives between calls",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function makeCounter() {
  let count = 0; // lives in makeCounter's environment
  return function increment() {
    count += 1;
    return count;
  };
}

const next = makeCounter();
console.log(next());
console.log(next());
console.log(next());

const other = makeCounter(); // a separate environment
console.log(other());`,
      expectedOutput: `1
2
3
1`,
      explanation: "`makeCounter` has returned, yet `count` is still alive because the returned `increment` function references makeCounter's environment through its [[Environment]] slot. Each call to `makeCounter` creates a new environment, so `other` starts from 0 independently.",
    },
    {
      id: "wc-live-binding",
      title: "Closures see the current value, not a snapshot",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `let currency = "USD";

function formatPrice(amount) {
  return amount.toFixed(2) + " " + currency; // currency resolved at call time
}

console.log(formatPrice(9.5));
currency = "EUR"; // the binding changes after formatPrice was created
console.log(formatPrice(9.5));

// Taking a snapshot: copy the value into a new binding
function makeFormatter(fixedCurrency) {
  return (amount) => amount.toFixed(2) + " " + fixedCurrency;
}
const usd = makeFormatter("USD");
currency = "GBP";
console.log(usd(9.5));`,
      expectedOutput: `9.50 USD
9.50 EUR
9.50 USD`,
      explanation: "`formatPrice` holds a reference to the global environment, so it reads whatever `currency` is when it runs. `makeFormatter` copies the value into its own parameter binding `fixedCurrency`; later changes to `currency` do not affect it.",
    },
    {
      id: "wc-lexical-not-dynamic",
      title: "Lexical scope: the definition site wins, not the call site",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const level = "global";

function report() {
  return "report sees: " + level; // looked up where report is WRITTEN
}

function run() {
  const level = "inside run"; // irrelevant to report
  return report();
}

console.log(run());

function makeReporter() {
  const level = "makeReporter";
  return () => "arrow sees: " + level; // written inside makeReporter
}
const reporter = makeReporter();
console.log(reporter());`,
      expectedOutput: `report sees: global
arrow sees: makeReporter`,
      explanation: "`report` is defined at the top level, so its outer environment is the global one, even though it is called from inside `run`. The arrow function is defined inside `makeReporter`, so it sees that function's `level`. If JavaScript were dynamically scoped, the first line would print \"inside run\".",
    },
    {
      id: "wc-shared-environment",
      title: "Functions created in the same call share one environment",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function createAccount(initial) {
  let balance = initial;
  const history = [];

  return {
    deposit(amount) {
      balance += amount;
      history.push("+" + amount);
    },
    withdraw(amount) {
      if (amount > balance) throw new Error("Insufficient funds");
      balance -= amount;
      history.push("-" + amount);
    },
    statement: () => ({ balance, history: [...history] }),
  };
}

const acct = createAccount(100);
acct.deposit(50);
acct.withdraw(30);
try {
  acct.withdraw(500);
} catch (e) {
  console.log(e.message);
}
console.log(acct.statement());
console.log(acct.balance); // not a property: only reachable via the closures`,
      expectedOutput: `Insufficient funds
{ balance: 120, history: [ '+50', '-30' ] }
undefined`,
      explanation: "All three methods were created during the same `createAccount` call, so they share a single environment with `balance` and `history`. Changes made by `deposit` are visible to `statement`. `balance` is not a property of the returned object, so outside code cannot touch it directly: that is closure-based encapsulation. `statement` returns a copy of `history` so callers cannot mutate internal state.",
    },
    {
      id: "wc-real-world-request-logger",
      title: "Real-world: a middleware-style factory that captures configuration",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Similar in shape to Express middleware factories such as cors(options)
function createRequestLogger({ prefix, slowMs }) {
  let requestCount = 0; // per-logger state, invisible to callers

  return function log(req, durationMs) {
    requestCount += 1;
    const flag = durationMs > slowMs ? " SLOW" : "";
    return \`[\${prefix} #\${requestCount}] \${req.method} \${req.path} \${durationMs}ms\${flag}\`;
  };
}

const apiLog = createRequestLogger({ prefix: "api", slowMs: 200 });
const adminLog = createRequestLogger({ prefix: "admin", slowMs: 50 });

console.log(apiLog({ method: "GET", path: "/products" }, 35));
console.log(apiLog({ method: "POST", path: "/orders" }, 420));
console.log(adminLog({ method: "GET", path: "/users" }, 80));`,
      expectedOutput: `[api #1] GET /products 35ms
[api #2] POST /orders 420ms SLOW
[admin #1] GET /users 80ms SLOW`,
      explanation: "Configuration (`prefix`, `slowMs`) is captured once when the logger is created, and each logger keeps its own `requestCount`. This is exactly how many libraries expose configurable functions: `cors(options)`, `rateLimit(options)`, `createSelector(...)`. No class or global state is needed.",
    },
  ],

  visualization: {
    id: "js-closure",
    caption: "Step through creating the inner function and returning it. Notice that the outer function's frame is popped from the call stack, but its environment stays on the heap because the returned function still points at it via [[Environment]].",
  },

  internals: `### What the specification says

- Creating a function runs *OrdinaryFunctionCreate*, which sets the new function's **[[Environment]]** to the running execution context's LexicalEnvironment.
- Calling it runs *PrepareForOrdinaryCall*, which creates a new **FunctionEnvironment** whose \`[[OuterEnv]]\` is the callee's [[Environment]]. The caller's environment plays no part, which is the definition of lexical scoping.
- Identifier resolution (*ResolveBinding* → *GetIdentifierReference*) walks \`[[OuterEnv]]\` links until it finds a record that has the binding, ending at the global environment (or throwing a \`ReferenceError\`).

### What V8 actually does

- At parse time, V8 performs **scope analysis**: for each variable it decides whether any inner function references it. Variables that are never captured are **stack-allocated** (stored in registers/the frame) and disappear when the function returns.
- Captured variables are **context-allocated**: they are stored in a heap-allocated \`Context\` object. Inner functions point to that context, and contexts link to their parent context, mirroring the spec's outer references.
- All closures created in the same scope share **one** context. This is why one long-lived closure can retain variables that only a different, short-lived closure used.
- \`eval\` and \`with\` defeat this analysis: if a function contains a direct \`eval\`, V8 must context-allocate everything because any variable might be referenced at runtime.

> [!NOTE]
> Closures are cheap. A function creation is an allocation of a small object plus, if needed, a context. Do not avoid closures for performance; avoid accidentally retaining large data in long-lived ones.`,

  mistakes: [
    {
      title: "Expecting a closure to capture a snapshot of a value",
      explanation: "Closures hold a reference to the variable's environment. If the variable is reassigned later, the closure sees the new value. Capture a copy explicitly when you need the value as of creation time.",
      wrong: {
        language: "javascript",
        code: `let user = "ada";
const greet = () => "Hi " + user;
user = "grace";
greet(); // "Hi grace": not what the author expected`,
      },
      right: {
        language: "javascript",
        code: `let user = "ada";
const makeGreet = (name) => () => "Hi " + name; // name is a fresh binding
const greet = makeGreet(user);
user = "grace";
greet(); // "Hi ada"`,
      },
    },
    {
      title: "Thinking the call site determines what a function can see",
      explanation: "A function cannot access the local variables of whoever calls it. Only variables in scope where the function is *defined* are reachable. Pass data in as arguments instead of expecting it to be 'picked up' from the caller.",
      wrong: {
        language: "javascript",
        code: `function render() {
  return title; // ReferenceError: title is not in render's lexical scope
}
function page() {
  const title = "Home";
  return render();
}`,
      },
      right: {
        language: "javascript",
        code: `function render(title) {
  return title;
}
function page() {
  const title = "Home";
  return render(title);
}`,
      },
    },
    {
      title: "Retaining large data in a long-lived closure",
      explanation: "A closure registered on a long-lived object keeps its whole captured context alive. If that context also holds big data used elsewhere in the same scope, the data cannot be garbage-collected. Extract only what you need, and unregister handlers when done.",
      wrong: {
        language: "javascript",
        code: `function attach(emitter) {
  const hugeReport = buildReport(); // 50 MB
  const summary = hugeReport.summary;
  emitter.on("tick", () => console.log(summary));
  setTimeout(() => upload(hugeReport), 0); // same context → hugeReport retained
}`,
      },
      right: {
        language: "javascript",
        code: `function attach(emitter) {
  const summary = uploadAndSummarise(); // big data stays inside that call
  const onTick = () => console.log(summary);
  emitter.on("tick", onTick);
  return () => emitter.off("tick", onTick); // caller can clean up
}`,
      },
    },
  ],

  bestPractices: [
    "Use closures to hide state that callers should not modify directly; expose a small API of functions instead.",
    "Prefer `const` for captured variables that should not change, so the closure's behaviour is easy to reason about.",
    "Copy values into a parameter or `const` when you need a snapshot instead of a live binding.",
    "Keep long-lived closures (listeners, intervals, caches) small and always provide a way to unregister them.",
    "Avoid `eval` and `with`: they disable the engine's scope analysis and force every variable to be context-allocated.",
    "When debugging, inspect the **Closure** and **Scope** sections in Chrome DevTools' Sources panel to see exactly which variables a function captured.",
  ],

  interview: [
    {
      question: "What is a closure?",
      answer: "A closure is a function bundled with references to its surrounding lexical environment. In JavaScript every function stores the environment in which it was created (the [[Environment]] slot), so it can access those variables when called later, even after the outer function has returned. Closures enable private state, function factories, memoization and callbacks that remember context.",
      level: "beginner",
    },
    {
      question: "Does a closure capture variables by value or by reference?",
      answer: "By reference to the binding. The closure keeps the environment record alive and reads the variable's current value on each access. If the variable is reassigned after the closure is created, the closure sees the new value; multiple closures from the same scope share and can modify the same variables.",
      level: "intermediate",
    },
    {
      question: "How are closures implemented in V8 and what are the memory implications?",
      answer: "During parsing, V8 analyses which variables are referenced by inner functions. Those are context-allocated in a heap object; the rest live on the stack. Inner functions hold a pointer to the context. All closures created in the same scope share a single context, so a long-lived closure can retain variables that only another closure used, which can cause leaks when large objects are involved. Direct `eval` forces everything to be context-allocated.",
      level: "advanced",
    },
    {
      question: "What is the difference between lexical and dynamic scope? Which does JavaScript use?",
      answer: "With lexical scope, free variables are resolved in the scope where the function is defined; with dynamic scope, they are resolved in the caller's scope at runtime. JavaScript uses lexical scope for variables. `this` in non-arrow functions is determined by how a function is called, which is often confused with dynamic scope, but it is a separate mechanism.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "wc-ex-counter",
      title: "Counter with reset and step",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `createCounter(start = 0, step = 1)` that returns an object with three methods: `next()` adds `step` and returns the new value, `current()` returns the value without changing it, and `reset()` restores the value to `start` and returns it. Each counter must have independent state, and the state must not be reachable as a property.",
      requirements: ["Store the value in a closure variable, not on the object", "Counters created separately must not share state", "`reset()` returns the start value"],
      input: "const c = createCounter(10, 5); c.next(); c.next();",
      expectedOutput: "20",
      starter: `function createCounter(start = 0, step = 1) {
  // Keep the value in a variable here and return { next, current, reset }
}
`,
      hints: [
        "Declare `let value = start;` inside `createCounter`.",
        "Return an object literal whose methods read and update `value`.",
        "`next() { value += step; return value; }`",
      ],
      tests: [
        { description: "next() steps from start", call: "(() => { const c = createCounter(10, 5); c.next(); return c.next(); })()", expected: 20 },
        { description: "current() does not change the value", call: "(() => { const c = createCounter(); c.next(); c.current(); return c.current(); })()", expected: 1 },
        { description: "reset() returns to start", call: "(() => { const c = createCounter(3); c.next(); c.next(); return [c.reset(), c.next()]; })()", expected: [3, 4] },
        { description: "counters are independent", call: "(() => { const a = createCounter(); const b = createCounter(); a.next(); a.next(); return [a.current(), b.current()]; })()", expected: [2, 0] },
        { description: "value is not exposed as a property", call: "Object.keys(createCounter()).sort()", expected: ["current", "next", "reset"], hidden: true },
      ],
      solution: `function createCounter(start = 0, step = 1) {
  let value = start;
  return {
    next() {
      value += step;
      return value;
    },
    current() {
      return value;
    },
    reset() {
      value = start;
      return value;
    },
  };
}`,
      explanation: "`value`, `start` and `step` live in the environment created by each `createCounter` call. The three methods were created in that call, so they share it. A second call creates a new environment, which is why counters are independent. Nothing on the returned object exposes `value` directly.",
    },
    {
      kind: "code",
      id: "wc-ex-accumulator",
      title: "Running statistics without globals",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `createStats()` that returns a function `add(n)`. Every call records `n` and returns an object `{ count, sum, min, max, mean }` describing **all numbers added so far to that particular tracker**. Do not store the full list of numbers: keep only the running values you need.",
      requirements: ["Use closure variables for running state", "Do not keep an array of all values", "`mean` is `sum / count`", "Each `createStats()` call is independent"],
      input: "const add = createStats(); add(4); add(10);",
      expectedOutput: "{ count: 2, sum: 14, min: 4, max: 10, mean: 7 }",
      starter: `function createStats() {
  return function add(n) {
    // return { count, sum, min, max, mean }
  };
}
`,
      hints: [
        "You need four pieces of running state: count, sum, min and max.",
        "Initialise `min` to `Infinity` and `max` to `-Infinity` so the first number always replaces them.",
        "Update the state, then return a fresh object built from it.",
      ],
      tests: [
        { description: "one value", call: "createStats()(5)", expected: { count: 1, sum: 5, min: 5, max: 5, mean: 5 } },
        { description: "two values", call: "(() => { const add = createStats(); add(4); return add(10); })()", expected: { count: 2, sum: 14, min: 4, max: 10, mean: 7 } },
        { description: "negative numbers", call: "(() => { const add = createStats(); add(-3); add(9); return add(0); })()", expected: { count: 3, sum: 6, min: -3, max: 9, mean: 2 } },
        { description: "independent trackers", call: "(() => { const a = createStats(); const b = createStats(); a(100); return b(1); })()", expected: { count: 1, sum: 1, min: 1, max: 1, mean: 1 }, hidden: true },
      ],
      solution: `function createStats() {
  let count = 0;
  let sum = 0;
  let min = Infinity;
  let max = -Infinity;

  return function add(n) {
    count += 1;
    sum += n;
    if (n < min) min = n;
    if (n > max) max = n;
    return { count, sum, min, max, mean: sum / count };
  };
}`,
      explanation: "The four running values are closure variables, so they persist across calls to `add` and are private to each tracker. Returning a new object each time means callers cannot corrupt the internal state by mutating the result. This O(1)-memory pattern is how streaming metrics are computed in production (e.g. latency stats).",
    },
    {
      kind: "self-check",
      id: "wc-ex-trace-environments",
      title: "Draw the environment chain",
      difficulty: "medium",
      language: "text",
      prompt: `For the code below, write down every lexical environment that exists at the moment \`inner\` runs, the bindings each contains, and each environment's outer reference. Then state what is logged.

\`\`\`js
const x = "global x";
function outer() {
  const y = "outer y";
  return function inner(z) {
    const x = "inner x";
    console.log(x, y, z);
  };
}
outer()("arg z");
\`\`\``,
      requirements: ["List the environments from innermost to outermost", "Show the bindings in each", "Explain which `x` is used and why"],
      hints: ["Start with the environment created for the call to `inner`.", "`outer` has already returned; is its environment still reachable? Through what?"],
      checklist: [
        "inner's call environment: { z: 'arg z', x: 'inner x' } → outer: outer's environment",
        "outer's environment: { y: 'outer y' } (kept alive by inner's [[Environment]]) → outer: global",
        "Global environment: { x: 'global x', outer: function }",
        "Logged: `inner x outer y arg z`, because the inner `x` shadows the global `x`",
      ],
      solution: "inner-call env {z, x='inner x'} → outer env {y='outer y'} → global {x='global x', outer}. Output: inner x outer y arg z. The lookup for x stops at the first environment that has it (inner), so the global x is shadowed.",
      explanation: "Identifier resolution starts at the current environment and follows outer references. Because `inner` was created inside `outer`, its [[Environment]] is outer's environment, which stays alive after `outer` returns.",
    },
  ],

  quiz: [
    {
      id: "wc-q-output-counter",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is logged?",
      code: {
        language: "javascript",
        code: `function make() {
  let n = 0;
  return () => ++n;
}
const a = make();
const b = make();
a(); a();
console.log(a(), b());`,
      },
      options: ["3 1", "1 1", "3 3", "2 1"],
      answer: 0,
      optionNotes: [null, "Each call to `a` increments the same `n`, so the third call returns 3.", "`a` and `b` come from different `make()` calls and have separate environments.", "`a` was called twice before the log, and the call inside the log is the third."],
      explanation: "`a` and `b` close over different environments. `a` has been called three times (the third inside `console.log`), `b` once.",
    },
    {
      id: "wc-q-lexical",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: {
        language: "javascript",
        code: `const v = "outer";
function show() { return v; }
function wrapper() {
  const v = "wrapper";
  return show();
}
console.log(wrapper());`,
      },
      options: ["outer", "wrapper", "undefined", "ReferenceError"],
      answer: 0,
      optionNotes: [null, "That would be dynamic scoping. `show` was defined at the top level, so it sees the top-level `v`.", "`v` is defined in show's lexical scope.", "`v` is reachable through the global environment."],
      explanation: "JavaScript is lexically scoped. `show` resolves `v` from where it was defined (the top level), not from where it is called.",
    },
    {
      id: "wc-q-live",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "If a captured `let` variable is reassigned after the closure is created, the closure sees the new value.",
      answer: true,
      explanation: "Closures reference the environment record, not a copy of the values. Reads always return the binding's current value.",
    },
    {
      id: "wc-q-when-created",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "When does a function capture its lexical environment?",
      options: ["When the function object is created", "The first time it is called", "Every time it is called, from the caller", "When it is returned from another function"],
      answer: 0,
      optionNotes: [null, "The environment is already stored before any call.", "The caller's environment is never used for lookup.", "Returning is not required; every function captures its environment."],
      explanation: "Function creation stores the current lexical environment in the function's [[Environment]] slot. Returning the function merely lets the closure outlive its creator.",
    },
    {
      id: "wc-q-memory",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "A function creates a 100 MB `rows` array and two closures: `onTick` (registered on a global emitter forever) logs a small `total`, and `cleanup` (run once) uses `rows`. Which statements are true in V8? (Select all that apply)",
      options: [
        "Both closures share one context object for the variables they capture",
        "`rows` can stay alive as long as `onTick` is registered",
        "`rows` is always freed as soon as the function returns",
        "Removing the `onTick` listener allows the context (and `rows`) to be collected",
      ],
      answers: [0, 1, 3],
      explanation: "Closures created in the same scope share a single context containing every captured variable. Since `onTick` lives forever, the context, including `rows`, is retained. Unregistering the listener makes the context unreachable.",
    },
    {
      id: "wc-q-slot",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "In the ECMAScript specification, the internal slot on a function object that stores the environment it was created in is called `[[____]]`. Fill in the name.",
      accepted: ["Environment", "[[Environment]]"],
      explanation: "OrdinaryFunctionCreate sets `F.[[Environment]]` to the current LexicalEnvironment; calls use it as the outer environment of the new function environment.",
    },
  ],

  recap: [
    "A closure is a function plus the lexical environment it was created in; every JavaScript function is one.",
    "Scope is lexical: lookups follow where a function is written, not where it is called.",
    "Function creation stores the current environment in [[Environment]]; each call creates a new environment whose outer is that slot.",
    "Closures capture live bindings, not snapshots; closures from the same call share state.",
    "Captured variables live in heap-allocated contexts; non-captured ones stay on the stack.",
    "Long-lived closures can retain large data, so unregister listeners and timers you no longer need.",
  ],

  flashcards: [
    { id: "wc-fc-def", kind: "definition", front: "What is a closure?", back: "A function together with a reference to the lexical environment in which it was created, letting it use those variables after the outer function returns." },
    { id: "wc-fc-lexenv", kind: "definition", front: "What is a lexical environment?", back: "An environment record (the bindings of a scope) plus a reference to the outer environment. The chain of them is the scope chain." },
    { id: "wc-fc-live", kind: "concept", front: "Do closures copy variable values?", back: "No. They keep the environment alive and read the **current** value of each binding." },
    { id: "wc-fc-v8", kind: "interview", front: "Where does V8 store captured variables?", back: "In a heap-allocated Context shared by all closures created in that scope. Non-captured locals are stack-allocated." },
    { id: "wc-fc-leak", kind: "mistake", front: "How can a closure cause a memory leak?", back: "A long-lived closure (listener, interval, cache entry) keeps its context alive, including large objects captured in the same scope." },
  ],

  references: [
    { label: "MDN: Closures", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Closures" },
    { label: "ECMAScript: Environment Records", url: "https://tc39.es/ecma262/#sec-environment-records" },
    { label: "V8 blog: Blazingly fast parsing, part 2 (lazy parsing and scopes)", url: "https://v8.dev/blog/preparser" },
  ],
};

export default whatIsAClosure;
