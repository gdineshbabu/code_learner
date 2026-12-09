import type { Lesson } from "@/types/content";

const nodejsEventLoop: Lesson = {
  slug: "nodejs-event-loop",
  title: "The Node.js Event Loop: Phases, process.nextTick and setImmediate",
  level: "advanced",
  minutes: 40,
  summary: "Learn how Node.js schedules work with libuv's phases (timers, poll, check, close), where process.nextTick and promise microtasks fit, and how to keep a server's event loop healthy.",
  objectives: [
    "Name the phases of the Node.js event loop and what runs in each",
    "Explain the priority of process.nextTick, promise microtasks, setImmediate and setTimeout",
    "Predict setTimeout vs setImmediate ordering inside and outside I/O callbacks",
    "Compare the Node.js event loop with the browser event loop",
    "Detect and avoid blocking the event loop in production servers",
  ],
  keyConcepts: ["libuv", "Event loop phases", "Timers phase", "Poll phase", "Check phase (setImmediate)", "Close callbacks", "process.nextTick queue", "Microtask queue", "Thread pool", "Event loop lag"],

  what: `Node.js runs your JavaScript on one thread, like a browser, but its event loop is implemented by **libuv**, a C library that provides asynchronous I/O across operating systems. Instead of a single task queue, libuv's loop cycles through a fixed sequence of **phases**, each with its own queue of callbacks:

1. **timers**: expired \`setTimeout\` / \`setInterval\` callbacks
2. **pending callbacks**: some deferred system-level callbacks (e.g. certain TCP errors)
3. **idle, prepare**: internal use
4. **poll**: retrieve new I/O events and run their callbacks (file reads, sockets, incoming HTTP requests); may **block** here waiting for I/O when there is nothing else to do
5. **check**: \`setImmediate\` callbacks
6. **close callbacks**: e.g. \`socket.on("close")\`

On top of that, Node has two queues that run **between every callback**: the **\`process.nextTick\` queue** and the V8 **promise microtask queue**.`,

  why: `Node.js servers handle thousands of concurrent connections on one JavaScript thread. That only works if each callback is short and the loop keeps turning. Understanding the phases explains:

- why \`setImmediate\` is the right way to defer work "until after I/O" and why it beats \`setTimeout(fn, 0)\` inside I/O callbacks,
- why recursive \`process.nextTick\` can starve I/O and hang a server,
- why one slow \`JSON.parse\` of a 50MB body or a synchronous \`crypto.pbkdf2Sync\` raises latency for **every** user,
- why some file system and crypto operations use libuv's **thread pool** (default 4 threads) and can queue behind each other.

These are frequent senior interview topics and real production incident causes.`,

  how: `When you run \`node app.js\`:

1. Node executes the main module synchronously, then **drains** the nextTick queue and the microtask queue.
2. The event loop starts. In each iteration ("tick") libuv walks the phases in order. In each phase it runs the callbacks in that phase's queue (up to a system limit), then moves on.
3. **After every single callback** (since Node.js 11), Node drains the \`process.nextTick\` queue completely, then the promise microtask queue completely, repeating until both are empty. Only then does the next callback in the phase run.
4. In the **poll** phase, if there are no immediates pending and no timers due, libuv **blocks** in the OS's I/O-notification call (epoll on Linux, kqueue on macOS, IOCP on Windows) until I/O arrives or the nearest timer is due.
5. When there are no more active handles or requests (no pending timers, open sockets, servers, etc.), the loop exits and the process ends.

Network I/O is non-blocking at the OS level. File system operations, DNS \`lookup\`, some \`crypto\` and \`zlib\` functions run in libuv's **thread pool**, and their completion callbacks are delivered back to the loop in the poll phase.`,

  subtopics: [
    {
      title: "The phases in detail",
      body: `| Phase | Runs | Notes |
|---|---|---|
| timers | \`setTimeout\` / \`setInterval\` callbacks whose threshold has passed | the threshold is a minimum; the poll phase decides when timers run |
| pending callbacks | I/O callbacks deferred from the previous iteration | e.g. \`ECONNREFUSED\` on some systems |
| idle, prepare | internal | |
| poll | new I/O events: \`fs\` callbacks, socket data, incoming connections | may block waiting for I/O |
| check | \`setImmediate\` callbacks | runs right after poll |
| close callbacks | \`'close'\` events, e.g. \`socket.destroy()\` | |

Callbacks added to a phase's queue *while that phase is running* (e.g. an immediate scheduled inside an immediate) wait for the **next** iteration, which prevents a phase from running forever.`,
    },
    {
      title: "process.nextTick vs queueMicrotask / promises",
      body: `Both run between callbacks, but **nextTick has higher priority**: Node drains the entire nextTick queue, then the promise microtask queue, and repeats if new ticks were queued.

\`process.nextTick\` predates promises; Node core uses it to guarantee that callbacks are always asynchronous and to emit events after a constructor returns (so listeners can be attached). The official docs recommend \`queueMicrotask\` for most user code, because nextTick's priority makes starvation easy: a recursive \`process.nextTick\` blocks I/O exactly like an infinite loop.

> [!NOTE]
> In an **ES module** entry point the module body itself is evaluated inside a promise job, so promise callbacks queued at the top level run **before** nextTick callbacks. In CommonJS it is the opposite. Do not write code that depends on this ordering.`,
      code: {
        language: "javascript",
        code: `// main.cjs (CommonJS)
Promise.resolve().then(() => console.log("promise"));
process.nextTick(() => console.log("nextTick"));
console.log("sync");
// sync
// nextTick
// promise`,
      },
    },
    {
      title: "setImmediate vs setTimeout(fn, 0)",
      body: `\`setImmediate(fn)\` queues \`fn\` for the **check** phase; \`setTimeout(fn, 0)\` (really 1ms in Node) queues it for a future **timers** phase.

- **From the main module** their order is **non-deterministic**: it depends on whether 1ms has elapsed by the time the loop enters the timers phase, which depends on process performance.
- **Inside an I/O callback** (poll phase), \`setImmediate\` **always** runs first, because the check phase comes right after poll, while timers wait for the next iteration.

Use \`setImmediate\` to yield to pending I/O between chunks of work on a server (the Node equivalent of yielding to rendering in the browser).`,
      code: {
        language: "javascript",
        code: `const fs = require("node:fs");

fs.readFile(__filename, () => {
  setTimeout(() => console.log("timeout"), 0);
  setImmediate(() => console.log("immediate"));
});
// Always: immediate, then timeout`,
      },
    },
    {
      title: "Browser event loop vs Node.js event loop",
      body: `| | Browser | Node.js |
|---|---|---|
| Implemented by | HTML spec, browser engine | libuv + Node core |
| Task structure | task queues per source, browser picks | fixed phases in order |
| Rendering step | yes (rAF, style, layout, paint) | none |
| Extra queues | none | \`process.nextTick\` queue (before promises) |
| "Run after I/O" | n/a | \`setImmediate\` (check phase) |
| Microtasks drained | after each task and each callback | after each callback (since Node 11) |

The shared core is identical: run a callback to completion, drain microtasks, never interrupt running code.`,
    },
    {
      title: "Keeping the loop healthy in production",
      body: `- **Measure event loop lag/delay**: \`perf_hooks.monitorEventLoopDelay()\` gives a histogram (p50/p99). APM tools alert when p99 exceeds tens of milliseconds.
- **Avoid sync APIs on hot paths**: \`fs.readFileSync\`, \`crypto.*Sync\`, \`zlib.*Sync\`, \`child_process.execSync\` are fine at startup, not per request.
- **Bound CPU work**: parse/validate large payloads with streaming parsers and size limits; paginate queries.
- **Offload heavy CPU** to \`worker_threads\` or a separate service.
- **Thread pool**: if many \`fs\`/\`crypto\`/\`dns.lookup\` calls are queued, raise \`UV_THREADPOOL_SIZE\` (set before the pool is first used) or reduce concurrency.`,
    },
  ],

  syntax: {
    body: "Node.js scheduling APIs, from highest to lowest priority after the current callback:",
    code: {
      language: "javascript",
      code: `process.nextTick(fn);        // nextTick queue: before promise microtasks
queueMicrotask(fn);          // V8 microtask queue (same as promise reactions)
setImmediate(fn);            // check phase of the current/next loop iteration
setTimeout(fn, 0);           // timers phase of a later iteration (delay ≥ 1ms)

const { setTimeout: sleep, setImmediate: yieldToIO } = require("node:timers/promises");
await sleep(100);            // promise-based timers
await yieldToIO();           // let pending I/O callbacks run`,
    },
  },

  examples: [
    {
      id: "node-priority-order",
      title: "Priority of every Node.js scheduling API (CommonJS)",
      level: "basic",
      language: "javascript",
      runnable: false,
      filename: "order.cjs",
      code: `setTimeout(() => console.log("5: setTimeout"), 0);
setImmediate(() => console.log("6: setImmediate"));
Promise.resolve().then(() => console.log("4: promise"));
process.nextTick(() => console.log("3: nextTick"));
console.log("1: sync");
queueMicrotask(() => console.log("4b: queueMicrotask"));
console.log("2: sync end");

// $ node order.cjs
// 1: sync
// 2: sync end
// 3: nextTick
// 4: promise
// 4b: queueMicrotask
// 5: setTimeout      <- these two may swap when run from the main module
// 6: setImmediate`,
      explanation: "Run with Node.js (this sandbox has no `process` or real `setImmediate`). After the synchronous code, Node drains the nextTick queue, then the promise microtask queue (promise and queueMicrotask share it, FIFO). The loop then enters the timers phase; whether the 1ms timer is already due is timing-dependent, so `setTimeout` and `setImmediate` can appear in either order from the main module.",
    },
    {
      id: "inside-io",
      title: "Inside an I/O callback, setImmediate always wins",
      level: "intermediate",
      language: "javascript",
      runnable: false,
      filename: "io-order.cjs",
      code: `const fs = require("node:fs");

fs.readFile(__filename, () => {
  console.log("poll phase: file read");
  setTimeout(() => console.log("timers phase (next iteration)"), 0);
  setImmediate(() => console.log("check phase (same iteration)"));
  process.nextTick(() => console.log("nextTick (right after this callback)"));
});

// poll phase: file read
// nextTick (right after this callback)
// check phase (same iteration)
// timers phase (next iteration)`,
      explanation: "The readFile callback runs in the poll phase. The nextTick runs as soon as the callback returns. The loop then moves to the check phase (setImmediate) before wrapping around to the timers phase, so the order is deterministic here.",
    },
    {
      id: "nexttick-starvation",
      title: "Recursive nextTick starves I/O",
      level: "advanced",
      language: "javascript",
      runnable: false,
      filename: "starve.cjs",
      code: `const fs = require("node:fs");
let ticks = 0;

fs.readFile(__filename, () => console.log("I/O done after", ticks, "ticks"));

function spin() {
  if (++ticks < 1_000_000) process.nextTick(spin); // never yields to the loop
}
process.nextTick(spin);

// I/O done after 1000000 ticks
// With an unbounded condition the readFile callback would never run.
// Replacing process.nextTick(spin) with setImmediate(spin) lets I/O interleave.`,
      explanation: "The nextTick queue is drained completely before the loop can continue to any phase, so a self-rescheduling nextTick blocks timers and I/O. `setImmediate` schedules into the check phase of the next iteration, so the poll phase gets a turn in between.",
    },
    {
      id: "concurrent-handlers",
      title: "await does not block other requests; CPU work does",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];

async function ioBoundHandler(id) {
  log.push(id + " start");
  await sleep(20);                  // waiting on "the database": loop is free
  log.push(id + " end");
}

function cpuBoundHandler(id) {
  log.push(id + " start");
  const t = Date.now();
  while (Date.now() - t < 40) {}    // e.g. sync crypto or giant JSON.parse
  log.push(id + " end");
}

// Three "requests" arrive almost together
setTimeout(() => ioBoundHandler("A"), 0);
setTimeout(() => ioBoundHandler("B"), 1);
setTimeout(() => cpuBoundHandler("C"), 2);

await sleep(80);
console.log(log.join(" | "));`,
      expectedOutput: `A start | B start | C start | C end | A end | B end`,
      explanation: "A and B start, then yield at `await`, so C can start. C is CPU-bound and holds the thread for 40ms, so A and B cannot finish until C ends, even though their 20ms waits completed long before. On a server this is how one expensive request inflates latency for everyone.",
    },
    {
      id: "lag-monitor",
      title: "Real-world: measuring event loop lag",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Portable version of perf_hooks.monitorEventLoopDelay():
// schedule a timer every intervalMs and measure how late it fires.
function monitorLag(intervalMs) {
  let maxLag = 0;
  let expected = Date.now() + intervalMs;
  const id = setInterval(() => {
    const now = Date.now();
    maxLag = Math.max(maxLag, now - expected);
    expected = now + intervalMs;
  }, intervalMs);
  return { stop: () => clearInterval(id), maxLag: () => maxLag };
}

const monitor = monitorLag(5);
await new Promise((r) => setTimeout(r, 20));    // healthy period

const start = Date.now();
while (Date.now() - start < 60) {}              // a 60ms blocking operation

await new Promise((r) => setTimeout(r, 20));
monitor.stop();
console.log("detected lag above 40ms:", monitor.maxLag() > 40);`,
      expectedOutput: `detected lag above 40ms: true`,
      explanation: "When the loop is healthy the timer fires roughly on time. The blocking loop delays it by about 60ms, which the monitor records. In Node.js production code use `perf_hooks.monitorEventLoopDelay()` (a high-resolution histogram) and alert on p99 lag.",
    },
  ],

  visualization: {
    id: "node-event-loop",
    caption: "Walk through the libuv phases (timers → pending → poll → check → close). Schedule a `setTimeout`, a `setImmediate`, a `process.nextTick` and a promise, and watch the nextTick and microtask queues drain after every callback before the loop moves on.",
  },

  internals: `### libuv's loop (uv_run)

Each iteration of \`uv_run\` roughly does: update the loop's cached "now"; run due timers (\`uv__run_timers\`, a min-heap ordered by due time); run pending callbacks; run idle and prepare handles; compute the poll **timeout** (0 if there are pending immediates or the loop is stopping, otherwise the time until the nearest timer, or infinite); call \`uv__io_poll\` (epoll_wait / kqueue / GetQueuedCompletionStatus) with that timeout; run check handles (Node implements \`setImmediate\` with a check handle); run closing handles.

### Where JavaScript callbacks enter

Every callback from libuv into JavaScript goes through Node's \`MakeCallback\` / \`InternalCallbackScope\`. When the scope closes, Node calls \`processTicksAndRejections()\`, which runs all nextTicks, then \`runMicrotasks()\` (V8's queue), and loops until both are empty. It also processes unhandled-rejection tracking there. Since **Node.js 11** this happens after *each* timer and immediate callback, matching browser semantics; before v11 all expired timers ran first and microtasks ran between phases.

### Timers in Node

Timers with the same duration share a linked list; lists are stored in a priority queue keyed by expiry. \`setTimeout(fn, 0)\` is coerced to 1ms. \`timer.unref()\` removes the timer from the "keep the loop alive" reference count.

### The thread pool

libuv's pool (default **4** threads, max 1024 via \`UV_THREADPOOL_SIZE\`) runs blocking work: \`fs.*\` (except watchers), \`dns.lookup\`, \`crypto.pbkdf2/scrypt/randomBytes\` (async forms), \`zlib\` async APIs. Sockets do **not** use the pool; they use the OS's non-blocking I/O notification directly.`,

  mistakes: [
    {
      title: "Using process.nextTick to \"yield\" in long loops",
      explanation: "nextTick runs before the loop continues, so it never lets I/O or timers in. Use setImmediate (or `await setImmediate()` from `node:timers/promises`) to yield.",
      wrong: { language: "javascript", code: `function processBatch(items, i = 0) {\n  if (i >= items.length) return;\n  handle(items[i]);\n  process.nextTick(() => processBatch(items, i + 1)); // starves I/O\n}` },
      right: { language: "javascript", code: `function processBatch(items, i = 0) {\n  if (i >= items.length) return;\n  handle(items[i]);\n  setImmediate(() => processBatch(items, i + 1)); // I/O can run between items\n}` },
    },
    {
      title: "Relying on setTimeout vs setImmediate order in the main module",
      explanation: "The order depends on how long the process took to reach the timers phase and is not guaranteed. Only inside I/O callbacks is setImmediate guaranteed to run first.",
    },
    {
      title: "Synchronous APIs in request handlers",
      explanation: "`readFileSync`, `pbkdf2Sync` and friends block the only JavaScript thread; every other request waits.",
      wrong: { language: "javascript", code: `app.get("/report", (req, res) => {\n  const tpl = fs.readFileSync("report.html", "utf8"); // blocks per request\n  res.send(render(tpl));\n});` },
      right: { language: "javascript", code: `const tplPromise = fs.promises.readFile("report.html", "utf8"); // once, async\napp.get("/report", async (req, res) => {\n  res.send(render(await tplPromise));\n});` },
    },
    {
      title: "Assuming async fs calls run in parallel without limit",
      explanation: "Async fs, dns.lookup and crypto work share a 4-thread pool by default. Thousands of concurrent fs calls queue behind each other and can delay DNS lookups for HTTP requests. Limit concurrency or tune UV_THREADPOOL_SIZE.",
    },
  ],

  bestPractices: [
    "Keep every callback short; treat event loop delay as a key production metric.",
    "Prefer `queueMicrotask` over `process.nextTick` unless you specifically need nextTick semantics.",
    "Use `setImmediate` to split long CPU work so pending I/O can interleave.",
    "Never call `*Sync` APIs on request paths; use them only during startup.",
    "Move CPU-heavy tasks (image processing, big JSON, hashing) to worker_threads or a job queue.",
    "Use `node:timers/promises` for awaitable timers and `timer.unref()` for background timers.",
  ],

  interview: [
    {
      question: "Describe the phases of the Node.js event loop.",
      answer: "timers (expired setTimeout/setInterval), pending callbacks (deferred system callbacks), idle/prepare (internal), poll (fetch new I/O events and run their callbacks; may block waiting for I/O), check (setImmediate), close callbacks ('close' events). After every callback, Node drains the nextTick queue and then the promise microtask queue.",
      level: "intermediate",
    },
    {
      question: "What is the difference between process.nextTick, setImmediate and setTimeout(fn, 0)?",
      answer: "nextTick runs right after the current callback, before promise microtasks and before the loop continues. setImmediate runs in the check phase, after the poll phase of the current iteration. setTimeout(fn, 0) (really 1ms) runs in the timers phase of a later iteration. Inside an I/O callback, setImmediate always precedes setTimeout; from the main module their order is non-deterministic.",
      level: "intermediate",
    },
    {
      question: "How is the Node.js event loop different from the browser's?",
      answer: "Node's loop is libuv-based with fixed phases (timers, poll, check, close…) rather than task sources chosen by the browser; it has no rendering step; it adds the process.nextTick queue ahead of promise microtasks and setImmediate for 'after I/O'. Since Node 11 both drain microtasks after each callback.",
      level: "advanced",
    },
    {
      question: "A Node.js API's p99 latency spikes when one endpoint generates large reports. How do you investigate and fix it?",
      answer: "Measure event loop delay (monitorEventLoopDelay or APM) and CPU-profile with `node --cpu-prof` or clinic.js to find long synchronous work (e.g. JSON.stringify of a huge object, sync templating, regex backtracking). Fix by streaming/paginating, chunking with setImmediate, moving the work to worker_threads or a background job, and adding payload limits.",
      level: "expert",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "phase-of",
      title: "Map APIs to event loop phases",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `phaseOf(api)` that returns where Node.js runs the callback for each API: `\"setTimeout\"` and `\"setInterval\"` → `\"timers\"`, `\"fs.readFile\"` and `\"socket.on('data')\"` → `\"poll\"`, `\"setImmediate\"` → `\"check\"`, `\"socket.on('close')\"` → `\"close\"`, `\"process.nextTick\"` → `\"nextTick queue\"`, `\"promise.then\"` and `\"queueMicrotask\"` → `\"microtask queue\"`. Unknown APIs return `\"unknown\"`.",
      requirements: ["Return the exact strings listed", "Return \"unknown\" for anything else"],
      input: `phaseOf("setImmediate")`,
      expectedOutput: `"check"`,
      starter: `function phaseOf(api) {
  if (api === "setTimeout") return "timers";
  return "unknown";
}
`,
      hints: ["A lookup object (or Map) keyed by API name is cleaner than a long if-chain.", "Use `?? \"unknown\"` for missing keys."],
      tests: [
        { description: "setImmediate → check", call: `phaseOf("setImmediate")`, expected: "check" },
        { description: "fs.readFile → poll", call: `phaseOf("fs.readFile")`, expected: "poll" },
        { description: "nextTick and promises", call: `[phaseOf("process.nextTick"), phaseOf("promise.then"), phaseOf("queueMicrotask")]`, expected: ["nextTick queue", "microtask queue", "microtask queue"] },
        { description: "close and interval", call: `[phaseOf("socket.on('close')"), phaseOf("setInterval"), phaseOf("socket.on('data')")]`, expected: ["close", "timers", "poll"] },
        { description: "unknown API", call: `phaseOf("requestAnimationFrame")`, expected: "unknown", hidden: true },
      ],
      solution: `const PHASES = {
  setTimeout: "timers",
  setInterval: "timers",
  "fs.readFile": "poll",
  "socket.on('data')": "poll",
  setImmediate: "check",
  "socket.on('close')": "close",
  "process.nextTick": "nextTick queue",
  "promise.then": "microtask queue",
  queueMicrotask: "microtask queue",
};

function phaseOf(api) {
  return Object.hasOwn(PHASES, api) ? PHASES[api] : "unknown";
}`,
      explanation: "Timers live in the timers phase, I/O completions in poll, immediates in check and close events in close callbacks. nextTick and promise reactions are not phases at all: they are queues drained after every callback. `requestAnimationFrame` is browser-only, so it is unknown here. `Object.hasOwn` avoids matching inherited keys like `toString`.",
    },
    {
      kind: "code",
      id: "tick-scheduler",
      title: "Node's between-callback queues: nextTick before promises",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`createQueues()\` returning \`{ nextTick(fn), microtask(fn), drain() }\` that models what Node does after each callback:

1. Run **all** nextTick callbacks (including ones queued by nextTick callbacks).
2. Then run **all** microtasks (including ones queued by microtasks).
3. If any nextTicks were queued during step 2, go back to step 1. Stop when both queues are empty.`,
      requirements: ["nextTick queue fully drained before microtasks", "Microtask queue fully drained before returning to nextTicks", "Repeat until both are empty"],
      input: "q.microtask(() => log('p')); q.nextTick(() => log('t')); q.drain()",
      expectedOutput: `["t", "p"]`,
      starter: `function createQueues() {
  const all = [];
  return {
    nextTick: (fn) => all.push(fn),
    microtask: (fn) => all.push(fn),
    drain() {
      while (all.length) all.shift()();
    },
  };
}
`,
      hints: [
        "Keep two arrays: `ticks` and `micros`.",
        "`drain`: `while (ticks.length || micros.length) { while (ticks.length) ticks.shift()(); while (micros.length) micros.shift()(); }`",
      ],
      tests: [
        { description: "nextTick runs before microtasks", call: "(() => { const log = []; const q = createQueues(); q.microtask(() => log.push('p')); q.nextTick(() => log.push('t')); q.drain(); return log; })()", expected: ["t", "p"] },
        { description: "nested nextTicks drain first", call: "(() => { const log = []; const q = createQueues(); q.microtask(() => log.push('p')); q.nextTick(() => { log.push('t1'); q.nextTick(() => log.push('t2')); }); q.drain(); return log; })()", expected: ["t1", "t2", "p"] },
        { description: "tick queued by a microtask waits for the microtask queue", call: "(() => { const log = []; const q = createQueues(); q.microtask(() => { log.push('p1'); q.nextTick(() => log.push('tick from p1')); }); q.microtask(() => log.push('p2')); q.drain(); return log; })()", expected: ["p1", "p2", "tick from p1"] },
        { description: "ping-pong between queues", call: "(() => { const log = []; const q = createQueues(); q.nextTick(() => { log.push('t'); q.microtask(() => { log.push('p'); q.nextTick(() => log.push('t again')); }); }); q.drain(); return log; })()", expected: ["t", "p", "t again"], hidden: true },
      ],
      solution: `function createQueues() {
  const ticks = [];
  const micros = [];
  return {
    nextTick: (fn) => ticks.push(fn),
    microtask: (fn) => micros.push(fn),
    drain() {
      while (ticks.length || micros.length) {
        while (ticks.length) ticks.shift()();
        while (micros.length) micros.shift()();
      }
    },
  };
}`,
      explanation: "This mirrors Node's `processTicksAndRejections`: the nextTick queue has strict priority, but once V8 starts running microtasks it drains them all, so a nextTick queued from a promise callback waits until the promise queue is empty. The outer loop handles ticks queued during the microtask phase.",
    },
    {
      kind: "code",
      id: "node-loop-sim",
      title: "Simulate the timers → poll → check cycle",
      difficulty: "expert",
      language: "javascript",
      prompt: `Implement \`class NodeLoop\` with \`setTimeout(fn)\` (always due at the next timers phase), \`readFile(fn)\` (its callback arrives in the next poll phase), \`setImmediate(fn)\`, \`nextTick(fn)\`, \`then(fn)\` (a promise microtask), and \`run()\`.

\`run()\`: first drain between-callback queues (all nextTicks, then all microtasks, repeat until empty). Then loop while any callbacks are pending: run the **timers** phase, then **poll**, then **check**. Each phase runs only the callbacks that were queued **before the phase started** (later ones wait for the next iteration), and drains the between-callback queues after **each** callback.`,
      requirements: ["Phase order timers → poll → check", "Snapshot each phase's queue at phase start", "Drain nextTicks then microtasks after every callback", "Stop when all queues are empty"],
      input: "Inside a readFile callback: setTimeout(A); setImmediate(B)",
      expectedOutput: `["B", "A"]`,
      starter: `class NodeLoop {
  constructor() { this.queue = []; }
  setTimeout(fn) { this.queue.push(fn); }
  readFile(fn) { this.queue.push(fn); }
  setImmediate(fn) { this.queue.push(fn); }
  nextTick(fn) { this.queue.push(fn); }
  then(fn) { this.queue.push(fn); }
  run() { while (this.queue.length) this.queue.shift()(); }
}
`,
      hints: [
        "Keep five arrays: timers, io, immediates, ticks, micros. Write `drain()` exactly like the previous exercise.",
        "Write `runPhase(name)`: `const batch = this[name]; this[name] = [];` then for each callback: call it, then `drain()`.",
        "`run()`: `drain()`, then `while (timers, io or immediates non-empty) { runPhase('timers'); runPhase('io'); runPhase('immediates'); }`.",
      ],
      tests: [
        { description: "inside I/O, setImmediate beats setTimeout", call: "(() => { const log = []; const l = new NodeLoop(); l.readFile(() => { l.setTimeout(() => log.push('timeout')); l.setImmediate(() => log.push('immediate')); }); l.run(); return log; })()", expected: ["immediate", "timeout"] },
        { description: "nextTick and promise run right after each callback", call: "(() => { const log = []; const l = new NodeLoop(); l.setTimeout(() => { log.push('T1'); l.then(() => log.push('p after T1')); l.nextTick(() => log.push('tick after T1')); }); l.setTimeout(() => log.push('T2')); l.run(); return log; })()", expected: ["T1", "tick after T1", "p after T1", "T2"] },
        { description: "main script queues drain before the loop", call: "(() => { const log = []; const l = new NodeLoop(); l.setImmediate(() => log.push('immediate')); l.then(() => log.push('promise')); l.nextTick(() => log.push('tick')); l.run(); return log; })()", expected: ["tick", "promise", "immediate"] },
        { description: "immediate scheduled inside an immediate waits a full iteration", call: "(() => { const log = []; const l = new NodeLoop(); l.setImmediate(() => { log.push('I1'); l.setImmediate(() => log.push('I2')); l.setTimeout(() => log.push('T')); }); l.run(); return log; })()", expected: ["I1", "T", "I2"], hidden: true },
      ],
      solution: `class NodeLoop {
  constructor() {
    this.timers = [];
    this.io = [];
    this.immediates = [];
    this.ticks = [];
    this.micros = [];
  }
  setTimeout(fn) { this.timers.push(fn); }
  readFile(fn) { this.io.push(fn); }
  setImmediate(fn) { this.immediates.push(fn); }
  nextTick(fn) { this.ticks.push(fn); }
  then(fn) { this.micros.push(fn); }

  drain() {
    while (this.ticks.length || this.micros.length) {
      while (this.ticks.length) this.ticks.shift()();
      while (this.micros.length) this.micros.shift()();
    }
  }

  runPhase(name) {
    const batch = this[name];
    this[name] = [];
    for (const fn of batch) {
      fn();
      this.drain();
    }
  }

  run() {
    this.drain();
    while (this.timers.length || this.io.length || this.immediates.length) {
      this.runPhase("timers");
      this.runPhase("io");
      this.runPhase("immediates");
    }
  }
}`,
      explanation: "Snapshotting each phase's queue reproduces libuv's rule that callbacks scheduled during a phase wait for that phase's next turn. Because check follows poll, an immediate scheduled from an I/O callback runs in the same iteration, while a timer must wait for the next timers phase. The real loop additionally has time (timers become due) and blocking in poll, which this model deliberately omits.",
    },
  ],

  quiz: [
    {
      id: "q-node-phase-order",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which sequence lists Node.js event loop phases in the order they run?",
      options: ["poll → timers → check → close", "timers → pending → poll → check → close", "check → timers → poll → close", "timers → check → poll → close"],
      answer: 1,
      explanation: "timers → pending callbacks → idle/prepare → poll → check → close callbacks, then the next iteration starts again at timers.",
    },
    {
      id: "q-tick-vs-promise",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "In a CommonJS file, what is logged?",
      code: { language: "javascript", code: `Promise.resolve().then(() => console.log("P"));\nprocess.nextTick(() => console.log("T"));\nconsole.log("S");` },
      options: ["S P T", "S T P", "T S P", "P T S"],
      answer: 1,
      explanation: "Synchronous first, then the nextTick queue (higher priority), then the promise microtask queue.",
    },
    {
      id: "q-immediate-io",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Inside an `fs.readFile` callback, `setImmediate` callbacks always run before `setTimeout(fn, 0)` callbacks scheduled in the same callback.",
      answer: true,
      explanation: "The I/O callback runs in the poll phase; the check phase (setImmediate) comes next in the same iteration, while timers wait for the next iteration.",
    },
    {
      id: "q-starve",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "This server stops responding to requests while `crunch` runs. Why?",
      code: { language: "javascript", code: `function crunch(items, i = 0) {\n  if (i === items.length) return;\n  heavyStep(items[i]);\n  process.nextTick(() => crunch(items, i + 1));\n}` },
      options: [
        "nextTick runs in the timers phase, which is slow",
        "The nextTick queue is drained completely before the loop continues, so I/O never gets a turn until crunch finishes",
        "Recursion causes a stack overflow",
        "heavyStep must be async",
      ],
      answer: 1,
      explanation: "Each nextTick schedules another nextTick, and Node drains that queue fully before moving on. Use `setImmediate` to let the poll phase process incoming requests between steps.",
    },
    {
      id: "q-threadpool",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which operations use libuv's thread pool by default? (Select all that apply)",
      options: ["fs.readFile", "dns.lookup", "crypto.pbkdf2 (async)", "Reading from a TCP socket", "setTimeout"],
      answers: [0, 1, 2],
      explanation: "File system calls, dns.lookup (getaddrinfo) and async crypto/zlib work run on the pool. Sockets use OS non-blocking I/O directly; timers are managed by the loop itself.",
    },
    {
      id: "q-library",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which C library implements the Node.js event loop and asynchronous I/O?",
      accepted: ["libuv"],
      explanation: "libuv provides the event loop, the thread pool and cross-platform async I/O (epoll, kqueue, IOCP).",
    },
  ],

  recap: [
    "Node's loop (libuv) cycles timers → pending → idle/prepare → poll → check → close.",
    "After every callback Node drains process.nextTick, then promise microtasks, until both are empty.",
    "setImmediate runs in the check phase; inside I/O callbacks it always beats setTimeout(fn, 0).",
    "Recursive nextTick (or microtasks) starves I/O; yield with setImmediate instead.",
    "Unlike browsers, Node has no rendering step but adds nextTick and setImmediate.",
    "Monitor event loop delay; avoid sync APIs and heavy CPU work on request paths.",
  ],

  flashcards: [
    { id: "fc-phases", kind: "definition", front: "Node.js event loop phases", back: "timers → pending callbacks → idle/prepare → poll → check → close callbacks." },
    { id: "fc-nexttick", kind: "concept", front: "When do process.nextTick callbacks run?", back: "Right after the current callback (or main script), before promise microtasks and before the loop continues." },
    { id: "fc-immediate", kind: "syntax", front: "Which phase runs setImmediate callbacks?", back: "The check phase, right after poll." },
    { id: "fc-starve-tick", kind: "mistake", front: "Recursive process.nextTick", back: "Starves the event loop: timers and I/O never run. Use setImmediate to yield." },
    { id: "fc-pool", kind: "interview", front: "Default size of libuv's thread pool and what uses it", back: "4 threads (UV_THREADPOOL_SIZE). fs, dns.lookup, async crypto and zlib." },
  ],

  references: [
    { label: "Node.js: The Node.js Event Loop", url: "https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick" },
    { label: "Node.js: Understanding process.nextTick()", url: "https://nodejs.org/en/learn/asynchronous-work/understanding-processnexttick" },
    { label: "Node.js: Don't block the event loop", url: "https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop" },
    { label: "libuv: Design overview", url: "https://docs.libuv.org/en/v1.x/design.html" },
    { label: "Node.js: perf_hooks.monitorEventLoopDelay", url: "https://nodejs.org/api/perf_hooks.html#perf_hooksmonitoreventloopdelayoptions" },
  ],
};

export default nodejsEventLoop;
