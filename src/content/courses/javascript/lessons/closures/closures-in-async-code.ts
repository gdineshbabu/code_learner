import type { Lesson } from "@/types/content";

const closuresInAsyncCode: Lesson = {
  slug: "closures-in-async-code",
  title: "Closures in Asynchronous Programming: Timers, Callbacks and Stale State",
  level: "intermediate",
  minutes: 35,
  summary: "See how callbacks, timers and promises rely on closures, why async callbacks can read stale or shared values, and how debounce, throttle and latest-request guards are built.",
  objectives: [
    "Explain why asynchronous callbacks can access variables after the registering function has returned",
    "Predict the values an async callback sees: shared bindings, per-iteration bindings and stale snapshots",
    "Implement debounce and throttle with closure-held timers",
    "Prevent out-of-order responses with a closure-based request token",
  ],
  keyConcepts: ["Callback", "Deferred execution", "Per-iteration binding", "Stale closure", "Debounce", "Throttle", "Race condition", "Cleanup function"],

  what: `Asynchronous code is **code that runs later**: a \`setTimeout\` callback, an event handler, a \`.then\` callback, or the continuation after an \`await\`. By the time it runs, the function that registered it has usually **already returned**.

The callback can still use that function's variables because it is a **closure**: it carries a reference to the environment where it was created. Every async API in JavaScript depends on this.

Two consequences follow:

1. The callback sees the variable's value **at the time it runs**, not at the time it was registered (unless the variable is a fresh binding that never changes).
2. If several callbacks share one binding, they all see the same final value.`,

  why: `Most real closure bugs are asynchronous:

- **Loop + timer bugs**: every callback logs the same index (covered in depth in the interview lesson).
- **Stale closures**: a callback captured an old value (old props/state in React, an old config) and keeps using it.
- **Out-of-order responses**: a slow response for an old search query arrives after a newer one and overwrites the UI.
- **Leaks**: intervals and listeners hold closures forever if nobody clears them.

At the same time, closures are the tool for *fixing* these issues: debounce and throttle keep their timer in a closure, request guards keep a token in a closure, and cleanup functions remember exactly what to undo.`,

  how: `When you pass a callback to an async API:

1. The callback function object is created; its [[Environment]] points at the current environment.
2. The API stores a reference to the callback (in the timer list, the promise's reaction list, or the event target's listener list). This reference keeps the callback **and its environment** reachable.
3. The registering function returns; its stack frame is popped, but the environment stays on the heap.
4. Later, the event loop takes a task or microtask from its queue and calls the callback. Identifier lookups resolve through the stored environment and read the **current** values.
5. Once the API drops its reference (the timer fired, the promise settled and its reactions ran, the listener was removed) and nothing else references the callback, the environment can be garbage-collected.

\`async\` functions work the same way: when an \`await\` suspends the function, its environment is kept alive by the pending promise, and execution resumes in that same environment.`,

  subtopics: [
    {
      title: "Timers and event handlers remember their scope",
      body: `\`setTimeout(fn, ms)\` keeps \`fn\` until it fires; \`setInterval\` keeps it until \`clearInterval\`; \`addEventListener\` keeps it until \`removeEventListener\` or the target is collected. In each case the closure gives the callback access to the variables around the registration point.

Because the callback reads variables **when it runs**, any change made in the meantime is visible. That is useful (a polling loop reads the latest settings) and dangerous (a loop variable may have moved on).`,
    },
    {
      title: "Per-iteration bindings: let vs var in loops",
      body: `A \`for (let i = …)\` loop creates a **new binding of \`i\` for every iteration** (the spec's *CreatePerIterationEnvironment* copies the value into a fresh environment). Callbacks created in different iterations therefore capture different \`i\` bindings.

\`var\` is function-scoped: there is a single \`i\` for the whole function, and every callback shares it. After the loop finishes, all callbacks see its final value. Details and all the classic fixes are in the *Common Closure Interview Questions* lesson.`,
    },
    {
      title: "Stale closures",
      body: `A **stale closure** is a callback that captured a binding which is no longer the "current" one. This happens when a *new* binding is created for each render/call (so the old callback keeps pointing at the old one), for example:

- React function components: every render creates new \`count\` and new handlers. An interval created during the first render with an empty dependency list keeps reading the first render's \`count\` forever.
- Config captured at startup: \`const { timeout } = config; setInterval(() => call(timeout), …)\` keeps the original timeout even after config reloads.

Fixes: read from a mutable container that is always current (a ref object, \`getState()\`), pass updater functions (\`setCount((c) => c + 1)\`), or re-create the callback when the inputs change (dependency arrays).`,
      code: {
        language: "javascript",
        code: `// Simplified model of the React stale-interval bug
function render(count) {
  // a NEW 'count' binding per render
  return () => console.log("interval sees", count);
}
const firstTick = render(0); // registered once, never re-created
render(1); render(2);       // later renders create new bindings
firstTick();                // "interval sees 0": stale`,
      },
    },
    {
      title: "Debounce and throttle",
      body: `**Debounce** delays a function until calls have stopped for \`wait\` ms (search-as-you-type, auto-save, resize handlers). **Throttle** runs a function at most once every \`wait\` ms (scroll tracking, analytics, rate-limited APIs).

Both are closures: the returned wrapper keeps the pending timer id (and, for throttle, the last run time) in its environment so successive calls can coordinate. Each call to \`debounce(fn, wait)\` creates an independent wrapper with its own timer.`,
    },
    {
      title: "Ordering, races and cancellation",
      body: `Async callbacks can complete out of order. If a user types "re" then "react", the "re" request might resolve last and overwrite the "react" results. A closure-held **request counter** fixes this: each request captures its own id and only applies its result if it is still the latest.

Cleanup functions are closures too: \`const stop = startPolling(); … stop();\` works because \`stop\` remembers the interval id. Modern APIs use \`AbortController\` for the same purpose with \`fetch\`, and the controller is typically captured by the cleanup closure.`,
    },
  ],

  syntax: {
    body: "Typical shapes of closures in async code:",
    code: {
      language: "javascript",
      code: `// Timer callback remembers 'attempt'
function retryLater(task, attempt) {
  setTimeout(() => task(attempt + 1), 2 ** attempt * 100);
}

// Cleanup function remembers the interval id
function startPolling(fn, ms) {
  const id = setInterval(fn, ms);
  return () => clearInterval(id);
}

// Async function: locals survive across awaits
async function loadUser(id) {
  const started = Date.now();
  const user = await fetchUser(id);  // suspended; environment kept alive
  return { user, ms: Date.now() - started };
}`,
    },
  },

  examples: [
    {
      id: "ca-timer-sees-latest",
      title: "Timer callbacks read the value at run time",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function scheduleReport() {
  let status = "queued";
  setTimeout(() => console.log("timer sees:", status), 0);
  status = "running"; // changed after the callback was registered
  console.log("scheduleReport returned");
}

scheduleReport();
console.log("main script done");`,
      expectedOutput: `scheduleReport returned
main script done
timer sees: running`,
      explanation: "The callback is created while `status` is \"queued\", but it runs after the current script finishes. It reads the binding when it runs, so it sees \"running\". `scheduleReport` returned long before, yet its environment is still alive because the timer holds the callback.",
    },
    {
      id: "ca-let-vs-var",
      title: "Shared vs per-iteration bindings in loops",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const withVar = [];
for (var i = 0; i < 3; i++) {
  setTimeout(() => withVar.push(i), 0); // one shared 'i'
}

const withLet = [];
for (let j = 0; j < 3; j++) {
  setTimeout(() => withLet.push(j), 0); // a fresh 'j' per iteration
}

setTimeout(() => {
  console.log("var:", withVar);
  console.log("let:", withLet);
}, 10);`,
      expectedOutput: `var: [ 3, 3, 3 ]
let: [ 0, 1, 2 ]`,
      explanation: "With `var` all three callbacks close over the same function-scoped `i`, which is 3 when they run. With `let`, the loop creates a new environment per iteration and copies the current value into it, so each callback has its own `j`.",
    },
    {
      id: "ca-await-environment",
      title: "Async functions keep their environment across await",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const delay = (ms, value) => new Promise((resolve) => setTimeout(() => resolve(value), ms));

async function processOrder(orderId) {
  const log = []; // local to this call
  log.push("start " + orderId);
  const stock = await delay(20, "in stock");
  log.push(stock);
  const payment = await delay(5, "paid");
  log.push(payment);
  return log.join(" > ");
}

// Two calls interleave, but each has its own environment
const results = await Promise.all([processOrder("A"), processOrder("B")]);
console.log(results[0]);
console.log(results[1]);`,
      expectedOutput: `start A > in stock > paid
start B > in stock > paid`,
      explanation: "Each call to an async function gets its own environment, which survives every `await` because the pending promise's continuation references it. The two calls run concurrently but never see each other's `log` array.",
    },
    {
      id: "ca-debounce",
      title: "Debounce built on a closure-held timer",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function debounce(fn, wait) {
  let timerId = null; // shared by every call to the wrapper
  return function debounced(...args) {
    clearTimeout(timerId);
    timerId = setTimeout(() => {
      timerId = null;
      fn.apply(this, args);
    }, wait);
  };
}

const searches = [];
const search = debounce((query) => searches.push(query), 30);

// Simulate fast typing: only the last call within 30ms should run
search("r");
search("re");
search("rea");
setTimeout(() => search("react"), 10);
setTimeout(() => search("react hooks"), 100); // after a pause

setTimeout(() => console.log(searches), 200);`,
      expectedOutput: `[ 'react', 'react hooks' ]`,
      explanation: "`timerId` lives in the closure created by `debounce`. Each call cancels the pending timer and schedules a new one, so only a call followed by 30ms of silence reaches `fn`. The pause before \"react hooks\" lets the earlier \"react\" fire. `fn.apply(this, args)` forwards both `this` and the latest arguments.",
    },
    {
      id: "ca-latest-only",
      title: "Real-world: ignore stale responses with a request token",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Fake API: shorter queries are slower, so responses arrive out of order
const fakeSearch = (q) =>
  new Promise((resolve) => setTimeout(() => resolve(\`results for "\${q}"\`), 60 - q.length * 10));

function createLatestOnly(fetcher, onResult) {
  let latestId = 0; // closure-held counter
  return async function run(query) {
    const myId = ++latestId; // each call captures its own id
    const result = await fetcher(query);
    if (myId !== latestId) {
      console.log("discarded stale:", result);
      return;
    }
    onResult(result);
  };
}

const runSearch = createLatestOnly(fakeSearch, (r) => console.log("render:", r));
runSearch("re");    // slow (40ms)
runSearch("react"); // fast (10ms), but it is the latest`,
      expectedOutput: `render: results for "react"
discarded stale: results for "re"`,
      explanation: "Each invocation of `run` captures its own `myId` (a `const` in that call's environment) and shares `latestId` with every other call. When a response arrives, comparing the two tells us whether a newer request has started since. This pattern (or `AbortController`) prevents search boxes and dashboards from flashing outdated results.",
    },
  ],

  visualization: {
    id: "js-debounce-throttle",
    caption: "Fire a burst of events and compare raw, debounced and throttled handlers. The debounced handler's single pending timer lives in its closure and is reset on every event.",
  },

  internals: `### Who keeps the closure alive?

- **Timers**: the host (browser or libuv in Node.js) keeps a timer entry pointing at the callback until it fires or is cleared. \`setInterval\` callbacks are retained indefinitely.
- **Promises**: \`.then(cb)\` stores \`cb\` in the promise's internal [[PromiseFulfillReactions]] list. When the promise settles, a *PromiseReactionJob* is queued as a microtask that calls \`cb\`. After it runs, the promise drops the reaction.
- **await**: the spec suspends the async function's execution context; a reaction on the awaited promise holds a reference to it. The whole context (and its lexical environment) is restored when the promise settles.
- **Event listeners**: the event target keeps a listener list. A listener on a long-lived target (\`window\`, a global emitter) retains its closure until removed.

### Per-iteration environments

For \`for (let i = 0; i < n; i++)\`, the spec runs *CreatePerIterationEnvironment* before each iteration: it creates a new declarative environment and copies the current values of the loop's \`let\` bindings into it. The increment \`i++\` then runs in the *new* environment, so earlier closures keep their own copy. \`for…of\` and \`for…in\` with \`let\`/\`const\` likewise create a fresh binding per iteration. With \`var\` there is a single binding in the function's environment.

### Memory

Because an async callback keeps its whole captured context alive until it runs, a slow request (or an interval that is never cleared) can hold large data in memory. Heap snapshots in DevTools show such objects retained through \`(closure)\` → \`context\` chains.`,

  mistakes: [
    {
      title: "Using var in a loop that schedules callbacks",
      explanation: "All callbacks share one function-scoped binding and see its final value. Use `let` (or `const` in for…of) to get a binding per iteration.",
      wrong: { language: "javascript", code: `for (var i = 0; i < buttons.length; i++) {\n  buttons[i].addEventListener("click", () => select(i)); // always buttons.length\n}` },
      right: { language: "javascript", code: `for (let i = 0; i < buttons.length; i++) {\n  buttons[i].addEventListener("click", () => select(i));\n}` },
    },
    {
      title: "Stale state in long-lived callbacks",
      explanation: "A callback registered once keeps reading the bindings from the moment it was created. In React, an interval created in an effect with `[]` dependencies reads the initial state forever. Use functional updates or read from a ref/getter.",
      wrong: { language: "jsx", code: `useEffect(() => {\n  const id = setInterval(() => setCount(count + 1), 1000); // count is always 0\n  return () => clearInterval(id);\n}, []);` },
      right: { language: "jsx", code: `useEffect(() => {\n  const id = setInterval(() => setCount((c) => c + 1), 1000); // no captured count\n  return () => clearInterval(id);\n}, []);` },
    },
    {
      title: "Forgetting to clean up intervals and listeners",
      explanation: "Intervals and listeners hold their closures (and everything those capture) until explicitly removed. In single-page apps this leaks memory and causes duplicated work each time a view is re-created.",
      wrong: { language: "javascript", code: `function mountClock(el) {\n  setInterval(() => { el.textContent = new Date().toLocaleTimeString(); }, 1000);\n}` },
      right: { language: "javascript", code: `function mountClock(el) {\n  const id = setInterval(() => { el.textContent = new Date().toLocaleTimeString(); }, 1000);\n  return () => clearInterval(id); // call when the view is removed\n}` },
    },
    {
      title: "Applying results without checking they are still relevant",
      explanation: "Responses can arrive out of order. Applying every response as it arrives lets an old, slow response overwrite a newer one. Track the latest request id in a closure or abort superseded requests with AbortController.",
    },
  ],

  bestPractices: [
    "Use `let`/`const` in loops that create callbacks; never `var`.",
    "Return a cleanup function from anything that registers timers or listeners, and call it.",
    "Prefer functional updates (`setX((prev) => …)`) or getters over capturing values that change.",
    "Guard async results with a request id or an `AbortController` so stale responses are discarded.",
    "Keep captured data small in long-lived callbacks; extract the fields you need instead of capturing whole objects.",
    "Debounce input-driven work (search, validation, auto-save) and throttle high-frequency events (scroll, pointermove).",
  ],

  interview: [
    {
      question: "How can a setTimeout callback access a local variable of a function that already returned?",
      answer: "The callback is a closure: its [[Environment]] references the function's lexical environment. The timer system holds a reference to the callback, which keeps that environment reachable on the heap even after the function's stack frame is popped. When the timer fires, the callback resolves the variable through that environment and reads its current value.",
      level: "beginner",
    },
    {
      question: "What is a stale closure and how do you fix it?",
      answer: "A callback that captured a binding that is no longer the current one, so it keeps using an outdated value. It is common in React when an effect or memoized callback captures state from an earlier render. Fixes: include the value in the dependency list so the callback is re-created, use functional state updates, or read from a mutable ref that always holds the latest value.",
      level: "intermediate",
    },
    {
      question: "Implement debounce. How does it differ from throttle?",
      answer: "Debounce returns a wrapper that keeps a timer id in its closure; each call clears the pending timer and starts a new one, so `fn` runs only after `wait` ms without calls. Throttle runs `fn` at most once per `wait` ms, typically by storing the last run time (and optionally a trailing timer) in the closure. Debounce suits 'when the user stops' events; throttle suits continuous streams where periodic updates are needed.",
      level: "intermediate",
    },
    {
      question: "Two search requests are in flight and the older one resolves last. How do you prevent it from overwriting the UI?",
      answer: "Keep a counter (or the latest query) in a closure. Each request captures its own id; when it resolves, apply the result only if its id is still the latest. Alternatively, abort the previous request with an AbortController before starting a new one. Libraries like React Query and SWR implement this internally.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "ca-ex-debounce",
      title: "Implement debounce",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `debounce(fn, wait)` returning a function that delays calling `fn` until `wait` ms have passed since the **last** call, and then calls it **once** with the **latest** arguments. Also add a `cancel()` method on the returned function that discards any pending call.\n\nThe tests call `trace(…)`, a helper (already provided in the starter; keep it) that schedules calls and reports which arguments reached `fn`.",
      requirements: ["Only the last call in a burst runs", "`fn` receives the latest arguments", "Separate bursts each run once", "`cancel()` prevents a pending call"],
      input: "calls at 0ms (a), 5ms (b), 10ms (c) with wait 20",
      expectedOutput: "[ 'c' ]",
      starter: `function debounce(fn, wait) {
  const debounced = (...args) => fn(...args); // runs immediately: wrong
  debounced.cancel = () => {};
  return debounced;
}

// Test helper: schedule calls [delayMs, arg] and collect what fn receives.
function trace(wait, schedule, cancelAt) {
  return new Promise((resolve) => {
    const seen = [];
    const d = debounce((x) => seen.push(x), wait);
    for (const [at, arg] of schedule) setTimeout(() => d(arg), at);
    if (cancelAt !== undefined) setTimeout(() => d.cancel(), cancelAt);
    setTimeout(() => resolve(seen), 150);
  });
}
`,
      hints: [
        "Keep `let timerId` in the closure created by `debounce`.",
        "On each call: `clearTimeout(timerId)` then `timerId = setTimeout(() => fn(...args), wait)`.",
        "`cancel` clears the same `timerId`; it can reach it because it is created in the same scope.",
      ],
      tests: [
        { description: "a burst runs once with the latest argument", call: "trace(20, [[0, 'a'], [5, 'b'], [10, 'c']])", expected: ["c"] },
        { description: "two separate bursts run twice", call: "trace(20, [[0, 'a'], [5, 'b'], [60, 'x'], [65, 'y']])", expected: ["b", "y"] },
        { description: "a single call runs after the wait", call: "trace(10, [[0, 'only']])", expected: ["only"] },
        { description: "cancel() discards the pending call", call: "trace(30, [[0, 'a'], [5, 'b']], 15)", expected: [], hidden: true },
      ],
      solution: `function debounce(fn, wait) {
  let timerId;
  function debounced(...args) {
    clearTimeout(timerId);
    timerId = setTimeout(() => {
      timerId = undefined;
      fn.apply(this, args);
    }, wait);
  }
  debounced.cancel = () => {
    clearTimeout(timerId);
    timerId = undefined;
  };
  return debounced;
}

// Test helper: schedule calls [delayMs, arg] and collect what fn receives.
function trace(wait, schedule, cancelAt) {
  return new Promise((resolve) => {
    const seen = [];
    const d = debounce((x) => seen.push(x), wait);
    for (const [at, arg] of schedule) setTimeout(() => d(arg), at);
    if (cancelAt !== undefined) setTimeout(() => d.cancel(), cancelAt);
    setTimeout(() => resolve(seen), 150);
  });
}`,
      explanation: "`timerId` is shared by `debounced` and `cancel` because both are created in the same `debounce` call. Each call resets the timer, so only the last call of a burst survives the full `wait`. The timer callback closes over that call's `args`, which are therefore the latest arguments. Using a regular `function` and `fn.apply(this, args)` preserves `this` when the debounced function is used as a method.",
    },
    {
      kind: "code",
      id: "ca-ex-throttle",
      title: "Implement a leading-edge throttle",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `throttle(fn, wait, now = Date.now)` that returns a function which calls `fn` immediately on the first call, then **ignores** further calls until `wait` ms have passed since the last call that ran. Return the result of `fn` when it runs and `undefined` when a call is ignored. The optional `now` parameter lets tests inject a fake clock.",
      requirements: ["First call runs immediately", "Calls within `wait` ms of the last run are ignored", "A call at or after `wait` ms runs again", "Use the injected `now()` for time"],
      input: "times 0, 50, 100, 120, 210 with wait 100",
      expectedOutput: "runs at 0, 100, 210",
      starter: `function throttle(fn, wait, now = Date.now) {
  return (...args) => fn(...args);
}
`,
      hints: [
        "Store the time of the last run in the closure: `let last = -Infinity;`",
        "On each call compare `now() - last` with `wait`.",
        "Update `last` only when `fn` actually runs.",
      ],
      tests: [
        { description: "runs at 0, 100 and 210 only", call: "(() => { let t = 0; const runs = []; const f = throttle((x) => runs.push(x), 100, () => t); for (t of [0, 50, 100, 120, 210]) f(t); return runs; })()", expected: [0, 100, 210] },
        { description: "returns fn's result when it runs, undefined when ignored", call: "(() => { let t = 0; const f = throttle((x) => x * 2, 10, () => t); const a = f(1); t = 5; const b = f(2); t = 10; const c = f(3); return [a, b === undefined, c]; })()", expected: [2, true, 6] },
        { description: "independent throttles do not share timing", call: "(() => { const t = 0; const f = throttle(() => 'f', 100, () => t); const g = throttle(() => 'g', 100, () => t); return [f(), g()]; })()", expected: ["f", "g"], hidden: true },
      ],
      solution: `function throttle(fn, wait, now = Date.now) {
  let last = -Infinity;
  return function throttled(...args) {
    const t = now();
    if (t - last < wait) return undefined;
    last = t;
    return fn.apply(this, args);
  };
}`,
      explanation: "`last` is closure state shared by every call to one throttled wrapper and private from other wrappers. Starting at `-Infinity` makes the first call always run. Production throttles (e.g. Lodash) also support a trailing call scheduled with a timer so the final event in a burst is not lost.",
    },
  ],

  quiz: [
    {
      id: "ca-q-order",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is logged, in order?",
      code: { language: "javascript", code: `let msg = "a";\nsetTimeout(() => console.log(msg), 0);\nmsg = "b";\nconsole.log("sync");` },
      options: ["sync, b", "a, sync", "sync, a", "b, sync"],
      answer: 0,
      optionNotes: [null, "The timer callback runs after the synchronous code, and it reads msg when it runs.", "The callback reads the current value of msg, which is \"b\" by then.", "Timer callbacks never run before the current script completes."],
      explanation: "Synchronous code finishes first. The callback runs later and reads the live binding, which was changed to \"b\".",
    },
    {
      id: "ca-q-var-loop",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const fns = [];\nfor (var k = 0; k < 3; k++) fns.push(() => k);\nconsole.log(fns.map((f) => f()));` },
      options: ["[ 3, 3, 3 ]", "[ 0, 1, 2 ]", "[ 2, 2, 2 ]", "[ undefined, undefined, undefined ]"],
      answer: 0,
      explanation: "This is not even asynchronous: the closures are called after the loop ends. They share the single function-scoped `k`, which is 3 after the loop's final increment.",
    },
    {
      id: "ca-q-await-env",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Local variables of an async function are lost when it hits `await`, and must be stored globally to survive.",
      answer: false,
      explanation: "The function's execution context, including its environment, is suspended and kept alive by the awaited promise's reaction. Execution resumes with all locals intact.",
    },
    {
      id: "ca-q-stale-bug",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "This React component's counter goes from 0 to 1 and then stays at 1. Why?",
      code: { language: "jsx", code: `function Ticker() {\n  const [count, setCount] = useState(0);\n  useEffect(() => {\n    const id = setInterval(() => setCount(count + 1), 1000);\n    return () => clearInterval(id);\n  }, []);\n  return <p>{count}</p>;\n}` },
      options: [
        "The interval callback is a stale closure over the first render's count (0)",
        "setInterval only fires once inside effects",
        "setCount cannot be called from a timer",
        "The cleanup function runs every second",
      ],
      answer: 0,
      explanation: "The effect runs once (empty dependency list), so the interval callback closes over the `count` binding from the first render, which is always 0. Every tick sets 0 + 1. Use `setCount((c) => c + 1)` or add `count` to the dependencies.",
    },
    {
      id: "ca-q-debounce-vs-throttle",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which tasks are better suited to **debounce** than to throttle? (Select all that apply)",
      options: ["Searching as the user types", "Auto-saving a document after the user stops editing", "Updating a scroll progress bar while scrolling", "Validating a username after typing pauses"],
      answers: [0, 1, 3],
      explanation: "Debounce waits for a pause, which suits 'after the user stops' work. A scroll progress bar needs regular updates during the stream of events, which is what throttle provides.",
    },
    {
      id: "ca-q-cleanup",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "To stop a callback scheduled with `const id = setInterval(cb, 1000)`, you call `____(id)`.",
      accepted: ["clearInterval"],
      explanation: "`clearInterval(id)` removes the timer entry, dropping the reference to the callback so its closure can be garbage-collected.",
    },
  ],

  recap: [
    "Async callbacks are closures: they keep the registering scope alive until they run or are removed.",
    "Callbacks read the current value of captured bindings when they execute, not when they were registered.",
    "`let` in loops creates a binding per iteration; `var` shares one binding across all callbacks.",
    "Stale closures capture outdated bindings; fix with functional updates, refs/getters or re-creating callbacks.",
    "Debounce and throttle keep timers and timestamps in closure state.",
    "Guard against out-of-order responses with a closure-held request id or AbortController, and always clean up timers and listeners.",
  ],

  flashcards: [
    { id: "ca-fc-why-works", kind: "concept", front: "Why can a timer callback use locals of a function that has returned?", back: "It's a closure; the timer holds the callback, which holds the function's environment on the heap." },
    { id: "ca-fc-stale", kind: "definition", front: "What is a stale closure?", back: "A callback that captured an outdated binding (e.g. state from an earlier render) and keeps using its old value." },
    { id: "ca-fc-debounce", kind: "definition", front: "Debounce vs throttle?", back: "Debounce: run once after calls stop for `wait` ms. Throttle: run at most once per `wait` ms during a stream of calls." },
    { id: "ca-fc-let-loop", kind: "concept", front: "Why does `for (let i …)` fix the timer-in-loop bug?", back: "The spec creates a new environment (a new `i` binding) per iteration, so each callback captures its own `i`." },
    { id: "ca-fc-race", kind: "mistake", front: "How do you stop an old slow response overwriting a newer one?", back: "Capture a request id per call and compare with the latest id (kept in a closure), or abort the old request." },
  ],

  references: [
    { label: "MDN: Closures (creating closures in loops)", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Closures#creating_closures_in_loops_a_common_mistake" },
    { label: "MDN: setTimeout", url: "https://developer.mozilla.org/en-US/docs/Web/API/Window/setTimeout" },
    { label: "MDN: AbortController", url: "https://developer.mozilla.org/en-US/docs/Web/API/AbortController" },
    { label: "react.dev: Removing Effect dependencies (stale values)", url: "https://react.dev/learn/removing-effect-dependencies" },
  ],
};

export default closuresInAsyncCode;
