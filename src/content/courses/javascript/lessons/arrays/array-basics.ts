import type { Lesson } from "@/types/content";

const arrayBasics: Lesson = {
  slug: "array-basics",
  title: "Array Fundamentals: Creation, Indexing, Iteration and Destructuring",
  level: "beginner",
  minutes: 30,
  summary: "Create arrays correctly, read and write elements by index, understand length and holes, iterate in the right way and unpack values with destructuring.",
  objectives: [
    "Create arrays with literals, Array.of, Array.from and the Array constructor, and avoid the new Array(n) pitfall",
    "Read and write elements by index, including negative indexing with at()",
    "Explain how length relates to indices and what holes (sparse arrays) are",
    "Choose between for, for...of, entries() and forEach for iteration",
    "Use array destructuring for swapping, defaults, skipping and rest elements",
  ],
  keyConcepts: ["Array literal", "Array.from", "Array.of", "Sparse array / holes", "length", "at()", "for...of", "entries()", "forEach", "Array destructuring"],

  what: `An **array** is an ordered list of values. Each value sits at a numeric position called an **index**, starting at \`0\`. Arrays can hold any mix of values (numbers, strings, objects, other arrays) and grow or shrink at runtime.

Under the hood a JavaScript array is a special kind of **object**: its indices are property keys (\`"0"\`, \`"1"\`, …) and it has a magic \`length\` property that the engine keeps in sync. That is why \`typeof []\` is \`"object"\` and why you test for arrays with \`Array.isArray\`.

This lesson covers the four everyday skills: **creating** arrays, **indexing** into them, **iterating** over them, and **destructuring** values out of them.`,

  why: `Almost every program deals with collections: rows from an API, items in a cart, lines in a file, pixels, events. Arrays are the default collection type in JavaScript and JSON.

Getting the basics wrong causes real bugs:

- \`new Array(3)\` creates an array of **holes**, not \`[3]\`, and many methods silently skip holes.
- Reading \`arr[arr.length]\` returns \`undefined\` instead of throwing, so off-by-one errors propagate quietly.
- Choosing \`forEach\` when you need \`break\` or \`await\` leads to loops that cannot be stopped or that do not wait.

Knowing exactly how arrays behave lets you write loops that are correct the first time and data transformations that are easy to review.`,

  how: `An array is an exotic object with two special rules defined by the ECMAScript specification:

1. **Index keys.** A property key that is a canonical numeric string between \`0\` and \`2³² − 2\` is an *array index*. Writing to an index \`>= length\` automatically increases \`length\` to \`index + 1\`.
2. **length is writable.** Setting \`length\` to a smaller number deletes every element at or above the new length. Setting it larger creates **holes**: indices with no property at all.

Engines such as V8 do not actually store arrays as hash maps. They use a compact **elements backing store** (a contiguous buffer) and track the array's *elements kind* (all small integers, all doubles, any values, with or without holes) so element access compiles down to a bounds check plus a memory load. Holes and very sparse arrays push the engine onto slower, dictionary-like representations, which is covered in the *Mutation and Performance* lesson.

Iteration constructs read this structure differently: a classic \`for\` loop reads indices \`0..length-1\`; \`for...of\` uses the array **iterator** (\`arr[Symbol.iterator]()\`) and also visits every index; \`forEach\`, \`map\` and friends **skip holes** because they check \`HasProperty\` before calling your callback.`,

  subtopics: [
    {
      title: "Creating arrays",
      body: `Use an **array literal** \`[]\` almost always. Other creation tools solve specific problems:

| Tool | Result | Use it for |
|---|---|---|
| \`[1, 2, 3]\` | \`[ 1, 2, 3 ]\` | Normal arrays |
| \`Array.of(3)\` | \`[ 3 ]\` | Building from arguments without the single-number trap |
| \`Array.from("abc")\` | \`[ 'a', 'b', 'c' ]\` | Converting iterables or array-likes (\`arguments\`, NodeList, Set, Map, strings) |
| \`Array.from({ length: 3 }, (_, i) => i * 2)\` | \`[ 0, 2, 4 ]\` | Generating arrays from an index |
| \`new Array(3)\` | \`[ <3 empty items> ]\` | Rarely: pre-sizing (creates holes!) |
| \`new Array(3).fill(0)\` | \`[ 0, 0, 0 ]\` | Filled arrays of a primitive |

> [!WARNING]
> \`new Array(n)\` with a **single number** creates \`n\` holes. With any other arguments (\`new Array(1, 2)\` or \`new Array("3")\`) it creates an array of those values. \`Array.of\` exists precisely to remove this inconsistency.`,
      code: {
        language: "javascript",
        code: `const a = new Array(3);      // [ <3 empty items> ]
const b = Array.of(3);       // [ 3 ]
const c = Array.from({ length: 3 }, (_, i) => i + 1); // [ 1, 2, 3 ]
const grid = Array.from({ length: 2 }, () => Array(2).fill(0)); // independent rows`,
      },
    },
    {
      title: "Indexing, at() and length",
      body: `Elements are read with \`arr[i]\`. Indices start at \`0\`, so the last element is \`arr[arr.length - 1]\`. Reading a missing index returns \`undefined\`; it never throws.

\`arr.at(i)\` (ES2022) accepts **negative** indices counted from the end: \`arr.at(-1)\` is the last element. Bracket access does not do this: \`arr[-1]\` looks up a normal property named \`"-1"\`.

\`length\` is always **one more than the highest index**, not the number of stored elements. Assigning to a far index (\`arr[99] = x\`) makes \`length\` 100 and leaves holes in between. Assigning \`arr.length = 0\` truncates the array in place, which also affects every other reference to it.`,
      code: {
        language: "javascript",
        code: `const xs = ["a", "b", "c"];
xs[xs.length - 1]; // 'c'
xs.at(-1);         // 'c'
xs[-1];            // undefined (property "-1" does not exist)
xs[5] = "f";       // length becomes 6, indices 3 and 4 are holes`,
      },
    },
    {
      title: "Sparse arrays and holes",
      body: `A **hole** is an index below \`length\` that has *no property at all*. It is different from an element whose value is \`undefined\`: \`0 in [undefined]\` is \`true\`, while \`0 in [ , ]\` is \`false\`.

Holes are created by \`new Array(n)\`, by elision in literals (\`[1, , 3]\`), by \`delete arr[i]\`, and by writing past the end. Built-ins treat them inconsistently: \`forEach\`, \`map\`, \`filter\`, \`reduce\`, \`some\` and \`every\` **skip** holes; \`for...of\`, spread, \`Array.from\`, \`find\`, \`includes\` and \`join\` treat them as \`undefined\`. Avoid creating holes; use \`fill\` or \`Array.from\` instead.`,
    },
    {
      title: "Iteration: for, for...of, entries() and forEach",
      body: `| Construct | Gives you | \`break\`/\`continue\` | Works with \`await\` |
|---|---|---|---|
| \`for (let i = 0; i < a.length; i++)\` | index | yes | yes |
| \`for (const x of a)\` | value | yes | yes |
| \`for (const [i, x] of a.entries())\` | index + value | yes | yes |
| \`a.forEach((x, i) => …)\` | value, index, array | **no** (only \`return\` from callback) | **no** (does not wait) |
| \`for (const k in a)\` | **string keys**, including inherited enumerable ones | yes | yes |

Prefer \`for...of\` for readable loops, a classic \`for\` when you need to manipulate the index (step by 2, iterate backwards), and \`forEach\` only for simple side effects with no early exit. **Avoid \`for...in\` on arrays**: it yields string keys, can include inherited properties, and its order guarantees are about objects, not lists.`,
      code: {
        language: "javascript",
        code: `const items = ["pen", "ink"];
for (const [i, item] of items.entries()) {
  console.log(i, item);
}
items.forEach((item, i, arr) => console.log(i, item, arr.length));`,
      },
    },
    {
      title: "Array destructuring",
      body: `Destructuring unpacks values by **position** using the iterator protocol, so it works with any iterable (arrays, strings, Sets, Maps, generators).

- **Skip** elements with empty slots: \`const [, second] = arr\`.
- **Defaults** apply only when the value is \`undefined\`: \`const [a = 1] = []\`.
- **Rest** collects the remainder into a new array: \`const [head, ...tail] = arr\`.
- **Swap** without a temporary variable: \`[a, b] = [b, a]\`.
- **Nested** patterns mirror nested data: \`const [[x, y]] = [[1, 2]]\`.

Destructuring a non-iterable (\`const [a] = null\` or \`= {}\`) throws a \`TypeError\`.`,
      code: {
        language: "javascript",
        code: `const [first, , third = "none", ...others] = ["a", "b", undefined, "d", "e"];
// first = 'a', third = 'none', others = [ 'd', 'e' ]
let x = 1, y = 2;
[x, y] = [y, x]; // x = 2, y = 1`,
      },
    },
  ],

  syntax: {
    body: "The core syntax for creating, indexing, iterating and destructuring arrays:",
    code: {
      language: "javascript",
      code: `// Creation
const empty = [];
const nums = [1, 2, 3];
const fromIterable = Array.from(new Set([1, 1, 2]));      // [ 1, 2 ]
const generated = Array.from({ length: 4 }, (_, i) => i); // [ 0, 1, 2, 3 ]
const single = Array.of(7);                                // [ 7 ]
const zeros = new Array(5).fill(0);                        // [ 0, 0, 0, 0, 0 ]

// Indexing
nums[0];        // first
nums.at(-1);    // last
nums.length;    // highest index + 1

// Iteration
for (const n of nums) {}
for (const [i, n] of nums.entries()) {}
nums.forEach((n, i, array) => {});

// Destructuring
const [head, ...tail] = nums;
const [, second = 0] = nums;`,
    },
  },

  examples: [
    {
      id: "ab-creation",
      title: "Five ways to create an array",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `console.log([1, 2, 3]);
console.log(Array.of(3));
console.log(new Array(3));
console.log(new Array(3).fill(0));
console.log(Array.from("hey"));
console.log(Array.from({ length: 4 }, (_, i) => i * i));
console.log(Array.isArray([]), typeof []);`,
      expectedOutput: `[ 1, 2, 3 ]
[ 3 ]
[ <3 empty items> ]
[ 0, 0, 0 ]
[ 'h', 'e', 'y' ]
[ 0, 1, 4, 9 ]
true object`,
      explanation: "`new Array(3)` produces three **holes**, while `Array.of(3)` produces a one-element array. `Array.from` converts any iterable (here a string) or array-like (`{ length: 4 }`) and accepts a mapping function, which is the cleanest way to generate sequences. `typeof` cannot distinguish arrays from objects, so use `Array.isArray`.",
    },
    {
      id: "ab-length",
      title: "length is the highest index + 1, and it is writable",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const list = ["a", "b", "c"];
console.log(list.at(-1), list[-1]);

list[5] = "f";
console.log(list.length, list);
console.log(3 in list, list[3]);

list.length = 2; // truncates in place
console.log(list);

const alias = list;
list.length = 0; // a common way to "clear" an array
console.log(alias);`,
      expectedOutput: `c undefined
6 [ 'a', 'b', 'c', <2 empty items>, 'f' ]
false undefined
[ 'a', 'b' ]
[]`,
      explanation: "Writing index 5 extends `length` to 6 and leaves holes at 3 and 4: the `in` operator proves index 3 does not exist even though reading it gives `undefined`. Shrinking `length` deletes elements. Because `alias` and `list` reference the same array, `list.length = 0` empties it for both, unlike `list = []`, which only rebinds one variable.",
    },
    {
      id: "ab-holes",
      title: "How iteration methods treat holes",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const sparse = [1, , 3];

let visits = 0;
sparse.forEach(() => visits++);
console.log("forEach visits:", visits);

const ofValues = [];
for (const v of sparse) ofValues.push(v);
console.log("for...of values:", ofValues);

console.log("map:", sparse.map((v) => v * 10));
console.log("spread:", [...sparse]);
console.log("includes undefined:", sparse.includes(undefined));
console.log("indexOf undefined:", sparse.indexOf(undefined));`,
      expectedOutput: `forEach visits: 2
for...of values: [ 1, undefined, 3 ]
map: [ 10, <1 empty item>, 30 ]
spread: [ 1, undefined, 3 ]
includes undefined: true
indexOf undefined: -1`,
      explanation: "Callback methods like `forEach` and `map` skip indices that do not exist (and `map` preserves the hole). The iterator used by `for...of` and spread reads every index from 0 to `length - 1`, producing `undefined` for holes. `includes` reads every index too, but `indexOf` skips holes, so they disagree. This inconsistency is the main reason to never create holes deliberately.",
    },
    {
      id: "ab-iteration-control",
      title: "Early exit: for...of vs forEach",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const temps = [18, 21, 35, 19, 40];

// for...of can stop as soon as the answer is known
let firstHot;
let checked = 0;
for (const t of temps) {
  checked++;
  if (t > 30) {
    firstHot = t;
    break;
  }
}
console.log(firstHot, "after", checked, "checks");

// forEach always visits every element: return only ends one callback
let calls = 0;
temps.forEach((t) => {
  calls++;
  if (t > 30) return;
});
console.log("forEach callbacks:", calls);

// entries() gives index and value together
for (const [i, t] of temps.entries()) {
  if (t > 30) console.log("hot at index", i);
}`,
      expectedOutput: `35 after 3 checks
forEach callbacks: 5
hot at index 2
hot at index 4`,
      explanation: "`break` is only valid in loop statements, so `for...of` can stop after three checks. In `forEach`, `return` just finishes the current callback; the method keeps going. When you need the first match, use a loop with `break` or a method designed to stop early (`find`, `some`), covered in the *Searching and Testing* lesson.",
    },
    {
      id: "ab-destructuring",
      title: "Real-world: destructuring parsed rows and API tuples",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const csv = "id,name,role\\n1,Ada,admin\\n2,Linus\\n3,Grace,editor";

const [header, ...lines] = csv.split("\\n");
console.log("columns:", header.split(","));

const users = lines.map((line) => {
  const [id, name, role = "viewer"] = line.split(",");
  return { id: Number(id), name, role };
});
console.log(users);

// Hooks-style tuple: [value, setter]
function useCounter(start) {
  let value = start;
  return [() => value, () => { value++; }];
}
const [getCount, increment] = useCounter(10);
increment();
increment();
console.log(getCount());

// Swap two elements in place
const order = ["b", "a", "c"];
[order[0], order[1]] = [order[1], order[0]];
console.log(order);`,
      expectedOutput: `columns: [ 'id', 'name', 'role' ]
[ { id: 1, name: 'Ada', role: 'admin' }, { id: 2, name: 'Linus', role: 'viewer' }, { id: 3, name: 'Grace', role: 'editor' } ]
12
[ 'a', 'b', 'c' ]`,
      explanation: "Rest destructuring splits the header from the data lines. Inside `map`, positional destructuring names the columns and a **default** fills the missing role, because `split` produced only two elements so `role` is `undefined`. Returning a tuple and destructuring it is the pattern React's `useState` uses: callers can name the pieces whatever they like. The swap works because the right side builds a temporary array before the assignments happen.",
    },
  ],

  internals: `### Arrays are exotic objects

The specification defines arrays as **Array exotic objects**. Their only special behaviour is in \`[[DefineOwnProperty]]\`: defining an array-index key at or above \`length\` bumps \`length\`, and defining \`length\` smaller deletes the higher indices (from the top down, stopping if a non-configurable element is found). Everything else (prototype methods, iteration) is ordinary object machinery. Indices are, formally, *string* keys: \`arr[1]\` and \`arr["1"]\` are the same property.

### How V8 stores elements

V8 keeps array elements in a separate **elements backing store**, distinct from named properties. Each array has an *elements kind*, for example:

- \`PACKED_SMI_ELEMENTS\`: only small integers, no holes (fastest).
- \`PACKED_DOUBLE_ELEMENTS\`: numbers stored as unboxed doubles.
- \`PACKED_ELEMENTS\`: any values.
- \`HOLEY_*\` variants of each: holes present, so every read must check for "the hole" and possibly walk the prototype chain.

Transitions only go one way (more general, or packed → holey). \`new Array(3)\` starts life **holey** and stays holey even after you fill it. If an array becomes very sparse (\`arr[1_000_000] = 1\` on an empty array) V8 switches to **dictionary elements**, a hash table, which is much slower to iterate.

### The array iterator

\`for...of\`, spread and destructuring call \`arr[Symbol.iterator]()\`, which returns an *ArrayIterator* that reads \`arr[index]\` for \`index = 0, 1, …\` while \`index < arr.length\`, re-reading \`length\` on each step. That is why destructuring works on any iterable and why it sees holes as \`undefined\`.

> [!NOTE]
> Elements kinds are a V8 implementation detail; SpiderMonkey and JavaScriptCore use similar but differently named strategies. The guidance (avoid holes, keep element types consistent) applies to all of them.`,

  mistakes: [
    {
      title: "Using new Array(n) and expecting n values",
      explanation: "`new Array(3)` creates three holes. `map` skips holes, so mapping over it does nothing. Use `Array.from({ length: n }, fn)` to generate values.",
      wrong: { language: "javascript", code: `const ids = new Array(3).map((_, i) => i); // [ <3 empty items> ]` },
      right: { language: "javascript", code: `const ids = Array.from({ length: 3 }, (_, i) => i); // [ 0, 1, 2 ]` },
    },
    {
      title: "Filling with a shared object",
      explanation: "`fill(value)` puts the **same reference** in every slot. Mutating one row of a grid mutates all of them.",
      wrong: { language: "javascript", code: `const grid = new Array(3).fill([]);\ngrid[0].push("x"); // every row now contains "x"` },
      right: { language: "javascript", code: `const grid = Array.from({ length: 3 }, () => []);\ngrid[0].push("x"); // only row 0 changes` },
    },
    {
      title: "Off-by-one on the last element",
      explanation: "`arr[arr.length]` is always `undefined`. Use `arr[arr.length - 1]` or, more readably, `arr.at(-1)`.",
      wrong: { language: "javascript", code: `const last = items[items.length];` },
      right: { language: "javascript", code: `const last = items.at(-1);` },
    },
    {
      title: "Using for...in to iterate an array",
      explanation: "`for...in` yields string keys (so `i + 1` concatenates), also yields inherited enumerable properties and any extra properties added to the array. Use `for...of` or `entries()`.",
      wrong: { language: "javascript", code: `for (const i in scores) {\n  console.log(i + 1, scores[i]); // "01", "11", ...\n}` },
      right: { language: "javascript", code: `for (const [i, score] of scores.entries()) {\n  console.log(i + 1, score);\n}` },
    },
    {
      title: "Using await inside forEach",
      explanation: "`forEach` ignores the promise your async callback returns, so the code after it runs before any of the awaits finish. Use `for...of` (sequential) or `Promise.all(arr.map(...))` (parallel).",
      wrong: { language: "javascript", code: `ids.forEach(async (id) => { await save(id); });\nconsole.log("done"); // runs before any save finishes` },
      right: { language: "javascript", code: `for (const id of ids) {\n  await save(id);\n}\nconsole.log("done");` },
    },
  ],

  bestPractices: [
    "Create arrays with literals; use `Array.from({ length }, fn)` to generate and `Array.of` when building from arguments.",
    "Never rely on holes: initialise with `fill` (primitives) or `Array.from` with a factory (objects).",
    "Use `at(-1)` for the last element and `Array.isArray` to test for arrays.",
    "Default to `for...of`; use `entries()` when you also need the index, and a classic `for` only when you control the index arithmetic.",
    "Reserve `forEach` for side effects that never need `break`, `continue` or `await`.",
    "Use destructuring with defaults for tuple-like data (`[value, setValue]`, `[key, value]` pairs, split strings) to name positions clearly.",
  ],

  interview: [
    {
      question: "What is the difference between `new Array(3)` and `Array.of(3)`?",
      answer: "`new Array(3)` creates an array with `length` 3 and **no elements** (three holes). `Array.of(3)` creates `[3]`. The Array constructor treats a single numeric argument as a length; `Array.of` always treats its arguments as elements. Use `Array.from({ length: 3 }, fn)` to generate values.",
      level: "beginner",
    },
    {
      question: "Why is `typeof []` equal to `\"object\"`, and how do you detect an array?",
      answer: "Arrays are objects with special index and `length` behaviour; `typeof` only distinguishes primitives, functions and objects. Use `Array.isArray(value)`, which also works across realms (iframes, workers) where `instanceof Array` fails because each realm has its own `Array` constructor.",
      level: "beginner",
    },
    {
      question: "What is a sparse array and why should you avoid it?",
      answer: "An array with holes: indices below `length` that have no property. Methods disagree about holes (`forEach`/`map` skip them, `for...of`/`includes` read them as `undefined`), which makes behaviour surprising. Engines also store holey arrays less efficiently: every read must check for a hole and possibly consult the prototype chain, and very sparse arrays fall back to dictionary storage.",
      level: "intermediate",
    },
    {
      question: "How do you break out of a forEach loop?",
      answer: "You cannot, short of throwing an exception. `return` inside the callback only ends that invocation. Use `for...of` with `break`, or a method that stops early by design: `find`, `findIndex`, `some` or `every`.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "ab-range",
      title: "Implement range(start, end, step)",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `range(start, end, step = 1)` that returns an array of numbers from `start` (inclusive) up to `end` (exclusive), increasing by `step`. If `step` is not positive or `start >= end`, return an empty array. Do not create holes.",
      requirements: ["Return a new dense array", "`end` is exclusive", "Return `[]` for invalid ranges or non-positive steps"],
      input: "range(0, 10, 3)",
      expectedOutput: "[ 0, 3, 6, 9 ]",
      starter: `function range(start, end, step = 1) {
  // Compute how many values there are, then generate them.
}
`,
      hints: [
        "How many values fit between start and end? Think about `Math.ceil`.",
        "`Array.from({ length: count }, (_, i) => start + i * step)` generates the values.",
        "Guard against `step <= 0` and `start >= end` before computing the count.",
      ],
      tests: [
        { description: "range(0, 5)", call: "range(0, 5)", expected: [0, 1, 2, 3, 4] },
        { description: "range(0, 10, 3)", call: "range(0, 10, 3)", expected: [0, 3, 6, 9] },
        { description: "range(2, 3)", call: "range(2, 3)", expected: [2] },
        { description: "empty when start >= end", call: "range(5, 5)", expected: [], hidden: true },
        { description: "empty for non-positive step", call: "range(0, 5, 0)", expected: [], hidden: true },
        { description: "result has no holes", call: "Object.keys(range(0, 4)).length", expected: 4, hidden: true },
      ],
      solution: `function range(start, end, step = 1) {
  if (step <= 0 || start >= end) return [];
  const count = Math.ceil((end - start) / step);
  return Array.from({ length: count }, (_, i) => start + i * step);
}`,
      explanation: "The number of values is `ceil((end - start) / step)`. `Array.from` with a length and a mapping function produces a **dense** array in one pass, so every index exists (`Object.keys` sees all of them). Checking the guards first prevents an infinite or negative count.",
    },
    {
      kind: "code",
      id: "ab-chunk",
      title: "Split an array into chunks",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `chunk(array, size)` that splits `array` into consecutive sub-arrays of length `size`; the last chunk may be shorter. The input must not be modified. Throw a `RangeError` if `size` is not a positive integer.",
      requirements: ["Do not mutate the input", "Last chunk may be shorter", "Throw RangeError for invalid sizes"],
      input: "chunk([1, 2, 3, 4, 5], 2)",
      expectedOutput: "[ [ 1, 2 ], [ 3, 4 ], [ 5 ] ]",
      starter: `function chunk(array, size) {
  const result = [];
  // Walk the array size items at a time.
  return result;
}
`,
      hints: [
        "Use a classic `for` loop with `i += size`; this is a case where you control the index.",
        "`array.slice(i, i + size)` copies one chunk without modifying the input.",
        "Validate with `Number.isInteger(size) && size > 0`.",
      ],
      tests: [
        { description: "chunks of 2", call: "chunk([1, 2, 3, 4, 5], 2)", expected: [[1, 2], [3, 4], [5]] },
        { description: "size larger than array", call: "chunk([1, 2], 5)", expected: [[1, 2]] },
        { description: "empty input", call: "chunk([], 3)", expected: [] },
        { description: "input is not mutated", call: "(() => { const a = [1, 2, 3]; chunk(a, 1); return a; })()", expected: [1, 2, 3], hidden: true },
        { description: "invalid size throws RangeError", call: "(() => { try { chunk([1], 0); return 'no error'; } catch (e) { return e instanceof RangeError; } })()", expected: true, hidden: true },
      ],
      solution: `function chunk(array, size) {
  if (!Number.isInteger(size) || size <= 0) {
    throw new RangeError("size must be a positive integer");
  }
  const result = [];
  for (let i = 0; i < array.length; i += size) {
    result.push(array.slice(i, i + size));
  }
  return result;
}`,
      explanation: "The loop advances the index by `size`, and `slice` copies at most `size` elements (it clamps the end index to `length`, so the last chunk is naturally shorter). Neither `slice` nor reading indices modifies the input. Validating early turns a silent infinite loop (size 0) into a clear error.",
    },
    {
      kind: "code",
      id: "ab-swap-pairs",
      title: "Swap adjacent pairs with destructuring",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `swapPairs(array)` that returns a **new** array where each adjacent pair is swapped: `[1, 2, 3, 4, 5]` becomes `[2, 1, 4, 3, 5]`. Use array destructuring for the swap. An odd trailing element stays in place.",
      requirements: ["Return a new array", "Use destructuring to swap", "Leave an odd trailing element in place"],
      input: "swapPairs([1, 2, 3, 4, 5])",
      expectedOutput: "[ 2, 1, 4, 3, 5 ]",
      starter: `function swapPairs(array) {
  return array;
}
`,
      hints: [
        "Copy first with `[...array]` so the input is not changed.",
        "Loop with `i += 2` while `i + 1 < copy.length`.",
        "`[copy[i], copy[i + 1]] = [copy[i + 1], copy[i]]` swaps in place on the copy.",
      ],
      tests: [
        { description: "odd length", call: "swapPairs([1, 2, 3, 4, 5])", expected: [2, 1, 4, 3, 5] },
        { description: "even length", call: "swapPairs(['a', 'b', 'c', 'd'])", expected: ["b", "a", "d", "c"] },
        { description: "empty array", call: "swapPairs([])", expected: [] },
        { description: "does not mutate the input", call: "(() => { const a = [1, 2]; const b = swapPairs(a); return [a, b, a === b]; })()", expected: [[1, 2], [2, 1], false], hidden: true },
      ],
      solution: `function swapPairs(array) {
  const copy = [...array];
  for (let i = 0; i + 1 < copy.length; i += 2) {
    [copy[i], copy[i + 1]] = [copy[i + 1], copy[i]];
  }
  return copy;
}`,
      explanation: "Spreading copies the array (a shallow copy, which is enough for reordering). The destructuring assignment evaluates the right-hand array first, so both old values are captured before either slot is overwritten. The loop condition `i + 1 < length` stops before an unpaired last element.",
    },
  ],

  quiz: [
    {
      id: "ab-q-new-array",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this log?",
      code: { language: "javascript", code: `console.log(new Array(3).map(() => "x"));` },
      options: ["[ 'x', 'x', 'x' ]", "[ <3 empty items> ]", "[ 3 ]", "[]"],
      answer: 1,
      optionNotes: ["`map` skips holes, so the callback never runs.", null, "That is `Array.of(3)`.", "The length is still 3; the holes are preserved."],
      explanation: "`new Array(3)` creates three holes. `map` only calls the callback for indices that exist, so the result is a new array of length 3 that is still all holes.",
    },
    {
      id: "ab-q-length",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "javascript", code: `const a = [];\na[4] = "e";\nconsole.log(a.length, Object.keys(a).length);` },
      options: ["1 1", "5 5", "5 1", "4 1"],
      answer: 2,
      explanation: "`length` is the highest index plus one (5), but only one property actually exists. Indices 0–3 are holes, so `Object.keys` returns just `['4']`.",
    },
    {
      id: "ab-q-at",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`arr[-1]` returns the last element of `arr`, just like `arr.at(-1)`.",
      answer: false,
      explanation: "Bracket access with `-1` looks up a property named `\"-1\"`, which normally does not exist, so it returns `undefined`. Only `at()` interprets negative numbers as offsets from the end.",
    },
    {
      id: "ab-q-destructure",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What are the values of `a`, `b` and `rest`?",
      code: { language: "javascript", code: `const [a = 1, , b = 2, ...rest] = [null, 0, undefined, 3, 4];` },
      options: ["a = 1, b = 2, rest = [ 3, 4 ]", "a = null, b = 2, rest = [ 3, 4 ]", "a = null, b = undefined, rest = [ 3, 4 ]", "a = 1, b = 0, rest = [ 3, 4 ]"],
      answer: 1,
      optionNotes: ["Defaults only apply to `undefined`, not `null`.", null, "`b` receives `undefined`, so its default applies.", "The second element (0) is skipped by the empty slot."],
      explanation: "The empty slot skips `0`. `a` receives `null`, which does not trigger its default (only `undefined` does). `b` receives `undefined`, so it becomes 2. `rest` gathers the remaining elements.",
    },
    {
      id: "ab-q-fill-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A developer builds a 3×3 board and sets one cell, but all three rows change. What is the bug?",
      code: { language: "javascript", code: `const board = new Array(3).fill(new Array(3).fill(null));\nboard[0][0] = "X";` },
      options: [
        "`fill` cannot be chained",
        "Every row is the same array object, because `fill` inserts one reference three times",
        "`new Array(3)` creates holes that `fill` cannot overwrite",
        "Nested arrays are copied by value",
      ],
      answer: 1,
      explanation: "The inner `new Array(3).fill(null)` is evaluated **once** and that single array reference is placed into all three slots. Use `Array.from({ length: 3 }, () => Array(3).fill(null))` so each row is created separately.",
    },
    {
      id: "ab-q-iteration",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which iteration constructs support `break`? (Select all that apply)",
      options: ["`for (let i = 0; …; i++)`", "`for...of`", "`arr.forEach(...)`", "`for (const [i, x] of arr.entries())`"],
      answers: [0, 1, 3],
      explanation: "`break` works in loop statements. `forEach` takes a callback; `break` is a syntax error there and `return` only ends the current call.",
    },
  ],

  recap: [
    "Arrays are objects whose index keys and `length` are kept in sync by the engine; detect them with `Array.isArray`.",
    "Create with literals; generate with `Array.from({ length }, fn)`; `Array.of` avoids the `new Array(n)` holes trap.",
    "`length` is highest index + 1 and is writable: shrinking it deletes elements.",
    "`at(-1)` reads from the end; `arr[-1]` is just a missing property.",
    "Holes are skipped by `forEach`/`map`/`filter` but read as `undefined` by `for...of`, spread and `includes`.",
    "Use `for...of` (with `entries()` for indices); `forEach` cannot `break` or wait for `await`.",
    "Array destructuring works by position on any iterable and supports skipping, defaults (for `undefined` only), rest and swaps.",
  ],

  flashcards: [
    { id: "ab-fc-holes", kind: "concept", front: "What is a hole in an array?", back: "An index below `length` with **no property**. `i in arr` is `false`. Created by `new Array(n)`, `[1, , 3]`, `delete arr[i]` or writing past the end." },
    { id: "ab-fc-from", kind: "syntax", front: "Generate `[0, 2, 4, 6]` in one expression", back: "`Array.from({ length: 4 }, (_, i) => i * 2)`" },
    { id: "ab-fc-at", kind: "syntax", front: "Read the last element of an array", back: "`arr.at(-1)` (or `arr[arr.length - 1]`)." },
    { id: "ab-fc-foreach", kind: "mistake", front: "Why does `await` inside `forEach` not wait?", back: "`forEach` calls the async callback and ignores the returned promise. Use `for...of` or `Promise.all(arr.map(...))`." },
    { id: "ab-fc-swap", kind: "syntax", front: "Swap `a` and `b` without a temporary variable", back: "`[a, b] = [b, a];`" },
    { id: "ab-fc-isarray", kind: "interview", front: "Why prefer `Array.isArray` over `instanceof Array`?", back: "It works across realms (iframes, workers), where each realm has its own `Array` constructor." },
  ],

  references: [
    { label: "MDN: Array", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array" },
    { label: "MDN: Array.from()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/from" },
    { label: "MDN: Destructuring assignment", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Destructuring_assignment" },
    { label: "MDN: Indexed collections guide (sparse arrays)", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Indexed_collections" },
    { label: "V8 blog: Elements kinds in V8", url: "https://v8.dev/blog/elements-kinds" },
  ],
};

export default arrayBasics;
