import type { Lesson } from "@/types/content";

const eventLoopMicrotasksMacrotasks: Lesson = {
  slug: "event-loop-microtasks-macrotasks",
  title: "The Event Loop: Task Queue, Microtask Queue and Rendering",
  level: "advanced",
  minutes: 45,
  summary: "Build an exact mental model of the browser event loop: tasks (macrotasks), the microtask queue, the microtask checkpoint and the rendering steps, so you can predict any ordering puzzle and avoid blocking the UI.",
  objectives: [
    "Describe the event loop algorithm step by step",
    "Classify callbacks as tasks (macrotasks) or microtasks",
    "Predict the output order of code mixing sync code, timers, promises and async functions",
    "Explain microtask starvation and why rendering waits for the microtask queue",
    "Yield to the browser correctly when processing long-running work",
  ],
  keyConcepts: ["Event loop", "Task (macrotask)", "Task queue / task sources", "Microtask", "Microtask queue", "Microtask checkpoint", "Rendering opportunity", "requestAnimationFrame", "Starvation", "Long tasks"],

  what: `The **event loop** is the mechanism that decides *what JavaScript runs next* once the call stack is empty. It is defined by the host (the HTML specification for browsers, libuv for Node.js), not by ECMAScript.

It works with two kinds of queued work:

- **Tasks** (often called **macrotasks**): a script being run, a timer callback, a DOM event dispatch (click, input), a network callback, a \`MessageChannel\` / \`postMessage\` message. They wait in one or more **task queues**.
- **Microtasks**: promise reactions (\`then/catch/finally\` handlers and \`await\` continuations), \`queueMicrotask(fn)\` callbacks and \`MutationObserver\` callbacks. They wait in the single **microtask queue**.

The core rule: **run one task, then run every microtask until the microtask queue is empty, then (maybe) render, then repeat.**`,

  why: `Almost every "why did this log in that order?" or "why is my page frozen?" question is answered by the event loop:

- A promise handler always runs **before** a \`setTimeout(fn, 0)\` scheduled at the same moment.
- A state update in a microtask is visible before the next paint, while one in a timer may cause a flash of intermediate content.
- An infinite chain of microtasks freezes the page **harder** than an infinite chain of timers, because rendering and input never get a turn.
- Long tasks (> 50ms) hurt **Interaction to Next Paint (INP)**, a Core Web Vital; fixing them requires yielding back to the loop properly.

Framework internals (React batching, Vue's \`nextTick\`, Svelte's \`tick\`) are built on precise microtask scheduling.`,

  how: `A simplified version of the HTML event loop processing model, repeated forever:

1. **Pick a task.** Choose a task queue that has a runnable task (browsers may prioritise, e.g. user input over timers) and take its **oldest** task.
2. **Run it** to completion. The call stack is empty afterwards.
3. **Microtask checkpoint.** While the microtask queue is not empty, dequeue the oldest microtask and run it. Microtasks queued *during* this step are run in the same checkpoint.
4. **Update the rendering** if this is a rendering opportunity (typically every ~16.7ms at 60Hz, and only if something changed): run \`resize\`/\`scroll\` steps, **\`requestAnimationFrame\` callbacks**, then style recalculation, layout and paint. Microtask checkpoints also happen after each callback here.
5. If there is idle time before the next frame, run **\`requestIdleCallback\`** callbacks.

A microtask checkpoint also runs whenever the call stack empties after a callback invoked by the browser (for example between two event listeners dispatched for the same click), which is why microtasks feel "immediate".`,

  subtopics: [
    {
      title: "Microtasks vs macrotasks",
      body: `| | Macrotasks (tasks) | Microtasks |
|---|---|---|
| Examples | script, \`setTimeout\`, \`setInterval\`, UI events, \`MessageChannel\`, I/O callbacks | \`promise.then/catch/finally\`, \`await\` continuation, \`queueMicrotask\`, \`MutationObserver\` |
| Queue | several task queues (per task source) | one microtask queue |
| Per loop iteration | **one** task | **all** microtasks, including newly added ones |
| Can rendering happen between two? | yes | no |

"Macrotask" is informal vocabulary; the HTML spec just says *task*. The important difference is granularity: tasks are interleaved with rendering and input; microtasks run as a single uninterrupted batch.`,
    },
    {
      title: "The task queue(s) and task sources",
      body: `The spec defines **task sources** (timers, DOM manipulation, user interaction, networking, history traversal, posted messages). Tasks from the same source run in order, but the browser may pick between sources: Chrome, for example, prioritises input and rendering-related work. That is why you must never rely on ordering *between* a timer and, say, a \`MessageChannel\` message, while ordering among timers with the same delay is reliable.

\`setTimeout(fn, 0)\` therefore means "queue a task soon", not "run next". A pending click event may run first.`,
    },
    {
      title: "The microtask queue and the microtask checkpoint",
      body: `Microtasks run **after the current task finishes and before anything else**, in FIFO order. Because the checkpoint keeps going until the queue is empty, microtasks that queue more microtasks extend the same checkpoint. This has two consequences:

1. **Consistency:** all promise continuations triggered by one event finish before the browser renders, so users never see half-updated state.
2. **Starvation risk:** a microtask that always queues another one (e.g. a recursive \`queueMicrotask\` or promise loop) never lets the loop reach rendering, input or timers. The tab freezes even though no single function is long.`,
      code: {
        language: "javascript",
        code: `// Freezes the tab: rendering and input never get a turn
function forever() { queueMicrotask(forever); }
forever();

// Stays responsive: each step is a separate task
function polite() { setTimeout(polite, 0); }
polite();`,
      },
    },
    {
      title: "The browser event loop and rendering",
      body: `Rendering is *not* a task; it is a step the loop performs between tasks when a frame is due. Consequences:

- Changing the DOM ten times in one task causes **one** paint, not ten.
- A task that runs for 200ms delays the next frame by up to 200ms (jank). The Long Tasks API reports tasks over 50ms.
- \`requestAnimationFrame(cb)\` runs \`cb\` right **before** the next paint, which is the correct place for visual updates and animations. Unlike timers, rAF is paused in background tabs.
- To keep the page responsive during heavy work, split it into chunks and **yield** between chunks with a task (\`setTimeout\`, \`MessageChannel\`, or \`scheduler.yield()\` in Chromium-based browsers). Yielding with \`await Promise.resolve()\` does **not** help: it is a microtask, so rendering still cannot happen.`,
      code: {
        language: "javascript",
        code: `async function processInChunks(items, handle) {
  for (let i = 0; i < items.length; i++) {
    handle(items[i]);
    if (i % 500 === 0) {
      // Give the browser a chance to render and handle input.
      await (globalThis.scheduler?.yield?.() ?? new Promise((r) => setTimeout(r, 0)));
    }
  }
}`,
      },
    },
  ],

  syntax: {
    body: "The scheduling APIs, from \"as soon as possible\" to \"when idle\":",
    code: {
      language: "javascript",
      code: `queueMicrotask(fn);                 // microtask: after current task, before rendering
Promise.resolve().then(fn);         // microtask (promise reaction)
setTimeout(fn, 0);                  // task (timer task source)
const { port1, port2 } = new MessageChannel();
port1.onmessage = fn; port2.postMessage(null); // task, not clamped like nested timers
requestAnimationFrame(fn);          // before the next paint
requestIdleCallback(fn);            // when the browser is idle (not in Safari)
await scheduler.yield();            // Chromium: yield, then continue with priority`,
    },
  },

  examples: [
    {
      id: "classic-order",
      title: "Sync, microtasks, then tasks",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `console.log("1: sync start");

setTimeout(() => console.log("7: setTimeout (task)"), 0);

Promise.resolve().then(() => console.log("4: promise.then (microtask)"));

queueMicrotask(() => console.log("5: queueMicrotask (microtask)"));

(async () => {
  console.log("2: async function body (sync)");
  await null;
  console.log("6: after await (microtask)");
})();

console.log("3: sync end");`,
      expectedOutput: `1: sync start
2: async function body (sync)
3: sync end
4: promise.then (microtask)
5: queueMicrotask (microtask)
6: after await (microtask)
7: setTimeout (task)`,
      explanation: "The script is the current task, so all synchronous code runs first. Then the microtask checkpoint runs the three microtasks in the order they were queued (the `await` continuation was queued last). Only then does the loop pick the timer task.",
    },
    {
      id: "nested-microtasks",
      title: "Microtasks queued by microtasks run in the same checkpoint",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `setTimeout(() => console.log("timeout"), 0);

Promise.resolve().then(() => {
  console.log("micro 1");
  Promise.resolve().then(() => console.log("micro 1 → nested micro"));
});

Promise.resolve().then(() => console.log("micro 2"));`,
      expectedOutput: `micro 1
micro 2
micro 1 → nested micro
timeout`,
      explanation: "The nested microtask is appended to the end of the microtask queue, behind \"micro 2\". The checkpoint keeps draining until the queue is empty, so even the nested microtask runs before the timer task.",
    },
    {
      id: "checkpoint-per-task",
      title: "One task, then a full microtask checkpoint",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `setTimeout(() => {
  console.log("task A");
  Promise.resolve().then(() => console.log("  microtask queued by A"));
}, 0);

setTimeout(() => {
  console.log("task B");
  Promise.resolve().then(() => console.log("  microtask queued by B"));
}, 0);`,
      expectedOutput: `task A
  microtask queued by A
task B
  microtask queued by B`,
      explanation: "Both timers are due at the same time, but the loop runs only one task per iteration and drains microtasks before taking the next one. (Node.js before v11 ran all due timers first, which printed both tasks before both microtasks; modern Node.js matches browsers.)",
    },
    {
      id: "interview-puzzle",
      title: "The classic interview puzzle",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `async function a1() {
  console.log("a1 start");
  await a2();
  console.log("a1 end");
}
async function a2() {
  console.log("a2");
}

console.log("script start");
setTimeout(() => console.log("setTimeout"), 0);
a1();
new Promise((resolve) => {
  console.log("promise executor");
  resolve();
})
  .then(() => console.log("then 1"))
  .then(() => console.log("then 2"));
console.log("script end");`,
      expectedOutput: `script start
a1 start
a2
promise executor
script end
a1 end
then 1
then 2
setTimeout`,
      explanation: "Synchronous parts: `a1` runs until its `await`, `a2` runs fully, and the promise executor runs. Microtasks: `a2()` returned an already-fulfilled native promise, so the `a1` continuation is queued first; then `then 1`, whose completion queues `then 2`. The timer runs last. Engines before 2019 needed extra ticks for `await`, which is why old blog posts show a different order.",
    },
    {
      id: "starvation",
      title: "Microtask starvation (bounded demo)",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `let count = 0;
setTimeout(() => console.log("timer finally ran after", count, "microtasks"), 0);

function spin() {
  count++;
  if (count < 10000) queueMicrotask(spin); // each microtask queues another
}
queueMicrotask(spin);`,
      expectedOutput: `timer finally ran after 10000 microtasks`,
      explanation: "The timer was due immediately, but the loop cannot take a task until the microtask queue is empty. With an unbounded condition, it would never run, and in a browser neither would rendering or input handlers.",
    },
    {
      id: "yield-correctly",
      title: "Real-world: yielding with a task, not a microtask",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `let otherTaskRan = false;
setTimeout(() => { otherTaskRan = true; }, 0); // stands in for input/render work

await Promise.resolve(); // microtask "yield"
console.log("after microtask yield, other task ran:", otherTaskRan);

await new Promise((resolve) => setTimeout(resolve, 0)); // task yield
console.log("after task yield, other task ran:", otherTaskRan);`,
      expectedOutput: `after microtask yield, other task ran: false
after task yield, other task ran: true`,
      explanation: "Awaiting a resolved promise resumes in the same microtask checkpoint, so nothing else (no other task, no rendering) gets a turn. Awaiting a timer ends the current task, letting the loop process pending tasks and render. Use task-based yielding (or `scheduler.yield()`) when breaking up long work.",
    },
  ],

  visualization: {
    id: "js-event-loop",
    caption: "Step through code that mixes `setTimeout`, `Promise.then` and `queueMicrotask`. Watch the call stack empty, the microtask queue drain completely (including newly added microtasks), and only then a single task move from the task queue onto the stack.",
  },

  internals: `### The HTML processing model (abridged)

Each *event loop* has one or more **task queues** (actually *sets* of tasks; the browser picks the first runnable task from a chosen queue), one **microtask queue**, and a *currently running task*. The loop:

1. Picks a task queue (implementation-defined) and the oldest runnable task in it.
2. Runs it; records task duration for the Long Tasks API.
3. **Performs a microtask checkpoint**: drains the microtask queue, then cleans up IndexedDB transactions, then notifies rejected promises (this is where \`unhandledrejection\` events are queued).
4. If it is a window event loop and a rendering opportunity: for each document, runs resize, scroll, media query, animation and fullscreen steps, **runs animation frame callbacks**, updates intersection observations, and paints.
5. If idle, runs idle-period algorithms (\`requestIdleCallback\`).

### Where ECMAScript fits

ECMAScript defines **jobs** (PromiseReactionJob, PromiseResolveThenableJob) and the abstract operation *HostEnqueuePromiseJob*. The HTML spec implements that operation by queueing a microtask. So "promise callbacks are microtasks" is a browser/Node host decision that both hosts made the same way.

### Workers and multiple loops

Each window (or group of same-origin windows), each Web Worker and each Node.js worker thread has **its own** event loop and microtask queue. They communicate only by posting messages, which arrive as tasks.

### Measuring

DevTools' Performance panel shows tasks as grey bars with red corners for long tasks; the \`PerformanceObserver\` for \`longtask\` and \`long-animation-frame\` (LoAF) entries reports them in the field.`,

  mistakes: [
    {
      title: "Assuming setTimeout(fn, 0) runs before promise callbacks",
      explanation: "Timers are tasks; promise callbacks are microtasks, which always run first after the current task.",
      wrong: { language: "javascript", code: `setTimeout(() => (ready = true), 0);\nPromise.resolve().then(() => console.log(ready)); // false, not true` },
      right: { language: "javascript", code: `Promise.resolve()\n  .then(() => { ready = true; })\n  .then(() => console.log(ready)); // true` },
    },
    {
      title: "Yielding with a microtask to keep the UI responsive",
      explanation: "`await Promise.resolve()` inside a long loop never lets the browser render or handle input. Yield with a task (setTimeout/MessageChannel) or `scheduler.yield()`.",
      wrong: { language: "javascript", code: `for (const row of rows) {\n  renderRow(row);\n  await Promise.resolve(); // still one long uninterrupted checkpoint\n}` },
      right: { language: "javascript", code: `for (let i = 0; i < rows.length; i++) {\n  renderRow(rows[i]);\n  if (i % 200 === 0) await new Promise((r) => setTimeout(r, 0));\n}` },
    },
    {
      title: "Recursive promise loops",
      explanation: "A polling or processing loop built purely from promise recursion without any task boundary starves the event loop. Insert a timer between iterations.",
    },
    {
      title: "Doing visual updates in setTimeout instead of requestAnimationFrame",
      explanation: "Timers are not aligned with frames, so animations stutter or do redundant work between paints. rAF runs exactly once per frame before paint, and pauses in hidden tabs.",
      wrong: { language: "javascript", code: `setInterval(() => { box.style.transform = \`translateX(\${x++}px)\`; }, 16);` },
      right: { language: "javascript", code: `function frame() {\n  box.style.transform = \`translateX(\${x++}px)\`;\n  requestAnimationFrame(frame);\n}\nrequestAnimationFrame(frame);` },
    },
  ],

  bestPractices: [
    "Use microtasks (`queueMicrotask`, promises) to batch work that must complete before the next render.",
    "Use tasks (`setTimeout`, `MessageChannel`, `scheduler.yield()`) to yield to rendering and input during long work.",
    "Keep each task under ~50ms; split or move heavy computation to a Web Worker.",
    "Put visual updates in `requestAnimationFrame` and non-urgent work in `requestIdleCallback`.",
    "Never depend on ordering between different task sources; only rely on documented guarantees (microtasks before tasks, FIFO within a queue).",
  ],

  interview: [
    {
      question: "Explain the event loop in a few sentences.",
      answer: "JavaScript runs on a single call stack. The event loop repeatedly takes one task from a task queue (script, timer, event, I/O callback) and runs it to completion. After each task it drains the microtask queue completely (promise reactions, queueMicrotask, MutationObserver). In browsers it then renders if a frame is due (rAF callbacks, style, layout, paint), and repeats.",
      level: "intermediate",
    },
    {
      question: "What is the difference between microtasks and macrotasks?",
      answer: "Macrotasks (tasks) are queued by host APIs like timers, events and I/O, and one runs per loop iteration with rendering possible in between. Microtasks are promise reactions and queueMicrotask callbacks; all of them, including newly queued ones, run right after the current task before anything else. So microtasks have higher priority but can starve the loop.",
      level: "intermediate",
    },
    {
      question: "Why can an infinite microtask loop freeze the page while an infinite setTimeout loop does not?",
      answer: "The microtask checkpoint runs until the queue is empty; if each microtask queues another, the checkpoint never ends, so the loop never reaches rendering or input. A setTimeout loop schedules a new task each time, and the loop renders and handles events between tasks.",
      level: "advanced",
    },
    {
      question: "Where does requestAnimationFrame run relative to tasks and microtasks?",
      answer: "rAF callbacks run during the 'update the rendering' step, after a task and its microtask checkpoint, right before style/layout/paint, at most once per frame. Microtasks queued inside a rAF callback run before the next rAF callback or paint.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "micro-macro-helpers",
      title: "Micro and macro deferral helpers",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write two helpers that run a function later and return a promise of its result: `micro(fn)` must use `queueMicrotask`, and `macro(fn)` must use `setTimeout(…, 0)`. Both must propagate exceptions thrown by `fn` as rejections.",
      requirements: ["micro uses queueMicrotask", "macro uses setTimeout 0", "Both resolve with fn's return value", "Both reject if fn throws"],
      input: "log order of macro(), micro(), and a sync push",
      expectedOutput: `["sync", "micro", "macro"]`,
      starter: `function micro(fn) {
  return Promise.resolve(fn());
}

function macro(fn) {
  return Promise.resolve(fn());
}
`,
      hints: [
        "Return `new Promise((resolve, reject) => queueMicrotask(() => { ... }))`.",
        "Inside, `try { resolve(fn()); } catch (e) { reject(e); }`. Do the same with setTimeout for macro.",
      ],
      tests: [
        { description: "ordering: sync, micro, macro", call: "(async () => { const log = []; const m = macro(() => log.push('macro')); const u = micro(() => log.push('micro')); log.push('sync'); await Promise.all([m, u]); return log; })()", expected: ["sync", "micro", "macro"] },
        { description: "micro resolves with the result", call: "micro(() => 21 * 2)", expected: 42 },
        { description: "macro rejects when fn throws", call: "macro(() => { throw new Error('bad'); }).catch((e) => e.message)", expected: "bad" },
        { description: "micro runs after already-queued microtasks", call: "(async () => { const log = []; Promise.resolve().then(() => log.push('then')); await micro(() => log.push('micro')); return log; })()", expected: ["then", "micro"], hidden: true },
      ],
      solution: `function micro(fn) {
  return new Promise((resolve, reject) => {
    queueMicrotask(() => {
      try { resolve(fn()); } catch (e) { reject(e); }
    });
  });
}

function macro(fn) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      try { resolve(fn()); } catch (e) { reject(e); }
    }, 0);
  });
}`,
      explanation: "`queueMicrotask` appends to the microtask queue, so `fn` runs after the current synchronous code and any earlier microtasks. `setTimeout` creates a task, which only runs after the whole microtask queue is drained. Wrapping in try/catch converts exceptions into rejections.",
    },
    {
      kind: "code",
      id: "microtask-batcher",
      title: "Batch updates in a microtask (how frameworks batch)",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `createBatcher(flush)` returning `{ add(item) }`. All items added during the same synchronous run must be delivered together in **one** call `flush(items)` in a microtask. Items added later (after that microtask) start a new batch. This is how UI libraries coalesce many state updates into one render.",
      requirements: ["Schedule at most one microtask per batch", "flush receives items in insertion order", "A new batch starts after flushing"],
      input: "add(1); add(2); add(3)  // in one synchronous run",
      expectedOutput: "flush([1, 2, 3]) called once",
      starter: `function createBatcher(flush) {
  return {
    add(item) {
      queueMicrotask(() => flush([item]));
    },
  };
}
`,
      hints: [
        "Keep a `pending` array and a `scheduled` boolean in the closure.",
        "In `add`, push the item; if not yet scheduled, set `scheduled = true` and `queueMicrotask(run)`.",
        "In `run`, copy and clear `pending`, reset `scheduled`, then call `flush(copy)`.",
      ],
      tests: [
        { description: "one flush per synchronous run", call: "(async () => { const calls = []; const b = createBatcher((items) => calls.push(items)); b.add(1); b.add(2); b.add(3); await null; await null; return calls; })()", expected: [[1, 2, 3]] },
        { description: "separate runs produce separate batches", call: "(async () => { const calls = []; const b = createBatcher((items) => calls.push(items)); b.add('a'); await new Promise((r) => setTimeout(r, 0)); b.add('b'); b.add('c'); await new Promise((r) => setTimeout(r, 0)); return calls; })()", expected: [["a"], ["b", "c"]] },
        { description: "flush happens asynchronously", call: "(() => { let flushed = false; const b = createBatcher(() => { flushed = true; }); b.add(1); return flushed; })()", expected: false },
        { description: "items added inside flush go to the next batch", call: "(async () => { const calls = []; const b = createBatcher((items) => { calls.push(items); if (items[0] === 1) b.add(2); }); b.add(1); await new Promise((r) => setTimeout(r, 0)); return calls; })()", expected: [[1], [2]], hidden: true },
      ],
      solution: `function createBatcher(flush) {
  let pending = [];
  let scheduled = false;

  function run() {
    const items = pending;
    pending = [];
    scheduled = false;
    flush(items);
  }

  return {
    add(item) {
      pending.push(item);
      if (!scheduled) {
        scheduled = true;
        queueMicrotask(run);
      }
    },
  };
}`,
      explanation: "The first `add` in a synchronous run schedules a single microtask; later adds just append. When the microtask runs, the batch is swapped out *before* calling `flush`, so items added during `flush` start a fresh batch with its own microtask. Because microtasks run before rendering, the batched update is still visible in the next frame.",
    },
    {
      kind: "code",
      id: "mini-event-loop",
      title: "Build a mini event loop simulator",
      difficulty: "expert",
      language: "javascript",
      prompt: `Implement \`class MiniLoop\` with virtual time (no real timers):

- \`setTimeout(fn, delay = 0)\`: schedule a task due at \`now + delay\`.
- \`queueMicrotask(fn)\`: append a microtask.
- \`run()\`: first drain microtasks; then repeatedly take the task with the **smallest due time** (ties: earliest scheduled), set \`now\` to its due time, run it, and **drain all microtasks** (including ones queued by microtasks) before the next task. Stop when both queues are empty.

Callbacks may schedule more tasks and microtasks on the same loop.`,
      requirements: ["Virtual clock `now` starts at 0", "Tasks ordered by due time, then insertion order", "Full microtask drain after each task", "Nested scheduling works"],
      input: "loop.setTimeout(() => log('t1'), 10); loop.queueMicrotask(() => log('m1')); loop.run()",
      expectedOutput: `["m1", "t1"]`,
      starter: `class MiniLoop {
  constructor() {
    this.now = 0;
    this.tasks = [];
    this.microtasks = [];
  }
  setTimeout(fn, delay = 0) {
    this.tasks.push(fn);
  }
  queueMicrotask(fn) {
    this.microtasks.push(fn);
  }
  run() {
    while (this.tasks.length) this.tasks.shift()();
    while (this.microtasks.length) this.microtasks.shift()();
  }
}
`,
      hints: [
        "Store tasks as `{ fn, due: this.now + delay, seq: this.seq++ }`.",
        "Write `drain()` that loops `while (this.microtasks.length) this.microtasks.shift()()`: new microtasks are picked up automatically.",
        "In `run`, drain first, then loop: sort tasks by `due` then `seq`, shift the first, set `now`, run it, drain.",
      ],
      tests: [
        { description: "microtasks before tasks", call: "(() => { const log = []; const l = new MiniLoop(); l.setTimeout(() => log.push('t1'), 10); l.queueMicrotask(() => log.push('m1')); l.run(); return log; })()", expected: ["m1", "t1"] },
        { description: "tasks ordered by due time then insertion", call: "(() => { const log = []; const l = new MiniLoop(); l.setTimeout(() => log.push('a'), 20); l.setTimeout(() => log.push('b'), 5); l.setTimeout(() => log.push('c'), 5); l.run(); return log; })()", expected: ["b", "c", "a"] },
        { description: "microtasks drain between tasks", call: "(() => { const log = []; const l = new MiniLoop(); l.setTimeout(() => { log.push('A'); l.queueMicrotask(() => log.push('micro A')); }); l.setTimeout(() => log.push('B')); l.run(); return log; })()", expected: ["A", "micro A", "B"] },
        { description: "nested microtasks run before next task; time advances", call: "(() => { const log = []; const l = new MiniLoop(); l.setTimeout(() => { log.push('t@' + l.now); l.setTimeout(() => log.push('t2@' + l.now), 5); }, 10); l.queueMicrotask(() => { log.push('m1'); l.queueMicrotask(() => log.push('m2')); }); l.run(); return log; })()", expected: ["m1", "m2", "t@10", "t2@15"] },
        { description: "timer scheduled later with shorter delay can run earlier", call: "(() => { const log = []; const l = new MiniLoop(); l.setTimeout(() => log.push('long'), 30); l.setTimeout(() => { log.push('first'); l.setTimeout(() => log.push('short'), 5); }, 10); l.run(); return log; })()", expected: ["first", "short", "long"], hidden: true },
      ],
      solution: `class MiniLoop {
  constructor() {
    this.now = 0;
    this.seq = 0;
    this.tasks = [];
    this.microtasks = [];
  }
  setTimeout(fn, delay = 0) {
    this.tasks.push({ fn, due: this.now + delay, seq: this.seq++ });
  }
  queueMicrotask(fn) {
    this.microtasks.push(fn);
  }
  drain() {
    while (this.microtasks.length) this.microtasks.shift()();
  }
  run() {
    this.drain();
    while (this.tasks.length) {
      this.tasks.sort((a, b) => a.due - b.due || a.seq - b.seq);
      const task = this.tasks.shift();
      this.now = task.due;
      task.fn();
      this.drain();
    }
  }
}`,
      explanation: "The simulator encodes the two rules that explain every ordering puzzle: one task at a time, chosen by due time (FIFO on ties), and a full microtask drain after every task (the `while` loop naturally includes microtasks queued during the drain). A real implementation would use a min-heap instead of sorting, as Node.js does for its timer lists.",
    },
  ],

  quiz: [
    {
      id: "q-basic-order",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is logged?",
      code: { language: "javascript", code: `setTimeout(() => console.log("T"), 0);\nPromise.resolve().then(() => console.log("P"));\nconsole.log("S");` },
      options: ["T P S", "S T P", "S P T", "P S T"],
      answer: 2,
      explanation: "Synchronous code first (S), then the microtask (P), then the timer task (T).",
    },
    {
      id: "q-nested",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "javascript", code: `setTimeout(() => console.log(1), 0);\nqueueMicrotask(() => {\n  console.log(2);\n  setTimeout(() => console.log(3), 0);\n  queueMicrotask(() => console.log(4));\n});\nconsole.log(5);` },
      options: ["5 2 4 1 3", "5 2 1 4 3", "2 5 4 1 3", "5 1 2 4 3"],
      answer: 0,
      explanation: "Sync 5; microtask 2 queues microtask 4 (runs in the same checkpoint) and timer 3 (queued after timer 1). Then tasks: 1, then 3.",
    },
    {
      id: "q-classify",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these schedule **microtasks**? (Select all that apply)",
      options: ["promise.then(fn)", "setTimeout(fn, 0)", "queueMicrotask(fn)", "MutationObserver callbacks", "A click event listener", "The continuation after `await`"],
      answers: [0, 2, 3, 5],
      explanation: "Promise reactions (including await continuations), queueMicrotask and MutationObserver use the microtask queue. Timers and UI events are tasks.",
    },
    {
      id: "q-render",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "The browser can repaint between two microtasks of the same checkpoint.",
      answer: false,
      explanation: "Rendering happens only after the microtask queue is fully drained. That is why microtask-based updates are never visible half-done, and why endless microtasks freeze the page.",
    },
    {
      id: "q-yield",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A loop processes 50,000 rows and the page freezes. Which change lets the browser paint progress updates?",
      options: [
        "Add `await Promise.resolve()` every 500 rows",
        "Add `await new Promise((r) => setTimeout(r, 0))` every 500 rows",
        "Wrap the loop body in queueMicrotask",
        "Make the function async without adding awaits",
      ],
      answer: 1,
      optionNotes: ["A microtask yield keeps the checkpoint going; no render happens.", null, "Still microtasks: no rendering opportunity.", "An async function without await runs synchronously."],
      explanation: "Only yielding with a task ends the current task, giving the loop a chance to render and process input before continuing.",
    },
    {
      id: "q-raf",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which browser API schedules a callback to run right before the next repaint? (Function name only.)",
      accepted: ["requestAnimationFrame", "requestAnimationFrame()", "window.requestAnimationFrame"],
      explanation: "`requestAnimationFrame` callbacks run in the rendering step, once per frame, before style, layout and paint.",
    },
  ],

  recap: [
    "Event loop: run one task → drain all microtasks → render if a frame is due → repeat.",
    "Tasks: script, timers, events, messages, I/O. Microtasks: promise reactions, await continuations, queueMicrotask, MutationObserver.",
    "Microtasks queued during the checkpoint run in the same checkpoint; this can starve the loop.",
    "Rendering happens between tasks, never between microtasks; rAF runs right before paint.",
    "Yield with a task (setTimeout, MessageChannel, scheduler.yield) to keep the UI responsive.",
  ],

  flashcards: [
    { id: "fc-loop-rule", kind: "concept", front: "The event loop's core rule", back: "One task, then the entire microtask queue, then maybe render. Repeat." },
    { id: "fc-micro-list", kind: "definition", front: "Microtask sources", back: "Promise reactions (then/catch/finally, await), queueMicrotask, MutationObserver." },
    { id: "fc-starvation", kind: "mistake", front: "Microtask starvation", back: "Microtasks that keep queueing microtasks prevent tasks, input and rendering from ever running." },
    { id: "fc-yield", kind: "interview", front: "How do you yield to the browser during long work?", back: "End the task: `await new Promise(r => setTimeout(r))`, MessageChannel, or `scheduler.yield()`. Not `await Promise.resolve()`." },
    { id: "fc-raf", kind: "syntax", front: "When does requestAnimationFrame run?", back: "In the rendering step, once per frame, just before style/layout/paint; paused in hidden tabs." },
  ],

  references: [
    { label: "HTML Standard: Event loops", url: "https://html.spec.whatwg.org/multipage/webappapis.html#event-loops" },
    { label: "MDN: Using microtasks (queueMicrotask guide)", url: "https://developer.mozilla.org/en-US/docs/Web/API/HTML_DOM_API/Microtask_guide" },
    { label: "MDN: In depth: Microtasks and the JavaScript runtime environment", url: "https://developer.mozilla.org/en-US/docs/Web/API/HTML_DOM_API/Microtask_guide/In_depth" },
    { label: "web.dev: Optimize long tasks", url: "https://web.dev/articles/optimize-long-tasks" },
  ],
};

export default eventLoopMicrotasksMacrotasks;
