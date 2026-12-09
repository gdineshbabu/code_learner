import type { Lesson } from "@/types/content";

const mapSetWeakMapWeakSet: Lesson = {
  slug: "map-set-weakmap-weakset",
  title: "Map, Set, WeakMap and WeakSet",
  level: "advanced",
  minutes: 35,
  summary: "Choose the right keyed collection: Map and Set for ordered, any-type keys and fast membership, WeakMap and WeakSet for object-keyed data that must not keep objects alive.",
  objectives: [
    "Explain when a Map is a better choice than a plain object",
    "Use Set for de-duplication, membership tests and ES2025 set operations",
    "Describe how SameValueZero decides key equality",
    "Explain what 'weak' means for WeakMap/WeakSet and why they are not iterable",
    "Apply WeakMap to caches and per-object private data without memory leaks",
  ],
  keyConcepts: ["Map", "Set", "SameValueZero", "Insertion order", "Set methods (union, intersection, difference)", "WeakMap", "WeakSet", "Garbage collection", "Ephemeron", "WeakRef"],

  what: `ES2015 added four keyed collections:

- **\`Map\`**: key → value pairs where **keys can be any value** (objects, functions, \`NaN\`, numbers…). Remembers insertion order and knows its \`size\`.
- **\`Set\`**: a collection of **unique values**, also in insertion order.
- **\`WeakMap\`**: like a Map, but keys must be objects (or non-registered symbols) and are held **weakly**: an entry does not stop its key from being garbage-collected.
- **\`WeakSet\`**: a set of objects held weakly; it only answers "have I seen this object?".

Maps and Sets are iterable and inspectable. Weak collections are deliberately **not iterable and have no size**, because their contents can change whenever the garbage collector runs.`,

  why: `Plain objects were long used as dictionaries, with real drawbacks: keys are coerced to strings (\`obj[1]\` and \`obj["1"]\` are the same key, every object key becomes \`"[object Object]"\`), inherited keys like \`constructor\` or \`__proto__\` can collide with data, there is no cheap \`size\`, and frequent additions and deletions are not what objects are optimised for.

\`Map\` and \`Set\` fix all of this. The weak variants solve a different, production-critical problem: **associating data with objects you do not own without leaking memory**. Caching a computed value per DOM node, per request object or per React component instance in a normal Map keeps every one of those objects alive forever. A WeakMap lets the cache entry disappear when the object does.`,

  how: `Both \`Map\` and \`Set\` are **hash tables** that also preserve insertion order. Key lookup uses the **SameValueZero** algorithm: like \`===\`, except that \`NaN\` equals \`NaN\` (and \`+0\` equals \`-0\`). Objects are compared by **identity**, so two different \`{ id: 1 }\` objects are two different keys.

\`get\`, \`set\`, \`has\` and \`delete\` run in amortised constant time, and iteration (\`for...of\`, \`keys()\`, \`values()\`, \`entries()\`, \`forEach\`) visits entries in insertion order. Updating an existing key keeps its original position.

A **WeakMap** entry is an *ephemeron*: the value is kept alive only as long as the key is reachable from somewhere else. When the last outside reference to the key goes away, the garbage collector may remove the entry (and the value, if nothing else references it). Because collection timing is unobservable by design, the API only offers \`get\`, \`set\`, \`has\` and \`delete\`.`,

  subtopics: [
    {
      title: "Map vs plain object",
      body: `| | \`Map\` | Plain object |
|---|---|---|
| Key types | Any value | Strings and symbols (others coerced to string) |
| Order | Insertion order | Integer-like keys first (ascending), then strings in insertion order |
| Size | \`map.size\` | \`Object.keys(obj).length\` (O(n)) |
| Inherited keys | None | Prototype keys (\`toString\`, \`constructor\`) unless \`Object.create(null)\` |
| Iteration | Directly iterable | Needs \`Object.entries\` |
| JSON | Not serialised (convert with \`Object.fromEntries\`) | Native |

Use **objects** for fixed-shape records (a user, a config) and JSON data. Use **Maps** for dynamic dictionaries: lookups keyed by IDs or objects, counters, caches, and anything with frequent inserts and deletes. Convert with \`new Map(Object.entries(obj))\` and \`Object.fromEntries(map)\`.`,
      code: {
        language: "javascript",
        code: `const scores = new Map();
scores.set("ada", 3).set("linus", 5); // set returns the map: chainable
scores.set("ada", 4);                 // update keeps the original position
console.log(scores.get("ada"), scores.size, [...scores.keys()]);
// 4 2 [ 'ada', 'linus' ]`,
      },
    },
    {
      title: "Set: uniqueness, membership and set algebra",
      body: `\`new Set(iterable)\` removes duplicates (using SameValueZero), so \`[...new Set(array)]\` is the idiomatic de-duplication. \`set.has(x)\` is O(1) on average, compared with O(n) for \`array.includes(x)\`, which matters inside loops.

**ES2025 set methods** (Node.js 22+, all current browsers) add set algebra that returns new Sets: \`a.union(b)\`, \`a.intersection(b)\`, \`a.difference(b)\`, \`a.symmetricDifference(b)\`, and the predicates \`a.isSubsetOf(b)\`, \`a.isSupersetOf(b)\`, \`a.isDisjointFrom(b)\`. On older runtimes, write them with \`filter\` and \`has\`.`,
      code: {
        language: "javascript",
        code: `const admins = new Set(["ada", "grace"]);
const online = new Set(["grace", "linus"]);
console.log(admins.intersection(online)); // Set(1) { 'grace' }
console.log(admins.union(online).size);   // 3`,
      },
    },
    {
      title: "SameValueZero and object identity",
      body: `Collections compare keys with **SameValueZero**: \`NaN\` matches \`NaN\` (unlike \`===\`), \`0\` matches \`-0\`, and everything else uses strict equality. There is no implicit conversion, so the number \`1\` and the string \`"1"\` are different keys.

Objects are matched by reference. \`map.set({ id: 1 }, "a")\` followed by \`map.get({ id: 1 })\` returns \`undefined\` because the second literal is a new object. If you need value-based keys, derive a primitive key (\`user.id\`, or a stable string such as \`x + "," + y\`) or keep a reference to the original object.`,
    },
    {
      title: "WeakMap and WeakSet: data that lives only as long as its key",
      body: `A WeakMap's keys must be objects (or, since ES2023, non-registered symbols). Holding a key in a WeakMap does **not** count as a reference for garbage collection. When the key becomes unreachable, the entry can be removed automatically.

Typical uses:

- **Per-object caches/memoisation**: cache a derived value per object (a parsed request, a DOM node's measurements) without a manual cleanup step.
- **Private data** for objects (the pre-\`#private\` pattern, still used to attach data to objects you do not control).
- **WeakSet for tagging**: "already processed", "visited" sets in graph walks or deep clones, or branding objects created by your factory.

Because entries can vanish at any time, WeakMaps and WeakSets have no \`size\`, \`clear\`, \`keys\` or iteration.`,
    },
    {
      title: "WeakRef and FinalizationRegistry (brief)",
      body: `ES2021 added lower-level tools: \`new WeakRef(obj)\` holds a weak reference whose \`deref()\` returns the object or \`undefined\` once collected, and \`FinalizationRegistry\` lets you register a callback that *may* run after an object is collected. Both are non-deterministic: callbacks may run late or never. The TC39 proposal itself advises avoiding them where possible; prefer WeakMap/WeakSet, which give the memory behaviour you want without exposing GC timing.`,
    },
  ],

  syntax: {
    body: "The core API of the four collections.",
    code: {
      language: "javascript",
      code: `// Map
const m = new Map([["a", 1]]);      // from any iterable of [key, value]
m.set(key, value); m.get(key); m.has(key); m.delete(key); m.clear();
m.size; m.keys(); m.values(); m.entries(); m.forEach((v, k) => {});
Map.groupBy(items, (item) => item.type); // ES2024: Map of arrays

// Set
const s = new Set([1, 2, 2]);       // Set(2) { 1, 2 }
s.add(3); s.has(3); s.delete(3); s.size;
s.union(other); s.intersection(other); s.difference(other); // ES2025

// WeakMap / WeakSet: object keys, no size, not iterable
const wm = new WeakMap(); wm.set(obj, data); wm.get(obj); wm.has(obj); wm.delete(obj);
const ws = new WeakSet(); ws.add(obj); ws.has(obj); ws.delete(obj);`,
    },
  },

  examples: [
    {
      id: "msw-map-vs-object",
      title: "Why plain objects make poor dictionaries",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const objDict = {};
const keyA = { id: 1 };
const keyB = { id: 2 };
objDict[keyA] = "first";
objDict[keyB] = "second";          // both keys become "[object Object]"
console.log(Object.keys(objDict), objDict[keyA]);

objDict[1] = "number";
console.log(objDict["1"]);          // number keys are strings too
console.log("constructor" in objDict); // inherited key collides with data lookups

const map = new Map();
map.set(keyA, "first").set(keyB, "second").set(1, "number").set("1", "string");
console.log(map.get(keyA), map.get(keyB), map.get(1), map.get("1"));
console.log(map.size, map.has("constructor"));`,
      expectedOutput: `[ '[object Object]' ] second
number
true
first second number string
4 false`,
      explanation: "Object keys are coerced to strings, so different objects overwrite each other and `1` and `\"1\"` are the same key. The prototype also leaks in through `in` checks. A Map keeps the original key values, compares objects by identity, has no inherited entries and tracks its size.",
    },
    {
      id: "msw-samevaluezero",
      title: "Key equality: SameValueZero and identity",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const m = new Map();
m.set(NaN, "not a number");
console.log(m.get(NaN), NaN === NaN, [NaN].indexOf(NaN), [NaN].includes(NaN));

m.set(0, "zero");
console.log(m.get(-0));

m.set({ id: 1 }, "lost");
console.log(m.get({ id: 1 }));      // different object

const point = (x, y) => x + "," + y;  // derive a primitive key for value semantics
const grid = new Map([[point(2, 3), "tree"]]);
console.log(grid.get(point(2, 3)));

console.log([...new Set([3, 1, 3, NaN, NaN, "1", 1])]);`,
      expectedOutput: `not a number false -1 true
zero
undefined
tree
[ 3, 1, NaN, '1' ]`,
      explanation: "Maps and Sets use SameValueZero, the same algorithm as `Array.prototype.includes`: `NaN` finds `NaN` and `-0` finds `0`. `indexOf` uses `===`, so it cannot find `NaN`. Objects are matched by reference, so value-like keys need a derived primitive. The Set keeps first-seen order and does not coerce `\"1\"` to `1`.",
    },
    {
      id: "msw-set-ops",
      title: "Set algebra for permissions",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const required = new Set(["read", "write", "deploy"]);
const granted = new Set(["read", "write", "billing"]);

console.log(required.isSubsetOf(granted));
console.log(required.difference(granted));        // missing permissions
console.log(granted.difference(required));        // extra permissions
console.log(required.intersection(granted));
console.log(required.symmetricDifference(granted));
console.log([...required.union(granted)].sort());

// Fallback for runtimes without ES2025 set methods
const missing = [...required].filter((p) => !granted.has(p));
console.log(missing);`,
      expectedOutput: `false
Set(1) { 'deploy' }
Set(1) { 'billing' }
Set(2) { 'read', 'write' }
Set(2) { 'deploy', 'billing' }
[ 'billing', 'deploy', 'read', 'write' ]
[ 'deploy' ]`,
      explanation: "The ES2025 methods return new Sets and leave the originals untouched. They express permission checks, feature-flag diffs and tag filtering directly. The `filter` + `has` fallback is O(n) because `has` is O(1); the same logic with `includes` on arrays would be O(n × m).",
    },
    {
      id: "msw-weakmap-cache",
      title: "Per-object cache with WeakMap",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const statsCache = new WeakMap();
let computations = 0;

function getStats(dataset) {
  if (statsCache.has(dataset)) return statsCache.get(dataset);
  computations++;
  const values = dataset.values;
  const sum = values.reduce((a, b) => a + b, 0);
  const stats = { count: values.length, mean: sum / values.length, max: Math.max(...values) };
  statsCache.set(dataset, stats);
  return stats;
}

let report = { name: "latency", values: [120, 80, 100] };
console.log(getStats(report));
console.log(getStats(report) === getStats(report), computations);

// When the last reference to report goes away, the cache entry becomes
// collectable: no manual eviction, no leak.
report = null;

console.log(statsCache);
try {
  statsCache.set("latency", {});
} catch (err) {
  console.log(err.name);
}`,
      expectedOutput: `{ count: 3, mean: 100, max: 120 }
true 1
WeakMap { <items unknown> }
TypeError`,
      explanation: "The cache is keyed by the dataset object itself, so repeated calls reuse the computed result. With a regular `Map`, the cache would hold every dataset forever; with a WeakMap, the entry is dropped automatically once the dataset is unreachable elsewhere. The contents cannot be listed (inspection shows `<items unknown>`), and primitive keys are rejected with a `TypeError` because a primitive can never become unreachable.",
    },
    {
      id: "msw-weakset-cycles",
      title: "Real-world: cycle-safe deep traversal with WeakSet, grouping with Map.groupBy",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function countNodes(root) {
  const seen = new WeakSet();
  let count = 0;
  (function visit(node) {
    if (node === null || typeof node !== "object" || seen.has(node)) return;
    seen.add(node);
    count++;
    for (const value of Object.values(node)) visit(value);
  })(root);
  return count;
}

const a = { name: "a" };
const b = { name: "b", parent: a };
a.child = b;          // cycle a -> b -> a
a.self = a;           // self-reference
console.log(countNodes(a));

const orders = [
  { id: 1, status: "paid", total: 30 },
  { id: 2, status: "pending", total: 12 },
  { id: 3, status: "paid", total: 8 },
];
const byStatus = Map.groupBy(orders, (o) => o.status);
for (const [status, list] of byStatus) {
  console.log(status, list.map((o) => o.id), list.reduce((s, o) => s + o.total, 0));
}`,
      expectedOutput: `2
paid [ 1, 3 ] 38
pending [ 2 ] 12`,
      explanation: "A `WeakSet` is ideal for 'visited' tracking: it handles cycles and does not keep the traversed objects alive after the function returns. `Map.groupBy` (ES2024, Node.js 21+) groups items into a Map of arrays, keeping first-seen key order, and works with any key type, unlike `Object.groupBy`.",
    },
  ],

  internals: `### Deterministic hash tables

The spec requires Maps and Sets to iterate in insertion order, so engines cannot use a plain hash table. V8 uses an **OrderedHashTable** (based on Tyler Close's deterministic hash table design): entries are stored in an array in insertion order, and a separate bucket array of chain heads maps hashes to entry indexes. Lookups go through the buckets; iteration just walks the entry array. Deleting an entry leaves a hole that is compacted when the table is rehashed, and live iterators are updated so iteration during mutation is well defined (entries added during iteration are visited; deleted ones are skipped).

Hashes for objects are random numbers generated lazily and stored on the object (in V8, in the properties backing store or a hidden slot), which is why object keys hash in O(1) without inspecting their contents. Strings cache their hash; numbers are hashed by value.

### Ephemerons and weak collections

A WeakMap entry is an **ephemeron**: the garbage collector treats the value as reachable *only if* the key is reachable through some other path. V8's marking phase handles this with an iterative fix-point: it marks normal references, then repeatedly marks values of WeakMap entries whose keys turned out to be live, until nothing changes. Entries whose keys stayed unmarked are cleared. This is more expensive than normal marking, which is one reason weak collections are not a default choice.

> [!NOTE]
> Garbage collection timing is unspecified. Code must never depend on *when* a WeakMap entry disappears, which is exactly why the API exposes no size or iteration.`,

  mistakes: [
    {
      title: "Using bracket syntax on a Map",
      explanation: "`map[key] = value` sets an ordinary property on the Map object. It is not an entry: `get`, `has`, `size` and iteration ignore it.",
      wrong: { language: "javascript", code: `const m = new Map();\nm["a"] = 1;\nconsole.log(m.get("a"), m.size); // undefined 0` },
      right: { language: "javascript", code: `const m = new Map();\nm.set("a", 1);\nconsole.log(m.get("a"), m.size); // 1 1` },
    },
    {
      title: "Expecting object keys to match by value",
      explanation: "Maps and Sets compare objects by identity. `new Set([{ id: 1 }, { id: 1 }])` has size 2. De-duplicate objects by a primitive key instead, for example `new Map(items.map((i) => [i.id, i]))`.",
      wrong: { language: "javascript", code: `const seen = new Set();\nseen.add({ id: 1 });\nseen.has({ id: 1 }); // false` },
      right: { language: "javascript", code: `const seen = new Set();\nseen.add(user.id);\nseen.has(user.id); // true` },
    },
    {
      title: "Serialising a Map with JSON.stringify",
      explanation: "`JSON.stringify(new Map([[\"a\", 1]]))` produces `\"{}\"` because Map entries are not own enumerable properties. Convert first with `Object.fromEntries(map)` (string keys) or `[...map]` (entry arrays), and rebuild with `new Map(...)` on the way back.",
    },
    {
      title: "Caching per-object data in a regular Map",
      explanation: "A Map keeps strong references to its keys. A module-level `Map` keyed by request objects, DOM nodes or component instances grows forever and keeps all of them alive: a classic memory leak. Use a `WeakMap` when the key's lifetime should control the entry's lifetime.",
    },
    {
      title: "Trying to iterate or count a WeakMap",
      explanation: "Weak collections have no `size`, `keys()` or `forEach` by design. If you need to enumerate entries, you need strong references, so use a `Map` and manage eviction (LRU, TTL) explicitly.",
    },
  ],

  bestPractices: [
    "Use objects for fixed-shape records and JSON; use `Map` for dynamic dictionaries, non-string keys and frequent insert/delete.",
    "Use `Set` (or the ES2025 set methods) for membership tests and set algebra instead of `array.includes` in loops.",
    "Use `WeakMap` for caches and metadata keyed by objects whose lifetime you do not control; use `WeakSet` for visited/branding checks.",
    "Bound regular Map caches with an eviction policy (LRU by re-inserting on access and deleting the first key, or TTL).",
    "Convert at the edges: `Object.fromEntries(map)` before `JSON.stringify`, `new Map(Object.entries(json))` after parsing.",
    "Avoid `WeakRef` and `FinalizationRegistry` for program logic; they expose non-deterministic GC behaviour.",
  ],

  interview: [
    {
      question: "When would you use a Map instead of an object?",
      answer: "When keys are not strings (objects, numbers you do not want coerced), when the set of keys is dynamic with frequent additions and deletions, when you need insertion order and `size` cheaply, or when keys come from users and could collide with prototype keys like `__proto__` or `constructor`. Objects remain better for fixed-shape records and JSON.",
      level: "intermediate",
    },
    {
      question: "What does 'weak' mean in WeakMap, and why can't you iterate one?",
      answer: "The WeakMap does not keep its keys alive: if the only remaining reference to a key object is the WeakMap entry, the garbage collector can collect the key and remove the entry. Since GC timing is non-deterministic, exposing iteration or `size` would make program behaviour depend on when GC runs, so the API only allows lookups by a key you already hold.",
      level: "advanced",
    },
    {
      question: "How do Map and Set decide whether two keys are equal?",
      answer: "With SameValueZero: strict equality without type coercion, except that `NaN` is equal to `NaN` and `+0` equals `-0`. Objects are compared by reference identity, not structure.",
      level: "intermediate",
    },
    {
      question: "Give a real-world use case for WeakSet.",
      answer: "Tracking visited objects in a recursive traversal or deep clone to handle cycles, marking DOM nodes that already have listeners attached, or branding objects created by a trusted factory (`trusted.has(obj)`). In all cases the set must not prevent those objects from being collected.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "msw-ex-lru",
      title: "LRU cache with Map",
      difficulty: "hard",
      language: "javascript",
      prompt: "Implement `class LRUCache` with a `capacity` constructor argument and methods `get(key)` and `put(key, value)`. `get` returns the value or `-1` and marks the key as most recently used. `put` inserts or updates; if the cache exceeds `capacity`, evict the **least recently used** key. Add a `keys()` method returning an array of keys from least to most recently used. Use a single `Map` and its insertion order.",
      requirements: ["`get` and `put` in O(1) average time", "Updating an existing key makes it most recently used", "Evict exactly one key when over capacity"],
      input: "const c = new LRUCache(2); c.put('a', 1); c.put('b', 2); c.get('a'); c.put('c', 3); c.keys()",
      expectedOutput: "[ 'a', 'c' ]",
      starter: `class LRUCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.map = new Map();
  }
  get(key) {
    return this.map.has(key) ? this.map.get(key) : -1;
  }
  put(key, value) {
    this.map.set(key, value);
  }
  keys() {
    return [...this.map.keys()];
  }
}
`,
      hints: [
        "A Map iterates in insertion order, so its first key is the oldest.",
        "To mark a key as recently used, `delete` it and `set` it again so it moves to the end.",
        "On overflow, evict `this.map.keys().next().value`.",
      ],
      tests: [
        { description: "evicts least recently used", call: "(() => { const c = new LRUCache(2); c.put('a', 1); c.put('b', 2); c.get('a'); c.put('c', 3); return c.keys(); })()", expected: ["a", "c"] },
        { description: "get returns -1 for evicted key", call: "(() => { const c = new LRUCache(2); c.put('a', 1); c.put('b', 2); c.put('c', 3); return [c.get('a'), c.get('b'), c.get('c')]; })()", expected: [-1, 2, 3] },
        { description: "updating moves key to most recent", call: "(() => { const c = new LRUCache(2); c.put('a', 1); c.put('b', 2); c.put('a', 10); c.put('c', 3); return [c.keys(), c.get('a')]; })()", expected: [["a", "c"], 10] },
        { description: "capacity 1", call: "(() => { const c = new LRUCache(1); c.put(1, 'x'); c.put(2, 'y'); return [c.get(1), c.get(2), c.keys()]; })()", expected: [-1, "y", [2]], hidden: true },
      ],
      solution: `class LRUCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.map = new Map();
  }
  get(key) {
    if (!this.map.has(key)) return -1;
    const value = this.map.get(key);
    this.map.delete(key);      // move to the end (most recent)
    this.map.set(key, value);
    return value;
  }
  put(key, value) {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.capacity) {
      const oldest = this.map.keys().next().value;
      this.map.delete(oldest);
    }
  }
  keys() {
    return [...this.map.keys()];
  }
}`,
      explanation: "Map insertion order doubles as the recency list: deleting and re-setting a key moves it to the end, and the first key from `keys()` is the least recently used. All operations are O(1) on average, which is why this is the standard JavaScript LRU implementation (and the core of libraries like `lru-cache`).",
    },
    {
      kind: "code",
      id: "msw-ex-memo-weak",
      title: "Memoise by object identity with WeakMap",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `memoizeByObject(fn)` that returns a function taking a single **object** argument. The result of `fn(obj)` must be cached per object in a `WeakMap`, so `fn` runs only once per object. Expose the number of real calls as a `calls` property on the returned function (update it every time `fn` actually runs). If the argument is not an object (or is `null`), call `fn` directly without caching.",
      requirements: ["Use a WeakMap for the cache", "Cache by identity, not by structure", "Bypass the cache for primitives and null", "Track real calls in `memoized.calls`"],
      input: "const area = memoizeByObject((r) => r.w * r.h); const r = { w: 2, h: 3 }; area(r); area(r); area.calls",
      expectedOutput: "1",
      starter: `function memoizeByObject(fn) {
  const memoized = (obj) => fn(obj);
  memoized.calls = 0;
  return memoized;
}
`,
      hints: [
        "Create `const cache = new WeakMap()` inside `memoizeByObject` so each memoised function has its own cache.",
        "Check `typeof obj === \"object\" && obj !== null` (functions could be allowed too) before touching the WeakMap; primitive keys throw.",
        "On a miss: increment `memoized.calls`, compute, `cache.set(obj, result)`, return result.",
      ],
      tests: [
        { description: "computes once per object", call: "(() => { const area = memoizeByObject((r) => r.w * r.h); const r = { w: 2, h: 3 }; return [area(r), area(r), area.calls]; })()", expected: [6, 6, 1] },
        { description: "structurally equal objects are separate entries", call: "(() => { const f = memoizeByObject((o) => o.v * 2); f({ v: 1 }); f({ v: 1 }); return f.calls; })()", expected: 2 },
        { description: "primitives bypass the cache", call: "(() => { const f = memoizeByObject((x) => String(x)); return [f(5), f(5), f(null), f.calls]; })()", expected: ["5", "5", "null", 3] },
        { description: "caches falsy results too", call: "(() => { const f = memoizeByObject(() => 0); const o = {}; f(o); f(o); return f.calls; })()", expected: 1, hidden: true },
      ],
      solution: `function memoizeByObject(fn) {
  const cache = new WeakMap();
  const memoized = (obj) => {
    const cacheable = (typeof obj === "object" && obj !== null) || typeof obj === "function";
    if (!cacheable) {
      memoized.calls++;
      return fn(obj);
    }
    if (cache.has(obj)) return cache.get(obj);
    memoized.calls++;
    const result = fn(obj);
    cache.set(obj, result);
    return result;
  };
  memoized.calls = 0;
  return memoized;
}`,
      explanation: "Using `has` rather than checking `get(obj) !== undefined` ensures falsy results (0, \"\", false, undefined) are still cached. The WeakMap means memoised results never outlive their input objects, so the function can be used on short-lived objects (requests, parsed documents) without a leak. Primitives cannot be WeakMap keys, so they skip the cache.",
    },
  ],

  quiz: [
    {
      id: "msw-q-size",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const s = new Set([1, "1", 1, NaN, NaN, {}, {}]);\nconsole.log(s.size);` },
      options: ["3", "4", "5", "7"],
      answer: 2,
      optionNotes: ["`\"1\"` and `1` are different values: no coercion.", "The two `{}` literals are different objects.", null, "Duplicates of `1` and `NaN` are removed."],
      explanation: "Unique values: `1`, `\"1\"`, `NaN` (SameValueZero treats NaN as equal to itself), and two distinct objects. Total 5.",
    },
    {
      id: "msw-q-bracket-bug",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "Why does `counts.get(\"apple\")` return `undefined`?",
      code: { language: "javascript", code: `const counts = new Map();\nfor (const fruit of ["apple", "apple"]) {\n  counts[fruit] = (counts[fruit] ?? 0) + 1;\n}\nconsole.log(counts.get("apple"));` },
      options: [
        "Maps cannot store numbers",
        "Bracket assignment sets a plain property on the Map object, not an entry",
        "`??` does not work with Maps",
        "The loop never runs",
      ],
      answer: 1,
      explanation: "Map entries are only accessible via `set`/`get`. `counts[fruit] = …` creates an ordinary property. Use `counts.set(fruit, (counts.get(fruit) ?? 0) + 1)`.",
    },
    {
      id: "msw-q-weak-iterate",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "You can list all keys currently stored in a WeakMap with `[...weakMap.keys()]`.",
      answer: false,
      explanation: "WeakMaps have no `keys()`, `size` or iteration because entries can disappear at any time during garbage collection. You can only look up a key you already hold.",
    },
    {
      id: "msw-q-choose",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A rendering library wants to remember the last measured size of each DOM element it has seen. Elements are frequently removed from the page. Which structure fits best?",
      options: ["A plain object keyed by element id", "A `Map` keyed by element", "A `WeakMap` keyed by element", "An array of `[element, size]` pairs"],
      answer: 2,
      optionNotes: ["Elements may not have ids, and entries would never be cleaned up.", "A Map keeps removed elements alive forever: a memory leak.", null, "Lookups are O(n) and it leaks just like a Map."],
      explanation: "A WeakMap associates data with each element and lets entries disappear automatically when an element is removed and no longer referenced.",
    },
    {
      id: "msw-q-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "javascript", code: `const m = new Map([["b", 1], ["a", 2]]);\nm.set("c", 3);\nm.set("b", 4);\nm.delete("a");\nm.set("a", 5);\nconsole.log([...m.keys()].join(""));` },
      options: ["abc", "bca", "cba", "bac"],
      answer: 1,
      explanation: "Updating `b` keeps its original position. Deleting `a` and setting it again appends it at the end. Order: b, c, a.",
    },
    {
      id: "msw-q-weak-keys",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which values can be used as WeakMap keys in current JavaScript? (Select all that apply)",
      options: ["`{}`", "`function () {}`", "`\"user-1\"`", "`Symbol(\"tag\")`", "`Symbol.for(\"tag\")`"],
      answers: [0, 1, 3],
      explanation: "Keys must be collectable: objects (functions are objects) and, since ES2023, non-registered symbols. Strings and registered symbols (`Symbol.for`) can never become unreachable, so they are rejected with a TypeError.",
    },
  ],

  recap: [
    "`Map`: any-type keys, insertion order, `size`, no prototype collisions; use it for dynamic dictionaries.",
    "`Set`: unique values with O(1) `has`; ES2025 adds `union`, `intersection`, `difference` and subset checks.",
    "Keys are compared with SameValueZero: `NaN` equals `NaN`, objects by identity, no type coercion.",
    "Use `.set/.get`, never bracket syntax, with Maps; convert with `Object.fromEntries` before JSON.",
    "`WeakMap`/`WeakSet` hold object keys weakly: entries vanish when keys become unreachable.",
    "Weak collections are not iterable and have no size because GC timing is unobservable.",
    "Use WeakMap for per-object caches and private data, WeakSet for visited/branding checks.",
  ],

  flashcards: [
    { id: "msw-fc-svz", kind: "definition", front: "What is SameValueZero?", back: "The equality used by Map, Set and `includes`: like `===` but `NaN` equals `NaN` (and `+0` equals `-0`)." },
    { id: "msw-fc-weak", kind: "concept", front: "What does a WeakMap entry keep alive?", back: "Nothing on its own: the value stays alive only while the key is reachable elsewhere (an ephemeron)." },
    { id: "msw-fc-dedupe", kind: "syntax", front: "Idiomatic way to de-duplicate an array of primitives?", back: "`[...new Set(array)]` (keeps first-seen order)." },
    { id: "msw-fc-json", kind: "mistake", front: "What does `JSON.stringify(new Map([[\"a\", 1]]))` return?", back: "`\"{}\"`. Convert with `Object.fromEntries(map)` first." },
    { id: "msw-fc-lru", kind: "interview", front: "How do you build an O(1) LRU cache in JavaScript?", back: "Use a Map: on access delete and re-set the key to move it last; evict `map.keys().next().value` (the oldest) when over capacity." },
  ],

  references: [
    { label: "MDN: Map", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map" },
    { label: "MDN: Set", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set" },
    { label: "MDN: WeakMap", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WeakMap" },
    { label: "MDN: WeakSet", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WeakSet" },
    { label: "MDN: Equality comparisons and sameness", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Equality_comparisons_and_sameness" },
    { label: "MDN: Memory management", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Memory_management" },
  ],
};

export default mapSetWeakMapWeakSet;
