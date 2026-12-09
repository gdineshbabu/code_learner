import type { Module } from "@/types/content";
import arrayBasics from "../lessons/arrays/array-basics";
import mapFilterReduce from "../lessons/arrays/map-filter-reduce";
import searchingAndTesting from "../lessons/arrays/searching-and-testing";
import sliceSpliceSortFlat from "../lessons/arrays/slice-splice-sort-flat";
import mutationAndPerformance from "../lessons/arrays/mutation-and-performance";

const arrays: Module = {
  slug: "arrays",
  title: "Arrays",
  level: "intermediate",
  introduction: `Arrays are JavaScript's workhorse collection: API responses, UI lists, rows, events and queues all end up in them. This module starts with how arrays really work (indices, \`length\`, holes, iteration and destructuring), then covers the higher-order methods that replace most manual loops (\`map\`, \`filter\`, \`reduce\`, \`find\`, \`some\`, \`every\`), the reshaping methods (\`slice\`, \`splice\`, \`sort\`, \`flat\`, \`flatMap\`), and finishes with the two topics that separate working code from production-ready code: **mutation vs immutability** and **performance**.`,
  objectives: [
    "Create, index, iterate and destructure arrays without falling into hole and off-by-one traps",
    "Express data transformations with map, filter and reduce, and explain how they work internally",
    "Search and test arrays with find, findIndex, some, every and includes, knowing their equality rules",
    "Reshape arrays with slice, splice, sort (with correct comparators), flat and flatMap",
    "Distinguish mutating from non-mutating methods and write immutable updates for application state",
    "Identify and fix performance problems such as accidental O(n²) loops and holey arrays",
  ],
  lessons: [arrayBasics, mapFilterReduce, searchingAndTesting, sliceSpliceSortFlat, mutationAndPerformance],
  quiz: [
    {
      id: "m8-holes",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this log?",
      code: { language: "javascript", code: `const a = Array(3);\nconsole.log(a.map((_, i) => i), Array.from(a, (_, i) => i));` },
      options: [
        "[ 0, 1, 2 ] [ 0, 1, 2 ]",
        "[ <3 empty items> ] [ 0, 1, 2 ]",
        "[ <3 empty items> ] [ <3 empty items> ]",
        "[] [ 0, 1, 2 ]",
      ],
      answer: 1,
      explanation: "`map` skips holes, so it returns an array of three holes. `Array.from` iterates every index (reading holes as `undefined`) and calls the mapper for each, producing `[ 0, 1, 2 ]`.",
    },
    {
      id: "m8-sort-default",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does `[1, 5, 10, 50].sort()` return?",
      options: ["[ 1, 5, 10, 50 ]", "[ 1, 10, 5, 50 ]", "[ 50, 10, 5, 1 ]", "[ 1, 10, 50, 5 ]"],
      answer: 1,
      explanation: "The default sort compares strings: `\"1\" < \"10\" < \"5\" < \"50\"`. Use `(a, b) => a - b` for numbers.",
    },
    {
      id: "m8-method-choice",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You need to know whether **any** order in a list of 100,000 is over $10,000, as quickly as possible. Which is best?",
      options: [
        "`orders.filter((o) => o.total > 10000).length > 0`",
        "`orders.some((o) => o.total > 10000)`",
        "`orders.map((o) => o.total > 10000).includes(true)`",
        "`orders.reduce((found, o) => found || o.total > 10000, false)`",
      ],
      answer: 1,
      optionNotes: ["Scans everything and allocates an array.", null, "Allocates a 100,000-element array before searching it.", "Correct result but cannot stop early: reduce always visits every element."],
      explanation: "`some` returns `true` at the first match and allocates nothing.",
    },
    {
      id: "m8-mutating",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which calls change `arr` itself? (Select all that apply)",
      options: ["`arr.slice(1)`", "`arr.splice(1)`", "`arr.toSorted()`", "`arr.reverse()`", "`arr.flat()`", "`arr.length = 0`"],
      answers: [1, 3, 5],
      explanation: "`splice`, `reverse` and assigning `length` mutate. `slice`, `toSorted` and `flat` return new arrays.",
    },
    {
      id: "m8-reduce-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "This works in tests but throws in production for some users. Why?",
      code: { language: "javascript", code: `const longest = user.posts.reduce((a, b) => (a.length > b.length ? a : b));` },
      options: [
        "`reduce` cannot compare strings",
        "Users with no posts make `reduce` throw because there is no initial value",
        "`reduce` iterates in random order",
        "Arrow functions cannot be passed to `reduce`",
      ],
      answer: 1,
      explanation: "On an empty array, `reduce` without an initial value throws `TypeError: Reduce of empty array with no initial value`. Guard for empty arrays or pass an initial value.",
    },
    {
      id: "m8-includes-nan",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`[NaN].includes(NaN)` is `true`, but `[NaN].indexOf(NaN)` is `-1`.",
      answer: true,
      explanation: "`includes` uses SameValueZero; `indexOf` uses strict equality, under which `NaN` is not equal to itself.",
    },
    {
      id: "m8-destructure",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the statement so that `first` is the first element and `rest` holds all others: `const [first, ____] = list;`",
      accepted: ["...rest"],
      explanation: "A rest element `...rest` collects the remaining elements into a new array. It must be the last element in the pattern.",
    },
  ],
  assignment: {
    title: "Build an immutable data-grid engine",
    brief: "Write a small, framework-agnostic module that powers a data table: it takes an array of row objects and a view configuration (filters, sort keys, page) and returns the rows to display plus summary statistics. All operations must be pure: the input rows are never mutated, and unchanged row objects keep their identity so a UI can skip re-rendering them.",
    requirements: [
      "`getView(rows, { filters, sort, page, pageSize })` returns `{ rows, total, pageCount }`: apply all filters (predicate objects such as `{ field, op: \"eq\" | \"gt\" | \"includes\", value }`), then a multi-key stable sort (`[{ field, direction }]`), then pagination with `slice`",
      "String fields sort with a reused `Intl.Collator` (numeric, case-insensitive); number and Date fields sort numerically",
      "`summarize(rows, field)` returns `{ count, min, max, sum, avg }` in a single `reduce` pass",
      "`updateRow(rows, id, changes)` and `removeRow(rows, id)` return new arrays using immutable patterns, reusing unchanged row objects",
      "Membership filters (for example `field in [list of 1,000 ids]`) use a `Set` so filtering 50,000 rows stays linear",
    ],
    acceptanceCriteria: [
      "A test proves the input array and its row objects are unchanged after every function call",
      "Rows with equal sort keys keep their original relative order",
      "`updateRow` returns an array where every unchanged row is `===` to the original row",
      "`getView` on 50,000 generated rows completes without nested O(n²) scans (verified by reviewing the code or counting comparisons)",
      "Empty inputs (no rows, no filters, empty page) return sensible results without throwing",
    ],
    stretchGoals: [
      "Add `groupBy(rows, field)` using `Map.groupBy` and per-group summaries",
      "Add a `flatMap`-based `expand(rows, field)` that turns rows with array fields (e.g. tags) into one row per value",
      "Memoise `getView` by input identity so repeated calls with the same arguments return the same array",
    ],
  },
  summary: [
    "Arrays are objects with index keys and a self-maintaining `length`; avoid holes and detect arrays with `Array.isArray`.",
    "`map` transforms, `filter` selects, `reduce` aggregates (always with an initial value); `forEach` is for side effects only.",
    "`find`, `findIndex`, `some` and `every` short-circuit; `includes` uses SameValueZero and finds `NaN`.",
    "`slice` copies, `splice` edits in place; `sort` needs a comparator and is stable since ES2019; `flat`/`flatMap` flatten nested data.",
    "Mutating methods change every holder of the reference: use `toSorted`, `toSpliced`, `with` and spread for shared data and state.",
    "Performance comes from complexity first (Sets/Maps instead of nested scans, no accumulator spreading) and from packed, homogeneous arrays.",
  ],
};

export default arrays;
