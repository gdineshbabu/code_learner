import type { Module } from "@/types/content";
import stringsAndTemplateLiterals from "../lessons/strings-and-numbers/strings-and-template-literals";
import regularExpressions from "../lessons/strings-and-numbers/regular-expressions";
import numbersAndMath from "../lessons/strings-and-numbers/numbers-and-math";
import floatingPointAndBigInt from "../lessons/strings-and-numbers/floating-point-and-bigint";

const stringsAndNumbers: Module = {
  slug: "strings-and-numbers",
  title: "Strings and Numbers",
  level: "intermediate",
  introduction: `Text and numbers are the raw material of almost every program, and both have sharp edges in JavaScript. This module covers string methods, template and tagged literals, immutability and the UTF-16 encoding behind \`length\`; regular expressions from basic validation to lookarounds and catastrophic backtracking; the \`number\` type, parsing, the \`Math\` object, \`NaN\` and \`Infinity\`; and finally the IEEE-754 floating-point format, safe integers, money handling and \`BigInt\`.`,
  objectives: [
    "Manipulate strings with the right methods and build output with template and tagged literals",
    "Handle Unicode text correctly (code units, code points, graphemes, normalisation)",
    "Write, read and debug regular expressions and avoid lastIndex and ReDoS pitfalls",
    "Parse, validate, format and round numbers correctly, including NaN, Infinity and -0",
    "Explain IEEE-754 precision limits and choose between tolerances, integer cents and BigInt",
  ],
  lessons: [stringsAndTemplateLiterals, regularExpressions, numbersAndMath, floatingPointAndBigInt],
  quiz: [
    {
      id: "m9-immutable",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is logged?",
      code: { language: "javascript", code: `const s = "hello";\nconst t = s.replace("l", "L");\nconsole.log(s, t);` },
      options: ["heLlo heLlo", "hello heLlo", "hello heLLo", "heLLo heLLo"],
      answer: 1,
      explanation: "Strings are immutable, so `s` is unchanged. `replace` with a string pattern replaces only the first `l`, producing `\"heLlo\"`.",
    },
    {
      id: "m9-length",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which approach correctly counts the characters a user sees in `\"👨‍👩‍👧\"` (a family emoji made of several code points joined by zero-width joiners)?",
      options: ["`str.length`", "`[...str].length`", "`str.split(\"\").length`", "`[...new Intl.Segmenter(\"en\", { granularity: \"grapheme\" }).segment(str)].length`"],
      answer: 3,
      optionNotes: ["Counts UTF-16 code units (8).", "Counts code points (5), including the joiners.", "Counts code units, like `length`.", null],
      explanation: "Only grapheme segmentation groups the joined code points into the single character the user perceives.",
    },
    {
      id: "m9-regex-state",
      format: "boolean",
      category: "bug",
      difficulty: "medium",
      prompt: "Sharing one `/\\d+/g` regex across many `test()` calls on different strings is safe because regex literals are immutable.",
      answer: false,
      explanation: "A regex with the `g` (or `y`) flag carries mutable `lastIndex` state that `test` and `exec` read and update, so consecutive calls can skip matches. Drop `g` for boolean tests.",
    },
    {
      id: "m9-parse",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "javascript", code: `console.log(Number("12px"), parseInt("12px", 10), Number(""), parseFloat(".5e1"));` },
      options: ["NaN 12 0 5", "12 12 0 0.5", "NaN 12 NaN 5", "NaN NaN 0 5"],
      answer: 0,
      explanation: "`Number` requires the entire string to be numeric (NaN), `parseInt` reads the prefix `12`, an empty string converts to `0`, and `parseFloat` understands `.5e1` = 5.",
    },
    {
      id: "m9-nan",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which expressions are `true`? (Select all that apply)",
      options: ["`NaN === NaN`", "`Object.is(NaN, NaN)`", "`[NaN].includes(NaN)`", "`[NaN].indexOf(NaN) !== -1`", "`Number.isNaN(\"NaN\")`"],
      answers: [1, 2],
      explanation: "`Object.is` and `includes` (SameValueZero) treat NaN as equal to itself. `===` and `indexOf` use strict equality, where NaN is never equal. `Number.isNaN` does not coerce, so the string `\"NaN\"` is not NaN.",
    },
    {
      id: "m9-float",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "An API returns `{\"orderId\": 1234567890123456789}`. After `JSON.parse`, the frontend requests order `1234567890123456800` and gets a 404. What is the root cause and fix?",
      options: [
        "A typo in the API; ask the backend to fix the value",
        "The ID exceeds 2^53 and is rounded to the nearest double; send IDs as strings (or parse with BigInt)",
        "JSON does not support numbers larger than 32 bits",
        "`JSON.parse` truncates numbers to 16 characters",
      ],
      answer: 1,
      explanation: "Doubles represent integers exactly only up to `Number.MAX_SAFE_INTEGER` (2^53 − 1). Larger values are silently rounded. Large IDs should travel as strings and, if arithmetic is needed, be converted with `BigInt`.",
    },
    {
      id: "m9-bigint",
      format: "text",
      category: "output",
      difficulty: "medium",
      prompt: "What does `console.log(-9n / 4n)` print?",
      accepted: ["-2n"],
      explanation: "BigInt division truncates towards zero: -9 / 4 = -2.25 → `-2n`.",
    },
  ],
  assignment: {
    title: "Build a receipt and log-analysis toolkit",
    brief: `Write a small, dependency-free toolkit (one JavaScript file plus tests) that a shop backend could use. It parses a raw text log of purchases, validates and converts prices to integer cents, computes totals, tax and per-customer summaries, and renders a fixed-width text receipt and a slug for each product. Every function must be pure and covered by tests, including Unicode and edge-case inputs.

Sample log line format: \`2024-05-01T10:15:00Z | order=A-17 | customer="Zoë Brontë" | item="Crème Brûlée" | qty=2 | price=6.50\``,
    requirements: [
      "Parse each log line with a single regex using named groups; collect invalid lines with their line numbers instead of throwing",
      "Convert prices to integer cents using string parsing (no float arithmetic on fractions) and compute subtotal, tax (8.25%, rounded once) and total",
      "Render a receipt with `padEnd`/`padStart` aligned columns and amounts formatted with `Intl.NumberFormat(\"en-US\", { style: \"currency\", currency: \"USD\" })`",
      "Truncate long product names to 20 user-visible characters with `Intl.Segmenter` and an ellipsis",
      "Generate URL slugs for products (accent removal via `normalize(\"NFKD\")`) and handle names that produce empty slugs",
      "Treat order IDs and any numeric IDs above 2^53 as strings or BigInt, never as numbers",
    ],
    acceptanceCriteria: [
      "Totals for 1,000 lines of `price=0.10` are exactly `$100.00` (no floating-point drift)",
      "Lines with invalid prices (`price=1.005`, `price=abc`, empty) are reported, not silently converted to NaN or 0",
      "Names containing emoji with skin-tone modifiers and accented characters are never cut mid-character",
      "No regex in the toolkit uses the `g` flag with `test()`, and no pattern has nested quantifiers (checked by a reviewer or eslint-plugin-regexp)",
      "Unit tests cover NaN/empty input, rounding of tax on half-cent values, and a 20-digit order ID round-trip",
    ],
    stretchGoals: [
      "Add a `sql` tagged template that turns interpolated values into `$1, $2` placeholders plus a values array",
      "Support multiple currencies, including JPY (0 decimals) and KWD (3 decimals), using `Intl.NumberFormat().resolvedOptions().maximumFractionDigits`",
      "Benchmark your log regex against a 1 MB file and a crafted near-miss line to prove it runs in linear time",
    ],
  },
  summary: [
    "Strings are immutable UTF-16 sequences: methods return new strings, `length` counts code units, and `Intl.Segmenter` counts graphemes.",
    "Template literals interpolate and span lines; tagged templates separate static parts from values for escaping and DSLs.",
    "Regexes are compiled backtracking patterns: anchor validations, use named groups, avoid `g` with `test`, escape user input and avoid ambiguous quantifiers.",
    "`Number()` validates whole strings, `parseInt`/`parseFloat` read prefixes; use `Number.isNaN`/`Number.isFinite` for checks and know how `Math` rounds negatives.",
    "NaN never equals itself and propagates; Infinity and -0 come from overflow and signed zero rules, not errors.",
    "Doubles have 53 bits of precision: compare with tolerances, keep money in integer cents, keep big IDs as strings, and use BigInt for exact large integers.",
  ],
};

export default stringsAndNumbers;
