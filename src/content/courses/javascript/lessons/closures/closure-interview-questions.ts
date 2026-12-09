import type { Lesson } from "@/types/content";

const closureInterviewQuestions: Lesson = {
  slug: "closure-interview-questions",
  title: "Common Closure Interview Questions, Explained Step by Step",
  level: "intermediate",
  minutes: 40,
  summary: "Work through the closure puzzles interviewers love: the var loop with setTimeout and its five fixes, shared loop variables, IIFEs, sum(1)(2)(3)(), private counters and closure memory leaks.",
  objectives: [
    "Explain precisely why the var + setTimeout loop logs the same number and give several fixes",
    "Spot closures that share one binding even when let is used",
    "Solve the classic sum(1)(2)(3)() and private-counter questions",
    "Answer closure memory-leak and performance questions with engine-level reasoning",
  ],
  keyConcepts: ["var loop + setTimeout", "IIFE", "Per-iteration binding", "Shared binding", "Infinite currying", "Function properties", "Closure leaks"],

  what: `Closures are one of the most frequently tested JavaScript topics because a few lines of code can reveal whether a candidate really understands **scope**, **bindings** and **the event loop**.

This lesson collects the questions you are most likely to meet, each with the reasoning an interviewer expects to hear:

1. The \`var\` loop with \`setTimeout\` (and five ways to fix it).
2. Loops that share a binding even with \`let\`.
3. Independent vs shared counters.
4. IIFEs and why they existed.
5. \`sum(1)(2)(3)()\` and other currying puzzles.
6. Closure-related memory leaks.

Each question builds on the previous lessons: lexical environments, per-iteration bindings and async callbacks.`,

  why: `Interviewers use closure puzzles as a compact test of several fundamentals at once: function vs block scope, when callbacks run, and whether a closure holds a value or a binding. Answering "it prints 3, 3, 3" is not enough; you are expected to explain *why* and offer fixes with trade-offs.

The same misunderstandings cause production bugs: event handlers attached in loops that all act on the last element, stale values in timers, accidental shared state between "independent" instances, and memory leaks in long-running Node.js services. Practising these questions makes you faster at diagnosing those bugs.`,

  how: `A reliable method for any closure puzzle:

1. **Find every binding** the inner functions reference and ask: *how many copies of this binding exist?* One per program, one per function call, or one per loop iteration?
2. **Find when each inner function is created** (which environment its [[Environment]] slot points at).
3. **Find when each inner function runs**: synchronously, as a microtask, or as a timer task after the current script finishes.
4. **Read the binding's value at run time**, not at creation time.

For the classic loop: \`var i\` → one binding for the whole function; callbacks created in the loop all point at it; they run after the loop ends; at that moment \`i\` is 3. Apply the same four steps to every variant.`,

  subtopics: [
    {
      title: "Question 1: the var loop with setTimeout",
      body: `\`\`\`js
for (var i = 0; i < 3; i++) {
  setTimeout(() => console.log(i), 1000);
}
\`\`\`

**Answer:** it prints \`3\` three times, after about one second.

**Why:** \`var\` is function-scoped (or global here), so there is a **single** \`i\`. The three arrow functions all close over that same binding. Timer callbacks run only after the synchronous loop has finished, by which time the final \`i++\` has made \`i\` equal to 3 (the value that failed the \`i < 3\` test). The delay is irrelevant: even \`setTimeout(…, 0)\` prints 3, 3, 3.

**Fixes** (all give 0, 1, 2):

1. Use \`let\`: a fresh binding per iteration.
2. Wrap in an IIFE that receives \`i\` as a parameter: a new function scope per iteration.
3. Pass \`i\` as the third argument of \`setTimeout\`, which forwards it to the callback.
4. \`setTimeout(console.log.bind(console, i), …)\`: \`bind\` captures the current value as a bound argument.
5. Use \`forEach\` / \`Array.from\` with an index parameter: each callback call has its own parameter binding.`,
    },
    {
      title: "Question 2: let does not always save you",
      body: `Per-iteration bindings only apply to variables **declared in the \`for\` header**. If the counter is declared *outside* the loop, there is still just one binding:

\`\`\`js
const fns = [];
let i = 0;
while (i < 3) {
  fns.push(() => i);
  i++;
}
fns.map((f) => f()); // [3, 3, 3]
\`\`\`

The same is true for \`for (let i = 0; …)\` when the closures reference a different, outer variable that the loop mutates. To capture a value, declare a \`const\` **inside** the loop body: \`const current = i; fns.push(() => current);\`.`,
    },
    {
      title: "Question 3: IIFEs and the pre-ES2015 world",
      body: `An **IIFE** (\`(function () { … })()\`) creates and immediately calls a function, producing a fresh scope. Before \`let\`/\`const\` and ES modules, it was the only way to:

- avoid leaking variables into the global scope (library wrappers, the module pattern);
- create a new scope per loop iteration to capture a value.

Interviewers may ask you to fix the loop **without** \`let\`, which is the IIFE answer. You may also be asked why IIFEs start with \`(\` or \`;\`: a statement starting with \`function\` is parsed as a declaration, which cannot be called immediately, and a leading \`;\` protects against the previous line lacking a semicolon.`,
    },
    {
      title: "Question 4: sum(1)(2)(3)() and chained calls",
      body: `"Write \`sum\` so that \`sum(1)(2)(3)()\` returns 6 and works for any number of calls."

Each call must return a **new function** that remembers the running total (a closure) and, when called with no argument, returns the total. Variants include \`add(1)(2)(3) == 6\` without a final \`()\`, which relies on overriding \`valueOf\`/\`toString\` or \`Symbol.toPrimitive\` on the returned function so it converts to a number when compared with \`==\`.`,
      code: {
        language: "javascript",
        code: `const sum = (a) => (b) => (b === undefined ? a : sum(a + b));
sum(1)(2)(3)(); // 6`,
      },
    },
    {
      title: "Question 5: closures and memory",
      body: `Typical prompts: *"Can closures cause memory leaks?"*, *"When is a closure's environment garbage-collected?"*

Key points to make:

- An environment is collected when **no reachable function references it**. Closures do not leak by themselves; **long-lived references to closures** do (global listeners, intervals, caches, module-level arrays of callbacks).
- Engines only retain variables that some inner function references, but closures created in the same scope share a single context object, so one long-lived closure can retain data used only by another.
- Detection: heap snapshots in DevTools or \`node --inspect\`, looking at retainers (\`(closure)\` → \`context\`). Fix by removing listeners, clearing intervals, bounding caches and not capturing large objects unnecessarily.`,
    },
  ],

  syntax: {
    body: "The five standard fixes for the var loop, side by side:",
    code: {
      language: "javascript",
      code: `// 1. let: new binding per iteration
for (let i = 0; i < 3; i++) setTimeout(() => console.log(i));

// 2. IIFE: new function scope per iteration
for (var i = 0; i < 3; i++) {
  (function (j) {
    setTimeout(() => console.log(j));
  })(i);
}

// 3. Extra setTimeout argument is passed to the callback
for (var i = 0; i < 3; i++) setTimeout((j) => console.log(j), 0, i);

// 4. bind captures the current value as an argument
for (var i = 0; i < 3; i++) setTimeout(console.log.bind(console, i));

// 5. forEach: a parameter binding per callback call
[0, 1, 2].forEach((i) => setTimeout(() => console.log(i)));`,
    },
  },

  examples: [
    {
      id: "ciq-classic",
      title: "The classic: var + setTimeout",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `for (var i = 0; i < 3; i++) {
  setTimeout(() => console.log("var i =", i), 0);
}
console.log("loop done, i =", i); // var leaks out of the loop`,
      expectedOutput: `loop done, i = 3
var i = 3
var i = 3
var i = 3`,
      explanation: "There is one `i` for the whole scope; it is even visible after the loop. The synchronous `console.log` runs first, then the three timer callbacks, which all read the same binding whose value is now 3.",
    },
    {
      id: "ciq-five-fixes",
      title: "All five fixes produce 0, 1, 2",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const out = { let: [], iife: [], arg: [], bind: [], forEach: [] };
const record = (key, value) => out[key].push(value);

for (let i = 0; i < 3; i++) setTimeout(() => record("let", i), 0);

for (var a = 0; a < 3; a++) {
  (function (j) {
    setTimeout(() => record("iife", j), 0);
  })(a);
}

for (var b = 0; b < 3; b++) setTimeout((j) => record("arg", j), 0, b);

for (var c = 0; c < 3; c++) setTimeout(record.bind(null, "bind", c), 0);

[0, 1, 2].forEach((i) => setTimeout(() => record("forEach", i), 0));

setTimeout(() => console.log(out), 5);`,
      expectedOutput: `{ let: [ 0, 1, 2 ], iife: [ 0, 1, 2 ], arg: [ 0, 1, 2 ], bind: [ 0, 1, 2 ], forEach: [ 0, 1, 2 ] }`,
      explanation: "Every fix gives each callback its own binding or value: a per-iteration `let` binding, an IIFE parameter, a value forwarded by `setTimeout`, a bound argument, or a `forEach` callback parameter. Mention `let` first in an interview; the others show you understand the mechanism.",
    },
    {
      id: "ciq-shared-even-with-let",
      title: "Shared bindings even with let",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Counter declared outside the loop header: one binding
const fromWhile = [];
let n = 0;
while (n < 3) {
  fromWhile.push(() => n);
  n++;
}
console.log(fromWhile.map((f) => f()));

// Fix: capture a const inside the body
const fixed = [];
let m = 0;
while (m < 3) {
  const current = m;
  fixed.push(() => current);
  m++;
}
console.log(fixed.map((f) => f()));

// for...of with const: a fresh binding per iteration
const fromForOf = [];
for (const item of ["x", "y", "z"]) fromForOf.push(() => item);
console.log(fromForOf.map((f) => f()));`,
      expectedOutput: `[ 3, 3, 3 ]
[ 0, 1, 2 ]
[ 'x', 'y', 'z' ]`,
      explanation: "`let` creates per-iteration bindings only for variables declared in a `for` (or `for…of`/`for…in`) header. A `while` loop's body is a block, so a `const` declared inside it is new on each iteration, but `n` declared outside is shared.",
    },
    {
      id: "ciq-counter-puzzles",
      title: "Shared or independent? Counter puzzles",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function makeCounter() {
  let count = 0;
  return { inc: () => ++count, get: () => count };
}

// Puzzle A: one factory call, two references
const c1 = makeCounter();
const c2 = c1;
c1.inc();
c2.inc();
console.log("A:", c1.get(), c2.get());

// Puzzle B: two factory calls
const d1 = makeCounter();
const d2 = makeCounter();
d1.inc();
console.log("B:", d1.get(), d2.get());

// Puzzle C: calling the factory every time
console.log("C:", makeCounter().inc(), makeCounter().inc());

// Puzzle D: shared module-level state
let shared = 0;
const makeBadCounter = () => ({ inc: () => ++shared });
const e1 = makeBadCounter();
const e2 = makeBadCounter();
e1.inc();
console.log("D:", e2.inc());`,
      expectedOutput: `A: 2 2
B: 1 0
C: 1 1
D: 2`,
      explanation: "A: both variables reference the same object, whose methods share one environment. B: two calls create two environments. C: each `makeCounter()` call creates a fresh counter that is immediately discarded. D: `shared` lives outside the factory, so every 'instance' shares it, a common bug when converting singletons into factories.",
    },
    {
      id: "ciq-sum-chain",
      title: "sum(1)(2)(3)() and add(1)(2) == 3",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Variant 1: terminate with an empty call
function sum(a) {
  return function next(b) {
    return b === undefined ? a : sum(a + b);
  };
}
console.log(sum(1)(2)(3)());
console.log(sum(10)());

// Variant 2: no terminating call, convert on demand
function add(a) {
  const fn = (b) => add(a + b);
  fn[Symbol.toPrimitive] = () => a; // used by ==, +, template literals
  return fn;
}
console.log(add(1)(2)(3) == 6);
console.log(\`total: \${add(4)(5)}\`);
console.log(+add(1)(1)(1));`,
      expectedOutput: `6
10
true
total: 9
3`,
      explanation: "Each call returns a brand-new function whose closure holds the running total `a`, so partial chains are reusable and immutable. Variant 2 attaches `Symbol.toPrimitive` to the returned function; loose equality, unary `+` and template literals call it to convert the function to a primitive. Prefer variant 1 in real code: implicit conversion is clever but surprising.",
    },
  ],

  visualization: {
    id: "js-closure",
    caption: "Replay the var loop: watch the three callbacks point at a single `i` in one environment. Then switch to `let` and watch three separate per-iteration environments appear, each with its own `i`.",
  },

  internals: `### Why exactly 3?

A \`for (var i = 0; i < 3; i++)\` loop executes: init (\`i = 0\`), test, body, update (\`i++\`), test, … The loop ends when the **test fails**, which happens right after the update that set \`i\` to 3. So the final value is the first value that fails the condition, not the last value the body saw (2).

### How let gets a binding per iteration

The spec's *ForBodyEvaluation* calls *CreatePerIterationEnvironment* **before the first iteration and after each body, before the update expression**. It creates a new declarative environment and copies the current values of the \`let\` bindings declared in the header. Closures created during an iteration point at that iteration's environment, and the subsequent \`i++\` modifies the *next* environment's copy. Engines optimise this away when no closure captures the variable, so \`let\` loops are not slower in practice.

### Why setTimeout's extra arguments work

\`setTimeout(callback, delay, ...args)\` stores \`args\` with the timer and calls \`callback(...args)\` when it fires. The value is copied at registration time, not looked up later, so it behaves like a snapshot.

### Function objects are allocated per evaluation

Every evaluation of an arrow or function expression creates a new function object. In a loop of 10,000 iterations that registers a callback, you get 10,000 function objects (sharing the same compiled bytecode). With \`let\`, you may also get 10,000 small environments. This is normally negligible, but it explains why handler delegation (one listener on a parent) scales better than a listener per element.`,

  mistakes: [
    {
      title: "Answering only 'it prints 3' without the reasoning",
      explanation: "Interviewers want the mechanism: one function-scoped binding, callbacks run after the loop finishes, and the loop exits when the test fails with i === 3. Then offer at least two fixes and explain why each works.",
    },
    {
      title: "Claiming the delay value matters",
      explanation: "Changing `1000` to `0` or to `i * 1000` does not change which value is read; callbacks always run after the synchronous loop. With `i * 1000` they print 3, 3, 3 at different times.",
      wrong: { language: "javascript", code: `for (var i = 0; i < 3; i++) {\n  setTimeout(() => console.log(i), i * 1000); // still 3, 3, 3 (just spaced out)\n}` },
      right: { language: "javascript", code: `for (let i = 0; i < 3; i++) {\n  setTimeout(() => console.log(i), i * 1000); // 0, 1, 2 one second apart\n}` },
    },
    {
      title: "Assuming let fixes every loop",
      explanation: "Only bindings declared in the `for` header (or inside the body) are fresh per iteration. A counter declared before a `while` loop, or an outer variable the loop mutates, is still shared.",
      wrong: { language: "javascript", code: `let page = 1;\nwhile (page <= 3) {\n  setTimeout(() => load(page)); // load(4) three times\n  page++;\n}` },
      right: { language: "javascript", code: `for (let page = 1; page <= 3; page++) {\n  setTimeout(() => load(page)); // load(1), load(2), load(3)\n}` },
    },
    {
      title: "Accidentally sharing state between 'instances'",
      explanation: "Declaring state outside the factory function makes every returned object share it. State that must be per-instance has to be declared inside the factory.",
      wrong: { language: "javascript", code: `const cache = new Map();\nfunction createClient() {\n  return { get: (k) => cache.get(k), set: (k, v) => cache.set(k, v) };\n}` },
      right: { language: "javascript", code: `function createClient() {\n  const cache = new Map(); // one per client\n  return { get: (k) => cache.get(k), set: (k, v) => cache.set(k, v) };\n}` },
    },
  ],

  bestPractices: [
    "Use the four-step method: count bindings, find creation time, find run time, read the value at run time.",
    "In interviews, state the output, explain the mechanism, then give `let` plus one pre-ES2015 fix (IIFE or setTimeout argument).",
    "In real code, prefer `let`/`const` and array methods; IIFEs are rarely needed since block scope and ES modules exist.",
    "Declare per-instance state inside factories; keep module-level state for deliberate singletons only.",
    "When talking about leaks, distinguish closures themselves from long-lived references to closures.",
    "Prefer explicit APIs (`sum(1)(2)()`, `.value()`) over implicit primitive conversion tricks in production code.",
  ],

  interview: [
    {
      question: "What does `for (var i = 0; i < 3; i++) setTimeout(() => console.log(i), 1000)` print, and how do you fix it?",
      answer: "It prints 3 three times after one second. `var` creates a single function-scoped `i`; all three callbacks close over it, and they run after the loop has ended with `i === 3`. Fixes: use `let` (a new binding per iteration), wrap the body in an IIFE taking `i` as a parameter, pass `i` as setTimeout's third argument, use `bind` to pre-fill the argument, or iterate with `forEach` so each callback has its own parameter.",
      level: "beginner",
    },
    {
      question: "Why does `let` fix it? Isn't `i++` modifying the same variable?",
      answer: "For `let` declarations in a `for` header, the spec creates a new environment per iteration (CreatePerIterationEnvironment) and copies the current value into it before the update expression runs. The `i++` therefore increments the next iteration's copy, and closures from earlier iterations keep their own binding.",
      level: "intermediate",
    },
    {
      question: "Write `sum` such that `sum(1)(2)(3)()` returns 6.",
      answer: "`const sum = (a) => (b) => (b === undefined ? a : sum(a + b));` Each call returns a new function closing over the running total; calling it without an argument returns the total. Because each step creates a new closure rather than mutating shared state, intermediate results like `const s = sum(1)(2)` can be reused safely.",
      level: "intermediate",
    },
    {
      question: "Can closures cause memory leaks? Give an example and a fix.",
      answer: "Closures keep their environment alive while they are reachable. A leak occurs when a closure is held longer than intended, for example a listener added to `window` in a component that is later removed, capturing the component's large data. The fix is to remove the listener (or use `AbortController`'s `signal` with addEventListener), clear intervals, bound caches, and avoid capturing large objects in long-lived callbacks. Heap snapshots reveal retainers through closure contexts.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "ciq-ex-fix-handlers",
      title: "Fix the handler factory",
      difficulty: "easy",
      language: "javascript",
      prompt: "`createHandlers(labels)` should return an array of functions, where the function at index `k` returns the string `\"<k>: <label>\"` (for example `\"1: Save\"`). The starter uses `var` and every handler returns the wrong value. Fix it.",
      requirements: ["Each handler returns its own index and label", "Works for any number of labels", "Returns an empty array for no labels"],
      input: "createHandlers([\"Open\", \"Save\"]).map((h) => h())",
      expectedOutput: "[ '0: Open', '1: Save' ]",
      starter: `function createHandlers(labels) {
  var handlers = [];
  for (var i = 0; i < labels.length; i++) {
    handlers.push(function () {
      return i + ": " + labels[i];
    });
  }
  return handlers;
}
`,
      hints: [
        "How many `i` bindings exist with `var`? What is its value when the handlers are finally called?",
        "Change `var i` to `let i`, or build the handlers with `labels.map((label, i) => …)`.",
      ],
      tests: [
        { description: "two labels", call: "createHandlers(['Open', 'Save']).map((h) => h())", expected: ["0: Open", "1: Save"] },
        { description: "three labels", call: "createHandlers(['a', 'b', 'c']).map((h) => h())", expected: ["0: a", "1: b", "2: c"] },
        { description: "no labels", call: "createHandlers([])", expected: [], hidden: true },
      ],
      solution: `function createHandlers(labels) {
  return labels.map((label, i) => () => i + ": " + label);
}`,
      explanation: "With `var`, every handler reads the single `i`, which equals `labels.length` after the loop, so they return `\"2: undefined\"`. `map` gives each callback invocation its own `label` and `i` parameters, so each returned arrow captures distinct bindings. Changing `var i` to `let i` also works.",
    },
    {
      kind: "code",
      id: "ciq-ex-sum",
      title: "Infinite currying sum",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `sum(a)` so that `sum(1)(2)(3)()` returns `6`, `sum(5)()` returns `5`, and any chain length works. Intermediate functions must be **reusable**: `const s = sum(1)(2); s(3)(); s(10)();` must return `6` and `13`.",
      requirements: ["Calling with no argument returns the total", "Any number of chained calls", "Intermediate functions are independent and reusable"],
      input: "sum(1)(2)(3)()",
      expectedOutput: "6",
      starter: `let total = 0;
function sum(a) {
  total += a;
  return function next(b) {
    if (b === undefined) return total;
    return sum(b);
  };
}
`,
      hints: [
        "The starter's global `total` is shared by every chain, so results leak between calls.",
        "Return a function that closes over the running total and creates a new chain step with `sum(a + b)`.",
        "Base case: `b === undefined` returns `a`.",
      ],
      tests: [
        { description: "sum(1)(2)(3)() is 6", call: "sum(1)(2)(3)()", expected: 6 },
        { description: "sum(5)() is 5", call: "sum(5)()", expected: 5 },
        { description: "chains are independent", call: "[sum(1)(1)(), sum(2)(2)()]", expected: [2, 4] },
        { description: "intermediate steps are reusable", call: "(() => { const s = sum(1)(2); return [s(3)(), s(10)()]; })()", expected: [6, 13], hidden: true },
      ],
      solution: `function sum(a) {
  return function next(b) {
    return b === undefined ? a : sum(a + b);
  };
}`,
      explanation: "Each call to `sum` creates a new environment containing the running total `a`. `next` either returns it or starts a new step with the updated total, never mutating existing state. That is why `s(3)` and `s(10)` both start from 3. The starter's shared global is the 'accidentally shared state' bug.",
    },
    {
      kind: "code",
      id: "ciq-ex-rate-limiter",
      title: "Closure-based rate limiter",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `createRateLimiter(limit, windowMs, now = Date.now)` that returns a function `allow(key)`. It returns `true` if `key` has made fewer than `limit` allowed calls in the last `windowMs` milliseconds (a sliding window), and `false` otherwise. Each key is limited independently, and each limiter has its own state. The `now` parameter lets tests inject a fake clock.",
      requirements: ["Per-key limits", "Sliding window: calls older than `windowMs` no longer count", "Rejected calls are not counted", "State is private to each limiter"],
      input: "limit 2 per 1000ms: allow('ip1') at t=0, 10, 20",
      expectedOutput: "true, true, false",
      starter: `function createRateLimiter(limit, windowMs, now = Date.now) {
  return function allow(key) {
    return true;
  };
}
`,
      hints: [
        "Keep a `Map` from key to an array of timestamps of allowed calls, inside the closure.",
        "On each call, drop timestamps where `t <= now() - windowMs`.",
        "If the remaining count is below `limit`, push the current time and return true; otherwise return false.",
      ],
      tests: [
        { description: "third call within the window is rejected", call: "(() => { let t = 0; const allow = createRateLimiter(2, 1000, () => t); const r = []; for (t of [0, 10, 20]) r.push(allow('ip1')); return r; })()", expected: [true, true, false] },
        { description: "calls are allowed again after the window slides", call: "(() => { let t = 0; const allow = createRateLimiter(2, 1000, () => t); const r = []; for (t of [0, 500, 900, 1000, 1400, 1501]) r.push(allow('u')); return r; })()", expected: [true, true, false, true, false, true] },
        { description: "keys are independent", call: "(() => { const allow = createRateLimiter(1, 1000, () => 0); return [allow('a'), allow('b'), allow('a')]; })()", expected: [true, true, false] },
        { description: "limiters do not share state", call: "(() => { const a = createRateLimiter(1, 1000, () => 0); const b = createRateLimiter(1, 1000, () => 0); a('k'); return b('k'); })()", expected: true, hidden: true },
      ],
      solution: `function createRateLimiter(limit, windowMs, now = Date.now) {
  const hits = new Map(); // key -> timestamps of allowed calls

  return function allow(key) {
    const t = now();
    const recent = (hits.get(key) ?? []).filter((ts) => ts > t - windowMs);
    if (recent.length >= limit) {
      hits.set(key, recent);
      return false;
    }
    recent.push(t);
    hits.set(key, recent);
    return true;
  };
}`,
      explanation: "The `hits` map is private closure state, created once per limiter. Each call prunes timestamps that have left the window, so the window slides with time. Rejected calls are not recorded, which matches how most API gateways count. In production you would also evict keys with no recent hits (or use a store like Redis) so the map does not grow forever.",
    },
  ],

  quiz: [
    {
      id: "ciq-q-classic-delay",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this print?",
      code: { language: "javascript", code: `for (var i = 1; i <= 3; i++) {\n  setTimeout(() => console.log(i), i * 100);\n}` },
      options: ["4 4 4", "1 2 3", "3 3 3", "1 1 1"],
      answer: 0,
      optionNotes: [null, "That would need a binding per iteration (`let`).", "The loop exits when `i <= 3` fails, i.e. when `i` is 4.", "The callbacks read `i` when they run, not when they are created."],
      explanation: "One shared `i`; the loop ends when `i` becomes 4. The different delays only spread the three logs over time.",
    },
    {
      id: "ciq-q-while",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "javascript", code: `const fns = [];\nlet x = 0;\nwhile (x < 2) {\n  const y = x;\n  fns.push(() => [x, y]);\n  x++;\n}\nconsole.log(fns.map((f) => f()));` },
      options: ["[ [ 2, 0 ], [ 2, 1 ] ]", "[ [ 0, 0 ], [ 1, 1 ] ]", "[ [ 2, 2 ], [ 2, 2 ] ]", "[ [ 1, 0 ], [ 1, 1 ] ]"],
      answer: 0,
      explanation: "`x` is declared outside the loop, so both closures share it (2 at call time). `y` is a `const` declared inside the block, so each iteration has its own `y`.",
    },
    {
      id: "ciq-q-iife",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Wrapping the loop body in an IIFE that takes `i` as a parameter fixes the var + setTimeout bug because each call creates a new parameter binding.",
      answer: true,
      explanation: "Every IIFE call creates a new function environment whose parameter holds the current value of `i`; the callback captures that parameter.",
    },
    {
      id: "ciq-q-fixes",
      format: "multiple",
      category: "completion",
      difficulty: "medium",
      prompt: "Which changes make `for (var i = 0; i < 3; i++) setTimeout(() => console.log(i))` print 0, 1, 2? (Select all that apply)",
      options: [
        "Replace `var` with `let`",
        "Use `setTimeout((j) => console.log(j), 0, i)`",
        "Use `setTimeout(() => console.log(i), i)`",
        "Use `setTimeout(console.log.bind(console, i))`",
      ],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Changing the delay does not change which binding the callback reads.", null],
      explanation: "`let`, a forwarded argument and a bound argument all give each callback its own value. Changing the delay does not.",
    },
    {
      id: "ciq-q-shared-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Two carts created with `createCart()` show each other's items. What is the bug?",
      code: { language: "javascript", code: `const items = [];\nfunction createCart() {\n  return { add: (x) => items.push(x), list: () => [...items] };\n}` },
      options: ["`items` is declared outside the factory, so all carts share it", "Arrow functions cannot be methods", "Spreading `items` mutates it", "`push` returns the wrong value"],
      answer: 0,
      explanation: "State intended to be per-instance must be created inside the factory so each call gets a new environment. Move `const items = []` into `createCart`.",
    },
    {
      id: "ciq-q-sum-text",
      format: "text",
      category: "output",
      difficulty: "medium",
      prompt: "Given `const sum = (a) => (b) => (b === undefined ? a : sum(a + b));`, what does `sum(2)(3)(4)()` return?",
      accepted: ["9"],
      explanation: "2 + 3 + 4 = 9. Each call returns a new function remembering the running total until the empty call returns it.",
    },
  ],

  recap: [
    "var + setTimeout prints the final value because all callbacks share one function-scoped binding and run after the loop.",
    "The loop exits when the test fails, so the shared value is the first one that fails the condition.",
    "Fixes: let, IIFE parameter, setTimeout's extra arguments, bind, or forEach/map parameters.",
    "let only helps for bindings declared in the for header or inside the body; outer variables stay shared.",
    "sum(1)(2)(3)() works by returning a new closure that holds the running total at each step.",
    "Closures leak only when something long-lived keeps referencing them; remove listeners, clear timers, bound caches.",
  ],

  flashcards: [
    { id: "ciq-fc-classic", kind: "interview", front: "`for (var i=0;i<3;i++) setTimeout(()=>console.log(i))` prints?", back: "3, 3, 3: one shared `i`, read after the loop has finished." },
    { id: "ciq-fc-fixes", kind: "concept", front: "Name four fixes for the var loop bug.", back: "`let`; an IIFE with `i` as parameter; `setTimeout(cb, 0, i)`; `cb.bind(null, i)`; or `forEach`." },
    { id: "ciq-fc-while", kind: "mistake", front: "Does `let` fix closures in a `while` loop with a counter declared before it?", back: "No. Only header (or body) declarations are per-iteration; the outer counter is a single shared binding." },
    { id: "ciq-fc-sum", kind: "syntax", front: "One-liner for `sum(1)(2)(3)()`?", back: "`const sum = (a) => (b) => (b === undefined ? a : sum(a + b));`" },
    { id: "ciq-fc-iife", kind: "definition", front: "What is an IIFE?", back: "An Immediately Invoked Function Expression: `(function () { … })()`, used to create a private scope." },
  ],

  references: [
    { label: "MDN: Closures (creating closures in loops)", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Closures#creating_closures_in_loops_a_common_mistake" },
    { label: "MDN: for statement (lexical declarations in the init block)", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/for" },
    { label: "ECMAScript: CreatePerIterationEnvironment", url: "https://tc39.es/ecma262/#sec-createperiterationenvironment" },
    { label: "MDN: Symbol.toPrimitive", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Symbol/toPrimitive" },
  ],
};

export default closureInterviewQuestions;
