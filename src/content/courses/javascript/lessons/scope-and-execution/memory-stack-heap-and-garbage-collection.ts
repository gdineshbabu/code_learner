import type { Lesson } from "@/types/content";

const memoryStackHeapAndGarbageCollection: Lesson = {
  slug: "memory-stack-heap-and-garbage-collection",
  title: "Memory: Allocation, Stack vs Heap and Garbage Collection",
  level: "intermediate",
  minutes: 40,
  summary: "How JavaScript allocates memory, what lives on the stack versus the heap, how garbage collectors decide what to free (mark-and-sweep, generational GC), and how to find and prevent memory leaks.",
  objectives: [
    "Describe the memory lifecycle and what operations allocate memory",
    "Explain what is stored in stack frames versus on the heap, including engine-specific details",
    "Explain reachability, mark-and-sweep, mark-compact and generational garbage collection",
    "Recognise common memory leaks and fix them with cleanup, bounded caches and weak references",
  ],
  keyConcepts: ["Memory lifecycle", "Allocation", "Stack frame", "Heap", "Reachability and GC roots", "Reference counting", "Mark-and-sweep", "Generational GC", "Memory leak", "WeakMap and WeakRef"],

  what: `JavaScript manages memory **automatically**. You never call \`malloc\` or \`free\`: the engine **allocates** memory when you create values and a **garbage collector (GC)** reclaims memory that your program can no longer reach.

Memory is used in two broad regions:

- The **stack**: one frame per active function call (see the previous lesson), holding return addresses, arguments and local values that do not need to outlive the call. Allocation is just moving a pointer; freeing happens automatically when the function returns.
- The **heap**: a large, unordered region for objects, arrays, functions, closures' environments, strings and anything else whose size or lifetime is not known in advance. Heap memory is freed by the garbage collector.

"Automatic" does not mean "unlimited". If your program keeps references to data it no longer needs, the GC cannot free it. That is a **memory leak**, and it is one of the most common causes of slow, crashing Node.js services and sluggish single-page apps.`,

  why: `Memory behaviour shows up in production in very concrete ways:

- A Node.js server's memory grows slowly for days until the process crashes with \`FATAL ERROR: ... JavaScript heap out of memory\`, because a cache or listener list grows without bound.
- A single-page app becomes sluggish after navigating between views for an hour, because detached DOM nodes and intervals from old views are still referenced.
- Latency spikes appear because the GC has to do more work when a program allocates huge numbers of short-lived objects in a hot loop.

Understanding stack vs heap and how the collector decides what is garbage lets you write code that does not leak, read heap snapshots confidently and reason about performance.`,

  how: `Every value goes through the same **memory lifecycle**:

1. **Allocate**: the engine reserves memory when you create a value: an object literal, an array, a string concatenation, a function (and its closure environment), a \`new\` expression.
2. **Use**: read and write it through references.
3. **Release**: once the value is **unreachable**, the garbage collector reclaims its memory at some later, unspecified time.

The GC decides reachability starting from a set of **roots**: the global object, the variables of every frame currently on the stack, and internal engine references (such as pending callbacks and handles). Anything reachable from a root by following references is **live**; everything else is **garbage**.

Modern engines use **tracing** collectors (mark-and-sweep and its variants), organised **generationally**: a small, frequently collected *young generation* for new objects and a larger, less frequently collected *old generation* for long-lived ones.`,

  subtopics: [
    {
      title: "Memory allocation: what allocates and when",
      body: `Allocation happens implicitly whenever you create a value that needs heap storage:

- \`{}\`, \`[]\`, \`new Map()\`, \`new Date()\`, class instances → heap objects.
- \`function\` expressions and arrows → a new **function object** each time the expression is evaluated, plus a heap **context** if they capture variables.
- String operations such as \`a + b\`, \`slice\`, template literals → usually new strings (engines may use rope or sliced-string representations internally).
- Array methods such as \`map\`, \`filter\`, \`concat\`, spread \`[...arr]\` → new arrays.
- Growing an array or adding many properties may **reallocate** its backing store.

Allocation is cheap in modern engines (often a pointer bump in the young generation), but every allocation is future GC work. In hot paths (render loops, parsing, per-request middleware), avoiding unnecessary temporary objects reduces GC pressure.`,
      code: {
        language: "javascript",
        code: `const n = 42;                    // number: no heap object needed in practice (small integer)
const user = { name: "Ada" };    // heap object + (interned) string
const names = users.map((u) => u.name); // new array + a new arrow function object
const label = "id-" + n;         // new string
function makeCounter() {
  let count = 0;                 // captured → stored in a heap-allocated context
  return () => ++count;          // new function object per call
}`,
      },
    },
    {
      title: "Stack vs heap",
      body: `Conceptually:

| | Stack | Heap |
|---|---|---|
| Holds | Frames: return address, arguments, locals, \`this\` | Objects, arrays, functions, closure environments, strings |
| Allocation | Push on call, pop on return (very cheap) | Allocated on demand, freed by the GC |
| Lifetime | Exactly the duration of the call | As long as the value is reachable |
| Size | Small and fixed per thread (deep recursion → \`RangeError\`) | Large; limited by the engine's heap limit |
| Ordering | LIFO | No particular order |

A local variable that holds an object holds a **reference** (a pointer) into the heap; the object itself is not in the frame. Copying the variable copies the reference, which is why two variables can point at the same object.

> [!NOTE]
> The ECMAScript specification says nothing about stacks and heaps; these are implementation details. In V8, small integers (**Smis**, up to 31 bits with pointer compression) are stored directly inside the tagged value, so they need no heap allocation. Other numbers may be boxed as **HeapNumber** objects, though optimised code keeps them in registers. Strings are always heap objects. Variables captured by closures move from the frame to a heap **Context**. "Primitives on the stack, objects on the heap" is a useful approximation, not a rule.`,
    },
    {
      title: "Reachability and GC roots",
      body: `The garbage collector does not ask "is this value still *needed*?" (it cannot know your intentions). It asks "is this value still **reachable**?"

Roots include:

- the global object and its properties, plus module-level bindings,
- every local variable and argument in frames currently on the stack,
- engine and host references: pending timers and their callbacks, registered event listeners, active promises with handlers, open handles in Node.js.

A value is live if a chain of references leads to it from any root. This is why a single forgotten reference (a global array, a listener, a closure) can keep a large object graph alive: everything reachable from it stays reachable too.`,
    },
    {
      title: "Reference counting and the problem of cycles",
      body: `An early GC strategy, **reference counting**, stores a count of incoming references on each object and frees it when the count reaches zero. It is simple and frees memory promptly, but it cannot free **cycles**: two objects that reference each other keep each other's count at 1 forever, even when nothing else can reach them.

Old Internet Explorer versions (IE6/7) used reference counting for DOM and COM objects, and cycles between DOM nodes and JavaScript closures were a notorious source of leaks. Every modern JavaScript engine uses a **tracing** collector instead, for which cycles are not a problem: an unreachable cycle is simply never marked.`,
    },
    {
      title: "Mark-and-sweep and mark-compact",
      body: `**Mark-and-sweep** works in two phases:

1. **Mark**: starting from the roots, traverse every reference and mark each object reached (a graph traversal, often described with *tri-colour marking*: white = not yet seen, grey = seen but children not processed, black = done).
2. **Sweep**: scan the heap and add the memory of every unmarked (white) object to free lists.

Sweeping leaves free memory scattered in small holes (**fragmentation**). **Mark-compact** adds a phase that moves live objects together and updates every pointer to them, producing large contiguous free space. V8's old generation uses mark-sweep, and compacts pages that are heavily fragmented.`,
    },
    {
      title: "Generational garbage collection",
      body: `The **generational hypothesis** observes that *most objects die young*: temporary arrays, intermediate strings and per-request objects become garbage almost immediately. Engines exploit this by splitting the heap:

- **Young generation** (V8's *new space*, a few MB to tens of MB): new objects are allocated here with a fast pointer bump. When it fills up, a **minor GC (scavenge)** runs. V8's *Scavenger* uses **semi-space copying**: live objects are copied from the "from" space to the "to" space (or promoted), then the from space is treated as empty. Cost is proportional to the *live* objects only, so collecting mostly-dead memory is very cheap.
- **Old generation** (*old space*): objects that survive (in V8, two scavenges) are **promoted** here. It is collected less often by a **major GC** (mark-sweep-compact) that covers the whole heap.

Because objects in the old generation can point to young objects, the engine uses a **write barrier** to record such pointers in a *remembered set*, so a scavenge does not have to scan the whole old generation.`,
    },
    {
      title: "Keeping pauses short: incremental, concurrent and parallel GC",
      body: `A naive collector stops your program ("stop-the-world") for the whole collection, causing visible jank. V8's **Orinoco** project combined several techniques:

- **Parallel**: the main thread and helper threads do GC work simultaneously during a pause, shortening it (used by the Scavenger).
- **Incremental**: marking is split into small steps interleaved with JavaScript execution.
- **Concurrent**: helper threads mark the old generation *while JavaScript keeps running*; write barriers keep the marking correct as your code changes references.
- **Idle-time GC**: browsers schedule GC work in idle periods between frames.

The result is that most pauses are well under a millisecond, but allocation-heavy code still costs CPU time and can still cause longer pauses.`,
    },
    {
      title: "Common memory leaks",
      body: `A leak in a garbage-collected language is always an **unintended reference** that keeps data reachable:

- **Unbounded caches and global collections**: a \`Map\` or array at module scope that only ever grows (e.g. caching every request by URL).
- **Forgotten timers**: a \`setInterval\` that is never cleared keeps its callback, and everything the callback references, alive forever.
- **Event listeners not removed**: listeners on long-lived targets (\`window\`, a shared emitter, a socket) keep handler closures and their captured data alive.
- **Closures capturing large data**: a small callback that references a large array keeps the whole array alive. In V8, closures created in the same scope share one context, so a variable captured by *any* of them is kept alive for all of them.
- **Detached DOM nodes**: removed from the document but still referenced by a JavaScript variable or array, so the node and its subtree cannot be freed.`,
    },
    {
      title: "Weak references: WeakMap, WeakSet, WeakRef, FinalizationRegistry",
      body: `Weak references let you associate data with an object **without keeping that object alive**:

- **WeakMap / WeakSet** (ES2015): keys must be objects (or, since ES2023, non-registered symbols). If the key becomes otherwise unreachable, the entry disappears. They are not iterable and have no \`size\`, because their contents depend on GC timing. Ideal for metadata or caches keyed by objects.
- **WeakRef** (ES2021): \`ref.deref()\` returns the target or \`undefined\` once it has been collected.
- **FinalizationRegistry** (ES2021): asks the engine to call a callback some time after a registered object has been collected.

> [!WARNING]
> GC timing is unpredictable and may never happen before your program ends. Never rely on \`WeakRef\` or \`FinalizationRegistry\` for program correctness (for example closing files); use explicit cleanup and treat them as optimisations.`,
    },
    {
      title: "Measuring memory",
      body: `Do not guess; measure:

- **Chrome DevTools → Memory**: take *heap snapshots* before and after an action and compare; filter for "Detached" to find detached DOM nodes; the *Retainers* panel shows the reference chain keeping an object alive. The *Allocation timeline* shows what is allocated over time.
- **Performance panel**: the memory checkbox shows the JS heap over time; a saw-tooth pattern is normal, a rising baseline suggests a leak.
- **Node.js**: \`process.memoryUsage()\` reports \`heapUsed\`, \`heapTotal\`, \`rss\` and \`external\`; \`node --inspect\` lets you attach DevTools and take heap snapshots; \`--max-old-space-size=<MB>\` raises or lowers the old-generation limit; \`v8.writeHeapSnapshot()\` writes a snapshot from code.`,
      code: {
        language: "javascript",
        filename: "memory-check.js (Node.js)",
        code: `const toMB = (bytes) => (bytes / 1024 / 1024).toFixed(1) + " MB";
const { heapUsed, heapTotal, rss } = process.memoryUsage();
console.log({ heapUsed: toMB(heapUsed), heapTotal: toMB(heapTotal), rss: toMB(rss) });
// Run with: node --inspect memory-check.js  → open chrome://inspect for heap snapshots`,
      },
    },
  ],

  syntax: {
    body: "The memory-related APIs you will use most: weak collections for object-keyed metadata, and explicit cleanup for timers and listeners.",
    code: {
      language: "javascript",
      code: `// Object-keyed metadata that does not keep the key alive
const metadata = new WeakMap();
metadata.set(someObject, { seenAt: Date.now() });
metadata.get(someObject);

// Explicit cleanup of resources that act as GC roots
const id = setInterval(poll, 1000);
clearInterval(id);

const controller = new AbortController();
window.addEventListener("resize", onResize, { signal: controller.signal });
controller.abort(); // removes the listener

// Weak reference (never rely on its timing)
const ref = new WeakRef(bigObject);
const maybe = ref.deref(); // object or undefined`,
    },
  },

  examples: [
    {
      id: "mem-references",
      title: "Stack variables hold references to heap objects",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `let a = 10;
let b = a;         // copies the value
b++;
console.log(a, b);

const original = { tags: ["js"] };
const alias = original;     // copies the REFERENCE, not the object
alias.tags.push("memory");
console.log(original.tags, original === alias);

const copy = { ...original };       // new object, but tags is still shared
copy.tags.push("shallow");
console.log(original.tags.length);

const deep = structuredClone(original); // new object graph
deep.tags.push("deep");
console.log(original.tags.length, deep.tags.length);`,
      expectedOutput: `10 11
[ 'js', 'memory' ] true
3
3 4`,
      explanation: "`a` and `b` hold independent numbers. `original` and `alias` are two variables holding the same reference to one heap object. Spreading allocates a new outer object but copies the *reference* to the same `tags` array. `structuredClone` allocates a whole new object graph.",
    },
    {
      id: "mem-mark-sweep",
      title: "Simulating mark-and-sweep on an object graph",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// heap: object id → ids it references
const heap = {
  globalConfig: ["logger"],
  logger: [],
  session: ["user", "cart"],
  user: ["session"],       // cycle: user ↔ session
  cart: [],
  oldReport: ["oldChart"], // unreachable chain
  oldChart: ["oldReport"], // unreachable cycle
};
const roots = ["globalConfig", "session"];

function markAndSweep(heap, roots) {
  const marked = new Set();
  const work = [...roots];               // grey objects
  while (work.length) {
    const id = work.pop();
    if (marked.has(id)) continue;
    marked.add(id);                      // black
    work.push(...heap[id]);
  }
  const swept = Object.keys(heap).filter((id) => !marked.has(id));
  return { live: [...marked].sort(), swept: swept.sort() };
}

const result = markAndSweep(heap, roots);
console.log("live: ", result.live.join(", "));
console.log("swept:", result.swept.join(", "));

delete heap.session;            // e.g. user logged out: drop the root
const after = markAndSweep(heap, ["globalConfig"]);
console.log("after logout swept:", after.swept.join(", "));`,
      expectedOutput: `live:  cart, globalConfig, logger, session, user
swept: oldChart, oldReport
after logout swept: cart, oldChart, oldReport, user`,
      explanation: "Marking follows references from the roots; everything unmarked is swept. The `user ↔ session` cycle is live while `session` is a root, and the `oldReport ↔ oldChart` cycle is collected even though each object is referenced: tracing collectors handle cycles naturally. After the session root disappears, the whole user/cart subgraph becomes garbage at once.",
    },
    {
      id: "mem-refcount-cycle",
      title: "Why reference counting leaks cycles",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Count incoming references for each object in a graph.
function refCounts(heap, roots) {
  const counts = Object.fromEntries(Object.keys(heap).map((id) => [id, 0]));
  for (const root of roots) counts[root]++;          // a variable references it
  for (const refs of Object.values(heap)) {
    for (const id of refs) counts[id]++;
  }
  return counts;
}

// A parent and child that reference each other, plus a root reference.
const heap = { parent: ["child"], child: ["parent"] };
console.log("with root:   ", refCounts(heap, ["parent"]));

// The variable goes out of scope: no root references the pair any more.
const counts = refCounts(heap, []);
console.log("without root:", counts);
const freedByRefCounting = Object.keys(counts).filter((id) => counts[id] === 0);
console.log("freed by ref counting:", freedByRefCounting.length);`,
      expectedOutput: `with root:    { parent: 2, child: 1 }
without root: { parent: 1, child: 1 }
freed by ref counting: 0`,
      explanation: "Without any root, both objects are unreachable garbage, yet each still has a count of 1 from the other. A reference-counting collector never frees them. A tracing collector (previous example) would never mark them and frees both. This is the reason modern engines use mark-and-sweep.",
    },
    {
      id: "mem-weakmap-cache",
      title: "Object-keyed caching with WeakMap",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const statsCache = new WeakMap();
let computations = 0;

function getStats(order) {
  if (statsCache.has(order)) return statsCache.get(order);
  computations++;
  const stats = {
    items: order.lines.length,
    total: order.lines.reduce((sum, line) => sum + line.price * line.qty, 0),
  };
  statsCache.set(order, stats); // does NOT keep \`order\` alive
  return stats;
}

const order = { lines: [{ price: 5, qty: 2 }, { price: 20, qty: 1 }] };
console.log(getStats(order));
console.log(getStats(order));
console.log("computations:", computations);

try {
  statsCache.set("order-1", {}); // keys must be objects
} catch (err) {
  console.log(err.name);
}
console.log("size" in statsCache, typeof statsCache[Symbol.iterator]);`,
      expectedOutput: `{ items: 2, total: 30 }
{ items: 2, total: 30 }
computations: 1
TypeError
false undefined`,
      explanation: "The cache is keyed by the order object itself. A `Map` would keep every order alive forever; with a `WeakMap`, once the application drops its last reference to an order, the entry becomes collectable too. Primitive keys are rejected, and weak collections have no `size` or iterator because their contents depend on when the GC runs.",
    },
    {
      id: "mem-bounded-cache",
      title: "Real-world: fixing an unbounded cache and a forgotten listener",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// 1. A bounded LRU cache instead of an ever-growing Map
function createLruCache(limit) {
  const map = new Map(); // Map preserves insertion order
  return {
    get(key) {
      if (!map.has(key)) return undefined;
      const value = map.get(key);
      map.delete(key);   // move to the "most recent" end
      map.set(key, value);
      return value;
    },
    set(key, value) {
      map.delete(key);
      map.set(key, value);
      if (map.size > limit) map.delete(map.keys().next().value); // evict oldest
    },
    keys: () => [...map.keys()],
  };
}

const cache = createLruCache(3);
for (const url of ["/a", "/b", "/c"]) cache.set(url, "html for " + url);
cache.get("/a");          // /a is now most recently used
cache.set("/d", "html");  // evicts /b, the least recently used
console.log(cache.keys());

// 2. Subscriptions that can be cleaned up
function createEmitter() {
  const listeners = new Set();
  return {
    on(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn); // dispose function
    },
    emit(value) { listeners.forEach((fn) => fn(value)); },
    count: () => listeners.size,
  };
}

const prices = createEmitter();
for (let view = 0; view < 5; view++) {
  const bigBuffer = new Array(10_000).fill(view); // captured by the listener
  const dispose = prices.on((p) => bigBuffer.length + p);
  dispose(); // view unmounted: release the listener and its buffer
}
console.log("listeners still registered:", prices.count());`,
      expectedOutput: `[ '/c', '/a', '/d' ]
listeners still registered: 0`,
      explanation: "Two of the most common production leaks. An unbounded cache grows with every distinct key; an LRU with a size limit caps memory. Each listener closure captures a 10,000-element buffer; if views never called `dispose`, the emitter (a long-lived root) would keep five buffers alive. Returning a dispose function (or using `AbortSignal` with `addEventListener`) makes cleanup part of the API.",
    },
  ],

  visualization: {
    id: "js-reference-vs-value",
    caption: "Watch variables in stack frames point to objects in the heap. Reassign and copy variables and notice which operations copy a value and which copy a reference. An object with no incoming arrows from the stack (or from other reachable objects) is exactly what the garbage collector reclaims.",
  },

  internals: `### V8's heap layout

- **New space** (young generation): two semi-spaces. Allocation is a pointer bump. The **Scavenger** (parallel, Cheney-style copying) evacuates live objects to the other semi-space; objects that survive two scavenges are promoted to old space.
- **Old space**: long-lived objects, collected by the **Mark-Compact** collector: concurrent and incremental marking, parallel/concurrent sweeping, and compaction of fragmented pages.
- **Large object space**: objects bigger than a page are allocated separately and never moved.
- **Code space** and **read-only space** hold compiled code and immutable built-ins.

### Pointer tagging and compression

V8 represents every JavaScript value as a tagged word. If the lowest bit is 0 it is a **Smi** (a small integer stored inline); otherwise it is a pointer to a heap object. With **pointer compression** (used in Chrome), pointers are 32-bit offsets within a 4 GB heap cage, which reduces memory use by up to around 40% on real sites. This is why a large array of small integers is compact (\`PACKED_SMI_ELEMENTS\`) while an array of objects stores pointers to separate heap objects.

### Write barriers and remembered sets

When your code stores a pointer into an object (\`oldObj.child = youngObj\`), a **write barrier** records it. Generational GC needs this to find old-to-young pointers without scanning old space; concurrent marking needs it so that a reference written behind the marker's back is not missed.

### Heap limits

V8 sizes the old generation from available memory. In Node.js, \`--max-old-space-size\` sets it (in MB). Exceeding it after a last-resort full GC crashes the process with "JavaScript heap out of memory". Containers should set this below the container's memory limit.

> [!NOTE]
> SpiderMonkey and JavaScriptCore are also generational, incremental tracing collectors, with different details (JavaScriptCore's Riptide collector is concurrent and non-moving for most objects). The concepts in this lesson apply to all of them.`,

  mistakes: [
    {
      title: "Using a module-level Map as an unbounded cache",
      explanation: "Every new key is kept forever because the module scope is a GC root. Bound the cache (size limit or TTL), or key it by objects with a `WeakMap`.",
      wrong: { language: "javascript", code: `const cache = new Map();\nexport async function getUser(id) {\n  if (!cache.has(id)) cache.set(id, await db.users.find(id)); // grows forever\n  return cache.get(id);\n}` },
      right: { language: "javascript", code: `const cache = createLruCache(10_000); // bounded\nexport async function getUser(id) {\n  let user = cache.get(id);\n  if (!user) { user = await db.users.find(id); cache.set(id, user); }\n  return user;\n}` },
    },
    {
      title: "Starting intervals or listeners without cleaning them up",
      explanation: "Active timers and registered listeners are roots. If a component or request handler starts one, it must also stop it when it is finished.",
      wrong: { language: "javascript", code: `function mountTicker(el) {\n  setInterval(() => { el.textContent = new Date().toISOString(); }, 1000);\n} // el is kept alive even after it is removed from the page` },
      right: { language: "javascript", code: `function mountTicker(el) {\n  const id = setInterval(() => { el.textContent = new Date().toISOString(); }, 1000);\n  return () => clearInterval(id); // caller invokes this on unmount\n}` },
    },
    {
      title: "Capturing large data in long-lived closures",
      explanation: "A callback that only needs a small value keeps everything it references alive. Extract what you need before creating the long-lived closure.",
      wrong: { language: "javascript", code: `const report = loadHugeReport(); // 50 MB\nbutton.addEventListener("click", () => {\n  console.log(report.title); // keeps the whole report alive\n});` },
      right: { language: "javascript", code: `const { title } = loadHugeReport();\nbutton.addEventListener("click", () => {\n  console.log(title); // only the string stays alive\n});` },
    },
    {
      title: "Relying on WeakRef or FinalizationRegistry for correctness",
      explanation: "Collection may happen much later or never. Use these APIs only for optional optimisations, and release important resources (files, sockets, subscriptions) explicitly, for example with `try/finally` or a `dispose()` method.",
    },
  ],

  bestPractices: [
    "Give every cache a bound (maximum size, TTL) or key it by objects with a `WeakMap`.",
    "Pair every `setInterval`, `addEventListener` and subscription with cleanup; return a dispose function or use `AbortController` signals.",
    "Keep long-lived closures small: capture only the values they need.",
    "Avoid allocating throwaway objects and arrays inside hot loops when a simple variable will do.",
    "Diagnose leaks with heap snapshots (compare before/after, inspect retainers) rather than by guessing.",
    "In Node.js containers, set `--max-old-space-size` below the container memory limit and monitor `heapUsed` over time.",
    "Never put per-request data in module-level collections without removing it when the request ends.",
  ],

  interview: [
    {
      question: "What is the difference between the stack and the heap in JavaScript?",
      answer: "The stack holds call frames: return addresses, arguments and locals for active calls; it is LIFO, fast and freed automatically on return. The heap holds dynamically allocated data (objects, arrays, functions, closure contexts, strings) with arbitrary lifetimes, and is managed by the garbage collector. Variables in frames hold references to heap objects. The details are engine-specific: V8 stores small integers inline and moves captured variables into heap contexts.",
      level: "beginner",
    },
    {
      question: "How does mark-and-sweep garbage collection work, and why does it handle cycles?",
      answer: "It marks every object reachable from the roots (globals, stack variables, engine handles) by traversing references, then sweeps (frees) everything unmarked. Reachability, not reference count, decides liveness, so a cycle with no path from a root is never marked and is freed. Reference counting cannot free such cycles because each object's count stays above zero.",
      level: "intermediate",
    },
    {
      question: "Explain generational garbage collection.",
      answer: "Based on the observation that most objects die young, the heap is split into a young generation, collected often with a cheap copying scavenge whose cost is proportional to the survivors, and an old generation for objects that survived several collections, collected less often with mark-sweep-compact. Write barriers track old-to-young pointers so minor GCs need not scan the old generation. V8 adds parallel, incremental and concurrent techniques to keep pauses short.",
      level: "advanced",
    },
    {
      question: "How would you find a memory leak in a Node.js service?",
      answer: "Confirm the trend with metrics (`heapUsed` growing across GCs, not just RSS). Reproduce under load, take heap snapshots at intervals via `node --inspect` or `v8.writeHeapSnapshot()`, and compare them to see which object types grow. Inspect the retainer chain of the growing objects to find the root holding them: typically a module-level cache, listener array, timer or closure. Fix by bounding or removing the reference, then verify the heap plateaus.",
      level: "advanced",
    },
    {
      question: "When would you use a WeakMap instead of a Map?",
      answer: "When you associate data with objects you do not own or control the lifetime of (DOM nodes, request objects, class instances) and the data should disappear when the object does. WeakMap entries do not keep their keys alive. The trade-offs: keys must be objects (or non-registered symbols), and you cannot iterate it or get its size.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "mem-ex-unreachable",
      title: "Implement mark-and-sweep",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `collectGarbage(heap, roots)`. `heap` maps object ids to arrays of ids they reference; `roots` is an array of ids referenced directly by roots. Return the ids that would be **swept** (unreachable), sorted alphabetically. The heap may contain cycles and references to ids that are roots themselves. Do not use recursion (very deep graphs could overflow the stack).",
      requirements: ["Mark iteratively with an explicit work list", "Handle cycles without looping forever", "Return unreachable ids sorted alphabetically"],
      input: "collectGarbage({ a: ['b'], b: [], c: ['d'], d: ['c'] }, ['a'])",
      expectedOutput: "[ 'c', 'd' ]",
      starter: `function collectGarbage(heap, roots) {
  // 1. mark everything reachable from roots
  // 2. return the rest, sorted
  return [];
}
`,
      hints: [
        "Use a `Set` for marked ids and an array as a work list (stack) initialised with the roots.",
        "Pop an id; if it is already marked, skip it; otherwise mark it and push all ids it references.",
        "Finally filter `Object.keys(heap)` for ids not in the marked set, and sort.",
      ],
      tests: [
        { description: "unreachable cycle is collected", call: "collectGarbage({ a: ['b'], b: [], c: ['d'], d: ['c'] }, ['a'])", expected: ["c", "d"] },
        { description: "everything reachable", call: "collectGarbage({ a: ['b'], b: ['a'] }, ['a'])", expected: [] },
        { description: "no roots: everything is garbage", call: "collectGarbage({ x: [], y: ['x'] }, [])", expected: ["x", "y"] },
        { description: "multiple roots and shared objects", call: "collectGarbage({ r1: ['s'], r2: ['s'], s: ['t'], t: [], u: ['s'] }, ['r1', 'r2'])", expected: ["u"], hidden: true },
        { description: "deep chain without stack overflow", call: "(() => { const heap = {}; for (let i = 0; i < 50000; i++) heap['n' + i] = i < 49999 ? ['n' + (i + 1)] : []; heap.orphan = ['n0']; return collectGarbage(heap, ['n0']); })()", expected: ["orphan"], hidden: true },
      ],
      solution: `function collectGarbage(heap, roots) {
  const marked = new Set();
  const work = [...roots];
  while (work.length > 0) {
    const id = work.pop();
    if (marked.has(id)) continue;   // already visited: this is what stops cycles
    marked.add(id);
    for (const ref of heap[id] ?? []) work.push(ref);
  }
  return Object.keys(heap)
    .filter((id) => !marked.has(id))
    .sort();
}`,
      explanation: "This is the mark phase of a tracing collector: a graph traversal from the roots with a marked set. Checking `marked` before expanding a node is what makes cycles harmless. An explicit work list instead of recursion matters for the same reason real collectors use one: object graphs can be far deeper than the call stack allows (the hidden 50,000-node chain would overflow a recursive version in many engines).",
    },
    {
      kind: "code",
      id: "mem-ex-lru",
      title: "Build a bounded LRU cache",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `createLruCache(limit)` returning `{ get(key), set(key, value), has(key), size() }`. When a `set` makes the cache exceed `limit` entries, evict the **least recently used** entry. Both `get` (of an existing key) and `set` count as a use. `get` of a missing key returns `undefined`.",
      requirements: ["Never hold more than `limit` entries", "Evict the least recently used key", "`get` and `set` refresh recency", "O(1) operations (use a Map's insertion order)"],
      input: "set a, set b, get a, set c (limit 2) → has('b')",
      expectedOutput: "false",
      starter: `function createLruCache(limit) {
  const map = new Map();
  return {
    get: (key) => map.get(key),
    set: (key, value) => { map.set(key, value); },
    has: (key) => map.has(key),
    size: () => map.size,
  };
}
`,
      hints: [
        "A `Map` iterates keys in insertion order, so the first key is the oldest.",
        "To mark a key as recently used, `delete` it and `set` it again.",
        "After a `set`, if `map.size > limit`, delete `map.keys().next().value`.",
      ],
      tests: [
        { description: "stores and returns values", call: "(() => { const c = createLruCache(2); c.set('a', 1); return c.get('a'); })()", expected: 1 },
        { description: "never exceeds the limit", call: "(() => { const c = createLruCache(2); c.set('a', 1); c.set('b', 2); c.set('c', 3); return c.size(); })()", expected: 2 },
        { description: "evicts the least recently used", call: "(() => { const c = createLruCache(2); c.set('a', 1); c.set('b', 2); c.get('a'); c.set('c', 3); return [c.has('a'), c.has('b'), c.has('c')]; })()", expected: [true, false, true] },
        { description: "updating a key refreshes it without growing", call: "(() => { const c = createLruCache(2); c.set('a', 1); c.set('b', 2); c.set('a', 10); c.set('c', 3); return [c.get('a'), c.has('b'), c.size()]; })()", expected: [10, false, 2], hidden: true },
        { description: "missing key returns undefined", call: "createLruCache(1).get('nope') === undefined", expected: true, hidden: true },
      ],
      solution: `function createLruCache(limit) {
  const map = new Map();
  return {
    get(key) {
      if (!map.has(key)) return undefined;
      const value = map.get(key);
      map.delete(key);           // refresh recency
      map.set(key, value);
      return value;
    },
    set(key, value) {
      map.delete(key);
      map.set(key, value);
      if (map.size > limit) {
        map.delete(map.keys().next().value); // oldest entry
      }
    },
    has: (key) => map.has(key),
    size: () => map.size,
  };
}`,
      explanation: "A Map keeps insertion order, so re-inserting a key moves it to the \"newest\" end and the first key is always the least recently used. Bounding the cache turns an unbounded memory leak into a fixed memory budget. Production libraries (e.g. `lru-cache`) add TTLs and size-based limits on the same idea.",
    },
    {
      kind: "code",
      id: "mem-ex-disposable",
      title: "Leak-free polling",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `startPolling(task, intervalMs)` that calls `task()` every `intervalMs` milliseconds with `setInterval` and returns a `stop` function. Calling `stop()` must clear the interval, and calling it more than once must be safe. `stop()` should return `true` the first time it actually stops polling and `false` afterwards.",
      requirements: ["Use setInterval", "Return a stop function that clears the interval", "Repeated stop() calls are harmless and return false"],
      input: "const stop = startPolling(fn, 10); /* ~35ms later */ stop()",
      expectedOutput: "true (and fn was called about 3 times, then never again)",
      starter: `function startPolling(task, intervalMs) {
  setInterval(task, intervalMs);
  return () => true;
}
`,
      hints: [
        "Keep the id returned by `setInterval`.",
        "Use a variable (e.g. `id = null` after clearing) to know whether polling is still active.",
      ],
      tests: [
        { description: "first stop returns true", call: "startPolling(() => {}, 1000)()", expected: true },
        { description: "second stop returns false", call: "(() => { const stop = startPolling(() => {}, 1000); stop(); return stop(); })()", expected: false },
        { description: "task stops running after stop()", call: "new Promise((resolve) => { let n = 0; const stop = startPolling(() => n++, 5); setTimeout(() => { stop(); const atStop = n; setTimeout(() => resolve(atStop > 0 && n === atStop), 40); }, 30); })", expected: true },
      ],
      solution: `function startPolling(task, intervalMs) {
  let id = setInterval(task, intervalMs);
  return function stop() {
    if (id === null) return false; // already stopped
    clearInterval(id);
    id = null;                     // release the handle
    return true;
  };
}`,
      explanation: "An active interval is a GC root: the engine holds its callback and everything the callback captures. Returning a `stop` function makes cleanup part of the API, so callers (a component unmount, a request end) can release it. Idempotent cleanup avoids errors when several code paths try to stop the same resource.",
    },
  ],

  quiz: [
    {
      id: "mem-q-reachability",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "How does a modern JavaScript garbage collector decide that an object can be freed?",
      options: ["When its reference count reaches zero", "When it is no longer reachable from any root", "When the function that created it returns", "When it has not been accessed for a while"],
      answer: 1,
      optionNotes: ["Reference counting cannot free cycles; modern engines use tracing.", null, "Objects created in a function can outlive it if they are returned or stored.", "Access time is not considered; an unused but reachable object stays alive (a leak)."],
      explanation: "Tracing collectors mark everything reachable from roots (globals, stack frames, engine handles); anything unmarked is garbage.",
    },
    {
      id: "mem-q-cycle",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Two objects that reference each other, but are not reachable from any root, are never collected by mark-and-sweep.",
      answer: false,
      explanation: "Mark-and-sweep never marks them because no path from a root leads to them, so both are swept. Only reference counting fails on such cycles.",
    },
    {
      id: "mem-q-generational",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Why is collecting the young generation usually cheap?",
      options: [
        "It runs on a separate thread and never pauses JavaScript",
        "Most young objects are already dead, and a copying scavenge only does work for survivors",
        "Young objects are stored on the stack",
        "The young generation is never larger than one object",
      ],
      answer: 1,
      optionNotes: ["Scavenges are parallel but still pause the main thread briefly.", null, "Young-generation objects are heap objects.", "It is a region of several MB."],
      explanation: "The generational hypothesis says most objects die young. A semi-space scavenge copies only live objects, so cost is proportional to survivors, not to the amount of garbage.",
    },
    {
      id: "mem-q-leaks",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "A single-page app's memory grows every time the user opens and closes a dashboard view. Which are plausible causes? (Select all that apply)",
      options: [
        "The view starts a `setInterval` and never clears it",
        "The view adds a `resize` listener to `window` and never removes it",
        "The view uses `const` instead of `let` for local variables",
        "Closed views' DOM nodes are kept in a module-level array",
        "The view's functions are declared with arrow syntax",
      ],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Declaration keywords do not affect reachability.", null, "Arrow functions are not a leak by themselves; what they capture and who references them matters."],
      explanation: "Timers, listeners on long-lived targets and global collections are roots that keep closures and DOM nodes reachable after the view is closed.",
    },
    {
      id: "mem-q-weakmap",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const wm = new WeakMap();\nconst key = {};\nwm.set(key, "meta");\nconsole.log(wm.has(key), wm.size, typeof wm.keys);` },
      options: ["true 1 function", "true undefined undefined", "true 1 undefined", "false undefined undefined"],
      answer: 1,
      optionNotes: ["WeakMap has no `size` or `keys()`.", null, "There is no `size` property.", "`key` is still referenced, so the entry exists."],
      explanation: "The entry exists while `key` is reachable, so `has` is true. WeakMaps deliberately expose no `size` and no iteration methods, because their contents depend on GC timing.",
    },
    {
      id: "mem-q-stack-heap",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "`const user = { name: \"Ada\" };` inside a function. Where is the object itself stored (conceptually)?",
      options: ["In the function's stack frame", "On the heap, with the frame holding a reference to it", "In the global object", "In the call stack's return address"],
      answer: 1,
      explanation: "Objects are allocated on the heap. The local variable in the frame holds a reference. That is why the object can outlive the call if the reference is returned or stored elsewhere.",
    },
  ],

  recap: [
    "Memory lifecycle: allocate (implicitly on creation) → use → release (by the GC when unreachable).",
    "Stack: per-call frames, LIFO, freed on return. Heap: objects, functions, closure contexts and strings, freed by the GC.",
    "Variables hold references to heap objects; exact placement (Smis, HeapNumbers, contexts) is engine-specific.",
    "Liveness = reachability from roots (globals, stack frames, timers, listeners). Mark-and-sweep frees unreachable objects, including cycles.",
    "Generational GC: cheap, frequent scavenges of the young generation; rarer mark-sweep-compact of the old generation; V8 Orinoco runs much of it in parallel/concurrently.",
    "Leaks are unintended references: unbounded caches, forgotten timers/listeners, big captured data, detached DOM nodes. Use bounds, cleanup and WeakMap.",
  ],

  flashcards: [
    { id: "mem-fc-roots", kind: "definition", front: "What are GC roots?", back: "Starting points for reachability: global object/module bindings, variables in active stack frames, and engine/host references such as timers and listeners." },
    { id: "mem-fc-mark-sweep", kind: "concept", front: "Mark-and-sweep in two lines?", back: "Mark: traverse from roots and mark reachable objects. Sweep: free everything unmarked. Cycles without a root path are freed." },
    { id: "mem-fc-generational", kind: "concept", front: "What is the generational hypothesis?", back: "Most objects die young, so collect a small young generation often (cheap copying scavenge) and the old generation rarely." },
    { id: "mem-fc-leak", kind: "mistake", front: "What is a memory leak in a GC language?", back: "Memory kept reachable by an unintended reference (cache, timer, listener, closure, detached DOM), so the GC cannot free it." },
    { id: "mem-fc-weakmap", kind: "syntax", front: "Why has WeakMap no `size` or iteration?", back: "Entries disappear when keys are collected, which happens at unpredictable times. Exposing contents would make GC timing observable." },
  ],

  references: [
    { label: "MDN: Memory management", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Memory_management" },
    { label: "MDN: WeakMap", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WeakMap" },
    { label: "MDN: WeakRef", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WeakRef" },
    { label: "V8 blog: Trash talk: the Orinoco garbage collector", url: "https://v8.dev/blog/trash-talk" },
    { label: "V8 blog: Pointer compression in V8", url: "https://v8.dev/blog/pointer-compression" },
    { label: "Chrome DevTools: Fix memory problems", url: "https://developer.chrome.com/docs/devtools/memory-problems" },
    { label: "Node.js: process.memoryUsage()", url: "https://nodejs.org/api/process.html#processmemoryusage" },
  ],
};

export default memoryStackHeapAndGarbageCollection;
