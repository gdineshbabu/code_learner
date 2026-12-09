import type { Lesson } from "@/types/content";

const mutationAndPerformance: Lesson = {
  slug: "mutation-and-performance",
  title: "Array Mutation vs Immutability, and Performance Considerations",
  level: "advanced",
  minutes: 35,
  summary: "Know which array methods mutate, update arrays immutably with ES2023 copy methods and spread, and write array code that stays fast as data grows.",
  objectives: [
    "Classify array methods as mutating or non-mutating",
    "Use toSorted, toReversed, toSpliced and with for immutable updates",
    "Apply immutable add/remove/update patterns for application state",
    "Explain V8 elements kinds and why holes and mixed types slow arrays down",
    "Recognise accidental O(n²) patterns (spread in loops, includes in loops, shift in loops) and fix them",
  ],
  keyConcepts: ["Mutation", "Immutability", "Shallow copy", "toSorted / toReversed / toSpliced / with", "Structural sharing", "Elements kinds", "Packed vs holey", "Time complexity", "Set lookups", "Preallocation"],

  what: `A method **mutates** an array when it changes that array object in place: its elements or its length. Every variable and data structure holding a reference to that array sees the change. A **non-mutating** method leaves the original untouched and returns a new array (or a non-array value).

**Immutability** is a discipline: instead of changing an array, you create a new one with the change applied. ES2023 added copy-returning versions of the classic mutators: \`toSorted\`, \`toReversed\`, \`toSpliced\` and \`with\`.

**Performance considerations** are the practices that keep array code fast at scale: choosing algorithms with the right complexity, avoiding hidden quadratic patterns, and keeping arrays in the compact representations that engines optimise.`,

  why: `Arrays are passed by **reference**. When one function sorts or splices an array it received, every other holder of that reference sees the new order or contents. This causes some of the most confusing production bugs: a list that "randomly" re-orders, a React component that does not re-render because the state array is the same object, a cached response that is corrupted by a later request.

Immutable updates make change **detectable by identity** (\`prev !== next\`), which is what React, Redux, memoisation (\`useMemo\`, \`React.memo\`) and many caches rely on.

Performance matters because array code often sits on hot paths: rendering lists, processing API payloads, aggregating logs. A pattern that is fine for 100 elements (spreading the accumulator inside \`reduce\`) can take seconds with 100,000.`,

  how: `**Mutating** methods: \`push\`, \`pop\`, \`shift\`, \`unshift\`, \`splice\`, \`sort\`, \`reverse\`, \`fill\`, \`copyWithin\`, and assignment to an index or \`length\`.

**Non-mutating** methods: \`slice\`, \`concat\`, \`map\`, \`filter\`, \`reduce\`, \`flat\`, \`flatMap\`, \`find*\`, \`some\`, \`every\`, \`includes\`, \`indexOf\`, \`join\`, \`at\`, spread, and the ES2023 \`toSorted\`, \`toReversed\`, \`toSpliced\`, \`with\`.

All copies are **shallow**: the new array holds the same object references. That is not a weakness; it is **structural sharing**: unchanged elements are reused, and only the path to the change is copied. To update an object inside an array immutably, copy the array *and* the changed object.

On the performance side, engines like V8 store elements in a contiguous backing store and specialise code for the **elements kind** (small integers, doubles, generic values; packed or holey). Keeping arrays packed and homogeneous lets the JIT generate tight loops. Algorithmic choices matter even more: an O(n) operation inside an O(n) loop is O(n²) no matter how fast each step is.`,

  subtopics: [
    {
      title: "Mutating vs non-mutating methods",
      body: `| Mutates the array | Returns a new array / value |
|---|---|
| \`push\` / \`pop\` | \`concat\`, \`[...a, x]\`, \`slice(0, -1)\` |
| \`unshift\` / \`shift\` | \`[x, ...a]\`, \`slice(1)\` |
| \`splice\` | \`toSpliced\` (ES2023), \`slice\` + spread, \`filter\` |
| \`sort\` | \`toSorted\` (ES2023) |
| \`reverse\` | \`toReversed\` (ES2023) |
| \`arr[i] = x\` | \`with(i, x)\` (ES2023), \`map\` |
| \`fill\`, \`copyWithin\` | \`Array.from\`, \`map\` |

A useful mental check: **does the method's name describe an action on the array** (*push*, *sort*, *reverse*)? It probably mutates. Note that \`sort\` and \`reverse\` also *return* the array, which makes code like \`const sorted = arr.sort()\` look non-mutating even though \`sorted === arr\`.`,
    },
    {
      title: "ES2023 copy methods: toSorted, toReversed, toSpliced, with",
      body: `ES2023 ("change array by copy") added four methods available in Node.js 20+ and all evergreen browsers:

- \`arr.toSorted(compareFn)\`: sorted copy.
- \`arr.toReversed()\`: reversed copy.
- \`arr.toSpliced(start, deleteCount, ...items)\`: copy with the splice applied. Note that it returns the **new array**, not the removed items.
- \`arr.with(index, value)\`: copy with one element replaced; supports negative indices and throws \`RangeError\` if the index is out of range.

They also **fill holes with \`undefined\`** in the result (they always produce dense arrays), unlike \`map\` or \`slice\`.`,
      code: {
        language: "javascript",
        code: `const scores = [30, 10, 20];
scores.toSorted((a, b) => a - b); // [ 10, 20, 30 ]
scores.with(-1, 99);              // [ 30, 10, 99 ]
scores.toSpliced(1, 1);           // [ 30, 20 ]
scores;                           // [ 30, 10, 20 ]  unchanged`,
      },
    },
    {
      title: "Immutable update patterns for state",
      body: `These patterns are the vocabulary of React \`setState\`, Redux reducers and any code that treats data as values:

| Operation | Immutable pattern |
|---|---|
| Append | \`[...items, item]\` |
| Prepend | \`[item, ...items]\` |
| Insert at i | \`items.toSpliced(i, 0, item)\` |
| Remove by id | \`items.filter((x) => x.id !== id)\` |
| Replace at i | \`items.with(i, item)\` |
| Update by id | \`items.map((x) => (x.id === id ? { ...x, ...changes } : x))\` |
| Sort for display | \`items.toSorted(compare)\` |

Each returns a new array whose unchanged elements are the **same objects** as before. React can then skip re-rendering list rows whose item reference did not change (with \`React.memo\`).

When you own an array that nobody else references (a local accumulator inside a function), mutation is perfectly fine and usually faster: \`push\` into a local result array is idiomatic. Immutability matters at **boundaries**: function inputs, shared state, caches.`,
    },
    {
      title: "Elements kinds, holes and memory layout",
      body: `V8 tracks an **elements kind** for every array. The main lattice is:

\`PACKED_SMI\` → \`PACKED_DOUBLE\` → \`PACKED_ELEMENTS\`, and each has a \`HOLEY_\` variant.

- Storing a float in an integer array transitions to DOUBLE; storing a string or object transitions to generic ELEMENTS.
- Creating a hole (\`new Array(n)\`, \`delete arr[i]\`, writing past the end) transitions to HOLEY.
- Transitions only go **downwards** (more general); an array never becomes packed or more specific again.

More specific kinds allow faster code: SMI and DOUBLE arrays store raw numbers without boxing; packed arrays need no hole checks. Practical guidance: build arrays with \`push\` or \`Array.from\` rather than pre-sized \`new Array(n)\` when the size is not known; do not \`delete\` elements; keep each array's element types consistent. For large numeric data, **typed arrays** (\`Float64Array\`, \`Int32Array\`) give fixed types and predictable memory.`,
    },
    {
      title: "Avoiding accidental O(n²)",
      body: `The biggest wins come from complexity, not micro-tuning:

- **Spreading an accumulator in \`reduce\`** copies the whole array on every step: \`reduce((acc, x) => [...acc, f(x)], [])\` is O(n²). Use \`map\`, or \`push\` into the accumulator you created.
- **\`includes\`/\`indexOf\`/\`find\` inside a loop** over another large array is O(n × m). Build a \`Set\` or \`Map\` first.
- **\`shift()\`/\`unshift()\` in a loop** can shift every element each time. Use an index pointer or \`reverse\` once.
- **Chaining** \`filter\` → \`map\` → \`reduce\` is O(n) per step with intermediate arrays: fine almost always; fuse into one loop only for proven hot paths.
- **Preallocation** (\`new Array(n)\`) saves reallocation but creates a holey array. For known sizes of primitives, \`new Array(n).fill(0)\` or a typed array is a reasonable choice; otherwise \`push\` is fast because backing stores grow geometrically (amortised O(1)).

Measure with real data and the profiler before optimising; readable code that is O(n) is nearly always fast enough.`,
    },
  ],

  syntax: {
    body: "The immutable toolkit:",
    code: {
      language: "javascript",
      code: `const next1 = [...items, newItem];                    // append
const next2 = items.filter((x) => x.id !== id);        // remove
const next3 = items.map((x) => (x.id === id ? { ...x, done: true } : x)); // update one
const next4 = items.with(index, replacement);          // replace at index
const next5 = items.toSpliced(index, 0, inserted);     // insert at index
const next6 = items.toSorted((a, b) => a.rank - b.rank); // sorted copy
const next7 = items.toReversed();                      // reversed copy`,
    },
  },

  examples: [
    {
      id: "mp-shared-reference",
      title: "Mutation leaks through shared references",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const original = [3, 1, 2];
const sortedWrong = original.sort((a, b) => a - b);
console.log(original, sortedWrong === original);

const data = [3, 1, 2];
const sortedRight = data.toSorted((a, b) => a - b);
console.log(data, sortedRight, sortedRight === data);

function addTax(prices) {
  for (let i = 0; i < prices.length; i++) prices[i] *= 2; // mutates caller's array
  return prices;
}
const cart = [10, 20];
addTax(cart);
console.log(cart);`,
      expectedOutput: `[ 1, 2, 3 ] true
[ 3, 1, 2 ] [ 1, 2, 3 ] false
[ 20, 40 ]`,
      explanation: "`sort` returns the same array it sorted, so `original` itself is reordered. `toSorted` returns a separate array. `addTax` receives a reference to `cart` and modifies it in place: the caller's data changes even though the function *also* returns it. A non-mutating version would return `prices.map((p) => p * 2)`.",
    },
    {
      id: "mp-copy-methods",
      title: "ES2023 copy methods vs their mutating twins",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const letters = ["c", "a", "d", "b"];

console.log(letters.toSorted());
console.log(letters.toReversed());
console.log(letters.toSpliced(1, 2, "X"));
console.log(letters.with(0, "Z"), letters.with(-1, "Y"));
console.log(letters); // untouched

try {
  letters.with(10, "?");
} catch (err) {
  console.log(err.name);
}

console.log([1, , 3].toReversed());
console.log([1, , 3].slice().reverse());`,
      expectedOutput: `[ 'a', 'b', 'c', 'd' ]
[ 'b', 'd', 'a', 'c' ]
[ 'c', 'X', 'b' ]
[ 'Z', 'a', 'd', 'b' ] [ 'c', 'a', 'd', 'Y' ]
[ 'c', 'a', 'd', 'b' ]
RangeError
[ 3, undefined, 1 ]
[ 3, <1 empty item>, 1 ]`,
      explanation: "Each copy method returns a new array and leaves `letters` unchanged. `toSpliced` returns the resulting array (unlike `splice`, which returns removed items). `with` validates its index and throws a `RangeError` rather than silently creating holes. The copy methods always produce dense arrays: holes become `undefined`, whereas `slice().reverse()` preserves the hole.",
    },
    {
      id: "mp-state-updates",
      title: "Immutable state updates and structural sharing",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const tasks = [
  { id: 1, text: "write tests", done: false },
  { id: 2, text: "review PR", done: false },
  { id: 3, text: "deploy", done: false },
];

const toggle = (list, id) =>
  list.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
const remove = (list, id) => list.filter((t) => t.id !== id);
const insertAt = (list, index, task) => list.toSpliced(index, 0, task);

const v2 = toggle(tasks, 2);
console.log(v2 !== tasks, v2[1] !== tasks[1], v2[0] === tasks[0]);
console.log(tasks[1].done, v2[1].done);

const v3 = insertAt(remove(v2, 1), 0, { id: 4, text: "plan", done: false });
console.log(v3.map((t) => \`\${t.id}:\${t.done ? "x" : " "}\`));

// The shallow-copy trap: copying the array does not copy the objects
const copy = [...tasks];
copy[0].done = true;
console.log(tasks[0].done);`,
      expectedOutput: `true true true
false true
[ '4: ', '2:x', '3: ' ]
true`,
      explanation: "`toggle` creates a new array and a new object only for the changed task; the other elements are the **same** objects (structural sharing). Identity checks such as `v2[0] === tasks[0]` let React's `memo` skip unchanged rows. The last part shows the trap: spreading copies the array, but `copy[0]` is still the original object, so assigning `done` mutates `tasks[0]` too.",
    },
    {
      id: "mp-quadratic",
      title: "Spotting O(n²) patterns by counting work",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Count element copies instead of timing (timings vary by machine).
function spreadAccumulate(n) {
  let copies = 0;
  Array.from({ length: n }, (_, i) => i).reduce((acc, x) => {
    copies += acc.length;           // [...acc] copies every element so far
    return [...acc, x];
  }, []);
  return copies;
}
function pushAccumulate(n) {
  let writes = 0;
  const out = [];
  for (let i = 0; i < n; i++) { out.push(i); writes++; }
  return writes;
}
console.log(spreadAccumulate(1000), pushAccumulate(1000));

// Membership: array scan vs Set
const allowed = Array.from({ length: 2000 }, (_, i) => "user" + i);
const requests = Array.from({ length: 2000 }, (_, i) => "user" + (i * 3));
let comparisons = 0;
const okArray = requests.filter((r) =>
  allowed.some((a) => { comparisons++; return a === r; }));
const allowedSet = new Set(allowed);
const okSet = requests.filter((r) => allowedSet.has(r));
console.log(okArray.length === okSet.length, comparisons > 1_000_000);`,
      expectedOutput: `499500 1000
true true`,
      explanation: "Spreading the accumulator copies 0 + 1 + … + 999 = 499,500 elements to build a 1,000-element array; `push` does 1,000 writes. With 100,000 elements, the spread version copies about 5 billion elements. The membership check with `some` performs over a million comparisons for 2,000 × 2,000 items, while the `Set` version does one hash lookup per request. Both produce the same answer; only the complexity differs.",
    },
    {
      id: "mp-real-world",
      title: "Real-world: a fast, immutable leaderboard update",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function applyScores(board, updates) {
  // Index updates once: O(m)
  const delta = new Map();
  for (const { player, points } of updates) {
    delta.set(player, (delta.get(player) ?? 0) + points);
  }

  // One pass to update existing rows: O(n), reusing unchanged rows
  const seen = new Set();
  const updated = board.map((row) => {
    seen.add(row.player);
    const d = delta.get(row.player);
    return d ? { ...row, score: row.score + d } : row;
  });

  // Append new players
  for (const [player, points] of delta) {
    if (!seen.has(player)) updated.push({ player, score: points }); // local array: mutation is fine
  }

  // Stable sort of the new array: equal scores keep previous order
  return updated.sort((a, b) => b.score - a.score);
}

const board = [
  { player: "ada", score: 50 },
  { player: "bo", score: 40 },
  { player: "cy", score: 30 },
];
const next = applyScores(board, [
  { player: "cy", points: 15 },
  { player: "dee", points: 45 },
  { player: "cy", points: 5 },
]);

console.log(next.map((r) => \`\${r.player}=\${r.score}\`).join(", "));
console.log(board.map((r) => r.score));
console.log(next.find((r) => r.player === "ada") === board[0]);`,
      expectedOutput: `ada=50, cy=50, dee=45, bo=40
[ 50, 40, 30 ]
true`,
      explanation: "The function never touches its inputs: `map` creates a new array and new objects only for changed rows, so `ada`'s row is reused (identity preserved). Inside the function, the fresh `updated` array is mutated with `push` and `sort` because nobody else can see it yet; this is the pragmatic balance between immutability and speed. Maps and Sets keep the merge O(n + m) (plus one O(n log n) sort) instead of nested scans, and the stable sort keeps `ada` ahead of `cy` at equal scores.",
    },
  ],

  internals: `### Elements kinds in V8

V8 has 21 elements kinds; the six common ones form a lattice:

\`\`\`text
PACKED_SMI_ELEMENTS  →  PACKED_DOUBLE_ELEMENTS  →  PACKED_ELEMENTS
        ↓                        ↓                        ↓
HOLEY_SMI_ELEMENTS   →  HOLEY_DOUBLE_ELEMENTS   →  HOLEY_ELEMENTS
\`\`\`

- **SMI** ("small integer", 31/32-bit) elements are stored tagged inline. **DOUBLE** elements are stored as raw 64-bit floats in a \`FixedDoubleArray\` (no heap allocation per number). **ELEMENTS** stores tagged pointers to any value.
- Transitions are one-way. \`[1, 2, 3]\` is PACKED_SMI; pushing \`4.5\` makes it PACKED_DOUBLE; pushing \`"x"\` makes it PACKED_ELEMENTS forever.
- Reading a hole in a HOLEY array must check the prototype chain (\`Array.prototype\` and \`Object.prototype\` could have an indexed property), which V8 guards with a "no elements on prototypes" protector cell.
- Writing far beyond the length or creating a very sparse array switches to **DICTIONARY_ELEMENTS**, a hash table.
- Special values like \`-0\`, \`NaN\` and \`Infinity\` force DOUBLE even in otherwise-integer arrays.

### Backing store growth

When \`push\` exceeds capacity, V8 allocates a larger backing store (roughly \`old + old / 2 + 16\`) and copies. Geometric growth makes \`push\` **amortised O(1)**. Arrays that shrink a lot may be trimmed.

### Why copies are cheap enough

\`toSorted\`, spread and \`slice\` on packed arrays are implemented as fast memory copies of the backing store (pointers, not objects). Copying 10,000 references takes microseconds. The expensive part of immutability is not copying the array once; it is copying it **once per element** in a loop, which turns O(n) into O(n²).

> [!NOTE]
> Elements kinds are V8 specifics (Chrome, Node.js, Deno, Edge). The general advice (avoid holes, keep element types consistent, avoid quadratic copying) holds in every engine.`,

  mistakes: [
    {
      title: "Assuming sort/reverse return a copy",
      explanation: "`sort` and `reverse` return the same array they mutated. Assigning the result to a new name does not protect the original.",
      wrong: { language: "javascript", code: `const newestFirst = posts.reverse(); // posts is reversed too` },
      right: { language: "javascript", code: `const newestFirst = posts.toReversed();` },
    },
    {
      title: "Mutating state arrays in React",
      explanation: "React compares state by reference. `push` keeps the same array, so `setItems(items)` is a no-op and the UI does not update; other components holding the array see the change unexpectedly.",
      wrong: { language: "jsx", code: `items.push(newItem);\nsetItems(items); // same reference: no re-render` },
      right: { language: "jsx", code: `setItems((prev) => [...prev, newItem]);` },
    },
    {
      title: "Spreading the accumulator inside reduce",
      explanation: "Each step copies everything accumulated so far, making the whole operation O(n²). The accumulator created by `reduce`'s initial value is private, so mutating it is safe.",
      wrong: { language: "javascript", code: `const ids = users.reduce((acc, u) => [...acc, u.id], []);\nconst byId = users.reduce((acc, u) => ({ ...acc, [u.id]: u }), {});` },
      right: { language: "javascript", code: `const ids = users.map((u) => u.id);\nconst byId = Object.fromEntries(users.map((u) => [u.id, u]));` },
    },
    {
      title: "Believing a spread copy is a deep copy",
      explanation: "`[...arr]`, `slice`, `toSorted` and friends copy references. Modifying an object inside the copy modifies the original. Copy the objects you change (`{ ...obj, field }`) or use `structuredClone` for a true deep copy.",
      wrong: { language: "javascript", code: `const draft = [...rows];\ndraft[0].status = "archived"; // rows[0] changed too` },
      right: { language: "javascript", code: `const draft = rows.with(0, { ...rows[0], status: "archived" });` },
    },
    {
      title: "Nested scans over large arrays",
      explanation: "`a.filter((x) => b.includes(x))` is O(n × m). Convert the lookup side to a Set.",
      wrong: { language: "javascript", code: `const common = a.filter((x) => b.includes(x));` },
      right: { language: "javascript", code: `const bSet = new Set(b);\nconst common = a.filter((x) => bSet.has(x));` },
    },
  ],

  bestPractices: [
    "Never mutate arrays you received as arguments or hold in shared state; return new arrays instead.",
    "Use `toSorted`, `toReversed`, `toSpliced` and `with` (ES2023) instead of copy-then-mutate idioms where supported.",
    "Mutate freely inside a function when the array is local and not yet shared: `push` into your own result array.",
    "Update nested data by copying only the path to the change (structural sharing) so identity checks work.",
    "Turn repeated lookups into `Set`/`Map` lookups, and never spread an accumulator inside a loop.",
    "Keep arrays packed and homogeneous: avoid holes, `delete` and mixing types; use typed arrays for large numeric data.",
    "Profile with real data (DevTools Performance panel, `node --cpu-prof`) before rewriting readable chains into hand-tuned loops.",
  ],

  interview: [
    {
      question: "Which array methods mutate the original array?",
      answer: "`push`, `pop`, `shift`, `unshift`, `splice`, `sort`, `reverse`, `fill` and `copyWithin` (plus direct index or `length` assignment). Their ES2023 non-mutating counterparts are `toSpliced`, `toSorted`, `toReversed` and `with`.",
      level: "beginner",
    },
    {
      question: "Why do React and Redux require immutable array updates?",
      answer: "They detect changes by reference equality (`Object.is(prev, next)`). Mutating an array in place keeps the same reference, so React may bail out of rendering and memoised selectors/components return stale results. Creating a new array (with unchanged elements shared) makes the change visible in O(1) and keeps previous states intact for time-travel debugging and concurrent rendering.",
      level: "intermediate",
    },
    {
      question: "What is wrong with `items.reduce((acc, x) => [...acc, x * 2], [])`?",
      answer: "It is O(n²): each iteration allocates a new array and copies every previously accumulated element. It is also just a `map`. Either use `items.map((x) => x * 2)` or push into the accumulator, which is private to the reduce call and safe to mutate.",
      level: "intermediate",
    },
    {
      question: "What are elements kinds in V8 and how can they affect performance?",
      answer: "V8 classifies each array's backing store by content (SMI, DOUBLE, generic ELEMENTS) and density (PACKED vs HOLEY, or DICTIONARY for very sparse arrays). Specific kinds let optimised code read raw values without type checks or hole checks. Transitions are one-way, so introducing a hole, a float into an integer array, or a string into a number array permanently moves the array to a slower, more general kind.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "mp-reducer",
      title: "Immutable list reducer",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write a reducer `tasksReducer(state, action)` for an array of `{ id, text, done }`. Support `{ type: \"add\", task }` (append), `{ type: \"toggle\", id }`, `{ type: \"remove\", id }` and `{ type: \"move\", from, to }` (move by index). Unknown actions return `state` unchanged (the **same** reference). Never mutate `state` or its tasks, and reuse unchanged task objects.",
      requirements: ["No mutation of state or tasks", "Unknown actions return the same reference", "Unchanged tasks keep their identity", "Use immutable patterns (spread, map, filter, toSpliced)"],
      input: `tasksReducer([{ id: 1, text: "a", done: false }], { type: "toggle", id: 1 })`,
      expectedOutput: "[ { id: 1, text: 'a', done: true } ]",
      starter: `function tasksReducer(state, action) {
  switch (action.type) {
    case "add":
      state.push(action.task);
      return state;
    default:
      return state;
  }
}
`,
      hints: [
        "add: `[...state, action.task]`; remove: `state.filter(...)`.",
        "toggle: `state.map((t) => (t.id === action.id ? { ...t, done: !t.done } : t))`.",
        "move: take the item with `state[action.from]`, then `state.toSpliced(action.from, 1).toSpliced(action.to, 0, item)`.",
      ],
      tests: [
        { description: "toggle", call: `tasksReducer([{ id: 1, text: "a", done: false }], { type: "toggle", id: 1 })`, expected: [{ id: 1, text: "a", done: true }] },
        { description: "add", call: `tasksReducer([], { type: "add", task: { id: 2, text: "b", done: false } })`, expected: [{ id: 2, text: "b", done: false }] },
        { description: "remove", call: `tasksReducer([{ id: 1, text: "a", done: false }, { id: 2, text: "b", done: false }], { type: "remove", id: 1 }).map((t) => t.id)`, expected: [2] },
        { description: "move", call: `tasksReducer([{ id: 1 }, { id: 2 }, { id: 3 }], { type: "move", from: 0, to: 2 }).map((t) => t.id)`, expected: [2, 3, 1] },
        { description: "unknown action returns same reference", call: `(() => { const s = []; return tasksReducer(s, { type: "nope" }) === s; })()`, expected: true },
        {
          description: "no mutation and identity reuse",
          call: `(() => { const a = { id: 1, text: "a", done: false }; const b = { id: 2, text: "b", done: false }; const s = [a, b]; const n = tasksReducer(s, { type: "toggle", id: 2 }); tasksReducer(s, { type: "add", task: { id: 3 } }); return [s.length, b.done, n[0] === a, n[1] !== b]; })()`,
          expected: [2, false, true, true],
          hidden: true,
        },
      ],
      solution: `function tasksReducer(state, action) {
  switch (action.type) {
    case "add":
      return [...state, action.task];
    case "toggle":
      return state.map((t) => (t.id === action.id ? { ...t, done: !t.done } : t));
    case "remove":
      return state.filter((t) => t.id !== action.id);
    case "move": {
      const item = state[action.from];
      return state.toSpliced(action.from, 1).toSpliced(action.to, 0, item);
    }
    default:
      return state;
  }
}`,
      explanation: "Every branch returns a new array built with a non-mutating method, and only the toggled task gets a new object; the rest are shared. Returning `state` itself for unknown actions lets callers detect *no change* with `===`. `toSpliced` chains naturally for a move: remove from one index, insert at another, without touching the original.",
    },
    {
      kind: "code",
      id: "mp-dedupe",
      title: "Linear-time deduplication by key",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `dedupeBy(items, key)` that returns a new array keeping the **first** occurrence of each distinct `item[key]` value, in original order. It must run in linear time (no `includes`, `indexOf`, `find`, `some` or `filter` lookups inside the loop) and must handle arrays of 50,000 items quickly.",
      requirements: ["Keep first occurrences in order", "O(n) using a Set", "Do not mutate the input"],
      input: `dedupeBy([{ id: 1, v: "a" }, { id: 2, v: "b" }, { id: 1, v: "c" }], "id")`,
      expectedOutput: "[ { id: 1, v: 'a' }, { id: 2, v: 'b' } ]",
      starter: `function dedupeBy(items, key) {
  return items.filter((item, i) =>
    items.findIndex((other) => other[key] === item[key]) === i);
}
`,
      hints: [
        "Keep a `Set` of keys you have already seen.",
        "Loop once; if the key is new, add it to the Set and push the item to the result.",
        "`Set` uses SameValueZero, so `NaN` keys are deduplicated too.",
      ],
      tests: [
        { description: "keeps first occurrence", call: `dedupeBy([{ id: 1, v: "a" }, { id: 2, v: "b" }, { id: 1, v: "c" }], "id")`, expected: [{ id: 1, v: "a" }, { id: 2, v: "b" }] },
        { description: "empty input", call: `dedupeBy([], "id")`, expected: [] },
        { description: "string keys", call: `dedupeBy([{ t: "x" }, { t: "y" }, { t: "x" }, { t: "z" }], "t").map((o) => o.t)`, expected: ["x", "y", "z"] },
        {
          description: "50,000 items with many duplicates run in linear time",
          call: `(() => { const big = Array.from({ length: 50000 }, (_, i) => ({ id: i % 25000 })); const start = Date.now(); const r = dedupeBy(big, "id"); return [r.length, Date.now() - start < 500]; })()`,
          expected: [25000, true],
          hidden: true,
        },
      ],
      solution: `function dedupeBy(items, key) {
  const seen = new Set();
  const result = [];
  for (const item of items) {
    const k = item[key];
    if (!seen.has(k)) {
      seen.add(k);
      result.push(item);
    }
  }
  return result;
}`,
      explanation: "The starter is correct but O(n²): `findIndex` rescans from the start for each element (over 600 million comparisons for 50,000 items). A `Set` makes each *have I seen this key?* check O(1) on average, so the whole pass is O(n). Pushing into a local `result` array is safe mutation: the array is private until it is returned.",
    },
  ],

  quiz: [
    {
      id: "mp-q-sort-identity",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this log?",
      code: { language: "javascript", code: `const a = [2, 1];\nconst b = a.sort();\nconsole.log(a, a === b);` },
      options: ["[ 2, 1 ] false", "[ 1, 2 ] true", "[ 1, 2 ] false", "[ 2, 1 ] true"],
      answer: 1,
      explanation: "`sort` sorts in place and returns the same array object.",
    },
    {
      id: "mp-q-mutators",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which of these leave the original array unchanged? (Select all that apply)",
      options: ["toSorted", "reverse", "with", "fill", "concat", "splice"],
      answers: [0, 2, 4],
      explanation: "`toSorted`, `with` and `concat` return new arrays. `reverse`, `fill` and `splice` mutate.",
    },
    {
      id: "mp-q-tospliced",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `[1, 2, 3].toSpliced(1, 1)` return?",
      options: ["[ 2 ]", "[ 1, 3 ]", "[ 1, 2, 3 ]", "undefined"],
      answer: 1,
      explanation: "Unlike `splice`, which returns the removed elements, `toSpliced` returns the new array with the change applied.",
    },
    {
      id: "mp-q-shallow",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "After `const copy = [...users]; copy[0].name = \"X\";`, the original `users[0].name` is still unchanged.",
      answer: false,
      explanation: "Spread makes a shallow copy: `copy[0]` and `users[0]` are the same object. Replace the object instead: `copy[0] = { ...copy[0], name: \"X\" }`.",
    },
    {
      id: "mp-q-react-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A React list does not update after clicking *Add*. Why?",
      code: { language: "jsx", code: `function onAdd(item) {\n  items.push(item);\n  setItems(items);\n}` },
      options: [
        "`push` is asynchronous",
        "The state array is mutated and passed back with the same reference, so React sees no change",
        "`setItems` only accepts functions",
        "React cannot store arrays in state",
      ],
      answer: 1,
      explanation: "React compares the new state with `Object.is`. The same array reference means *no change*, so it can skip the re-render. Use `setItems((prev) => [...prev, item])`.",
    },
    {
      id: "mp-q-complexity",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "`const merged = rows.reduce((acc, r) => ({ ...acc, [r.id]: r }), {})` is slow for 50,000 rows. What is the time complexity and the best fix?",
      options: [
        "O(n); it is slow because of garbage collection only",
        "O(n²); use `Object.fromEntries(rows.map((r) => [r.id, r]))` or assign into the accumulator",
        "O(n log n); sort the rows first",
        "O(n²); replace `reduce` with `forEach` and the same spread",
      ],
      answer: 1,
      explanation: "Each step copies every key accumulated so far, giving 1 + 2 + … + n copies. Building the object once (or mutating the private accumulator) is O(n).",
    },
    {
      id: "mp-q-holey",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "In V8, which action permanently moves `const a = [1, 2, 3]` from PACKED_SMI_ELEMENTS to a HOLEY kind?",
      options: ["`a.push(4)`", "`a[10] = 4`", "`a.map((x) => x * 2)`", "`a.includes(2)`"],
      answer: 1,
      explanation: "Writing beyond the end leaves holes at indices 3–9, transitioning to HOLEY_SMI_ELEMENTS. Transitions are one-way, so the array stays holey even if the holes are later filled.",
    },
  ],

  recap: [
    "Mutators: push, pop, shift, unshift, splice, sort, reverse, fill, copyWithin, index/length assignment.",
    "ES2023 copies: `toSorted`, `toReversed`, `toSpliced`, `with`; they return dense new arrays.",
    "All array copies are shallow: copy changed objects too, and share unchanged ones (structural sharing).",
    "Immutability matters at boundaries (arguments, shared state, caches); local arrays can be mutated freely.",
    "Avoid O(n²): no accumulator spreading, no `includes`/`find` inside loops over large data, no repeated `shift`.",
    "Keep arrays packed and homogeneous so engines can use fast elements kinds; avoid holes and `delete`.",
    "Profile before micro-optimising readable code.",
  ],

  flashcards: [
    { id: "mp-fc-copy-methods", kind: "syntax", front: "Non-mutating versions of sort, reverse, splice and index assignment", back: "`toSorted`, `toReversed`, `toSpliced`, `with(index, value)` (ES2023)." },
    { id: "mp-fc-structural", kind: "definition", front: "What is structural sharing?", back: "Creating a new version of a data structure that reuses (shares references to) all unchanged parts and copies only the changed path." },
    { id: "mp-fc-reduce-spread", kind: "mistake", front: "Why is `reduce((acc, x) => [...acc, x], [])` slow?", back: "It copies the whole accumulator every step: O(n²). Use `map` or `push`." },
    { id: "mp-fc-elements-kinds", kind: "concept", front: "PACKED vs HOLEY arrays in V8", back: "Packed arrays have no holes and skip hole checks; holey arrays must check each read and may consult the prototype chain. Transitions are one-way." },
    { id: "mp-fc-react", kind: "interview", front: "Why does `state.push(x); setState(state)` not re-render?", back: "React compares by reference; it is the same array, so no change is detected." },
  ],

  references: [
    { label: "MDN: Array (copying methods and mutating methods)", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array#copying_methods_and_mutating_methods" },
    { label: "MDN: Array.prototype.toSorted()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted" },
    { label: "MDN: Array.prototype.with()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/with" },
    { label: "react.dev: Updating Arrays in State", url: "https://react.dev/learn/updating-arrays-in-state" },
    { label: "V8 blog: Elements kinds in V8", url: "https://v8.dev/blog/elements-kinds" },
  ],
};

export default mutationAndPerformance;
