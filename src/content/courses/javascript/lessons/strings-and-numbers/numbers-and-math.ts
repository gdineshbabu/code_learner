import type { Lesson } from "@/types/content";

const numbersAndMath: Lesson = {
  slug: "numbers-and-math",
  title: "Numbers, Parsing, the Math Object, NaN and Infinity",
  level: "intermediate",
  minutes: 35,
  summary: "Use the number type confidently: literals, formatting and checking methods, the differences between Number(), parseInt and parseFloat, the Math object, and the special values NaN, Infinity and -0.",
  objectives: [
    "Write number literals in decimal, hex, binary, octal, exponent and separator forms",
    "Format numbers with toFixed, toPrecision, toString(radix) and Intl.NumberFormat",
    "Choose between Number(), parseInt, parseFloat and unary + when converting strings",
    "Use Math rounding functions correctly with negative numbers and generate random integers in a range",
    "Detect and reason about NaN, Infinity and -0",
  ],
  keyConcepts: ["Number type", "Numeric separators", "toFixed / toPrecision", "Radix", "Number.isNaN vs isNaN", "parseInt vs Number()", "Math.round/floor/ceil/trunc", "Math.random", "NaN", "Infinity", "Negative zero"],

  what: `JavaScript has a single general-purpose numeric type, **\`number\`**, used for both integers and fractions (plus \`bigint\` for arbitrary-size integers, covered in the next lesson). Every \`number\` is a 64-bit IEEE-754 floating-point value.

Around this type the language provides:

- the global **\`Number\`** function and its static helpers (\`Number.isInteger\`, \`Number.parseFloat\`, \`Number.MAX_SAFE_INTEGER\`…);
- methods on \`Number.prototype\` for formatting (\`toFixed\`, \`toPrecision\`, \`toString(radix)\`, \`toLocaleString\`);
- the **\`Math\`** namespace object with constants (\`Math.PI\`) and functions (\`Math.round\`, \`Math.max\`, \`Math.random\`…);
- special values: **\`NaN\`** (not a number), **\`Infinity\`**, **\`-Infinity\`** and **\`-0\`**.`,

  why: `Numbers arrive in your program as text far more often than you might expect: form fields, query strings, CSV files, environment variables and JSON from loosely typed APIs. Converting them correctly, deciding what counts as invalid, and formatting results for display are daily tasks.

The details matter in production:

- \`parseInt("08")\`, \`Number("")\` and \`parseFloat("12px")\` all behave differently, and picking the wrong one silently accepts bad input.
- \`Math.round(-2.5)\` is \`-2\`, not \`-3\`, which surprises anyone writing financial or statistical code.
- \`NaN\` spreads silently through calculations: a single bad value turns a whole dashboard total into \`NaN\` instead of throwing an error.
- \`isNaN("hello")\` is \`true\` because of coercion, so validation built on it is wrong.`,

  how: `A \`number\` is stored as an IEEE-754 **binary64** value: 1 sign bit, 11 exponent bits and 52 fraction bits. This single format represents integers exactly up to 2^53 − 1, fractions approximately, plus the special values \`±Infinity\`, \`NaN\` and \`-0\`. (The bit-level details and the precision consequences are covered in *Floating-point precision and BigInt*.)

Engines optimise behind the scenes: V8 stores small integers as **Smis** (small integers tagged directly in the pointer) and other numbers as **HeapNumbers** or unboxed doubles, but this is invisible to your code.

Conversions follow specified algorithms. \`Number(value)\` (and unary \`+value\`) applies **ToNumber** to the *whole* string, after trimming whitespace: any invalid character yields \`NaN\`, and an empty string yields \`0\`. \`parseInt(string, radix)\` and \`parseFloat(string)\` instead read characters from the start **until the first invalid one** and return what they have read, or \`NaN\` if nothing was valid.

Arithmetic never throws: invalid operations produce \`NaN\`, overflow produces \`±Infinity\`, and division by zero produces \`±Infinity\` (or \`NaN\` for \`0 / 0\`).`,

  subtopics: [
    {
      title: "Number literals and formatting methods",
      body: `Literals can be written as decimal (\`255\`), exponent (\`2.55e2\`), hexadecimal (\`0xff\`), binary (\`0b11111111\`) or octal (\`0o377\`). Since ES2021, **numeric separators** (\`1_000_000\`) make large literals readable; they are ignored by the engine but are **not** accepted by \`Number()\` or \`parseInt\` when parsing strings.

Formatting methods return **strings**:

- \`toFixed(digits)\`: fixed number of decimals, rounding the binary value (\`(2.345).toFixed(2)\` → \`"2.35"\`, but see floating-point surprises later).
- \`toPrecision(digits)\`: total significant digits, switching to exponent notation when needed.
- \`toString(radix)\`: base 2–36 (\`(255).toString(16)\` → \`"ff"\`).
- \`toLocaleString(locale, options)\` / \`Intl.NumberFormat\`: grouping, currency, percent, compact notation. Always pass an explicit locale on servers, or output will depend on the machine's settings.

To call a method on an integer literal, use parentheses or two dots: \`(5).toFixed(2)\` or \`5..toFixed(2)\`, because \`5.\` is parsed as a number.`,
      code: {
        language: "javascript",
        code: `(1234.5678).toFixed(2);        // "1234.57"
(1234.5678).toPrecision(6);    // "1234.57"
(0.000123).toPrecision(2);     // "0.00012"
(255).toString(2);             // "11111111"
(1234567.891).toLocaleString("en-US"); // "1,234,567.891"
new Intl.NumberFormat("en-US", { notation: "compact" }).format(1_500_000); // "1.5M"`,
      },
    },
    {
      title: "Checking values: Number.isInteger, isSafeInteger, isFinite and isNaN",
      body: `The static \`Number.*\` predicates **never coerce**: they return \`false\` for anything that is not already a number.

| Check | \`Number.\` version | Global (coercing) version |
|---|---|---|
| Is it NaN? | \`Number.isNaN("abc")\` → \`false\` | \`isNaN("abc")\` → \`true\` |
| Is it finite? | \`Number.isFinite("5")\` → \`false\` | \`isFinite("5")\` → \`true\` |
| Is it an integer? | \`Number.isInteger(5.0)\` → \`true\` | (none) |
| Exactly representable integer? | \`Number.isSafeInteger(2 ** 53)\` → \`false\` | (none) |

Use the \`Number.*\` versions. The global \`isNaN\` and \`isFinite\` first convert their argument with \`ToNumber\`, so they answer "would this be NaN after conversion?", which is rarely the question you meant to ask.`,
    },
    {
      title: "Converting strings: Number() vs parseInt vs parseFloat vs unary +",
      body: `| Input | \`Number(x)\` / \`+x\` | \`parseInt(x, 10)\` | \`parseFloat(x)\` |
|---|---|---|---|
| \`"42"\` | 42 | 42 | 42 |
| \`" 42 "\` | 42 | 42 | 42 |
| \`"42px"\` | NaN | 42 | 42 |
| \`"3.99"\` | 3.99 | 3 | 3.99 |
| \`""\` | **0** | NaN | NaN |
| \`"0x1A"\` | 26 | 0 (26 without radix) | 0 |
| \`"1e3"\` | 1000 | 1 | 1000 |
| \`null\` | **0** | NaN | NaN |

Rules of thumb: use **\`Number()\`** for strict validation of an entire value (and explicitly reject empty strings), **\`parseInt(str, 10)\`** when you want the leading integer of text such as \`"12px"\` and **always pass the radix**, and \`parseFloat\` for leading decimals. Never call \`parseInt\` on a number: \`parseInt(0.0000005)\` is \`5\` because the number is first converted to the string \`"5e-7"\`.`,
    },
    {
      title: "The Math object: rounding, min/max, random and more",
      body: `\`Math\` is a namespace object (not a constructor) with constants such as \`Math.PI\` and \`Math.E\` and pure functions.

**Rounding** differs for negative numbers:

| x | \`Math.round\` | \`Math.floor\` | \`Math.ceil\` | \`Math.trunc\` |
|---|---|---|---|---|
| 2.5 | 3 | 2 | 3 | 2 |
| -2.5 | **-2** | -3 | -2 | -2 |
| -2.7 | -3 | -3 | -2 | -2 |

\`Math.round\` rounds half **towards +Infinity**, \`floor\` goes down, \`ceil\` goes up, \`trunc\` drops the fraction (towards zero).

**Other essentials**: \`Math.max(...values)\` / \`Math.min(...values)\` (with no arguments they return \`-Infinity\` / \`Infinity\`, and spreading huge arrays can exceed the argument limit, so use \`reduce\` for very large arrays); \`Math.abs\`, \`Math.sign\`, \`Math.pow\` (or \`**\`), \`Math.sqrt\`, \`Math.cbrt\`, \`Math.hypot(a, b)\` (distance without overflow), \`Math.log10\`, \`Math.log2\`, trigonometric functions in **radians**.

**Random integers**: \`Math.random()\` returns a float in \`[0, 1)\`. For an integer in \`[min, max]\` inclusive use \`Math.floor(Math.random() * (max - min + 1)) + min\`. \`Math.random\` is **not cryptographically secure**; use \`crypto.getRandomValues\` or \`crypto.randomUUID\` for tokens and IDs.

There is no built-in clamp yet; write \`Math.min(Math.max(value, min), max)\`.`,
    },
    {
      title: "NaN: the value that is not equal to itself",
      body: `\`NaN\` is a \`number\` (\`typeof NaN === "number"\`) that represents the result of an invalid numeric operation: \`0 / 0\`, \`Math.sqrt(-1)\`, \`Number("abc")\`, \`undefined + 1\`.

Its defining property comes from IEEE-754: **\`NaN\` is not equal to anything, including itself**. So \`x === NaN\` is always \`false\`. Ways to detect it: \`Number.isNaN(x)\`, \`Object.is(x, NaN)\`, or \`x !== x\`.

NaN **propagates**: any arithmetic involving NaN produces NaN, and every comparison (\`<\`, \`>\`, \`<=\`, \`>=\`, \`===\`) with NaN is \`false\`. A single missing field can therefore turn a sum of a thousand values into NaN, and a sort comparator returning NaN produces an inconsistent order. Validate inputs at the boundary instead of discovering NaN at the end.

Some APIs treat NaN specially: \`[NaN].includes(NaN)\` is \`true\` (SameValueZero), while \`[NaN].indexOf(NaN)\` is \`-1\` (strict equality). \`Map\` and \`Set\` also treat all NaNs as the same key. \`JSON.stringify(NaN)\` produces \`"null"\`.`,
    },
    {
      title: "Infinity, -Infinity and negative zero",
      body: `\`Infinity\` results from overflow (\`1e308 * 10\`) and division of a non-zero number by zero (\`1 / 0\`). \`-1 / 0\` is \`-Infinity\`. Infinity behaves mathematically: \`Infinity + 1 === Infinity\`, \`Infinity - Infinity\` is \`NaN\`, and it compares greater than every finite number, which makes it a useful initial value for "minimum so far" loops. \`Number.isFinite\` excludes \`Infinity\`, \`-Infinity\` and \`NaN\` in one check.

**Negative zero** exists because IEEE-754 has a sign bit. You get it from \`-0\`, \`0 * -1\`, \`Math.round(-0.4)\` or \`-1 / Infinity\`. It is \`===\` to \`0\`, but \`Object.is(-0, 0)\` is \`false\` and \`1 / -0\` is \`-Infinity\`. It matters in physics or animation code that keeps direction, and in UIs that might display \`"-0"\`: \`(-0).toFixed(0)\` is \`"0"\`, but \`(-0.4).toFixed(0)\` is \`"-0"\`.`,
    },
  ],

  syntax: {
    body: "Literals, conversion, checking, formatting and Math in one place.",
    code: {
      language: "javascript",
      code: `// Literals
255; 2.55e2; 0xff; 0b1111_1111; 0o377; 1_000_000;

// Conversion
Number("42");  +"42";  parseInt("42px", 10);  parseFloat("3.14abc");

// Checks (no coercion)
Number.isNaN(x); Number.isFinite(x); Number.isInteger(x); Number.isSafeInteger(x);

// Formatting (return strings)
x.toFixed(2); x.toPrecision(3); x.toString(16);
new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(x);

// Math
Math.round(x); Math.floor(x); Math.ceil(x); Math.trunc(x);
Math.max(...arr); Math.min(...arr); Math.abs(x); Math.hypot(a, b);
Math.floor(Math.random() * (max - min + 1)) + min; // random int in [min, max]

// Special values
NaN; Infinity; -Infinity; -0; Number.MAX_SAFE_INTEGER; Number.EPSILON;`,
    },
  },

  examples: [
    {
      id: "nm-literals",
      title: "Literals, radix and formatting",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `console.log(0xff, 0b1010, 0o17, 1_000_000, 2.5e-3);
console.log((255).toString(16), (255).toString(2), (35).toString(36));
console.log(parseInt("ff", 16), parseInt("1010", 2));

const price = 1234.5;
console.log(price.toFixed(2));
console.log((0.000123456).toPrecision(3));
console.log(new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(price));
console.log(new Intl.NumberFormat("en-IN").format(12345678.9)); // Indian digit grouping
console.log(typeof price.toFixed(2));`,
      expectedOutput: `255 10 15 1000000 0.0025
ff 11111111 z
255 10
1234.50
0.000123
$1,234.50
1,23,45,678.9
string`,
      explanation: "Different literal forms produce the same kind of value; separators vanish at parse time. `toString(radix)` and `parseInt(str, radix)` convert between bases. Formatting methods return strings, so convert back with `Number()` before doing more arithmetic. `Intl.NumberFormat` handles grouping and currency symbols per locale.",
    },
    {
      id: "nm-parsing",
      title: "Number() vs parseInt vs parseFloat",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const inputs = ["42", " 42 ", "42px", "3.99", "", "0x1A", "1e3", "abc"];

for (const s of inputs) {
  console.log(JSON.stringify(s).padEnd(7), Number(s), parseInt(s, 10), parseFloat(s));
}

console.log(Number(null), Number(undefined), Number(true), Number([]), Number([7]));
console.log(parseInt(0.0000005)); // the number is stringified as "5e-7" first`,
      expectedOutput: `"42"    42 42 42
" 42 "  42 42 42
"42px"  NaN 42 42
"3.99"  3.99 3 3.99
""      0 NaN NaN
"0x1A"  26 0 0
"1e3"   1000 1 1000
"abc"   NaN NaN NaN
0 NaN 1 0 7
5`,
      explanation: "`Number` converts the whole (trimmed) string or gives NaN, and notably turns `\"\"`, `null` and `[]` into `0`. `parseInt`/`parseFloat` read a valid prefix and stop. With an explicit radix of 10, `parseInt` stops at the `x` in `\"0x1A\"`. The last line is a classic interview trap: `parseInt` expects a string, and small numbers stringify in exponent notation.",
    },
    {
      id: "nm-math",
      title: "Rounding negatives, min/max and random integers",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `for (const x of [2.5, -2.5, -2.7]) {
  console.log(x, Math.round(x), Math.floor(x), Math.ceil(x), Math.trunc(x));
}

const temps = [12, -3, 25, 7];
console.log(Math.max(...temps), Math.min(...temps));
console.log(Math.max(), Math.min()); // identity values for empty input

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
console.log(clamp(150, 0, 100), clamp(-5, 0, 100), clamp(42, 0, 100));

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
const rolls = Array.from({ length: 10_000 }, () => randomInt(1, 6));
console.log(Math.min(...rolls), Math.max(...rolls));
console.log(Math.hypot(3, 4));`,
      expectedOutput: `2.5 3 2 3 2
-2.5 -2 -3 -2 -2
-2.7 -3 -3 -2 -2
25 -3
-Infinity Infinity
100 0 42
1 6
5`,
      explanation: "`Math.round(-2.5)` is `-2` because halves round towards +Infinity. `Math.max()` with no arguments returns `-Infinity`, the identity for \"maximum\", which can leak into UIs when an array is empty. The random helper floors a scaled value so every integer from 1 to 6 is equally likely; after 10,000 rolls the minimum and maximum are 1 and 6 (the probability of missing either is negligible). `Math.hypot(3, 4)` computes the Euclidean length, 5.",
    },
    {
      id: "nm-nan",
      title: "Detecting and containing NaN",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const value = Number("12,5"); // comma decimal separator: invalid
console.log(value, typeof value);
console.log(value === NaN, Number.isNaN(value), Object.is(value, NaN), value !== value);
console.log(isNaN("hello"), Number.isNaN("hello")); // coercion vs no coercion

const rows = [{ amount: 10 }, { amount: 5 }, {}, { amount: 2 }];
const naive = rows.reduce((sum, r) => sum + r.amount, 0);
console.log(naive); // one missing field poisons the total

const safe = rows.reduce((sum, r) => (Number.isFinite(r.amount) ? sum + r.amount : sum), 0);
console.log(safe);

console.log([NaN].includes(NaN), [NaN].indexOf(NaN), new Set([NaN, NaN]).size);
console.log(JSON.stringify({ total: NaN, max: Infinity }));`,
      expectedOutput: `NaN number
false true true true
true false
NaN
17
true -1 1
{"total":null,"max":null}`,
      explanation: "NaN is of type `number` and never equals itself, so `=== NaN` is useless. The global `isNaN` coerces `\"hello\"` to NaN first, giving a misleading `true`. `undefined + 10` is NaN, which then propagates through every subsequent addition. `includes`, `Set` and `Map` use SameValueZero (NaN equals NaN), while `indexOf` uses `===`. JSON has no NaN or Infinity, so they silently become `null`, a common source of corrupted API payloads.",
    },
    {
      id: "nm-parse-input",
      title: "Real-world: strict numeric input parsing",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `/**
 * Parse a quantity field from a form or query string.
 * Returns { ok: true, value } or { ok: false, error }.
 */
function parseQuantity(raw, { min = 1, max = 999 } = {}) {
  const text = String(raw ?? "").trim();
  if (text === "") return { ok: false, error: "required" };
  if (!/^-?\\d+$/.test(text)) return { ok: false, error: "not an integer" };
  const value = Number(text);
  if (!Number.isSafeInteger(value)) return { ok: false, error: "too large" };
  if (value < min || value > max) return { ok: false, error: \`must be \${min}-\${max}\` };
  return { ok: true, value };
}

for (const input of ["3", " 12 ", "", "2.5", "1e3", "0", "99999999999999999999", null]) {
  console.log(JSON.stringify(input), parseQuantity(input));
}`,
      expectedOutput: `"3" { ok: true, value: 3 }
" 12 " { ok: true, value: 12 }
"" { ok: false, error: 'required' }
"2.5" { ok: false, error: 'not an integer' }
"1e3" { ok: false, error: 'not an integer' }
"0" { ok: false, error: 'must be 1-999' }
"99999999999999999999" { ok: false, error: 'too large' }
null { ok: false, error: 'required' }`,
      explanation: "Production parsing should be explicit about what it accepts. Checking the text format first rejects exponent notation, decimals and units that `Number` or `parseInt` would accept or truncate. `Number.isSafeInteger` rejects values that cannot be represented exactly. Returning a result object instead of `NaN` forces callers to handle the error case.",
    },
  ],

  internals: `### How V8 represents numbers

- **Smi (small integer)**: integers in a 31-bit range (on 64-bit builds with pointer compression) are stored directly in the tagged pointer, with no heap allocation. Array indexes, counters and most loop variables are Smis.
- **HeapNumber**: other values (fractions, large integers, NaN, -0) are boxed in a heap object holding a 64-bit double. In optimised code and in arrays with \`PACKED_DOUBLE_ELEMENTS\`, doubles are stored **unboxed**.
- Transitions between representations are why a hot function that sees both integers and fractions may be deoptimised, and why an array of numbers that receives a single \`NaN\` or fraction changes its elements kind from SMI to DOUBLE.

### Specified conversions

- **ToNumber(string)** trims whitespace and parses the *StringNumericLiteral* grammar: decimal, \`0x\`/\`0o\`/\`0b\` prefixes, \`Infinity\`, exponent. No separators, no trailing garbage. Empty string → 0.
- **parseInt** trims, reads an optional sign, determines the radix (16 for a \`0x\` prefix when radix is undefined or 16), then reads digits valid in that radix until the first invalid character.
- **Number::toString** produces the *shortest* decimal string that round-trips to the same double. That is why \`0.1\` prints as \`0.1\` even though the stored value is slightly larger, and why tiny or huge numbers switch to exponent form (below 1e-6 or from 1e21 upwards).

### Math.random

V8 implements \`Math.random\` with **xorshift128+**, seeded once per isolate. It is fast and statistically good for simulations and UI, but predictable from observed outputs, which is why security-sensitive code must use the Web Crypto API.`,

  mistakes: [
    {
      title: "Comparing with NaN using ===",
      explanation: "`NaN === NaN` is false, so the check never succeeds.",
      wrong: { language: "javascript", code: `if (price === NaN) showError();` },
      right: { language: "javascript", code: `if (Number.isNaN(price)) showError();` },
    },
    {
      title: "Using the global isNaN or isFinite for validation",
      explanation: "The global versions coerce: `isNaN(\"\")` is false (empty string becomes 0) and `isFinite(\"5\")` is true. Validate types explicitly and use `Number.isNaN` / `Number.isFinite`.",
      wrong: { language: "javascript", code: `if (!isNaN(input)) save(input); // accepts "", " ", "0x10", true` },
      right: { language: "javascript", code: `const n = Number(input);\nif (input.trim() !== "" && Number.isFinite(n)) save(n);` },
    },
    {
      title: "Calling parseInt without a radix or on numbers",
      explanation: "Without a radix, `parseInt` treats `0x` prefixes as hex. Passing a number stringifies it first, so `parseInt(1e21)` is `1`. Always pass `10` and only pass strings; use `Math.trunc` to drop decimals from a number.",
      wrong: { language: "javascript", code: `["1", "2", "3"].map(parseInt); // [1, NaN, NaN]: index used as radix` },
      right: { language: "javascript", code: `["1", "2", "3"].map((s) => parseInt(s, 10)); // [1, 2, 3]\n["1", "2", "3"].map(Number);                // [1, 2, 3]` },
    },
    {
      title: "Assuming Math.round rounds half away from zero",
      explanation: "`Math.round(-0.5)` is `-0` and `Math.round(-2.5)` is `-2`. If you need symmetric rounding for negative values, round the absolute value and restore the sign.",
      wrong: { language: "javascript", code: `Math.round(-2.5); // -2, not -3` },
      right: { language: "javascript", code: `const roundHalfAway = (x) => Math.sign(x) * Math.round(Math.abs(x));\nroundHalfAway(-2.5); // -3` },
    },
    {
      title: "Using Math.random for security tokens",
      explanation: "`Math.random` is predictable. Use `crypto.randomUUID()` or `crypto.getRandomValues()` for session IDs, password reset tokens and anything an attacker should not guess.",
    },
  ],

  bestPractices: [
    "Validate numeric input at the boundary (forms, query strings, env vars) and convert once; keep numbers as numbers inside your program.",
    "Use `Number()` plus explicit checks for strict parsing; use `parseInt(str, 10)` only when you deliberately want a leading integer.",
    "Use `Number.isNaN`, `Number.isFinite` and `Number.isInteger`; avoid the coercing global `isNaN` and `isFinite`.",
    "Format for display only at the edge with `Intl.NumberFormat` and an explicit locale; never do arithmetic on formatted strings.",
    "Use numeric separators (`1_000_000`) in literals for readability.",
    "Guard aggregate calculations against NaN (filter invalid rows) instead of discovering NaN in the final result.",
    "Use the Web Crypto API, not `Math.random`, for anything security-related.",
  ],

  interview: [
    {
      question: "Why does `[\"1\", \"2\", \"3\"].map(parseInt)` return `[1, NaN, NaN]`?",
      answer: "`map` calls the callback with `(element, index, array)`, so `parseInt` receives the index as its radix: `parseInt(\"1\", 0)` (radix 0 means auto → 1), `parseInt(\"2\", 1)` (radix 1 is invalid → NaN) and `parseInt(\"3\", 2)` (3 is not a binary digit → NaN). Use `map(Number)` or an arrow function that passes radix 10.",
      level: "intermediate",
    },
    {
      question: "What is the difference between `isNaN` and `Number.isNaN`?",
      answer: "The global `isNaN` converts its argument with ToNumber first, so it returns true for anything that is not convertible to a number (`\"abc\"`, `undefined`, `{}`). `Number.isNaN` returns true only if the argument is actually the NaN value. `Number.isNaN` is the correct check; `x !== x` and `Object.is(x, NaN)` are equivalent alternatives.",
      level: "beginner",
    },
    {
      question: "How does `Number(\"\")` differ from `parseInt(\"\")`, and why does it matter for validation?",
      answer: "`Number(\"\")` returns `0` (an empty or whitespace-only string converts to zero), whereas `parseInt(\"\")` returns `NaN`. A form that validates with `Number.isNaN(Number(input))` therefore treats an empty field as a valid 0. Check for empty strings explicitly before converting.",
      level: "intermediate",
    },
    {
      question: "What is negative zero and how can you detect it?",
      answer: "IEEE-754 numbers have a sign bit, so zero can be positive or negative. `-0` results from operations such as `0 * -1` or `Math.round(-0.4)`. It is `===` to `0`, so detect it with `Object.is(x, -0)` or `1 / x === -Infinity`. It matters when the sign carries meaning (direction, rounding display) and when formatting values.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "nm-ex-stats",
      title: "Robust statistics",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `stats(values)` that ignores every element that is not a finite number (strings, `null`, `NaN`, `Infinity`…) and returns `{ count, min, max, mean }`. `mean` must be rounded to 2 decimals and returned as a **number**. For no valid values return `{ count: 0, min: null, max: null, mean: null }`.",
      requirements: ["Filter with Number.isFinite (no coercion)", "Use Math.min / Math.max", "Round the mean to 2 decimals as a number"],
      input: `stats([4, "5", 8, NaN, 1.5, null])`,
      expectedOutput: "{ count: 3, min: 1.5, max: 8, mean: 4.5 }",
      starter: `function stats(values) {
  const sum = values.reduce((a, b) => a + b, 0);
  return { count: values.length, min: Math.min(...values), max: Math.max(...values), mean: sum / values.length };
}
`,
      hints: [
        "`const nums = values.filter(Number.isFinite)` keeps only real finite numbers.",
        "Handle `nums.length === 0` before calling `Math.min`, which would return `Infinity`.",
        "`Math.round(mean * 100) / 100` rounds to 2 decimals and keeps a number (unlike `toFixed`).",
      ],
      tests: [
        { description: "ignores invalid values", call: `stats([4, "5", 8, NaN, 1.5, null])`, expected: { count: 3, min: 1.5, max: 8, mean: 4.5 } },
        { description: "rounds the mean", call: `stats([1, 2, 2])`, expected: { count: 3, min: 1, max: 2, mean: 1.67 } },
        { description: "empty input", call: `stats([])`, expected: { count: 0, min: null, max: null, mean: null } },
        { description: "ignores Infinity and numeric strings", call: `stats([Infinity, "10", -Infinity])`, expected: { count: 0, min: null, max: null, mean: null }, hidden: true },
        { description: "negative numbers", call: `stats([-4, -2])`, expected: { count: 2, min: -4, max: -2, mean: -3 }, hidden: true },
      ],
      solution: `function stats(values) {
  const nums = values.filter(Number.isFinite);
  if (nums.length === 0) return { count: 0, min: null, max: null, mean: null };
  const sum = nums.reduce((a, b) => a + b, 0);
  return {
    count: nums.length,
    min: Math.min(...nums),
    max: Math.max(...nums),
    mean: Math.round((sum / nums.length) * 100) / 100,
  };
}`,
      explanation: "`Number.isFinite` is a non-coercing check, so `\"5\"`, `null`, NaN and ±Infinity are all excluded. Guarding the empty case avoids `Math.min()` returning `Infinity` and a `0 / 0` NaN mean. Multiplying by 100, rounding and dividing keeps the result numeric; `toFixed` would return a string.",
    },
    {
      kind: "code",
      id: "nm-ex-parse-size",
      title: "Parse human-readable sizes",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `parseSize(text)` that converts strings like `\"512\"`, `\"1.5KB\"`, `\"20 MB\"`, `\"2gb\"` into a number of **bytes** using 1 KB = 1024 bytes. Units: B, KB, MB, GB (case-insensitive, optional space, B optional when no unit). Return the result rounded down to a whole number with `Math.floor`. Return `NaN` for invalid input such as `\"\"`, `\"abc\"`, `\"5 TB\"`, `\"1.2.3MB\"`.",
      requirements: ["Validate the whole string, not a prefix", "Use parseFloat or Number on the numeric part", "Return NaN for invalid input"],
      input: `parseSize("1.5KB")`,
      expectedOutput: "1536",
      starter: `function parseSize(text) {
  return parseInt(text, 10);
}
`,
      hints: [
        "A regex like `/^(\\d+(?:\\.\\d+)?)\\s*(b|kb|mb|gb)?$/i` validates and captures both parts.",
        "Map units to powers of 1024: `{ b: 0, kb: 1, mb: 2, gb: 3 }`.",
        "`Math.floor(Number(num) * 1024 ** power)`.",
      ],
      tests: [
        { description: "plain bytes", call: `parseSize("512")`, expected: 512 },
        { description: "fractional KB", call: `parseSize("1.5KB")`, expected: 1536 },
        { description: "space and lower case", call: `parseSize("20 mb")`, expected: 20971520 },
        { description: "unknown unit is NaN", call: `Number.isNaN(parseSize("5 TB"))`, expected: true },
        { description: "empty string is NaN", call: `Number.isNaN(parseSize(""))`, expected: true, hidden: true },
        { description: "malformed number is NaN", call: `Number.isNaN(parseSize("1.2.3MB"))`, expected: true, hidden: true },
        { description: "gigabytes", call: `parseSize("2GB")`, expected: 2147483648, hidden: true },
      ],
      solution: `function parseSize(text) {
  const match = /^\\s*(\\d+(?:\\.\\d+)?)\\s*(b|kb|mb|gb)?\\s*$/i.exec(text);
  if (!match) return NaN;
  const powers = { b: 0, kb: 1, mb: 2, gb: 3 };
  const unit = (match[2] ?? "b").toLowerCase();
  return Math.floor(Number(match[1]) * 1024 ** powers[unit]);
}`,
      explanation: "The anchored regex validates the entire input, which `parseInt`/`parseFloat` alone would not (they happily read `\"1.2\"` from `\"1.2.3MB\"`). Once validated, `Number` converts the numeric part exactly and the unit selects a power of 1024. `Math.floor` produces a whole number of bytes; `2GB` (2^31) is still a safe integer.",
    },
    {
      kind: "code",
      id: "nm-ex-round",
      title: "Round to a step",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `roundToStep(value, step, mode = \"nearest\")` that rounds `value` to a multiple of `step` (e.g. prices to 0.05, times to 15 minutes). `mode` is `\"nearest\"` (halves away from zero, so -2.5 → -3 with step 1), `\"down\"` (towards -Infinity) or `\"up\"` (towards +Infinity). Fix floating-point noise in the result by passing it through `Number(result.toFixed(10))`.",
      requirements: ["Support three rounding modes", "Round halves away from zero in nearest mode, including negatives", "Return clean numbers like 0.15, not 0.15000000000000002"],
      input: `roundToStep(0.13, 0.05)`,
      expectedOutput: "0.15",
      starter: `function roundToStep(value, step, mode = "nearest") {
  return Math.round(value / step) * step;
}
`,
      hints: [
        "Divide by `step`, round the quotient with the right Math function, multiply back.",
        "For nearest-away-from-zero: `Math.sign(q) * Math.round(Math.abs(q))`.",
        "Finally `Number(result.toFixed(10))` removes binary noise such as 0.15000000000000002.",
      ],
      tests: [
        { description: "nearest 0.05", call: `roundToStep(0.13, 0.05)`, expected: 0.15 },
        { description: "down to 15 minutes", call: `roundToStep(52, 15, "down")`, expected: 45 },
        { description: "up to 15 minutes", call: `roundToStep(46, 15, "up")`, expected: 60 },
        { description: "negative half rounds away from zero", call: `roundToStep(-2.5, 1)`, expected: -3, hidden: true },
        { description: "down with negatives goes to -Infinity", call: `roundToStep(-0.01, 0.05, "down")`, expected: -0.05, hidden: true },
      ],
      solution: `function roundToStep(value, step, mode = "nearest") {
  const q = value / step;
  let rounded;
  if (mode === "down") rounded = Math.floor(q);
  else if (mode === "up") rounded = Math.ceil(q);
  else rounded = Math.sign(q) * Math.round(Math.abs(q));
  return Number((rounded * step).toFixed(10));
}`,
      explanation: "Rounding to a step is rounding the quotient `value / step` to an integer. `Math.round` alone rounds -2.5 to -2, so the solution rounds the absolute value and restores the sign. Multiplying back by a fractional step reintroduces binary error (3 × 0.05 = 0.15000000000000002), which `toFixed(10)` followed by `Number` cleans up.",
    },
  ],

  quiz: [
    {
      id: "nm-q-round",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "javascript", code: `console.log(Math.round(-1.5), Math.trunc(-1.5), Math.floor(-1.5));` },
      options: ["-2 -1 -2", "-1 -1 -2", "-2 -2 -2", "-1 -2 -1"],
      answer: 1,
      explanation: "`Math.round` rounds halves towards +Infinity, so -1.5 → -1. `trunc` drops the fraction → -1. `floor` goes towards -Infinity → -2.",
    },
    {
      id: "nm-q-isnan",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is logged?",
      code: { language: "javascript", code: `console.log(isNaN("abc"), Number.isNaN("abc"), NaN === NaN);` },
      options: ["true true false", "true false false", "false false true", "true false true"],
      answer: 1,
      explanation: "The global `isNaN` coerces `\"abc\"` to NaN → true. `Number.isNaN` does not coerce; a string is not NaN → false. NaN is never equal to itself → false.",
    },
    {
      id: "nm-q-parse",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which expressions evaluate to `0`? (Select all that apply)",
      options: ["`Number(\"\")`", "`parseInt(\"\")`", "`Number(null)`", "`Number(undefined)`", "`+[]`"],
      answers: [0, 2, 4],
      explanation: "An empty string, `null` and an empty array (which stringifies to `\"\"`) all convert to 0 with ToNumber. `parseInt(\"\")` and `Number(undefined)` are NaN.",
    },
    {
      id: "nm-q-random",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "This function should return a random integer from 1 to 6 inclusive. What is wrong?",
      code: { language: "javascript", code: `const roll = () => Math.round(Math.random() * 5) + 1;` },
      options: [
        "Nothing, it is correct and uniform",
        "It can return 7",
        "1 and 6 are half as likely as the other values",
        "It can return 0",
      ],
      answer: 2,
      explanation: "`Math.round` maps only [0, 0.5) to 0 and [4.5, 5) to 5, which are half-width intervals, so 1 and 6 occur half as often. Use `Math.floor(Math.random() * 6) + 1`.",
    },
    {
      id: "nm-q-infinity",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In JavaScript, `10 / 0` throws a `RangeError`.",
      answer: false,
      explanation: "Number arithmetic never throws. `10 / 0` is `Infinity`, `-10 / 0` is `-Infinity` and `0 / 0` is `NaN`. (BigInt division by zero does throw a RangeError.)",
    },
    {
      id: "nm-q-max-empty",
      format: "text",
      category: "output",
      difficulty: "medium",
      prompt: "What does `Math.max(...[])` return?",
      accepted: ["-Infinity"],
      explanation: "With no arguments `Math.max` returns `-Infinity`, the identity element of max (and `Math.min()` returns `Infinity`). Guard empty arrays before displaying a maximum.",
    },
  ],

  recap: [
    "All `number` values are IEEE-754 doubles; integers are exact up to `Number.MAX_SAFE_INTEGER`.",
    "Formatting methods (`toFixed`, `toPrecision`, `toString(radix)`, `Intl.NumberFormat`) return strings.",
    "`Number()` converts the whole string (empty → 0); `parseInt`/`parseFloat` read a prefix; always pass a radix to `parseInt`.",
    "`Math.round` rounds halves towards +Infinity; `floor`, `ceil` and `trunc` differ for negative numbers.",
    "NaN is not equal to itself and spreads through arithmetic; detect it with `Number.isNaN`.",
    "Division by zero gives ±Infinity; `-0 === 0` but `Object.is(-0, 0)` is false.",
  ],

  flashcards: [
    { id: "nm-fc-nan-type", kind: "concept", front: "`typeof NaN`?", back: "`\"number\"`. NaN is a special numeric value representing an invalid result." },
    { id: "nm-fc-random-int", kind: "syntax", front: "Random integer in [min, max] inclusive?", back: "`Math.floor(Math.random() * (max - min + 1)) + min`" },
    { id: "nm-fc-parseint-map", kind: "mistake", front: "`[\"10\", \"10\", \"10\"].map(parseInt)`?", back: "`[10, NaN, 2]`: the index is passed as the radix." },
    { id: "nm-fc-number-empty", kind: "interview", front: "`Number(\"\")` vs `parseInt(\"\")`?", back: "`0` vs `NaN`. Check for empty input explicitly." },
    { id: "nm-fc-negzero", kind: "definition", front: "How do you detect `-0`?", back: "`Object.is(x, -0)` or `1 / x === -Infinity`." },
  ],

  references: [
    { label: "MDN: Number", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number" },
    { label: "MDN: Math", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math" },
    { label: "MDN: NaN", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/NaN" },
    { label: "MDN: Intl.NumberFormat", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat" },
  ],
};

export default numbersAndMath;
