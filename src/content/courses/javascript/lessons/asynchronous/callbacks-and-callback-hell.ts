import type { Lesson } from "@/types/content";

const callbacksAndCallbackHell: Lesson = {
  slug: "callbacks-and-callback-hell",
  title: "Callbacks, Error-First Conventions and Callback Hell",
  level: "intermediate",
  minutes: 30,
  summary: "Learn how callbacks deliver asynchronous results, the Node.js error-first convention, and why deeply nested callbacks led the language to promises.",
  objectives: [
    "Distinguish synchronous callbacks from asynchronous callbacks",
    "Write and consume error-first (Node.js style) callbacks correctly",
    "Recognise callback hell and the inversion-of-control problems behind it",
    "Flatten nested callbacks and coordinate series/parallel callback tasks",
    "Convert a callback API into a promise API",
  ],
  keyConcepts: ["Callback", "Higher-order function", "Error-first callback", "Callback hell (pyramid of doom)", "Inversion of control", "Releasing Zalgo", "promisify"],

  what: `A **callback** is a function you pass to another function so that it can be called later. When the receiving function calls it before returning (like \`array.map(fn)\`), it is a **synchronous callback**. When it is called after some asynchronous operation completes (like \`setTimeout(fn, 100)\` or \`fs.readFile(path, fn)\`), it is an **asynchronous callback**.

Before promises (ES2015), callbacks were *the* way to receive asynchronous results in JavaScript. Node.js standardised the **error-first** form: \`callback(error, result)\`.

**Callback hell** (the "pyramid of doom") is what happens when each step depends on the previous one: every step adds a level of nesting and its own error check, and the code drifts to the right.`,

  why: `Callbacks are still everywhere: DOM event listeners, \`Array\` methods, timers, Node.js core APIs (\`fs\`, \`dns\`, \`zlib\` all have callback forms), stream events, and many older libraries. Reading and adapting callback APIs is a daily task.

Understanding *why* callbacks became painful explains the design of promises and \`async/await\`:

- Error handling must be repeated at every level and is easy to forget.
- You hand control of your continuation to someone else's code (**inversion of control**): it may call you twice, never, synchronously, or swallow errors.
- Sequencing, parallelism and "first error wins" have to be hand-written each time.`,

  how: `A callback works because functions are **first-class values** and **closures** keep the variables they reference alive. When you write:

\`\`\`js
readConfig("app.json", (err, config) => { ... });
\`\`\`

the arrow function object is stored by \`readConfig\` (or by the host API it uses). When the I/O completes, the host queues a task; the event loop runs it and that task invokes your function with \`(err, config)\`. Your function still sees the variables from where it was defined, thanks to its closure.

The **error-first** convention gives every async callback the same shape: the first argument is an \`Error\` (or \`null\`) and the remaining arguments are results. Because an asynchronous error is thrown *later*, on a different call stack, a \`try/catch\` around the original call cannot catch it; errors must be passed as values.`,

  subtopics: [
    {
      title: "Synchronous vs asynchronous callbacks",
      body: `\`[1, 2, 3].forEach(fn)\` calls \`fn\` three times **before** \`forEach\` returns. \`setTimeout(fn)\` returns first and calls \`fn\` later. Both are callbacks; what matters is *when* they run.

A function should be **consistently** one or the other. An API that sometimes calls back synchronously (e.g. on a cache hit) and sometimes asynchronously (on a cache miss) makes ordering unpredictable. This bug class is nicknamed "releasing Zalgo". Fix it by always deferring, for example with \`queueMicrotask\` or \`process.nextTick\` in Node.js.`,
    },
    {
      title: "The error-first callback convention",
      body: `Node.js core APIs call \`callback(err, ...results)\`:

- On failure: \`err\` is an \`Error\` instance and results are omitted.
- On success: \`err\` is \`null\` (or \`undefined\`).

The consumer **must** check \`err\` first and return early. Throwing inside an async callback is not a substitute: there is no caller left on the stack to catch it, so in Node.js it becomes an uncaught exception that can crash the process.`,
      code: {
        language: "javascript",
        code: `fs.readFile("config.json", "utf8", (err, text) => {
  if (err) {
    return handleError(err); // return early: do not fall through
  }
  const config = JSON.parse(text);
  start(config);
});`,
      },
    },
    {
      title: "Callback hell and inversion of control",
      body: `When step 2 needs step 1's result and step 3 needs step 2's, each step nests inside the previous callback. Readability suffers, but the deeper problem is **trust**: you hand your continuation to third-party code and hope it:

1. calls you exactly once,
2. calls you asynchronously, every time,
3. passes errors instead of throwing them,
4. eventually calls you at all.

Promises fix this by inverting the inversion: the async function returns an object *you* hold, which can settle only once and always notifies asynchronously.`,
    },
    {
      title: "Taming callbacks: named functions, control flow helpers, promisify",
      body: `Before promises, teams flattened callback code with:

- **Named functions** for each step, so the pyramid becomes a list.
- **Control-flow helpers** such as \`series\` and \`parallel\` (popularised by the \`async\` library) that coordinate arrays of tasks.
- **Wrappers**: today, \`util.promisify\` in Node.js (or a hand-written wrapper) converts an error-first function into one that returns a promise, so you can use \`await\`. Most Node.js modules also ship promise versions, e.g. \`fs/promises\`.`,
    },
  ],

  syntax: {
    body: "An error-first asynchronous function accepts its callback as the last parameter and calls it exactly once.",
    code: {
      language: "javascript",
      code: `function getUser(id, callback) {
  setTimeout(() => {
    if (id <= 0) return callback(new Error("Invalid id"));
    callback(null, { id, name: "Ada" });
  }, 10);
}

getUser(1, (err, user) => {
  if (err) return console.error(err.message);
  console.log(user.name);
});`,
    },
  },

  examples: [
    {
      id: "sync-vs-async-callback",
      title: "The same idea, two timings",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `console.log("before");

[1, 2].forEach((n) => console.log("sync callback", n));

setTimeout(() => console.log("async callback"), 0);

console.log("after");`,
      expectedOutput: `before
sync callback 1
sync callback 2
after
async callback`,
      explanation: "`forEach` invokes its callback during the call, so those logs appear between \"before\" and \"after\". `setTimeout` stores the callback and returns; it runs later in its own task.",
    },
    {
      id: "error-first",
      title: "Producing and consuming error-first callbacks",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const configs = { "app.json": '{"port":8080}', "bad.json": "{oops" };

function readConfig(name, callback) {
  setTimeout(() => {
    const text = configs[name];
    if (text === undefined) return callback(new Error("ENOENT: " + name));
    let config;
    try {
      config = JSON.parse(text);
    } catch (parseError) {
      return callback(new Error("Invalid JSON in " + name));
    }
    callback(null, config); // called outside try: consumer errors are not misreported
  }, 5);
}

function report(err, config) {
  if (err) return console.log("error:", err.message);
  console.log("port:", config.port);
}

readConfig("app.json", report);
readConfig("missing.json", report);
readConfig("bad.json", report);`,
      expectedOutput: `port: 8080
error: ENOENT: missing.json
error: Invalid JSON in bad.json`,
      explanation: "The producer converts every failure (missing file, parse error) into an `Error` passed as the first argument, and never throws from inside the timer. The consumer checks `err` first and returns early. The success callback is invoked *outside* the `try`, so an exception thrown by the consumer is never mistaken for a parse error (and the callback is never called twice).",
    },
    {
      id: "pyramid",
      title: "The pyramid of doom",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const db = {
  users: { 1: { id: 1, name: "Ada" } },
  orders: { 1: [{ id: 501, total: 40 }] },
  invoices: { 501: { orderId: 501, status: "paid" } },
};
const later = (fn) => setTimeout(fn, 1);

function getUser(id, cb) { later(() => db.users[id] ? cb(null, db.users[id]) : cb(new Error("no user"))); }
function getOrders(user, cb) { later(() => cb(null, db.orders[user.id] ?? [])); }
function getInvoice(order, cb) { later(() => db.invoices[order.id] ? cb(null, db.invoices[order.id]) : cb(new Error("no invoice"))); }

getUser(1, (err, user) => {
  if (err) return console.log("failed:", err.message);
  getOrders(user, (err, orders) => {
    if (err) return console.log("failed:", err.message);
    getInvoice(orders[0], (err, invoice) => {
      if (err) return console.log("failed:", err.message);
      console.log(user.name, "order", invoice.orderId, "is", invoice.status);
    });
  });
});`,
      expectedOutput: `Ada order 501 is paid`,
      explanation: "Three dependent steps produce three levels of nesting and three copies of the error check. Add logging, retries or a timeout to each step and the code becomes very hard to follow. Each inner callback also relies on the outer closures (`user`, `orders`).",
    },
    {
      id: "zalgo",
      title: "Releasing Zalgo: a callback that is sometimes synchronous",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const cache = new Map();

// BUG: synchronous on cache hit, asynchronous on miss
function getPriceInconsistent(sku, cb) {
  if (cache.has(sku)) return cb(cache.get(sku));
  setTimeout(() => { cache.set(sku, 9.99); cb(9.99); }, 1);
}

// FIX: always asynchronous
function getPrice(sku, cb) {
  if (cache.has(sku)) return queueMicrotask(() => cb(cache.get(sku)));
  setTimeout(() => { cache.set(sku, 9.99); cb(9.99); }, 1);
}

function render(label, fetchPrice) {
  let status = "loading";
  fetchPrice("sku-1", (price) => { status = "loaded " + price; });
  console.log(label, "status right after call:", status);
}

setTimeout(() => {       // runs after the cache is warm
  render("inconsistent", getPriceInconsistent);
  render("consistent  ", getPrice);
}, 10);
getPriceInconsistent("sku-1", () => {}); // warm the cache`,
      expectedOutput: `inconsistent status right after call: loaded 9.99
consistent   status right after call: loading`,
      explanation: "With a warm cache the inconsistent version runs the callback *before* returning, so code after the call sees a different state than on a cold cache. Bugs like this only appear in some environments or timing conditions. Deferring with `queueMicrotask` makes the API always asynchronous. Promises enforce this guarantee automatically.",
    },
    {
      id: "promisify",
      title: "Real-world: wrapping a callback API in a promise",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Minimal version of Node's util.promisify
function promisify(fn) {
  return (...args) =>
    new Promise((resolve, reject) => {
      fn(...args, (err, value) => (err ? reject(err) : resolve(value)));
    });
}

function lookupDns(host, cb) {
  setTimeout(() => {
    if (host.endsWith(".invalid")) return cb(new Error("ENOTFOUND " + host));
    cb(null, "93.184.216.34");
  }, 5);
}

const lookup = promisify(lookupDns);

const ip = await lookup("example.com");
console.log("resolved:", ip);

try {
  await lookup("nope.invalid");
} catch (err) {
  console.log("rejected:", err.message);
}`,
      expectedOutput: `resolved: 93.184.216.34
rejected: ENOTFOUND nope.invalid`,
      explanation: "The wrapper appends its own error-first callback and maps `err` to `reject` and the value to `resolve`. The caller now gets a promise, so sequencing uses `await` and errors use `try/catch`. In Node.js use the built-in `util.promisify` or the promise API of the module (`dns/promises`, `fs/promises`).",
    },
  ],

  visualization: {
    id: "js-event-loop",
    caption: "Trace a nested callback chain: each asynchronous step leaves the call stack completely, waits in the host, and comes back as a new task. Notice that the outer function has long returned when the inner callback runs.",
  },

  internals: `### What keeps a callback alive?

When you pass a callback to \`setTimeout\` or \`fs.readFile\`, the host stores a reference to the function object. That reference keeps the function **and its closure scope** reachable, so the garbage collector cannot free variables the callback uses. When the callback has run and the host drops its reference, the closure becomes collectable. This is why registered-but-never-removed callbacks (event listeners, intervals) leak memory.

### Why try/catch cannot catch async errors

\`try { setTimeout(() => { throw new Error("x"); }) } catch {}\` does nothing useful: by the time the callback throws, the \`try\` block's frame has long been popped. The exception propagates to the top of a *new* call stack started by the event loop. In browsers it reaches \`window.onerror\`; in Node.js it triggers \`process.on("uncaughtException")\` or crashes the process.

### Node.js and the callback contract

Node's internal APIs guarantee that callbacks are always invoked asynchronously (they use \`process.nextTick\` when a result is available immediately). \`util.promisify\` checks for a \`util.promisify.custom\` symbol so APIs such as \`setTimeout\` can expose a custom promise version.`,

  mistakes: [
    {
      title: "Forgetting to return after handling the error",
      explanation: "Without `return`, execution continues and uses an undefined result, often calling the callback a second time.",
      wrong: { language: "javascript", code: `getUser(id, (err, user) => {\n  if (err) callback(err);\n  callback(null, user.name); // runs even on error: TypeError or double call\n});` },
      right: { language: "javascript", code: `getUser(id, (err, user) => {\n  if (err) return callback(err);\n  callback(null, user.name);\n});` },
    },
    {
      title: "Throwing from inside an async callback",
      explanation: "The thrown error escapes to the event loop, not to the code that started the operation. Pass errors as the first callback argument instead.",
      wrong: { language: "javascript", code: `function load(cb) {\n  setTimeout(() => {\n    throw new Error("failed"); // uncaught, may crash Node\n  }, 10);\n}` },
      right: { language: "javascript", code: `function load(cb) {\n  setTimeout(() => cb(new Error("failed")), 10);\n}` },
    },
    {
      title: "Calling a callback both synchronously and asynchronously",
      explanation: "Mixed timing makes ordering depend on cache state or input. Always defer (queueMicrotask / process.nextTick) when a result is available immediately.",
    },
    {
      title: "Calling the callback inside the try block",
      explanation: "If the consumer's callback throws, your `catch` catches *their* error and calls the callback a second time with it. Compute the result inside `try`, call the callback outside.",
      wrong: { language: "javascript", code: `try {\n  cb(null, JSON.parse(text)); // consumer's exception lands in catch\n} catch (e) {\n  cb(e); // second call!\n}` },
      right: { language: "javascript", code: `let data;\ntry { data = JSON.parse(text); } catch (e) { return cb(e); }\ncb(null, data);` },
    },
  ],

  bestPractices: [
    "Follow the error-first convention for callback APIs: `callback(err)` on failure, `callback(null, result)` on success.",
    "Guarantee each callback is called exactly once and always asynchronously.",
    "Return immediately after passing an error to a callback.",
    "Prefer promise-based APIs (`fs/promises`, `util.promisify`) in new code and keep callbacks at the edges.",
    "Flatten unavoidable callback code with small named functions rather than anonymous nesting.",
  ],

  interview: [
    {
      question: "What is callback hell and what actually makes it a problem?",
      answer: "Deep nesting caused by sequential async steps, each in the previous step's callback. Beyond readability, the real issues are repeated, easily-forgotten error handling, difficulty composing (parallel, race, retry) and inversion of control: you trust third-party code to call your continuation exactly once, asynchronously, with errors as values.",
      level: "beginner",
    },
    {
      question: "What is the error-first callback pattern?",
      answer: "A Node.js convention where the callback's first parameter is an Error or null and subsequent parameters are results. It gives all async APIs a uniform shape and forces consumers to consider failure first. `util.promisify` relies on this shape.",
      level: "beginner",
    },
    {
      question: "Why can't you catch an error thrown in a setTimeout callback with try/catch around setTimeout?",
      answer: "The `try` block finishes as soon as `setTimeout` returns. The callback runs later on a fresh call stack started by the event loop, so the `try` frame no longer exists. The error becomes an uncaught exception unless it is caught inside the callback or passed along as a value.",
      level: "intermediate",
    },
    {
      question: "How do promises solve inversion of control?",
      answer: "Instead of handing your continuation to the async function, you receive a promise you control. A promise settles at most once (no double calls), always runs handlers asynchronously as microtasks (no Zalgo), converts thrown errors into rejections, and composes with `then`, `Promise.all`, and `await`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "once-callback",
      title: "Guard a callback so it runs only once",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `once(fn)` that returns a wrapper. The first call invokes `fn` with all arguments and returns its result; later calls do nothing and return the **first** result. This protects your code from misbehaving callback APIs that call back twice.",
      requirements: ["Forward all arguments", "Invoke fn at most once", "Return the first result on every call"],
      input: "const f = once((a, b) => a + b); f(1, 2); f(5, 5)",
      expectedOutput: "3 (both calls)",
      starter: `function once(fn) {
  return (...args) => fn(...args);
}
`,
      hints: [
        "Keep a `called` flag and a `result` variable in the closure.",
        "On the first call set `called = true` and store `result = fn(...args)`.",
      ],
      tests: [
        { description: "first call result", call: "once((a, b) => a + b)(1, 2)", expected: 3 },
        { description: "second call returns first result", call: "(() => { const f = once((a, b) => a + b); f(1, 2); return f(5, 5); })()", expected: 3 },
        { description: "fn invoked only once", call: "(() => { let n = 0; const f = once(() => ++n); f(); f(); f(); return n; })()", expected: 1, hidden: true },
      ],
      solution: `function once(fn) {
  let called = false;
  let result;
  return (...args) => {
    if (!called) {
      called = true;
      result = fn(...args);
    }
    return result;
  };
}`,
      explanation: "The closure keeps `called` and `result` alive between calls. Setting `called` before invoking `fn` also protects against re-entrant calls made from inside `fn` itself.",
    },
    {
      kind: "code",
      id: "series",
      title: "Run error-first tasks in series",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `series(tasks, done)`. Each task is a function `(cb) => …` that eventually calls `cb(err, value)`. Run the tasks **one after another**. When all succeed, call `done(null, values)` with results in order. On the first error, call `done(err)` and **do not start** the remaining tasks. With no tasks, call `done(null, [])`.",
      requirements: ["Start each task only after the previous finished", "Collect results in order", "Stop at the first error", "Call done exactly once"],
      input: "series([cb => setTimeout(() => cb(null, 1), 5), cb => cb(null, 2)], console.log)",
      expectedOutput: "null [ 1, 2 ]",
      starter: `function series(tasks, done) {
  const results = [];
  // run tasks[0], then tasks[1], ... using a helper next(i)
  done(null, results);
}
`,
      hints: [
        "Write a function `next(i)`: if `i === tasks.length`, call `done(null, results)`.",
        "Otherwise call `tasks[i]((err, value) => { ... })`.",
        "In that callback: on error `return done(err)`; else store the value and call `next(i + 1)`.",
      ],
      tests: [
        { description: "collects results in order", call: "new Promise((r) => series([(cb) => setTimeout(() => cb(null, 'a'), 10), (cb) => setTimeout(() => cb(null, 'b'), 1)], (e, v) => r(e ? e.message : v)))", expected: ["a", "b"] },
        { description: "stops at the first error", call: "new Promise((r) => { const started = []; series([(cb) => { started.push(1); cb(new Error('boom')); }, (cb) => { started.push(2); cb(null, 2); }], (e) => r([e.message, started])); })", expected: ["boom", [1]] },
        { description: "no tasks", call: "new Promise((r) => series([], (e, v) => r(v)))", expected: [] },
        { description: "runs strictly one at a time", call: "new Promise((r) => { let active = 0, max = 0; const t = (cb) => { active++; max = Math.max(max, active); setTimeout(() => { active--; cb(null, max); }, 2); }; series([t, t, t], () => r(max)); })", expected: 1, hidden: true },
      ],
      solution: `function series(tasks, done) {
  const results = [];
  function next(i) {
    if (i === tasks.length) return done(null, results);
    tasks[i]((err, value) => {
      if (err) return done(err);
      results.push(value);
      next(i + 1);
    });
  }
  next(0);
}`,
      explanation: "Each task's callback is the only place that starts the next task, so tasks never overlap. Returning after `done(err)` prevents the chain from continuing. This is exactly the sequencing that `for … of` with `await` gives you for free.",
    },
    {
      kind: "code",
      id: "parallel",
      title: "Run error-first tasks in parallel",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `parallel(tasks, done)`. Start **all** tasks immediately. When every task has succeeded, call `done(null, results)` with results in the **original order** (not completion order). If any task fails, call `done(err)` with the first error and ignore every later completion. `done` must be called exactly once. No tasks → `done(null, [])`.",
      requirements: ["Start all tasks immediately", "Results keep task order", "First error wins", "done is called exactly once"],
      input: "parallel([cb => setTimeout(() => cb(null, 'slow'), 20), cb => setTimeout(() => cb(null, 'fast'), 1)], console.log)",
      expectedOutput: "null [ 'slow', 'fast' ]",
      starter: `function parallel(tasks, done) {
  const results = [];
  tasks.forEach((task) => {
    task((err, value) => {
      results.push(value);
      if (results.length === tasks.length) done(null, results);
    });
  });
}
`,
      hints: [
        "Store each result at its index: `results[i] = value`, and count completions separately.",
        "Keep a `finished` flag; once `done` has been called, ignore every later callback.",
        "Remember the empty array: nothing will ever call back.",
      ],
      tests: [
        { description: "keeps original order", call: "new Promise((r) => parallel([(cb) => setTimeout(() => cb(null, 'slow'), 20), (cb) => setTimeout(() => cb(null, 'fast'), 1)], (e, v) => r(v)))", expected: ["slow", "fast"] },
        { description: "first error wins, done called once", call: "new Promise((r) => { const calls = []; parallel([(cb) => setTimeout(() => cb(new Error('late')), 10), (cb) => setTimeout(() => cb(new Error('early')), 1), (cb) => cb(null, 1)], (e, v) => calls.push(e ? e.message : v)); setTimeout(() => r(calls), 30); })", expected: ["early"] },
        { description: "no tasks", call: "new Promise((r) => parallel([], (e, v) => r(v)))", expected: [] },
        { description: "all tasks start immediately", call: "(() => { let started = 0; const t = (cb) => { started++; setTimeout(() => cb(null, 1), 5); }; parallel([t, t, t], () => {}); return started; })()", expected: 3, hidden: true },
      ],
      solution: `function parallel(tasks, done) {
  const results = new Array(tasks.length);
  let completed = 0;
  let finished = false;
  if (tasks.length === 0) return done(null, results);
  tasks.forEach((task, i) => {
    task((err, value) => {
      if (finished) return;
      if (err) {
        finished = true;
        return done(err);
      }
      results[i] = value;
      completed++;
      if (completed === tasks.length) {
        finished = true;
        done(null, results);
      }
    });
  });
}`,
      explanation: "Writing to `results[i]` keeps input order regardless of completion order; a separate counter detects completion (checking `results.length` would be wrong because assigning index 2 first makes length 3). The `finished` flag implements \"first error wins\" and guarantees `done` runs once. `Promise.all` implements exactly these semantics.",
    },
  ],

  quiz: [
    {
      id: "q-error-first-shape",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "In the error-first convention, how does a successful operation call its callback?",
      options: ["callback(result)", "callback(null, result)", "callback(result, null)", "callback(true, result)"],
      answer: 1,
      explanation: "The first argument is reserved for the error; `null` (or `undefined`) means success, and results follow.",
    },
    {
      id: "q-try-catch-async",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What happens when this runs in Node.js?",
      code: { language: "javascript", code: `try {\n  setTimeout(() => { throw new Error("boom"); }, 0);\n} catch (e) {\n  console.log("caught", e.message);\n}\nconsole.log("done");` },
      options: ["caught boom, then done", "done, then an uncaught exception", "done only; the error is silently ignored", "caught boom only"],
      answer: 1,
      optionNotes: ["The try block has already finished when the callback throws.", null, "Uncaught exceptions are reported (and crash Node by default).", "\"done\" always logs first."],
      explanation: "`setTimeout` returns immediately, the `try` completes, \"done\" logs. Later the callback throws on a new stack with no surrounding `try`, producing an uncaught exception.",
    },
    {
      id: "q-ioc",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are inversion-of-control risks when passing a callback to third-party code? (Select all that apply)",
      options: ["It may call the callback twice", "It may never call the callback", "It may call the callback synchronously sometimes", "It may change the callback's source code"],
      answers: [0, 1, 2],
      explanation: "You trust the other code to call you once, eventually, and consistently asynchronously. It cannot change your function's code, but it controls when and how often it is invoked.",
    },
    {
      id: "q-parallel-order",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In a correct `parallel` helper, results are stored in the order tasks *completed*.",
      answer: false,
      explanation: "Results should be stored by task index so the output order matches the input order, regardless of which task finished first. `Promise.all` behaves the same way.",
    },
    {
      id: "q-missing-return",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "What is the bug?",
      code: { language: "javascript", code: `function getName(id, cb) {\n  getUser(id, (err, user) => {\n    if (err) cb(err);\n    cb(null, user.name);\n  });\n}` },
      options: ["getUser should be awaited", "Missing `return` after `cb(err)`: on error the code continues and reads `user.name`", "cb must be called with two arguments", "Arrow functions cannot be callbacks"],
      answer: 1,
      explanation: "On error, `cb(err)` runs and then execution continues, throwing a TypeError on `user.name` (or calling `cb` twice). Use `return cb(err)`.",
    },
  ],

  recap: [
    "A callback is a function passed to be called later; it can be synchronous (map) or asynchronous (setTimeout, fs).",
    "Error-first callbacks: `cb(err)` on failure, `cb(null, result)` on success; check and return early.",
    "Async errors cannot be caught by a surrounding try/catch; pass them as values.",
    "Callback hell is nesting plus repeated error handling plus inversion of control.",
    "Promises (and util.promisify) restore control: settle once, always async, composable.",
  ],

  flashcards: [
    { id: "fc-callback", kind: "definition", front: "Callback", back: "A function passed as an argument to be invoked by the receiver, either during the call (sync) or later (async)." },
    { id: "fc-error-first", kind: "syntax", front: "Error-first callback signature", back: "`(err, ...results) => {}`; `err` is an Error or null." },
    { id: "fc-zalgo", kind: "mistake", front: "\"Releasing Zalgo\"", back: "An API that calls back synchronously in some cases and asynchronously in others, making ordering unpredictable." },
    { id: "fc-ioc", kind: "concept", front: "Inversion of control (callbacks)", back: "You hand your continuation to other code and must trust it to call you once, asynchronously, with errors as values." },
    { id: "fc-promisify", kind: "interview", front: "How do you use an error-first API with await?", back: "Wrap it with `util.promisify` (or a manual `new Promise` wrapper), or use the module's promise API." },
  ],

  references: [
    { label: "MDN: Callback function", url: "https://developer.mozilla.org/en-US/docs/Glossary/Callback_function" },
    { label: "Node.js: Error-first callbacks", url: "https://nodejs.org/api/errors.html#error-first-callbacks" },
    { label: "Node.js: util.promisify", url: "https://nodejs.org/api/util.html#utilpromisifyoriginal" },
  ],
};

export default callbacksAndCallbackHell;
