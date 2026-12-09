import type { Module } from "@/types/content";
import whatIsAClosure from "../lessons/closures/what-is-a-closure";
import closurePatterns from "../lessons/closures/closure-patterns";
import closuresInAsyncCode from "../lessons/closures/closures-in-async-code";
import closureInterviewQuestions from "../lessons/closures/closure-interview-questions";

const closures: Module = {
  slug: "closures",
  title: "Closures",
  level: "intermediate",
  introduction: `Closures are where scope (previous module) turns into a practical superpower. A function remembers the environment it was created in, so it can carry private state, configuration and context wherever it goes, including into callbacks that run much later.

This module starts with the mechanism (lexical environments and the hidden [[Environment]] slot), applies it to everyday patterns (data privacy, factories, memoization), follows closures into asynchronous code (timers, stale state, debounce, races), and finishes with the closure questions that appear in almost every JavaScript interview.`,
  objectives: [
    "Define closures in terms of lexical environments and explain how engines implement them",
    "Use closures for private state, function factories, partial application and memoization",
    "Predict what asynchronous callbacks see and avoid stale-closure and shared-binding bugs",
    "Implement debounce, throttle, once, memoize and curry from scratch",
    "Confidently answer classic closure interview questions, including the var + setTimeout loop",
  ],
  lessons: [whatIsAClosure, closurePatterns, closuresInAsyncCode, closureInterviewQuestions],
  quiz: [
    {
      id: "m6-def",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which statement best describes a closure?",
      options: [
        "A function bundled with a reference to the lexical environment where it was created",
        "A function that has been returned from another function and copied its variables",
        "A special object created with the `closure` keyword",
        "A function that cannot access global variables",
      ],
      answer: 0,
      optionNotes: [null, "Closures keep references to bindings, not copies, and every function is a closure, returned or not.", "There is no such keyword.", "Closures can access every enclosing scope, including the global one."],
      explanation: "Every function stores its creation environment in [[Environment]] and uses it for variable lookup whenever it runs.",
    },
    {
      id: "m6-output-mix",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: {
        language: "javascript",
        code: `function make() {
  let n = 0;
  return [() => ++n, () => n];
}
const [inc, get] = make();
const [inc2] = make();
inc(); inc(); inc2();
console.log(get());`,
      },
      options: ["2", "3", "1", "0"],
      answer: 0,
      explanation: "`inc` and `get` come from the same call and share `n`, which `inc` raised to 2. `inc2` belongs to a different environment.",
    },
    {
      id: "m6-loop",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `for (var i = 0; i < 2; i++) setTimeout(() => console.log(i));\nfor (let j = 0; j < 2; j++) setTimeout(() => console.log(j));` },
      options: ["2 2 0 1", "0 1 0 1", "2 2 2 2", "0 1 2 2"],
      answer: 0,
      explanation: "The `var` callbacks share one `i` (2 after the loop). The `let` loop has a binding per iteration. Timers fire in registration order.",
    },
    {
      id: "m6-memo",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "You memoize `formatInvoice(invoice)` in a long-running Node.js service, keyed by the invoice object in a `Map`. Which problems can occur? (Select all that apply)",
      options: [
        "Equal invoices fetched separately are different objects, so the cache misses",
        "The Map keeps every invoice object alive, so memory grows",
        "If invoices are mutated after caching, stale results are returned",
        "Map lookups are O(n), so the cache is slower than recomputing",
      ],
      answers: [0, 1, 2],
      explanation: "Object keys compare by reference, a `Map` retains its keys strongly (a `WeakMap` would not), and mutation breaks the purity assumption. Map lookups are amortised O(1).",
    },
    {
      id: "m6-stale",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A stale closure happens because closures copy variable values at the moment they are created.",
      answer: false,
      explanation: "Closures reference live bindings. Staleness happens when a callback holds an *old binding* (e.g. from an earlier render or call) while newer code uses a newer binding.",
    },
    {
      id: "m6-debounce",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "The technique that runs a function only after calls have stopped for a given time (e.g. search-as-you-type) is called ____.",
      accepted: ["debounce", "debouncing"],
      explanation: "Debounce keeps a pending timer in a closure and resets it on every call.",
    },
  ],
  assignment: {
    title: "Build a closure-powered utilities library",
    brief: "Create `utils.js` exporting closure-based helpers that you would actually use in a frontend or Node.js project, with tests that prove their behaviour, including asynchronous timing.",
    requirements: [
      "Implement `once(fn)`, `memoize(fn, { max })` with LRU eviction, `debounce(fn, wait)` with `cancel()`, and `throttle(fn, wait)`",
      "Implement `createStore(initialState)` with `getState`, `setState(updater)` and `subscribe(listener)` returning an unsubscribe function, keeping state private",
      "Implement `createLatestOnly(asyncFn)` that resolves only the most recent call and ignores stale results",
      "Write tests (Node's built-in `node:test` or Vitest) using fake timers or injected clocks for the timing-based helpers",
    ],
    acceptanceCriteria: [
      "No helper stores state in module-level variables shared between instances",
      "Internal state (cache, timers, listeners, store state) is not reachable as a property of returned values",
      "`memoize` never holds more than `max` entries and caches `undefined` results correctly",
      "All tests pass, including a test proving a stale async result is discarded",
    ],
    stretchGoals: [
      "Add trailing-call support to `throttle`",
      "Make `memoize` accept a custom key function and use a `WeakMap` for single object arguments",
    ],
  },
  summary: [
    "A closure is a function plus the lexical environment it was created in; lookups follow where code is written.",
    "Closures capture live bindings; functions created in the same call share state, separate calls get separate state.",
    "Data privacy, factories, partial application, currying and memoization are all closure patterns.",
    "Async callbacks keep their environment alive until they run; watch for shared bindings, stale closures and races.",
    "The var + setTimeout loop prints the final value because of a single shared binding; `let` creates one per iteration.",
    "Long-lived closures retain memory: clean up listeners and timers and bound your caches.",
  ],
};

export default closures;
