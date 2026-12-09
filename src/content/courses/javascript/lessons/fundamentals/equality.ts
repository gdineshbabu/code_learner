import type { Lesson } from "@/types/content";

const equality: Lesson = {
  slug: "equality",
  title: "Equality: == vs ===, Object.is and SameValueZero",
  level: "beginner",
  minutes: 25,
  summary: "Understand how strict and loose equality work step by step, how NaN and -0 are handled, how objects are compared, and when == null is a reasonable choice.",
  objectives: [
    "Explain the difference between === and == and predict their results",
    "Walk through the loose equality algorithm for mixed types",
    "Handle NaN and -0 correctly with Number.isNaN, Object.is and SameValueZero",
    "Compare objects by identity and know when you need structural (deep) equality",
  ],
  keyConcepts: ["Strict equality (===)", "Loose equality (==)", "IsLooselyEqual algorithm", "null == undefined", "NaN", "Negative zero", "Object.is (SameValue)", "SameValueZero", "Identity vs structural equality"],

  what: `JavaScript has four ways to ask "are these two values the same?":

- **Strict equality** \`===\` (and \`!==\`): true only if both values have the **same type** and the same value. No conversion happens.
- **Loose equality** \`==\` (and \`!=\`): if the types differ, it **converts** one or both operands following a fixed algorithm, then compares.
- **\`Object.is(a, b)\`** (the *SameValue* algorithm): like \`===\` except that \`NaN\` equals \`NaN\` and \`0\` does not equal \`-0\`.
- **SameValueZero**: like \`Object.is\` but treats \`0\` and \`-0\` as equal. It is used internally by \`includes\`, \`Map\`, \`Set\` and others.

For objects (including arrays and functions), all four compare **identity**: two references are equal only if they point to the same object.`,

  why: `Equality checks drive branching, filtering, deduplication, caching and change detection. Picking the wrong one causes subtle bugs: \`0 == ""\` is \`true\`, so a loose check can treat an empty form field as the number zero; \`[NaN].indexOf(NaN)\` is \`-1\`, so a naive search never finds NaN; and two objects with identical contents are never \`===\`, which matters for React dependency arrays, memoisation and test assertions.

Almost every style guide recommends \`===\` by default because its result never depends on hidden conversions. Knowing the loose algorithm is still necessary to read existing code, pass interviews, and use the one widely accepted idiom: \`value == null\`.`,

  how: `**\`===\` (IsStrictlyEqual)**: if the types differ, return \`false\`. For numbers, return \`false\` if either is \`NaN\`, and treat \`+0\` and \`-0\` as equal. For strings, compare code units. For objects, compare references.

**\`==\` (IsLooselyEqual)** applies these steps until it can compare same-typed values:

1. Same type → use \`===\`.
2. \`null == undefined\` (either order) → \`true\`. \`null\`/\`undefined\` are **not** loosely equal to anything else.
3. Number and string → convert the string to a number.
4. BigInt and string → convert the string to a BigInt.
5. Either operand is a boolean → convert the boolean to a number (\`true\` → 1, \`false\` → 0) and start again.
6. Object and primitive → convert the object with **ToPrimitive** and start again.
7. BigInt and number → compare mathematically.
8. Otherwise → \`false\`.

Note that step 5 means \`x == true\` is **not** a truthiness test: \`"2" == true\` compares \`"2"\` with \`1\` and is \`false\`.`,

  subtopics: [
    {
      title: "Strict equality (===)",
      body: `\`===\` never converts types, which makes its result easy to predict: \`1 === 1\` is \`true\`, \`1 === "1"\` is \`false\`, \`null === undefined\` is \`false\`. Its only two surprises come from IEEE 754 numbers: \`NaN === NaN\` is \`false\` and \`0 === -0\` is \`true\`.

Use \`===\` and \`!==\` by default; enable ESLint's \`eqeqeq\` rule (commonly configured with \`{ null: "ignore" }\` to allow the \`== null\` idiom).`,
    },
    {
      title: "Loose equality (==) step by step",
      body: `Loose equality converts toward **numbers**: strings and booleans become numbers, objects become primitives first. Tracing a few classic cases:

| Expression | Steps | Result |
|---|---|---|
| \`1 == "1"\` | "1" → 1 | true |
| \`0 == ""\` | "" → 0 | true |
| \`"" == "0"\` | both strings: compare text | false |
| \`false == "0"\` | false → 0, "0" → 0 | true |
| \`false == "false"\` | false → 0, "false" → NaN | false |
| \`[] == false\` | false → 0, [] → "" → 0 | true |
| \`[] == ![]\` | ![] is false → 0, [] → "" → 0 | true |
| \`null == 0\` | null only equals undefined | false |

Note that \`==\` is **not transitive**: \`"" == 0\` and \`0 == "0"\` are both true, but \`"" == "0"\` is false.`,
    },
    {
      title: "null and undefined",
      body: `\`null\` and \`undefined\` are loosely equal to each other and to nothing else, not even \`0\`, \`false\` or \`""\`. That makes \`value == null\` a precise, compact check for "null **or** undefined", equivalent to \`value === null || value === undefined\`.

This is the one use of \`==\` that many style guides explicitly allow. In modern code, \`??\` and \`?.\` often express the same intent even more directly.`,
      code: {
        language: "javascript",
        code: `function isMissing(value) {
  return value == null; // true for null and undefined only
}
isMissing(0);         // false
isMissing("");        // false
isMissing(undefined); // true`,
      },
    },
    {
      title: "NaN, -0 and Object.is",
      body: `\`NaN\` is never equal to anything with \`==\` or \`===\`, including itself. \`-0\` exists because floating-point numbers carry a sign bit; it appears from operations like \`-1 * 0\` or \`Math.round(-0.4)\`, and \`===\` cannot distinguish it from \`0\` (though \`1 / -0\` is \`-Infinity\`).

\`Object.is\` implements **SameValue**: \`Object.is(NaN, NaN)\` is \`true\` and \`Object.is(0, -0)\` is \`false\`. React uses \`Object.is\` to decide whether state or props changed.`,
    },
    {
      title: "SameValueZero in collections",
      body: `Built-in collection APIs use **SameValueZero** (NaN equals NaN, 0 equals -0): \`Array.prototype.includes\`, \`Map\` keys, \`Set\` values and typed-array searches. Older methods such as \`indexOf\` and \`lastIndexOf\` use \`===\`, so they cannot find \`NaN\`. This is why \`new Set([NaN, NaN]).size\` is 1 and why \`includes\` is the safer membership test.`,
    },
    {
      title: "Object identity vs structural equality",
      body: `For objects, every equality algorithm compares **references**. \`{ a: 1 } === { a: 1 }\` is \`false\`; two variables pointing at the same object are equal. Comparing contents (**structural** or **deep** equality) is not built into the language: you write a helper, use a test library's \`toEqual\`, or Node.js's \`util.isDeepStrictEqual\`.

Identity comparison is O(1) and is exactly what change-detection systems want, provided you update data immutably (new object when something changes, same object when nothing does).`,
    },
  ],

  syntax: {
    body: "The equality operators and functions side by side:",
    code: {
      language: "javascript",
      code: `a === b;          // strict: same type and value
a !== b;
a == b;           // loose: converts types first
a != b;
Object.is(a, b);  // SameValue: NaN equals NaN, 0 differs from -0
[a].includes(b);  // SameValueZero
value == null;    // idiom: null or undefined`,
    },
  },

  examples: [
    {
      id: "eq-strict",
      title: "Strict equality basics",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `console.log(1 === 1, "1" === 1, null === undefined);
console.log(NaN === NaN, 0 === -0);

const a = { id: 1 };
const b = { id: 1 };
console.log(a === b, a === a);`,
      expectedOutput: `true false false
false true
false true`,
      explanation: "`===` never converts, so a string and a number are never equal. Its only numeric quirks are NaN (never equal) and signed zero (equal). Objects are equal only if they are the same object.",
    },
    {
      id: "eq-loose-table",
      title: "A loose equality table",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const show = (v) =>
  typeof v === "string" ? '"' + v + '"' : Array.isArray(v) ? "[" + v + "]" : String(v);

const pairs = [
  [1, "1"], [0, ""], [0, "0"], ["", "0"],
  [false, "false"], [false, "0"],
  [null, undefined], [null, 0], [undefined, 0],
  [NaN, NaN], [[], false], [[1, 2], "1,2"],
];

for (const [x, y] of pairs) {
  console.log(show(x) + " == " + show(y) + " -> " + (x == y));
}`,
      expectedOutput: `1 == "1" -> true
0 == "" -> true
0 == "0" -> true
"" == "0" -> false
false == "false" -> false
false == "0" -> true
null == undefined -> true
null == 0 -> false
undefined == 0 -> false
NaN == NaN -> false
[] == false -> true
[1,2] == "1,2" -> true`,
      explanation: "Each result follows the algorithm: strings and booleans convert toward numbers, arrays convert to strings through ToPrimitive, and `null`/`undefined` only equal each other. Notice the non-transitivity: `0 == \"\"` and `0 == \"0\"` but `\"\" != \"0\"`.",
    },
    {
      id: "eq-trace",
      title: "Tracing [] == ![] by hand",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const left = [];
const right = ![];                     // [] is truthy, so ![] is false
console.log(right);

// Step 1: boolean operand -> number
console.log(Number(right));
// Step 2: object operand -> primitive (via toString)
console.log(JSON.stringify(String(left)));
// Step 3: string vs number -> string to number
console.log(Number(""));
// Step 4: 0 === 0
console.log([] == ![]);`,
      expectedOutput: `false
0
""
0
true`,
      explanation: "The expression looks absurd but is mechanical: `![]` is `false`; the boolean becomes `0`; the array becomes `\"\"` through ToPrimitive; `\"\"` becomes `0`; and `0 == 0`. Being able to trace this shows you understand the algorithm, and also why `===` is the safer default.",
    },
    {
      id: "eq-same-value",
      title: "Object.is and SameValueZero in practice",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `console.log(Object.is(NaN, NaN), Object.is(0, -0), Object.is("a", "a"));
console.log([NaN].includes(NaN), [NaN].indexOf(NaN));

const labels = new Map([[NaN, "not a number"], [0, "zero"]]);
console.log(labels.get(NaN), labels.get(-0));
console.log(new Set([0, -0, NaN, NaN]).size);
console.log(1 / -0, Math.round(-0.4));`,
      expectedOutput: `true false true
true -1
not a number zero
2
-Infinity -0`,
      explanation: "`Object.is` distinguishes `0` from `-0` and matches NaN. `includes`, `Map` and `Set` use SameValueZero: NaN can be found and used as a key, and `0`/`-0` collapse to one entry. `indexOf` uses `===` and cannot find NaN. Dividing by `-0` and rounding small negatives reveal where `-0` comes from.",
    },
    {
      id: "eq-null-check",
      title: "Real-world: the == null idiom for optional values",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function describeDiscount(discount) {
  if (discount == null) return "no discount configured"; // null or undefined
  return discount === 0 ? "explicitly zero" : discount + "% off";
}

console.log(describeDiscount(undefined));
console.log(describeDiscount(null));
console.log(describeDiscount(0));
console.log(describeDiscount(15));`,
      expectedOutput: `no discount configured
no discount configured
explicitly zero
15% off`,
      explanation: "APIs and databases often use both `null` (explicitly empty) and `undefined` (absent) for missing values. `== null` catches both, but, unlike a truthiness check, it does not swallow a valid `0`. Everywhere else the function uses `===`.",
    },
    {
      id: "eq-change-detection",
      title: "Real-world: change detection by identity",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Frameworks such as React compare previous and next values with Object.is
const hasChanged = (prev, next) => !Object.is(prev, next);

const state = { items: [1] };

const mutated = state.items;
mutated.push(2); // mutating in place keeps the same reference
console.log(hasChanged(state.items, mutated));

const updated = [...state.items, 3]; // immutable update creates a new array
console.log(hasChanged(state.items, updated));

console.log(hasChanged(NaN, NaN)); // NaN to NaN is "no change"`,
      expectedOutput: `false
true
false`,
      explanation: "Identity comparison is cheap, so UI frameworks use it to skip work. The trade-off is that you must update immutably: a mutated array is still the same reference, so the change is invisible and the UI does not re-render. Using `Object.is` rather than `===` means a value stuck at NaN does not cause endless updates.",
    },
  ],

  internals: `### The spec algorithms

The ECMAScript spec defines four comparison algorithms:

| Algorithm | Used by | NaN vs NaN | 0 vs -0 | Converts types |
|---|---|---|---|---|
| IsStrictlyEqual | \`===\`, \`indexOf\`, \`switch\` cases | false | equal | no |
| IsLooselyEqual | \`==\` | false | equal | yes |
| SameValue | \`Object.is\`, property definition checks | true | different | no |
| SameValueZero | \`includes\`, \`Map\`, \`Set\` | true | equal | no |

Note that \`switch\` uses strict equality, so \`switch (input) { case 1: … }\` never matches the string \`"1"\`.

### Engine cost

\`===\` on two values of the same known type compiles to a single comparison (pointer comparison for objects and interned strings, numeric comparison for numbers). \`==\` with mixed types must run conversions that may call user code (\`valueOf\`/\`toString\`), so the JIT emits a generic path unless it has observed only same-type comparisons. In hot code, consistent types and \`===\` keep comparisons cheap.

### Why == exists

Early users asked for \`==\` to convert types so that comparing form strings with numbers was convenient; Brendan Eich added the conversions in 1996 and has since called it a mistake. By then pages depended on the behaviour, ES1 (1997) standardised it, and \`===\` was added (JavaScript 1.3, standardised in ES3 in 1999) as the non-converting alternative.`,

  mistakes: [
    {
      title: "Using == true or == false as a truthiness test",
      explanation: "With `==`, the boolean is converted to a number first, so `\"yes\" == true` compares `\"yes\"` with `1` and is false. Use truthiness directly or compare explicitly.",
      wrong: { language: "javascript", code: `if (response.ok == true) { /* fine here, but */ }\nif ("2" == true) { /* never runs: "2" == 1 is false */ }` },
      right: { language: "javascript", code: `if (response.ok) { /* truthiness */ }\nif (flag === true) { /* exactly true */ }` },
    },
    {
      title: "Searching for NaN with indexOf or ===",
      explanation: "`indexOf` and `===` never match NaN. Use `includes`, `findIndex(Number.isNaN)` or `Number.isNaN`.",
      wrong: { language: "javascript", code: `if (values.indexOf(NaN) !== -1) { /* never true */ }` },
      right: { language: "javascript", code: `if (values.includes(NaN)) { /* works */ }` },
    },
    {
      title: "Comparing objects or arrays with ===",
      explanation: "Two separately created objects are never equal, even with the same contents. Compare a stable identifier or use a deep-equality helper.",
      wrong: { language: "javascript", code: `if (selectedUser === { id: 7 }) { /* always false */ }\nif (tags === ["a", "b"]) { /* always false */ }` },
      right: { language: "javascript", code: `if (selectedUser.id === 7) { /* compare ids */ }\nif (tags.length === 2 && tags[0] === "a" && tags[1] === "b") { /* compare contents */ }` },
    },
    {
      title: "Loose comparison of user input with numbers",
      explanation: "`input == 0` is true for `\"\"`, `\"   \"` and `\"0\"`, so an empty field can pass as zero. Convert and validate explicitly, then use `===`.",
      wrong: { language: "javascript", code: `if (field.value == 0) setFree(); // empty field also counts as 0` },
      right: { language: "javascript", code: `const price = field.value.trim() === "" ? null : Number(field.value);\nif (price === 0) setFree();` },
    },
  ],

  bestPractices: [
    "Use `===` and `!==` by default and enforce it with ESLint's `eqeqeq` rule.",
    "Allow `value == null` (or use `??`/`?.`) as the single idiomatic loose check for null-or-undefined, and keep it consistent across the codebase.",
    "Use `Number.isNaN` and `includes` for NaN; use `Object.is` when `-0` versus `0` matters (e.g. signed rounding, change detection).",
    "Compare objects by stable keys (ids) or a well-tested deep-equality function, not with `===` against a new literal.",
    "Update state immutably so identity checks reliably detect changes.",
  ],

  interview: [
    {
      question: "What is the difference between == and ===?",
      answer: "`===` compares without type conversion: different types are never equal. `==` converts operands when types differ (strings and booleans toward numbers, objects to primitives via ToPrimitive, `null` equal only to `undefined`) and then compares. Use `===` unless you deliberately want `== null`.",
      level: "beginner",
    },
    {
      question: "Why is [] == ![] true?",
      answer: "`![]` is `false` because arrays are truthy. Comparing an object with a boolean converts the boolean to `0`; then the array is converted with ToPrimitive to `\"\"`; then the string is converted to `0`. `0 == 0` is true.",
      level: "intermediate",
    },
    {
      question: "How does Object.is differ from ===?",
      answer: "Only in two cases: `Object.is(NaN, NaN)` is `true` (=== gives false) and `Object.is(0, -0)` is `false` (=== gives true). It implements the SameValue algorithm; React uses it to compare state and dependencies.",
      level: "intermediate",
    },
    {
      question: "How would you compare two objects for equality?",
      answer: "`===` only checks identity. For structural equality, compare relevant fields or write/use a deep-equality function that recursively compares own keys and values, handling arrays vs objects, NaN, and ideally cycles, dates, maps and sets. In tests use `toEqual`/`assert.deepStrictEqual`; in Node.js `util.isDeepStrictEqual`. `JSON.stringify` comparison is fragile because it depends on key order and drops some values.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "eq-ex-is-nil",
      title: "Detect null or undefined",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `isNil(value)` that returns `true` only for `null` and `undefined`, and `false` for every other value including `0`, `\"\"`, `false` and `NaN`.",
      requirements: ["Return true for null and undefined", "Return false for all other falsy values"],
      input: "isNil(undefined)",
      expectedOutput: "true",
      starter: `function isNil(value) {
  return value === null;
}
`,
      hints: [
        "There are two values to detect. You can test both with `===`.",
        "Or use the idiom `value == null`, which is true exactly for null and undefined.",
      ],
      tests: [
        { description: "null", call: "isNil(null)", expected: true },
        { description: "undefined", call: "isNil(undefined)", expected: true },
        { description: "zero is not nil", call: "isNil(0)", expected: false },
        { description: "other falsy values", call: `[isNil(""), isNil(false), isNil(NaN)]`, expected: [false, false, false], hidden: true },
      ],
      solution: `function isNil(value) {
  return value == null;
}`,
      explanation: "Loose equality makes `null` and `undefined` equal to each other and to nothing else, so `value == null` is precise. `value === null || value === undefined` is the equivalent strict version.",
    },
    {
      kind: "code",
      id: "eq-ex-count",
      title: "Count occurrences with SameValueZero",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `countOccurrences(list, value)` that counts how many elements of `list` equal `value` using **SameValueZero** semantics: no type conversion, `NaN` matches `NaN`, and `0` matches `-0`.",
      requirements: ["No type coercion (1 does not match \"1\")", "NaN matches NaN", "0 matches -0"],
      input: `countOccurrences([1, "1", 1], 1)`,
      expectedOutput: "2",
      starter: `function countOccurrences(list, value) {
  return list.filter((item) => item == value).length;
}
`,
      hints: [
        "`==` coerces and never matches NaN. Start from `===`.",
        "Add the NaN case: `item === value || (Number.isNaN(item) && Number.isNaN(value))`. Alternatively, `[value].includes(item)` uses SameValueZero for you.",
      ],
      tests: [
        { description: "no coercion", call: `countOccurrences([1, "1", 1], 1)`, expected: 2 },
        { description: "finds NaN", call: `countOccurrences([NaN, 1, NaN], NaN)`, expected: 2 },
        { description: "0 matches -0", call: `countOccurrences([0, -0, 1], 0)`, expected: 2 },
        { description: "empty list", call: `countOccurrences([], 1)`, expected: 0, hidden: true },
        { description: "null does not match undefined", call: `countOccurrences([null, undefined, null], null)`, expected: 2, hidden: true },
      ],
      solution: `function countOccurrences(list, value) {
  const sameValueZero = (a, b) => a === b || (Number.isNaN(a) && Number.isNaN(b));
  return list.filter((item) => sameValueZero(item, value)).length;
}`,
      explanation: "SameValueZero is `===` plus 'NaN equals NaN'. `===` already treats `0` and `-0` as equal and never coerces, so only the NaN case needs special handling. This mirrors exactly what `includes`, `Map` and `Set` do internally.",
    },
    {
      kind: "code",
      id: "eq-ex-deep-equal",
      title: "Write a deep equality function",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `deepEqual(a, b)` that compares **structurally**. Primitives are compared with `Object.is`. Arrays are equal if they have the same length and deeply equal elements. Plain objects are equal if they have the same set of own keys with deeply equal values. An array is never equal to a non-array object, and `null` is never equal to an object.",
      requirements: ["Primitives via Object.is", "Recurse into arrays and plain objects", "Same key sets required", "Arrays and objects are never equal to each other"],
      input: "deepEqual({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })",
      expectedOutput: "true",
      starter: `function deepEqual(a, b) {
  return a === b;
}
`,
      hints: [
        "Start with `if (Object.is(a, b)) return true;`, then return false unless both are non-null objects.",
        "Return false if `Array.isArray(a) !== Array.isArray(b)`, or if the number of keys differs.",
        "Finally check every key of `a` exists in `b` (`Object.hasOwn`) and that the values are `deepEqual` recursively.",
      ],
      tests: [
        { description: "nested structures", call: "deepEqual({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })", expected: true },
        { description: "no type coercion", call: `deepEqual({ a: 1 }, { a: "1" })`, expected: false },
        { description: "array vs object", call: "deepEqual([1, 2], { 0: 1, 1: 2 })", expected: false },
        { description: "NaN equals NaN", call: "deepEqual([NaN], [NaN])", expected: true },
        { description: "different key sets with undefined values", call: "deepEqual({ a: undefined }, { b: undefined })", expected: false, hidden: true },
        { description: "null vs object and extra keys", call: "[deepEqual(null, {}), deepEqual({ a: 1 }, { a: 1, b: 2 }), deepEqual([], [])]", expected: [false, false, true], hidden: true },
      ],
      solution: `function deepEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) {
    return false;
  }
  if (Array.isArray(a) !== Array.isArray(b)) return false;

  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;

  return keysA.every((key) => Object.hasOwn(b, key) && deepEqual(a[key], b[key]));
}`,
      explanation: "Identity (or equal primitives) short-circuits immediately. Non-objects that are not `Object.is`-equal can never be deeply equal. For objects, equal key counts plus 'every key of `a` exists in `b` with a deeply equal value' proves the key sets match, which catches the `{ a: undefined }` vs `{ b: undefined }` case that a value-only check would miss. Production versions also handle cycles, `Date`, `Map`, `Set` and prototypes.",
    },
  ],

  quiz: [
    {
      id: "eq-q-basic",
      format: "multiple",
      category: "output",
      difficulty: "medium",
      prompt: "Which expressions evaluate to `true`? (Select all that apply)",
      options: ["`null == 0`", "`null == undefined`", "`\"\" == 0`", "`NaN == NaN`", "`\"1\" === 1`"],
      answers: [1, 2],
      optionNotes: ["`null` is loosely equal only to `undefined`.", null, null, "NaN is never equal to itself with == or ===.", "Strict equality never converts types."],
      explanation: "`null == undefined` is a special rule, and `\"\" == 0` converts the empty string to 0. The rest are false.",
    },
    {
      id: "eq-q-object-is",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `console.log(Object.is(0, -0), 0 === -0)` print?",
      options: ["true true", "false true", "true false", "false false"],
      answer: 1,
      optionNotes: ["Object.is distinguishes signed zeros.", null, "It is the other way round.", "`===` treats +0 and -0 as equal."],
      explanation: "SameValue (`Object.is`) distinguishes `+0` and `-0`; strict equality treats them as equal.",
    },
    {
      id: "eq-q-includes",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`[NaN].includes(NaN)` and `[NaN].indexOf(NaN) !== -1` both evaluate to `true`.",
      answer: false,
      explanation: "`includes` uses SameValueZero and finds NaN; `indexOf` uses strict equality, so it returns -1 and the second expression is false.",
    },
    {
      id: "eq-q-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "This function is supposed to return `\"empty\"` only when the user leaves the field blank, but it also returns `\"empty\"` for the input `\"0\"`. Why?",
      code: { language: "javascript", code: `function check(input) {\n  if (input == 0) return "empty";\n  return "has value";\n}` },
      options: ["`\"0\" == 0` is true because the string is converted to a number", "`\"0\"` is falsy", "`==` compares string lengths", "`0` is converted to `\"\"`"],
      answer: 0,
      optionNotes: [null, "`\"0\"` is truthy; the issue is the conversion done by `==`.", "There is no length comparison.", "The string is converted to a number, not the other way round."],
      explanation: "With a number and a string, `==` converts the string with ToNumber: both `\"\"` and `\"0\"` become 0. Check `input.trim() === \"\"` instead.",
    },
    {
      id: "eq-q-null-idiom",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the idiom that is true for exactly `null` and `undefined`: `value ___ null` (type the operator).",
      accepted: ["=="],
      explanation: "`value == null` is true only for `null` and `undefined` because those two are loosely equal to each other and to nothing else.",
    },
    {
      id: "eq-q-switch",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "`const code = \"404\";` is passed to `switch (code) { case 404: … }`. Does the case match?",
      options: ["Yes, switch uses == so \"404\" is converted", "No, switch compares with strict equality", "Yes, but only in sloppy mode", "It throws a TypeError"],
      answer: 1,
      optionNotes: ["`switch` does not use loose equality.", null, "Strict mode does not change switch comparison.", "No error is thrown; the case simply does not match."],
      explanation: "`switch` uses IsStrictlyEqual, so a string never matches a numeric case. Convert first: `switch (Number(code))`.",
    },
  ],

  recap: [
    "`===` compares type and value with no conversion; use it by default.",
    "`==` converts toward numbers (strings and booleans), converts objects with ToPrimitive, and treats `null`/`undefined` as equal only to each other.",
    "`value == null` is the accepted loose idiom for null-or-undefined.",
    "NaN is never `===` to itself; `Object.is`, `includes`, `Map` and `Set` handle it.",
    "`Object.is` distinguishes `0` and `-0`; SameValueZero (collections) does not.",
    "Objects are equal only by identity; structural comparison needs a deep-equal helper.",
  ],

  flashcards: [
    { id: "eq-fc-strict", kind: "definition", front: "What does `===` check?", back: "Same type and same value, without conversion (objects: same reference). NaN is unequal to itself; 0 equals -0." },
    { id: "eq-fc-null", kind: "concept", front: "What is `null` loosely equal to?", back: "Only `undefined` (and itself). Not 0, false or \"\"." },
    { id: "eq-fc-objectis", kind: "syntax", front: "`Object.is(NaN, NaN)` and `Object.is(0, -0)`?", back: "`true` and `false`." },
    { id: "eq-fc-svz", kind: "concept", front: "Which APIs use SameValueZero?", back: "`Array.prototype.includes`, `Map` keys, `Set` values (NaN equals NaN, 0 equals -0)." },
    { id: "eq-fc-bool", kind: "mistake", front: "Why is `\"2\" == true` false?", back: "The boolean is converted to 1 first, then \"2\" becomes 2, and 2 != 1." },
  ],

  references: [
    { label: "MDN: Equality comparisons and sameness", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Equality_comparisons_and_sameness" },
    { label: "MDN: Object.is()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/is" },
    { label: "ECMAScript: IsLooselyEqual", url: "https://tc39.es/ecma262/#sec-islooselyequal" },
  ],
};

export default equality;
