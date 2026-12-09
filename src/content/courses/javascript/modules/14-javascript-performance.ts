import type { Module } from "@/types/content";
import bigOAndMemoization from "../lessons/javascript-performance/big-o-and-memoization";
import debouncingAndThrottling from "../lessons/javascript-performance/debouncing-and-throttling";
import eventLoopPerformanceAndProfiling from "../lessons/javascript-performance/event-loop-performance-and-profiling";
import memoryLeaksAndGarbageCollection from "../lessons/javascript-performance/memory-leaks-and-garbage-collection";
import lazyLoadingAndCodeSplitting from "../lessons/javascript-performance/lazy-loading-and-code-splitting";

const javascriptPerformance: Module = {
  slug: "javascript-performance",
  title: "JavaScript Performance",
  level: "advanced",
  introduction: `Fast JavaScript is rarely about clever micro-optimisations. It comes from doing less work (better algorithms, caching, rate-limiting), doing it at the right time (yielding to the event loop, loading code only when it is needed) and not holding on to memory you no longer need. This module gives you the mental models and the tools for all three.

You will start with **Big O** and **memoization** to reason about how work grows, control bursts of events with **debouncing and throttling**, keep the main thread responsive by understanding **event loop performance** and **profiling** real code, learn how **garbage collection** works so you can find and fix **memory leaks**, and finally ship less JavaScript with **lazy loading** and **code splitting**. Browser-only techniques (DOM, DevTools, \`import()\` of real files) are shown as display-only snippets; the runnable examples and exercises model them in plain, deterministic JavaScript.`,
  objectives: [
    "Estimate the time and space complexity of JavaScript code and remove accidental O(n²) work",
    "Apply memoization, debouncing and throttling correctly, with bounded memory",
    "Keep the main thread responsive by splitting long tasks, yielding with tasks and offloading to workers",
    "Measure and profile performance with the Performance API, DevTools and Node.js tools before optimising",
    "Explain how garbage collection works and find and fix common memory leaks",
    "Reduce startup cost with code splitting, lazy loading and resource hints",
  ],
  lessons: [bigOAndMemoization, debouncingAndThrottling, eventLoopPerformanceAndProfiling, memoryLeaksAndGarbageCollection, lazyLoadingAndCodeSplitting],
  quiz: [
    {
      id: "m14-complexity",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "`products.filter((p) => favouriteIds.includes(p.id))` is slow with 50,000 products and 5,000 favourites. What is the best fix?",
      options: ["Replace `filter` with a `for` loop", "Build `new Set(favouriteIds)` once and use `set.has(p.id)`", "Memoize `filter`", "Sort both arrays first"],
      answer: 1,
      explanation: "The original is O(n × m). A Set makes each lookup O(1) on average, giving O(n + m). Swapping loop syntax only changes constants.",
    },
    {
      id: "m14-debounce-throttle",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An autosave should run after the user stops typing for a second, but at least every 10 seconds during long continuous typing. What do you use?",
      options: ["Throttle with a 1 s interval", "Debounce with `wait: 1000` and `maxWait: 10000`", "requestAnimationFrame", "setInterval every 10 s"],
      answer: 1,
      explanation: "Debounce captures \"after the pause\"; `maxWait` guarantees a save during a burst that never pauses.",
    },
    {
      id: "m14-yield",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A timer was queued with `setTimeout(() => log.push(\"T\"), 0)` before a loop that pushes 1, 2, 3 and does `await new Promise((r) => setTimeout(r, 0))` after pushing 1. What is the final log?",
      options: ["1 2 3 T", "T 1 2 3", "1 T 2 3", "1 2 T 3"],
      answer: 2,
      explanation: "The task-based yield after 1 ends the current task; the earlier timer task runs first, then the loop continues.",
    },
    {
      id: "m14-leak",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which changes fix a leak where each opened-and-closed modal stays in memory? (Select all that apply)",
      options: [
        "Remove the modal's `keydown` listener on `document` when it closes (or abort its AbortSignal)",
        "Clear the modal's `setInterval` when it closes",
        "Call `gc()` manually after closing",
        "Remove the closed modal from the `openedModals` array that tracks history",
      ],
      answers: [0, 1, 3],
      explanation: "Each fix breaks a path from a root to the modal. You cannot (and should not need to) trigger GC; unreachable objects are collected automatically.",
      optionNotes: [null, null, "Collection would not free a modal that is still reachable; the reference is the problem.", null],
    },
    {
      id: "m14-profile",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Before optimising, you should record a profile or measure, because the slowest part of an app is often not where you expect.",
      answer: true,
      explanation: "Profiles reveal self-time hotspots, forced layouts, GC and long tasks; optimising unmeasured code often has no visible effect.",
    },
    {
      id: "m14-split",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A 400 KB rich-text editor is used by 5% of visitors, only after clicking \"Write a review\". How should it be loaded?",
      options: ["Statically imported in the entry bundle", "With dynamic `import()` on click, prefetched on hover", "With `<link rel=\"preload\">` on every page", "Inline in the HTML"],
      answer: 1,
      explanation: "Import on interaction keeps it out of the initial bundle for the 95% who never use it; a hover prefetch hides most of the latency for those who do.",
    },
    {
      id: "m14-measure",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which Performance API method creates a named duration between two marks that shows up in the DevTools Timings track? Type `performance.______`.",
      accepted: ["measure", "performance.measure", "measure()", "performance.measure()"],
      explanation: "`performance.measure(name, startMark, endMark)` records a `PerformanceMeasure` entry with a `duration`.",
    },
  ],
  assignment: {
    title: "Performance audit and fix of a data-heavy dashboard",
    brief: `Take a dashboard you built earlier (for example, the Module 12 product catalogue or the Module 15 expense tracker) and load it with realistic data: at least 20,000 records. Audit it like a performance engineer: measure first, find the biggest problems, fix them one at a time, and measure again. Document each finding with before/after numbers so a teammate can review the evidence.`,
    requirements: [
      "Record a baseline: DevTools Performance profile with 4× CPU throttling, Lighthouse report (LCP, TBT) and a heap snapshot after 5 repetitions of a typical interaction",
      "Remove at least one accidental O(n²) path (for example `includes` inside `filter`) and memoize one expensive derived value with a bounded cache",
      "Debounce the search input and rAF-throttle any scroll- or pointer-driven visual updates",
      "Split any task over 50 ms into chunks that yield with `scheduler.yield()` (with a `setTimeout` fallback) or move it into a Web Worker",
      "Find and fix at least one memory leak (listener, interval, cache or detached DOM nodes), proven with a heap snapshot comparison",
      "Code-split the charts or any rarely used feature with dynamic `import()`, lazy-load off-screen images and add `performance.mark`/`measure` around the main data pipeline",
    ],
    acceptanceCriteria: [
      "No main-thread task over 50 ms during search, filtering or scrolling in a throttled profile",
      "Typing in the search box triggers at most one filter run per pause, verified with a counter or the profiler",
      "Heap size returns to its baseline (within 10%) after repeating the open/close interaction 10 times",
      "The initial route's JavaScript is smaller than before, and the split feature appears as its own chunk in the bundle report",
      "A short write-up lists each change with before/after measurements (TBT, INP or task durations, heap size, bundle size)",
    ],
    stretchGoals: [
      "Virtualise the results list so only visible rows are in the DOM",
      "Report INP and long-animation-frame entries from real usage with `web-vitals` and a PerformanceObserver",
      "Add a CI bundle-size budget with size-limit",
    ],
  },
  summary: [
    "Big O describes how work grows; fix the complexity class (Sets/Maps instead of nested scans) before micro-optimising, and memoize pure, repeated work with bounded caches.",
    "Debounce when only the final state matters, throttle (or use rAF) for steady updates during a burst.",
    "Keep main-thread tasks under 50 ms: do less, chunk work and yield with a task, or move it to a worker; avoid layout thrashing.",
    "Measure with `performance.now()`, marks/measures, PerformanceObserver and profilers; optimise the biggest self-time first and re-measure.",
    "The GC frees unreachable memory; leaks are unwanted reachable paths from listeners, timers, caches, closures and detached DOM nodes.",
    "Code splitting with `import()` and lazy loading of images and features cut startup cost; prefetching hides the latency they add.",
  ],
};

export default javascriptPerformance;
