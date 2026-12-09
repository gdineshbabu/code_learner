import type { Lesson } from "@/types/content";

const promiseCombinators: Lesson = {
  slug: "promise-combinators",
  title: "Promise Combinators: all, allSettled, race and any",
  level: "intermediate",
  minutes: 40,
  summary: "Coordinate many asynchronous operations at once with Promise.all, Promise.allSettled, Promise.race and Promise.any, and know exactly when each one settles.",
  objectives: [
    "Run independent operations concurrently instead of sequentially",
    "Choose between all, allSettled, race and any based on failure semantics",
    "Explain why short-circuiting does not cancel the other operations",
    "Implement a timeout with Promise.race and clean up its timer",
    "Limit concurrency with a promise pool",
  ],
  keyConcepts: ["Concurrency vs parallelism", "Fail-fast (all)", "Settle-all (allSettled)", "First-settled (race)", "First-fulfilled (any)", "AggregateError", "Timeouts", "Concurrency limit"],

  what: `The four **promise combinators** are static methods that take an *iterable* of promises (or plain values) and return **one** promise that settles based on the group:

| Combinator | Fulfils when | Rejects when | Result |
|---|---|---|---|
| \`Promise.all\` | **all** fulfil | **any** rejects (first rejection) | array of values, input order |
| \`Promise.allSettled\` | all settle (never rejects) | never | array of \`{ status, value \\| reason }\` |
| \`Promise.race\` | the **first to settle** fulfils | the first to settle rejects | that first value/reason |
| \`Promise.any\` | the **first to fulfil** | **all** reject | first value, or \`AggregateError\` |

\`Promise.all\` and \`Promise.race\` arrived in ES2015, \`allSettled\` in ES2020, and \`any\` in ES2021.`,

  why: `Real applications rarely wait for one thing at a time. A dashboard needs a user profile, notifications and analytics; a checkout validates stock, address and payment; a CDN client tries several mirrors.

- Awaiting independent requests one by one makes total latency the **sum** of latencies. Starting them together makes it the **maximum**.
- Different features need different failure semantics: a page cannot render without the user (*fail fast*: \`all\`), but should still render if the optional "recommended" widget fails (*tolerate failures*: \`allSettled\`).
- Timeouts (\`race\`) and redundancy (\`any\`) are standard reliability patterns.

Picking the wrong combinator causes either needless failures (one optional widget breaks the whole page) or silent data loss (failures ignored where they matter).`,

  how: `Each combinator iterates the input, converts each element with \`Promise.resolve\` (so plain values and thenables work), and attaches handlers to **every** element. It keeps a small amount of state:

- \`all\`: a values array and a *remaining* counter. Each fulfilment writes \`values[index]\` and decrements; at 0 it fulfils. The first rejection rejects the result immediately.
- \`allSettled\`: same, but both outcomes write a \`{ status, value/reason }\` record.
- \`race\`: no state: the first handler to run settles the result, and later calls are ignored (settle-once).
- \`any\`: an errors array and a counter. The first fulfilment wins; when all reject it rejects with \`new AggregateError(errors)\`.

Crucially, a combinator only **observes** the input promises. When \`all\` rejects early or \`race\` settles, the other operations **keep running**: promises have no built-in cancellation. To actually stop work you pass an \`AbortSignal\` (covered in the DOM and Browser APIs module).`,

  subtopics: [
    {
      title: "Promise.all: fail-fast concurrency",
      body: `Use \`Promise.all\` when you need **every** result and any failure makes the whole operation pointless. Results keep **input order**, not completion order, so you can destructure them safely:

\`const [user, settings] = await Promise.all([getUser(), getSettings()]);\`

An empty iterable fulfils immediately with \`[]\`. Non-promise values are passed through as already-fulfilled.`,
    },
    {
      title: "Promise.allSettled: collect every outcome",
      body: `\`allSettled\` never rejects. Each result is \`{ status: "fulfilled", value }\` or \`{ status: "rejected", reason }\`. It is the right choice for batch jobs (send 100 emails, report which failed), optional widgets, and cleanup steps that must all be attempted.`,
    },
    {
      title: "Promise.race: first to settle wins",
      body: `\`race\` adopts the first input to settle, **whether it fulfils or rejects**. Its classic use is a timeout: race the real operation against a promise that rejects after N ms.

Gotchas: \`Promise.race([])\` stays pending forever, and the timeout timer should be cleared when the operation wins, otherwise it keeps the process (or test runner) alive and fires a pointless rejection later.`,
    },
    {
      title: "Promise.any and AggregateError",
      body: `\`any\` waits for the first **fulfilment** and ignores rejections until all inputs have rejected. It then rejects with an \`AggregateError\` whose \`errors\` property holds every reason in input order. \`Promise.any([])\` rejects immediately with an \`AggregateError\`.

Use it for redundancy: query several replicas or mirrors and take the first good answer.`,
    },
    {
      title: "Concurrency limits (promise pools)",
      body: `\`Promise.all(urls.map(fetch))\` starts **everything at once**. For 5,000 URLs that can exhaust sockets, hit API rate limits or run out of memory. A **pool** keeps at most N operations in flight: start N workers that each pull the next item from a shared index until none remain. Libraries such as \`p-limit\` implement this; it is a common interview exercise.`,
    },
  ],

  syntax: {
    body: "All four take an iterable and return a single promise.",
    code: {
      language: "javascript",
      code: `const values  = await Promise.all([p1, p2, p3]);        // [v1, v2, v3] or first rejection
const results = await Promise.allSettled([p1, p2]);     // [{ status, value | reason }, ...]
const winner  = await Promise.race([work, timeout]);    // first to settle
const first   = await Promise.any([mirrorA, mirrorB]);  // first to fulfil, or AggregateError`,
    },
  },

  examples: [
    {
      id: "sequential-vs-concurrent",
      title: "Sequential awaits vs Promise.all",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const delay = (ms, value) => new Promise((r) => setTimeout(r, ms, value));

let start = Date.now();
const a = await delay(30, "a");
const b = await delay(30, "b");
const sequentialMs = Date.now() - start;

start = Date.now();
const [c, d] = await Promise.all([delay(30, "c"), delay(30, "d")]);
const concurrentMs = Date.now() - start;

console.log(a, b, c, d);
console.log("sequential took >= 60ms:", sequentialMs >= 60);
console.log("concurrent took < 55ms:", concurrentMs < 55);`,
      expectedOutput: `a b c d
sequential took >= 60ms: true
concurrent took < 55ms: true`,
      explanation: "Awaiting each call before starting the next adds the waits together. Starting both first and awaiting `Promise.all` overlaps the waits, so total time is roughly the longest single wait. Timing is printed as comparisons because exact milliseconds vary.",
    },
    {
      id: "all-fail-fast",
      title: "Promise.all rejects fast but does not cancel",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const task = (name, ms, fail = false) =>
  new Promise((resolve, reject) =>
    setTimeout(() => {
      console.log("  finished:", name);
      fail ? reject(new Error(name + " failed")) : resolve(name);
    }, ms),
  );

try {
  await Promise.all([task("profile", 20), task("stock", 5, true), task("prices", 10)]);
} catch (err) {
  console.log("Promise.all rejected:", err.message);
}

await new Promise((r) => setTimeout(r, 30));
console.log("other tasks still ran to completion");`,
      expectedOutput: `  finished: stock
Promise.all rejected: stock failed
  finished: prices
  finished: profile
other tasks still ran to completion`,
      explanation: "`Promise.all` rejects as soon as `stock` fails, but `prices` and `profile` keep running: their work is not cancelled, their results are just ignored. If they have side effects (writes, charges), you must cancel them explicitly, for example with an `AbortController`.",
    },
    {
      id: "all-settled",
      title: "Promise.allSettled: report every outcome",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const sendEmail = (to) =>
  to.includes("@")
    ? Promise.resolve("sent to " + to)
    : Promise.reject(new Error("invalid address: " + to));

const recipients = ["ada@example.com", "bob", "grace@example.com"];
const results = await Promise.allSettled(recipients.map(sendEmail));

console.log(results[0]);
console.log(results[1].status, "-", results[1].reason.message);

const failed = results
  .map((r, i) => (r.status === "rejected" ? recipients[i] : null))
  .filter(Boolean);
console.log("retry later:", failed);`,
      expectedOutput: `{ status: 'fulfilled', value: 'sent to ada@example.com' }
rejected - invalid address: bob
retry later: [ 'bob' ]`,
      explanation: "`allSettled` never rejects, and its results line up with the input by index, so you can map failures back to the inputs that caused them. This is the standard shape for batch operations.",
    },
    {
      id: "race-timeout",
      title: "Promise.race as a timeout (with cleanup)",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("Timed out after " + ms + "ms")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

const slowQuery = new Promise((r) => setTimeout(r, 50, "rows"));
const fastQuery = new Promise((r) => setTimeout(r, 5, "cached rows"));

try {
  await withTimeout(slowQuery, 20);
} catch (err) {
  console.log(err.message);
}
console.log(await withTimeout(fastQuery, 20));`,
      expectedOutput: `Timed out after 20ms
cached rows`,
      explanation: "`race` settles with whichever promise settles first. The `finally` clears the timer in both outcomes so a successful call does not leave a pending timer behind. Remember the slow query still completes in the background; real code would abort it.",
    },
    {
      id: "any-mirrors",
      title: "Promise.any: first success from redundant sources",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const mirror = (name, ms, ok) =>
  new Promise((resolve, reject) =>
    setTimeout(() => (ok ? resolve(name) : reject(new Error(name + " down"))), ms),
  );

const fastest = await Promise.any([
  mirror("eu-mirror", 5, false),   // fails first: ignored
  mirror("us-mirror", 15, true),   // first fulfilment wins
  mirror("asia-mirror", 25, true),
]);
console.log("downloading from", fastest);

try {
  await Promise.any([mirror("a", 1, false), mirror("b", 2, false)]);
} catch (err) {
  console.log(err.constructor.name, err.errors.map((e) => e.message));
}`,
      expectedOutput: `downloading from us-mirror
AggregateError [ 'a down', 'b down' ]`,
      explanation: "Unlike `race`, `any` skips rejections and waits for the first fulfilment. Only if every input rejects does it reject, with an `AggregateError` listing all reasons in input order.",
    },
    {
      id: "dashboard-mix",
      title: "Real-world: critical vs optional data on a dashboard",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const api = {
  user: () => new Promise((r) => setTimeout(r, 10, { name: "Ada" })),
  permissions: () => new Promise((r) => setTimeout(r, 5, ["read", "write"])),
  news: () => new Promise((_, j) => setTimeout(j, 8, new Error("news service 503"))),
  weather: () => new Promise((r) => setTimeout(r, 12, "18°C")),
};

async function loadDashboard() {
  // Start everything immediately (concurrently).
  const critical = Promise.all([api.user(), api.permissions()]);
  const optional = Promise.allSettled([api.news(), api.weather()]);

  const [user, permissions] = await critical; // any failure here = error page
  const [news, weather] = await optional;     // failures here = hide the widget

  return {
    greeting: "Hello " + user.name,
    canWrite: permissions.includes("write"),
    news: news.status === "fulfilled" ? news.value : "unavailable",
    weather: weather.status === "fulfilled" ? weather.value : "unavailable",
  };
}

console.log(await loadDashboard());`,
      expectedOutput: `{ greeting: 'Hello Ada', canWrite: true, news: 'unavailable', weather: '18°C' }`,
      explanation: "Both groups start at the same time; awaiting `critical` first does not delay the optional requests because they are already running. Critical data fails fast, optional widgets degrade gracefully. Note that `optional` is created before awaiting `critical`, so its rejection is always handled by `allSettled`.",
    },
  ],

  visualization: {
    id: "js-promise",
    caption: "Create several promises and settle them in different orders. Compare when an `all`, `allSettled`, `race` and `any` result would settle, and notice that the inputs keep running after the combined promise has settled.",
  },

  internals: `### How Promise.all is specified

\`Promise.all\` calls \`this.resolve(item)\` for each element (so subclasses and plain values work), then \`.then(resolveElement, rejectAll)\`. Each \`resolveElement\` function has an \`[[AlreadyCalled]]\` flag and an \`[[Index]]\`, writes into a shared values list and decrements \`[[RemainingElements]]\`. The counter starts at **1** (not 0) and is decremented once after the loop, which is how an empty input fulfils synchronously-resolved with \`[]\` and why results are never reported before iteration finishes.

### Why nothing is cancelled

A promise is a *result container*, not a handle on the work. The combinator subscribes to inputs; it has no reference to the timers, sockets or database queries behind them. Cancellation is a separate concern: \`AbortController\` / \`AbortSignal\` passed into the operations (e.g. \`fetch(url, { signal })\`), and \`AbortSignal.any([...])\` to combine signals.

### Unhandled rejections and combinators

Because combinators attach a rejection handler to every input, a second rejection inside \`Promise.all\` is *handled* (ignored), not reported as unhandled. But if you create promises and only later pass them to a combinator after an \`await\`, an early rejection may already have been reported as unhandled. Pass promises to the combinator in the same synchronous step in which you create them.

### Memory

\`all\`/\`allSettled\` hold every result until the last input settles. For very large batches, process in chunks or stream results instead of collecting them all.`,

  mistakes: [
    {
      title: "Awaiting independent requests one by one",
      explanation: "Each `await` waits for the previous request before the next one even starts.",
      wrong: { language: "javascript", code: `const user = await getUser(id);\nconst posts = await getPosts(id);       // could have started earlier\nconst friends = await getFriends(id);` },
      right: { language: "javascript", code: `const [user, posts, friends] = await Promise.all([\n  getUser(id), getPosts(id), getFriends(id),\n]);` },
    },
    {
      title: "Using Promise.all where partial failure is acceptable",
      explanation: "One failing optional request rejects everything, and the successful results are discarded.",
      wrong: { language: "javascript", code: `const widgets = await Promise.all(widgetIds.map(loadWidget)); // one 500 = blank dashboard` },
      right: { language: "javascript", code: `const results = await Promise.allSettled(widgetIds.map(loadWidget));\nconst widgets = results.filter((r) => r.status === "fulfilled").map((r) => r.value);` },
    },
    {
      title: "Assuming race/all cancel the losers",
      explanation: "The slow request still runs, still consumes bandwidth and may still write data. Pass an AbortSignal and abort it when the result is no longer needed.",
    },
    {
      title: "Starting thousands of operations at once",
      explanation: "`Promise.all(hugeArray.map(fetchItem))` can trigger rate limits, socket exhaustion or memory spikes. Use a concurrency-limited pool or process in batches.",
    },
    {
      title: "Forgetting to clear the timeout timer in a race",
      explanation: "If the work wins, the timer is still pending: it keeps Node.js alive and later rejects a promise nobody listens to. Clear it in `finally`.",
    },
  ],

  bestPractices: [
    "Start independent operations first, then await them together.",
    "Use `all` for must-have data, `allSettled` for best-effort batches, `race` for timeouts, `any` for redundancy.",
    "Combine combinators with AbortController so abandoned work is actually cancelled.",
    "Cap concurrency for large batches (pool size typically 4–16 depending on the backend).",
    "Map `allSettled` results back to their inputs by index to report or retry failures.",
  ],

  interview: [
    {
      question: "What is the difference between Promise.all and Promise.allSettled?",
      answer: "`all` fulfils with an array of values when every input fulfils and rejects as soon as one input rejects (fail-fast). `allSettled` waits for every input to settle and always fulfils with an array of `{status, value|reason}` objects, so you can handle partial failure.",
      level: "beginner",
    },
    {
      question: "Promise.race vs Promise.any?",
      answer: "`race` settles with the first input to settle, even if that is a rejection. `any` settles with the first input to fulfil, ignoring rejections, and only rejects (with AggregateError) if all inputs reject. Use race for timeouts, any for redundancy.",
      level: "intermediate",
    },
    {
      question: "If Promise.all rejects, what happens to the other promises?",
      answer: "Nothing: they keep running and settle normally; their results are ignored by the combinator. Promises do not support cancellation. To stop the work, pass an AbortSignal to each operation and abort when the combined promise rejects.",
      level: "intermediate",
    },
    {
      question: "How would you process 10,000 URLs without overwhelming the server?",
      answer: "Use a concurrency-limited pool: start N workers, each repeatedly taking the next index from a shared counter, awaiting the request and storing the result at that index, until the list is exhausted. Await all workers. Add retries with backoff and respect rate-limit headers. Libraries like p-limit or p-map implement this.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "summarize-settled",
      title: "Summarise a batch with allSettled",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `summarize(promises)` that resolves to `{ ok: [values...], failed: [error messages...] }`, keeping input order within each list. Use `Promise.allSettled`.",
      requirements: ["Never reject", "Values of fulfilled inputs go to ok", "Rejection reasons' messages go to failed"],
      input: "summarize([Promise.resolve(1), Promise.reject(new Error('x')), 3])",
      expectedOutput: "{ ok: [1, 3], failed: ['x'] }",
      starter: `async function summarize(promises) {
  const values = await Promise.all(promises);
  return { ok: values, failed: [] };
}
`,
      hints: [
        "`const results = await Promise.allSettled(promises);`",
        "Loop over results and check `result.status === \"fulfilled\"`.",
      ],
      tests: [
        { description: "splits values and errors", call: "summarize([Promise.resolve(1), Promise.reject(new Error('x')), 3])", expected: { ok: [1, 3], failed: ["x"] } },
        { description: "all succeed", call: "summarize([Promise.resolve('a'), Promise.resolve('b')])", expected: { ok: ["a", "b"], failed: [] } },
        { description: "empty input", call: "summarize([])", expected: { ok: [], failed: [] }, hidden: true },
      ],
      solution: `async function summarize(promises) {
  const results = await Promise.allSettled(promises);
  const summary = { ok: [], failed: [] };
  for (const result of results) {
    if (result.status === "fulfilled") summary.ok.push(result.value);
    else summary.failed.push(result.reason.message);
  }
  return summary;
}`,
      explanation: "`allSettled` waits for every input and never rejects, so one failure cannot hide the others. Iterating the results in order preserves input order within each bucket. The starter uses `Promise.all`, which rejects on the first failure.",
    },
    {
      kind: "code",
      id: "with-timeout",
      title: "Timeout wrapper with Promise.race",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `withTimeout(promise, ms)` that settles like `promise` if it settles within `ms` milliseconds; otherwise it rejects with `new Error(\"Timeout after <ms>ms\")`. Always clear the timer.",
      requirements: ["Use Promise.race", "Reject with the exact message format", "Clear the timer when the promise wins", "Propagate the original rejection if it happens first"],
      input: "withTimeout(new Promise(r => setTimeout(r, 50, 'late')), 10)",
      expectedOutput: "rejects: Timeout after 10ms",
      starter: `function withTimeout(promise, ms) {
  return promise;
}
`,
      hints: [
        "Create a second promise that calls `reject(new Error(...))` inside `setTimeout`.",
        "Store the timer ID in an outer variable.",
        "`return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));`",
      ],
      tests: [
        { description: "fast promise wins", call: "withTimeout(new Promise((r) => setTimeout(r, 5, 'fast')), 30)", expected: "fast" },
        { description: "slow promise times out", call: "withTimeout(new Promise((r) => setTimeout(r, 50, 'late')), 10).catch((e) => e.message)", expected: "Timeout after 10ms" },
        { description: "original rejection propagates", call: "withTimeout(Promise.reject(new Error('db down')), 30).catch((e) => e.message)", expected: "db down" },
        { description: "works with plain values", call: "withTimeout(42, 10)", expected: 42, hidden: true },
      ],
      solution: `function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("Timeout after " + ms + "ms")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}`,
      explanation: "`race` adopts whichever settles first. `finally` clears the timer on every outcome, so a fast success does not leave a pending timer that later rejects into the void. Because `race` uses `Promise.resolve` on its inputs, plain values work too.",
    },
    {
      kind: "code",
      id: "implement-all",
      title: "Implement Promise.all",
      difficulty: "hard",
      language: "javascript",
      prompt: "Implement `promiseAll(items)` with the same semantics as `Promise.all` for arrays, **without** using `Promise.all`, `allSettled`, `race` or `any`: results in input order, non-promise values allowed, reject with the first rejection, empty array fulfils with `[]`.",
      requirements: ["Return a new Promise", "Preserve input order", "Count completions instead of checking array length", "Reject on first rejection", "Handle empty input"],
      input: "promiseAll([delay(20, 'a'), 'b', Promise.resolve('c')])",
      expectedOutput: "['a', 'b', 'c']",
      starter: `function promiseAll(items) {
  return new Promise((resolve, reject) => {
    const results = [];
    if (items.length === 0) return resolve(results);
    items.forEach((item) => {
      Promise.resolve(item).then((value) => {
        results.push(value); // bug: completion order, not input order
        if (results.length === items.length) resolve(results);
      }, reject);
    });
  });
}
`,
      hints: [
        "Store each value at its index and keep a separate `remaining` counter.",
        "Wrap every item with `Promise.resolve(item)` and pass `reject` as the rejection handler.",
        "If `items.length === 0`, resolve immediately.",
      ],
      tests: [
        { description: "keeps input order", call: "promiseAll([new Promise((r) => setTimeout(r, 20, 'a')), 'b', Promise.resolve('c')])", expected: ["a", "b", "c"] },
        { description: "rejects with first rejection", call: "promiseAll([new Promise((_, j) => setTimeout(j, 20, new Error('slow fail'))), Promise.reject(new Error('fast fail'))]).catch((e) => e.message)", expected: "fast fail" },
        { description: "empty array", call: "promiseAll([])", expected: [] },
        { description: "out-of-order completion", call: "promiseAll([3, 2, 1].map((n) => new Promise((r) => setTimeout(r, n * 5, n))))", expected: [3, 2, 1], hidden: true },
      ],
      solution: `function promiseAll(items) {
  return new Promise((resolve, reject) => {
    const results = new Array(items.length);
    let remaining = items.length;
    if (remaining === 0) return resolve(results);
    items.forEach((item, index) => {
      Promise.resolve(item).then((value) => {
        results[index] = value;
        remaining--;
        if (remaining === 0) resolve(results);
      }, reject);
    });
  });
}`,
      explanation: "Writing by index preserves order; a counter detects completion correctly even when a later index finishes first (array length would jump). Passing `reject` directly means the first rejection settles the outer promise; later rejections call `reject` again and are ignored because a promise settles once.",
    },
    {
      kind: "code",
      id: "map-limit",
      title: "Concurrency-limited map (promise pool)",
      difficulty: "expert",
      language: "javascript",
      prompt: "Write `mapLimit(items, limit, fn)` that calls the async `fn(item, index)` for every item with **at most `limit` calls in flight**, and resolves to the results in input order. If any call rejects, the returned promise rejects with that error (no new calls should start after a failure).",
      requirements: ["Never exceed `limit` concurrent calls", "Start a new call as soon as one finishes", "Results in input order", "Reject on the first failure"],
      input: "mapLimit([1, 2, 3, 4], 2, async (n) => n * 10)",
      expectedOutput: "[10, 20, 30, 40]",
      starter: `async function mapLimit(items, limit, fn) {
  return Promise.all(items.map((item, i) => fn(item, i)));
}
`,
      hints: [
        "Keep a shared `next` index. Write an async `worker()` that loops: take `i = next++`, stop if `i >= items.length`, else `results[i] = await fn(items[i], i)`.",
        "Start `Math.min(limit, items.length)` workers and `await Promise.all(workers)`.",
        "A rejection inside a worker rejects its promise, so `Promise.all(workers)` rejects; set a `failed` flag so other workers stop taking new items.",
      ],
      tests: [
        { description: "maps in input order", call: "mapLimit([1, 2, 3, 4], 2, async (n) => n * 10)", expected: [10, 20, 30, 40] },
        { description: "never exceeds the limit", call: "(async () => { let active = 0, peak = 0; await mapLimit([5, 1, 3, 2, 4, 1], 2, async (ms) => { active++; peak = Math.max(peak, active); await new Promise((r) => setTimeout(r, ms)); active--; }); return peak; })()", expected: 2 },
        { description: "uses the full limit", call: "(async () => { let active = 0, peak = 0; await mapLimit([3, 3, 3, 3], 3, async (ms) => { active++; peak = Math.max(peak, active); await new Promise((r) => setTimeout(r, ms)); active--; }); return peak; })()", expected: 3 },
        { description: "rejects on failure", call: "mapLimit([1, 2, 3], 2, async (n) => { if (n === 2) throw new Error('item 2 failed'); return n; }).catch((e) => e.message)", expected: "item 2 failed" },
        { description: "empty input", call: "mapLimit([], 3, async (x) => x)", expected: [], hidden: true },
      ],
      solution: `async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  let failed = false;

  async function worker() {
    while (!failed && next < items.length) {
      const i = next++;
      try {
        results[i] = await fn(items[i], i);
      } catch (err) {
        failed = true;
        throw err;
      }
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, worker);
  await Promise.all(workers);
  return results;
}`,
      explanation: "Each worker processes one item at a time, so the number of workers is the concurrency cap. Because JavaScript is single-threaded, `const i = next++` is atomic: two workers can never take the same index. When an item finishes, that worker immediately takes the next one, keeping the pool full. A failure sets `failed` so no new items start, and rejects the overall `Promise.all`.",
    },
  ],

  quiz: [
    {
      id: "q-all-order",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is logged?",
      code: { language: "javascript", code: `const d = (ms, v) => new Promise((r) => setTimeout(r, ms, v));\nPromise.all([d(30, "a"), d(10, "b"), "c"]).then(console.log);` },
      options: ["[ 'b', 'c', 'a' ]", "[ 'a', 'b', 'c' ]", "[ 'c', 'b', 'a' ]", "It rejects because 'c' is not a promise"],
      answer: 1,
      explanation: "Results are in input order regardless of completion order, and plain values are treated as already fulfilled.",
    },
    {
      id: "q-race-reject",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this log?",
      code: { language: "javascript", code: `Promise.race([\n  new Promise((_, reject) => setTimeout(reject, 5, new Error("fail"))),\n  new Promise((resolve) => setTimeout(resolve, 10, "ok")),\n]).then((v) => console.log("value", v), (e) => console.log("error", e.message));` },
      options: ["value ok", "error fail", "Nothing", "value ok, then error fail"],
      answer: 1,
      optionNotes: ["That would be Promise.any.", null, "race always settles if any input settles.", "A promise settles once."],
      explanation: "`race` adopts the first input to settle, including rejections. The rejection happens at 5ms, before the fulfilment at 10ms.",
    },
    {
      id: "q-which-combinator",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You send push notifications to 500 devices and need a report of which ones failed. Which combinator fits?",
      options: ["Promise.all", "Promise.allSettled", "Promise.race", "Promise.any"],
      answer: 1,
      explanation: "You need every outcome, success or failure. `allSettled` never short-circuits and reports each status in input order.",
    },
    {
      id: "q-any-empty",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "`Promise.any([])` stays pending forever.",
      answer: false,
      explanation: "`Promise.any([])` rejects immediately with an AggregateError (there is nothing that could fulfil). It is `Promise.race([])` that stays pending forever.",
    },
    {
      id: "q-cancel",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "`Promise.all([a(), b(), c()])` rejects because `b()` failed. Which statements are true? (Select all that apply)",
      options: ["a() and c() keep running", "a() and c() are cancelled automatically", "Their eventual results are ignored by Promise.all", "Their later rejections cause unhandled-rejection errors"],
      answers: [0, 2],
      explanation: "Promises cannot be cancelled by the combinator; the other operations continue and their outcomes are ignored. Promise.all attached handlers to them, so later rejections are handled, not reported as unhandled.",
    },
    {
      id: "q-aggregate",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "When every input to `Promise.any` rejects, it rejects with an instance of which error class?",
      accepted: ["AggregateError"],
      explanation: "`AggregateError` has an `errors` array holding every rejection reason in input order.",
    },
  ],

  recap: [
    "Start independent work first, then await it together: latency becomes the max, not the sum.",
    "all: every value or first rejection. allSettled: every outcome, never rejects.",
    "race: first to settle (good for timeouts). any: first to fulfil, AggregateError if all fail.",
    "Combinators observe; they never cancel. Use AbortSignal for real cancellation.",
    "Clear timeout timers in finally; cap concurrency for large batches with a pool.",
  ],

  flashcards: [
    { id: "fc-all", kind: "definition", front: "Promise.all", back: "Fulfils with values in input order when all fulfil; rejects with the first rejection." },
    { id: "fc-allsettled", kind: "definition", front: "Promise.allSettled result shape", back: "`[{ status: 'fulfilled', value } | { status: 'rejected', reason }]`, never rejects." },
    { id: "fc-race-any", kind: "concept", front: "race vs any", back: "race: first to *settle* (even rejection). any: first to *fulfil*; AggregateError if all reject." },
    { id: "fc-no-cancel", kind: "mistake", front: "Does Promise.race cancel the losers?", back: "No. They keep running. Use AbortController to cancel the underlying work." },
    { id: "fc-pool", kind: "interview", front: "How does a promise pool cap concurrency?", back: "Start N async workers that each loop taking the next index from a shared counter until the list is exhausted." },
  ],

  references: [
    { label: "MDN: Promise.all()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all" },
    { label: "MDN: Promise.allSettled()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/allSettled" },
    { label: "MDN: Promise.race()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/race" },
    { label: "MDN: Promise.any()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/any" },
    { label: "MDN: AggregateError", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/AggregateError" },
  ],
};

export default promiseCombinators;
