import type { Module } from "@/types/content";
import definingFunctions from "../lessons/functions/defining-functions";
import parametersAndArguments from "../lessons/functions/parameters-and-arguments";
import callbacksAndHigherOrderFunctions from "../lessons/functions/callbacks-and-higher-order-functions";
import pureFunctionsAndComposition from "../lessons/functions/pure-functions-and-composition";
import recursion from "../lessons/functions/recursion";

const functions: Module = {
  slug: "functions",
  title: "Functions",
  level: "beginner",
  introduction: `Functions are the core building block of JavaScript programs. In this module you learn every way to define them, how values flow in through parameters and out through \`return\`, and why treating functions as values (callbacks, higher-order functions, composition) shapes almost all modern JavaScript, from array pipelines to React and Express middleware. You finish with recursion and its real limits in JavaScript engines.

Closures and \`this\` are introduced here only where needed; each gets a dedicated module later in the course.`,
  objectives: [
    "Choose between function declarations, expressions, arrow functions and IIFEs, and explain their differences",
    "Design function signatures with default, rest and destructured parameters, and use spread syntax",
    "Write and consume callbacks and higher-order functions such as map, filter and reduce",
    "Write pure functions, update data immutably and compose functions with pipe and compose",
    "Solve recursive problems safely, using memoisation and explicit stacks where appropriate",
  ],
  lessons: [definingFunctions, parametersAndArguments, callbacksAndHigherOrderFunctions, pureFunctionsAndComposition, recursion],
  quiz: [
    {
      id: "m4-arrow-this",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which function form should you **not** use for an object method that reads `this`?",
      options: ["Method shorthand `save() {}`", "A function expression `save: function () {}`", "An arrow function `save: () => {}`", "A class method"],
      answer: 2,
      explanation: "Arrow functions take `this` from the surrounding scope instead of from the object they are called on, so `this` would not be the object.",
    },
    {
      id: "m4-defaults",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this log?",
      code: { language: "javascript", code: `function tag(name, ...classes) {\n  return \`<\${name} class="\${classes.join(" ")}">\`;\n}\nconsole.log(tag("div", ...["card", "shadow"], "big"));` },
      options: [`<div class="card shadow big">`, `<div class="card,shadow big">`, `<div class="big">`, `<div class="">`],
      answer: 0,
      explanation: "Spread expands the array into separate arguments, so the call is `tag(\"div\", \"card\", \"shadow\", \"big\")`, and the rest parameter collects the last three.",
    },
    {
      id: "m4-hof",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is `result`?",
      code: { language: "javascript", code: `const result = [1, 2, 3, 4]\n  .map((n) => n * 10)\n  .filter((n) => n > 15)\n  .reduce((sum, n) => sum + n, 0);` },
      options: ["90", "100", "70", "[20, 30, 40]"],
      answer: 0,
      explanation: "map → [10, 20, 30, 40], filter → [20, 30, 40], reduce → 90.",
    },
    {
      id: "m4-pure",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A function that calls `console.log` is a pure function as long as it always returns the same value for the same inputs.",
      answer: false,
      explanation: "Writing to the console is an observable side effect, so the function is impure even if its return value is deterministic.",
    },
    {
      id: "m4-recursion-scenario",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A Node.js service recursively walks a linked list of audit events that can be 500,000 entries long, and it crashes with a RangeError. What is the most appropriate fix?",
      options: ["Rewrite it in tail-call form", "Increase `--stack-size` until it works", "Rewrite the traversal as a loop", "Memoise the recursive function"],
      answer: 2,
      optionNotes: ["V8 does not implement proper tail calls.", "Raising the native stack limit can crash the process and just moves the limit.", null, "Memoisation does not reduce recursion depth."],
      explanation: "Linear data with data-dependent length should be traversed iteratively; a loop uses constant stack space.",
    },
    {
      id: "m4-iife",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about function forms are true? (Select all that apply)",
      options: [
        "Function declarations can be called before their line in the same scope",
        "An IIFE runs once, immediately, and can keep variables private",
        "Arrow functions have their own `arguments` object",
        "A named function expression's name is only visible inside the function",
      ],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Arrows use the `arguments` of the enclosing regular function; use rest parameters instead.", null],
      explanation: "Declarations are hoisted with their bodies, IIFEs create a private scope, and named expressions bind their name only internally. Arrows have no own `arguments`.",
    },
  ],
  assignment: {
    title: "Build a small data-processing toolkit",
    brief: `Create a single file \`toolkit.js\` with reusable, well-tested functions for processing an array of order objects \`{ id, customer, items: [{ sku, qty, price }], status, parentId }\`. Use pure functions and composition for the transformations, higher-order functions for reuse, and recursion for a nested structure. Write a short \`main\` section that composes them into a report and logs it.`,
    requirements: [
      "`pipe(...fns)` and at least four small pure transformation functions (e.g. filter by status, compute order totals, sort without mutation, take top N), composed into one `buildReport` pipeline",
      "A higher-order `withLogging(fn, label)` decorator that logs the arguments and return value of any function and forwards both unchanged",
      "A `createFormatter({ currency = \"$\", decimals = 2 } = {})` function that returns a formatting function (options object, defaults, function factory)",
      "A recursive `buildThread(orders, parentId = null)` that turns flat orders with `parentId` (follow-up orders) into a nested tree, plus an iterative `countAll(tree)` that uses an explicit stack",
      "No function mutates its inputs; verify with `Object.freeze` on the input data",
    ],
    acceptanceCriteria: [
      "Running the file prints a report that is identical on every run (no hidden time or randomness in the pure core)",
      "Freezing the input orders does not cause any error or change in output",
      "`buildReport` can be extended with a new step by adding one function to the `pipe` call",
      "`countAll` returns the correct node count for a generated chain 100,000 levels deep without a RangeError",
    ],
    stretchGoals: [
      "Add a `memoize` higher-order function and apply it to an expensive pure helper; log cache hits",
      "Write the same report with `compose` and explain the ordering difference in a comment",
    ],
  },
  summary: [
    "Declarations are hoisted with their bodies; expressions and arrows exist only after their line runs. Arrows have lexical `this` and no `arguments`, `prototype` or `new`.",
    "Defaults apply only to `undefined`, rest collects arguments into a real array, spread expands iterables shallowly, and objects are passed by sharing.",
    "Functions are first-class values: callbacks and higher-order functions (map, filter, reduce, factories, decorators) separate what varies from what stays the same.",
    "Pure functions with immutable updates are predictable, testable and cacheable; pipe and compose combine them into larger behaviour.",
    "Recursion mirrors tree-shaped data, but each call uses a stack frame and engines (except Safari) do not optimise tail calls, so use loops or explicit stacks for deep data.",
  ],
};

export default functions;
