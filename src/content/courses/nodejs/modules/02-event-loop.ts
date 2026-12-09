import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Event loop phases, nextTick and microtasks                        */
/* -------------------------------------------------------------------------- */

const eventLoopPhases: Lesson = {
  slug: "event-loop-phases",
  title: "The Event Loop: Phases, process.nextTick and Microtasks",
  level: "intermediate",
  minutes: 40,
  summary: "Learn the six phases of Node's event loop, where process.nextTick and promise microtasks run between callbacks, and how to predict the order of timers, immediates and I/O callbacks.",
  objectives: [
    "List the event loop phases in order and say which callbacks run in each",
    "Explain when the process.nextTick queue and the promise microtask queue are drained",
    "Predict the output order of setTimeout, setImmediate, nextTick and promises, including inside I/O callbacks",
    "Recognise and avoid event-loop starvation caused by recursive nextTick or microtasks",
  ],
  keyConcepts: ["Event loop iteration (tick)", "Timers phase", "Pending callbacks", "Poll phase", "Check phase (setImmediate)", "Close callbacks", "process.nextTick queue", "Microtask queue", "Starvation"],

  what: `The **event loop** is the mechanism that lets single-threaded JavaScript react to timers, network data, file completions and other events. After your main script finishes, Node repeatedly runs a loop implemented by libuv. Each iteration passes through a fixed sequence of **phases**, and each phase has a queue of callbacks:

1. **timers**: callbacks of expired \`setTimeout\` and \`setInterval\`
2. **pending callbacks**: some I/O callbacks deferred from the previous iteration (e.g. certain TCP errors)
3. **idle, prepare**: used internally by Node
4. **poll**: retrieve new I/O events and run their callbacks; wait here for I/O when nothing else is due
5. **check**: \`setImmediate\` callbacks
6. **close callbacks**: \`'close'\` events of abruptly closed handles, e.g. \`socket.destroy()\`

Two more queues are not phases at all: the **\`process.nextTick\` queue** and the **promise microtask queue**. Node drains them **after every single callback**, before moving on.`,

  why: `Ordering bugs are some of the hardest bugs in Node services:

- An event emitted synchronously in a constructor fires before anyone could attach a listener; deferring it with \`process.nextTick\` fixes that.
- A recursive \`process.nextTick\` or promise chain can **starve I/O**: the loop never reaches the poll phase, so the server stops accepting requests while CPU sits at 100%.
- Code that assumes \`setTimeout(fn, 0)\` runs before \`setImmediate(fn)\` works on your laptop and fails in production, because in the main module that order is not deterministic.
- Graceful shutdown, \`'close'\` handlers and flushing logs all depend on knowing what runs before the process exits.

Interviewers ask about this because it separates people who *use* Node from people who can *debug* it.`,

  how: `The loop (simplified from libuv's \`uv_run\` and Node's callback wrappers):

\`\`\`text
run main script
drain nextTick queue, then microtask queue
while (loop is alive):
  timers phase       -> run every expired timer callback
  pending phase      -> run deferred I/O callbacks
  idle/prepare       -> internal
  poll phase         -> compute timeout; wait for I/O (epoll/kqueue/IOCP);
                        run I/O callbacks (incoming data, fs completions, ...)
  check phase        -> run setImmediate callbacks queued before this phase began
  close phase        -> run 'close' callbacks
  (after EACH callback above: drain nextTick queue fully, then microtask queue fully,
   repeating until both are empty)
\`\`\`

**Draining rule.** When a callback returns, Node runs *all* \`process.nextTick\` callbacks (including ones added meanwhile), then asks V8 to run *all* promise microtasks (including newly chained ones). If microtasks scheduled more nextTicks, it repeats. Only then does the loop continue to the next callback or phase. This per-callback behaviour has been the rule since **Node 11**; before that, microtasks only ran between phases, which made Node differ from browsers.

**The poll phase decides how long to block.** If immediates are queued, poll does not wait at all. Otherwise it waits for I/O until the nearest timer is due (or indefinitely if there are no timers and the loop is kept alive only by I/O handles such as a listening server).

**When the loop ends.** If no active handles (servers, sockets, timers that are not \`unref()\`ed) and no pending requests remain, \`uv_run\` returns, Node emits \`'beforeExit'\` and, if no new work was scheduled, \`'exit'\`.`,

  subtopics: [
    {
      title: "Timers phase: setTimeout and setInterval",
      body: `A timer's delay is a **minimum**, not a guarantee. Node stores timers in a priority queue keyed by expiry time. In the timers phase it runs every timer whose expiry is less than or equal to the loop's cached "now". A delay of \`0\` is coerced to **1 ms**, and delays above 2,147,483,647 ms (about 24.8 days) are also set to 1 ms with a warning.

If the main thread is busy for 500 ms, a 10 ms timer fires after at least 500 ms. Timers created *inside* the timers phase never run in the same phase, even with delay 0: their expiry lies after the cached time, so they wait for the next iteration.`,
    },
    {
      title: "Poll phase: where I/O callbacks run",
      body: `The poll phase does two things: it computes how long it may block, then asks the OS (epoll_wait, kevent, GetQueuedCompletionStatus) for ready I/O and runs the callbacks: socket data, new connections, completed file-system requests from the thread pool, and so on.

Almost all of your request-handling code therefore starts in the poll phase. That is why \`setImmediate\` (check phase) scheduled from an I/O callback is **always** run before a \`setTimeout(..., 0)\` scheduled from the same callback: the check phase comes right after poll, while timers have to wait for the next iteration.

> [!NOTE]
> Starting with libuv 1.45 (Node 20), timers are processed only once per iteration (after the poll phase in libuv's implementation) instead of both before and after it. This affects only fine-grained timer vs \`setImmediate\` interleavings; the rules in this lesson stay valid.`,
    },
    {
      title: "Check phase: setImmediate",
      body: `\`setImmediate(fn)\` queues \`fn\` for the check phase of the current iteration (or the next one if the loop is already past it). Immediates queued **during** the check phase run in the **next** iteration, so a recursive \`setImmediate\` never starves I/O: the loop passes through poll between rounds.

Use \`setImmediate\` to break up long work or to defer something until after current I/O callbacks. Despite the name, it is less "immediate" than \`process.nextTick\`.`,
    },
    {
      title: "process.nextTick vs promise microtasks",
      body: `Both run before the loop continues, but in a strict order: the **entire nextTick queue first**, then the **entire microtask queue** (promise reactions, \`queueMicrotask\`, \`await\` continuations).

| API | Queue | Runs |
|---|---|---|
| \`process.nextTick(fn)\` | Node's nextTick queue | After the current operation, before promises |
| \`Promise.then\`, \`await\`, \`queueMicrotask(fn)\` | V8 microtask queue | After nextTicks |
| \`setImmediate(fn)\` | check phase | After poll in this or next iteration |
| \`setTimeout(fn, 0)\` | timers phase | Next timers phase with expiry passed (≥1 ms) |

> [!WARNING]
> In an **ES module**, top-level code is itself evaluated inside a promise job. A \`Promise.then\` scheduled at the top level of an ESM entry point therefore runs **before** a \`process.nextTick\` scheduled next to it. Inside ordinary callbacks (and in CommonJS), nextTick runs first. The Node docs recommend \`queueMicrotask\` over \`process.nextTick\` for most new code.`,
      code: {
        language: "javascript",
        filename: "order.cjs",
        code: `// CommonJS entry point
Promise.resolve().then(() => console.log("promise"));
process.nextTick(() => console.log("nextTick"));
console.log("sync");
// sync
// nextTick
// promise
// (as order.mjs the output is: sync, promise, nextTick)`,
      },
    },
    {
      title: "setTimeout(0) vs setImmediate in the main module",
      body: `When both are scheduled from the **main module**, their order is **not deterministic**. Entering the first loop iteration, the timers phase checks whether 1 ms has elapsed since the timer was created. If process startup took longer than 1 ms, the timer fires first; otherwise the loop proceeds to poll and check, and the immediate fires first. Never write code that depends on this order. Inside an I/O callback the order is always **immediate first**.`,
    },
    {
      title: "Starvation",
      body: `Because the nextTick and microtask queues are drained completely before the loop continues, a callback that keeps adding to them forever prevents the loop from ever reaching timers or poll. The process stays alive at 100% CPU but answers no requests. \`setImmediate\`-based recursion does not have this problem because new immediates wait for the next iteration.`,
      code: {
        language: "javascript",
        code: `// Starves the event loop: no timer, I/O or request ever runs again.
function spin() { process.nextTick(spin); }
spin();
setTimeout(() => console.log("never printed"), 10);

// Safe: yields to the loop between rounds.
function spinPolitely() { setImmediate(spinPolitely); }`,
      },
    },
  ],

  syntax: {
    body: "The scheduling APIs, from \"soonest\" to \"latest\" relative to the current callback:",
    code: {
      language: "javascript",
      code: `process.nextTick(fn, ...args);       // nextTick queue (Node only)
queueMicrotask(fn);                  // microtask queue (standard)
Promise.resolve().then(fn);          // microtask queue
setImmediate(fn, ...args);           // check phase (returns Immediate; clearImmediate)
setTimeout(fn, ms, ...args);         // timers phase (returns Timeout; clearTimeout)
setInterval(fn, ms, ...args);        // timers phase, repeating

// Promise-based variants
import { setTimeout as sleep, setImmediate as yieldToLoop } from "node:timers/promises";
await sleep(100);
await yieldToLoop();`,
    },
  },

  examples: [
    {
      id: "sync-micro-macro",
      title: "Synchronous code, then microtasks, then timers",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `console.log("1: sync start");

setTimeout(() => console.log("5: timer"), 0);

Promise.resolve().then(() => console.log("3: promise.then"));
queueMicrotask(() => console.log("4: queueMicrotask"));

console.log("2: sync end");`,
      expectedOutput: `1: sync start
2: sync end
3: promise.then
4: queueMicrotask
5: timer`,
      explanation: "The main script runs to completion first. Before the loop moves on, the microtask queue is drained in FIFO order (`then` was queued before `queueMicrotask`). Only after that does the event loop reach the timers phase. This part of the ordering is identical in Node and browsers.",
    },
    {
      id: "microtasks-between-timers",
      title: "Microtasks are drained after each timer callback",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `setTimeout(() => {
  console.log("timer A");
  Promise.resolve().then(() => console.log("  microtask from A"));
}, 0);

setTimeout(() => {
  console.log("timer B");
  Promise.resolve().then(() => console.log("  microtask from B"));
}, 0);

Promise.resolve()
  .then(() => console.log("main microtask 1"))
  .then(() => console.log("main microtask 2 (chained)"));`,
      expectedOutput: `main microtask 1
main microtask 2 (chained)
timer A
  microtask from A
timer B
  microtask from B`,
      explanation: "Chained `.then` callbacks are queued as earlier ones resolve, and draining continues until the queue is empty, so both main microtasks run before any timer. Since Node 11, the microtask queue is also drained between **individual** timer callbacks, so \"microtask from A\" runs before \"timer B\" (before Node 11 both timers ran first). Browsers behave the same way.",
    },
    {
      id: "await-ordering",
      title: "await splits a function into microtasks",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `async function handler(name) {
  console.log(name, "before await");
  await null;                      // the rest runs as a microtask
  console.log(name, "after await");
}

setTimeout(() => console.log("timer"), 0);
handler("A");
handler("B");
console.log("sync done");`,
      expectedOutput: `A before await
B before await
sync done
A after await
B after await
timer`,
      explanation: "Each `async` function runs synchronously until its first `await`. The continuation is a microtask, so both continuations run after the synchronous code but before the timer. This is why awaiting an already-resolved value still yields: other synchronous code gets to run first.",
    },
    {
      id: "io-callback-order",
      title: "Advanced: deterministic order inside an I/O callback (Node only)",
      level: "advanced",
      language: "javascript",
      filename: "io-order.mjs",
      code: `import { readFile } from "node:fs";

readFile(import.meta.filename, () => {
  // We are in the poll phase now.
  setTimeout(() => console.log("timeout"), 0);
  setImmediate(() => console.log("immediate"));
  process.nextTick(() => console.log("nextTick"));
  Promise.resolve().then(() => console.log("promise"));
  console.log("I/O callback");
});

// Output, every time:
// I/O callback
// nextTick
// promise
// immediate
// timeout`,
      explanation: "The readFile callback runs in the poll phase. When it returns, Node drains nextTick (\"nextTick\"), then microtasks (\"promise\"). The loop continues to the check phase (\"immediate\"), and only the next iteration's timers phase runs \"timeout\". This snippet uses `setImmediate` and `process.nextTick`, whose Node-specific ordering the browser sandbox cannot reproduce, so it is shown with its exact output.",
    },
    {
      id: "event-before-listener",
      title: "Real-world: emitting events after the constructor returns",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `class Connection {
  constructor() {
    this.listeners = {};
    // Emitting synchronously here would fire before the caller can call .on().
    // Defer to a microtask (in Node you would often see process.nextTick).
    queueMicrotask(() => this.emit("ready", "db-1"));
  }
  on(event, fn) {
    (this.listeners[event] ??= []).push(fn);
    return this;
  }
  emit(event, ...args) {
    for (const fn of this.listeners[event] ?? []) fn(...args);
  }
}

const conn = new Connection();
conn.on("ready", (id) => console.log("connected to", id));
console.log("listener attached");`,
      expectedOutput: `listener attached
connected to db-1`,
      explanation: "Node core uses exactly this pattern (`process.nextTick(emitReadyNT, ...)`) so that events like `'listening'` or errors from constructors fire only after user code has attached handlers. The deferred emit runs after the current synchronous code but before any I/O.",
    },
  ],

  visualization: {
    id: "node-event-loop",
    caption: "Step through one loop iteration. Watch callbacks move from their queues into the call stack phase by phase, and notice that the nextTick and microtask queues are emptied after every single callback, not only between phases.",
  },

  internals: `### libuv's loop

\`uv_run(loop, UV_RUN_DEFAULT)\` in libuv looks roughly like this:

\`\`\`text
while (uv__loop_alive(loop)) {
  uv__update_time(loop);
  uv__run_timers(loop);
  uv__run_pending(loop);
  uv__run_idle(loop);
  uv__run_prepare(loop);
  timeout = uv_backend_timeout(loop);   // 0 if immediates/idle handles exist
  uv__io_poll(loop, timeout);           // epoll_wait / kevent / GetQueuedCompletionStatusEx
  uv__run_check(loop);                  // Node's setImmediate queue hangs off a check handle
  uv__run_closing_handles(loop);
}
\`\`\`

Node implements \`setImmediate\` with a libuv **check handle** and keeps an idle handle active while immediates are pending, which forces the poll timeout to 0.

### Where nextTick and microtasks are drained

Every time native code calls into JavaScript (a timer list, an I/O completion, an immediate), it goes through \`InternalCallbackScope\`. When the scope closes, Node calls \`processTicksAndRejections()\`:

\`\`\`text
do {
  while (tick = nextTickQueue.shift()) run(tick)
  runMicrotasks()            // V8 drains the whole microtask queue
} while (nextTickQueue not empty)
process unhandled rejections
\`\`\`

Timers with the same duration share one list and one libuv timer. Node runs all expired timers from its own priority queue inside one libuv timer callback, and calls \`processTicksAndRejections\` between each JS timer callback, which is how the Node 11 per-callback behaviour is implemented. Immediates are processed the same way.

### Unhandled rejections

Since Node 15, the default \`--unhandled-rejections=throw\` mode turns a rejection that remains unhandled after microtask draining into an uncaught exception, which crashes the process unless you handle \`'unhandledRejection'\`.`,

  mistakes: [
    {
      title: "Relying on setTimeout(0) running before setImmediate in the main module",
      explanation: "In the main module, the order depends on how long process startup took relative to the 1 ms minimum timer delay. Inside an I/O callback, `setImmediate` always wins. If you need an order, express it explicitly (call one from the other, or use promises).",
      wrong: { language: "javascript", code: `setTimeout(initCache, 0);\nsetImmediate(useCache); // sometimes runs first and finds no cache` },
      right: { language: "javascript", code: `setImmediate(() => {\n  initCache();\n  useCache();\n});` },
    },
    {
      title: "Starving the loop with recursive nextTick or microtasks",
      explanation: "A loop of `process.nextTick` or `Promise.resolve().then` re-schedules itself before the event loop can reach I/O. Use `setImmediate` (or `await setImmediate()` from `node:timers/promises`) to yield between batches.",
      wrong: { language: "javascript", code: `async function processAll(items) {\n  for (const item of items) {\n    await Promise.resolve(); // does NOT let I/O run\n    heavyWork(item);\n  }\n}` },
      right: { language: "javascript", code: `import { setImmediate as yieldToLoop } from "node:timers/promises";\nasync function processAll(items) {\n  for (const [i, item] of items.entries()) {\n    heavyWork(item);\n    if (i % 100 === 0) await yieldToLoop(); // lets poll phase run\n  }\n}` },
    },
    {
      title: "Treating timer delays as exact",
      explanation: "`setTimeout(fn, 100)` means \"not before 100 ms\". Busy callbacks, GC pauses and the 1 ms minimum all delay it. For rate measurements use timestamps (`performance.now()`), not counts of interval ticks.",
    },
    {
      title: "Emitting events synchronously from constructors or async-looking APIs",
      explanation: "If an API is sometimes synchronous and sometimes asynchronous (\"releasing Zalgo\"), callers cannot reason about ordering. Always call callbacks asynchronously, e.g. with `process.nextTick` or `queueMicrotask`, even when the result is already cached.",
      wrong: { language: "javascript", code: `function getUser(id, cb) {\n  if (cache.has(id)) return cb(null, cache.get(id)); // sync\n  db.find(id, cb);                                   // async\n}` },
      right: { language: "javascript", code: `function getUser(id, cb) {\n  if (cache.has(id)) return process.nextTick(cb, null, cache.get(id));\n  db.find(id, cb);\n}` },
    },
  ],

  bestPractices: [
    "Prefer promises/`await` and `queueMicrotask` for deferral; reserve `process.nextTick` for library code that must run before any promise callbacks.",
    "Use `setImmediate` (or `node:timers/promises`) to yield between batches of CPU work so I/O can be served.",
    "Never depend on the main-module order of `setTimeout(0)` vs `setImmediate`.",
    "Make APIs consistently asynchronous; never call a callback synchronously in some cases and asynchronously in others.",
    "Call `.unref()` on housekeeping timers (metrics flushes, cache sweeps) so they do not keep the process alive during shutdown.",
    "Monitor event-loop delay in production (`perf_hooks.monitorEventLoopDelay`) to detect blocking.",
  ],

  interview: [
    {
      question: "Explain the phases of the Node.js event loop.",
      answer: "Each iteration runs: timers (expired setTimeout/setInterval), pending callbacks (I/O callbacks deferred from the previous iteration), idle/prepare (internal), poll (wait for and run I/O callbacks; the wait is bounded by the next timer and skipped if immediates are pending), check (setImmediate callbacks) and close callbacks ('close' events). After every individual callback Node drains the process.nextTick queue and then the promise microtask queue. The loop exits when no active handles or requests remain.",
      level: "intermediate",
    },
    {
      question: "What is the difference between process.nextTick and setImmediate?",
      answer: "process.nextTick queues a callback to run right after the current operation completes, before promise microtasks and before the event loop continues to any phase. setImmediate queues a callback for the check phase, after the poll phase of the current or next iteration. Recursive nextTick can starve I/O; recursive setImmediate cannot, because new immediates wait for the next iteration.",
      level: "intermediate",
    },
    {
      question: "Why is the order of setTimeout(fn, 0) and setImmediate(fn) non-deterministic in the main module but deterministic inside an I/O callback?",
      answer: "setTimeout(0) becomes a 1 ms timer. When the loop starts, the timers phase runs it only if 1 ms has already elapsed, which depends on process performance. Inside an I/O callback we are in the poll phase; check (immediates) comes next in the same iteration, while the timer can only run in the next iteration's timers phase, so the immediate always runs first.",
      level: "advanced",
    },
    {
      question: "In what order do nextTick callbacks and promise callbacks run, and is there any exception?",
      answer: "After each callback, Node drains the entire nextTick queue, then the entire V8 microtask queue, repeating while new nextTicks appear. So nextTick generally runs first. The exception is the top level of an ES module: module evaluation is itself inside a promise job, so promise reactions queued there run before nextTick callbacks queued alongside them.",
      level: "expert",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "event-loop-simulator",
      title: "Build an event-loop ordering simulator",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`runEventLoop(program)\` that simulates Node's scheduling and returns the array of labels in the order they run.

\`program\` is an array of operations \`{ type, label, then? }\` where \`type\` is \`"sync" | "nextTick" | "promise" | "timeout" | "immediate"\` and \`then\` is an optional array of operations that are **scheduled when this operation runs**.

Rules (Node semantics, assuming every timeout has delay 0 and has already expired):
1. *Scheduling* an op: \`sync\` runs immediately; \`nextTick\` → nextTick queue; \`promise\` → microtask queue; \`timeout\` → timer list; \`immediate\` → immediate list.
2. *Running* an op: record its label, then schedule each of its \`then\` ops in order.
3. The main script schedules the top-level ops in order. Then drain: run the whole nextTick queue, then the whole microtask queue (including newly added microtasks), and repeat while the nextTick queue is non-empty.
4. Event loop iteration: **timers phase** runs the timers that were in the list when the phase began; **check phase** runs the immediates that were in the list when the phase began. Drain (rule 3) after **each** callback. Repeat iterations until both lists are empty.`,
      requirements: ["Return labels in execution order", "Drain nextTicks before promises after every callback", "Timers/immediates added during their own phase wait for the next iteration"],
      input: `runEventLoop([
  { type: "timeout", label: "T" },
  { type: "immediate", label: "I" },
  { type: "promise", label: "P" },
  { type: "nextTick", label: "N" },
  { type: "sync", label: "S" },
])`,
      expectedOutput: `["S", "N", "P", "T", "I"]`,
      starter: `function runEventLoop(program) {
  const out = [];
  const ticks = [];
  const microtasks = [];
  let timers = [];
  let immediates = [];

  // 1. schedule(op), run(op), drain()
  // 2. schedule the main program, drain
  // 3. loop over timers and check phases

  return out;
}
`,
      hints: [
        "Write three helpers: `schedule(op)` (put op in the right queue, or `run` it if sync), `run(op)` (push label, schedule children) and `drain()`.",
        "`drain`: `do { while (ticks.length) run(ticks.shift()); while (microtasks.length) run(microtasks.shift()); } while (ticks.length);`",
        "For each phase, take a snapshot first: `const batch = timers; timers = [];` then run each callback in `batch` followed by `drain()`.",
      ],
      tests: [
        {
          description: "basic ordering from the main module",
          call: `runEventLoop([{ type: "timeout", label: "T" }, { type: "immediate", label: "I" }, { type: "promise", label: "P" }, { type: "nextTick", label: "N" }, { type: "sync", label: "S" }])`,
          expected: ["S", "N", "P", "T", "I"],
        },
        {
          description: "scheduling from inside a timer",
          call: `runEventLoop([{ type: "timeout", label: "T1", then: [{ type: "immediate", label: "I2" }, { type: "timeout", label: "T2" }, { type: "nextTick", label: "N2" }] }, { type: "immediate", label: "I1" }])`,
          expected: ["T1", "N2", "I1", "I2", "T2"],
        },
        {
          description: "nextTick scheduled by a promise runs after the microtask queue drains",
          call: `runEventLoop([{ type: "promise", label: "P1", then: [{ type: "nextTick", label: "N1" }, { type: "promise", label: "P2" }] }, { type: "nextTick", label: "N0" }])`,
          expected: ["N0", "P1", "P2", "N1"],
        },
        {
          description: "an immediate scheduled during the check phase waits for the next iteration",
          call: `runEventLoop([{ type: "immediate", label: "I1", then: [{ type: "immediate", label: "I2" }, { type: "timeout", label: "T1" }] }])`,
          expected: ["I1", "T1", "I2"],
        },
        {
          description: "sync children run immediately",
          call: `runEventLoop([{ type: "sync", label: "A", then: [{ type: "sync", label: "B" }, { type: "nextTick", label: "N" }] }, { type: "sync", label: "C" }])`,
          expected: ["A", "B", "C", "N"],
          hidden: true,
        },
        {
          description: "microtasks drained between timers",
          call: `runEventLoop([{ type: "timeout", label: "TA", then: [{ type: "promise", label: "PA" }] }, { type: "timeout", label: "TB" }])`,
          expected: ["TA", "PA", "TB"],
          hidden: true,
        },
      ],
      solution: `function runEventLoop(program) {
  const out = [];
  const ticks = [];
  const microtasks = [];
  let timers = [];
  let immediates = [];

  function schedule(op) {
    if (op.type === "sync") run(op);
    else if (op.type === "nextTick") ticks.push(op);
    else if (op.type === "promise") microtasks.push(op);
    else if (op.type === "timeout") timers.push(op);
    else if (op.type === "immediate") immediates.push(op);
  }

  function run(op) {
    out.push(op.label);
    for (const child of op.then ?? []) schedule(child);
  }

  function drain() {
    do {
      while (ticks.length) run(ticks.shift());
      while (microtasks.length) run(microtasks.shift());
    } while (ticks.length);
  }

  // Main script
  for (const op of program) schedule(op);
  drain();

  // Event loop
  while (timers.length || immediates.length) {
    const dueTimers = timers;
    timers = [];
    for (const op of dueTimers) { run(op); drain(); }

    const dueImmediates = immediates;
    immediates = [];
    for (const op of dueImmediates) { run(op); drain(); }
  }
  return out;
}`,
      explanation: "The simulator encodes the real rules: synchronous code first; after every callback the nextTick queue drains before the microtask queue, repeating if microtasks queued new ticks; each phase only processes the callbacks that were queued when it began, so work scheduled for the same phase lands in the next iteration. The second test reproduces the I/O-callback rule from a timer: the immediate scheduled inside T1 runs in the same iteration's check phase, while T2 must wait for the next timers phase.",
    },
    {
      kind: "code",
      id: "yielding-batches",
      title: "Process a queue without starving I/O",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `async function processInBatches(items, batchSize, handle)` that calls `handle(item)` for every item, but after every `batchSize` items yields to the event loop with a **macrotask** (`await new Promise((r) => setTimeout(r, 0))`, the browser-safe equivalent of `setImmediate`). Return the number of times it yielded. Yield only *between* batches (not after the last one).",
      requirements: ["Call `handle` once per item, in order", "Yield with a macrotask between batches", "Return the number of yields"],
      input: "processInBatches([1, 2, 3, 4, 5], 2, (x) => {})",
      expectedOutput: "2",
      starter: `async function processInBatches(items, batchSize, handle) {
  let yields = 0;
  for (const item of items) {
    handle(item);
    await Promise.resolve(); // microtask: does not let timers or I/O run
  }
  return yields;
}
`,
      hints: [
        "Count processed items; when `count % batchSize === 0` and items remain, yield.",
        "A microtask (`await Promise.resolve()`) never lets the loop reach timers or I/O; a `setTimeout` promise does.",
        "Test idea: a timer scheduled before processing starts should fire *during* processing if you yield correctly.",
      ],
      tests: [
        { description: "5 items in batches of 2 → 2 yields", call: "processInBatches([1, 2, 3, 4, 5], 2, () => {})", expected: 2 },
        { description: "exact multiple: 4 items in batches of 2 → 1 yield", call: "processInBatches([1, 2, 3, 4], 2, () => {})", expected: 1 },
        {
          description: "a pending timer gets to run between batches",
          call: `(async () => { const log = []; setTimeout(() => log.push("timer"), 0); await processInBatches([1, 2, 3, 4], 2, (x) => log.push(x)); return log; })()`,
          expected: [1, 2, "timer", 3, 4],
        },
        { description: "empty input → 0 yields", call: "processInBatches([], 3, () => {})", expected: 0, hidden: true },
      ],
      solution: `async function processInBatches(items, batchSize, handle) {
  let yields = 0;
  for (let i = 0; i < items.length; i++) {
    handle(items[i]);
    const done = i + 1;
    if (done % batchSize === 0 && done < items.length) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      yields++;
    }
  }
  return yields;
}`,
      explanation: "Awaiting a resolved promise only queues a microtask, which runs before the loop continues, so timers and I/O stay blocked. Awaiting a timer (or `setImmediate` in Node) ends the current callback and lets the event loop run other phases, which is why the pending timer interleaves between batches in the third test.",
    },
  ],

  quiz: [
    {
      id: "q-phase-order",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which is the correct order of the main event loop phases?",
      options: [
        "poll → timers → check → close",
        "timers → pending callbacks → poll → check → close callbacks",
        "check → timers → poll → close callbacks",
        "timers → check → poll → pending callbacks",
      ],
      answer: 1,
      explanation: "timers → pending callbacks → (idle/prepare) → poll → check → close callbacks, then the next iteration begins.",
    },
    {
      id: "q-io-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Inside an `fs.readFile` callback, what is the output?",
      code: { language: "javascript", code: `fs.readFile(file, () => {\n  setTimeout(() => console.log("T"), 0);\n  setImmediate(() => console.log("I"));\n  Promise.resolve().then(() => console.log("P"));\n  process.nextTick(() => console.log("N"));\n});` },
      options: ["N P I T", "P N I T", "N P T I", "T I N P"],
      answer: 0,
      optionNotes: [null, "In a callback (not ESM top level), nextTick drains before promises.", "From the poll phase, check (immediate) comes before the next timers phase.", "Microtask queues are drained before the loop moves to any phase."],
      explanation: "After the poll-phase callback returns: nextTick queue (N), microtasks (P), check phase (I), next iteration's timers (T).",
    },
    {
      id: "q-starvation",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which of these, run in an endless recursive pattern, would prevent incoming HTTP requests from ever being handled? (Select all that apply)",
      options: ["process.nextTick(again)", "Promise.resolve().then(again)", "setImmediate(again)", "setTimeout(again, 0)"],
      answers: [0, 1],
      explanation: "nextTick and microtask queues are drained completely before the loop continues, so endless re-queuing blocks the poll phase forever. Immediates and timers queued during their own phase run in a later iteration, letting poll run in between.",
    },
    {
      id: "q-node11",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In Node.js 11 and later, if two expired timers are run in the same timers phase, a promise resolved inside the first timer's callback runs before the second timer's callback.",
      answer: true,
      explanation: "Since Node 11, the nextTick and microtask queues are drained after each individual timer/immediate callback, matching browser behaviour.",
    },
    {
      id: "q-immediate-phase",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "In which event loop phase do `setImmediate` callbacks run? (one word)",
      accepted: ["check", "check phase"],
      explanation: "The check phase runs immediately after the poll phase.",
    },
  ],

  recap: [
    "Phases: timers → pending callbacks → idle/prepare → poll → check → close callbacks.",
    "After every callback: drain all nextTicks, then all microtasks; repeat until both are empty.",
    "Poll waits for I/O, bounded by the next timer; it does not wait if immediates are pending.",
    "From an I/O callback, setImmediate always runs before setTimeout(0); in the main module the order is undefined.",
    "Recursive nextTick/microtasks starve the loop; setImmediate does not.",
    "At the top level of an ES module, promise callbacks run before nextTick callbacks.",
  ],

  flashcards: [
    { id: "fc-phases", kind: "definition", front: "List the event loop phases in order.", back: "timers → pending callbacks → idle/prepare → poll → check → close callbacks." },
    { id: "fc-drain", kind: "concept", front: "When are the nextTick and microtask queues processed?", back: "After every individual callback (since Node 11): nextTick queue fully, then microtasks fully, repeated until both are empty." },
    { id: "fc-immediate", kind: "interview", front: "setImmediate vs setTimeout(0) inside an I/O callback?", back: "setImmediate always first: check phase follows poll in the same iteration; the timer waits for the next timers phase." },
    { id: "fc-starve", kind: "mistake", front: "Why can recursive `process.nextTick` hang a server?", back: "The nextTick queue is drained completely before the loop continues, so the poll phase (I/O) is never reached." },
    { id: "fc-zero", kind: "syntax", front: "What does `setTimeout(fn, 0)` become in Node?", back: "A 1 ms timer (delays below 1 or above 2^31-1 are set to 1)." },
  ],

  references: [
    { label: "Node.js: The Node.js Event Loop", url: "https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick" },
    { label: "Node.js: Understanding process.nextTick()", url: "https://nodejs.org/en/learn/asynchronous-work/understanding-processnexttick" },
    { label: "Node.js API: Timers", url: "https://nodejs.org/api/timers.html" },
    { label: "libuv: Design overview (the I/O loop)", url: "https://docs.libuv.org/en/v1.x/design.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Thread pool and non-blocking I/O                                  */
/* -------------------------------------------------------------------------- */

const threadPoolNonBlockingIo: Lesson = {
  slug: "thread-pool-non-blocking-io",
  title: "Non-blocking I/O and the libuv Thread Pool",
  level: "intermediate",
  minutes: 35,
  summary: "Understand blocking vs non-blocking I/O, which operations use libuv's thread pool, how pool saturation causes mysterious latency, and how to keep the event loop responsive.",
  objectives: [
    "Distinguish blocking, non-blocking, synchronous and asynchronous I/O",
    "Explain which Node APIs use the thread pool and how UV_THREADPOOL_SIZE affects them",
    "Diagnose thread-pool saturation and event-loop blocking",
    "Partition or offload CPU work and bound concurrency of async operations",
  ],
  keyConcepts: ["Blocking vs non-blocking", "Readiness vs completion I/O", "Thread pool (4 threads)", "UV_THREADPOOL_SIZE", "Pool saturation", "Event-loop delay", "Partitioning", "Offloading", "Concurrency limits"],

  what: `**Blocking I/O** makes the calling thread wait until the operation finishes (\`fs.readFileSync\`). **Non-blocking I/O** starts the operation and returns immediately; the program is notified later when the result is ready (\`fs.readFile\`, \`socket.on("data")\`).

Node achieves non-blocking behaviour in two ways:

- **OS-level async I/O** for networking. Sockets are put in non-blocking mode and watched with epoll/kqueue/IOCP. No extra threads are needed.
- **The libuv thread pool** for operations that are blocking at the OS level or CPU-heavy: file system calls, \`dns.lookup\`, async \`crypto\` (\`pbkdf2\`, \`scrypt\`, \`randomBytes\`, \`randomFill\`, \`generateKeyPair\`) and async \`zlib\`. The pool has **4 threads by default**.

Your JavaScript only sees callbacks and promises; which mechanism is used underneath determines how the operation scales.`,

  why: `Two classic production incidents come straight from this topic:

1. **Blocked event loop.** A request handler runs \`JSON.parse\` on a 50 MB body, a synchronous regex with catastrophic backtracking, or \`bcrypt.hashSync\`. Every other request (including health checks) waits; the load balancer marks the instance unhealthy.
2. **Saturated thread pool.** A service makes many concurrent \`fs\` calls or password hashes. Only 4 run at a time; the rest queue. Suddenly *unrelated* \`dns.lookup\` calls (used by \`http.request\` and \`fetch\` for hostnames) also queue behind them, and outbound HTTP latency jumps even though the network is fine.

Knowing which queue an operation waits in tells you whether to increase \`UV_THREADPOOL_SIZE\`, limit concurrency, cache, or move work to worker threads.`,

  how: `**Network request path:** \`socket.write\` tries to write directly; if the kernel buffer is full, libuv registers interest in "writable" and the poll phase resumes the write later. Reads work the same way: the kernel signals readable sockets, and the poll phase reads and emits \`'data'\`.

**Thread-pool path:** \`fs.readFile\`, \`crypto.pbkdf2\` etc. create a libuv work request and push it onto the pool's FIFO **queue**. An idle worker thread picks it up and runs the blocking call. When it finishes, the result is queued for the main thread, which runs your callback in the poll phase.

Because the queue is shared and FIFO, **all thread-pool users compete**: four slow \`pbkdf2\` calls delay a \`readFile\` and a \`dns.lookup\` queued after them.

**Sizing.** \`UV_THREADPOOL_SIZE\` (1 to 1024) must be set in the environment **before** the pool is first used, so set it when launching the process (\`UV_THREADPOOL_SIZE=16 node app.js\`) rather than in code. More threads help I/O-heavy file workloads and parallel crypto on multi-core machines, but cost memory (each thread has its own stack) and give no benefit beyond the number of CPU cores for CPU-bound work.`,

  subtopics: [
    {
      title: "Blocking vs non-blocking, sync vs async",
      body: `These are related but distinct ideas:

- **Synchronous API**: returns the result directly (\`readFileSync\`). In Node it is also blocking.
- **Asynchronous API**: returns before the result exists and delivers it later via callback, promise or event.
- **Readiness model** (epoll/kqueue): the OS tells you a socket *can* be read without blocking; you then read. Used for networking on Unix.
- **Completion model** (IOCP, io_uring): you submit an operation and the OS tells you when it *has* completed. libuv uses IOCP on Windows; the thread pool emulates completion for files on Unix.

From JavaScript, every async API looks like a completion model: you get the finished result.`,
    },
    {
      title: "Which operations use the thread pool",
      body: `| Category | Thread pool | OS async / main thread |
|---|---|---|
| File system | All async \`fs\` calls except \`fs.watch\` (uses inotify/FSEvents) | \`*Sync\` variants block the main thread |
| DNS | \`dns.lookup\` (getaddrinfo; used by \`net\`, \`http\`, \`fetch\` for hostnames) | \`dns.resolve*\` (c-ares over UDP, OS async) |
| Crypto | \`pbkdf2\`, \`scrypt\`, \`randomBytes\`, \`randomFill\`, \`generateKeyPair\`, async \`hkdf\` | \`createHash\`, \`createHmac\`, \`createCipheriv\` run synchronously on the main thread |
| Compression | Async \`zlib\` (\`gzip\`, \`brotliCompress\`, streams) | \`*Sync\` variants block |
| Network | Never | TCP, UDP, pipes, HTTP use the OS readiness API |`,
    },
    {
      title: "Diagnosing pool saturation",
      body: `Saturation looks like latency that grows with the number of concurrent pool operations while CPU on the main thread is low. Typical signals: file reads or password hashes that take *multiples* of their single-request time under load, outbound HTTP slowness that disappears when using IP addresses, and timings that cluster in "waves" of 4.

Fixes: limit concurrency of the expensive operation (a semaphore or queue), raise \`UV_THREADPOOL_SIZE\` to around the number of cores for crypto-heavy services, cache DNS results or use \`dns.resolve\`, and move CPU-heavy work to worker threads where you control the parallelism.`,
      code: {
        language: "javascript",
        filename: "saturation.mjs",
        code: `import { pbkdf2 } from "node:crypto";

const start = performance.now();
for (let i = 1; i <= 5; i++) {
  pbkdf2("secret", "salt", 500_000, 64, "sha512", () => {
    console.log(\`hash \${i}: \${Math.round(performance.now() - start)} ms\`);
  });
}
// On a 4+ core machine with the default pool size (illustrative timings):
// hash 1: 402 ms
// hash 3: 404 ms
// hash 2: 405 ms
// hash 4: 409 ms
// hash 5: 801 ms   <- waited for a free thread
// With UV_THREADPOOL_SIZE=5, all five finish at about 400 ms.`,
      },
    },
    {
      title: "Keeping the event loop responsive",
      body: `The Node docs give two strategies for CPU work on the main thread:

- **Partitioning**: split the work into chunks and yield between them (\`setImmediate\`), so other callbacks can run. Total time is unchanged, but latency for other requests stays bounded.
- **Offloading**: move work to a worker thread, child process or separate service, so the main thread only coordinates.

Also watch out for *hidden* blocking: \`JSON.parse\`/\`JSON.stringify\` of huge payloads, regular expressions with nested quantifiers (ReDoS), synchronous \`crypto\` hashing of large buffers, and \`*Sync\` APIs inside request handlers. Measure event-loop delay with \`perf_hooks.monitorEventLoopDelay()\` and alert when the p99 grows.`,
    },
  ],

  syntax: {
    body: "Sync vs callback vs promise forms of the same file operation, and how to size the pool:",
    code: {
      language: "javascript",
      code: `import fs from "node:fs";
import { readFile } from "node:fs/promises";

const a = fs.readFileSync("config.json", "utf8");          // blocks the main thread
fs.readFile("config.json", "utf8", (err, b) => { /* … */ }); // thread pool, callback
const c = await readFile("config.json", "utf8");            // thread pool, promise

// Size the pool when launching the process (not from inside the code):
// UV_THREADPOOL_SIZE=8 node server.js`,
    },
  },

  examples: [
    {
      id: "partition-work",
      title: "Partitioning: chunked work lets other callbacks run",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const yieldToLoop = () => new Promise((resolve) => setTimeout(resolve, 0));
const log = [];

// A "health check" that arrives while heavy work is running.
setTimeout(() => log.push("health check answered"), 0);

async function sumSquares(n, chunk) {
  let total = 0;
  for (let i = 1; i <= n; i++) {
    total += i * i;
    if (i % chunk === 0) {
      log.push("chunk done at " + i);
      await yieldToLoop(); // let other callbacks run
    }
  }
  return total;
}

const total = await sumSquares(30000, 10000);
log.push("total " + total);
console.log(log.join("\\n"));`,
      expectedOutput: `chunk done at 10000
health check answered
chunk done at 20000
chunk done at 30000
total 9000450005000`,
      explanation: "The pending timer (standing in for an incoming request) runs as soon as the first chunk yields, instead of waiting for all the work to finish. In Node you would yield with `setImmediate` (or `await setImmediate()` from `node:timers/promises`), which lets the poll phase handle real I/O between chunks.",
    },
    {
      id: "pool-simulation",
      title: "Simulating a 4-thread pool",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Five tasks of 400ms each, FIFO queue, N worker threads.
function simulatePool(durations, size) {
  const freeAt = new Array(size).fill(0);
  return durations.map((d) => {
    const i = freeAt.indexOf(Math.min(...freeAt)); // earliest free thread
    freeAt[i] += d;
    return freeAt[i];
  });
}

console.log("pool of 4:", simulatePool([400, 400, 400, 400, 400], 4));
console.log("pool of 5:", simulatePool([400, 400, 400, 400, 400], 5));
console.log("pool of 4, slow tasks first:", simulatePool([1000, 1000, 1000, 1000, 5], 4));`,
      expectedOutput: `pool of 4: [ 400, 400, 400, 400, 800 ]
pool of 5: [ 400, 400, 400, 400, 400 ]
pool of 4, slow tasks first: [ 1000, 1000, 1000, 1000, 1005 ]`,
      explanation: "With four threads the fifth task waits for a free thread, which is the wave pattern you see with `crypto.pbkdf2` in the previous section. The last line shows head-of-line blocking: a 5 ms file read queued behind four slow hashes takes 1005 ms.",
    },
    {
      id: "event-loop-lag",
      title: "Advanced: measuring event-loop delay",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// A simple lag probe: schedule a timer every 20ms and measure how late it fires.
// (In Node, prefer perf_hooks.monitorEventLoopDelay(), which uses a libuv timer
// and a histogram with percentiles.)
const interval = 20;
let expected = Date.now() + interval;
let maxLag = 0;
let ticks = 0;

await new Promise((resolve) => {
  const id = setInterval(() => {
    maxLag = Math.max(maxLag, Date.now() - expected);
    expected = Date.now() + interval;
    if (++ticks === 3) {
      const end = Date.now() + 120; // block the thread for 120ms
      while (Date.now() < end) {}
    }
    if (ticks === 5) { clearInterval(id); resolve(); }
  }, interval);
});

console.log("blocking was detected:", maxLag >= 100);`,
      expectedOutput: `blocking was detected: true`,
      explanation: "When the thread is blocked for 120 ms, the next interval callback fires roughly 120 ms late. Production lag monitors work the same way; `monitorEventLoopDelay()` from `node:perf_hooks` provides min/max/mean and percentiles, which you export as metrics and alert on.",
    },
    {
      id: "dns-starvation",
      title: "Real-world: thread-pool starvation slows outbound HTTP",
      level: "real-world",
      language: "javascript",
      filename: "starvation.mjs",
      code: `import { scrypt } from "node:crypto";

// 8 concurrent password hashes saturate the default 4-thread pool…
for (let i = 0; i < 8; i++) scrypt("pw" + i, "salt", 64, { N: 2 ** 16 }, () => {});

// …so this fetch waits: resolving the hostname uses dns.lookup on the same pool.
const t0 = performance.now();
await fetch("https://example.com");
console.log(\`fetch took \${Math.round(performance.now() - t0)} ms\`);

// Typical result: fetch took ~250 ms instead of ~40 ms.
// Fixes: limit hashing concurrency, raise UV_THREADPOOL_SIZE (e.g. to the core count),
// or run hashing in a worker pool sized independently of libuv's pool.`,
      explanation: "This is one of the most surprising Node performance bugs: CPU-heavy pool work delays DNS resolution because `dns.lookup` uses `getaddrinfo` on the thread pool. The fetch itself is non-blocking, but it cannot open a socket until the hostname resolves. Exact timings vary by machine, so they are shown as typical values.",
    },
  ],

  internals: `### Inside libuv's thread pool

The pool (\`src/threadpool.c\`) is created lazily on the first \`uv_queue_work\`: libuv reads \`UV_THREADPOOL_SIZE\` once, spawns that many threads (default 4, max 1024) and gives them a shared queue protected by a mutex and condition variable. Each work item has a \`work\` function (runs on a pool thread) and an \`after_work\` function (runs on the loop thread). When a worker finishes, it appends the item to a "done" queue and signals the loop via \`uv_async_send\`, which wakes \`epoll_wait\`/\`kevent\` in the poll phase.

libuv distinguishes *fast* and *slow* I/O work internally and limits how many pool threads slow work (e.g. DNS) may occupy, so that it cannot consume the entire pool; CPU work submitted by Node (crypto, zlib) still competes with file system work in the same FIFO queue.

### Why files use threads but sockets do not

Regular files are always "ready" according to epoll, so the readiness model gives no benefit: a read from a slow disk would still block. Portable async file APIs either do not exist or have caveats on many platforms, so libuv uses blocking calls on worker threads. (libuv can use **io_uring** on newer Linux kernels for some file operations; it is not enabled by default in recent releases because of kernel security concerns, so assume the thread pool.)

### Event-loop delay

\`monitorEventLoopDelay\` schedules a libuv timer at a fixed resolution and records how late each fire is into an HDR histogram. Delay is the time callbacks wait for the main thread; it rises with CPU-bound callbacks, large synchronous GC pauses and long microtask chains.`,

  mistakes: [
    {
      title: "Setting UV_THREADPOOL_SIZE from inside the program",
      explanation: "The variable is read once when the pool is created. Setting `process.env.UV_THREADPOOL_SIZE` after any `fs`, `dns.lookup` or `crypto` call has happened (including in a dependency at import time) has no effect. Set it in the launch environment.",
      wrong: { language: "javascript", code: `import fs from "node:fs";\nawait fs.promises.readFile("x");\nprocess.env.UV_THREADPOOL_SIZE = "16"; // too late` },
      right: { language: "bash", code: `UV_THREADPOOL_SIZE=16 node server.js` },
    },
    {
      title: "Unbounded Promise.all over thousands of pool operations",
      explanation: "`Promise.all(files.map(readFile))` queues every read at once. Memory grows (all results buffered) and the pool's FIFO queue delays every other user. Use a concurrency limit.",
      wrong: { language: "javascript", code: `await Promise.all(tenThousandPaths.map((p) => readFile(p)));` },
      right: { language: "javascript", code: `await mapWithConcurrency(tenThousandPaths, 16, (p) => readFile(p));` },
    },
    {
      title: "Using synchronous crypto or compression in request handlers",
      explanation: "`bcrypt.hashSync`, `crypto.pbkdf2Sync`, `zlib.gzipSync` and hashing large buffers with `createHash` block the main thread. Use the async variants (thread pool) or worker threads.",
      wrong: { language: "javascript", code: `const hash = crypto.pbkdf2Sync(password, salt, 600_000, 64, "sha512");` },
      right: { language: "javascript", code: `import { promisify } from "node:util";\nconst pbkdf2 = promisify(crypto.pbkdf2);\nconst hash = await pbkdf2(password, salt, 600_000, 64, "sha512");` },
    },
  ],

  bestPractices: [
    "Never use `*Sync` APIs on a request path; use them only at startup or in CLIs.",
    "Bound concurrency for expensive async operations (file batches, hashing, outbound calls) with a semaphore or queue.",
    "Set `UV_THREADPOOL_SIZE` at launch for crypto- or fs-heavy services, typically close to the number of available cores.",
    "Export event-loop delay (p50/p99) and thread-pool-sensitive latencies as metrics and alert on them.",
    "Cap request body sizes and stream large payloads instead of buffering and `JSON.parse`-ing them whole.",
    "Audit regular expressions applied to user input for catastrophic backtracking (ReDoS).",
  ],

  interview: [
    {
      question: "Which operations in Node.js use the libuv thread pool?",
      answer: "Asynchronous file system operations (except fs.watch), dns.lookup (getaddrinfo), CPU-intensive async crypto functions (pbkdf2, scrypt, randomBytes, randomFill, generateKeyPair) and asynchronous zlib. Network I/O does not: sockets use the OS readiness mechanism (epoll/kqueue/IOCP). The pool defaults to 4 threads, set by UV_THREADPOOL_SIZE.",
      level: "intermediate",
    },
    {
      question: "Outbound HTTP calls from your service become slow only when many users log in at once. What might be happening?",
      answer: "Login hashes passwords with async bcrypt/scrypt, which occupies the 4 thread-pool threads. Outbound requests to hostnames call dns.lookup, which also uses the pool, so they queue behind the hashes. Fixes: increase UV_THREADPOOL_SIZE, limit hashing concurrency, cache DNS or use dns.resolve, or move hashing to a dedicated worker pool.",
      level: "advanced",
    },
    {
      question: "What is the difference between partitioning and offloading CPU work?",
      answer: "Partitioning splits work into small chunks on the main thread and yields between them (setImmediate), keeping other callbacks responsive at the cost of more total latency. Offloading moves work to another thread or process (worker_threads, child_process, a separate service), freeing the main thread entirely and enabling real parallelism, at the cost of serialization and coordination overhead.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "pool-completion-times",
      title: "Compute thread-pool completion times",
      difficulty: "medium",
      language: "javascript",
      prompt: "All tasks are queued at time 0 in array order. A pool of `size` threads takes tasks FIFO; each task goes to the thread that becomes free earliest (lowest index on ties). Write `poolCompletionTimes(durations, size)` returning when each task finishes, in the original order.",
      requirements: ["FIFO assignment in array order", "Pick the earliest-free thread, lowest index on ties", "Return finish times in the input order"],
      input: "poolCompletionTimes([400, 400, 400, 400, 400], 4)",
      expectedOutput: "[400, 400, 400, 400, 800]",
      starter: `function poolCompletionTimes(durations, size) {
  // Unlimited parallelism (ignores the pool size).
  return durations.slice();
}
`,
      hints: [
        "Track an array `freeAt` of length `size`, initialised to 0.",
        "For each task find the index of the minimum value in `freeAt`.",
        "The task finishes at `freeAt[i] + duration`; store that back into `freeAt[i]`.",
      ],
      tests: [
        { description: "fifth task waits for a free thread", call: "poolCompletionTimes([400, 400, 400, 400, 400], 4)", expected: [400, 400, 400, 400, 800] },
        { description: "head-of-line blocking", call: "poolCompletionTimes([1000, 1000, 1000, 1000, 5], 4)", expected: [1000, 1000, 1000, 1000, 1005] },
        { description: "single thread is sequential", call: "poolCompletionTimes([10, 20, 30], 1)", expected: [10, 30, 60] },
        { description: "mixed durations reuse the earliest free thread", call: "poolCompletionTimes([50, 10, 30, 20, 5], 2)", expected: [50, 10, 40, 60, 55], hidden: true },
      ],
      solution: `function poolCompletionTimes(durations, size) {
  const freeAt = new Array(size).fill(0);
  return durations.map((duration) => {
    let best = 0;
    for (let i = 1; i < size; i++) {
      if (freeAt[i] < freeAt[best]) best = i;
    }
    freeAt[best] += duration;
    return freeAt[best];
  });
}`,
      explanation: "This is exactly how libuv's FIFO pool behaves when all work is queued at once: each worker picks the next item when it becomes free. In the hidden test, thread 2 finishes task 2 at 10 and takes task 3 (until 40), then task 4 (until 60); thread 1 finishes task 1 at 50 and takes task 5 (until 55).",
    },
    {
      kind: "code",
      id: "map-with-concurrency",
      title: "Bound concurrency of async operations",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `async function mapWithConcurrency(items, limit, fn)` that calls the async function `fn(item, index)` for every item with **at most `limit` calls in flight** at any time, and resolves to the results **in input order**. If any call rejects, the returned promise rejects.",
      requirements: ["Never exceed `limit` concurrent calls", "Start a new call as soon as one finishes", "Results are in input order", "Propagate rejections"],
      input: "mapWithConcurrency([1, 2, 3], 2, async (x) => x * 10)",
      expectedOutput: "[10, 20, 30]",
      starter: `async function mapWithConcurrency(items, limit, fn) {
  // Starts everything at once: no limit.
  return Promise.all(items.map((item, i) => fn(item, i)));
}
`,
      hints: [
        "Create `limit` \"runner\" async functions that share a `next` index.",
        "Each runner loops: `while (next < items.length) { const i = next++; results[i] = await fn(items[i], i); }`.",
        "`await Promise.all(runners)` then return `results`. A rejection in any runner rejects `Promise.all`.",
      ],
      tests: [
        { description: "results in input order", call: "mapWithConcurrency([1, 2, 3], 2, async (x) => x * 10)", expected: [10, 20, 30] },
        {
          description: "never more than 2 in flight",
          call: `(async () => { let active = 0, max = 0; const out = await mapWithConcurrency([1, 2, 3, 4, 5], 2, async (x) => { active++; max = Math.max(max, active); await new Promise((r) => setTimeout(r, 5)); active--; return x * 2; }); return { out, max }; })()`,
          expected: { out: [2, 4, 6, 8, 10], max: 2 },
        },
        {
          description: "order preserved when later items finish first",
          call: `mapWithConcurrency([30, 5, 15], 3, (ms) => new Promise((r) => setTimeout(() => r(ms), ms)))`,
          expected: [30, 5, 15],
        },
        {
          description: "rejection propagates",
          call: `mapWithConcurrency([1, 2, 3], 2, async (x) => { if (x === 2) throw new Error("boom"); return x; }).then(() => "resolved", (e) => e.message)`,
          expected: "boom",
          hidden: true,
        },
        { description: "empty input", call: "mapWithConcurrency([], 4, async (x) => x)", expected: [], hidden: true },
      ],
      solution: `async function mapWithConcurrency(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;

  async function runner() {
    while (next < items.length) {
      const i = next++;            // claim an index synchronously
      results[i] = await fn(items[i], i);
    }
  }

  const runners = [];
  for (let k = 0; k < Math.min(limit, items.length); k++) runners.push(runner());
  await Promise.all(runners);
  return results;
}`,
      explanation: "Each runner claims the next index synchronously (`next++` cannot be interleaved because JavaScript is single-threaded), so no item is processed twice. At most `limit` runners exist, so at most `limit` calls are in flight. Writing results by index preserves input order regardless of completion order. Libraries such as `p-limit` implement the same idea; it protects both the thread pool and downstream services.",
    },
    {
      kind: "self-check",
      id: "find-blocking-code",
      title: "Find the blocking code in a handler",
      difficulty: "medium",
      language: "javascript",
      prompt: `Review this Express-style handler and list every operation that blocks the event loop or competes for the thread pool, with a fix for each.

\`\`\`js
app.post("/export", async (req, res) => {
  const rows = JSON.parse(fs.readFileSync("/data/all-orders.json", "utf8"));
  const filtered = rows.filter((r) => /^(a+)+$/.test(r.code));
  const csv = filtered.map(toCsvLine).join("\\n");
  const gz = zlib.gzipSync(csv);
  const token = crypto.pbkdf2Sync(req.body.password, salt, 600000, 64, "sha512");
  res.set("Content-Encoding", "gzip").send(gz);
});
\`\`\``,
      requirements: ["Identify each blocking call", "Classify as main-thread blocking or pool usage", "Propose a fix"],
      hints: ["Every `*Sync` call blocks the main thread.", "Look closely at the regular expression: nested quantifiers on user-controlled data."],
      checklist: [
        "`fs.readFileSync` blocks: use `fs.promises.readFile` or, better, stream the file",
        "`JSON.parse` of a large file blocks: stream-parse or paginate from a database",
        "`/^(a+)+$/` is vulnerable to catastrophic backtracking (ReDoS): rewrite as `/^a+$/`",
        "`zlib.gzipSync` blocks: use `zlib.createGzip()` in a `pipeline` to the response",
        "`crypto.pbkdf2Sync` blocks: use async `crypto.pbkdf2` (thread pool) with bounded concurrency",
      ],
      solution: `import { pipeline } from "node:stream/promises";
import { createGzip } from "node:zlib";
import { pbkdf2 } from "node:crypto";
import { promisify } from "node:util";
const pbkdf2Async = promisify(pbkdf2);

app.post("/export", async (req, res) => {
  await pbkdf2Async(req.body.password, salt, 600000, 64, "sha512"); // thread pool
  res.set("Content-Type", "text/csv").set("Content-Encoding", "gzip");
  await pipeline(
    db.streamOrders({ codePattern: /^a+$/ }),   // stream rows instead of loading all
    toCsvTransform(),
    createGzip(),                               // async zlib on the thread pool
    res,
  );
});`,
      explanation: "Each synchronous call ran on the main thread, blocking every other request for its full duration, and the nested-quantifier regex could block for seconds on a crafted input. The fixed version streams data, compresses asynchronously and hashes on the thread pool, so the main thread only coordinates.",
    },
  ],

  quiz: [
    {
      id: "q-pool-ops",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which calls are executed on libuv's thread pool? (Select all that apply)",
      options: ["fs.promises.readFile", "dns.resolve4", "crypto.scrypt", "socket.write", "zlib.gzip (async)"],
      answers: [0, 2, 4],
      optionNotes: [null, "dns.resolve* uses c-ares over the network, not the pool.", null, "Socket writes are non-blocking OS operations on the main loop.", null],
      explanation: "Async fs, scrypt and async zlib use the pool. dns.resolve and sockets use OS async I/O.",
    },
    {
      id: "q-pool-size-env",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A developer adds `process.env.UV_THREADPOOL_SIZE = \"16\"` at the end of `server.js`, after imports that read config files. Hashing throughput does not change. Why?",
      options: [
        "The maximum pool size is 8",
        "The pool was already created by earlier fs calls, and the size is read only once",
        "Environment variables cannot be set from JavaScript",
        "UV_THREADPOOL_SIZE only affects network I/O",
      ],
      answer: 1,
      explanation: "libuv creates the pool lazily on first use and reads UV_THREADPOOL_SIZE at that moment. Set it in the launch environment.",
    },
    {
      id: "q-saturation-output",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "With the default pool size, six identical `crypto.pbkdf2` calls of ~300 ms each are started at once on an 8-core machine. Approximately when do they finish?",
      options: ["All at ~300 ms", "Four at ~300 ms, two at ~600 ms", "One every 300 ms (300, 600, … 1800)", "All at ~1800 ms"],
      answer: 1,
      explanation: "Four pool threads run four hashes in parallel; the remaining two wait for free threads and finish one \"wave\" later.",
    },
    {
      id: "q-partition",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Partitioning CPU work with `setImmediate` reduces the total time the work takes.",
      answer: false,
      explanation: "Partitioning keeps the server responsive by letting other callbacks run between chunks; the total CPU time stays the same (slightly more, due to overhead). To reduce wall-clock time you need parallelism (offloading).",
    },
  ],

  recap: [
    "Network I/O is non-blocking at the OS level; files, dns.lookup, heavy crypto and zlib use libuv's thread pool.",
    "The pool has 4 threads by default; set `UV_THREADPOOL_SIZE` (≤ 1024) at launch.",
    "All pool users share one FIFO queue, so hashes can delay file reads and DNS lookups.",
    "Blocking the main thread delays every callback; measure it with event-loop delay.",
    "Partition (chunk + yield) or offload (workers) CPU work; bound concurrency of async operations.",
  ],

  flashcards: [
    { id: "fc-pool-size", kind: "syntax", front: "How do you change the libuv thread pool size?", back: "Set `UV_THREADPOOL_SIZE` (1–1024) in the environment before the pool is first used, e.g. `UV_THREADPOOL_SIZE=8 node app.js`." },
    { id: "fc-lookup-resolve", kind: "concept", front: "`dns.lookup` vs `dns.resolve`?", back: "`lookup` uses getaddrinfo on the thread pool (honours /etc/hosts); `resolve*` queries DNS servers via c-ares, non-blocking on the main loop." },
    { id: "fc-saturation", kind: "interview", front: "Symptom of thread-pool saturation?", back: "Latency of fs/crypto/dns.lookup grows in waves of 4 under load while main-thread CPU stays low." },
    { id: "fc-partition", kind: "definition", front: "Partitioning vs offloading?", back: "Partitioning: chunk work and yield between chunks on the main thread. Offloading: run it on another thread/process." },
  ],

  references: [
    { label: "Node.js: Don't Block the Event Loop (or the Worker Pool)", url: "https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop" },
    { label: "Node.js: Overview of Blocking vs Non-Blocking", url: "https://nodejs.org/en/learn/asynchronous-work/overview-of-blocking-vs-non-blocking" },
    { label: "Node.js CLI: UV_THREADPOOL_SIZE", url: "https://nodejs.org/api/cli.html#uv_threadpool_sizesize" },
    { label: "libuv: Thread pool work scheduling", url: "https://docs.libuv.org/en/v1.x/threadpool.html" },
  ],
};

const eventLoop: Module = {
  slug: "event-loop",
  title: "The Event Loop, Thread Pool and Non-blocking I/O",
  level: "intermediate",
  introduction: `This module explains precisely how Node schedules work. You will learn the six phases of the event loop, where \`process.nextTick\` and promise microtasks run, why \`setImmediate\` and \`setTimeout(0)\` race, and how libuv's thread pool executes file system, DNS, crypto and zlib work. With that model you can predict callback order, diagnose blocked loops and saturated pools, and keep servers responsive under load.`,
  objectives: [
    "Describe each event loop phase and the callbacks it runs",
    "Predict the ordering of nextTick, microtasks, timers, immediates and I/O callbacks",
    "Explain which operations use the libuv thread pool and how to size it",
    "Detect and fix event-loop blocking and thread-pool saturation",
  ],
  lessons: [eventLoopPhases, threadPoolNonBlockingIo],
  quiz: [
    {
      id: "m-el-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "In a CommonJS file, what does this print?",
      code: { language: "javascript", code: `setImmediate(() => console.log("immediate"));\nprocess.nextTick(() => console.log("tick"));\nPromise.resolve().then(() => console.log("promise"));\nconsole.log("sync");` },
      options: ["sync tick promise immediate", "sync promise tick immediate", "tick sync promise immediate", "sync immediate tick promise"],
      answer: 0,
      explanation: "Synchronous code first, then the nextTick queue, then microtasks, then the check phase. (There is no setTimeout here, so there is no race.)",
    },
    {
      id: "m-el-poll",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What does the poll phase do when there are no pending immediates and the nearest timer is due in 50 ms?",
      options: ["Returns immediately", "Waits for I/O for up to about 50 ms, running I/O callbacks as they arrive", "Busy-loops for 50 ms", "Runs the timer early"],
      answer: 1,
      explanation: "Poll blocks in epoll/kqueue/IOCP with a timeout equal to the time until the next timer, so it wakes for I/O or when the timer becomes due.",
    },
    {
      id: "m-el-pool",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Increasing UV_THREADPOOL_SIZE makes HTTP request handling (socket reads and writes) faster.",
      answer: false,
      explanation: "Socket I/O does not use the thread pool. A larger pool helps fs, dns.lookup, crypto and zlib workloads.",
    },
    {
      id: "m-el-scenario",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A server's health checks time out while CPU is at 100% on one core, yet no request handler is slow on its own. A profile shows a function that re-schedules itself with `process.nextTick`. What is the fix?",
      options: ["Increase UV_THREADPOOL_SIZE", "Re-schedule with setImmediate so the loop reaches the poll phase between rounds", "Wrap it in a try/catch", "Use Promise.resolve().then instead of nextTick"],
      answer: 1,
      optionNotes: ["The pool is not involved.", null, "Errors are not the issue.", "Microtasks are drained completely too; this would still starve I/O."],
      explanation: "Recursive nextTick starves the event loop. setImmediate defers to the next check phase, allowing poll (I/O) to run in between.",
    },
  ],
  assignment: {
    title: "Event loop lab: predict, then measure",
    brief: "Write a set of small Node scripts that demonstrate each scheduling rule from this module, predict their output before running them, and build a lag monitor that detects blocking.",
    requirements: [
      "Script 1: nextTick vs promise vs setImmediate vs setTimeout from the main module (CommonJS) and from inside an `fs.readFile` callback, run 10 times each",
      "Script 2: the same main-module script saved as `.mjs`, showing the ESM top-level promise-before-nextTick difference",
      "Script 3: five concurrent `crypto.pbkdf2` calls with UV_THREADPOOL_SIZE unset, 2 and 8, printing completion times",
      "Script 4: a server that logs `monitorEventLoopDelay` p99 every second and an endpoint that blocks for 200 ms",
    ],
    acceptanceCriteria: [
      "Written predictions match observed output for every deterministic case",
      "You document which case (main-module timeout vs immediate) is non-deterministic and why",
      "The pbkdf2 results show the expected waves for each pool size",
      "Hitting the blocking endpoint visibly raises the logged p99 delay",
    ],
    stretchGoals: ["Rewrite the blocking endpoint with partitioning and with a worker thread, and compare p99 delay"],
  },
  summary: [
    "The loop runs timers → pending → idle/prepare → poll → check → close; nextTick then microtasks are drained after every callback.",
    "From I/O callbacks, setImmediate runs before setTimeout(0); in the main module their order is undefined.",
    "Recursive nextTick or microtasks starve I/O; setImmediate yields properly.",
    "The 4-thread libuv pool runs fs, dns.lookup, heavy crypto and zlib; saturation delays all of them.",
    "Keep the main thread free: no sync APIs per request, partition or offload CPU work, bound concurrency.",
  ],
};

export default eventLoop;
