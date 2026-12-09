import type { Lesson } from "@/types/content";

const asyncDashboard: Lesson = {
  slug: "project-async-dashboard",
  title: "Project: Advanced Asynchronous Dashboard",
  level: "expert",
  minutes: 100,
  summary: "Build a live operations dashboard: widgets load through a concurrency-limited pool, partial failures degrade gracefully, a stale-while-revalidate cache keeps it instant, superseded refreshes are cancelled and data is polled responsibly.",
  objectives: [
    "Run many asynchronous jobs with a concurrency limit while preserving result order",
    "Handle partial failure with allSettled-style results instead of all-or-nothing loading",
    "Implement a stale-while-revalidate cache with request de-duplication",
    "Cancel superseded refreshes with AbortController and ignore their results",
    "Poll with recursive setTimeout, backoff on errors and pause when the page is hidden",
  ],
  keyConcepts: ["Concurrency limit", "Promise pool", "Promise.allSettled", "Partial failure", "Stale-while-revalidate", "Request de-duplication", "Cancellation", "Generations", "Polling", "Page Visibility"],

  what: `The capstone of the async projects: an operations dashboard with eight widgets (orders today, revenue chart, error rate, queue depth, top products, …). Each widget has its own endpoint with its own latency and failure rate.

Requirements:

- Load all widgets, but **at most 3 requests at a time** (the API gateway rate-limits each browser).
- One failing widget shows an error card with *Retry*; the others still render.
- Revisiting the dashboard is instant: cached data shows immediately and refreshes in the background (**stale-while-revalidate**). Two widgets that need the same data share one request.
- Clicking *Refresh* while a refresh is running **cancels** the old one; its late results never overwrite newer data.
- Data refreshes automatically every 30 s, backs off when the API is failing and pauses while the tab is hidden.

This lesson combines everything from Module 11 (promises, combinators, async/await, the event loop) with the API client from the previous project.`,

  why: `Dashboards are where naive async code falls apart at scale:

- \`Promise.all(widgets.map(load))\` fires every request at once (tripping rate limits) and **rejects entirely** if one widget fails, blanking the whole page.
- Showing a spinner on every visit makes the app feel slow even though yesterday's numbers would be useful immediately.
- Rapid refresh clicks create overlapping request waves whose responses interleave, producing a mix of old and new numbers.
- \`setInterval(refresh, 30000)\` keeps hammering a failing backend, stacks up requests when responses are slower than the interval, and burns battery in background tabs.

The patterns here are the ones libraries like TanStack Query and SWR implement internally; building them yourself makes those libraries' options (\`staleTime\`, \`dedupingInterval\`, \`refetchInterval\`, \`signal\`) obvious.`,

  how: `\`\`\`text
 poller (recursive setTimeout, paused when hidden, backoff on failure)
   └─► dashboard.refresh()                     ── aborts previous refresh's AbortController
          └─► promisePool(widgets, limit 3)    ── at most 3 loaders in flight, results in widget order
                 └─► widget.load(signal)
                        └─► swrCache.get(key, fetcher)  ── fresh: cached value, no request
                                                          stale: cached value now + background revalidation
                                                          miss: one shared in-flight request per key
          └─► results: [{ id, status: "fulfilled", value } | { id, status: "rejected", error }]
          └─► if this refresh was superseded → return null (render nothing)
\`\`\`

Each layer is a small, pure-ish async utility with injected dependencies (clock, transport, timers), so every timing rule can be unit-tested deterministically.`,

  subtopics: [
    {
      title: "Step 1: A concurrency-limited pool",
      body: `Start *k* "workers" that each repeatedly take the next task index from a shared counter until none are left, and wait for all workers with \`Promise.all\`. Because JavaScript is single-threaded, \`const i = next++\` is atomic: no two workers can take the same index. Writing results to \`results[i]\` preserves input order regardless of completion order. Wrap each task in \`try/catch\` so one failure does not stop the worker.`,
      code: {
        language: "javascript",
        code: `async function worker() {
  while (next < tasks.length) {
    const i = next++;
    try { results[i] = { status: "fulfilled", value: await tasks[i]() }; }
    catch (reason) { results[i] = { status: "rejected", reason }; }
  }
}`,
      },
    },
    {
      title: "Step 2: Partial failure",
      body: `\`Promise.all\` is all-or-nothing: the first rejection rejects the aggregate (the other promises keep running, their results are just lost). For independent widgets, use \`Promise.allSettled\` semantics: every widget yields \`{ status: "fulfilled", value }\` or \`{ status: "rejected", reason }\`, and the UI renders a card per result. Keep error information serialisable (\`error.message\`, a status code) so it can be rendered and logged.`,
    },
    {
      title: "Step 3: Stale-while-revalidate cache",
      body: `Each cache entry stores \`{ value, time }\`. On \`get(key, fetcher)\`:

- **fresh** (\`now - time < ttl\`): return the value, no request;
- **stale**: return the value immediately *and* start a background revalidation that updates the entry when it succeeds (failures keep the stale value);
- **miss**: await the fetch.

Store in-flight promises in a second \`Map\` so concurrent requests for the same key share one network call (**de-duplication**), and delete them in \`finally\` so a failed fetch can be retried. Inject \`now\` so tests can move time.`,
    },
    {
      title: "Step 4: Cancelling superseded refreshes",
      body: `Each \`refresh()\` creates an \`AbortController\` and aborts the previous one. Loaders receive the signal (and pass it to \`fetch\`), so in-flight requests stop and queued widgets are not started. Even so, a result can arrive in the same tick as the abort, so the refresh checks \`signal.aborted\` before returning and returns \`null\` when superseded: abort saves work, the check guarantees correctness.`,
    },
    {
      title: "Step 5: Responsible polling",
      body: `Use **recursive \`setTimeout\`**: schedule the next poll only after the current one finishes. Unlike \`setInterval\`, polls can never overlap, and the delay can change per iteration: back off exponentially after failures (capped), reset after success. Listen to \`visibilitychange\` and stop polling while \`document.hidden\` is true, then refresh immediately when the tab becomes visible again. Browsers also throttle timers in background tabs (to roughly once per second, and more aggressively after a while), so polling in hidden tabs is unreliable anyway.`,
    },
  ],

  syntax: {
    body: "The utilities you build:",
    code: {
      language: "javascript",
      code: `await promisePool(taskFns, limit)          // → [{ status, value } | { status, reason }] in input order
const cache = createSwrCache({ ttlMs: 30_000, now: Date.now });
await cache.get("orders/today", () => api.get("/orders/today"));
const dashboard = createDashboard(widgets, { concurrency: 3 });
await dashboard.refresh();                  // → results, or null if superseded
const stop = startPolling(() => dashboard.refresh(), { intervalMs: 30_000, maxBackoffMs: 300_000 });`,
    },
  },

  examples: [
    {
      id: "dash-pool",
      title: "A promise pool with a visible timeline",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function promisePool(tasks, limit) {
  const results = new Array(tasks.length);
  let next = 0;
  async function worker() {
    while (next < tasks.length) {
      const i = next++;
      try {
        results[i] = { status: "fulfilled", value: await tasks[i]() };
      } catch (reason) {
        results[i] = { status: "rejected", reason };
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));
  return results;
}

const job = (name, ms) => async () => {
  console.log("start", name);
  await sleep(ms);
  console.log("  end", name);
  return name;
};

const results = await promisePool([job("A", 60), job("B", 10), job("C", 10), job("D", 25)], 2);
console.log(results.map((r) => r.value));`,
      expectedOutput: `start A
start B
  end B
start C
  end C
start D
  end D
  end A
[ 'A', 'B', 'C', 'D' ]`,
      explanation: "Two workers start A and B. When B finishes, its worker immediately takes C, then D (which finishes at about 45 ms); A keeps the other worker busy until 60 ms, so it ends last. At no point are more than two jobs running, yet results come back in input order because each is stored at its own index. This is the same shape as libraries like `p-limit`.",
    },
    {
      id: "dash-settled",
      title: "Partial failure: all versus allSettled",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const widgets = {
  orders: async () => 128,
  revenue: async () => { throw new Error("503 from /revenue"); },
  errors: async () => 0.4,
};

try {
  await Promise.all(Object.values(widgets).map((load) => load()));
} catch (e) {
  console.log("Promise.all → whole dashboard failed:", e.message);
}

const names = Object.keys(widgets);
const settled = await Promise.allSettled(Object.values(widgets).map((load) => load()));
settled.forEach((r, i) => {
  console.log(names[i].padEnd(8), r.status === "fulfilled" ? "value " + r.value : "error card: " + r.reason.message);
});`,
      expectedOutput: `Promise.all → whole dashboard failed: 503 from /revenue
orders   value 128
revenue  error card: 503 from /revenue
errors   value 0.4`,
      explanation: "With `Promise.all`, one failing widget discards the two successful results. `Promise.allSettled` never rejects; it reports each outcome, so the UI can render two data cards and one error card with a retry button.",
    },
    {
      id: "dash-swr",
      title: "Stale-while-revalidate with a fake clock",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function createSwrCache({ ttlMs, now }) {
  const entries = new Map();
  const inflight = new Map();

  function revalidate(key, fetcher) {
    if (inflight.has(key)) return inflight.get(key);
    const p = new Promise((resolve) => resolve(fetcher()))
      .then((value) => {
        entries.set(key, { value, time: now() });
        return value;
      })
      .finally(() => inflight.delete(key));
    inflight.set(key, p);
    return p;
  }

  return {
    async get(key, fetcher) {
      const entry = entries.get(key);
      if (!entry) return revalidate(key, fetcher);
      if (now() - entry.time >= ttlMs) revalidate(key, fetcher).catch(() => {}); // background
      return entry.value;
    },
  };
}

let clock = 0;
let version = 0;
const fetchOrders = async () => {
  version++;
  console.log("  network request #" + version);
  return "orders v" + version;
};
const cache = createSwrCache({ ttlMs: 1000, now: () => clock });

console.log(await cache.get("orders", fetchOrders));          // miss
clock = 500;
console.log(await cache.get("orders", fetchOrders));          // fresh
clock = 1500;
console.log(await cache.get("orders", fetchOrders));          // stale: old value now, refresh in background
await new Promise((r) => setTimeout(r, 0));
console.log(await cache.get("orders", fetchOrders));          // fresh again, new value`,
      expectedOutput: `  network request #1
orders v1
orders v1
  network request #2
orders v1
orders v2`,
      explanation: "The second call is within the TTL, so no request is made. The third call is stale: the user instantly sees v1 while request #2 runs in the background; once it resolves, the cache holds v2 with a new timestamp. The fake clock (`now`) makes the time-based logic testable without waiting. The background promise has a `.catch` so a failed revalidation never becomes an unhandled rejection.",
    },
    {
      id: "dash-cancel",
      title: "Cancelling a superseded refresh",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function loadWidget(name, ms, signal) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => resolve(name + " data"), ms);
    signal.addEventListener("abort", () => {
      clearTimeout(t);
      console.log("  aborted", name);
      reject(signal.reason);
    }, { once: true });
  });
}

let current = null;
async function refresh(label) {
  current?.abort(new DOMException("Superseded by " + label, "AbortError"));
  const controller = (current = new AbortController());
  const results = await Promise.allSettled([
    loadWidget(label + ":orders", 30, controller.signal),
    loadWidget(label + ":revenue", 40, controller.signal),
  ]);
  if (controller.signal.aborted) return null;     // superseded: never render
  return results.map((r) => r.value);
}

const first = refresh("r1");
await new Promise((r) => setTimeout(r, 10));      // user clicks Refresh again 10 ms later
const second = refresh("r2");
console.log("r1 →", await first);
console.log("r2 →", await second);`,
      expectedOutput: `  aborted r1:orders
  aborted r1:revenue
r1 → null
r2 → [ 'r2:orders data', 'r2:revenue data' ]`,
      explanation: "The second refresh aborts the first controller, so both of r1's loaders stop immediately (with real `fetch`, the network requests are cancelled). The first refresh then sees `signal.aborted` and returns `null` instead of results, so the UI only ever renders r2. Aborting saves bandwidth; the `aborted` check is what guarantees correctness.",
    },
    {
      id: "dash-poll",
      title: "Polling with recursive setTimeout and error backoff",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function startPolling(task, { intervalMs, maxBackoffMs, onResult }) {
  let timer = null;
  let stopped = false;
  let failures = 0;

  async function tick() {
    try {
      onResult(await task());
      failures = 0;
    } catch (err) {
      failures++;
      onResult("failed: " + err.message);
    }
    if (stopped) return;
    const delay = failures === 0 ? intervalMs : Math.min(maxBackoffMs, intervalMs * 2 ** failures);
    onResult("next poll in " + delay + " ms");
    timer = setTimeout(tick, delay);                 // schedule only after the previous poll finished
  }

  tick();
  return () => { stopped = true; clearTimeout(timer); };
}

let n = 0;
const flaky = async () => {
  n++;
  if (n === 2 || n === 3) throw new Error("503");
  return "poll " + n + " ok";
};

let stop;
await new Promise((resolve) => {
  stop = startPolling(flaky, {
    intervalMs: 5,
    maxBackoffMs: 15,
    onResult: (msg) => {
      console.log(msg);
      if (msg === "poll 6 ok") { stop(); resolve(); } // stop after six polls
    },
  });
});`,
      expectedOutput: `poll 1 ok
next poll in 5 ms
failed: 503
next poll in 10 ms
failed: 503
next poll in 15 ms
poll 4 ok
next poll in 5 ms
poll 5 ok
next poll in 5 ms
poll 6 ok`,
      explanation: "Each poll schedules the next only after it completes, so slow responses can never stack up. Consecutive failures double the delay up to the cap, and the first success resets it. The returned `stop` function clears the pending timer, which is also what you call from a `visibilitychange` handler when the tab is hidden.",
    },
    {
      id: "dash-dom",
      title: "Real-world: wiring the dashboard",
      level: "real-world",
      language: "javascript",
      code: `import { createDashboard, startPolling } from "./dashboard-core.js";
import { widgets } from "./widgets.js"; // [{ id, title, load(signal) }] using the API client + SWR cache

const dashboard = createDashboard(widgets, { concurrency: 3 });
const grid = document.querySelector("#grid");

async function refreshAndRender() {
  grid.setAttribute("aria-busy", "true");
  const results = await dashboard.refresh();
  if (results === null) return;                 // superseded by a newer refresh
  grid.removeAttribute("aria-busy");
  for (const r of results) {
    const card = grid.querySelector('[data-widget="' + r.id + '"]');
    card.classList.toggle("error", r.status === "rejected");
    card.querySelector(".body").textContent = r.status === "fulfilled" ? format(r.id, r.value) : r.error;
  }
}

let stop = startPolling(refreshAndRender, { intervalMs: 30_000, maxBackoffMs: 300_000, onResult() {} });

document.addEventListener("visibilitychange", () => {
  if (document.hidden) stop();
  else stop = startPolling(refreshAndRender, { intervalMs: 30_000, maxBackoffMs: 300_000, onResult() {} }); // refreshes immediately
});
document.querySelector("#refresh").addEventListener("click", refreshAndRender);`,
      explanation: "Browser-only code. Observable behaviour in DevTools: on load at most three widget requests are pending at once; a widget whose endpoint returns 500 shows its error card while the rest render; clicking Refresh twice quickly shows the first wave as *(canceled)* in the Network panel; switching to another tab stops requests, and returning triggers an immediate refresh followed by the regular 30 s cadence.",
    },
  ],

  internals: `### Why the pool needs no locks

All workers run on one thread and only interleave at \`await\` points. \`const i = next++\` executes completely before any other worker can run, so two workers can never claim the same index. This is the cooperative-concurrency model of the event loop: race conditions exist **between awaits**, never inside a synchronous block.

### What abort really stops

Aborting a signal stops work that *listens* to it (\`fetch\`, streams, your own loaders). Promises themselves cannot be cancelled: a plain \`await somePromise\` still resumes when that promise settles. This is why the dashboard both aborts (to stop network work and skip queued widgets) and checks \`signal.aborted\` before using results (for work that completed anyway).

### allSettled, microtasks and ordering

\`Promise.allSettled\` attaches a reaction to every input; each settlement queues a microtask that records the outcome, and the aggregate resolves after the last one. Results are positional, not chronological, exactly like our pool.

### SWR in libraries

TanStack Query separates \`staleTime\` (how long data is fresh) from \`gcTime\` (how long unused data stays in memory), dedupes by query key, passes an \`AbortSignal\` to query functions and refetches on window focus and reconnect. The HTTP header \`Cache-Control: max-age=30, stale-while-revalidate=300\` asks browsers and CDNs to apply the same policy at the HTTP cache layer.

### Timers in background tabs

Browsers throttle \`setTimeout\`/\`setInterval\` in hidden tabs (minimum ~1 s, and Chrome's intensive throttling batches timers to once per minute after five minutes hidden). Polling that relies on precise intervals in the background is unreliable; pausing on \`visibilitychange\` and refreshing on return is both kinder and more predictable.`,

  mistakes: [
    {
      title: "Promise.all for independent widgets",
      explanation: "A single failing endpoint rejects the aggregate and the whole dashboard shows an error, even though most data loaded.",
      wrong: { language: "javascript", code: `const data = await Promise.all(widgets.map((w) => w.load()));` },
      right: { language: "javascript", code: `const results = await promisePool(widgets.map((w) => () => w.load(signal)), 3); // allSettled-style` },
    },
    {
      title: "Unbounded parallelism",
      explanation: "Firing 50 requests at once trips rate limits, saturates the browser's per-origin connection limit (6 for HTTP/1.1) and delays the important requests. Use a concurrency limit.",
    },
    {
      title: "Polling with setInterval",
      explanation: "If a request takes longer than the interval, requests pile up; there is no natural place for backoff; and it keeps running in hidden tabs.",
      wrong: { language: "javascript", code: `setInterval(refresh, 30_000);` },
      right: { language: "javascript", code: `async function tick() { await refresh().catch(report); timer = setTimeout(tick, nextDelay()); }` },
    },
    {
      title: "Background revalidation without a catch",
      explanation: "A fire-and-forget `revalidate(key)` whose promise rejects produces an unhandled rejection (a console error in browsers; in Node.js the process crashes by default). Attach `.catch` to every promise you do not await.",
    },
    {
      title: "Trusting abort alone",
      explanation: "A response can resolve in the same tick the user clicks refresh. Without checking `signal.aborted` (or a generation number) before rendering, stale data can still slip through.",
    },
  ],

  bestPractices: [
    "Bound concurrency for fan-out requests and keep results positional.",
    "Use allSettled semantics for independent units and render per-unit error states with retry.",
    "Serve cached data immediately and revalidate in the background; de-duplicate in-flight requests by key.",
    "Give every refresh an `AbortController`, abort the previous one and verify `signal.aborted` before rendering.",
    "Poll with recursive `setTimeout`, back off on failure, and pause while the page is hidden.",
    "Inject clocks, timers and transports so every timing rule has a deterministic unit test.",
  ],

  interview: [
    {
      question: "How would you limit concurrency when processing 1,000 async tasks?",
      answer: "Create a pool: start k workers that each loop, taking the next index from a shared counter (safe because JavaScript runs to completion between awaits) and awaiting that task, storing the outcome at its index. Await all workers with `Promise.all`. Catch per task so failures do not stop a worker. Libraries like `p-limit` implement the same idea with a queue.",
      level: "advanced",
    },
    {
      question: "What is stale-while-revalidate?",
      answer: "A caching strategy where stale data is returned immediately while a background request fetches fresh data and updates the cache. It optimises perceived latency while keeping data eventually fresh. It exists as an HTTP `Cache-Control` extension and as the core strategy of SWR and TanStack Query, usually combined with request de-duplication.",
      level: "intermediate",
    },
    {
      question: "Why is recursive setTimeout preferred over setInterval for polling?",
      answer: "The next poll is scheduled only after the previous one finished, so requests never overlap or pile up when the server is slow; each iteration can choose its delay (backoff on errors, reset on success); and stopping is a single `clearTimeout`. `setInterval` fires regardless of whether the last request completed.",
      level: "intermediate",
    },
    {
      question: "Can you cancel a promise in JavaScript?",
      answer: "No; a promise is just a placeholder for a result. You cancel the *work* behind it, cooperatively, with an `AbortSignal` that the work (fetch, streams, your own functions) listens to, usually causing the promise to reject with an `AbortError`. Code awaiting a promise that was not wired to a signal must check whether the result is still wanted.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "dash-ex-pool",
      title: "Promise pool with allSettled results",
      difficulty: "medium",
      language: "javascript",
      prompt: "Implement `promisePool(tasks, limit)` where `tasks` is an array of functions that return promises (or throw). Run at most `limit` tasks at a time and resolve to an array, **in input order**, of `{ status: \"fulfilled\", value }` or `{ status: \"rejected\", reason }`. The returned promise must never reject. An empty array resolves to `[]`.",
      requirements: ["Never more than `limit` tasks running", "Results in input order", "Failures (including synchronous throws) become rejected entries", "Never rejects"],
      input: "promisePool([() => Promise.resolve(1), () => Promise.reject(new Error(\"x\"))], 2)",
      expectedOutput: "[{ status: 'fulfilled', value: 1 }, { status: 'rejected', reason: Error: x }]",
      starter: `async function promisePool(tasks, limit) {
  const values = await Promise.all(tasks.map((task) => task()));
  return values.map((value) => ({ status: "fulfilled", value }));
}
`,
      hints: [
        "Keep `let next = 0` and `const results = new Array(tasks.length)`.",
        "Write an async `worker` that loops while `next < tasks.length`, taking `const i = next++`.",
        "Start `Math.min(limit, tasks.length)` workers and `await Promise.all(workers)`.",
      ],
      tests: [
        { description: "values in input order", call: `promisePool([async () => 1, async () => 2, async () => 3], 2).then((r) => r.map((x) => x.value))`, expected: [1, 2, 3] },
        { description: "concurrency is limited and order preserved", call: `(async () => { let active = 0, max = 0; const task = (v, ms) => async () => { active++; max = Math.max(max, active); await new Promise((r) => setTimeout(r, ms)); active--; return v; }; const r = await promisePool([task(1, 20), task(2, 5), task(3, 10), task(4, 5), task(5, 5)], 2); return [r.map((x) => x.value), max]; })()`, expected: [[1, 2, 3, 4, 5], 2] },
        { description: "failures become rejected entries", call: `promisePool([async () => "ok", async () => { throw new Error("boom"); }, async () => "also ok"], 3).then((r) => r.map((x) => (x.status === "fulfilled" ? x.value : "rejected:" + x.reason.message)))`, expected: ["ok", "rejected:boom", "also ok"] },
        { description: "empty input", call: `promisePool([], 3)`, expected: [] },
        { description: "synchronous throw is captured", call: `promisePool([() => { throw new Error("sync"); }, async () => 2], 1).then((r) => [r[0].status, r[0].reason.message, r[1].value])`, expected: ["rejected", "sync", 2], hidden: true },
        { description: "limit larger than task count", call: `(async () => { let started = 0; const r = await promisePool([async () => { started++; return "a"; }], 10); return [r.length, started]; })()`, expected: [1, 1], hidden: true },
      ],
      solution: `async function promisePool(tasks, limit) {
  const results = new Array(tasks.length);
  let next = 0;

  async function worker() {
    while (next < tasks.length) {
      const i = next++;
      try {
        results[i] = { status: "fulfilled", value: await tasks[i]() };
      } catch (reason) {
        results[i] = { status: "rejected", reason };
      }
    }
  }

  const workers = Array.from({ length: Math.min(limit, tasks.length) }, () => worker());
  await Promise.all(workers);
  return results;
}`,
      explanation: "Each worker claims an index synchronously (`next++` cannot interleave with another worker), awaits that task, then claims the next, so exactly `limit` tasks are in flight until the queue drains. Calling `tasks[i]()` inside `try` catches synchronous throws as well as rejections. Workers never reject, so `Promise.all(workers)` never rejects either.",
    },
    {
      kind: "code",
      id: "dash-ex-swr",
      title: "Stale-while-revalidate cache with de-duplication",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`createSwrCache({ ttlMs, now })\` returning \`{ get(key, fetcher) }\` (\`now()\` returns the current time in ms; \`fetcher()\` returns a promise):

- **Miss**: call \`fetcher\`, cache \`{ value, time: now() }\` on success and resolve with the value. On failure reject and cache nothing.
- **Fresh** (\`now() - time < ttlMs\`): resolve with the cached value without calling \`fetcher\`.
- **Stale**: resolve immediately with the cached value and start a background revalidation that updates the entry on success. A failed revalidation keeps the old value and must **not** cause an unhandled rejection.
- **De-duplication**: while a fetch for a key is in flight, further misses/revalidations for that key reuse it instead of calling \`fetcher\` again. After it settles (success or failure), the next need triggers a new fetch.`,
      requirements: ["Fresh, stale and miss behaviour", "One in-flight request per key", "Failures are not cached", "Background failures are caught"],
      input: "see tests",
      expectedOutput: "[1, 1, 2, 2]",
      starter: `function createSwrCache({ ttlMs, now }) {
  return {
    get(key, fetcher) {
      return fetcher();
    },
  };
}
`,
      hints: [
        "Use two Maps: `entries` (key → { value, time }) and `inflight` (key → promise).",
        "Write `revalidate(key, fetcher)` that returns the in-flight promise if present, otherwise starts one, stores the result on success and deletes itself from `inflight` in `finally`.",
        "For a stale hit, call `revalidate(...).catch(() => {})` and return the cached value.",
      ],
      tests: [
        { description: "miss, then fresh hit", call: `(async () => { let t = 0, calls = 0; const cache = createSwrCache({ ttlMs: 100, now: () => t }); const f = async () => ++calls; const a = await cache.get("k", f); t = 50; const b = await cache.get("k", f); return [a, b, calls]; })()`, expected: [1, 1, 1] },
        { description: "stale returns old value and revalidates", call: `(async () => { let t = 0, calls = 0; const cache = createSwrCache({ ttlMs: 100, now: () => t }); const f = async () => ++calls; const a = await cache.get("k", f); t = 150; const b = await cache.get("k", f); await new Promise((r) => setTimeout(r, 0)); const c = await cache.get("k", f); return [a, b, c, calls]; })()`, expected: [1, 1, 2, 2] },
        { description: "concurrent misses share one request", call: `(async () => { let calls = 0; const cache = createSwrCache({ ttlMs: 100, now: () => 0 }); const f = () => new Promise((r) => setTimeout(() => r(++calls), 10)); const [x, y] = await Promise.all([cache.get("k", f), cache.get("k", f)]); return [x, y, calls]; })()`, expected: [1, 1, 1] },
        { description: "failed miss rejects and is not cached", call: `(async () => { let n = 0; const cache = createSwrCache({ ttlMs: 100, now: () => 0 }); const f = async () => { n++; if (n === 1) throw new Error("down"); return "ok"; }; const first = await cache.get("k", f).then(() => "resolved", (e) => e.message); const second = await cache.get("k", f); return [first, second, n]; })()`, expected: ["down", "ok", 2] },
        { description: "failed revalidation keeps stale value", call: `(async () => { let t = 0, n = 0; const cache = createSwrCache({ ttlMs: 100, now: () => t }); const f = async () => { n++; if (n > 1) throw new Error("down"); return "v1"; }; await cache.get("k", f); t = 200; const b = await cache.get("k", f); await new Promise((r) => setTimeout(r, 0)); t = 201; const c = await cache.get("k", f); await new Promise((r) => setTimeout(r, 0)); return [b, c, n]; })()`, expected: ["v1", "v1", 3], hidden: true },
        { description: "keys are independent", call: `(async () => { let calls = 0; const cache = createSwrCache({ ttlMs: 100, now: () => 0 }); const a = await cache.get("a", async () => (calls++, "A")); const b = await cache.get("b", async () => (calls++, "B")); return [a, b, calls]; })()`, expected: ["A", "B", 2], hidden: true },
      ],
      solution: `function createSwrCache({ ttlMs, now }) {
  const entries = new Map();
  const inflight = new Map();

  function revalidate(key, fetcher) {
    if (inflight.has(key)) return inflight.get(key);
    const promise = new Promise((resolve) => resolve(fetcher()))
      .then((value) => {
        entries.set(key, { value, time: now() });
        return value;
      })
      .finally(() => inflight.delete(key));
    inflight.set(key, promise);
    return promise;
  }

  return {
    async get(key, fetcher) {
      const entry = entries.get(key);
      if (!entry) return revalidate(key, fetcher);
      if (now() - entry.time >= ttlMs) {
        revalidate(key, fetcher).catch(() => {}); // keep serving stale data if this fails
      }
      return entry.value;
    },
  };
}`,
      explanation: "`revalidate` is the single place that talks to the fetcher, so de-duplication covers both misses and background refreshes. `new Promise((resolve) => resolve(fetcher()))` calls the fetcher synchronously and turns a synchronous throw into a rejection. The entry is only written on success, so failures are never cached, and `finally` clears the in-flight slot either way. The background path attaches a `catch`, while the miss path returns the promise to the caller, who handles the rejection.",
    },
    {
      kind: "code",
      id: "dash-ex-refresh",
      title: "Dashboard refresh with concurrency and cancellation",
      difficulty: "expert",
      language: "javascript",
      prompt: `Implement \`createDashboard(widgets, { concurrency = 2 } = {})\` returning \`{ refresh() }\`. Each widget is \`{ id, load(signal) }\` where \`load\` returns a promise.

\`refresh()\`:
- aborts the previous refresh's \`AbortController\` (if any) and creates a new one;
- runs the widgets' \`load(signal)\` with at most \`concurrency\` in flight, **not starting** further widgets once its signal is aborted;
- resolves to \`[{ id, status: "fulfilled", value } | { id, status: "rejected", error: err.message }]\` in widget order, or to \`null\` if it was superseded (its signal was aborted) by the time it finished;
- never rejects.`,
      requirements: ["Abort previous refresh", "Concurrency limit", "Stop starting widgets after abort", "Return null when superseded", "Per-widget error messages"],
      input: "see tests",
      expectedOutput: "[{ id: 'a', status: 'fulfilled', value: 1 }, …]",
      starter: `function createDashboard(widgets, { concurrency = 2 } = {}) {
  return {
    async refresh() {
      const values = await Promise.all(widgets.map((w) => w.load()));
      return values.map((value, i) => ({ id: widgets[i].id, status: "fulfilled", value }));
    },
  };
}
`,
      hints: [
        "Keep `let current = null` in the closure; in `refresh`, call `current?.abort()` then assign a new controller.",
        "Reuse the promise-pool worker loop, adding `&& !signal.aborted` to the loop condition.",
        "After `await Promise.all(workers)`, return `signal.aborted ? null : results`.",
      ],
      tests: [
        { description: "all widgets succeed", call: `createDashboard([{ id: "a", load: async () => 1 }, { id: "b", load: async () => 2 }]).refresh()`, expected: [{ id: "a", status: "fulfilled", value: 1 }, { id: "b", status: "fulfilled", value: 2 }] },
        { description: "partial failure", call: `createDashboard([{ id: "a", load: async () => 1 }, { id: "b", load: async () => { throw new Error("boom"); } }]).refresh()`, expected: [{ id: "a", status: "fulfilled", value: 1 }, { id: "b", status: "rejected", error: "boom" }] },
        { description: "a new refresh supersedes the old one", call: `(async () => { let aborted = 0; const slow = (v) => (signal) => new Promise((res, rej) => { const t = setTimeout(() => res(v), 20); signal?.addEventListener("abort", () => { clearTimeout(t); aborted++; rej(new Error("aborted")); }); }); const d = createDashboard([{ id: "a", load: slow(1) }, { id: "b", load: slow(2) }], { concurrency: 2 }); const [first, second] = await Promise.all([d.refresh(), d.refresh()]); return [first, second.map((r) => r.value), aborted]; })()`, expected: [null, [1, 2], 2] },
        { description: "concurrency is respected", call: `(async () => { let active = 0, max = 0; const w = (id, ms) => ({ id, load: async () => { active++; max = Math.max(max, active); await new Promise((r) => setTimeout(r, ms)); active--; return id; } }); const r = await createDashboard([w("a", 10), w("b", 5), w("c", 5), w("d", 5), w("e", 5)], { concurrency: 2 }).refresh(); return [r.map((x) => x.value).join(""), max]; })()`, expected: ["abcde", 2] },
        { description: "superseded refresh does not start queued widgets", call: `(async () => { let starts = 0; const w = (id) => ({ id, load: (signal) => { starts++; return new Promise((res, rej) => { const t = setTimeout(() => res(id), 5); signal?.addEventListener("abort", () => { clearTimeout(t); rej(new Error("aborted")); }); }); } }); const d = createDashboard([w("a"), w("b"), w("c"), w("d")], { concurrency: 1 }); const [first, second] = await Promise.all([d.refresh(), d.refresh()]); return [first, second.length, starts]; })()`, expected: [null, 4, 5], hidden: true },
        { description: "a failure does not stop the remaining widgets", call: `createDashboard([{ id: "a", load: async () => { throw new Error("x"); } }, { id: "b", load: async () => "ok" }], { concurrency: 1 }).refresh().then((r) => r.map((x) => x.status))`, expected: ["rejected", "fulfilled"], hidden: true },
      ],
      solution: `function createDashboard(widgets, { concurrency = 2 } = {}) {
  let current = null;

  return {
    async refresh() {
      current?.abort();
      const controller = new AbortController();
      current = controller;
      const { signal } = controller;

      const results = new Array(widgets.length);
      let next = 0;

      async function worker() {
        while (next < widgets.length && !signal.aborted) {
          const i = next++;
          const widget = widgets[i];
          try {
            results[i] = { id: widget.id, status: "fulfilled", value: await widget.load(signal) };
          } catch (err) {
            results[i] = { id: widget.id, status: "rejected", error: err.message };
          }
        }
      }

      await Promise.all(Array.from({ length: Math.min(concurrency, widgets.length) }, () => worker()));
      return signal.aborted ? null : results;
    },
  };
}`,
      explanation: "Each refresh owns its controller; starting a new one aborts the previous, which makes signal-aware loaders reject at once and stops that refresh's workers from claiming more widgets (the `!signal.aborted` loop condition). The final check returns `null` for a superseded refresh even if some of its loaders completed, so callers never render stale results. Per-widget try/catch provides allSettled semantics, and since workers never throw, `refresh` never rejects.",
    },
  ],

  quiz: [
    {
      id: "dash-q-all",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "Eight widgets load with `Promise.all`; the revenue endpoint returns 500. What does the user see?",
      options: ["Seven widgets and one error card", "The whole dashboard in an error state", "Seven widgets and one empty card", "Eight widgets with revenue retried automatically"],
      answer: 1,
      explanation: "`Promise.all` rejects as soon as one input rejects, so the code awaiting it goes to its error path and the seven successful results are discarded. Use allSettled semantics for independent widgets.",
    },
    {
      id: "dash-q-pool",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "With `promisePool([A(30ms), B(10ms), C(10ms)], 2)`, in which order do the tasks *start*?",
      options: ["A, B, C (C starts when B finishes)", "A, B, C (all at once)", "A, C, B", "B, C, A"],
      answer: 0,
      optionNotes: [null, "Only two may run at once.", "Workers take tasks in index order.", "Start order follows index order, not duration."],
      explanation: "Two workers take A and B immediately. B finishes first, and its worker takes C at about 10 ms, while A is still running.",
    },
    {
      id: "dash-q-swr",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "A stale cache entry is requested under stale-while-revalidate. Which statements are true? (Select all that apply)",
      options: ["The stale value is returned immediately", "A background request refreshes the entry", "The caller waits for the fresh value", "If the background request fails, the stale value is kept"],
      answers: [0, 1, 3],
      explanation: "SWR optimises latency: serve stale data now, revalidate in the background, and keep serving stale data if revalidation fails.",
    },
    {
      id: "dash-q-interval",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "With `setInterval(refresh, 1000)` and responses taking 3 seconds, requests can overlap and pile up.",
      answer: true,
      explanation: "`setInterval` fires on schedule regardless of whether the previous async `refresh` finished. Recursive `setTimeout` schedules the next run only after completion.",
    },
    {
      id: "dash-q-cancel",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which property of an `AbortSignal` should a refresh check before rendering its results, to detect that it was superseded?",
      accepted: ["aborted", "signal.aborted"],
      explanation: "`signal.aborted` becomes `true` once `abort()` is called. Checking it guards against results that completed in the same tick as the abort.",
    },
  ],

  recap: [
    "A promise pool = k workers pulling indexes from a shared counter; results stay in input order.",
    "Independent widgets need allSettled semantics so one failure does not blank the page.",
    "SWR: fresh → cached; stale → cached now + background revalidation; miss → fetch; dedupe in-flight by key.",
    "Each refresh owns an AbortController, aborts its predecessor and returns null if superseded.",
    "Poll with recursive setTimeout, back off on failure, pause when hidden, clean up timers.",
  ],

  flashcards: [
    { id: "dash-fc-pool", kind: "concept", front: "Why is `const i = next++` safe across pool workers?", back: "JavaScript runs synchronously between awaits, so no other worker can interleave inside that statement." },
    { id: "dash-fc-swr", kind: "definition", front: "Stale-while-revalidate?", back: "Serve cached (possibly stale) data immediately and refresh it in the background." },
    { id: "dash-fc-poll", kind: "mistake", front: "Why not `setInterval` for polling an API?", back: "Requests can overlap when slow, there is no natural backoff, and it keeps running in hidden tabs." },
    { id: "dash-fc-cancel", kind: "interview", front: "Can a promise be cancelled?", back: "No. You cancel the work cooperatively via an AbortSignal and ignore results that are no longer wanted." },
  ],

  references: [
    { label: "MDN: Promise.allSettled()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/allSettled" },
    { label: "MDN: AbortSignal", url: "https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal" },
    { label: "MDN: Page Visibility API", url: "https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API" },
    { label: "MDN: Cache-Control stale-while-revalidate", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control#stale-while-revalidate" },
    { label: "MDN: setTimeout() — timeouts in inactive tabs", url: "https://developer.mozilla.org/en-US/docs/Web/API/Window/setTimeout#timeouts_in_inactive_tabs" },
  ],
};

export default asyncDashboard;
