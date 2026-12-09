import type { Lesson } from "@/types/content";

const promisesStatesAndChaining: Lesson = {
  slug: "promises-states-and-chaining",
  title: "Promises: States, Resolution and Chaining",
  level: "intermediate",
  minutes: 40,
  summary: "Master the Promise object: its three states, how resolution and adoption work, and how then/catch/finally build flat, error-safe asynchronous pipelines.",
  objectives: [
    "Create promises with the constructor, Promise.resolve and Promise.reject",
    "Describe the pending, fulfilled and rejected states and why settlement is permanent",
    "Predict the value flowing through a then/catch/finally chain",
    "Explain how returning a promise (or thenable) from a handler flattens the chain",
    "Propagate and recover from errors in a chain",
  ],
  keyConcepts: ["Promise", "Executor", "Pending / fulfilled / rejected", "Settled vs resolved", "then returns a new promise", "Adoption of thenables", "Error propagation", "finally"],

  what: `A **Promise** is an object that represents the eventual result of an asynchronous operation. Instead of passing a callback *into* an async function, the function **returns** a promise, and you attach handlers to it.

A promise is always in one of three **states**:

| State | Meaning | Has |
|---|---|---|
| **pending** | the operation has not finished | nothing yet |
| **fulfilled** | it succeeded | a *value* |
| **rejected** | it failed | a *reason* (usually an \`Error\`) |

Fulfilled and rejected are together called **settled**. A promise settles **at most once**; after that its state and value never change.

\`promise.then(onFulfilled, onRejected)\` registers handlers and **returns a new promise**, which is what makes **chaining** possible.`,

  why: `Promises fix the structural problems of callbacks described in the previous lesson:

- **Trust:** a promise settles once, so handlers cannot be called twice; handlers always run asynchronously, so there is no sync/async inconsistency.
- **Errors propagate:** a thrown exception or rejection skips forward to the next \`catch\`, like \`try/catch\` for async code, instead of being checked manually at each level.
- **Composition:** because a promise is a value, you can store it, return it, pass it to \`Promise.all\`, cache it, or \`await\` it.

Virtually every modern async API returns promises: \`fetch\`, \`fs/promises\`, database drivers, \`navigator.clipboard\`, Web Crypto, and every \`async\` function.`,

  how: `\`new Promise(executor)\` creates a pending promise and **immediately, synchronously** calls \`executor(resolve, reject)\`. The executor starts the async work and later calls one of the two functions:

- \`resolve(value)\`: if \`value\` is a plain value, the promise becomes **fulfilled** with it. If \`value\` is a promise or *thenable* (any object with a \`then\` method), the promise **adopts** its eventual state instead. It is then *resolved* (locked in) but may still be pending.
- \`reject(reason)\`: the promise becomes **rejected**.
- If the executor throws, the promise is rejected with the thrown value.

Calling \`then(onF, onR)\` stores the handlers if the promise is pending. When it settles, the engine queues a **microtask** (a *PromiseReactionJob*) for each handler. Handlers therefore never run synchronously, even if the promise is already settled.

The promise returned by \`then\` is resolved with whatever the handler **returns** (adopting it if it is a promise), or rejected with whatever the handler **throws**. A missing handler passes the value or reason straight through.`,

  subtopics: [
    {
      title: "Creating promises",
      body: `Use the constructor only to wrap APIs that do not already return promises (timers, callback APIs, events). Use \`Promise.resolve(value)\` and \`Promise.reject(error)\` for already-known results.

\`Promise.withResolvers()\` (ES2024, available in all current browsers and Node.js 22+) returns \`{ promise, resolve, reject }\` so you can settle a promise from outside an executor, which is handy for event-based code and tests.`,
      code: {
        language: "javascript",
        code: `const delay = (ms, value) => new Promise((resolve) => setTimeout(resolve, ms, value));

const ok = Promise.resolve(42);
const failed = Promise.reject(new Error("nope"));

const { promise, resolve } = Promise.withResolvers();
button.addEventListener("click", resolve, { once: true }); // settle from outside`,
      },
    },
    {
      title: "Promise states and the settle-once rule",
      body: `Only the **first** call to \`resolve\` or \`reject\` has any effect; later calls are silently ignored. This is the guarantee that prevents double-callback bugs.

"Resolved" is not a synonym for "fulfilled": a promise resolved with another pending promise is *resolved* (its fate is sealed) but still *pending* until the inner promise settles. Promise state cannot be read synchronously from JavaScript; DevTools shows it as \`[[PromiseState]]\`.`,
    },
    {
      title: "Chaining with then",
      body: `Each \`then\` returns a **new** promise. What its handler returns decides what the next step receives:

| Handler does | Next promise |
|---|---|
| returns a value \`v\` | fulfilled with \`v\` |
| returns a promise \`p\` | follows \`p\` (flattened, not nested) |
| returns nothing | fulfilled with \`undefined\` |
| throws \`e\` | rejected with \`e\` |

Because returned promises are flattened, dependent async steps become a flat list instead of a pyramid.`,
    },
    {
      title: "Error handling: catch, finally and recovery",
      body: `\`catch(fn)\` is shorthand for \`then(undefined, fn)\`. A rejection travels down the chain, **skipping fulfilment handlers**, until it reaches a rejection handler. If that handler returns normally, the chain is **recovered** and continues fulfilled with the returned value; if it re-throws, the chain stays rejected.

\`finally(fn)\` runs on both outcomes, receives **no argument**, and passes the original value or reason through unchanged (unless \`fn\` throws or returns a rejected promise). Use it for cleanup such as hiding a spinner or releasing a lock.

> [!WARNING]
> A rejected promise with no rejection handler triggers an **unhandled rejection**: the \`unhandledrejection\` event in browsers, and **process termination** by default in Node.js 15+.`,
    },
    {
      title: "Thenables and interoperability",
      body: `Promises interoperate through a minimal protocol: any object with a \`then(onFulfilled, onRejected)\` method is a *thenable*. \`Promise.resolve(thenable)\`, \`resolve(thenable)\`, returning a thenable from \`then\`, and \`await thenable\` all call its \`then\` method (in a microtask) to adopt its state. This is how older promise libraries and query builders (e.g. ORMs whose query objects are awaitable) work with native promises.`,
    },
  ],

  syntax: {
    body: "The core API: construct, then chain handlers. Every method returns a new promise.",
    code: {
      language: "javascript",
      code: `const promise = new Promise((resolve, reject) => {
  // start async work, then call resolve(value) or reject(error)
});

promise
  .then((value) => nextValueOrPromise)   // runs on fulfilment
  .catch((error) => recoveryValue)       // runs on rejection from any earlier step
  .finally(() => cleanup());             // runs on both, passes the result through`,
    },
  },

  examples: [
    {
      id: "executor-sync",
      title: "The executor runs synchronously; handlers run later",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `console.log("A: before");

const p = new Promise((resolve) => {
  console.log("B: inside executor (synchronous)");
  resolve(42);
  console.log("C: still inside executor after resolve");
});

p.then((value) => console.log("E: then handler got", value));

console.log("D: after");`,
      expectedOutput: `A: before
B: inside executor (synchronous)
C: still inside executor after resolve
D: after
E: then handler got 42`,
      explanation: "The executor is called immediately by the constructor, and `resolve` does not stop it. The `then` handler is queued as a microtask, so it runs only after the current script finishes, even though the promise was already fulfilled.",
    },
    {
      id: "settle-once",
      title: "A promise settles only once",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const p = new Promise((resolve, reject) => {
  resolve("first");
  resolve("second");                 // ignored
  reject(new Error("too late"));     // ignored
});

p.then(
  (value) => console.log("fulfilled with:", value),
  (error) => console.log("rejected with:", error.message),
);

const q = new Promise(() => {
  throw new Error("executor threw");
});
q.catch((error) => console.log("q rejected:", error.message));`,
      expectedOutput: `fulfilled with: first
q rejected: executor threw`,
      explanation: "Only the first settlement counts, which is the guarantee callbacks lacked. An exception thrown synchronously inside the executor is automatically converted into a rejection.",
    },
    {
      id: "chain-values",
      title: "Flattening the pyramid with a chain",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const delay = (ms, value) => new Promise((resolve) => setTimeout(resolve, ms, value));

const getUser = (id) => delay(5, { id, name: "Ada" });
const getOrders = (user) => delay(5, [{ id: 501, userId: user.id, total: 40 }]);
const getInvoice = (order) => delay(5, { orderId: order.id, status: "paid" });

let currentUser;
getUser(1)
  .then((user) => {
    currentUser = user;
    return getOrders(user);          // returning a promise: the chain waits for it
  })
  .then((orders) => getInvoice(orders[0]))
  .then((invoice) => {
    console.log(currentUser.name, "order", invoice.orderId, "is", invoice.status);
    return invoice.status.toUpperCase(); // returning a plain value
  })
  .then((shout) => console.log("next step received:", shout));`,
      expectedOutput: `Ada order 501 is paid
next step received: PAID`,
      explanation: "Each handler returns either a promise (the next step waits for it and receives its value) or a plain value (passed on immediately). The nesting is gone, at the cost of sharing earlier results through an outer variable; `async/await` removes that awkwardness in a later lesson.",
    },
    {
      id: "error-propagation",
      title: "Errors skip forward; catch recovers; finally passes through",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `Promise.resolve(1)
  .then((v) => {
    console.log("step 1:", v);
    return v + 1;
  })
  .then((v) => {
    console.log("step 2:", v);
    throw new Error("step 2 failed");
  })
  .then((v) => {
    console.log("step 3 (skipped):", v);
  })
  .catch((err) => {
    console.log("caught:", err.message);
    return "fallback";                // recovery: the chain is fulfilled again
  })
  .finally(() => {
    console.log("finally runs with no arguments");
    return "ignored";                 // finally's return value is ignored
  })
  .then((v) => console.log("after recovery:", v));`,
      expectedOutput: `step 1: 1
step 2: 2
caught: step 2 failed
finally runs with no arguments
after recovery: fallback`,
      explanation: "The throw turns the promise returned by the second `then` into a rejected one. The third `then` has no rejection handler, so the rejection passes through it to `catch`. Returning from `catch` recovers. `finally` neither sees nor changes the value.",
    },
    {
      id: "adoption",
      title: "Adoption: resolving with promises and thenables",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const p = Promise.resolve(1);
console.log("Promise.resolve(p) === p:", Promise.resolve(p) === p);

// resolve() with a pending promise: outer is resolved but still pending
const outer = new Promise((resolve) => {
  resolve(new Promise((r) => setTimeout(r, 1, "inner value")));
});
outer.then((v) => console.log("outer adopted:", v));

// Any object with a then method is a thenable
const thenable = {
  then(onFulfilled) {
    setTimeout(() => onFulfilled("from thenable"), 10);
  },
};
Promise.resolve(thenable).then((v) => console.log("thenable adopted:", v));

// then() never nests promises
Promise.resolve("x")
  .then(() => Promise.resolve(Promise.resolve("deep")))
  .then((v) => console.log("flattened:", v));`,
      expectedOutput: `Promise.resolve(p) === p: true
flattened: deep
outer adopted: inner value
thenable adopted: from thenable`,
      explanation: "`Promise.resolve` returns native promises unchanged. Resolving with a promise or thenable makes the outer promise follow it, so you never get a \"promise of a promise\". The flattened chain finishes first because it only needs microtasks; the others wait for timers (1ms and 10ms).",
    },
    {
      id: "image-preload",
      title: "Real-world: wrapping an event-based API",
      level: "real-world",
      language: "javascript",
      runnable: false,
      code: `function loadImage(src, { timeoutMs = 10_000 } = {}) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const timer = setTimeout(() => reject(new Error("Timed out: " + src)), timeoutMs);
    img.onload = () => { clearTimeout(timer); resolve(img); };
    img.onerror = () => { clearTimeout(timer); reject(new Error("Failed to load " + src)); };
    img.src = src;
  });
}

showSpinner();
loadImage("/hero.avif")
  .then((img) => document.querySelector("#hero").append(img))
  .catch((err) => showFallback(err.message))
  .finally(hideSpinner);`,
      explanation: "In a browser, this resolves with the loaded `<img>` element or rejects with a descriptive error; the spinner is hidden in both cases. The promise constructor is the right tool here because `Image` exposes events, not promises. Because a promise settles once, a late `onload` after the timeout has rejected is harmlessly ignored.",
    },
  ],

  visualization: {
    id: "js-promise",
    caption: "Create a promise and resolve or reject it. Watch the state move from pending to fulfilled or rejected exactly once, and see how each `then` produces a new promise whose state depends on what the handler returns or throws.",
  },

  internals: `### Promise internals (ECMAScript spec)

A promise object has internal slots: \`[[PromiseState]]\` (pending / fulfilled / rejected), \`[[PromiseResult]]\`, and two lists, \`[[PromiseFulfillReactions]]\` and \`[[PromiseRejectReactions]]\`, plus \`[[PromiseIsHandled]]\`.

- \`then\` creates a new promise capability and appends a *PromiseReaction* record to the lists (if pending) or immediately enqueues a **PromiseReactionJob** (if already settled).
- Settling a promise moves it out of pending, stores the result, and enqueues one PromiseReactionJob per stored reaction, in registration order. The reaction lists are then cleared.
- Resolving with a thenable enqueues a **PromiseResolveThenableJob**, which calls \`thenable.then(resolve, reject)\` in a later microtask. This extra job is why adopting a promise costs extra microtask ticks, which occasionally shows up in ordering puzzles.

### Jobs are microtasks

The spec calls them *jobs*; hosts run them from the **microtask queue**. They run after the current call stack empties and before the event loop takes the next task (see the event loop lesson). This is why a resolved promise's handler always runs before a \`setTimeout(fn, 0)\` scheduled at the same time.

### Unhandled rejection tracking

When a promise is rejected while \`[[PromiseIsHandled]]\` is false, the host's *HostPromiseRejectionTracker* records it. If no handler is attached by the time the microtask queue is processed, browsers fire \`unhandledrejection\`; Node.js (since v15, \`--unhandled-rejections=throw\`) raises it as an uncaught exception and exits.`,

  mistakes: [
    {
      title: "Forgetting to return inside then",
      explanation: "If a handler starts async work but does not return its promise, the chain does not wait for it, and its errors are not caught by the chain.",
      wrong: { language: "javascript", code: `getUser(id)\n  .then((user) => { saveAudit(user); })      // not returned\n  .then(() => console.log("audit saved?"));   // runs before save finishes` },
      right: { language: "javascript", code: `getUser(id)\n  .then((user) => saveAudit(user))           // returned: chain waits\n  .then(() => console.log("audit saved"));` },
    },
    {
      title: "Nesting then calls (promise hell)",
      explanation: "Nesting recreates the pyramid and often loses error handling. Return the inner promise and continue the chain at the top level.",
      wrong: { language: "javascript", code: `getUser(1).then((user) => {\n  getOrders(user).then((orders) => {\n    render(orders);\n  });\n});` },
      right: { language: "javascript", code: `getUser(1)\n  .then(getOrders)\n  .then(render)\n  .catch(showError);` },
    },
    {
      title: "Wrapping a promise in new Promise (the explicit-construction anti-pattern)",
      explanation: "Wrapping an existing promise adds code, and it is easy to forget to forward rejections, leaving the outer promise pending forever.",
      wrong: { language: "javascript", code: `function getJson(url) {\n  return new Promise((resolve) => {\n    fetch(url).then((res) => resolve(res.json())); // rejections lost\n  });\n}` },
      right: { language: "javascript", code: `function getJson(url) {\n  return fetch(url).then((res) => res.json());\n}` },
    },
    {
      title: "Ending a chain without a catch",
      explanation: "A rejection with no handler becomes an unhandled rejection, which crashes Node.js processes by default. Every chain needs a terminal `catch`, or must be returned/awaited by a caller that handles it.",
    },
  ],

  bestPractices: [
    "Always return promises from `then` handlers and from functions that start async work.",
    "End every chain with `catch` (or return it to a caller that handles errors).",
    "Reject with `Error` objects, never strings, so stack traces and `instanceof` checks work.",
    "Use `finally` for cleanup that must run on success and failure.",
    "Only use `new Promise` to wrap non-promise APIs; otherwise just chain or return the existing promise.",
  ],

  interview: [
    {
      question: "What are the states of a promise and can they change?",
      answer: "Pending, fulfilled and rejected. A promise starts pending and settles at most once, to fulfilled (with a value) or rejected (with a reason). After settling, its state and result are immutable; extra calls to resolve/reject are ignored.",
      level: "beginner",
    },
    {
      question: "What is the difference between a resolved promise and a fulfilled promise?",
      answer: "Fulfilled is a state: it succeeded with a value. Resolved means its fate is locked in: either it is settled, or it has been resolved with another promise/thenable and will follow that one. A promise resolved with a pending promise is resolved but still pending.",
      level: "advanced",
    },
    {
      question: "What does `then` return and what determines its value?",
      answer: "A new promise. It is fulfilled with the handler's return value, follows the returned promise if the handler returns a thenable, or is rejected with whatever the handler throws. If the relevant handler is missing, the original value or reason passes through.",
      level: "intermediate",
    },
    {
      question: "`.then(success, failure)` vs `.then(success).catch(failure)`: what is the difference?",
      answer: "In the first form, `failure` only handles rejections of the original promise, not errors thrown inside `success`. In the second, `catch` is attached to the promise returned by `then`, so it handles both the original rejection and anything thrown in `success`.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "delay",
      title: "Promise-based delay",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `delay(ms, value)` that returns a promise fulfilled with `value` after `ms` milliseconds. Then write `delayedSum(a, b)` that uses `delay` and a `then` chain: wait 5ms for `a`, then wait 5ms for `b`, and fulfil with `a + b`.",
      requirements: ["delay uses setTimeout inside new Promise", "delayedSum chains with then and returns the chain", "No async/await needed"],
      input: "delayedSum(2, 3)",
      expectedOutput: "5",
      starter: `function delay(ms, value) {
  // return a promise that fulfils with value after ms
}

function delayedSum(a, b) {
  // delay(5, a) then delay(5, b) then add
}
`,
      hints: [
        "`new Promise((resolve) => setTimeout(() => resolve(value), ms))`.",
        "`return delay(5, a).then((x) => delay(5, b).then((y) => x + y));` works, but try a flat version that stores `x`.",
      ],
      tests: [
        { description: "delay fulfils with the value", call: "delay(5, 'ok')", expected: "ok" },
        { description: "delay returns a promise", call: "delay(1, 1) instanceof Promise", expected: true },
        { description: "delayedSum(2, 3)", call: "delayedSum(2, 3)", expected: 5 },
        { description: "delayedSum waits for both delays", call: "(() => { const t = Date.now(); return delayedSum(1, 1).then(() => Date.now() - t >= 9); })()", expected: true, hidden: true },
      ],
      solution: `function delay(ms, value) {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

function delayedSum(a, b) {
  let first;
  return delay(5, a)
    .then((x) => {
      first = x;
      return delay(5, b);
    })
    .then((y) => first + y);
}`,
      explanation: "The constructor wraps the timer API. In `delayedSum`, returning `delay(5, b)` from the first handler makes the chain wait for the second timer before the final handler runs, so both delays are sequential.",
    },
    {
      kind: "code",
      id: "pipeline",
      title: "Async pipeline with reduce",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `pipeline(initial, steps)` where `steps` is an array of functions. Each step receives the previous result and may return a value **or** a promise. Run them in order with a promise chain and fulfil with the final result. If any step throws or rejects, the returned promise must reject with that error.",
      requirements: ["Run steps strictly in order", "Support sync and async steps", "Propagate errors as rejections", "Empty steps fulfils with initial"],
      input: "pipeline(2, [x => x + 1, x => Promise.resolve(x * 10)])",
      expectedOutput: "30",
      starter: `function pipeline(initial, steps) {
  let result = initial;
  for (const step of steps) result = step(result);
  return result;
}
`,
      hints: [
        "Start the chain with `Promise.resolve(initial)`.",
        "Use `steps.reduce((promise, step) => promise.then(step), Promise.resolve(initial))`.",
      ],
      tests: [
        { description: "mixes sync and async steps", call: "pipeline(2, [(x) => x + 1, (x) => Promise.resolve(x * 10)])", expected: 30 },
        { description: "always returns a promise", call: "pipeline(1, []) instanceof Promise", expected: true },
        { description: "empty steps fulfils with initial", call: "pipeline('a', [])", expected: "a" },
        { description: "async step result is awaited before the next", call: "pipeline([], [(a) => new Promise((r) => setTimeout(() => r([...a, 1]), 10)), (a) => [...a, 2]])", expected: [1, 2] },
        { description: "rejects when a step throws", call: "pipeline(1, [() => { throw new Error('bad step'); }, (x) => x]).catch((e) => e.message)", expected: "bad step", hidden: true },
      ],
      solution: `function pipeline(initial, steps) {
  return steps.reduce(
    (promise, step) => promise.then(step),
    Promise.resolve(initial),
  );
}`,
      explanation: "Each `then(step)` creates a promise that waits for the previous one, so steps run sequentially. Returned promises are adopted, plain values pass straight through, and a throw inside any step becomes a rejection that skips the remaining steps.",
    },
    {
      kind: "code",
      id: "first-successful",
      title: "Fallback chain: first source that succeeds",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `firstSuccessful(sources)` where `sources` is an array of functions that each return a promise (e.g. primary API, mirror, cache). Try them **one at a time** using `catch` chaining: call the next source only if the previous one rejected. Fulfil with the first successful value. If all reject, reject with the **last** error. With no sources, reject with `new Error(\"No sources\")`.",
      requirements: ["Call sources lazily, one at a time", "Stop at the first success", "Reject with the last error if all fail"],
      input: "firstSuccessful([() => Promise.reject(new Error('down')), () => Promise.resolve('mirror')])",
      expectedOutput: "'mirror'",
      starter: `function firstSuccessful(sources) {
  return Promise.any(sources.map((s) => s()));
}
`,
      hints: [
        "Start with `Promise.reject(new Error(\"No sources\"))`.",
        "For each source: `chain = chain.catch(() => source())`. A catch handler only runs if the previous step rejected.",
        "`Promise.any` is wrong here because it starts every source at once.",
      ],
      tests: [
        { description: "falls back to the second source", call: "firstSuccessful([() => Promise.reject(new Error('down')), () => Promise.resolve('mirror')])", expected: "mirror" },
        { description: "does not call later sources after success", call: "(() => { const called = []; return firstSuccessful([() => { called.push('a'); return Promise.resolve(1); }, () => { called.push('b'); return Promise.resolve(2); }]).then(() => called); })()", expected: ["a"] },
        { description: "rejects with the last error", call: "firstSuccessful([() => Promise.reject(new Error('e1')), () => Promise.reject(new Error('e2'))]).catch((e) => e.message)", expected: "e2" },
        { description: "no sources", call: "firstSuccessful([]).catch((e) => e.message)", expected: "No sources", hidden: true },
      ],
      solution: `function firstSuccessful(sources) {
  return sources.reduce(
    (chain, source) => chain.catch(() => source()),
    Promise.reject(new Error("No sources")),
  );
}`,
      explanation: "The chain starts rejected so the first `catch` runs `sources[0]`. Every following `catch` only runs if everything before it failed; once a source fulfils, the remaining `catch` handlers are skipped and the value passes through. If all fail, the last source's rejection propagates.",
    },
  ],

  quiz: [
    {
      id: "q-order-executor",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "javascript", code: `console.log(1);\nnew Promise((resolve) => {\n  console.log(2);\n  resolve();\n}).then(() => console.log(3));\nconsole.log(4);` },
      options: ["1 2 3 4", "1 2 4 3", "1 4 2 3", "2 1 4 3"],
      answer: 1,
      optionNotes: ["The then handler never runs synchronously.", null, "The executor runs synchronously inside the constructor.", "Line 1 runs first."],
      explanation: "The executor runs synchronously (2), the handler is a microtask that runs after the script (3 after 4).",
    },
    {
      id: "q-chain-value",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does the final handler log?",
      code: { language: "javascript", code: `Promise.resolve(5)\n  .then((x) => { x * 2; })\n  .then((x) => console.log(x));` },
      options: ["10", "5", "undefined", "NaN"],
      answer: 2,
      explanation: "The first handler uses a block body without `return`, so it returns `undefined`, and the next promise is fulfilled with `undefined`.",
    },
    {
      id: "q-catch-recover",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "javascript", code: `Promise.reject(new Error("x"))\n  .catch(() => "recovered")\n  .then((v) => console.log("then:", v))\n  .catch(() => console.log("second catch"));` },
      options: ["then: recovered", "second catch", "then: undefined", "Nothing"],
      answer: 0,
      explanation: "Returning normally from `catch` fulfils the next promise with the returned value, so the following `then` runs and the second `catch` is skipped.",
    },
    {
      id: "q-settle-once",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Calling `reject()` after `resolve()` in the same executor changes the promise to rejected.",
      answer: false,
      explanation: "A promise settles once. Subsequent calls to `resolve` or `reject` are ignored.",
    },
    {
      id: "q-then-two-args",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "`parse` sometimes throws. Why is the error not handled?",
      code: { language: "javascript", code: `load().then(\n  (text) => parse(text),\n  (err) => showError(err),\n);` },
      options: [
        "showError must be async",
        "The rejection handler in the same then only handles rejections of load(), not errors thrown by the fulfilment handler",
        "parse must return a promise",
        "then only accepts one argument",
      ],
      answer: 1,
      explanation: "Errors thrown inside the fulfilment handler reject the promise *returned* by `then`, which has no handler. Use `.then(parse).catch(showError)`.",
    },
    {
      id: "q-states-text",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "A promise that is either fulfilled or rejected is called ____.",
      accepted: ["settled"],
      explanation: "\"Settled\" covers both final states. A pending promise is not settled.",
    },
  ],

  recap: [
    "A promise is pending, then settles once: fulfilled with a value or rejected with a reason.",
    "The executor runs synchronously; then/catch/finally handlers always run later as microtasks.",
    "then returns a new promise: return value → fulfilled, returned promise → adopted, throw → rejected.",
    "Rejections skip forward to the next rejection handler; returning from catch recovers the chain.",
    "finally runs on both outcomes, gets no argument and passes the result through.",
    "Always return inner promises and end chains with catch to avoid unhandled rejections.",
  ],

  flashcards: [
    { id: "fc-states", kind: "definition", front: "Three promise states", back: "pending → fulfilled (value) or rejected (reason). Settled = fulfilled or rejected; happens once." },
    { id: "fc-then-returns", kind: "concept", front: "What does `then` return?", back: "A new promise resolved with the handler's return value (adopting promises) or rejected with what it throws." },
    { id: "fc-finally", kind: "syntax", front: "What does `finally` receive and return?", back: "No argument; it passes the original value/reason through (unless it throws or returns a rejected promise)." },
    { id: "fc-no-return", kind: "mistake", front: "Chain does not wait for async work in a then handler. Why?", back: "The handler did not `return` the inner promise." },
    { id: "fc-thenable", kind: "interview", front: "What is a thenable?", back: "Any object with a `then(onF, onR)` method. Promises adopt thenables, enabling interop with other promise implementations." },
  ],

  references: [
    { label: "MDN: Using promises", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Using_promises" },
    { label: "MDN: Promise", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise" },
    { label: "MDN: Promise.withResolvers()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/withResolvers" },
    { label: "ECMAScript: Promise objects", url: "https://tc39.es/ecma262/#sec-promise-objects" },
  ],
};

export default promisesStatesAndChaining;
