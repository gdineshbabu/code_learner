import type { Lesson } from "@/types/content";

const typeConversionAndCoercion: Lesson = {
  slug: "type-conversion-and-coercion",
  title: "Type Conversion, Coercion, and Truthy/Falsy Values",
  level: "beginner",
  minutes: 30,
  summary: "Convert values explicitly with Number, String and Boolean, predict the implicit coercions operators perform, and know exactly which values are falsy.",
  objectives: [
    "Convert values explicitly to numbers, strings and booleans and know the edge cases",
    "Predict implicit coercion in expressions such as 1 + \"2\" and \"10\" - 2",
    "Explain how objects become primitives (ToPrimitive, valueOf, toString, Symbol.toPrimitive)",
    "List all falsy values and handle NaN correctly",
  ],
  keyConcepts: ["Explicit conversion", "Implicit coercion", "ToNumber", "ToString", "ToBoolean", "ToPrimitive", "Truthy and falsy", "NaN", "parseInt / parseFloat"],

  what: `**Type conversion** turns a value of one type into another. When *you* ask for it (\`Number("42")\`, \`String(7)\`, \`Boolean(x)\`), it is called **explicit conversion** (or type casting). When the *language* does it for you because an operator or statement needs a particular type (\`"5" * 2\`, \`if (name)\`), it is called **implicit coercion**.

There are only three target types that matter: **number**, **string** and **boolean**. Every coercion in JavaScript ends in one of them, following fixed rules from the specification (the abstract operations *ToNumber*, *ToString*, *ToBoolean* and *ToPrimitive*).

A value is **truthy** if it converts to \`true\` and **falsy** if it converts to \`false\`.`,

  why: `Data arriving from the outside world is almost always a string: form fields, URL query parameters, environment variables, CSV files, HTTP headers. Code must convert those strings to numbers or booleans before using them, and the obvious conversions have traps: \`Boolean("false")\` is \`true\`, \`parseInt("12px")\` is \`12\` while \`Number("12px")\` is \`NaN\`, and \`"1" + 1\` is \`"11"\`.

Implicit coercion also shapes everyday code: every \`if\`, \`&&\`, \`||\` and \`!\` coerces to boolean, and \`+\` silently switches to string concatenation when either side is a string. Understanding the rules lets you use coercion deliberately (\`if (items.length)\`) and avoid it where it causes bugs (adding numbers read from inputs).`,

  how: `Operators decide which conversion to apply:

- **Arithmetic** operators \`-\`, \`*\`, \`/\`, \`%\`, \`**\`, unary \`+\` and \`-\` apply **ToNumber** to their operands.
- **Binary \`+\`** first converts objects to primitives; then, if **either** operand is a string, it converts both to strings and concatenates; otherwise it adds numbers.
- **Logical contexts** (\`if\`, \`while\`, \`? :\`, \`!\`, \`&&\`, \`||\`) apply **ToBoolean**, which is a simple lookup: eight values are falsy, everything else is truthy.
- **Template literals** and \`String()\` apply **ToString**.

When an operand is an **object**, the engine first runs **ToPrimitive** with a *hint* (\`"number"\`, \`"string"\` or \`"default"\`). It calls \`obj[Symbol.toPrimitive](hint)\` if defined; otherwise it tries \`valueOf()\` then \`toString()\` for the number/default hints, or \`toString()\` then \`valueOf()\` for the string hint, using the first one that returns a primitive.`,

  subtopics: [
    {
      title: "Explicit conversion to numbers",
      body: `| Input | \`Number(x)\` | \`parseInt(x, 10)\` | \`parseFloat(x)\` |
|---|---|---|---|
| \`"42"\` | 42 | 42 | 42 |
| \`" 42 "\` | 42 | 42 | 42 |
| \`"42px"\` | NaN | 42 | 42 |
| \`"3.9"\` | 3.9 | 3 | 3.9 |
| \`""\` | 0 | NaN | NaN |
| \`null\` | 0 | NaN | NaN |
| \`undefined\` | NaN | NaN | NaN |
| \`true\` | 1 | NaN | NaN |
| \`[]\` / \`[7]\` | 0 / 7 | NaN / 7 | NaN / 7 |

\`Number()\` (and unary \`+\`) is **strict**: the whole string must be a valid number, apart from surrounding whitespace. \`parseInt\`/\`parseFloat\` are **lenient**: they read as many leading characters as they can and stop. Always pass a radix to \`parseInt\` (\`parseInt(x, 10)\`) to make intent explicit.`,
    },
    {
      title: "Explicit conversion to strings and booleans",
      body: `\`String(x)\` converts anything, including \`null\`, \`undefined\` and symbols. \`x.toString()\` throws on \`null\`/\`undefined\` but accepts a radix for numbers (\`(255).toString(16)\` → \`"ff"\`). Arrays convert by joining their elements with commas; plain objects become \`"[object Object]"\`.

\`Boolean(x)\` and the double negation \`!!x\` return the truthiness of a value. Remember that **any non-empty string is truthy**, including \`"false"\`, \`"0"\` and \`" "\`, so parsing boolean flags from text needs explicit string comparison.`,
    },
    {
      title: "Implicit coercion and the + operator",
      body: `\`+\` is the only arithmetic operator that also concatenates. It is evaluated **left to right**, so \`1 + 2 + "3"\` is \`"33"\` (3 then "33") while \`"1" + 2 + 3\` is \`"123"\`. The other arithmetic operators always convert to numbers: \`"10" - 2\` is \`8\`, \`"3" * "4"\` is \`12\`.

Unary \`+\` is a concise ToNumber: \`+"42"\` is \`42\`, \`+""\` is \`0\`, \`+"abc"\` is \`NaN\`. It is idiomatic but less readable than \`Number(x)\` for newcomers.`,
    },
    {
      title: "ToPrimitive: valueOf, toString and Symbol.toPrimitive",
      body: `Objects must become primitives before most operators can use them. With the **number** or **default** hint (\`obj * 2\`, \`obj + 1\`, \`obj == 1\`), the engine tries \`valueOf()\` first; plain objects' \`valueOf\` returns the object itself (not a primitive), so it falls back to \`toString()\`, which is why \`{} + 1\` in an expression gives \`"[object Object]1"\`. With the **string** hint (\`String(obj)\`, template literals), \`toString()\` is tried first.

\`Date\` objects are a built-in exception: their default hint behaves like the string hint, so \`date + 1\` concatenates. Defining \`[Symbol.toPrimitive](hint)\` gives full control and takes precedence over both methods.`,
    },
    {
      title: "Truthy and falsy values",
      body: `There are exactly **eight falsy values**: \`false\`, \`0\`, \`-0\`, \`0n\`, \`""\` (empty string), \`null\`, \`undefined\` and \`NaN\`. Every other value is truthy, including \`"0"\`, \`"false"\`, \`" "\`, \`[]\`, \`{}\`, \`-1\`, \`Infinity\` and every function.

> [!NOTE]
> Browsers also have one legacy oddity: \`document.all\` is an object that is falsy, kept for compatibility with very old sites. It is the only falsy object and you will not meet it in normal code.

Truthiness checks are concise (\`if (user)\`, \`if (items.length)\`), but they treat \`0\` and \`""\` as "missing", which is wrong when those are valid values (a quantity of 0, an empty search query). Use \`??\` or explicit comparisons in those cases.`,
    },
    {
      title: "NaN: the number that is not equal to itself",
      body: `\`NaN\` ("Not a Number") is the result of a failed numeric conversion or an undefined math operation (\`0 / 0\`, \`Math.sqrt(-1)\`). Its type is still \`"number"\`. It is the only value not equal to itself (\`NaN === NaN\` is \`false\`), and it **propagates**: any arithmetic with \`NaN\` produces \`NaN\`.

Detect it with \`Number.isNaN(x)\`. The older global \`isNaN(x)\` coerces its argument first, so \`isNaN("abc")\` is \`true\` even though \`"abc"\` is a string, not \`NaN\`.`,
    },
  ],

  syntax: {
    body: "The explicit conversion functions you should reach for first:",
    code: {
      language: "javascript",
      code: `Number("42");        // 42    strict: whole string must be numeric
parseInt("42px", 10);// 42    lenient: reads leading digits, radix 10
parseFloat("3.5kg"); // 3.5
String(42);          // "42"
(255).toString(16);  // "ff"
Boolean("");         // false
!!"text";            // true (double negation)
Number.isNaN(x);     // reliable NaN check`,
    },
  },

  examples: [
    {
      id: "tc-to-number",
      title: "Number() vs parseInt() vs parseFloat()",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `console.log(Number("42"), Number("  7  "), Number(""), Number("12px"));
console.log(Number(true), Number(null), Number(undefined), Number([]), Number([5]));
console.log(parseInt("12px", 10), parseFloat("3.5kg"), parseInt("0x1F"), parseInt("101", 2));`,
      expectedOutput: `42 7 0 NaN
1 0 NaN 0 5
12 3.5 31 5`,
      explanation: "`Number` rejects `\"12px\"` because the whole string must be numeric, but treats empty strings and `null` as 0, which can hide missing input. `parseInt` reads digits until it hits a non-digit, understands the `0x` prefix, and accepts a radix (`2` parses binary).",
    },
    {
      id: "tc-to-string-boolean",
      title: "Converting to strings and booleans",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `console.log(String(123), String(null), String([1, [2, 3]]), String({}));
console.log((255).toString(16), (0.5).toFixed(2));
console.log(Boolean(""), Boolean("0"), Boolean(" "), Boolean([]), !!0n);`,
      expectedOutput: `123 null 1,2,3 [object Object]
ff 0.50
false true true true false`,
      explanation: "Arrays stringify by joining (nested arrays are flattened by the recursive join); plain objects become `[object Object]`. `toFixed` returns a string. Only the empty string is falsy among strings; `\"0\"` and `\" \"` are truthy, and so is an empty array.",
    },
    {
      id: "tc-plus",
      title: "Implicit coercion with + and other operators",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `console.log(1 + "2");      // a string operand makes + concatenate
console.log("3" * "4");    // * always converts to numbers
console.log("10" - 2);
console.log(1 + 2 + "3");  // left to right: 3, then "33"
console.log("1" + 2 + 3);  // "12", then "123"
console.log(true + 1);     // true -> 1
console.log(JSON.stringify([] + []));  // both arrays become ""
console.log([] + {});
console.log(+"", +"abc", -"5");`,
      expectedOutput: `12
12
8
33
123
2
""
[object Object]
0 NaN -5`,
      explanation: "Binary `+` concatenates as soon as one operand is a string; every other arithmetic operator converts to numbers. Because evaluation is left to right, the position of the string matters. Arrays and objects first go through ToPrimitive, which (via `toString`) produces `\"\"` for an empty array and `\"[object Object]\"` for a plain object.",
    },
    {
      id: "tc-to-primitive",
      title: "Controlling ToPrimitive with valueOf, toString and Symbol.toPrimitive",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const price = {
  amount: 42,
  valueOf() { return this.amount; },
  toString() { return "$" + this.amount; },
};
console.log(price + 1);      // default hint: valueOf first
console.log(\`\${price}\`);     // string hint: toString first
console.log(price * 2);      // number hint
console.log(String(price));

const temperature = {
  [Symbol.toPrimitive](hint) {
    console.log("hint:", hint);
    return hint === "string" ? "21 degrees" : 21;
  },
};
console.log(+temperature);
console.log(\`\${temperature}\`);
console.log(temperature + "");`,
      expectedOutput: `43
$42
84
$42
hint: number
21
hint: string
21 degrees
hint: default
21`,
      explanation: "Each operation asks for a primitive with a hint. Unary `+` and `*` use `number`, template literals and `String()` use `string`, and binary `+` uses `default`. `Symbol.toPrimitive` receives the hint and overrides `valueOf`/`toString`. In the last line the default hint returns `21`, then `21 + \"\"` concatenates to the string `\"21\"`.",
    },
    {
      id: "tc-falsy",
      title: "All eight falsy values",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const values = [0, -0, 0n, "", null, undefined, NaN, false, "0", "false", [], {}, " ", -1];

const falsy = values.filter((value) => !value);
const truthy = values.filter(Boolean); // Boolean as a predicate

console.log(falsy);
console.log(falsy.length, truthy.length);`,
      expectedOutput: `[ 0, -0, 0n, '', null, undefined, NaN, false ]
8 6`,
      explanation: "Exactly eight values are falsy. The strings `\"0\"`, `\"false\"` and `\" \"` are truthy because they are non-empty, and empty arrays/objects are truthy because every object is. Passing `Boolean` directly to `filter` is a common idiom for removing falsy entries, but be careful: it also removes legitimate `0` values.",
    },
    {
      id: "tc-nan",
      title: "Detecting NaN correctly",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const result = Number("abc");
console.log(result, typeof result);
console.log(result === result);                     // NaN is not equal to itself
console.log(Number.isNaN(result), Number.isNaN("abc"), isNaN("abc"));
console.log([NaN].includes(NaN), [NaN].indexOf(NaN));
console.log(5 + result);                            // NaN propagates`,
      expectedOutput: `NaN number
false
true false true
true -1
NaN`,
      explanation: "`NaN` has type number and is never `===` to anything, itself included. `Number.isNaN` checks for the actual NaN value; the global `isNaN` coerces first, so it reports `true` for any non-numeric string. `includes` uses the SameValueZero algorithm and finds NaN, while `indexOf` uses `===` and cannot.",
    },
    {
      id: "tc-real-world",
      title: "Real-world: reading numeric query parameters safely",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function readPositiveInt(raw, fallback) {
  if (raw === null || raw.trim() === "") return fallback; // missing or empty
  const n = Number(raw);                                  // strict conversion
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

const params = new URLSearchParams("page=3&size=abc&limit=2.5&offset=");
console.log(readPositiveInt(params.get("page"), 1));
console.log(readPositiveInt(params.get("size"), 20));
console.log(readPositiveInt(params.get("limit"), 10));
console.log(readPositiveInt(params.get("offset"), 1));
console.log(readPositiveInt(params.get("missing"), 1));`,
      expectedOutput: `3
20
10
1
1`,
      explanation: "Query parameters are strings or `null`. Checking for empty input first avoids `Number(\"\")` silently becoming `0`. `Number` rejects partial values like `\"abc\"`, and `Number.isInteger` rejects `2.5` and `NaN`. Server code (route handlers, API validation) should apply the same discipline, ideally with a schema validator.",
    },
  ],

  internals: `### The abstract operations

The ECMAScript specification defines conversion as *abstract operations* that operators call internally:

- **ToBoolean** is a pure table lookup with no side effects; it never calls user code.
- **ToNumber** on a string trims whitespace and parses a *StringNumericLiteral* (decimal, \`0x\`, \`0o\`, \`0b\`, \`Infinity\`); anything else is \`NaN\`. On objects it first calls ToPrimitive with hint \`"number"\`.
- **ToString** on numbers uses the shortest round-tripping decimal representation (so \`0.1 + 0.2\` prints as \`0.30000000000000004\`).
- **ToPrimitive** calls \`@@toPrimitive\` or *OrdinaryToPrimitive* (\`valueOf\`/\`toString\` in hint order) and throws a \`TypeError\` if neither returns a primitive.

Because ToPrimitive can call **your** methods, coercing an object can run arbitrary code, have side effects or throw. That is one reason linters discourage implicit coercion of objects.

### Engines and coercion

JIT compilers specialise arithmetic on observed types. An addition that always sees two small integers compiles to a single machine instruction plus an overflow check. If a string shows up, the operation becomes a generic call into the runtime that handles every coercion path, which is much slower and can trigger deoptimisation. Converting input once, at the boundary, keeps hot code monomorphic.`,

  mistakes: [
    {
      title: "Adding numbers read from inputs",
      explanation: "Form fields and query parameters are strings, so `+` concatenates them.",
      wrong: { language: "javascript", code: `const total = form.price.value + form.shipping.value; // "10" + "5" = "105"` },
      right: { language: "javascript", code: `const total = Number(form.price.value) + Number(form.shipping.value); // 15` },
    },
    {
      title: "Parsing boolean flags with Boolean()",
      explanation: "`Boolean(\"false\")` is `true` because the string is non-empty. Compare strings explicitly when reading environment variables or query flags.",
      wrong: { language: "javascript", code: `const debug = Boolean(process.env.DEBUG); // true for "false" and "0"` },
      right: { language: "javascript", code: `const debug = ["true", "1", "yes"].includes(String(process.env.DEBUG).toLowerCase());` },
    },
    {
      title: "Treating 0 or \"\" as missing",
      explanation: "A truthiness check rejects valid falsy values like quantity 0 or an empty string the user typed on purpose.",
      wrong: { language: "javascript", code: `function setQuantity(qty) {\n  const value = qty || 1; // 0 becomes 1\n}` },
      right: { language: "javascript", code: `function setQuantity(qty) {\n  const value = qty ?? 1; // only null/undefined fall back\n}` },
    },
    {
      title: "Using the global isNaN or === NaN",
      explanation: "`x === NaN` is always false. The global `isNaN` coerces strings, so it reports non-numeric strings as NaN. Use `Number.isNaN`.",
      wrong: { language: "javascript", code: `if (value === NaN) { /* never runs */ }` },
      right: { language: "javascript", code: `if (Number.isNaN(value)) { /* handles NaN */ }` },
    },
  ],

  bestPractices: [
    "Convert external input (forms, URLs, env vars, JSON from untrusted sources) once at the boundary, then work with correctly typed values.",
    "Prefer `Number(x)` for strict numeric parsing and `parseInt(x, 10)` only when you deliberately want to read a leading number from text such as `\"12px\"`.",
    "Use `Number.isNaN`, `Number.isInteger` and `Number.isFinite` instead of their coercing global counterparts.",
    "Use truthiness for presence checks of objects and non-empty strings; use `??` or explicit comparisons when `0`, `\"\"` or `false` are valid values.",
    "Make conversions visible in code (`String(id)`, `Number(qty)`) instead of relying on `+` or `==` to coerce implicitly.",
  ],

  interview: [
    {
      question: "What is the difference between type conversion and type coercion?",
      answer: "Conversion usually means explicit, programmer-requested changes of type (`Number(x)`, `String(x)`). Coercion is the implicit conversion the engine performs because an operator or context needs a particular type (`\"5\" * 2`, `if (x)`). Both use the same internal abstract operations (ToNumber, ToString, ToBoolean, ToPrimitive).",
      level: "beginner",
    },
    {
      question: "List the falsy values in JavaScript.",
      answer: "`false`, `0`, `-0`, `0n`, `\"\"`, `null`, `undefined` and `NaN`. (Plus the browser legacy object `document.all`.) Everything else is truthy, including `\"0\"`, `\"false\"`, `[]` and `{}`.",
      level: "beginner",
    },
    {
      question: "Why is [] + {} equal to \"[object Object]\" and [] + [] equal to \"\"?",
      answer: "Binary `+` applies ToPrimitive to both operands. Arrays' `valueOf` returns the array itself, so `toString` is used: `[]` becomes `\"\"`. A plain object's `toString` gives `\"[object Object]\"`. Since at least one operand is now a string, `+` concatenates.",
      level: "intermediate",
    },
    {
      question: "How does an object get converted to a primitive?",
      answer: "Through ToPrimitive with a hint. If the object has `Symbol.toPrimitive`, that method is called with the hint. Otherwise OrdinaryToPrimitive tries `valueOf` then `toString` for the number/default hints, or `toString` then `valueOf` for the string hint, returning the first primitive result and throwing a TypeError if neither produces one. `Date` treats the default hint as string.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "tc-ex-count-falsy",
      title: "Count falsy values",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `countFalsy(values)` that returns how many elements of the array are falsy.",
      requirements: ["Return a number", "Count all eight falsy values", "Do not count truthy strings such as \"0\""],
      input: `countFalsy([0, "0", "", [], null])`,
      expectedOutput: "3",
      starter: `function countFalsy(values) {
  let count = 0;
  for (const value of values) {
    if (value === false || value === null) count++;
  }
  return count;
}
`,
      hints: [
        "Comparing with specific values misses many falsy cases; use the value's truthiness instead.",
        "`if (!value) count++;` or `values.filter((v) => !v).length`.",
      ],
      tests: [
        { description: "mixed values", call: `countFalsy([0, "0", "", [], null])`, expected: 3 },
        { description: "no falsy values", call: `countFalsy(["a", 1, {}, [], -1])`, expected: 0 },
        { description: "all eight falsy values", call: `countFalsy([false, 0, -0, 0n, "", null, undefined, NaN])`, expected: 8, hidden: true },
      ],
      solution: `function countFalsy(values) {
  return values.filter((value) => !value).length;
}`,
      explanation: "`!value` applies ToBoolean and negates it, so it is `true` exactly for the eight falsy values. Filtering and taking the length counts them without listing them by hand.",
    },
    {
      kind: "code",
      id: "tc-ex-parse-port",
      title: "Parse a port number",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `parsePort(value)` for a configuration loader. It receives a string (possibly with surrounding spaces) or a number and returns the port as an integer between 1 and 65535, or `null` if the input is not a valid port. `\"80abc\"`, `\"\"`, `3.5`, `70000`, `null` and booleans are all invalid.",
      requirements: ["Accept numeric strings with surrounding whitespace", "Reject partial numbers, empty input, non-integers and out-of-range values", "Return a number or null"],
      input: `parsePort(" 8080 ")`,
      expectedOutput: "8080",
      starter: `function parsePort(value) {
  return parseInt(value);
}
`,
      hints: [
        "`parseInt` accepts `\"80abc\"`. Which conversion function rejects partial numbers?",
        "Reject `null`, `undefined`, booleans and empty/whitespace strings before converting, because `Number` turns them into 0 or 1.",
        "After `const n = Number(value)`, check `Number.isInteger(n) && n >= 1 && n <= 65535`.",
      ],
      tests: [
        { description: "plain numeric string", call: `parsePort("8080")`, expected: 8080 },
        { description: "whitespace is allowed", call: `parsePort(" 443 ")`, expected: 443 },
        { description: "partial number is rejected", call: `parsePort("80abc")`, expected: null },
        { description: "empty string is rejected", call: `parsePort("")`, expected: null },
        { description: "number input works", call: `parsePort(3000)`, expected: 3000 },
        { description: "non-integer and out of range", call: `[parsePort(3.5), parsePort(70000), parsePort(0)]`, expected: [null, null, null], hidden: true },
        { description: "null, undefined and booleans", call: `[parsePort(null), parsePort(undefined), parsePort(true), parsePort("   ")]`, expected: [null, null, null, null], hidden: true },
      ],
      solution: `function parsePort(value) {
  if (typeof value === "string") {
    if (value.trim() === "") return null;
  } else if (typeof value !== "number") {
    return null; // null, undefined, booleans, objects
  }
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 65535 ? n : null;
}`,
      explanation: "Only strings and numbers are considered; everything else would coerce to misleading values (`Number(true)` is 1, `Number(null)` is 0). Empty strings are rejected before conversion because `Number(\"\")` is 0. `Number` rejects trailing garbage, and `Number.isInteger` rejects fractions and NaN in one check.",
    },
    {
      kind: "code",
      id: "tc-ex-parse-flag",
      title: "Parse a boolean flag",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `parseFlag(value)` for feature flags read from environment variables. Case-insensitive and ignoring surrounding whitespace, `\"true\"`, `\"1\"`, `\"yes\"`, `\"on\"` mean `true`; `\"false\"`, `\"0\"`, `\"no\"`, `\"off\"`, `\"\"` and a missing value (`undefined`/`null`) mean `false`. Anything else returns `null` so the caller can report a configuration error. Numbers 1 and 0 should behave like `\"1\"` and `\"0\"`.",
      requirements: ["Handle case and whitespace", "Treat missing values as false", "Return null for unrecognised input"],
      input: `parseFlag(" YES ")`,
      expectedOutput: "true",
      starter: `function parseFlag(value) {
  return Boolean(value);
}
`,
      hints: [
        "Normalise first: `String(value ?? \"\").trim().toLowerCase()`.",
        "Check the normalised string against two arrays of accepted words with `includes`.",
      ],
      tests: [
        { description: "\"false\" is false", call: `parseFlag("false")`, expected: false },
        { description: "case and whitespace are ignored", call: `parseFlag(" YES ")`, expected: true },
        { description: "\"0\" is false", call: `parseFlag("0")`, expected: false },
        { description: "missing value is false", call: `parseFlag(undefined)`, expected: false },
        { description: "unknown value is null", call: `parseFlag("maybe")`, expected: null },
        { description: "numbers 1 and 0", call: `[parseFlag(1), parseFlag(0), parseFlag(null), parseFlag("On")]`, expected: [true, false, false, true], hidden: true },
      ],
      solution: `const TRUE_WORDS = ["true", "1", "yes", "on"];
const FALSE_WORDS = ["false", "0", "no", "off", ""];

function parseFlag(value) {
  const normalised = String(value ?? "").trim().toLowerCase();
  if (TRUE_WORDS.includes(normalised)) return true;
  if (FALSE_WORDS.includes(normalised)) return false;
  return null;
}`,
      explanation: "`?? \"\"` maps `null`/`undefined` to an empty string without touching `0`, and `String` converts numbers to text so `1` and `\"1\"` are handled identically. Explicit allow-lists avoid the `Boolean(\"false\") === true` trap and surface typos instead of silently enabling a feature.",
    },
  ],

  quiz: [
    {
      id: "tc-q-plus",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does `console.log(\"5\" + 3, \"5\" - 3)` print?",
      options: ["8 2", "53 2", "53 NaN", "8 53"],
      answer: 1,
      optionNotes: ["`+` with a string operand concatenates.", null, "`-` converts \"5\" to the number 5.", "The second expression subtracts."],
      explanation: "With a string operand, `+` concatenates (`\"53\"`). `-` only works on numbers, so `\"5\"` is converted and the result is `2`.",
    },
    {
      id: "tc-q-falsy",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which of these values are falsy? (Select all that apply)",
      options: ["`\"0\"`", "`0n`", "`[]`", "`NaN`", "`\"\"`", "`\"false\"`"],
      answers: [1, 3, 4],
      optionNotes: ["Non-empty strings are truthy.", null, "All objects, including empty arrays, are truthy.", null, null, "Non-empty strings are truthy."],
      explanation: "BigInt zero, NaN and the empty string are falsy. Non-empty strings (even \"0\" and \"false\") and all objects are truthy.",
    },
    {
      id: "tc-q-number-empty",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is `Number(\"\")`?",
      options: ["NaN", "0", "undefined", "It throws"],
      answer: 1,
      optionNotes: ["`parseInt(\"\")` is NaN, but `Number(\"\")` is not.", null, "Number() always returns a number.", "Conversion never throws for strings."],
      explanation: "ToNumber treats an empty (or whitespace-only) string as 0. That is why input validation must check for empty strings before converting.",
    },
    {
      id: "tc-q-isnan",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`Number.isNaN(\"hello\")` returns `true`.",
      answer: false,
      explanation: "`Number.isNaN` does not coerce: it returns true only for the actual NaN value. The global `isNaN(\"hello\")` would return true because it converts the string to a number first.",
    },
    {
      id: "tc-q-left-to-right",
      format: "text",
      category: "output",
      difficulty: "medium",
      prompt: "What does `1 + 2 + \"3\" + 4` evaluate to? (Type the resulting string without quotes.)",
      accepted: ["334"],
      explanation: "Left to right: `1 + 2` is 3, `3 + \"3\"` is `\"33\"`, `\"33\" + 4` is `\"334\"`.",
    },
    {
      id: "tc-q-flag-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "The environment variable `ENABLE_CACHE` is set to `\"false\"`, yet caching is on. Why?",
      code: { language: "javascript", code: `const enableCache = !!process.env.ENABLE_CACHE;` },
      options: ["Environment variables are numbers", "`\"false\"` is a non-empty string, so it is truthy", "`!!` inverts the value twice and loses it", "`process.env` is undefined"],
      answer: 1,
      optionNotes: ["Environment variables are always strings (or undefined).", null, "`!!x` is exactly `Boolean(x)`; the problem is what that means for strings.", "Then the code would throw instead."],
      explanation: "ToBoolean of any non-empty string is `true`. Parse the string explicitly, for example `process.env.ENABLE_CACHE === \"true\"`.",
    },
  ],

  recap: [
    "Explicit conversion: `Number`, `String`, `Boolean`, `parseInt(x, 10)`, `parseFloat`. Implicit coercion: performed by operators and conditions.",
    "`Number` is strict and maps `\"\"`/`null` to 0; `parseInt`/`parseFloat` read leading digits and ignore the rest.",
    "Binary `+` concatenates if either operand is a string; `-`, `*`, `/`, `%` always convert to numbers.",
    "Objects become primitives through `Symbol.toPrimitive`, or `valueOf`/`toString` in an order decided by the hint.",
    "Eight falsy values: `false`, `0`, `-0`, `0n`, `\"\"`, `null`, `undefined`, `NaN`. Everything else is truthy.",
    "NaN is not equal to itself; use `Number.isNaN`.",
  ],

  flashcards: [
    { id: "tc-fc-falsy", kind: "definition", front: "The eight falsy values?", back: "`false`, `0`, `-0`, `0n`, `\"\"`, `null`, `undefined`, `NaN`." },
    { id: "tc-fc-plus", kind: "concept", front: "When does `+` concatenate instead of add?", back: "When either operand (after ToPrimitive) is a string." },
    { id: "tc-fc-number-vs-parse", kind: "syntax", front: "`Number(\"12px\")` vs `parseInt(\"12px\", 10)`?", back: "`NaN` vs `12`: Number is strict, parseInt reads leading digits." },
    { id: "tc-fc-toprimitive", kind: "interview", front: "Order of methods in ToPrimitive with the number hint?", back: "`Symbol.toPrimitive` if present, else `valueOf()` then `toString()`." },
    { id: "tc-fc-bool-string", kind: "mistake", front: "What is `Boolean(\"false\")`?", back: "`true`: every non-empty string is truthy." },
  ],

  references: [
    { label: "MDN: Type coercion", url: "https://developer.mozilla.org/en-US/docs/Glossary/Type_coercion" },
    { label: "MDN: Truthy", url: "https://developer.mozilla.org/en-US/docs/Glossary/Truthy" },
    { label: "MDN: Falsy", url: "https://developer.mozilla.org/en-US/docs/Glossary/Falsy" },
    { label: "MDN: Symbol.toPrimitive", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Symbol/toPrimitive" },
    { label: "ECMAScript: Type Conversion", url: "https://tc39.es/ecma262/#sec-type-conversion" },
  ],
};

export default typeConversionAndCoercion;
