import type { Module } from "@/types/content";
import syncVsAsyncAndTimers from "../lessons/asynchronous/sync-vs-async-and-timers";
import callbacksAndCallbackHell from "../lessons/asynchronous/callbacks-and-callback-hell";
import promisesStatesAndChaining from "../lessons/asynchronous/promises-states-and-chaining";
import promiseCombinators from "../lessons/asynchronous/promise-combinators";
import asyncAwaitAndErrorHandling from "../lessons/asynchronous/async-await-and-error-handling";
import eventLoopMicrotasksMacrotasks from "../lessons/asynchronous/event-loop-microtasks-macrotasks";
import nodejsEventLoop from "../lessons/asynchronous/nodejs-event-loop";

const asynchronous: Module = {
  slug: "asynchronous",
  title: "Asynchronous JavaScript",
  level: "intermediate",
  introduction: `JavaScript runs your code on a single thread, yet it powers responsive UIs and servers handling thousands of connections. This module explains how: from timers and callbacks, through promises, combinators and async/await, to the precise rules of the event loop in browsers and in Node.js. By the end you will be able to predict the output order of any async snippet, coordinate concurrent work safely, and handle failures the way production systems need to.`,
  objectives: [
    "Explain the difference between synchronous and asynchronous execution and use timers correctly",
    "Read and adapt callback APIs, and explain why promises replaced them",
    "Build promise chains and choose the right combinator (all, allSettled, race, any)",
    "Write async/await code with robust error handling, timeouts and retries",
    "Predict execution order using the task queue, microtask queue and event loop rules",
    "Describe the Node.js event loop phases, process.nextTick and setImmediate",
  ],
  lessons: [
    syncVsAsyncAndTimers,
    callbacksAndCallbackHell,
    promisesStatesAndChaining,
    promiseCombinators,
    asyncAwaitAndErrorHandling,
    eventLoopMicrotasksMacrotasks,
    nodejsEventLoop,
  ],
  quiz: [
    {
      id: "m11-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: {
        language: "javascript",
        code: `console.log("a");\nsetTimeout(() => console.log("b"), 0);\n(async () => {\n  console.log("c");\n  await null;\n  console.log("d");\n})();\nPromise.resolve().then(() => console.log("e"));\nconsole.log("f");`,
      },
      options: ["a c f d e b", "a c f e d b", "a f c d e b", "a c d f e b"],
      answer: 0,
      optionNotes: [null, "The await continuation was queued before the `then` handler.", "The async function body runs synchronously until await.", "`d` runs after the synchronous code finishes."],
      explanation: "Sync: a, c (async body until await), f. Microtasks in queue order: d (queued at await), then e. Task: b.",
    },
    {
      id: "m11-combinator",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A product page needs price and stock (both required) and reviews (optional). Which design is best?",
      options: [
        "Await price, then stock, then reviews sequentially",
        "Promise.all for all three",
        "Start all three; Promise.all for price and stock, and handle reviews separately (allSettled or catch → fallback)",
        "Promise.race for all three",
      ],
      answer: 2,
      explanation: "Start everything concurrently, fail fast on required data, and let the optional request degrade gracefully without breaking the page.",
    },
    {
      id: "m11-forEach",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`items.forEach(async (item) => await save(item))` waits for all saves before the next statement runs.",
      answer: false,
      explanation: "`forEach` ignores the promises its callback returns. Use `for…of` with await or `Promise.all`.",
    },
    {
      id: "m11-microtask-types",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which callbacks run *before* a `setTimeout(fn, 0)` scheduled at the same time? (Select all that apply)",
      options: ["Promise.resolve().then(fn)", "queueMicrotask(fn)", "process.nextTick(fn) in Node.js", "A second setTimeout(fn, 0) scheduled afterwards"],
      answers: [0, 1, 2],
      explanation: "Microtasks and nextTicks run before the loop moves on to the next task. A second timer with the same delay runs after the first.",
    },
    {
      id: "m11-node-immediate",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "Inside an I/O callback in Node.js you schedule `setTimeout(A, 0)` and `setImmediate(B)`. What runs first and why?",
      options: [
        "A, because timers have the highest priority",
        "B, because the check phase follows the poll phase in the same iteration",
        "It is non-deterministic",
        "Both run at the same time on different threads",
      ],
      answer: 1,
      explanation: "I/O callbacks run in the poll phase; check (setImmediate) comes next, while timers wait for the next iteration. The order is only non-deterministic from the main module.",
    },
    {
      id: "m11-return-await",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Inside `try { ... }` in an async function, what keyword must follow `return` so that a rejected promise is caught by the local `catch`?",
      accepted: ["await", "return await"],
      explanation: "`return await promise` throws the rejection inside the try block. A plain `return promise` exits the try first.",
    },
  ],
  assignment: {
    title: "Resilient data loader",
    brief: `Build a small, framework-free \`createLoader\` module (pure JavaScript, runnable in Node.js or the browser) that loads several resources from a fake API with realistic behaviour: random latency, occasional 503 errors and one endpoint that sometimes hangs. The loader must load required resources fail-fast, optional resources best-effort, enforce per-request timeouts, retry transient errors with exponential backoff, cap concurrency, and report results in a predictable shape.`,
    requirements: [
      "A fake API module whose functions return promises with configurable latency and failure rate",
      "`withTimeout`, `retry` (transient errors only, exponential backoff with jitter) and `mapLimit` helpers implemented by you",
      "`loadAll({ required, optional })` that uses Promise.all for required and Promise.allSettled for optional resources",
      "Every promise is awaited or handled; no unhandled rejections under any failure scenario",
      "A demo script that logs the timeline (start/end of each request) so the concurrency is visible",
    ],
    acceptanceCriteria: [
      "When an optional resource fails, `loadAll` still resolves and marks it as unavailable",
      "When a required resource fails after retries, `loadAll` rejects with an error whose `cause` is the last underlying error",
      "A hanging request is rejected by the timeout and the timer is cleared on success",
      "Never more than N requests are in flight (verified by a counter in the fake API)",
      "Running the demo with `node --unhandled-rejections=strict` never crashes",
    ],
    stretchGoals: [
      "Add AbortController support so a timeout cancels the underlying fake request",
      "Add a stale-while-revalidate cache for optional resources",
      "Measure event loop delay while the loader runs and print the p99",
    ],
  },
  summary: [
    "Asynchronous APIs let the single JavaScript thread start work and handle results later, keeping UIs and servers responsive.",
    "Callbacks work but suffer from nesting and inversion of control; promises settle once, always async, and compose.",
    "then returns a new promise; combinators coordinate groups: all (fail-fast), allSettled (all outcomes), race (first settled), any (first fulfilled).",
    "async/await is promise syntax; handle errors with try/catch, `return await`, typed errors with cause, and targeted retries.",
    "Event loop: one task, then all microtasks, then rendering (browser). Node.js adds phases, nextTick and setImmediate.",
  ],
};

export default asynchronous;
