import type { Lesson } from "@/types/content";

const syncVsAsyncAndTimers: Lesson = {
  slug: "sync-vs-async-and-timers",
  title: "Synchronous vs Asynchronous Code, setTimeout and setInterval",
  level: "intermediate",
  minutes: 30,
  summary: "Understand why JavaScript needs asynchronous code, how timers hand work back to the event loop, and how to use setTimeout and setInterval correctly.",
  objectives: [
    "Explain the difference between blocking (synchronous) and non-blocking (asynchronous) code",
    "Predict the order in which synchronous code and timer callbacks run",
    "Use setTimeout, clearTimeout, setInterval and clearInterval correctly",
    "Explain why timer delays are minimums, not guarantees, and why intervals drift",
    "Choose recursive setTimeout over setInterval for polling",
  ],
  keyConcepts: ["Blocking vs non-blocking", "Run-to-completion", "Host APIs", "Timer delay is a minimum", "Timer IDs and cancellation", "Interval drift", "Recursive setTimeout"],

  what: `**Synchronous** code runs line by line: each statement finishes before the next one starts, and the caller waits for the result. **Asynchronous** code starts an operation now and handles its result *later*, without making the rest of the program wait.

\`setTimeout(callback, ms)\` asks the host environment (the browser or Node.js) to call \`callback\` **once**, no sooner than \`ms\` milliseconds from now. \`setInterval(callback, ms)\` asks for \`callback\` to be called **repeatedly**, roughly every \`ms\` milliseconds, until it is cancelled. Both return an ID you can pass to \`clearTimeout\` / \`clearInterval\`.

Timers are the simplest asynchronous API, which makes them the best place to build the mental model used by callbacks, promises and \`async/await\` in the rest of this module.`,

  why: `JavaScript runs your code on a **single thread** (see *How JavaScript Executes* in Module 1). If every slow operation were synchronous, the thread would sit idle while waiting:

- A browser tab waiting 800ms for an API response would ignore clicks, stop animating and stop repainting for 800ms.
- A Node.js server waiting for a database query would be unable to accept any other request until the query finished.

Asynchronous APIs fix this: the slow part (the network, the disk, the clock) is handled by the host **outside** your JavaScript, and your code is notified when it is done. Timers in particular are used for debouncing input, retries with backoff, polling, timeouts around network calls, animations (historically) and deferring non-urgent work.`,

  how: `A timer is not part of the JavaScript language; it is a **host API**. When you call \`setTimeout(fn, 100)\`:

1. The engine calls the host's timer implementation, which records \`fn\` and a due time (\`now + 100ms\`) and immediately returns a numeric ID (an object in Node.js). Your code continues with the next line.
2. The host's timer machinery watches the clock *outside* the JavaScript call stack.
3. When the due time passes, the host **queues a task** that will call \`fn\`.
4. The **event loop** picks that task only when the call stack is empty (the current script or callback has finished) and any pending microtasks have run.

So the delay is a **minimum**: "not before 100ms". If the thread is busy, the callback waits. JavaScript also guarantees **run-to-completion**: once a function starts, no timer callback can interrupt it halfway.

\`setInterval\` works the same way but re-arms itself after each run until you call \`clearInterval\`.`,

  subtopics: [
    {
      title: "Synchronous vs asynchronous programming",
      body: `Synchronous code returns its result directly: \`const total = sum(items)\`. The caller is *blocked* until \`sum\` returns. Asynchronous code returns before the work is done and delivers the result through a callback, a promise or an event.

The key consequence is **ordering**: code written *after* an asynchronous call usually runs *before* the asynchronous result arrives. Beginners often expect line order to equal execution order; with async code it does not.

> [!NOTE]
> "Asynchronous" does not mean "parallel". Your callbacks still run one at a time on the same thread. The *waiting* happens elsewhere (OS, network stack, libuv thread pool, browser internals).`,
      code: {
        language: "javascript",
        code: `// Synchronous: the result is available on the next line
const upper = "ada".toUpperCase();
console.log(upper); // ADA

// Asynchronous: the result arrives later, via a callback
let data = "not loaded";
setTimeout(() => { data = "loaded"; }, 0);
console.log(data); // "not loaded": the callback has not run yet`,
      },
    },
    {
      title: "setTimeout and clearTimeout",
      body: `\`setTimeout(callback, delayMs, ...args)\` schedules \`callback(...args)\` to run once after *at least* \`delayMs\`. Omitting the delay or passing \`0\` means "as soon as possible after the current work", which is still **after** all currently running synchronous code.

\`clearTimeout(id)\` cancels a timer that has not fired yet. Cancelling an already-fired or unknown ID is a harmless no-op, which makes "clear then set" a safe pattern (it is the core of *debouncing*, covered in Module 14).

Browsers clamp nested timers: after 5 levels of nesting, the minimum delay becomes 4ms. Background tabs are throttled further (often to once per second or less), so never rely on timers for precise timekeeping.`,
    },
    {
      title: "setInterval and clearInterval",
      body: `\`setInterval(callback, intervalMs)\` runs \`callback\` repeatedly. It keeps running until you call \`clearInterval(id)\`, so **always keep the ID** and have a stop condition. A forgotten interval keeps its closure (and everything it references) alive: a classic memory leak in single-page apps.

Intervals do not wait for your callback's *asynchronous* work. If each tick starts a 2-second request and the interval is 1 second, requests pile up and may complete out of order.`,
    },
    {
      title: "Recursive setTimeout: the safer repeat",
      body: `Scheduling the *next* timeout at the end of the current callback guarantees a gap **between** runs, adapts naturally to slow work, and makes it easy to change the delay each time (for example exponential backoff).

| | \`setInterval\` | recursive \`setTimeout\` |
|---|---|---|
| Gap between runs | start-to-start; can be 0 if work is slow | end-to-start; always ≥ delay |
| Overlapping async work | possible | impossible if you schedule after awaiting |
| Variable delay | no | yes |
| Stop | \`clearInterval\` | just do not schedule again |`,
      code: {
        language: "javascript",
        code: `function poll() {
  checkStatus((status) => {
    if (status !== "done") setTimeout(poll, 2000); // next run only after this one finished
  });
}
poll();`,
      },
    },
    {
      title: "Timer delays are minimums, not guarantees",
      body: `The callback runs when (1) the delay has elapsed **and** (2) the event loop reaches its task. A long synchronous loop, a heavy render, garbage collection pauses, tab throttling or a sleeping laptop all push callbacks later. Measure elapsed time with \`performance.now()\` or \`Date.now()\` rather than counting ticks if accuracy matters (e.g. a countdown display should compute "time remaining" from a fixed end time).`,
    },
  ],

  syntax: {
    body: "Timer functions are globals in browsers, workers and Node.js. Extra arguments after the delay are passed to the callback.",
    code: {
      language: "javascript",
      code: `const timeoutId = setTimeout(callback, delayMs, arg1, arg2); // run once
clearTimeout(timeoutId);                                   // cancel if not yet run

const intervalId = setInterval(callback, intervalMs);      // run repeatedly
clearInterval(intervalId);                                 // stop repeating`,
    },
  },

  examples: [
    {
      id: "sync-then-async",
      title: "Line order is not execution order",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `console.log("1: start");

setTimeout(() => {
  console.log("4: timeout callback (0ms)");
}, 0);

for (let i = 0; i < 3; i++) {
  console.log("2: synchronous loop", i);
}

console.log("3: end of script");`,
      expectedOutput: `1: start
2: synchronous loop 0
2: synchronous loop 1
2: synchronous loop 2
3: end of script
4: timeout callback (0ms)`,
      explanation: "Even with a 0ms delay, the timer callback is queued as a separate task. It can only run after the current script has run to completion and the call stack is empty.",
    },
    {
      id: "timeout-args-and-cancel",
      title: "Passing arguments and cancelling a timer",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `setTimeout((name, role) => {
  console.log("Hello", name, "the", role);
}, 20, "Ada", "engineer");

const reminder = setTimeout(() => console.log("this never prints"), 10);
clearTimeout(reminder);   // cancelled before it fired
clearTimeout(reminder);   // clearing twice is a harmless no-op

console.log("timers scheduled");`,
      expectedOutput: `timers scheduled
Hello Ada the engineer`,
      explanation: "Arguments after the delay are forwarded to the callback, which avoids creating an extra closure. `clearTimeout` removes the pending timer, so its callback is never queued; calling it again does nothing.",
    },
    {
      id: "delay-ordering",
      title: "Timers fire in due-time order, not registration order",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const start = Date.now();

setTimeout(() => console.log("slow (30ms)"), 30);
setTimeout(() => console.log("instant (0ms)"), 0);
setTimeout(() => console.log("medium (10ms)"), 10);
setTimeout(() => console.log("instant again (0ms)"), 0);

// Busy for ~50ms: every timer becomes due while we block
while (Date.now() - start < 50) {}
console.log("sync work done");`,
      expectedOutput: `sync work done
instant (0ms)
instant again (0ms)
medium (10ms)
slow (30ms)`,
      explanation: "All three delays expire while the loop blocks the thread, yet none can run until the script finishes. Then the callbacks run ordered by due time; timers with the same due time keep their registration order.",
    },
    {
      id: "interval-with-stop",
      title: "setInterval with a stop condition",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `let remaining = 3;

const id = setInterval(() => {
  console.log("T-minus", remaining);
  remaining--;
  if (remaining === 0) {
    clearInterval(id);       // without this the interval runs forever
    console.log("Liftoff!");
  }
}, 10);

console.log("countdown started");`,
      expectedOutput: `countdown started
T-minus 3
T-minus 2
T-minus 1
Liftoff!`,
      explanation: "The interval callback closes over `remaining` and `id`. The stop condition calls `clearInterval` from inside the callback, which is the most common pattern. Forgetting it is a leak: the callback and everything it references stay alive.",
    },
    {
      id: "polling-recursive-timeout",
      title: "Real-world: polling a job with recursive setTimeout and backoff",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Fake job API: the job completes on the 4th status check.
let checks = 0;
function getJobStatus(callback) {
  setTimeout(() => {
    checks++;
    callback(checks < 4 ? "running" : "done");
  }, 5);
}

function pollJob({ initialDelay, maxDelay, onDone }) {
  let delay = initialDelay;
  function tick() {
    getJobStatus((status) => {
      console.log("status:", status, "| next delay:", status === "done" ? "-" : delay + "ms");
      if (status === "done") return onDone();
      setTimeout(tick, delay);              // schedule only after the response
      delay = Math.min(delay * 2, maxDelay); // back off: 5, 10, 20, 20 ...
    });
  }
  tick();
}

pollJob({ initialDelay: 5, maxDelay: 20, onDone: () => console.log("job finished") });`,
      expectedOutput: `status: running | next delay: 5ms
status: running | next delay: 10ms
status: running | next delay: 20ms
status: done | next delay: -
job finished`,
      explanation: "Each poll is scheduled only after the previous response arrives, so requests can never overlap. Doubling the delay (capped at `maxDelay`) reduces load on the server while a long job runs. Production code would also add a maximum number of attempts and cancellation.",
    },
  ],

  visualization: {
    id: "js-event-loop",
    caption: "Run a script containing `setTimeout(..., 0)`. Watch the callback move from the Web API area to the task queue, and notice it only reaches the call stack once the synchronous code has finished.",
  },

  internals: `### Where timers live

- **Browsers** keep a per-window *map of active timers*. The HTML specification's "timer initialisation steps" wait for the delay, then **queue a global task** on the *timer task source*. Nested timers (nesting level above 5) are clamped to at least 4ms per the spec, and background tabs are aggressively throttled (Chrome's "intensive throttling" can align timers to once per minute after 5 minutes hidden).
- **Node.js** stores timers in libuv. Node groups timers with the same duration into lists ordered by due time, and checks them in the **timers phase** of its event loop (covered in the Node.js event loop lesson). \`setTimeout\` returns a \`Timeout\` object with \`ref()\`/\`unref()\`; an \`unref\`'d timer does not keep the process alive.

### Delay coercion

The delay is converted to a number; in browsers values below 0, \`NaN\` or an omitted delay become 0 (Node.js uses 1ms). Values above 2,147,483,647ms (about 24.8 days, the max signed 32-bit integer) **overflow** and fire immediately in browsers (Node prints a warning and uses 1ms). Use a chain of shorter timers for very long schedules.

### Why IDs?

The host owns the timer, not your code. The ID is a handle into the host's table, which is why cancellation goes through \`clearTimeout(id)\` and why the same ID namespace is shared by \`setTimeout\` and \`setInterval\` in browsers.`,

  mistakes: [
    {
      title: "Expecting the async result on the next line",
      explanation: "Code after an asynchronous call runs before the callback. Use the value inside the callback (or await a promise, later in this module).",
      wrong: { language: "javascript", code: `let user;\nsetTimeout(() => { user = { name: "Ada" }; }, 100);\nconsole.log(user.name); // TypeError: user is undefined` },
      right: { language: "javascript", code: `setTimeout(() => {\n  const user = { name: "Ada" };\n  console.log(user.name); // use it where it exists\n}, 100);` },
    },
    {
      title: "Calling the function instead of passing it",
      explanation: "`setTimeout(save(), 1000)` calls `save` immediately and passes its *return value* (usually `undefined`) as the callback.",
      wrong: { language: "javascript", code: `setTimeout(save(draft), 1000); // runs now, not in 1s` },
      right: { language: "javascript", code: `setTimeout(() => save(draft), 1000);\n// or: setTimeout(save, 1000, draft);` },
    },
    {
      title: "Intervals that are never cleared",
      explanation: "An interval created in a component, page or request handler keeps running after it is no longer needed, leaking memory and doing redundant work. Store the ID and clear it on teardown.",
      wrong: { language: "javascript", code: `function startClock(el) {\n  setInterval(() => { el.textContent = new Date().toLocaleTimeString(); }, 1000);\n}` },
      right: { language: "javascript", code: `function startClock(el) {\n  const id = setInterval(() => { el.textContent = new Date().toLocaleTimeString(); }, 1000);\n  return () => clearInterval(id); // caller stops it on teardown\n}` },
    },
    {
      title: "Using timers as a precise clock",
      explanation: "Counting interval ticks to measure time accumulates drift and breaks when the tab is throttled. Compute elapsed time from timestamps instead.",
      wrong: { language: "javascript", code: `let seconds = 0;\nsetInterval(() => { seconds++; render(seconds); }, 1000); // drifts` },
      right: { language: "javascript", code: `const startedAt = Date.now();\nsetInterval(() => render(Math.floor((Date.now() - startedAt) / 1000)), 250);` },
    },
  ],

  bestPractices: [
    "Always keep timer IDs and clear them when the owning component, request or job is torn down.",
    "Prefer recursive `setTimeout` for polling and retries so runs never overlap and delays can back off.",
    "Treat delays as minimums; compute elapsed time from timestamps for anything user-visible.",
    "Never block the main thread to \"wait\": schedule work with a timer or a promise instead.",
    "In Node.js, call `timer.unref()` on housekeeping timers that should not keep the process alive.",
  ],

  interview: [
    {
      question: "Why does `setTimeout(fn, 0)` not run `fn` immediately?",
      answer: "The timer only queues a task once the delay has elapsed. The event loop picks up that task after the current synchronous code finishes and the microtask queue is drained. So `fn` runs after all code currently on the call stack, never in the middle of it (run-to-completion).",
      level: "beginner",
    },
    {
      question: "What is the difference between `setInterval` and a recursive `setTimeout`?",
      answer: "`setInterval` schedules runs start-to-start regardless of how long each run (or its async work) takes, so slow work can lead to back-to-back runs or overlapping requests. Recursive `setTimeout` schedules the next run when the current one finishes, guaranteeing a gap, preventing overlap and allowing a different delay each time (backoff).",
      level: "intermediate",
    },
    {
      question: "Is JavaScript asynchronous code executed in parallel?",
      answer: "No. The waiting (timers, I/O) happens outside the JavaScript thread, in the host. The callbacks themselves are executed one at a time on the single JavaScript thread. True parallel JavaScript requires Web Workers or Node.js worker threads, each with its own event loop.",
      level: "intermediate",
    },
    {
      question: "A countdown timer shows wrong values when the user switches tabs for a while. Why, and how do you fix it?",
      answer: "Browsers throttle timers in background tabs, so interval callbacks run far less often than requested. If the code decrements a counter per tick, it falls behind. Store the target end time and compute `remaining = end - Date.now()` on each tick (and on `visibilitychange`), so the display is correct whenever it does run.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "schedule-order",
      title: "Predict timer order programmatically",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `scheduleOrder(tasks)` where `tasks` is an array of `{ name, delay }`. Schedule each with `setTimeout` and return a **promise** that resolves to the array of names in the order their callbacks actually ran. The promise wrapper is provided in the starter: call `resolve(order)` when every task has run.",
      requirements: ["Use one setTimeout per task", "Record names in firing order", "Resolve once all tasks have fired", "An empty array resolves to []"],
      input: `scheduleOrder([{ name: "a", delay: 20 }, { name: "b", delay: 0 }, { name: "c", delay: 10 }])`,
      expectedOutput: `["b", "c", "a"]`,
      starter: `function scheduleOrder(tasks) {
  return new Promise((resolve) => {
    const order = [];
    // Schedule each task with setTimeout.
    // Push its name into \`order\` when it fires.
    // Call resolve(order) once every task has fired.
    resolve(order);
  });
}
`,
      hints: [
        "Loop over `tasks` and call `setTimeout(() => ..., task.delay)` for each one.",
        "Inside the callback push `task.name`, then check `order.length === tasks.length`.",
        "Handle the empty array before scheduling anything, otherwise the promise never resolves.",
      ],
      tests: [
        { description: "orders by delay", call: `scheduleOrder([{ name: "a", delay: 20 }, { name: "b", delay: 0 }, { name: "c", delay: 10 }])`, expected: ["b", "c", "a"] },
        { description: "equal delays keep registration order", call: `scheduleOrder([{ name: "x", delay: 5 }, { name: "y", delay: 5 }, { name: "z", delay: 0 }])`, expected: ["z", "x", "y"] },
        { description: "empty list resolves to []", call: "scheduleOrder([])", expected: [], hidden: true },
      ],
      solution: `function scheduleOrder(tasks) {
  return new Promise((resolve) => {
    const order = [];
    if (tasks.length === 0) return resolve(order);
    for (const task of tasks) {
      setTimeout(() => {
        order.push(task.name);
        if (order.length === tasks.length) resolve(order);
      }, task.delay);
    }
  });
}`,
      explanation: "The host fires timers by due time; ties are broken by creation order. Counting completed callbacks tells us when the last one has run. The empty case must resolve immediately because no callback will ever run to do it.",
    },
    {
      kind: "code",
      id: "countdown-interval",
      title: "Countdown with setInterval",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `countdown(from, intervalMs)` that uses **setInterval** to emit `from, from-1, …, 1` and finally the string `\"go\"`, one value per tick. Return a promise resolving to the array of emitted values. The interval must be cleared after `\"go\"` (the sandbox warns about timers left running).",
      requirements: ["Use setInterval and clearInterval", "Emit one value per tick", "Finish with \"go\"", "countdown(0, ms) emits only \"go\""],
      input: "countdown(3, 5)",
      expectedOutput: `[3, 2, 1, "go"]`,
      starter: `function countdown(from, intervalMs) {
  return new Promise((resolve) => {
    const emitted = [];
    // Start an interval. On each tick, push the next value.
    // After pushing "go", clear the interval and resolve(emitted).
  });
}
`,
      hints: [
        "Keep a `current` variable starting at `from`.",
        "On each tick: if `current > 0` push it and decrement; otherwise push \"go\", clear and resolve.",
        "Store the ID returned by `setInterval` so the callback can call `clearInterval(id)`.",
      ],
      tests: [
        { description: "counts down from 3", call: "countdown(3, 5)", expected: [3, 2, 1, "go"] },
        { description: "counts down from 1", call: "countdown(1, 5)", expected: [1, "go"] },
        { description: "from 0 emits only go", call: "countdown(0, 5)", expected: ["go"], hidden: true },
      ],
      solution: `function countdown(from, intervalMs) {
  return new Promise((resolve) => {
    const emitted = [];
    let current = from;
    const id = setInterval(() => {
      if (current > 0) {
        emitted.push(current);
        current--;
      } else {
        emitted.push("go");
        clearInterval(id);
        resolve(emitted);
      }
    }, intervalMs);
  });
}`,
      explanation: "The interval callback closes over `current`, `emitted` and `id`. Each tick produces exactly one value; the final tick emits \"go\", stops the interval and resolves. Without `clearInterval` the callback would run forever.",
    },
    {
      kind: "code",
      id: "poll-until",
      title: "Poll until a condition holds (recursive setTimeout)",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `pollUntil(check, intervalMs, maxAttempts)`. Call `check()` immediately; if it returns `true`, resolve with the attempt number (1-based). Otherwise wait `intervalMs` using **setTimeout** and try again. If `maxAttempts` checks all return false, resolve with `null`. Do not use setInterval.",
      requirements: ["First check runs synchronously", "Use recursive setTimeout between attempts", "Resolve with the 1-based attempt number", "Resolve null after maxAttempts failures"],
      input: "let n = 0; pollUntil(() => ++n === 3, 5, 10)",
      expectedOutput: "3",
      starter: `function pollUntil(check, intervalMs, maxAttempts) {
  return new Promise((resolve) => {
    // attempt(1) ... if check() is true resolve(attempt),
    // if attempts are exhausted resolve(null),
    // otherwise setTimeout(() => attempt(n + 1), intervalMs)
    resolve(null);
  });
}
`,
      hints: [
        "Define an inner function `attempt(n)` and call `attempt(1)` right away.",
        "In `attempt`, check success first, then whether `n >= maxAttempts`.",
        "Schedule the next attempt with `setTimeout(() => attempt(n + 1), intervalMs)`.",
      ],
      tests: [
        { description: "succeeds on third attempt", call: "(() => { let n = 0; return pollUntil(() => ++n === 3, 5, 10); })()", expected: 3 },
        { description: "succeeds immediately", call: "pollUntil(() => true, 5, 3)", expected: 1 },
        { description: "gives up after maxAttempts", call: "pollUntil(() => false, 2, 4)", expected: null },
        { description: "counts exactly maxAttempts calls", call: "(async () => { let calls = 0; await pollUntil(() => { calls++; return false; }, 1, 5); return calls; })()", expected: 5, hidden: true },
      ],
      solution: `function pollUntil(check, intervalMs, maxAttempts) {
  return new Promise((resolve) => {
    function attempt(n) {
      if (check()) return resolve(n);
      if (n >= maxAttempts) return resolve(null);
      setTimeout(() => attempt(n + 1), intervalMs);
    }
    attempt(1);
  });
}`,
      explanation: "Each attempt schedules the next one only after it has finished, so attempts can never overlap and there is nothing to clear on success: we simply stop scheduling. This is the skeleton of every polling and retry helper.",
    },
  ],

  quiz: [
    {
      id: "q-order-basic",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is logged?",
      code: { language: "javascript", code: `setTimeout(() => console.log("A"), 0);\nconsole.log("B");\nsetTimeout(() => console.log("C"), 0);\nconsole.log("D");` },
      options: ["A B C D", "B D A C", "B D C A", "A C B D"],
      answer: 1,
      optionNotes: ["Timer callbacks never interrupt running synchronous code.", null, "Timers with equal delays fire in registration order, so A comes before C.", "Synchronous logs run first."],
      explanation: "Synchronous logs (B, D) run first. Both timers have the same delay, so they fire in the order they were created: A then C.",
    },
    {
      id: "q-delay-minimum",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`setTimeout(fn, 100)` guarantees that `fn` runs exactly 100ms later.",
      answer: false,
      explanation: "The delay is a minimum. The callback is queued after 100ms and runs when the event loop gets to it, which can be much later if the thread is busy or the tab is throttled.",
    },
    {
      id: "q-call-vs-pass",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "Why does this log \"saved\" immediately instead of after one second?",
      code: { language: "javascript", code: `function save() { console.log("saved"); }\nsetTimeout(save(), 1000);` },
      options: [
        "setTimeout ignores delays under 2 seconds",
        "`save()` is called immediately and its return value (undefined) is passed as the callback",
        "Function declarations are hoisted, so they run first",
        "console.log is synchronous",
      ],
      answer: 1,
      explanation: "The parentheses call `save` right away. Pass the function itself (`setTimeout(save, 1000)`) or wrap it (`() => save()`).",
    },
    {
      id: "q-interval-vs-timeout",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You poll an API whose response time varies between 50ms and 3s. Which approach avoids overlapping requests?",
      options: [
        "setInterval(poll, 1000)",
        "Schedule the next poll with setTimeout after the current response arrives",
        "A while loop with Date.now() checks",
        "setInterval(poll, 0)",
      ],
      answer: 1,
      optionNotes: ["Slow responses would overlap the next tick.", null, "This blocks the thread entirely.", "This floods the API with requests."],
      explanation: "Recursive setTimeout starts the next wait only after the previous request has finished, guaranteeing no overlap and allowing backoff.",
    },
    {
      id: "q-clear-fn",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which function stops a repeating timer created with `setInterval`? (Function name only.)",
      accepted: ["clearInterval", "clearInterval()"],
      explanation: "`clearInterval(id)` cancels the interval with that ID. Store the ID when you create the interval.",
    },
  ],

  recap: [
    "Synchronous code blocks until it finishes; asynchronous code delivers results later via callbacks, promises or events.",
    "Timers are host APIs: the host waits, then queues a task; the event loop runs it when the stack is empty.",
    "A timer delay is a minimum; callbacks never interrupt running code (run-to-completion).",
    "Keep timer IDs and clear them; uncleared intervals leak memory and work.",
    "Prefer recursive setTimeout for polling and retries; it prevents overlap and supports backoff.",
  ],

  flashcards: [
    { id: "fc-async-def", kind: "definition", front: "Asynchronous code", back: "Code that starts an operation now and handles its result later (callback, promise, event) without blocking the thread." },
    { id: "fc-timeout-0", kind: "concept", front: "When does `setTimeout(fn, 0)` run `fn`?", back: "After the current synchronous code and all pending microtasks finish, when the event loop picks its task." },
    { id: "fc-interval-stop", kind: "syntax", front: "How do you stop an interval?", back: "`const id = setInterval(fn, ms); … clearInterval(id);`" },
    { id: "fc-interval-leak", kind: "mistake", front: "Risk of an uncleared setInterval?", back: "It runs forever, keeping its closure (and referenced DOM/data) alive: a memory and CPU leak." },
    { id: "fc-recursive-timeout", kind: "interview", front: "Why prefer recursive setTimeout for polling?", back: "Next run starts only after the previous finished: no overlap, guaranteed gap, variable (backoff) delays." },
  ],

  references: [
    { label: "MDN: setTimeout()", url: "https://developer.mozilla.org/en-US/docs/Web/API/Window/setTimeout" },
    { label: "MDN: setInterval()", url: "https://developer.mozilla.org/en-US/docs/Web/API/Window/setInterval" },
    { label: "MDN: Introducing asynchronous JavaScript", url: "https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Async_JS/Introducing" },
    { label: "Node.js: Timers", url: "https://nodejs.org/api/timers.html" },
  ],
};

export default syncVsAsyncAndTimers;
