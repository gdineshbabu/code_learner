import type { Module } from "@/types/content";
import variablesAndDeclarations from "../lessons/fundamentals/variables-and-declarations";
import dataTypes from "../lessons/fundamentals/data-types";
import typeConversionAndCoercion from "../lessons/fundamentals/type-conversion-and-coercion";
import operators from "../lessons/fundamentals/operators";
import equality from "../lessons/fundamentals/equality";

const fundamentals: Module = {
  slug: "fundamentals",
  title: "JavaScript Fundamentals",
  level: "beginner",
  introduction: `This module covers the building blocks every JavaScript program is made of: variables and how \`var\`, \`let\` and \`const\` differ, the eight data types and the crucial split between primitive and reference values, how and when values are converted between types, the operators you combine them with, and the rules behind \`==\` and \`===\`.

These topics look simple, but most "JavaScript is weird" moments (\`0.1 + 0.2\`, \`[] == ![]\`, \`typeof null\`, a \`const\` array that still changes) come from them. Each lesson explains the rule, the reason behind it, and the production habit that avoids the bug.`,
  objectives: [
    "Declare variables with the right keyword and distinguish reassignment from mutation",
    "Identify every data type, use typeof correctly and reason about values vs references",
    "Convert values explicitly and predict implicit coercion, including truthy/falsy rules",
    "Use arithmetic, assignment, comparison, logical, nullish and ternary operators correctly",
    "Choose between ===, ==, Object.is and SameValueZero and explain the loose equality algorithm",
  ],
  lessons: [variablesAndDeclarations, dataTypes, typeConversionAndCoercion, operators, equality],
  quiz: [
    {
      id: "m2-const-mutation",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this log?",
      code: { language: "javascript", code: `const settings = { theme: "light" };\nconst copy = settings;\ncopy.theme = "dark";\nconsole.log(settings.theme);` },
      options: ["light", "dark", "TypeError: Assignment to constant variable", "undefined"],
      answer: 1,
      optionNotes: ["`copy` is not a copy: it references the same object.", null, "No binding is reassigned; a property is mutated.", "The property exists."],
      explanation: "Assigning an object copies the reference, so `copy` and `settings` are the same object. `const` does not prevent mutating its properties.",
    },
    {
      id: "m2-typeof",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which expressions evaluate to the string `\"object\"`? (Select all that apply)",
      options: ["`typeof null`", "`typeof []`", "`typeof function () {}`", "`typeof undefined`", "`typeof new Date()`"],
      answers: [0, 1, 4],
      optionNotes: [null, null, "Functions report \"function\".", "This is \"undefined\".", null],
      explanation: "`typeof null` is \"object\" (a historical bug), arrays and dates are objects, and functions get the special result \"function\".",
    },
    {
      id: "m2-coercion",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `console.log(\"4\" + 2, \"4\" * 2, \"4\" - \"2\")` print?",
      options: ["6 8 2", "42 8 2", "42 42 2", "42 8 NaN"],
      answer: 1,
      optionNotes: ["`+` with a string concatenates.", null, "`*` always converts to numbers.", "`-` converts both strings to numbers."],
      explanation: "Binary `+` concatenates when either operand is a string; `*` and `-` always convert their operands to numbers.",
    },
    {
      id: "m2-defaults",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An API returns `{ discount: 0 }`. Your code shows a 10% default discount to the customer instead of 0%. Which line is the likely culprit?",
      options: ["`const d = data.discount ?? 10;`", "`const d = data.discount || 10;`", "`const d = data.discount === undefined ? 10 : data.discount;`", "`const d = data?.discount ?? 10;`"],
      answer: 1,
      optionNotes: ["`??` keeps 0.", null, "This only defaults when the value is undefined.", "Optional chaining plus `??` keeps 0."],
      explanation: "`||` treats every falsy value, including 0, as missing. `??` only falls back for null or undefined.",
    },
    {
      id: "m2-equality",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`value == null` is true when `value` is `0`, `\"\"`, `null` or `undefined`.",
      answer: false,
      explanation: "`null` is loosely equal only to `undefined` (and itself). `0 == null` and `\"\" == null` are both false, which is what makes `== null` a precise nullish check.",
    },
    {
      id: "m2-falsy-count",
      format: "text",
      category: "concept",
      difficulty: "easy",
      prompt: "How many falsy values does JavaScript have (excluding the browser legacy `document.all`)? Answer with a number.",
      accepted: ["8", "eight"],
      explanation: "`false`, `0`, `-0`, `0n`, `\"\"`, `null`, `undefined` and `NaN`.",
    },
  ],
  assignment: {
    title: "Build a robust form-input normaliser",
    brief: `Real applications receive almost all input as strings. Write a module \`normalise.js\` exporting \`normaliseOrder(raw)\`, which takes an object of raw string values from a checkout form (\`{ quantity, priceCents, coupon, giftWrap, notes }\`) and returns a correctly typed order object, or a list of validation errors.

Use the ideas from every lesson in this module: \`const\` by default, no mutation of the input, explicit conversion instead of implicit coercion, \`??\` for defaults, and strict equality throughout.`,
    requirements: [
      "Convert `quantity` to a positive integer and `priceCents` to a non-negative integer using strict conversion (reject \"3abc\", \"\", \"2.5\")",
      "Convert `giftWrap` from \"true\"/\"false\"/\"on\"/missing to a boolean without using `Boolean(string)`",
      "Default missing `coupon` and `notes` to `null` with `??`, while keeping an intentionally empty string for `notes`",
      "Never mutate the `raw` input object; return a new object",
      "Return `{ ok: true, order }` or `{ ok: false, errors: string[] }` listing every invalid field",
    ],
    acceptanceCriteria: [
      "`normaliseOrder({ quantity: \"2\", priceCents: \"1999\" })` returns `{ ok: true, order: { quantity: 2, priceCents: 1999, coupon: null, giftWrap: false, notes: null } }`",
      "`normaliseOrder({ quantity: \"0\", priceCents: \"12px\" })` returns `ok: false` with two errors",
      "A test proves the input object is unchanged after the call (deep-equal comparison with a `structuredClone` taken before)",
      "The code contains no `==` except `== null`, and no `var`",
    ],
    stretchGoals: [
      "Compute a total in cents with a percentage coupon, rounding with `Math.round`",
      "Return a frozen order object (deep-frozen) so downstream code cannot mutate it",
    ],
  },
  summary: [
    "Use `const` by default and `let` for values that are reassigned; `const` prevents reassignment, not mutation.",
    "Seven primitive types plus objects; primitives are immutable values, objects are shared by reference and compared by identity.",
    "Convert external input explicitly (`Number`, `String`, explicit flag parsing); know the eight falsy values and use `Number.isNaN`.",
    "`&&`, `||` and `??` short-circuit and return operands; prefer `??`/`??=` for defaults; keep money in integer cents.",
    "Use `===` by default, `== null` as the single loose idiom, and `Object.is`/SameValueZero when NaN or -0 matter.",
  ],
};

export default fundamentals;
