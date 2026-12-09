import type { Lesson } from "@/types/content";

const referencesAndCopying: Lesson = {
  slug: "references-and-copying",
  title: "Object References, Equality, Shallow Copy and Deep Copy",
  level: "intermediate",
  minutes: 35,
  summary: "Understand that variables hold references to objects, why that causes shared-mutation bugs, and how to copy objects shallowly or deeply with spread, Object.assign and structuredClone.",
  objectives: [
    "Explain the difference between copying a primitive and copying an object reference",
    "Predict the result of `===` on objects and of mutating objects passed to functions",
    "Make shallow copies with spread and Object.assign and know exactly what they share",
    "Make deep copies with structuredClone and explain the pitfalls of JSON round-tripping",
    "Update nested state immutably by copying only the path that changes",
  ],
  keyConcepts: ["Reference", "Identity vs structural equality", "Shared mutation", "Shallow copy", "Deep copy", "structuredClone", "Structured clone algorithm", "Structural sharing"],

  what: `In JavaScript, **primitives** (numbers, strings, booleans, \`null\`, \`undefined\`, symbols, bigints) are stored and copied **by value**. **Objects** (including arrays, functions, dates, maps) live on the heap, and a variable holds a **reference** to the object, not the object itself.

Assigning an object to another variable, putting it in an array, or passing it to a function copies the **reference**. Both names then point at the **same** object, so a change made through one is visible through the other.

To get an independent object you must **copy** it:

- A **shallow copy** (\`{ ...obj }\`, \`Object.assign({}, obj)\`, \`[...arr]\`) creates a new top-level object but **shares** nested objects.
- A **deep copy** (\`structuredClone(obj)\`) recursively copies nested objects too.`,

  why: `Shared references are the source of some of the most common production bugs:

- A function "helpfully" sorts or modifies the array it received, and the caller's data changes unexpectedly.
- A default config object is mutated by one request and leaks into every later request.
- In React, Redux and similar libraries, change detection compares references (\`prev !== next\`). Mutating state in place keeps the same reference, so the UI does not update; copying everything unnecessarily makes every memoised component re-render.

Knowing exactly what a copy shares lets you write functions that never surprise their callers, and update large nested state efficiently by copying only the path that changes.`,

  how: `Memory is split into the **stack** (or registers) for the current frame's small values, and the **heap** for objects. A variable holding an object stores a pointer-sized reference to a heap location.

- \`const b = a\` copies the reference: \`a === b\` is \`true\`, because \`===\` on objects compares **identity** (same heap object), never contents.
- Passing an object to a function copies the reference into the parameter (JavaScript is always *pass-by-value*, where the value happens to be a reference; this is often called **call by sharing**). Mutating \`param.x\` affects the caller's object; **reassigning** \`param = {...}\` only changes the local variable.
- A shallow copy creates a new object and copies each own enumerable property's value. If a value is itself a reference, the reference is copied, so nested objects are shared.
- \`structuredClone\` walks the whole object graph using the **structured clone algorithm**, creating new objects for each one it visits and keeping a memory map so shared and circular references are preserved in the copy.

Objects stay alive as long as something references them; when nothing does, the garbage collector reclaims them.`,

  subtopics: [
    {
      title: "Object references and identity",
      body: `A reference is like an address. Two variables can hold the same address; two different objects can have identical contents but different addresses.

- \`===\` and \`==\` on two objects check whether they are **the same object**.
- \`const\` prevents **reassigning the variable**, not mutating the object it points to. A \`const\` array can still be pushed to.
- Comparing contents requires a structural comparison (a deep-equal function, or comparing specific fields).

\`\`\`js
const a = { id: 1 };
const b = { id: 1 };
const c = a;
a === b; // false: different objects
a === c; // true: same object
\`\`\``,
    },
    {
      title: "Mutation through shared references",
      body: `Every place that holds a reference can mutate the shared object: function parameters, array elements, closure variables, module-level caches. Typical surprises:

- \`arr.sort()\`, \`arr.reverse()\`, \`arr.splice()\` and \`arr.push()\` mutate the array you pass in.
- Filling an array with \`new Array(3).fill({})\` puts the **same** object in every slot.
- Storing an object in a cache, then mutating the object later, also changes the cached value.

The fix is either to **not mutate** (return new objects), or to **copy at the boundary** (copy inputs you intend to modify, or copy outputs you hand to untrusted code).`,
      code: {
        language: "javascript",
        code: `const rows = new Array(3).fill({ count: 0 });
rows[0].count++;
console.log(rows); // [ { count: 1 }, { count: 1 }, { count: 1 } ]: one object, three slots

const fixed = Array.from({ length: 3 }, () => ({ count: 0 }));`,
      },
    },
    {
      title: "Shallow copies: spread, Object.assign, Array methods",
      body: `Shallow copy tools:

| Tool | Copies |
|---|---|
| \`{ ...obj }\` | own enumerable props (strings and symbols) into a new plain object |
| \`Object.assign({}, obj)\` | same, via \`[[Set]]\` |
| \`[...arr]\`, \`arr.slice()\`, \`Array.from(arr)\` | array elements |
| \`Object.create(Object.getPrototypeOf(o), Object.getOwnPropertyDescriptors(o))\` | own props **with descriptors and prototype** (getters, non-enumerables) |

Shallow copies are cheap (O(number of top-level properties)) and are the right tool for immutable updates: copy the levels you change and **share** everything else (structural sharing).

They do **not** preserve the prototype (spread always produces a plain object), so spreading a class instance loses its methods.`,
    },
    {
      title: "Deep copies: structuredClone vs JSON",
      body: `\`structuredClone(value)\` (available in all modern browsers, workers, Node.js 17+, Deno and Bun) deep-copies using the structured clone algorithm, the same one used by \`postMessage\` and IndexedDB. It supports \`Date\`, \`RegExp\`, \`Map\`, \`Set\`, typed arrays, \`ArrayBuffer\`, \`Error\` objects, \`BigInt\`, \`NaN\`/\`Infinity\`, \`undefined\` values, and **circular references**.

It cannot clone functions or DOM nodes (it throws a \`DataCloneError\`), and it does **not** preserve prototypes: class instances come back as plain objects, and getters are read and stored as data. Property descriptors, symbol keys and non-enumerable properties are dropped.

\`JSON.parse(JSON.stringify(value))\` is the old trick and is lossy: \`Date\` becomes a string, \`Map\`/\`Set\` become \`{}\`, \`undefined\` and functions are dropped, \`NaN\`/\`Infinity\` become \`null\`, \`BigInt\` throws, and circular references throw. Use it only for data you know is plain JSON.`,
    },
    {
      title: "Structural sharing for immutable updates",
      body: `Deep-cloning a whole application state on every change is slow and also defeats reference-based change detection (everything looks new). Instead, copy **only the path from the root to the change** and reuse every untouched subtree:

\`\`\`js
const next = {
  ...state,
  user: { ...state.user, prefs: { ...state.user.prefs, theme: "dark" } },
};
// next.tasks === state.tasks (shared, unchanged)
\`\`\`

This is what Redux reducers, React \`setState\` updaters and libraries like Immer do. It is O(depth) work instead of O(size), and consumers can cheaply detect what changed with \`===\`.`,
    },
  ],

  syntax: {
    body: "Copying patterns at a glance:",
    code: {
      language: "javascript",
      code: `// Reference copy (no new object)
const alias = original;

// Shallow copies (new top level, nested objects shared)
const o1 = { ...original };
const o2 = Object.assign({}, original);
const a1 = [...list];
const a2 = list.slice();

// Shallow copy keeping prototype, getters and non-enumerable props
const exact = Object.create(
  Object.getPrototypeOf(original),
  Object.getOwnPropertyDescriptors(original)
);

// Deep copy
const deep = structuredClone(original);

// Lossy deep copy (plain JSON data only)
const viaJson = JSON.parse(JSON.stringify(original));`,
    },
  },

  examples: [
    {
      id: "rc-value-vs-reference",
      title: "Copying a primitive vs copying a reference",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `let a = 10;
let b = a; // copies the value 10
b++;
console.log(a, b);

const original = { score: 10 };
const alias = original; // copies the reference
alias.score++;
console.log(original.score, alias === original);

const frozenBinding = { items: [] };
frozenBinding.items.push("ok"); // const does not prevent mutation
console.log(frozenBinding);`,
      expectedOutput: `10 11
11 true
{ items: [ 'ok' ] }`,
      explanation: "Numbers are copied, so changing `b` leaves `a` alone. `alias` and `original` are two names for one heap object, so the increment is visible through both. `const` only stops the variable from being reassigned; the object it points to remains mutable.",
    },
    {
      id: "rc-functions-and-equality",
      title: "Call by sharing: mutating vs reassigning a parameter",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function rename(user) {
  user.name = "Grace";        // mutates the caller's object
}
function replace(user) {
  user = { name: "Linus" };   // only rebinds the local parameter
}

const u = { name: "Ada" };
rename(u);
console.log(u.name);
replace(u);
console.log(u.name);

console.log({ id: 1 } === { id: 1 });
const list = [u];
console.log(list[0] === u, list.includes({ name: "Grace" }));`,
      expectedOutput: `Grace
Grace
false
true false`,
      explanation: "The parameter receives a copy of the reference. Writing a property through it changes the shared object; assigning a new object to the parameter just points the local variable elsewhere. Equality and `includes` compare identity, so a structurally identical literal is never found.",
    },
    {
      id: "rc-shallow",
      title: "Shallow copies share nested objects",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const settings = { theme: "light", editor: { fontSize: 14 }, plugins: ["git"] };

const copy = { ...settings };
copy.theme = "dark";          // top-level: independent
copy.editor.fontSize = 18;    // nested: shared!
copy.plugins.push("lint");    // nested array: shared!

console.log(settings);
console.log(copy.editor === settings.editor);

class Point {
  constructor(x, y) { this.x = x; this.y = y; }
  norm() { return Math.hypot(this.x, this.y); }
}
const spreadPoint = { ...new Point(3, 4) };
console.log(spreadPoint, typeof spreadPoint.norm);`,
      expectedOutput: `{ theme: 'light', editor: { fontSize: 18 }, plugins: [ 'git', 'lint' ] }
true
{ x: 3, y: 4 } undefined`,
      explanation: "Spread creates a new outer object, so `theme` is independent, but `editor` and `plugins` are references copied as-is. Spreading a class instance copies only own enumerable data and produces a plain object: the prototype (and so `norm`) is lost.",
    },
    {
      id: "rc-deep",
      title: "structuredClone vs JSON round-tripping",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const source = {
  created: new Date(0),
  tags: new Set(["js"]),
  nested: { n: 1 },
  note: undefined,
  ratio: NaN,
};

const viaJson = JSON.parse(JSON.stringify(source));
console.log(viaJson);

const viaClone = structuredClone(source);
console.log(viaClone);
console.log(viaClone.nested !== source.nested, viaClone.created instanceof Date);

const node = { id: 1 };
node.self = node; // circular
const clonedNode = structuredClone(node);
console.log(clonedNode.self === clonedNode, clonedNode !== node);

try {
  structuredClone({ handler() {} });
} catch (err) {
  console.log(err.name);
}`,
      expectedOutput: `{ created: '1970-01-01T00:00:00.000Z', tags: {}, nested: { n: 1 }, ratio: null }
{ created: 1970-01-01T00:00:00.000Z, tags: Set(1) { 'js' }, nested: { n: 1 }, note: undefined, ratio: NaN }
true true
true true
DataCloneError`,
      explanation: "The JSON round-trip turns the Date into a string, the Set into `{}`, drops `undefined` and turns `NaN` into `null`. `structuredClone` preserves all of them, creates new nested objects, and keeps the circular reference pointing at the *new* object. Functions cannot be cloned, so it throws a `DataCloneError` (a `DOMException`).",
    },
    {
      id: "rc-structural-sharing",
      title: "Real-world: immutable state update with structural sharing",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const state = {
  user: { name: "Ada", prefs: { theme: "light" } },
  tasks: [
    { id: 1, text: "Write tests", done: false },
    { id: 2, text: "Ship", done: false },
  ],
};

function toggleTask(state, id) {
  return {
    ...state,
    tasks: state.tasks.map((task) =>
      task.id === id ? { ...task, done: !task.done } : task
    ),
  };
}

const next = toggleTask(state, 2);

console.log("root changed:", next !== state);
console.log("user shared:", next.user === state.user);
console.log("tasks changed:", next.tasks !== state.tasks);
console.log("task 1 shared:", next.tasks[0] === state.tasks[0]);
console.log("task 2 replaced:", next.tasks[1] !== state.tasks[1]);
console.log(state.tasks[1].done, next.tasks[1].done);`,
      expectedOutput: `root changed: true
user shared: true
tasks changed: true
task 1 shared: true
task 2 replaced: true
false true`,
      explanation: "Only the objects on the path to the change (root → `tasks` array → task 2) are new; `user` and task 1 are reused. The old state is untouched, so undo/history and time-travel debugging work, and a UI library can skip re-rendering anything whose reference did not change. This is exactly how Redux reducers and React state updates are expected to work.",
    },
  ],

  visualization: {
    id: "js-reference-vs-value",
    caption: "Assign primitives and objects to new variables and watch the arrows: primitives get their own copy of the value, while object variables point at the same heap box. Then make a shallow copy and notice that nested boxes are still shared.",
  },

  internals: `### Stack, heap and references

Engines keep objects on a garbage-collected **heap**. A variable or property holding an object stores a reference (in V8, a tagged pointer). Small integers ("Smis") are stored directly inside the tagged value, while other numbers may be boxed as heap numbers; strings are heap objects too, but because they are **immutable**, sharing them is indistinguishable from copying.

### What \`===\` does

For objects, \`IsStrictlyEqual\` compares references: a single pointer comparison, O(1), regardless of size. This is why reference checks are the basis of cheap change detection (\`React.memo\`, selector memoisation).

### The structured clone algorithm

\`structuredClone\` implements the HTML spec's **StructuredSerialize/StructuredDeserialize**. Serialisation walks the graph with a *memory* map from already-visited objects to their serialised records. When it meets an object again (shared or circular), it emits a back-reference instead of recursing forever. Deserialisation rebuilds fresh objects in the target realm. Only "serialisable" types are supported: functions, DOM nodes, \`WeakMap\`, \`Proxy\` objects and class prototypes are not carried over, and only own enumerable string-keyed properties of plain objects are copied.

### Garbage collection and references

Objects are reclaimed when they are no longer **reachable** from roots (the stack, globals, active closures). V8's generational collector moves short-lived objects cheaply, so creating small copies for immutable updates is usually inexpensive. Leaks happen when an unwanted reference keeps a large graph reachable, for example an ever-growing module-level cache.`,

  mistakes: [
    {
      title: "Mutating a function's input",
      explanation: "Callers rarely expect a function to change the object they pass in. Sorting, pushing or assigning to properties of an argument leaks changes back to the caller.",
      wrong: { language: "javascript", code: `function topScores(scores) {\n  return scores.sort((a, b) => b - a).slice(0, 3); // reorders caller's array\n}` },
      right: { language: "javascript", code: `function topScores(scores) {\n  return [...scores].sort((a, b) => b - a).slice(0, 3);\n  // or scores.toSorted((a, b) => b - a).slice(0, 3) (ES2023)\n}` },
    },
    {
      title: "Assuming spread makes a deep copy",
      explanation: "Spread and `Object.assign` copy one level. Nested objects and arrays are shared, so editing them through the copy edits the original.",
      wrong: { language: "javascript", code: `const draft = { ...form };\ndraft.address.city = "Paris"; // also changes form.address.city` },
      right: { language: "javascript", code: `const draft = { ...form, address: { ...form.address, city: "Paris" } };\n// or, for a fully independent copy: structuredClone(form)` },
    },
    {
      title: "Deep-copying with JSON and losing data",
      explanation: "`JSON.parse(JSON.stringify(x))` silently converts Dates to strings, drops `undefined` and functions, turns Maps/Sets into `{}`, and throws on BigInt and circular references.",
      wrong: { language: "javascript", code: `const copy = JSON.parse(JSON.stringify(event));\ncopy.startsAt.getTime(); // TypeError: startsAt is a string` },
      right: { language: "javascript", code: `const copy = structuredClone(event);\ncopy.startsAt.getTime(); // works: still a Date` },
    },
    {
      title: "Comparing objects with === to check equal contents",
      explanation: "`===` checks identity. Two separately created objects with the same fields are never equal. Compare an id, or write/use a structural comparison.",
      wrong: { language: "javascript", code: `if (selected === { id: 5 }) highlight(); // never true` },
      right: { language: "javascript", code: `if (selected?.id === 5) highlight();` },
    },
  ],

  bestPractices: [
    "Treat function inputs as read-only; return new objects instead of mutating arguments.",
    "Use shallow copies plus structural sharing for state updates; copy only the path that changes.",
    "Use `structuredClone` when you truly need an independent deep copy; avoid JSON round-tripping except for known-plain JSON data.",
    "Remember that `const` does not make objects immutable; use `Object.freeze` (next lesson) or TypeScript `readonly` types to signal intent.",
    "Compare objects by identity only when identity is what you mean; otherwise compare stable ids or use a deep-equal utility.",
    "Copy at trust boundaries: defensive-copy data you store from callers, and data you hand to code you do not control.",
  ],

  interview: [
    {
      question: "Is JavaScript pass-by-value or pass-by-reference?",
      answer: "Always pass-by-value. For objects, the value passed is a reference (\"call by sharing\"). The function can mutate the shared object through it, but reassigning the parameter does not affect the caller's variable, which would be possible with true pass-by-reference.",
      level: "beginner",
    },
    {
      question: "What is the difference between a shallow and a deep copy? How do you make each?",
      answer: "A shallow copy creates a new top-level object but copies nested values by reference, so nested objects are shared (`{ ...obj }`, `Object.assign({}, obj)`, `arr.slice()`). A deep copy recursively duplicates nested objects so nothing is shared (`structuredClone(obj)`, or a custom recursive function). Shallow copies are cheap and enable structural sharing; deep copies are expensive but fully independent.",
      level: "beginner",
    },
    {
      question: "What are the limitations of `structuredClone`?",
      answer: "It cannot clone functions, DOM nodes or other non-serialisable objects (throws `DataCloneError`). It does not preserve prototypes, so class instances become plain objects; getters are evaluated and stored as data; property descriptors, symbol keys and non-enumerable properties are lost. It does handle Date, RegExp, Map, Set, typed arrays, BigInt, Error objects and circular references.",
      level: "intermediate",
    },
    {
      question: "Why do Redux and React require immutable updates?",
      answer: "They detect changes by comparing references (`prev !== next`), which is O(1). If you mutate state in place, the reference stays the same and the change goes unnoticed (no re-render, stale selectors). Immutable updates with structural sharing produce new references only along the changed path, so unchanged subtrees keep their identity and memoised components can skip work.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "rc-ex-update-address",
      title: "Immutable nested update",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `withAddress(user, changes)` that returns a **new** user whose `address` is the old address merged with `changes`. The original `user` and its `address` must not be modified, and properties that did not change (for example the `tags` array) should be **shared**, not copied.",
      requirements: ["Do not mutate `user` or `user.address`", "Return a new user and a new address object", "Share untouched nested values such as `tags`"],
      input: "withAddress({ name: \"Ada\", tags: [], address: { city: \"London\", zip: \"N1\" } }, { city: \"Paris\" })",
      expectedOutput: "{ name: 'Ada', tags: [], address: { city: 'Paris', zip: 'N1' } }",
      starter: `function withAddress(user, changes) {
  const copy = { ...user };
  Object.assign(copy.address, changes);
  return copy;
}
`,
      hints: [
        "The starter's spread is shallow: `copy.address` is the same object as `user.address`.",
        "Create a new address too: `address: { ...user.address, ...changes }`.",
      ],
      tests: [
        { description: "merges the address", call: "withAddress({ name: \"Ada\", tags: [], address: { city: \"London\", zip: \"N1\" } }, { city: \"Paris\" })", expected: { name: "Ada", tags: [], address: { city: "Paris", zip: "N1" } } },
        { description: "original address untouched", call: "(() => { const u = { name: \"A\", address: { city: \"X\" } }; withAddress(u, { city: \"Y\" }); return u.address.city; })()", expected: "X" },
        { description: "returns new objects", call: "(() => { const u = { address: { city: \"X\" } }; const r = withAddress(u, {}); return [r !== u, r.address !== u.address]; })()", expected: [true, true] },
        { description: "shares untouched tags", call: "(() => { const u = { tags: [\"a\"], address: {} }; return withAddress(u, { zip: \"1\" }).tags === u.tags; })()", expected: true, hidden: true },
      ],
      solution: `function withAddress(user, changes) {
  return {
    ...user,
    address: { ...user.address, ...changes },
  };
}`,
      explanation: "Copying the root and the `address` level (the path to the change) leaves the original intact, while `tags` and every other untouched property keep their references. That is structural sharing: correct and cheap.",
    },
    {
      kind: "code",
      id: "rc-ex-deep-equal",
      title: "Structural equality: deepEqual",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `deepEqual(a, b)` that returns `true` when two values are structurally equal. Support primitives (use `Object.is` semantics except treat `0` and `-0` as equal: `===` plus a NaN check is fine), plain objects (same own keys, order-insensitive, recursively equal values) and arrays (same length, recursively equal elements in order). An array never equals a plain object.",
      requirements: ["Primitives compare by value; NaN equals NaN", "Objects compare by own keys regardless of order", "Arrays compare element by element", "Recurse into nested structures"],
      input: "deepEqual({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })",
      expectedOutput: "true",
      starter: `function deepEqual(a, b) {
  return a === b;
}
`,
      hints: [
        "If `a === b` return true. Handle `NaN` with `Number.isNaN(a) && Number.isNaN(b)`.",
        "If either is not an object (or is null), they are not equal at this point.",
        "Check `Array.isArray` on both; then compare `Object.keys` lengths and recurse on each key with `Object.hasOwn(b, key)`.",
      ],
      tests: [
        { description: "nested equal structures", call: "deepEqual({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })", expected: true },
        { description: "key order does not matter", call: "deepEqual({ x: 1, y: 2 }, { y: 2, x: 1 })", expected: true },
        { description: "different nested value", call: "deepEqual({ a: { b: 1 } }, { a: { b: 2 } })", expected: false },
        { description: "extra key", call: "deepEqual({ a: 1 }, { a: 1, b: undefined })", expected: false },
        { description: "NaN equals NaN", call: "deepEqual([NaN], [NaN])", expected: true, hidden: true },
        { description: "array vs object", call: "deepEqual([1], { 0: 1 })", expected: false, hidden: true },
        { description: "null vs object", call: "deepEqual(null, {})", expected: false, hidden: true },
      ],
      solution: `function deepEqual(a, b) {
  if (a === b) return true;
  if (typeof a === "number" && typeof b === "number") {
    return Number.isNaN(a) && Number.isNaN(b);
  }
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) {
    return false;
  }
  if (Array.isArray(a) !== Array.isArray(b)) return false;

  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;

  return keysA.every((key) => Object.hasOwn(b, key) && deepEqual(a[key], b[key]));
}`,
      explanation: "Identity and primitive checks come first. For objects, comparing key counts and then checking every key of `a` exists on `b` with an equal value proves the key sets match. Arrays work through the same path because their indices are own keys, but the `Array.isArray` guard prevents `[1]` from matching `{ 0: 1 }`. Production libraries additionally handle Dates, Maps, Sets, prototypes and cycles.",
    },
    {
      kind: "code",
      id: "rc-ex-deep-clone",
      title: "Write your own deep clone (with cycles)",
      difficulty: "hard",
      language: "javascript",
      prompt: "Without using `structuredClone` or JSON, write `deepClone(value)` that deep-copies primitives, plain objects, arrays and `Date`s. It must handle **circular and shared references**: if the same object appears twice in the input, the copy must contain one shared copy, and cycles must not cause infinite recursion.",
      requirements: ["Return primitives as-is", "Copy Dates as new Date objects", "Copy arrays and plain objects recursively", "Preserve shared and circular references using a WeakMap"],
      input: "const a = { n: 1 }; a.self = a; const c = deepClone(a);",
      expectedOutput: "c !== a && c.self === c",
      starter: `function deepClone(value) {
  return { ...value };
}
`,
      hints: [
        "Base case: if `value` is not an object or is null, return it.",
        "Keep a `WeakMap` from original objects to their copies, passed down through recursion.",
        "Before recursing, check the map; after creating the empty copy, store it in the map **before** filling its properties.",
      ],
      tests: [
        { description: "nested copy is independent", call: "(() => { const o = { a: { b: [1, 2] } }; const c = deepClone(o); c.a.b.push(3); return [o.a.b.length, c.a.b.length]; })()", expected: [2, 3] },
        { description: "dates are copied", call: "(() => { const d = new Date(5); const c = deepClone({ d }); return [c.d instanceof Date, c.d !== d, c.d.getTime()]; })()", expected: [true, true, 5] },
        { description: "primitives pass through", call: "[deepClone(3), deepClone(\"x\"), deepClone(null)]", expected: [3, "x", null] },
        { description: "circular references", call: "(() => { const a = { n: 1 }; a.self = a; const c = deepClone(a); return [c !== a, c.self === c]; })()", expected: [true, true], hidden: true },
        { description: "shared references stay shared", call: "(() => { const s = { v: 1 }; const c = deepClone({ x: s, y: s }); return [c.x === c.y, c.x !== s]; })()", expected: [true, true], hidden: true },
      ],
      solution: `function deepClone(value, seen = new WeakMap()) {
  if (typeof value !== "object" || value === null) return value;
  if (seen.has(value)) return seen.get(value);

  if (value instanceof Date) {
    const copy = new Date(value.getTime());
    seen.set(value, copy);
    return copy;
  }

  const copy = Array.isArray(value) ? [] : {};
  seen.set(value, copy); // register before recursing: handles cycles
  for (const key of Object.keys(value)) {
    copy[key] = deepClone(value[key], seen);
  }
  return copy;
}`,
      explanation: "The `WeakMap` plays the role of the structured clone algorithm's memory map. Registering the empty copy before visiting children means a cycle that leads back to this object finds the copy instead of recursing forever, and an object referenced twice is cloned once. A `WeakMap` is used so the bookkeeping never keeps the originals alive.",
    },
  ],

  quiz: [
    {
      id: "rc-q-param",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is logged?",
      code: { language: "javascript", code: `function reset(cart) {\n  cart.items.length = 0;\n  cart = { items: ["new"] };\n}\nconst cart = { items: ["a", "b"] };\nreset(cart);\nconsole.log(cart.items);` },
      options: ["[ 'a', 'b' ]", "[]", "[ 'new' ]", "TypeError"],
      answer: 1,
      optionNotes: ["The first line mutates the shared array.", null, "Reassigning the parameter does not affect the caller's variable.", "Nothing here throws."],
      explanation: "`cart.items.length = 0` empties the shared array. Reassigning the parameter `cart` only changes the local binding, so the caller still sees its original (now emptied) object.",
    },
    {
      id: "rc-q-const",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`const config = { debug: false }; config.debug = true;` throws a TypeError.",
      answer: false,
      explanation: "`const` prevents reassigning the binding `config`, not mutating the object. Use `Object.freeze` to prevent property changes.",
    },
    {
      id: "rc-q-json-date",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "javascript", code: `const copy = JSON.parse(JSON.stringify({ at: new Date(0) }));\nconsole.log(typeof copy.at);` },
      options: ["object", "string", "number", "undefined"],
      answer: 1,
      explanation: "`Date.prototype.toJSON` serialises dates as ISO strings, and `JSON.parse` does not turn them back into Dates. Use `structuredClone` to keep Date objects.",
    },
    {
      id: "rc-q-clone-class",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "`class User { greet() {} }` What is `structuredClone(new User()) instanceof User`?",
      options: ["true", "false", "It throws because classes cannot be cloned", "It depends on the browser"],
      answer: 1,
      explanation: "The structured clone algorithm copies own data properties into a plain object; prototypes are not preserved. The clone is not a `User` and has no `greet` method. It does not throw because the instance itself contains no functions.",
    },
    {
      id: "rc-q-fill-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Every seat shows as booked after booking only seat 0. Why?",
      code: { language: "javascript", code: `const seats = new Array(4).fill({ booked: false });\nseats[0].booked = true;` },
      options: [
        "`fill` creates frozen objects",
        "`fill` puts the same object reference in every slot",
        "`new Array(4)` creates holes that cannot be modified",
        "Objects in arrays are always shared",
      ],
      answer: 1,
      explanation: "The literal `{ booked: false }` is evaluated once, and `fill` stores that one reference four times. Use `Array.from({ length: 4 }, () => ({ booked: false }))` to create a new object per slot.",
    },
    {
      id: "rc-q-deep-tools",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these create a copy in which nested objects are **not** shared with the original? (Select all that apply)",
      options: ["`structuredClone(obj)`", "`{ ...obj }`", "`Object.assign({}, obj)`", "`JSON.parse(JSON.stringify(obj))` (for JSON-safe data)"],
      answers: [0, 3],
      explanation: "Spread and `Object.assign` are shallow. `structuredClone` and the JSON round-trip both rebuild every nested object (the JSON one with type losses).",
    },
  ],

  recap: [
    "Primitives are copied by value; objects are accessed through references, and assignment copies the reference.",
    "`===` on objects compares identity, not contents.",
    "Functions receive a copy of the reference: they can mutate the caller's object but not rebind the caller's variable.",
    "Spread, `Object.assign` and `slice` make shallow copies: nested objects are shared and prototypes are lost (spread).",
    "`structuredClone` deep-copies Dates, Maps, Sets and cycles but not functions or prototypes.",
    "JSON round-tripping is lossy: Dates become strings, Maps/Sets become `{}`, `undefined` disappears.",
    "Immutable updates copy only the path to the change (structural sharing), enabling cheap `===` change detection.",
  ],

  flashcards: [
    { id: "rc-fc-sharing", kind: "definition", front: "What is \"call by sharing\"?", back: "Passing a copy of an object reference: the callee can mutate the shared object but reassigning its parameter does not affect the caller." },
    { id: "rc-fc-shallow", kind: "concept", front: "What does a shallow copy share with the original?", back: "Every nested object/array: only the top-level container is new." },
    { id: "rc-fc-sc", kind: "syntax", front: "Built-in deep copy function?", back: "`structuredClone(value)`: handles Date, Map, Set, typed arrays, cycles; throws on functions." },
    { id: "rc-fc-json", kind: "mistake", front: "What does `JSON.parse(JSON.stringify(x))` lose?", back: "Date → string, Map/Set → `{}`, `undefined`/functions dropped, NaN/Infinity → null; BigInt and cycles throw." },
    { id: "rc-fc-structural", kind: "interview", front: "What is structural sharing?", back: "Creating a new version of nested data by copying only the path to the change and reusing all untouched subtrees." },
  ],

  references: [
    { label: "MDN: structuredClone()", url: "https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone" },
    { label: "MDN: The structured clone algorithm", url: "https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Structured_clone_algorithm" },
    { label: "MDN: Spread syntax", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Spread_syntax" },
    { label: "MDN: Equality comparisons and sameness", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Equality_comparisons_and_sameness" },
  ],
};

export default referencesAndCopying;
