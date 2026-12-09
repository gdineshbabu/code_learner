import type { Lesson } from "@/types/content";

const eventLoopPerformanceAndProfiling: Lesson = {
  slug: "event-loop-performance-and-profiling",
  title: "Event Loop Performance and Performance Profiling",
  level: "advanced",
  minutes: 50,
  summary: "Keep the main thread responsive by breaking up long tasks, yielding correctly and moving heavy work off-thread, and measure performance with the Performance API, DevTools and Node.js profilers instead of guessing.",
  objectives: [
    "Explain why long tasks hurt responsiveness (INP) and frame rate",
    "Break work into chunks and yield to the event loop with tasks, not microtasks",
    "Avoid layout thrashing and decide when to move work to a Web Worker",
    "Measure code with performance.now(), marks, measures and PerformanceObserver",
    "Record and read a DevTools Performance profile and a Node.js CPU profile",
  ],
  keyConcepts: ["Long task", "Main thread", "INP", "Total Blocking Time", "Yielding", "scheduler.yield()", "Layout thrashing", "performance.mark/measure", "PerformanceObserver", "Flame chart"],

  what: `The browser runs your JavaScript, style calculation, layout, paint and input handling on **one main thread**, driven by the event loop (Module 11). While a task is running, nothing else on that thread can happen: clicks wait, animations freeze, the next frame is not painted. Node.js has the same constraint: while one request handler computes, every other request waits.

**Event loop performance** is the discipline of keeping each task short so the loop keeps turning. **Performance profiling** is how you find out *which* code is slow: measuring with the Performance API, recording flame charts in DevTools and CPU profiles in Node.js, and reading real-user metrics, rather than guessing.`,

  why: `At 60 Hz a frame lasts 16.7 ms; at 120 Hz, 8.3 ms. The browser counts any task over **50 ms** as a **long task**. Google's Core Web Vitals measure responsiveness with **Interaction to Next Paint (INP)**: the delay from a user's click or key press until the next frame is painted, with "good" being **200 ms or less** at the 75th percentile. A single 300 ms JSON transform in a click handler fails that, no matter how fast the network is.

On servers, one CPU-heavy request (a big \`JSON.parse\`, a synchronous regex on user input, sorting 1 million rows) blocks all concurrent requests, so latency spikes for everyone. Profiling matters because intuition about where time goes is usually wrong: the culprit is often a library call, a forced layout or GC, not the loop you suspected.`,

  how: `Three levers keep the event loop healthy:

1. **Do less**: better algorithms (Big O lesson), memoization, debouncing/throttling, skipping work for off-screen content.
2. **Split it up**: process work in chunks and **yield** between them with a *task* (\`setTimeout\`, \`MessageChannel\`, or \`scheduler.yield()\`) so input and rendering can run in between. Yielding with a microtask (\`await Promise.resolve()\`) does **not** help, because the microtask queue is drained before the browser can do anything else.
3. **Move it elsewhere**: Web Workers in the browser, \`worker_threads\` in Node.js, or the server.

To know which lever to pull, **measure**: wrap suspect code in \`performance.mark()\`/\`performance.measure()\`, observe long tasks and long animation frames with \`PerformanceObserver\`, and record a profile to see the call stacks that consume the time.`,

  subtopics: [
    {
      title: "Long tasks, frames and INP",
      body: `Every interaction goes through three phases, and INP measures all of them:

| Phase | What delays it |
|---|---|
| **Input delay** | another task already running when the user clicks |
| **Processing time** | your event handlers |
| **Presentation delay** | style, layout and paint work your handler caused |

The **50 ms** long-task threshold comes from the RAIL model: if no task is longer than 50 ms, any input waits at most 50 ms before its handler starts, leaving budget to stay under 100 ms of perceived latency. **Total Blocking Time (TBT)**, a lab metric in Lighthouse, sums the part of each long task beyond 50 ms between first paint and interactive.`,
    },
    {
      title: "Yielding to the event loop",
      body: `Yielding means ending the current task and continuing in a new one, so queued input and rendering can run in between:

- \`await new Promise((r) => setTimeout(r, 0))\`: universal, but nested timers are clamped to ≥ 4 ms and the continuation goes to the *back* of the task queue.
- \`await scheduler.yield()\`: Chromium 129+ (and Firefox behind a flag at the time of writing). The continuation gets **priority** over other queued tasks, so your work is not starved by third-party scripts. Feature-detect it.
- \`requestAnimationFrame\`: for work that must happen right before the next paint (visual updates), not for general chunking.
- \`requestIdleCallback\`: for low-priority work (analytics, prefetching) that can wait until the browser is idle.

A common pattern is **time-budgeted chunking**: process items until about 5–10 ms have passed, then yield.`,
      code: {
        language: "javascript",
        code: `function yieldToMain() {
  if (globalThis.scheduler?.yield) return scheduler.yield();
  return new Promise((resolve) => setTimeout(resolve, 0));
}

async function processAll(items, handle, budgetMs = 8) {
  let deadline = performance.now() + budgetMs;
  for (const item of items) {
    handle(item);
    if (performance.now() >= deadline) {
      await yieldToMain();
      deadline = performance.now() + budgetMs;
    }
  }
}`,
      },
    },
    {
      title: "Rendering costs: layout thrashing and batching DOM work",
      body: `Reading a layout property (\`offsetHeight\`, \`getBoundingClientRect()\`, \`scrollTop\`, \`getComputedStyle\`) after a DOM write forces the browser to run style and layout **synchronously** (a *forced reflow*). Doing that inside a loop, write-read-write-read, is **layout thrashing** and can turn a 2 ms update into 200 ms (Module 12, DOM Fundamentals, shows the pattern).

Fixes: batch all reads, then all writes; build lists in a \`DocumentFragment\` or with one \`replaceChildren\` call; animate \`transform\` and \`opacity\` (compositor-only) instead of \`top\`/\`width\`; use CSS \`content-visibility: auto\` so off-screen sections skip rendering; and **virtualise** long lists (render only the ~30 visible rows of a 10,000-row table). In DevTools such reflows show up as purple **Layout** blocks with a "Forced reflow" warning.`,
    },
    {
      title: "Moving work off the main thread",
      body: `Some work cannot be made short: parsing a 50 MB CSV, image processing, syntax highlighting a large file, cryptography. Run it in a **Web Worker** (Module 12, *Observers and Workers*) and send results back with \`postMessage\`. Remember the trade-offs: data is copied with structured clone unless you **transfer** \`ArrayBuffer\`s, workers cannot touch the DOM, and spinning one up costs a few milliseconds, so reuse a worker (or a pool) for repeated jobs.

In Node.js, use \`worker_threads\` (or a pool such as Piscina) for CPU-bound work; asynchronous I/O is already off-thread in libuv. Also avoid synchronous APIs (\`fs.readFileSync\`, \`crypto.pbkdf2Sync\`, \`zlib.gzipSync\`) inside request handlers, and beware regular expressions with catastrophic backtracking on user input (ReDoS).`,
    },
    {
      title: "Measuring with the Performance API",
      body: `- \`performance.now()\`: a monotonic, high-resolution timestamp in milliseconds since the page (or process) started. Unlike \`Date.now()\`, it never jumps when the system clock changes. Browsers coarsen it (to 5 µs to 100 µs) to mitigate timing attacks.
- \`performance.mark(name)\` / \`performance.measure(name, startMark, endMark)\`: named User Timing entries that **appear in the DevTools Performance panel** as a "Timings" track, so your own labels line up with the flame chart.
- \`new PerformanceObserver(cb).observe({ type, buffered: true })\`: subscribe to entries such as \`"longtask"\`, \`"long-animation-frame"\` (LoAF, Chrome 123+, includes script attribution), \`"event"\` (interaction timing used for INP), \`"largest-contentful-paint"\`, \`"resource"\` and \`"measure"\`.
- In production, collect real-user metrics (RUM) with the \`web-vitals\` library and send them to your analytics; lab tools like Lighthouse only approximate users on slow phones.`,
    },
    {
      title: "Profiling with DevTools and Node.js",
      body: `**Browser (Chrome DevTools → Performance):**

1. Use an Incognito window (no extensions), enable **CPU: 4× slowdown** to approximate a mid-range phone.
2. Click record, perform the slow interaction, stop.
3. In the **Main** track, long tasks have a red corner. The **flame chart** shows call stacks over time: width = time, depth = call nesting. Click a wide bar to see its source location.
4. The **Bottom-Up** tab sorts functions by **self time** (time spent in the function itself); **Call Tree** shows **total time** including callees. Start with the largest self time.
5. Look for purple (layout/style), green (paint) and yellow (scripting) blocks, and for "GC" entries that indicate allocation pressure.

**Node.js:** \`node --cpu-prof app.js\` writes a \`.cpuprofile\` you can open in DevTools; \`node --inspect\` lets you profile live from \`chrome://inspect\`; \`perf_hooks.monitorEventLoopDelay()\` reports event-loop lag percentiles; tools like Clinic.js and 0x render flame graphs.

**Benchmarking pitfalls:** warm up before timing (the JIT optimises hot code), run many iterations and report the median, use the result so the optimiser cannot delete the work, and compare in the target environment rather than trusting micro-benchmarks.`,
    },
  ],

  syntax: {
    body: "The Performance API calls you will use most:",
    code: {
      language: "javascript",
      code: `const t0 = performance.now();
doWork();
console.log(\`doWork took \${(performance.now() - t0).toFixed(1)} ms\`);

performance.mark("filter:start");
applyFilters();
performance.mark("filter:end");
const m = performance.measure("filter", "filter:start", "filter:end");
console.log(m.name, m.duration);

// Browser only: report long tasks and long animation frames
new PerformanceObserver((list) => {
  for (const entry of list.getEntries()) {
    console.warn(entry.entryType, Math.round(entry.duration), "ms", entry.scripts ?? "");
  }
}).observe({ type: "long-animation-frame", buffered: true });`,
    },
  },

  examples: [
    {
      id: "elp-yield",
      title: "One long task vs chunks: when does a queued click run?",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0));
const nextMicrotask = () => Promise.resolve();

async function run(label, chunkSize, yieldFn) {
  const log = [];
  setTimeout(() => log.push("CLICK"), 0);      // input that arrived while we work
  for (let i = 0; i < 6; i++) {
    log.push(i);                               // one unit of heavy work
    if ((i + 1) % chunkSize === 0) await yieldFn();
  }
  await nextTask();                            // let everything settle
  console.log(label.padEnd(22), log.join(" "));
}

await run("one long task:", 6, nextTask);
await run("chunks, task yield:", 2, nextTask);
await run("chunks, microtask:", 2, nextMicrotask);`,
      expectedOutput: `one long task:         0 1 2 3 4 5 CLICK
chunks, task yield:    0 1 CLICK 2 3 4 5
chunks, microtask:     0 1 2 3 4 5 CLICK`,
      explanation: "The click handler is a task waiting in the queue. With no yield it runs only after all the work. Yielding with a **task** lets it run after the first chunk, which is exactly how chunking improves INP. Yielding with a **microtask** looks asynchronous but changes nothing: microtasks are drained before the event loop can pick the next task or render.",
    },
    {
      id: "elp-marks",
      title: "Timing code with performance.mark and measure",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const data = Array.from({ length: 50000 }, (_, i) => (i * 7919) % 50000);

performance.mark("sort:start");
const sorted = [...data].sort((a, b) => a - b);
performance.mark("sort:end");

const measure = performance.measure("sort", "sort:start", "sort:end");
console.log(measure.entryType, measure.name);
console.log("duration is a number of ms:", typeof measure.duration, measure.duration >= 0);
console.log("result is correct:", sorted[0], sorted[49999]);
console.log("entries named sort:", performance.getEntriesByName("sort").length);

performance.clearMarks();
performance.clearMeasures();
console.log("after clearing:", performance.getEntriesByName("sort").length);`,
      expectedOutput: `measure sort
duration is a number of ms: number true
result is correct: 0 49999
entries named sort: 1
after clearing: 0`,
      explanation: "Marks and measures are stored in the performance timeline, so DevTools shows them in the Timings track and a `PerformanceObserver` for `\"measure\"` can forward them to analytics. The actual duration varies between runs and machines, so the example prints only its type; always clear entries you create in long-running apps, because the timeline buffer is another thing that can grow.",
    },
    {
      id: "elp-benchmark",
      title: "A fair micro-benchmark: warm-up, repetitions and the median",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function bench(name, fn, { warmup = 20, runs = 30 } = {}) {
  let sink = 0;                                // consume results so work is not optimised away
  for (let i = 0; i < warmup; i++) sink += fn();
  const times = [];
  for (let i = 0; i < runs; i++) {
    const t0 = performance.now();
    sink += fn();
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  return { name, runs: times.length, median: times[Math.floor(times.length / 2)], sink };
}

const ids = Array.from({ length: 2000 }, (_, i) => i);
const wanted = ids.filter((i) => i % 3 === 0);
const wantedSet = new Set(wanted);

const a = bench("includes", () => ids.filter((i) => wanted.includes(i)).length);
const b = bench("Set.has", () => ids.filter((i) => wantedSet.has(i)).length);

console.log(a.name, "runs:", a.runs, "same result:", a.sink === b.sink);
console.log(b.name, "runs:", b.runs, "median is finite:", Number.isFinite(b.median));
console.log("Set faster:", b.median <= a.median);`,
      expectedOutput: `includes runs: 30 same result: true
Set.has runs: 30 median is finite: true
Set faster: true`,
      explanation: "Single timings are noisy (JIT tiers, GC, other processes), so the helper warms up, repeats and reports the median. Both versions produce the same answer, checked through the `sink` value that also prevents the optimiser from discarding the work. With 2,000 × 667 comparisons against 2,000 hash lookups the gap is large enough to be stable, but for close contests trust a profiler in the real app over a micro-benchmark.",
    },
    {
      id: "elp-budget",
      title: "Real-world: time-budgeted processing with progress",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const yieldToMain = () =>
  globalThis.scheduler?.yield ? scheduler.yield() : new Promise((r) => setTimeout(r, 0));

async function processInBudget(items, handle, { budgetMs = 8, onProgress } = {}) {
  const results = [];
  let deadline = performance.now() + budgetMs;
  for (let i = 0; i < items.length; i++) {
    results.push(handle(items[i]));
    if (performance.now() >= deadline) {
      onProgress?.(i + 1, items.length);       // e.g. update a progress bar
      await yieldToMain();                     // input + rendering can happen here
      deadline = performance.now() + budgetMs;
    }
  }
  onProgress?.(items.length, items.length);
  return results;
}

const rows = Array.from({ length: 20000 }, (_, i) => ({ id: i, price: (i % 100) + 0.99 }));
let lastProgress = "";
const totals = await processInBudget(rows, (r) => Math.round(r.price * 1.2 * 100) / 100, {
  onProgress: (done, total) => { lastProgress = done + "/" + total; },
});
console.log("processed:", totals.length, "first:", totals[0], "last:", totals.at(-1));
console.log("final progress:", lastProgress);`,
      expectedOutput: `processed: 20000 first: 1.19 last: 119.99
final progress: 20000/20000`,
      explanation: "Instead of a fixed chunk size, the loop checks the clock and yields whenever it has used its budget, so it adapts to fast and slow devices: a fast laptop may finish in one slice, a low-end phone in dozens, but no slice is a long task. `scheduler.yield()` is used where available because its continuation is prioritised over other queued tasks. The number of yields depends on the machine, so the example prints only deterministic results.",
    },
    {
      id: "elp-thrash",
      title: "Layout thrashing and the read-then-write fix (browser only)",
      level: "advanced",
      language: "javascript",
      code: `// Thrashing: each iteration writes, then the next read forces a synchronous layout.
for (const card of cards) {
  card.style.height = card.firstElementChild.offsetHeight + 20 + "px";
}

// Fixed: one layout for all reads, then all writes (no forced reflows).
const heights = cards.map((card) => card.firstElementChild.offsetHeight);
cards.forEach((card, i) => { card.style.height = heights[i] + 20 + "px"; });

// Visual updates that depend on scroll: batch into the next frame.
let scheduled = false;
addEventListener("scroll", () => {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => { scheduled = false; updateStickyHeader(); });
}, { passive: true });`,
      explanation: "With 500 cards the first loop can force 500 layouts; the second forces one. In a DevTools recording the first version shows a long task full of purple \"Layout\" slices marked *Forced reflow*, which is the signature to look for.",
    },
  ],

  visualization: {
    id: "js-event-loop",
    caption: "Step through a long synchronous task and notice that queued tasks (like a click) and rendering cannot start until the call stack is empty and the microtask queue is drained. That is why only a task-based yield gives input a chance to run.",
  },

  internals: `### What the browser does in one loop iteration
Run one task (an event handler, a timer callback, a script) → drain the microtask queue → if a frame is due (about every 16.7 ms): run \`requestAnimationFrame\` callbacks, recalculate style, layout, paint, composite → repeat. A task that takes 120 ms therefore delays up to seven frames and every pending input.

### Why scheduler.yield() is better than setTimeout(0)
\`setTimeout\` continuations join the back of the timer queue behind every other task, including third-party scripts, and after five nested levels HTML clamps the delay to at least 4 ms. \`scheduler.yield()\` (part of the Prioritized Task Scheduling API with \`scheduler.postTask\`) resumes the continuation in a higher-priority queue: you give the browser a chance to handle input and render, then get the thread back first.

### How profilers work
DevTools and \`--cpu-prof\` use a **sampling profiler**: V8 interrupts the thread at a fixed interval (about 100 µs to 1 ms), records the current call stack, and aggregates samples. A function that appears in 30% of samples used about 30% of CPU time. Very short functions may be missed or attributed to callers after inlining, which is why profiles are statistical and sometimes show surprising frames. The Performance panel adds trace events from the renderer (layout, paint, GC) on the same timeline.

### Timer resolution
Since Spectre (2018), browsers reduce \`performance.now()\` precision and add jitter; with **cross-origin isolation** (COOP + COEP headers) the resolution improves to about 5 µs. Node.js provides nanosecond-precision \`process.hrtime.bigint()\` for server-side measurement.`,

  mistakes: [
    {
      title: "Yielding with a microtask",
      explanation: "`await Promise.resolve()` or `queueMicrotask` continue in the same event-loop turn, so input and rendering still wait. Use a task-based yield.",
      wrong: { language: "javascript", code: `for (const chunk of chunks) {\n  process(chunk);\n  await Promise.resolve(); // still one long task\n}` },
      right: { language: "javascript", code: `for (const chunk of chunks) {\n  process(chunk);\n  await yieldToMain(); // scheduler.yield() or setTimeout(0)\n}` },
    },
    {
      title: "Timing with Date.now() and a single run",
      explanation: "`Date.now()` has millisecond resolution and can jump with clock changes; one run includes JIT warm-up and random GC pauses. Use `performance.now()`, many runs and the median, or a profiler.",
    },
    {
      title: "Doing heavy synchronous work in an event handler",
      explanation: "The handler blocks the paint that would show feedback. Update the UI first (show a spinner or the pressed state), yield so it can paint, then do the work in chunks or in a worker.",
      wrong: { language: "javascript", code: `button.addEventListener("click", () => {\n  const report = buildHugeReport(rows); // 400 ms\n  render(report);\n});` },
      right: { language: "javascript", code: `button.addEventListener("click", async () => {\n  button.disabled = true; status.textContent = "Building…";\n  await yieldToMain();                    // let that paint\n  const report = await worker.run("buildReport", rows);\n  render(report);\n  button.disabled = false;\n});` },
    },
    {
      title: "Optimising without profiling",
      explanation: "Rewriting code that accounts for 2% of the time cannot make the page meaningfully faster. Profile first, fix the largest self-time or blocking item, then measure again.",
    },
  ],

  bestPractices: [
    "Keep every main-thread task under 50 ms; target a few ms for work done per frame.",
    "Give immediate visual feedback in event handlers, then yield before expensive work.",
    "Yield with `scheduler.yield()` where supported and fall back to `setTimeout(0)`; never with a microtask.",
    "Batch DOM reads before writes, animate `transform`/`opacity`, and virtualise long lists.",
    "Move CPU-heavy, DOM-independent work to Web Workers (browser) or worker_threads (Node.js).",
    "Instrument important flows with `performance.mark`/`measure` and collect INP and LoAF data from real users.",
    "Profile with CPU throttling on, in production builds, and verify every optimisation with a second measurement.",
  ],

  interview: [
    {
      question: "What is a long task and how do you fix one?",
      answer: "A main-thread task longer than 50 ms. While it runs, input and rendering wait, which hurts INP and frame rate. Fixes: reduce the work (better algorithm, caching, skipping off-screen work), split it into chunks that yield with a task (`scheduler.yield()`/`setTimeout`), or move it to a Web Worker. Find it first with a Performance recording or a `long-animation-frame` observer.",
      level: "intermediate",
    },
    {
      question: "Why doesn't `await Promise.resolve()` let the browser respond to a click during a long loop?",
      answer: "The continuation is a microtask. The event loop drains the entire microtask queue before it takes the next task or renders, so from the browser's point of view the loop is still one long task. Only ending the task (a new macrotask via setTimeout, MessageChannel or scheduler.yield) gives input and rendering a turn.",
      level: "intermediate",
    },
    {
      question: "What is the difference between self time and total time in a profile?",
      answer: "Self time is spent executing the function's own code; total time also includes everything it calls. A function with high total but low self time is a coordinator; optimise the callees. High self time pinpoints the hot code itself. DevTools' Bottom-Up view sorts by self time, the Call Tree by total time.",
      level: "advanced",
    },
    {
      question: "How would you detect event-loop blocking in a Node.js service?",
      answer: "Measure event-loop delay with `perf_hooks.monitorEventLoopDelay()` (export p99 to metrics), alert when it rises, then capture a CPU profile with `--cpu-prof` or `--inspect` under load to find the synchronous hot path, typically JSON processing, sync crypto/zlib/fs calls or a catastrophic regex. Move CPU-bound work to worker_threads or a separate service.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "elp-ex-tbt",
      title: "Compute long tasks and Total Blocking Time",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `blockingReport(durations)` that receives an array of main-thread task durations in milliseconds and returns `{ longTasks, totalBlockingTime, worst }`: the number of tasks **longer than** 50 ms, the sum over those tasks of `duration - 50`, and the longest duration (0 for an empty array).",
      requirements: ["A task of exactly 50 ms is not long", "Only the part beyond 50 ms counts toward blocking time", "`worst` is 0 when there are no tasks"],
      input: `blockingReport([30, 80, 50, 120])`,
      expectedOutput: `{ longTasks: 2, totalBlockingTime: 100, worst: 120 }`,
      starter: `function blockingReport(durations) {
  const total = durations.reduce((sum, d) => sum + d, 0);
  return { longTasks: durations.length, totalBlockingTime: total, worst: Math.max(...durations) };
}
`,
      hints: ["Filter the durations with `d > 50` first.", "Blocking time per long task is `d - 50`; sum it with `reduce`.", "`Math.max(...[])` is `-Infinity`, so start from 0: `Math.max(0, ...durations)`."],
      tests: [
        { description: "mixed tasks", call: `blockingReport([30, 80, 50, 120])`, expected: { longTasks: 2, totalBlockingTime: 100, worst: 120 } },
        { description: "no long tasks", call: `blockingReport([10, 20, 50])`, expected: { longTasks: 0, totalBlockingTime: 0, worst: 50 } },
        { description: "empty", call: `blockingReport([])`, expected: { longTasks: 0, totalBlockingTime: 0, worst: 0 } },
        { description: "fractional durations (hidden)", call: `blockingReport([50.5, 250])`, expected: { longTasks: 2, totalBlockingTime: 200.5, worst: 250 }, hidden: true },
      ],
      solution: `function blockingReport(durations) {
  const long = durations.filter((d) => d > 50);
  return {
    longTasks: long.length,
    totalBlockingTime: long.reduce((sum, d) => sum + (d - 50), 0),
    worst: Math.max(0, ...durations),
  };
}`,
      explanation: "This is how Lighthouse computes TBT: only the time beyond the 50 ms threshold \"blocks\" input, so ten 55 ms tasks (TBT 50) are far better than one 300 ms task (TBT 250) even though they are longer in total. Splitting work into chunks reduces TBT without reducing the total work.",
    },
    {
      kind: "code",
      id: "elp-ex-chunks",
      title: "Process in chunks and yield between them",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `async function processInChunks(items, chunkSize, fn)` that calls `fn(item)` for every item in order and resolves to the array of results. After each chunk of `chunkSize` items (except when no items remain), it must **yield to the event loop with a task** (`setTimeout(..., 0)`), so that already-queued tasks can run between chunks.",
      requirements: ["Results in the original order", "Yield with a task (not a microtask) between chunks", "Works for an empty array and for sizes that do not divide evenly"],
      input: `setTimeout(() => log.push("timer"), 0); await processInChunks([1, 2, 3, 4], 2, (x) => { log.push(x); return x * 2; });`,
      expectedOutput: `log: [ 1, 2, 'timer', 3, 4 ], result: [ 2, 4, 6, 8 ]`,
      starter: `async function processInChunks(items, chunkSize, fn) {
  const results = [];
  for (let i = 0; i < items.length; i++) {
    results.push(fn(items[i]));
    if ((i + 1) % chunkSize === 0) await Promise.resolve(); // microtask: does not yield
  }
  return results;
}
`,
      hints: ["A task-based yield is `await new Promise((resolve) => setTimeout(resolve, 0))`.", "Loop over chunk start indexes `for (let i = 0; i < items.length; i += chunkSize)` and handle `items.slice(i, i + chunkSize)`.", "Only yield if `i + chunkSize < items.length`, so no extra delay happens after the last chunk."],
      tests: [
        { description: "results in order", call: `processInChunks([1, 2, 3, 4, 5], 2, (x) => x * 10)`, expected: [10, 20, 30, 40, 50] },
        { description: "queued task runs between chunks", call: `(async () => { const log = []; setTimeout(() => log.push("timer"), 0); await processInChunks([1, 2, 3, 4], 2, (x) => { log.push(x); return x; }); return log; })()`, expected: [1, 2, "timer", 3, 4] },
        { description: "empty input", call: `processInChunks([], 3, (x) => x)`, expected: [] },
        { description: "two queued tasks across three chunks (hidden)", call: `(async () => { const log = []; setTimeout(() => log.push("a"), 0); await processInChunks(["x", "y", "z"], 1, (v) => { log.push(v); if (v === "y") setTimeout(() => log.push("b"), 0); return v; }); await new Promise((r) => setTimeout(r, 5)); return log; })()`, expected: ["x", "a", "y", "b", "z"], hidden: true },
      ],
      solution: `async function processInChunks(items, chunkSize, fn) {
  const results = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    for (const item of items.slice(i, i + chunkSize)) results.push(fn(item));
    if (i + chunkSize < items.length) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }
  return results;
}`,
      explanation: "Each `setTimeout` continuation is queued *behind* tasks that were already waiting, so the earlier timer (the stand-in for a click) runs between chunks. The starter's `await Promise.resolve()` only schedules a microtask, which the event loop drains before taking any task, so the timer still runs last. In a browser, prefer `scheduler.yield()` when available and size chunks by time rather than count.",
    },
  ],

  quiz: [
    {
      id: "elp-q-threshold",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "From what duration does the browser report a main-thread task as a \"long task\"?",
      options: ["16.7 ms", "50 ms", "100 ms", "200 ms"],
      answer: 1,
      explanation: "Tasks over 50 ms are long tasks. 16.7 ms is a 60 Hz frame; 200 ms is the INP \"good\" threshold.",
    },
    {
      id: "elp-q-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this log?",
      code: { language: "javascript", code: `const log = [];\nsetTimeout(() => log.push("T"), 0);\nfor (let i = 0; i < 3; i++) {\n  log.push(i);\n  await Promise.resolve();\n}\nawait new Promise((r) => setTimeout(r, 0));\nconsole.log(log.join(""));` },
      options: ["0T12", "012T", "T012", "0 1 2"],
      answer: 1,
      explanation: "Microtask yields never let the queued timer task run; it runs only when the final `setTimeout` yield ends the turn.",
    },
    {
      id: "elp-q-thrash",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A loop sets `el.style.width` and then reads `el.offsetWidth` for each of 300 elements. The recording shows many purple Layout blocks. What is the fix?",
      options: ["Use `setTimeout` inside the loop", "Read all `offsetWidth` values first, then perform all writes", "Use `innerHTML` instead of `style`", "Add `passive: true`"],
      answer: 1,
      explanation: "Interleaving writes and layout reads forces a synchronous layout per element (layout thrashing). Batching reads then writes needs only one layout.",
    },
    {
      id: "elp-q-worker",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which tasks are good candidates for a Web Worker? (Select all that apply)",
      options: ["Parsing and aggregating a 40 MB CSV file", "Toggling a CSS class on a button", "Fuzzy-searching 100,000 records on every keystroke", "Measuring an element with getBoundingClientRect"],
      answers: [0, 2],
      explanation: "CPU-heavy, DOM-independent work belongs in a worker. DOM reads and writes are only possible on the main thread, and tiny tasks are not worth the messaging overhead.",
    },
    {
      id: "elp-q-selftime",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "In a CPU profile, the time spent executing a function's own code, excluding the functions it calls, is called ______ time.",
      accepted: ["self", "self time"],
      explanation: "Self time pinpoints hot code; total time includes callees. Sort the Bottom-Up view by self time to find the real hotspots.",
    },
    {
      id: "elp-q-perfnow",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`performance.now()` is preferable to `Date.now()` for measuring durations because it is monotonic and higher resolution.",
      answer: true,
      explanation: "It never goes backwards when the system clock is adjusted and has sub-millisecond (if coarsened) resolution.",
    },
  ],

  recap: [
    "The main thread runs JavaScript, rendering and input; any task over 50 ms is a long task that delays both and worsens INP.",
    "Do less, split the work and yield with a task (`scheduler.yield()`/`setTimeout`), or move it to a worker. Microtask yields do not help.",
    "Avoid layout thrashing by batching reads before writes; animate compositor-only properties and virtualise long lists.",
    "Measure with `performance.now()`, marks/measures and PerformanceObserver (long tasks, LoAF, event timing) and with real-user metrics.",
    "Profile before optimising: flame charts, self vs total time, CPU throttling in DevTools; `--cpu-prof` and event-loop delay in Node.js.",
  ],

  flashcards: [
    { id: "elp-fc-long", kind: "definition", front: "Long task", back: "A main-thread task over 50 ms; it blocks input handling and rendering." },
    { id: "elp-fc-inp", kind: "definition", front: "INP (Interaction to Next Paint)", back: "Core Web Vital: input delay + processing + presentation delay for interactions; good is ≤ 200 ms at p75." },
    { id: "elp-fc-yield", kind: "syntax", front: "Yield to the main thread", back: "`await scheduler.yield()` where supported, otherwise `await new Promise(r => setTimeout(r, 0))`." },
    { id: "elp-fc-micro", kind: "mistake", front: "`await Promise.resolve()` inside a long loop to stay responsive", back: "Does nothing for responsiveness: microtasks run before any task or render. Use a task-based yield." },
    { id: "elp-fc-mark", kind: "syntax", front: "Label a code section so it appears in DevTools' Timings track", back: "`performance.mark('a'); …; performance.mark('b'); performance.measure('label', 'a', 'b')`." },
  ],

  references: [
    { label: "MDN: Performance API", url: "https://developer.mozilla.org/en-US/docs/Web/API/Performance_API" },
    { label: "MDN: PerformanceObserver", url: "https://developer.mozilla.org/en-US/docs/Web/API/PerformanceObserver" },
    { label: "MDN: Scheduler.yield()", url: "https://developer.mozilla.org/en-US/docs/Web/API/Scheduler/yield" },
    { label: "web.dev: Optimize long tasks", url: "https://web.dev/articles/optimize-long-tasks" },
    { label: "web.dev: Interaction to Next Paint (INP)", url: "https://web.dev/articles/inp" },
    { label: "Chrome DevTools: Analyze runtime performance", url: "https://developer.chrome.com/docs/devtools/performance" },
    { label: "Node.js: Profiling Node.js applications", url: "https://nodejs.org/en/learn/getting-started/profiling" },
  ],
};

export default eventLoopPerformanceAndProfiling;
