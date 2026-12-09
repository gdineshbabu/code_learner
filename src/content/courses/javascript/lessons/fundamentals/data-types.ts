import type { Lesson } from "@/types/content";

const dataTypes: Lesson = {
  slug: "data-types",
  title: "Data Types, typeof, and Primitive vs Reference Values",
  level: "beginner",
  minutes: 30,
  summary: "Learn JavaScript's seven primitive types and objects, inspect them with typeof, and understand why primitives are copied while objects are shared by reference.",
  objectives: [
    "List the seven primitive types and explain what counts as an object",
    "Use typeof correctly, including its null and function quirks",
    "Predict what happens when primitives and objects are copied, compared and passed to functions",
    "Explain why primitives are immutable and how methods like \"abc\".toUpperCase() still work",
  ],
  keyConcepts: ["Primitive types", "Objects", "typeof", "Copy by value", "Reference (sharing)", "Identity comparison", "Immutability", "Autoboxing", "structuredClone"],

  what: `Every value in JavaScript has a **type**. There are exactly eight:

- Seven **primitive** types: \`number\`, \`string\`, \`boolean\`, \`undefined\`, \`null\`, \`bigint\` and \`symbol\`.
- One **object** type, which covers plain objects, arrays, functions, dates, maps, sets, class instances and everything else that is not a primitive.

Primitives are simple, immutable values. Objects are mutable collections of properties that live on the heap and are accessed **through references**. JavaScript is *dynamically typed*: variables do not have types, values do, and the same variable can hold a string now and a number later.`,

  why: `The primitive/object split explains a large share of real bugs:

- A function that "accidentally modified my array" received a **reference** to the caller's array, not a copy.
- \`{ id: 1 } === { id: 1 }\` is \`false\`, which surprises people writing cache lookups, React dependency arrays or tests.
- \`typeof null === "object"\` breaks naive type checks in input validation.

Knowing which values are copied and which are shared lets you decide when to clone, when identity comparison is enough, and how to keep state predictable in UI frameworks that rely on reference changes to detect updates.`,

  how: `**Primitives** are stored as the value itself (conceptually; engines may store small integers inline and strings on the heap, but the *semantics* are value semantics). Assigning a primitive to another variable copies the value. Primitives cannot be changed in place: every string or number operation produces a new value.

**Objects** are allocated on the heap. A variable holding an object stores a **reference** (an address-like handle). Assigning or passing the object copies the reference, so both names point to the **same** object. Comparing objects with \`===\` compares references (identity), not contents.

When you access a property on a primitive (\`"abc".length\`), the engine temporarily wraps it in its wrapper object (\`String\`, \`Number\`, \`Boolean\`, \`BigInt\`, \`Symbol\`) to look up the method on the prototype. This is called **autoboxing**, and the wrapper is discarded immediately.`,

  subtopics: [
    {
      title: "The seven primitive types",
      body: `| Type | Examples | Notes |
|---|---|---|
| \`number\` | \`42\`, \`3.14\`, \`-0\`, \`NaN\`, \`Infinity\` | 64-bit IEEE 754 floating point. Integers are exact only up to \`Number.MAX_SAFE_INTEGER\` (2^53 − 1). |
| \`bigint\` | \`10n\`, \`2n ** 64n\` | Arbitrary-precision integers (ES2020). Cannot be mixed with \`number\` in arithmetic without explicit conversion. |
| \`string\` | \`"hi"\`, \`'hi'\`, template literals | Immutable sequence of UTF-16 code units. |
| \`boolean\` | \`true\`, \`false\` | |
| \`undefined\` | \`undefined\` | "No value assigned yet": missing variables, parameters, properties. |
| \`null\` | \`null\` | "Intentionally empty": set by the programmer. |
| \`symbol\` | \`Symbol("id")\` | Unique identifiers, used for non-colliding property keys and well-known protocols like \`Symbol.iterator\`. |`,
    },
    {
      title: "Objects: everything else",
      body: `Anything that is not a primitive is an object: \`{}\`, \`[]\`, functions, \`Date\`, \`Map\`, \`Set\`, \`RegExp\`, \`Error\`, class instances, typed arrays. Arrays are objects with numeric keys and a special \`length\`; functions are *callable* objects that can even have their own properties.

Objects are **mutable** by default and are compared by **identity**. Two objects with identical contents are still two different objects.`,
    },
    {
      title: "The typeof operator",
      body: `\`typeof\` returns a string naming the type of a value:

| Expression | Result |
|---|---|
| \`typeof 1\` / \`typeof NaN\` | \`"number"\` |
| \`typeof 1n\` | \`"bigint"\` |
| \`typeof "a"\` | \`"string"\` |
| \`typeof true\` | \`"boolean"\` |
| \`typeof undefined\` | \`"undefined"\` |
| \`typeof Symbol()\` | \`"symbol"\` |
| \`typeof {}\` / \`typeof []\` | \`"object"\` |
| \`typeof null\` | \`"object"\` (historical bug) |
| \`typeof function () {}\` | \`"function"\` |
| \`typeof notDeclared\` | \`"undefined"\` (no ReferenceError) |

Use \`Array.isArray(x)\` for arrays, \`x === null\` for null, and \`instanceof\` or \`Object.prototype.toString.call(x)\` for specific built-ins.

> [!WARNING]
> \`typeof\` of a \`let\`/\`const\` variable that is still in its Temporal Dead Zone *does* throw a \`ReferenceError\`. Only names that are not declared at all are safe.`,
    },
    {
      title: "Primitive vs reference: copying and passing",
      body: `Assigning a primitive copies the value; the two variables are independent afterwards. Assigning an object copies the **reference**; both variables now point at one object, so a change through either name is visible through the other.

Function arguments follow exactly the same rule. JavaScript is always **pass-by-value**, but for objects the value being passed *is a reference*. This is often called **call by sharing**: a function can mutate the caller's object, but reassigning its parameter never affects the caller's variable.`,
      code: {
        language: "javascript",
        code: `function addTag(list) { list.push("new"); }   // mutates caller's array
function replace(list) { list = ["other"]; }    // only rebinds the local parameter

const tags = ["a"];
addTag(tags);   // tags is now ["a", "new"]
replace(tags);  // tags is still ["a", "new"]`,
      },
    },
    {
      title: "Immutability of primitives and autoboxing",
      body: `String methods never modify the original string: \`s.toUpperCase()\` returns a new string, and \`s[0] = "X"\` has no effect. The same is true for every primitive.

Primitives have no properties of their own, yet \`"abc".length\` works. The engine performs **autoboxing**: it creates a temporary \`String\` wrapper object, reads the property from \`String.prototype\`, and discards the wrapper. Writing a property to a primitive therefore has no lasting effect (and throws a \`TypeError\` in strict mode).

Never create wrappers yourself with \`new String("x")\` or \`new Number(1)\`: they are objects, so \`typeof\` returns \`"object"\`, they are always truthy (even \`new Boolean(false)\`), and they compare by identity.`,
    },
  ],

  syntax: {
    body: "Literal syntax for each type, plus the standard ways to check them.",
    code: {
      language: "javascript",
      code: `const n = 42;            // number
const big = 9007199254740993n; // bigint (beyond MAX_SAFE_INTEGER)
const s = "text";        // string
const ok = false;        // boolean
let nothing;             // undefined
const empty = null;      // null
const id = Symbol("id"); // symbol
const obj = { id: 1 };   // object
const list = [1, 2, 3];  // object (array)

typeof n;                // "number"
Array.isArray(list);     // true
empty === null;          // true: the reliable null check`,
    },
  },

  examples: [
    {
      id: "dt-typeof-table",
      title: "typeof for every kind of value",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const samples = {
  number: 42,
  string: "hi",
  boolean: true,
  undefined: undefined,
  null: null,
  bigint: 10n,
  symbol: Symbol("id"),
  object: { a: 1 },
  array: [1, 2],
  function: function greet() {},
};

for (const [label, value] of Object.entries(samples)) {
  console.log(label + " -> " + typeof value);
}
console.log("undeclared -> " + typeof notDeclaredAnywhere);
console.log("Array.isArray([1, 2]) -> " + Array.isArray([1, 2]));`,
      expectedOutput: `number -> number
string -> string
boolean -> boolean
undefined -> undefined
null -> object
bigint -> bigint
symbol -> symbol
object -> object
array -> object
function -> function
undeclared -> undefined
Array.isArray([1, 2]) -> true`,
      explanation: "Note the two surprises: `typeof null` is `\"object\"` and arrays are `\"object\"` too. Functions get their own `\"function\"` result even though they are objects. `typeof` on an undeclared name is safe and returns `\"undefined\"`.",
    },
    {
      id: "dt-copy",
      title: "Copying primitives vs copying references",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `let a = 10;
let b = a;   // copies the number
b = 20;
console.log(a, b);

const original = { count: 1 };
const alias = original; // copies the reference, not the object
alias.count = 2;
console.log(original.count, alias === original);`,
      expectedOutput: `10 20
2 true`,
      explanation: "Changing `b` does not affect `a`, because each holds its own copy of a primitive. `alias` and `original` hold references to the *same* object, so mutating through one name is visible through the other, and `===` confirms they are identical.",
    },
    {
      id: "dt-identity",
      title: "Objects compare by identity, primitives by value",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `console.log({ id: 1 } === { id: 1 }); // two different objects
console.log([1, 2] === [1, 2]);       // two different arrays

const p = { id: 1 };
const q = p;
console.log(p === q);                 // same object

console.log("abc" === "abc");         // primitives: compared by value
console.log(10n === 10n);

// Comparing contents requires your own logic (or a library)
console.log(JSON.stringify({ id: 1 }) === JSON.stringify({ id: 1 }));`,
      expectedOutput: `false
false
true
true
true
true`,
      explanation: "Object literals create a new object every time they are evaluated, so two literals are never `===`. Primitives with the same value are always equal. `JSON.stringify` comparison works for simple data but depends on key order and drops `undefined`, functions and symbols, so production code uses a proper deep-equal helper.",
    },
    {
      id: "dt-sharing",
      title: "Call by sharing: mutate vs reassign a parameter",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function rename(user) {
  user.name = "Grace";        // mutates the caller's object
}

function replace(user) {
  user = { name: "Linus" };   // rebinds the local parameter only
}

const person = { name: "Ada" };
rename(person);
console.log(person.name);
replace(person);
console.log(person.name);`,
      expectedOutput: `Grace
Grace`,
      explanation: "The parameter `user` receives a copy of the reference. Mutating through it changes the shared object. Assigning a new object to `user` only changes the local parameter; the caller's `person` still points to the original object.",
    },
    {
      id: "dt-autobox",
      title: "Immutable primitives and autoboxing",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const word = "hello";
console.log(word.toUpperCase(), word.length); // autoboxing gives access to String.prototype
console.log(word);                             // the original string is unchanged

function tryToAddProperty() {
  "use strict";
  try {
    word.extra = 42; // a primitive cannot hold properties
  } catch (error) {
    console.log(error.name);
  }
}
tryToAddProperty();

const boxed = new Boolean(false); // a wrapper OBJECT: avoid
console.log(typeof boxed, boxed ? "truthy" : "falsy");`,
      expectedOutput: `HELLO 5
hello
TypeError
object truthy`,
      explanation: "`toUpperCase()` returns a new string; `word` stays `\"hello\"`. In strict mode, writing a property to a primitive throws a `TypeError` (in sloppy mode the write is silently lost). Wrapper objects created with `new` are real objects, so even `new Boolean(false)` is truthy, which is why you should never construct them yourself.",
    },
    {
      id: "dt-real-world-clone",
      title: "Real-world: shallow vs deep copies of state",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const original = { user: "ada", tags: ["admin"], createdAt: new Date(0) };

const shallow = { ...original };         // copies top-level properties only
const deep = structuredClone(original);  // copies nested objects too

shallow.tags.push("editor"); // shallow.tags IS original.tags

console.log(original.tags);
console.log(deep.tags);
console.log(shallow.tags === original.tags, deep.tags === original.tags);
console.log(deep.createdAt instanceof Date);`,
      expectedOutput: `[ 'admin', 'editor' ]
[ 'admin' ]
true false
true`,
      explanation: "Spread syntax creates a new outer object but copies nested *references*, so nested arrays are still shared. `structuredClone` (available in browsers and Node.js 17+) performs a deep copy and preserves types such as `Date`, `Map` and `Set`. It cannot clone functions or DOM nodes. Use deep copies at trust boundaries, for example before handing state to code that might mutate it.",
    },
  ],

  visualization: {
    id: "js-reference-vs-value",
    caption: "Assign primitives and objects to new variables and watch the memory diagram: primitives get their own copy, while object variables point at the same heap object. Mutate through one variable and see the other change.",
  },

  internals: `### How engines represent values

V8 uses **tagged values**. Small integers (*Smis*, 31 or 32 bits depending on the platform) are stored directly inside the value word. Everything else, including doubles that are not small integers, strings, and all objects, is a **pointer to the heap**. So "primitives live on the stack" is a simplification: the important guarantee is *value semantics*, which holds because primitives are immutable. Sharing an immutable string between two variables is indistinguishable from copying it.

### Strings

Strings are immutable, so engines can share them freely, intern identical literals, and represent concatenation results lazily as *rope* (cons) strings that are flattened later.

### Objects and identity

An object reference is effectively a pointer. \`===\` on objects compares those pointers, which is why identity checks are O(1) and why frameworks such as React compare state by reference (\`Object.is\`) to detect changes cheaply.

### The typeof null bug

In the first implementation of JavaScript (1995), values carried a type tag in their low bits, and the tag for objects was 0. \`null\` was represented as the NULL pointer (all zeros), so its tag read as "object". A proposal to fix it was rejected in 2013 because it would break existing websites, so \`typeof null === "object"\` is now permanent.`,

  mistakes: [
    {
      title: "Using typeof to check for null or arrays",
      explanation: "`typeof null` and `typeof []` are both `\"object\"`. A check like `typeof value === \"object\"` lets `null` through, and then `value.prop` throws.",
      wrong: { language: "javascript", code: `function getId(value) {\n  if (typeof value === "object") {\n    return value.id; // TypeError when value is null\n  }\n}` },
      right: { language: "javascript", code: `function getId(value) {\n  if (typeof value === "object" && value !== null && !Array.isArray(value)) {\n    return value.id;\n  }\n}` },
    },
    {
      title: "Accidentally mutating a caller's object",
      explanation: "Functions receive references to objects, so sorting or modifying an argument in place changes the caller's data. `Array.prototype.sort` and `reverse` mutate; ES2023 added non-mutating `toSorted` and `toReversed`.",
      wrong: { language: "javascript", code: `function topScores(scores) {\n  return scores.sort((a, b) => b - a).slice(0, 3); // reorders the caller's array\n}` },
      right: { language: "javascript", code: `function topScores(scores) {\n  return scores.toSorted((a, b) => b - a).slice(0, 3); // or [...scores].sort(...)\n}` },
    },
    {
      title: "Expecting a spread copy to be deep",
      explanation: "`{ ...obj }` and `[...arr]` copy only one level. Nested objects remain shared. Use `structuredClone` or copy each level you intend to change.",
      wrong: { language: "javascript", code: `const next = { ...state };\nnext.user.name = "Grace"; // also changes state.user.name` },
      right: { language: "javascript", code: `const next = { ...state, user: { ...state.user, name: "Grace" } };` },
    },
  ],

  bestPractices: [
    "Check `null` explicitly (`value === null`) and arrays with `Array.isArray`; reserve `typeof` for primitives and functions.",
    "Treat function arguments as read-only: return new objects/arrays instead of mutating inputs.",
    "Prefer non-mutating array methods (`map`, `filter`, `toSorted`, `toSpliced`, `with`) when data is shared.",
    "Use `structuredClone` for deep copies of plain data; avoid `JSON.parse(JSON.stringify(x))`, which loses dates, `undefined`, `Map`, `Set` and `BigInt` support.",
    "Use `null` for 'intentionally empty' and let `undefined` mean 'not set', consistently across your codebase and API.",
  ],

  interview: [
    {
      question: "What are the primitive types in JavaScript?",
      answer: "`number`, `string`, `boolean`, `undefined`, `null`, `bigint` and `symbol`. Everything else (including arrays and functions) is an object. Primitives are immutable and compared by value; objects are mutable and compared by reference.",
      level: "beginner",
    },
    {
      question: "Why does typeof null return \"object\"?",
      answer: "It is a bug from the first implementation, where values had a type tag and the object tag was 0; `null` was the null pointer, so it read as an object. Fixing it would break the web, so it stays. Use `value === null` to detect null.",
      level: "beginner",
    },
    {
      question: "Is JavaScript pass-by-value or pass-by-reference?",
      answer: "Always pass-by-value. For objects, the value passed is a reference, sometimes called *call by sharing*. The function can mutate the shared object, but reassigning the parameter does not affect the caller's variable, which would be possible with true pass-by-reference.",
      level: "intermediate",
    },
    {
      question: "How does \"hello\".toUpperCase() work if primitives have no methods?",
      answer: "Property access on a primitive triggers autoboxing: the engine conceptually wraps the value in a `String` object (ToObject), looks up `toUpperCase` on `String.prototype`, calls it with the primitive as `this`, and discards the wrapper. Engines optimise this so no wrapper is actually allocated in most cases.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "dt-ex-is-primitive",
      title: "isPrimitive",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `isPrimitive(value)` that returns `true` for any primitive (including `null` and `undefined`) and `false` for objects, arrays and functions.",
      requirements: ["Handle all seven primitive types", "Treat `null` as a primitive", "Treat functions as non-primitive"],
      input: "isPrimitive(null)",
      expectedOutput: "true",
      starter: `function isPrimitive(value) {
  return typeof value !== "object";
}
`,
      hints: [
        "The starter fails for two values: one primitive whose `typeof` is \"object\", and one object whose `typeof` is not \"object\".",
        "Return `value === null || (typeof value !== \"object\" && typeof value !== \"function\")`.",
      ],
      tests: [
        { description: "number is primitive", call: "isPrimitive(42)", expected: true },
        { description: "null is primitive", call: "isPrimitive(null)", expected: true },
        { description: "array is not primitive", call: "isPrimitive([1])", expected: false },
        { description: "function is not primitive", call: "isPrimitive(() => 1)", expected: false },
        { description: "symbol and bigint are primitive", call: "isPrimitive(Symbol('x')) && isPrimitive(5n)", expected: true, hidden: true },
        { description: "wrapper object is not primitive", call: "isPrimitive(new String('x'))", expected: false, hidden: true },
      ],
      solution: `function isPrimitive(value) {
  return value === null || (typeof value !== "object" && typeof value !== "function");
}`,
      explanation: "`typeof` reports `\"object\"` for `null` (a primitive) and `\"function\"` for functions (objects). Handling those two cases explicitly gives a correct check. An equivalent trick is `Object(value) !== value`, because `Object()` returns objects unchanged but wraps primitives.",
    },
    {
      kind: "code",
      id: "dt-ex-precise-type",
      title: "A more precise typeof",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `preciseType(value)` that returns a lowercase type name. It should return `\"null\"` for null, `\"array\"` for arrays, `\"date\"`, `\"regexp\"`, `\"map\"`, `\"set\"` for those built-ins, and otherwise the result of `typeof` (e.g. `\"number\"`, `\"object\"`, `\"function\"`).",
      requirements: ["Distinguish null, arrays and common built-ins", "Fall back to typeof for everything else", "Return lowercase strings"],
      input: "preciseType([])",
      expectedOutput: `"array"`,
      starter: `function preciseType(value) {
  return typeof value;
}
`,
      hints: [
        "`Object.prototype.toString.call(value)` returns strings like `\"[object Array]\"` or `\"[object Date]\"`.",
        "Slice out the middle part with `.slice(8, -1)`, lowercase it, and return it for the built-ins you care about; otherwise return `typeof value`.",
      ],
      tests: [
        { description: "null", call: "preciseType(null)", expected: "null" },
        { description: "array", call: "preciseType([1, 2])", expected: "array" },
        { description: "date", call: "preciseType(new Date(0))", expected: "date" },
        { description: "plain object stays object", call: "preciseType({})", expected: "object" },
        { description: "number stays number", call: "preciseType(3)", expected: "number" },
        { description: "map, set and regexp", call: "[preciseType(new Map()), preciseType(new Set()), preciseType(/a/)]", expected: ["map", "set", "regexp"], hidden: true },
        { description: "function stays function", call: "preciseType(function () {})", expected: "function", hidden: true },
      ],
      solution: `function preciseType(value) {
  if (value === null) return "null";
  const tag = Object.prototype.toString.call(value).slice(8, -1).toLowerCase();
  const special = ["array", "date", "regexp", "map", "set"];
  return special.includes(tag) ? tag : typeof value;
}`,
      explanation: "`Object.prototype.toString` reads an internal tag (or `Symbol.toStringTag`) that identifies built-in object kinds, which `typeof` cannot do. Restricting the result to a known list avoids surprising values like `\"asyncfunction\"` and keeps `typeof` behaviour for everything else.",
    },
    {
      kind: "code",
      id: "dt-ex-copy-user",
      title: "Copy a user safely",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `copyUser(user)` that returns a copy of `user` (shape `{ name, tags: string[], address: { city } }`) such that changing the copy's `tags` array or `address` object never affects the original.",
      requirements: ["Return a new top-level object", "Copy the `tags` array", "Copy the `address` object"],
      input: `copyUser({ name: "Ada", tags: ["admin"], address: { city: "London" } })`,
      expectedOutput: "An equal but independent object",
      starter: `function copyUser(user) {
  return { ...user };
}
`,
      hints: [
        "The spread copy is shallow: `copy.tags === user.tags` is still true.",
        "Copy each nested level explicitly: `{ ...user, tags: [...user.tags], address: { ...user.address } }`, or use `structuredClone(user)`.",
      ],
      tests: [
        { description: "copy has equal contents", call: `copyUser({ name: "Ada", tags: ["admin"], address: { city: "London" } })`, expected: { name: "Ada", tags: ["admin"], address: { city: "London" } } },
        { description: "tags are independent", call: `(() => { const u = { name: "A", tags: ["x"], address: { city: "C" } }; copyUser(u).tags.push("y"); return u.tags; })()`, expected: ["x"] },
        { description: "address is independent", call: `(() => { const u = { name: "A", tags: [], address: { city: "C" } }; copyUser(u).address.city = "D"; return u.address.city; })()`, expected: "C", hidden: true },
      ],
      solution: `function copyUser(user) {
  return {
    ...user,
    tags: [...user.tags],
    address: { ...user.address },
  };
}`,
      explanation: "Each nested object or array you want to change independently needs its own copy. This explicit version documents exactly which levels are copied; `structuredClone(user)` would also pass and is convenient for arbitrarily deep plain data.",
    },
  ],

  quiz: [
    {
      id: "dt-q-typeof-null",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does `typeof null` return?",
      options: ["\"null\"", "\"undefined\"", "\"object\"", "It throws a TypeError"],
      answer: 2,
      optionNotes: ["There is no \"null\" result from typeof.", "That is `typeof undefined`.", null, "`typeof` never throws for null."],
      explanation: "`typeof null` returns `\"object\"` due to a historical bug that cannot be fixed without breaking the web. Use `value === null` instead.",
    },
    {
      id: "dt-q-count",
      format: "text",
      category: "concept",
      difficulty: "easy",
      prompt: "How many primitive types does JavaScript have? (Answer with a number.)",
      accepted: ["7", "seven"],
      explanation: "Seven: number, string, boolean, undefined, null, bigint and symbol. Objects are the eighth, non-primitive type.",
    },
    {
      id: "dt-q-sharing",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this log?",
      code: { language: "javascript", code: `const a = [1, 2];\nconst b = a;\nb.push(3);\nconst c = [...a];\nc.push(4);\nconsole.log(a.length, b.length, c.length);` },
      options: ["2 3 4", "3 3 4", "4 4 4", "2 2 3"],
      answer: 1,
      optionNotes: ["`b` is the same array as `a`, so pushing to `b` also grows `a`.", null, "`c` is a copy, so pushing to it does not affect `a`.", "`b.push(3)` mutates the shared array."],
      explanation: "`a` and `b` reference one array, now `[1, 2, 3]`. `c` is a new array copied from it, then grows to four elements.",
    },
    {
      id: "dt-q-equal",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`{ a: 1 } === { a: 1 }` evaluates to `true`.",
      answer: false,
      explanation: "Each object literal creates a distinct object. `===` compares object identity, so two separate objects are never strictly equal, regardless of contents.",
    },
    {
      id: "dt-q-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A user reports that after calling `getSortedNames(team)`, the team list in the UI changed order. What is the bug?",
      code: { language: "javascript", code: `function getSortedNames(team) {\n  return team.members.sort().map((m) => m.toUpperCase());\n}` },
      options: ["`map` mutates the array", "`sort` sorts the caller's `members` array in place", "`toUpperCase` changes the original strings", "Nothing; arrays are copied when passed to functions"],
      answer: 1,
      optionNotes: ["`map` returns a new array.", null, "Strings are immutable; `toUpperCase` returns new strings.", "Arrays are passed as references, not copied."],
      explanation: "`sort` mutates the array it is called on, and `team.members` is the caller's array. Use `team.members.toSorted()` or `[...team.members].sort()`.",
    },
    {
      id: "dt-q-which-objects",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these values are objects (not primitives)? (Select all that apply)",
      options: ["`[]`", "`null`", "`function () {}`", "`10n`", "`new Date()`"],
      answers: [0, 2, 4],
      optionNotes: [null, "`null` is a primitive despite `typeof null === \"object\"`.", null, "BigInt values are primitives.", null],
      explanation: "Arrays, functions and dates are objects. `null` and `10n` are primitives.",
    },
  ],

  recap: [
    "Seven primitives (number, string, boolean, undefined, null, bigint, symbol) plus objects.",
    "`typeof` quirks: `null` → \"object\", arrays → \"object\", functions → \"function\", undeclared → \"undefined\".",
    "Primitives are immutable and copied by value; objects are shared through references.",
    "`===` on objects compares identity; two objects with the same contents are not equal.",
    "Functions receive copies of references (call by sharing): they can mutate your objects but cannot rebind your variables.",
    "Spread copies are shallow; use `structuredClone` or level-by-level copies for nested data.",
  ],

  flashcards: [
    { id: "dt-fc-primitives", kind: "definition", front: "List the 7 primitive types.", back: "number, string, boolean, undefined, null, bigint, symbol." },
    { id: "dt-fc-typeof-null", kind: "mistake", front: "`typeof null`?", back: "`\"object\"`: a permanent historical bug. Check with `value === null`." },
    { id: "dt-fc-sharing", kind: "concept", front: "What does 'call by sharing' mean?", back: "Arguments are passed by value, and for objects that value is a reference: the callee can mutate the object but not rebind the caller's variable." },
    { id: "dt-fc-autobox", kind: "concept", front: "What is autoboxing?", back: "Temporarily wrapping a primitive in its wrapper object (e.g. `String`) so property and method lookups work." },
    { id: "dt-fc-clone", kind: "syntax", front: "How do you deep-copy plain data in modern JS?", back: "`structuredClone(value)` (browsers and Node.js 17+)." },
  ],

  references: [
    { label: "MDN: JavaScript data types and data structures", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Data_structures" },
    { label: "MDN: typeof", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/typeof" },
    { label: "MDN: Primitive", url: "https://developer.mozilla.org/en-US/docs/Glossary/Primitive" },
    { label: "MDN: structuredClone()", url: "https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone" },
  ],
};

export default dataTypes;
