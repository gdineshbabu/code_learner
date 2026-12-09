import type { Lesson } from "@/types/content";

const asyncAwaitAndErrorHandling: Lesson = {
  slug: "async-await-and-error-handling",
  title: "async/await and Asynchronous Error Handling",
  level: "intermediate",
  minutes: 45,
  summary: "Write asynchronous code that reads like synchronous code with async/await, and handle failures robustly with try/catch/finally, error classes, retries and unhandled-rejection safeguards.",
  objectives: [
    "Explain what an async function returns and what await actually suspends",
    "Rewrite promise chains with async/await without losing concurrency",
    "Handle errors with try/catch/finally, including the return-vs-return-await subtlety",
    "Avoid the forEach + async pitfall and choose sequential or concurrent loops deliberately",
    "Design typed, cause-preserving errors and retry transient failures with backoff",
  ],
  keyConcepts: ["async function", "await", "Suspension and resumption", "try/catch/finally", "return await", "Sequential vs concurrent awaits", "Error classes and cause", "Retry with backoff", "Unhandled rejections", "Top-level await"],

  what: `\`async\` and \`await\` (ES2017) are syntax built on top of promises:

- An **\`async function\`** always returns a promise. Returning a value fulfils it; throwing rejects it.
- Inside an async function (or at the top level of an ES module), **\`await expr\`** pauses *that function* until the promise settles, then evaluates to the fulfilled value, or **throws** the rejection reason at that line.

This lets you write asynchronous logic with ordinary control flow (\`if\`, \`for\`, \`try/catch\`, early \`return\`) instead of chains of callbacks.

**Asynchronous error handling** is the discipline of making sure every rejection is either handled, converted into a meaningful error, retried, or deliberately propagated to a caller that handles it.`,

  why: `Promise chains solved callback hell but still have friction: sharing values between steps needs outer variables, loops and conditionals are awkward, and \`.then(success, failure)\` vs \`.catch\` subtleties trip people up. \`async/await\` makes the code shape match the logic.

Error handling matters even more in production:

- An unhandled rejection **terminates a Node.js process** (default since Node.js 15). One missing \`catch\` can take down a server.
- Network calls fail transiently (timeouts, 503s); without retries users see errors that a second attempt would have fixed.
- Generic errors ("Something went wrong") make incidents slow to debug; typed errors with a \`cause\` chain point straight to the root problem.`,

  how: `An async function runs **synchronously** until its first \`await\`. At that point:

1. The awaited value is converted with \`Promise.resolve\` (so \`await 5\` and \`await thenable\` work).
2. The function's execution context (local variables, position) is **saved** and removed from the call stack. Control returns to the caller, which receives the function's pending promise.
3. When the awaited promise settles, a **microtask** is queued to resume the function. On fulfilment \`await\` evaluates to the value; on rejection the reason is **thrown** at the \`await\` expression, where a surrounding \`try/catch\` can catch it.
4. When the function finishes, its promise is fulfilled with the return value, or rejected with an uncaught exception.

Under the hood this is the same machinery as generators: the engine turns the function into a state machine that can pause and resume. \`await\` suspends **only the current function**, never the thread; other tasks, events and rendering keep running.`,

  subtopics: [
    {
      title: "async functions always return promises",
      body: `\`async function f() { return 1; }\` returns \`Promise<1>\`, not \`1\`. Callers must \`await\` it or use \`.then\`. This applies to every form: \`async () => {}\`, \`async method() {}\` in classes and objects.

Because an async function's errors become rejections, \`f()\` **never throws synchronously**, even if the error happens on the first line. Code that calls \`f()\` without awaiting or attaching \`.catch\` will produce an unhandled rejection on failure.`,
    },
    {
      title: "await: what it pauses and what it does not",
      body: `\`await\` pauses the enclosing async function and lets everything else continue. It does not block the event loop. The code after \`await\` always runs in a later microtask, even if the promise is already fulfilled.

**Top-level await** (ES2022) is available in ES modules (\`<script type="module">\`, \`.mjs\`, Node.js with \`"type": "module"\`). It pauses the evaluation of that module and of any module that imports it until the awaited promise settles, so use it for genuine initialisation (loading config), not for slow optional work.`,
    },
    {
      title: "Sequential vs concurrent awaits and loops",
      body: `\`await\` in sequence means *one after another*. That is correct when step 2 depends on step 1, and wasteful when it does not.

- **Dependent steps:** \`const user = await getUser(); const orders = await getOrders(user.id);\`
- **Independent steps:** start them, then await together with \`Promise.all\`.
- **Loops:** \`for…of\` with \`await\` processes items one at a time; \`await Promise.all(items.map(fn))\` processes them concurrently; a pool caps concurrency.

> [!WARNING]
> \`array.forEach(async (item) => { await save(item); })\` does **not** wait. \`forEach\` ignores the promises its callback returns, so the code after it runs immediately and rejections are unhandled.`,
    },
    {
      title: "Error handling with try/catch/finally",
      body: `Wrap awaited calls in \`try/catch\` to handle rejections like synchronous exceptions. \`finally\` runs on success, failure and early \`return\`, making it the place for cleanup (closing connections, hiding spinners, releasing locks).

Inside \`try\`, write \`return await promise\` rather than \`return promise\`: without \`await\`, the function returns before the promise settles, so its rejection bypasses your \`catch\` (and \`finally\` runs too early). Outside of \`try\`, the two are equivalent.

Handle errors **at the level that can do something about them**: retry at the network layer, show a message in the UI layer, and let unexpected errors propagate to a global handler that logs them.`,
    },
    {
      title: "Error design: classes, cause and retries",
      body: `Subclass \`Error\` to distinguish failure kinds (\`HttpError\` with a \`status\`, \`ValidationError\` with a \`field\`) so callers can branch with \`instanceof\` or \`error.name\`. When wrapping a lower-level error, pass it as \`{ cause }\` (ES2022) so the original stack is preserved: \`throw new Error("Failed to load profile", { cause: err })\`.

Retry only **transient** failures (network errors, timeouts, 429, 502/503/504), never validation errors or 4xx client mistakes. Use exponential backoff with jitter (\`base * 2 ** attempt\` plus randomness) and a maximum number of attempts, so thousands of clients do not retry in lockstep.`,
    },
  ],

  syntax: {
    body: "Async functions come in every function form. Use try/catch/finally around awaits.",
    code: {
      language: "javascript",
      code: `async function loadProfile(id) {
  try {
    const user = await getUser(id);              // pauses here, resumes with the value
    const [posts, friends] = await Promise.all([getPosts(id), getFriends(id)]);
    return { user, posts, friends };              // fulfils the returned promise
  } catch (err) {
    throw new Error("Could not load profile " + id, { cause: err }); // rejects it
  } finally {
    hideSpinner();                                // always runs
  }
}

const getName = async (id) => (await getUser(id)).name;
class Repo { async find(id) { return await db.get(id); } }`,
    },
  },

  examples: [
    {
      id: "returns-promise",
      title: "async functions return promises",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `async function getNumber() {
  return 7;
}

async function fail() {
  throw new Error("nope");
}

const p = getNumber();
console.log(p instanceof Promise);
console.log(await p);

const q = fail(); // does NOT throw here
console.log("fail() returned a", q.constructor.name);
try {
  await q;        // the error is thrown at the await
} catch (err) {
  console.log("caught:", err.message);
}`,
      expectedOutput: `true
7
fail() returned a Promise
caught: nope
`,
      explanation: "The return value is wrapped in a fulfilled promise and the throw becomes a rejection. Calling `fail()` never throws synchronously; the error surfaces where the promise is awaited.",
    },
    {
      id: "await-suspends-function",
      title: "await suspends the function, not the program",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `async function task() {
  console.log("2: task starts (synchronously)");
  await null; // already-resolved value: still pauses
  console.log("4: task resumes in a microtask");
}

console.log("1: before call");
task();
console.log("3: caller continues while task is suspended");`,
      expectedOutput: `1: before call
2: task starts (synchronously)
3: caller continues while task is suspended
4: task resumes in a microtask`,
      explanation: "The body runs synchronously up to the first `await`, then the function yields control back to its caller. The rest of the body runs later as a microtask, even though `null` required no waiting.",
    },
    {
      id: "foreach-pitfall",
      title: "forEach does not await; for…of and Promise.all do",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const save = (item) => new Promise((r) => setTimeout(() => r(item), 10 - item * 3));
const log = [];

[1, 2, 3].forEach(async (item) => {
  log.push("forEach saved " + (await save(item)));
});
log.push("after forEach");          // runs immediately!

for (const item of [1, 2, 3]) {
  log.push("for-of saved " + (await save(item))); // one at a time, in order
}

const all = await Promise.all([1, 2, 3].map(save)); // concurrent, results in order
log.push("Promise.all saved " + all.join(","));

console.log(log.join("\\n"));`,
      expectedOutput: `after forEach
forEach saved 3
forEach saved 2
forEach saved 1
for-of saved 1
for-of saved 2
for-of saved 3
Promise.all saved 1,2,3`,
      explanation: "`forEach` discards the promises returned by the async callback, so \"after forEach\" is logged first and saves finish in completion order (item 3 has the shortest delay). `for…of` awaits each save in turn. `Promise.all` runs them concurrently but returns results in input order.",
    },
    {
      id: "return-await",
      title: "return vs return await inside try",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `async function failing() {
  throw new Error("boom");
}

async function withoutAwait() {
  try {
    return failing();          // returns the promise; try is already finished
  } catch {
    return "caught inside";
  }
}

async function withAwait() {
  try {
    return await failing();    // rejection is thrown here, inside try
  } catch {
    return "caught inside";
  }
}

console.log(await withoutAwait().catch((e) => "escaped: " + e.message));
console.log(await withAwait());`,
      expectedOutput: `escaped: boom
caught inside`,
      explanation: "Without `await`, the function returns the pending promise and leaves the `try` block before the rejection happens, so the local `catch` never runs and the caller receives the rejection. With `return await`, the rejection is thrown at the await inside `try` and handled locally.",
    },
    {
      id: "error-cause",
      title: "Typed errors with cause",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `class HttpError extends Error {
  constructor(status, url, options) {
    super("HTTP " + status + " for " + url, options);
    this.name = "HttpError";
    this.status = status;
  }
}

async function fakeFetch(url) {
  if (url.includes("missing")) return { ok: false, status: 404 };
  return { ok: true, status: 200, json: async () => ({ id: 1 }) };
}

async function getJson(url) {
  const res = await fakeFetch(url);
  if (!res.ok) throw new HttpError(res.status, url);
  return res.json();
}

async function loadInvoice(id) {
  try {
    return await getJson("/api/" + id);
  } catch (err) {
    throw new Error("Could not load invoice " + id, { cause: err });
  }
}

try {
  await loadInvoice("missing-42");
} catch (err) {
  console.log(err.message);
  console.log("cause:", err.cause.name, err.cause.status);
  console.log("is HttpError:", err.cause instanceof HttpError);
}
console.log(await loadInvoice("7"));`,
      expectedOutput: `Could not load invoice missing-42
cause: HttpError 404
is HttpError: true
{ id: 1 }`,
      explanation: "The low-level layer throws a specific `HttpError` with machine-readable data (`status`). The higher layer adds business context but preserves the original via `cause`, so logs show both the human message and the root cause.",
    },
    {
      id: "retry-backoff",
      title: "Real-world: retry transient failures with exponential backoff",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function retry(fn, { retries = 3, baseMs = 5, isRetryable = () => true } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      if (attempt >= retries || !isRetryable(err)) throw err;
      const wait = baseMs * 2 ** attempt; // 5, 10, 20... add jitter in production
      console.log("attempt", attempt + 1, "failed (" + err.message + "), retrying in", wait + "ms");
      await sleep(wait);
    }
  }
}

// Flaky service: fails twice with 503, then succeeds.
let calls = 0;
const flaky = async () => {
  calls++;
  if (calls < 3) throw Object.assign(new Error("503 Service Unavailable"), { status: 503 });
  return "payment confirmed";
};

const retryable = (err) => [429, 502, 503, 504].includes(err.status);
console.log(await retry(flaky, { isRetryable: retryable }));

// A 400 is not retryable: fail immediately.
try {
  await retry(async () => { throw Object.assign(new Error("400 Bad Request"), { status: 400 }); }, { isRetryable: retryable });
} catch (err) {
  console.log("gave up:", err.message);
}`,
      expectedOutput: `attempt 1 failed (503 Service Unavailable), retrying in 5ms
attempt 2 failed (503 Service Unavailable), retrying in 10ms
payment confirmed
gave up: 400 Bad Request`,
      explanation: "The loop retries only errors classified as transient, doubles the wait each time, and rethrows the last error when attempts run out. `return await` inside `try` is essential: without it a rejection would skip the retry logic entirely. Production code adds random jitter and respects `Retry-After` headers.",
    },
  ],

  visualization: {
    id: "js-event-loop",
    caption: "Step through an async function: watch its frame leave the call stack at `await`, the caller continue, and the continuation re-enter from the microtask queue once the awaited promise settles.",
  },

  internals: `### How await is specified

\`await v\` performs roughly: \`promise = PromiseResolve(%Promise%, v)\`, then \`PerformPromiseThen(promise, onFulfilled, onRejected)\` where the handlers resume the suspended *async function execution context*. The context (with its local variables and instruction pointer) is saved on the heap, not on the call stack.

Since ES2019 (V8 7.2, Node.js 12), awaiting a **native promise** no longer wraps it in an extra promise, so \`await p\` costs a single microtask tick instead of three. Awaiting a non-native thenable still needs an extra *PromiseResolveThenableJob* tick.

### State machines and stack traces

Engines compile async functions into a resumable state machine, similar to generators (\`function*\` + \`yield\`). Because a resumed function has no real caller frame, V8 implements **zero-cost async stack traces**: it reconstructs the "await chain" from the promises involved, which is why stack traces in Node.js show \`at async loadInvoice\` lines.

### Where unhandled rejections go

- **Browsers:** an \`unhandledrejection\` event on \`window\` (and \`rejectionhandled\` if a handler is attached later). Error monitoring tools subscribe to it.
- **Node.js 15+:** the default mode is \`throw\`: an unhandled rejection is raised as an uncaught exception, \`process.on("unhandledRejection")\` can intercept it, and otherwise the process exits with a non-zero code. Treat that as a bug signal, not something to silence.`,

  mistakes: [
    {
      title: "Using async callbacks with forEach",
      explanation: "`forEach` does not await the returned promises, so code after it runs too early and errors are unhandled.",
      wrong: { language: "javascript", code: `orders.forEach(async (order) => {\n  await charge(order);\n});\nconsole.log("all charged"); // false: nothing has been charged yet` },
      right: { language: "javascript", code: `for (const order of orders) {\n  await charge(order); // sequential\n}\n// or concurrently: await Promise.all(orders.map(charge));\nconsole.log("all charged");` },
    },
    {
      title: "Accidentally serialising independent work",
      explanation: "Awaiting each independent call before starting the next makes latency additive.",
      wrong: { language: "javascript", code: `const a = await fetchA();\nconst b = await fetchB(); // waits for A for no reason` },
      right: { language: "javascript", code: `const [a, b] = await Promise.all([fetchA(), fetchB()]);` },
    },
    {
      title: "Forgetting await (floating promises)",
      explanation: "Calling an async function without `await`, `return` or `.catch` loses its result and its errors. ESLint's `@typescript-eslint/no-floating-promises` and `require-await` rules catch this.",
      wrong: { language: "javascript", code: `async function handler(req) {\n  saveAuditLog(req); // floating: errors become unhandled rejections\n  return { ok: true };\n}` },
      right: { language: "javascript", code: `async function handler(req) {\n  await saveAuditLog(req);\n  return { ok: true };\n}` },
    },
    {
      title: "Swallowing errors in catch",
      explanation: "An empty `catch` (or one that only logs) turns a failure into `undefined` results downstream, causing confusing bugs far from the source. Recover with a meaningful fallback, or rethrow with context.",
      wrong: { language: "javascript", code: `try {\n  return await loadSettings();\n} catch (e) {\n  console.log(e); // caller receives undefined\n}` },
      right: { language: "javascript", code: `try {\n  return await loadSettings();\n} catch (e) {\n  throw new Error("Failed to load settings", { cause: e });\n}` },
    },
  ],

  bestPractices: [
    "Every promise must be awaited, returned, or explicitly handled with `.catch`; enable lint rules for floating promises.",
    "Start independent operations together and await them with `Promise.all`; await sequentially only when steps depend on each other.",
    "Use `return await` inside `try` blocks so rejections are caught locally.",
    "Throw `Error` subclasses with structured fields, and wrap lower-level errors with `{ cause }`.",
    "Retry only transient failures, with capped exponential backoff and jitter.",
    "Install global handlers (`unhandledrejection`, `process.on('unhandledRejection')`) for logging, not as a substitute for local handling.",
  ],

  interview: [
    {
      question: "What does an async function return, and what happens if it throws?",
      answer: "It always returns a promise. A returned value fulfils it (a returned promise is adopted); a thrown exception, even before the first await, rejects it. Calling an async function therefore never throws synchronously.",
      level: "beginner",
    },
    {
      question: "Does await block the thread?",
      answer: "No. It suspends only the current async function: its execution context is saved and the call stack unwinds to the caller. The event loop keeps processing other tasks; the function resumes in a microtask once the awaited promise settles.",
      level: "intermediate",
    },
    {
      question: "Why does `return promise` inside try/catch behave differently from `return await promise`?",
      answer: "Without await, the function returns the promise and exits the try block immediately; when the promise later rejects there is no active try, so the caller gets the rejection and the local catch/finally do not handle it as intended. With await, the rejection is thrown at the await inside the try and the local catch runs.",
      level: "advanced",
    },
    {
      question: "How would you handle errors in a function that calls three APIs, where one is optional?",
      answer: "Start all three concurrently. Await the two required ones with Promise.all inside try/catch, converting failures into a domain error with cause. Wrap the optional one separately (catch → fallback value, or use allSettled) so its failure degrades a feature rather than failing the whole call. Log with context and let truly unexpected errors propagate.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "user-summary",
      title: "From chain to async/await",
      difficulty: "easy",
      language: "javascript",
      prompt: "The starter is a nested promise chain with no error handling. Rewrite it as `async function userSummary(api, id)`. `api.getUser(id)` resolves to `{ id, name }`, and `api.getOrders(userId)` resolves to an array. Return the string `\"<name> has <n> orders\"`. If either call rejects, return `\"Error: <message>\"` instead of rejecting.",
      requirements: ["Use await (no then chains)", "getOrders depends on the user, so call it after getUser", "Convert failures into the error string with try/catch"],
      input: "userSummary(api, 1)",
      expectedOutput: `"Ada has 2 orders"`,
      starter: `// Rewrite this nested chain with async/await and add error handling.
function userSummary(api, id) {
  return api.getUser(id).then((user) =>
    api.getOrders(user.id).then((orders) => user.name + " has " + orders.length + " orders"),
  );
}
`,
      hints: [
        "Both API calls return promises: you need `await` before using their results.",
        "Wrap the body in `try { ... } catch (err) { return \"Error: \" + err.message; }`.",
      ],
      tests: [
        { description: "builds the summary", call: "userSummary({ getUser: async (id) => ({ id, name: 'Ada' }), getOrders: async () => [1, 2] }, 1)", expected: "Ada has 2 orders" },
        { description: "passes the user id to getOrders", call: "userSummary({ getUser: async () => ({ id: 42, name: 'Lin' }), getOrders: async (uid) => (uid === 42 ? [1] : []) }, 9)", expected: "Lin has 1 orders" },
        { description: "handles getUser failure", call: "userSummary({ getUser: async () => { throw new Error('not found'); }, getOrders: async () => [] }, 1)", expected: "Error: not found" },
        { description: "handles getOrders failure", call: "userSummary({ getUser: async (id) => ({ id, name: 'Ada' }), getOrders: () => Promise.reject(new Error('timeout')) }, 1)", expected: "Error: timeout", hidden: true },
      ],
      solution: `async function userSummary(api, id) {
  try {
    const user = await api.getUser(id);
    const orders = await api.getOrders(user.id);
    return user.name + " has " + orders.length + " orders";
  } catch (err) {
    return "Error: " + err.message;
  }
}`,
      explanation: "Each `await` unwraps a promise into its value; the second call depends on the first so they run sequentially. A rejection at either `await` is thrown inside `try` and converted into the error string.",
    },
    {
      kind: "code",
      id: "retry",
      title: "Retry with exponential backoff",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `retry(fn, retries, baseMs)`. Call `fn()` (it returns a promise). If it rejects, wait `baseMs * 2 ** attemptIndex` ms (5, 10, 20 … for baseMs = 5) and try again, up to `retries` **additional** attempts. Resolve with the first successful value, or reject with the **last** error.",
      requirements: ["Total attempts = 1 + retries", "Exponential delay between attempts", "Reject with the last error", "Do not wait after the final failure"],
      input: "retry(flakyFn, 3, 1)",
      expectedOutput: "value from the first successful attempt",
      starter: `async function retry(fn, retries, baseMs) {
  return fn();
}
`,
      hints: [
        "Use a `for (let attempt = 0; attempt <= retries; attempt++)` loop with try/catch inside.",
        "In `try`, `return await fn();`. In `catch`, remember the error and, if more attempts remain, `await` a sleep.",
        "After the loop, `throw lastError`.",
      ],
      tests: [
        { description: "succeeds after two failures", call: "(() => { let n = 0; return retry(async () => { n++; if (n < 3) throw new Error('fail ' + n); return 'ok after ' + n; }, 3, 1); })()", expected: "ok after 3" },
        { description: "rejects with last error when exhausted", call: "(() => { let n = 0; return retry(async () => { n++; throw new Error('fail ' + n); }, 2, 1).catch((e) => e.message + ' / calls=' + n); })()", expected: "fail 3 / calls=3" },
        { description: "no retries means one attempt", call: "(() => { let n = 0; return retry(async () => { n++; throw new Error('x'); }, 0, 1).catch(() => n); })()", expected: 1 },
        { description: "waits with exponential backoff", call: "(async () => { let n = 0; const t = Date.now(); await retry(async () => { if (++n < 4) throw new Error('x'); return n; }, 3, 5); return Date.now() - t >= 30; })()", expected: true, hidden: true },
      ],
      solution: `async function retry(fn, retries, baseMs) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, baseMs * 2 ** attempt));
      }
    }
  }
  throw lastError;
}`,
      explanation: "`return await` keeps the rejection inside the `try` so the loop can catch it. Delays grow 1×, 2×, 4× the base (5 + 10 + 20 = 35ms for the hidden test). After the final attempt we skip the pointless wait and rethrow the last error so the caller sees the most recent failure.",
    },
    {
      kind: "code",
      id: "classify-errors",
      title: "Classify failures with error classes",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`async function getJson(fetchFn, url)\` plus three error classes:

- \`NetworkError\` when \`fetchFn(url)\` rejects (keep the original error as \`cause\`),
- \`HttpError\` when the response has \`ok: false\` (with a numeric \`status\` property),
- \`ParseError\` when \`await response.text()\` is not valid JSON (keep the \`SyntaxError\` as \`cause\`).

Each class must set \`this.name\` to its class name. On success, resolve with the parsed JSON. Responses look like \`{ ok, status, text: async () => string }\`.`,
      requirements: ["Three Error subclasses with correct name", "HttpError has status", "NetworkError and ParseError preserve cause", "Parse with JSON.parse(await res.text())"],
      input: `getJson(async () => ({ ok: false, status: 503, text: async () => "" }), "/x")`,
      expectedOutput: "rejects with HttpError (status 503)",
      starter: `class NetworkError extends Error {}
class HttpError extends Error {}
class ParseError extends Error {}

async function getJson(fetchFn, url) {
  const res = await fetchFn(url);
  return JSON.parse(await res.text());
}
`,
      hints: [
        "In each constructor call `super(message, options)` and set `this.name = \"HttpError\"` etc.",
        "Wrap only `await fetchFn(url)` in its own try/catch to produce NetworkError.",
        "Check `res.ok` before parsing; wrap `JSON.parse` in a separate try/catch for ParseError.",
      ],
      tests: [
        { description: "parses successful JSON", call: `getJson(async () => ({ ok: true, status: 200, text: async () => '{"a":1}' }), "/x")`, expected: { a: 1 } },
        { description: "HttpError with status", call: `getJson(async () => ({ ok: false, status: 503, text: async () => "" }), "/x").catch((e) => [e.name, e.status, e instanceof HttpError, e instanceof Error])`, expected: ["HttpError", 503, true, true] },
        { description: "NetworkError keeps cause", call: `getJson(async () => { throw new TypeError("Failed to fetch"); }, "/x").catch((e) => [e.name, e.cause.message])`, expected: ["NetworkError", "Failed to fetch"] },
        { description: "ParseError keeps SyntaxError cause", call: `getJson(async () => ({ ok: true, status: 200, text: async () => "<html>" }), "/x").catch((e) => [e.name, e.cause.name])`, expected: ["ParseError", "SyntaxError"], hidden: true },
      ],
      solution: `class NetworkError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "NetworkError";
  }
}

class HttpError extends Error {
  constructor(status, url) {
    super("HTTP " + status + " for " + url);
    this.name = "HttpError";
    this.status = status;
  }
}

class ParseError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "ParseError";
  }
}

async function getJson(fetchFn, url) {
  let res;
  try {
    res = await fetchFn(url);
  } catch (err) {
    throw new NetworkError("Network request failed for " + url, { cause: err });
  }
  if (!res.ok) throw new HttpError(res.status, url);
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new ParseError("Invalid JSON from " + url, { cause: err });
  }
}`,
      explanation: "Each failure point gets its own narrow `try` so the error is classified precisely: a rejected fetch is a network problem, `ok: false` is an HTTP problem (real `fetch` does not reject on 404/500!), and bad JSON is a parse problem. Callers can now retry `NetworkError` and 5xx `HttpError`s while surfacing `ParseError` as a bug.",
    },
  ],

  quiz: [
    {
      id: "q-async-return",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is logged?",
      code: { language: "javascript", code: `async function f() { return 1; }\nconsole.log(typeof f(), f() instanceof Promise);` },
      options: ["number false", "object true", "number true", "function false"],
      answer: 1,
      explanation: "An async function always returns a promise, whose `typeof` is \"object\".",
    },
    {
      id: "q-await-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "In what order are the letters logged?",
      code: { language: "javascript", code: `async function run() {\n  console.log("B");\n  await undefined;\n  console.log("D");\n}\nconsole.log("A");\nrun();\nconsole.log("C");` },
      options: ["A B C D", "A B D C", "A C B D", "B A C D"],
      answer: 0,
      explanation: "The async function runs synchronously until its first `await` (B), then yields; the caller logs C; the continuation (D) runs in a microtask.",
    },
    {
      id: "q-foreach-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why does `done` print before any file is uploaded?",
      code: { language: "javascript", code: `files.forEach(async (f) => {\n  await upload(f);\n});\nconsole.log("done");` },
      options: [
        "upload is synchronous",
        "forEach ignores the promises returned by the async callback, so it does not wait",
        "console.log runs in a microtask",
        "await does not work inside arrow functions",
      ],
      answer: 1,
      explanation: "`forEach` calls the callback and discards its return value. Use `for…of` with `await`, or `await Promise.all(files.map(upload))`.",
    },
    {
      id: "q-return-await",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "Inside a `try` block, `return somePromise` and `return await somePromise` behave identically with respect to the surrounding `catch`.",
      answer: false,
      explanation: "Only `return await` lets a rejection be thrown inside the `try` and caught by its `catch`. Plain `return` hands the promise to the caller after the try block has already exited.",
    },
    {
      id: "q-retryable",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which failures are generally safe to retry automatically with backoff? (Select all that apply)",
      options: ["503 Service Unavailable", "Network timeout", "400 Bad Request (validation failed)", "429 Too Many Requests", "401 Unauthorized"],
      answers: [0, 1, 3],
      explanation: "503, timeouts and 429 are transient (429 should respect Retry-After). 400 and 401 will fail identically on retry; they need a code or credential fix.",
    },
    {
      id: "q-cause",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the option name that preserves the original error: `throw new Error(\"Failed to save\", { ____: err })`",
      accepted: ["cause"],
      explanation: "The `cause` option (ES2022) attaches the underlying error as `error.cause`, keeping the original stack for debugging.",
    },
  ],

  recap: [
    "async functions always return promises; return fulfils, throw rejects.",
    "await suspends only the current function and resumes it in a microtask; the thread keeps running.",
    "Await dependent steps in sequence; start independent ones together and use Promise.all.",
    "forEach does not await; use for…of, Promise.all or a pool.",
    "Use try/catch/finally, `return await` inside try, typed errors and `{ cause }`.",
    "Retry only transient failures with capped exponential backoff; never leave promises floating.",
  ],

  flashcards: [
    { id: "fc-async-fn", kind: "definition", front: "What does an async function return?", back: "Always a promise: fulfilled with the return value or rejected with the thrown error." },
    { id: "fc-await", kind: "concept", front: "What does `await` suspend?", back: "Only the enclosing async function (or module). The thread and event loop keep running." },
    { id: "fc-foreach", kind: "mistake", front: "Why not `forEach(async …)`?", back: "forEach ignores returned promises: no waiting and unhandled rejections. Use for…of or Promise.all." },
    { id: "fc-return-await", kind: "interview", front: "When is `return await` necessary?", back: "Inside try/catch (or with finally) so a rejection is handled locally before the function returns." },
    { id: "fc-cause", kind: "syntax", front: "Wrap an error without losing the original", back: "`throw new Error(\"context\", { cause: err })`" },
  ],

  references: [
    { label: "MDN: async function", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function" },
    { label: "MDN: await", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/await" },
    { label: "MDN: Error cause", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/cause" },
    { label: "V8 blog: Faster async functions and promises", url: "https://v8.dev/blog/fast-async" },
    { label: "Node.js: unhandled rejections", url: "https://nodejs.org/api/cli.html#--unhandled-rejectionsmode" },
  ],
};

export default asyncAwaitAndErrorHandling;
