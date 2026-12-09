import type { Lesson } from "@/types/content";

const memoryLeaksAndGarbageCollection: Lesson = {
  slug: "memory-leaks-and-garbage-collection",
  title: "Memory Leaks and Garbage Collection",
  level: "advanced",
  minutes: 45,
  summary: "Understand how JavaScript engines reclaim memory through reachability and generational mark-and-sweep, recognise the patterns that keep garbage alive, and find leaks with heap snapshots.",
  objectives: [
    "Explain reachability, GC roots and why cycles are collected",
    "Describe V8's generational collector (scavenger and mark-compact) and what triggers pauses",
    "Recognise the common leak patterns: listeners, timers, unbounded caches, closures, detached DOM nodes and globals",
    "Prevent leaks with cleanup functions, AbortController, WeakMap and bounded data structures",
    "Find a leak with DevTools heap snapshots and the comparison view",
  ],
  keyConcepts: ["Garbage collection", "Reachability", "GC roots", "Mark-and-sweep", "Generational GC", "Memory leak", "Detached DOM node", "WeakMap / WeakRef", "Heap snapshot"],

  what: `JavaScript manages memory automatically. You create objects, arrays, closures and strings; the engine allocates space for them on the **heap**, and a **garbage collector (GC)** later frees the memory of values your program can no longer reach. You never call \`free\`.

A **memory leak** in JavaScript is therefore not "forgetting to free" but **accidentally keeping something reachable** that you no longer need: a listener on \`window\` that still references an unmounted component, a cache \`Map\` that only grows, an interval that is never cleared. The GC is working correctly; your program is still holding the reference.`,

  why: `Leaks are slow failures. A single-page app that leaks 2 MB per route change feels fine in a five-minute demo and becomes sluggish, janky and finally crashes the tab after an afternoon of use. A Node.js server that stores per-request data in a module-level array grows until the container is killed for exceeding its memory limit, usually at peak traffic.

Even without a leak, **allocation rate** matters: every collection costs CPU time on the same thread as your code, and creating millions of short-lived objects in a hot loop causes frequent GC pauses that show up as dropped frames. Knowing how the collector works lets you write code that is cheap to collect and diagnose problems when memory keeps climbing.`,

  how: `Modern engines decide what to free by **reachability**, not by counting references:

1. Start from the **roots**: the global object, the current call stack (local variables and arguments of running functions), active closures' scopes, pending callbacks held by the host (timers, event listeners, promise reactions), and engine internals.
2. **Mark**: follow every reference from the roots, marking each object reached.
3. **Sweep** (or compact): every unmarked object is unreachable and its memory is reclaimed.

Because only reachability matters, two objects referencing each other but unreachable from any root (a cycle) are collected. A leak is always a **path from a root** to the unwanted object; fixing it means breaking that path: remove the listener, clear the timer, delete the cache entry, or set the field to \`null\`.`,

  subtopics: [
    {
      title: "Garbage collection: reachability and roots",
      body: `An object stays alive while **any** chain of references from a root leads to it. Common roots and the paths they create:

| Root | Example path that keeps an object alive |
|---|---|
| Global object | \`window.cache → Map → entry → bigArray\` |
| Call stack | a local variable in a function that is still running (or suspended at an \`await\`) |
| Closure scope | \`setInterval(() => use(data))\`: the host holds the callback, the callback's scope holds \`data\` |
| Event listeners | \`window → listener list → handler → component\` |
| Pending promises | a promise someone still references → its reaction callbacks → their closures |

Older engines (and Internet Explorer's DOM/COM objects, historically) used **reference counting**, which cannot free cycles. Every current JavaScript engine uses tracing collection, so cycles are not leaks by themselves.`,
    },
    {
      title: "How V8 collects: generations, scavenges and mark-compact",
      body: `Most objects die young (temporary arrays, intermediate strings, closures created per event). V8's **Orinoco** collector exploits this *generational hypothesis*:

- **Young generation** (a few MB, split into semi-spaces): new objects are bump-allocated here. A **scavenge** (minor GC) copies the few survivors to the other semi-space and treats everything else as free. It is fast and frequent, and its cost is proportional to *surviving* objects.
- **Old generation**: objects that survive two scavenges are **promoted**. A **mark-compact** (major GC) marks reachable objects, sweeps the rest and compacts fragmented pages. Marking runs mostly **concurrently** and **incrementally** on helper threads, so main-thread pauses are short, but a large old generation still costs time.

Practical consequences: short-lived allocations are cheap but not free; long-lived growth is what makes major GCs expensive; and the heap has a limit (Node's \`--max-old-space-size\`, a few GB per tab in browsers) after which you get "JavaScript heap out of memory" or a crashed tab.`,
    },
    {
      title: "The common leak patterns",
      body: `1. **Forgotten event listeners and subscriptions**: \`window.addEventListener\`, \`store.subscribe\`, WebSocket or EventEmitter handlers added on mount but never removed on unmount.
2. **Timers**: a \`setInterval\` keeps its callback (and everything that callback's closure references) alive until \`clearInterval\`.
3. **Unbounded caches and collections**: module-level \`Map\`s, arrays of "history" or logs, memoization caches without limits (see the memoization lesson).
4. **Closures capturing more than needed**: a small callback defined in a scope that also holds a 50 MB buffer; if any closure from that scope survives, engines may keep shared context variables alive.
5. **Detached DOM nodes**: an element removed from the document but still referenced from a JavaScript variable, array or map stays in memory, together with its whole subtree.
6. **Accidental globals**: assigning to an undeclared variable in sloppy mode creates a property on the global object that lives forever. ES modules and \`"use strict"\` turn this into a \`ReferenceError\`.
7. **Observers and workers**: an \`IntersectionObserver\` or \`ResizeObserver\` that is never \`disconnect()\`ed, a Worker that is never \`terminate()\`d.
8. **Logging in DevTools**: \`console.log(bigObject)\` keeps the object reachable while DevTools is open, so it can mislead heap measurements.`,
    },
    {
      title: "Preventing leaks: cleanup, weak references and bounds",
      body: `- **Pair every subscribe with an unsubscribe.** Return a cleanup function from setup code (the same contract as React's \`useEffect\`).
- **Use \`AbortController\` for listeners**: \`addEventListener(type, fn, { signal })\` removes the listener when \`controller.abort()\` is called, and one controller can clean up many listeners and \`fetch\` calls at once.
- **Use \`WeakMap\`/\`WeakSet\` for metadata about objects you do not own.** A weak key does not keep its object alive; when the object is collected, the entry disappears. WeakMaps cannot be iterated and have no \`size\`, because their contents depend on when the GC runs.
- **Bound collections**: LRU caches, TTLs, ring buffers for histories and logs.
- **Null out large fields** in long-lived objects when you are done (\`this.buffer = null\`).
- \`WeakRef\` and \`FinalizationRegistry\` exist (ES2021) but are **non-deterministic**: the GC may never run a finaliser. Use them only for caches of recomputable data, never for program logic.`,
      code: {
        language: "javascript",
        code: `function mountTooltip(element) {
  const controller = new AbortController();
  const { signal } = controller;
  element.addEventListener("pointerenter", show, { signal });
  element.addEventListener("pointerleave", hide, { signal });
  window.addEventListener("scroll", reposition, { signal, passive: true });
  const observer = new ResizeObserver(reposition);
  observer.observe(element);

  return function unmount() {        // one call releases everything
    controller.abort();
    observer.disconnect();
  };
}`,
      },
    },
    {
      title: "Finding leaks with DevTools and Node.js",
      body: `**Chrome DevTools → Memory panel:**

1. Load the page, perform the suspect action once (to warm caches), then take **Heap snapshot 1**.
2. Repeat the action several times (open and close the modal 5 times), click the trash-can icon to force a GC, take **snapshot 2**.
3. Select snapshot 2 and switch the view to **Comparison** against snapshot 1. Sort by **# Delta** or **Size Delta**. Objects that grow by exactly the number of repetitions (5 new \`Modal\` instances, 5 detached \`HTMLDivElement\` trees) are the leak.
4. Click an instance and read the **Retainers** pane bottom-up: it shows the path from a GC root that keeps it alive, e.g. \`Window → listeners → handler → context → modal\`.

Type "Detached" in the class filter to find DOM nodes removed from the document but still referenced. The **Allocation instrumentation on timeline** recording shows which allocations survive. The **Performance** panel with the *Memory* checkbox enabled shows the JS heap as a sawtooth: a healthy app returns to the same baseline after each GC; a leaking one has a rising floor.

**Node.js:** \`process.memoryUsage()\` reports \`heapUsed\` and \`rss\`; \`node --inspect\` attaches the same DevTools Memory panel; \`node --heapsnapshot-signal=SIGUSR2\` or \`v8.writeHeapSnapshot()\` write snapshots from production; \`--max-old-space-size=4096\` raises the old-generation limit (a workaround, not a fix).`,
    },
  ],

  syntax: {
    body: "The cleanup tools you will use most often:",
    code: {
      language: "javascript",
      code: `// Listeners: remove explicitly (same function reference!) or via AbortSignal
el.removeEventListener("click", onClick);
const controller = new AbortController();
el.addEventListener("click", onClick, { signal: controller.signal });
controller.abort();

// Timers and observers
const id = setInterval(poll, 5000);   clearInterval(id);
observer.disconnect();
worker.terminate();

// Weak collections: entries die with their key object
const meta = new WeakMap();           // keys must be objects (or non-registered symbols)
meta.set(node, { measuredAt: Date.now() });

// Weak references (non-deterministic, use sparingly)
const ref = new WeakRef(bigObject);
ref.deref();                          // the object, or undefined after collection`,
    },
  },

  examples: [
    {
      id: "gc-mark-sweep",
      title: "Modelling mark-and-sweep: reachability, cycles and a forgotten reference",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Each key is an object; its array lists the objects it references.
const heap = {
  window: ["app"],
  app: ["store", "router"],
  store: ["users"],
  users: [],
  router: [],
  oldModal: ["bigImage"],   // a closed modal nobody references any more
  bigImage: [],
  cycleA: ["cycleB"],       // two objects referencing each other
  cycleB: ["cycleA"],
};

function markAndSweep(heap, roots) {
  const marked = new Set();
  const stack = [...roots];
  while (stack.length) {             // mark phase: depth-first from the roots
    const id = stack.pop();
    if (marked.has(id)) continue;
    marked.add(id);
    stack.push(...heap[id]);
  }
  return Object.keys(heap).filter((id) => !marked.has(id)); // sweep phase
}

console.log("collected:", markAndSweep(heap, ["window"]));

heap.app.push("oldModal");           // e.g. app.lastModal = modal, never cleared
console.log("collected after leak:", markAndSweep(heap, ["window"]));`,
      expectedOutput: `collected: [ 'oldModal', 'bigImage', 'cycleA', 'cycleB' ]
collected after leak: [ 'cycleA', 'cycleB' ]`,
      explanation: "The cycle is collected because nothing reachable points to it: tracing collectors do not care about reference counts. One extra reference from a reachable object (`app → oldModal`) keeps the modal *and everything it references* alive. Real leaks look exactly like this, just with thousands of objects hanging off the forgotten edge.",
    },
    {
      id: "gc-listener-leak",
      title: "A listener leak, and the AbortController fix",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `let handled = 0;

// Leaky: the widget adds a listener on a long-lived target and never removes it.
const bus = new EventTarget();
function mountWidgetLeaky() {
  const bigState = new Array(10000).fill("row");
  bus.addEventListener("tick", () => { handled += bigState.length > 0 ? 1 : 0; });
  return () => {};                   // "unmount" forgets the listener
}
for (let i = 0; i < 3; i++) mountWidgetLeaky()();
bus.dispatchEvent(new Event("tick"));
console.log("leaky: handlers still running after 3 unmounts =", handled);

// Fixed: every listener is tied to an AbortSignal; unmount aborts it.
handled = 0;
const bus2 = new EventTarget();
function mountWidget() {
  const controller = new AbortController();
  const bigState = new Array(10000).fill("row");
  bus2.addEventListener("tick", () => { handled += bigState.length > 0 ? 1 : 0; }, { signal: controller.signal });
  return () => controller.abort();
}
for (let i = 0; i < 3; i++) mountWidget()();
bus2.dispatchEvent(new Event("tick"));
console.log("fixed: handlers still running after 3 unmounts =", handled);`,
      expectedOutput: `leaky: handlers still running after 3 unmounts = 3
fixed: handlers still running after 3 unmounts = 0`,
      explanation: "In the leaky version the target's listener list is a path from a long-lived object to each handler, and each handler's closure retains its own 10,000-element `bigState`. Three \"unmounted\" widgets are still in memory and still doing work. Passing `{ signal }` lets one `abort()` remove the listener, breaking the path so the widget becomes garbage.",
    },
    {
      id: "gc-weakmap",
      title: "Map vs WeakMap for per-object metadata",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const strong = new Map();
const weak = new WeakMap();

function describe(cache, obj) {
  if (!cache.has(obj)) cache.set(obj, "computed for " + obj.id);
  return cache.get(obj);
}

for (let i = 0; i < 1000; i++) {
  const temp = { id: i };            // temporary objects, dropped after each iteration
  describe(strong, temp);
  describe(weak, temp);
}

console.log("Map entries kept alive:", strong.size);
console.log("WeakMap size property:", weak.size);
console.log("WeakMap iterable:", typeof weak[Symbol.iterator]);

const keep = { id: "keep" };
console.log(describe(weak, keep));

try {
  weak.set("a string", 1);
} catch (err) {
  console.log(err.constructor.name + ": WeakMap keys must be objects");
}`,
      expectedOutput: `Map entries kept alive: 1000
WeakMap size property: undefined
WeakMap iterable: undefined
computed for keep
TypeError: WeakMap keys must be objects`,
      explanation: "The `Map` holds strong references, so all 1,000 temporary objects stay alive for as long as the Map does. The `WeakMap` entries vanish once each `temp` becomes unreachable. Because that timing depends on the GC, WeakMaps deliberately offer no `size`, no iteration and no `clear`: you can only ask about a key you still hold. Primitive keys are rejected because a string like \"a\" can always be recreated, so it could never become unreachable.",
    },
    {
      id: "gc-ring-buffer",
      title: "Real-world: bounding an in-memory history with a ring buffer",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `class RingBuffer {
  constructor(capacity) {
    this.capacity = capacity;
    this.items = new Array(capacity);
    this.start = 0;
    this.length = 0;
  }
  push(item) {
    const end = (this.start + this.length) % this.capacity;
    this.items[end] = item;          // overwrites the oldest slot when full
    if (this.length < this.capacity) this.length++;
    else this.start = (this.start + 1) % this.capacity;
  }
  toArray() {
    return Array.from({ length: this.length }, (_, i) => this.items[(this.start + i) % this.capacity]);
  }
}

// An analytics/debug trail that would otherwise grow forever in a long session.
const history = new RingBuffer(3);
for (const event of ["load", "click", "scroll", "input", "submit"]) history.push(event);

console.log(history.toArray(), history.length);
console.log("backing array never grows:", history.items.length);`,
      expectedOutput: `[ 'scroll', 'input', 'submit' ] 3
backing array never grows: 3`,
      explanation: "Logs, undo stacks, breadcrumb trails for error reporting and metric samples are classic slow leaks: each entry is small, but a tab open for a day accumulates millions. A ring buffer keeps the newest N items in a fixed-size array, so memory is O(N) forever and old entries become garbage as they are overwritten.",
    },
    {
      id: "gc-detached-dom",
      title: "Detached DOM nodes (browser only)",
      level: "advanced",
      language: "javascript",
      code: `// Leak: rows removed from the table are still referenced from this array.
const renderedRows = [];
function renderRow(item) {
  const tr = document.createElement("tr");
  tr.textContent = item.name;
  tbody.append(tr);
  renderedRows.push(tr);             // strong reference outside the DOM
}
function clearTable() {
  tbody.replaceChildren();           // rows leave the document...
  // ...but renderedRows still retains every <tr> and its subtree.
}

// Fix: drop the references together with the nodes (or never keep them).
function clearTableFixed() {
  tbody.replaceChildren();
  renderedRows.length = 0;
}`,
      explanation: "In a heap snapshot these appear as `Detached HTMLTableRowElement` entries whose retainer path ends at `renderedRows`. A detached node also keeps its children, its listeners and any data their closures reference, so one forgotten reference to a container can retain a whole subtree.",
    },
  ],

  internals: `### Allocation is a pointer bump
In V8's young generation, allocating an object usually means bumping a pointer in a linear buffer, which is why creating small objects is very fast. The cost shows up later, in collection.

### The scavenger (minor GC)
The young generation is split into two semi-spaces. A scavenge traces from the roots *and* from the **remembered set** (old-to-young pointers recorded by a **write barrier** each time an old object is made to point at a young one), copies live objects to the other semi-space or promotes them to the old generation, and leaves dead objects behind without touching them. Cost is proportional to survivors, so short-lived garbage is almost free. Scavenges run in parallel on several threads but still pause the main thread briefly.

### Mark-compact (major GC)
The old generation uses tri-colour marking (white = unvisited, grey = discovered, black = fully scanned). V8 marks **incrementally** (small steps interleaved with JavaScript) and **concurrently** (on helper threads), using write barriers to keep the marking consistent while your code mutates objects. Sweeping and compaction (moving objects to defragment pages) also run largely in parallel. Chrome additionally schedules GC work during **idle time** between frames.

### Why closures can retain more than you expect
V8 allocates a single **context object** per scope for all variables captured by any inner function. If one closure captures \`smallId\` and a sibling closure captures \`hugeBuffer\`, both share that context: as long as the small closure lives, \`hugeBuffer\` lives too. Moving large data out of long-lived scopes or nulling it avoids this.

### WeakMap is an ephemeron table
A WeakMap entry keeps its value alive only while its key is alive by some *other* path. The GC processes these **ephemerons** specially during marking, which is why a value that references its own key does not keep the entry alive.`,

  mistakes: [
    {
      title: "Removing a listener with a different function reference",
      explanation: "`removeEventListener` must receive the *same* function object (and the same `capture` flag). Inline arrows or `.bind()` create a new function each time, so removal silently does nothing.",
      wrong: { language: "javascript", code: `window.addEventListener("resize", () => this.layout());\n// later\nwindow.removeEventListener("resize", () => this.layout()); // different function: no-op` },
      right: { language: "javascript", code: `this.onResize = () => this.layout();\nwindow.addEventListener("resize", this.onResize);\n// later\nwindow.removeEventListener("resize", this.onResize);` },
    },
    {
      title: "Intervals that outlive their component",
      explanation: "The host holds the interval callback forever, together with its closure. Always keep the id and clear it in the cleanup path.",
      wrong: { language: "javascript", code: `function startClock(el) {\n  setInterval(() => { el.textContent = new Date().toLocaleTimeString(); }, 1000);\n}` },
      right: { language: "javascript", code: `function startClock(el) {\n  const id = setInterval(() => { el.textContent = new Date().toLocaleTimeString(); }, 1000);\n  return () => clearInterval(id);\n}` },
    },
    {
      title: "Module-level collections in a Node.js server",
      explanation: "A module is loaded once and lives for the whole process. Pushing per-request data into a module-level array or Map is a leak that grows with traffic.",
      wrong: { language: "javascript", code: `const seenRequests = [];\napp.use((req, res, next) => { seenRequests.push(req); next(); });` },
      right: { language: "javascript", code: `// Store aggregates, not requests, and bound anything you must keep.\nlet requestCount = 0;\napp.use((req, res, next) => { requestCount++; next(); });` },
    },
    {
      title: "Relying on WeakRef or FinalizationRegistry for cleanup logic",
      explanation: "The specification allows finalisers to run late or never (for example when the page is closed). Release resources explicitly (`close()`, `dispose()`, `using` declarations where supported); use weak references only for optional caches.",
    },
  ],

  bestPractices: [
    "Make every setup function return a cleanup function, and call it on unmount, route change or shutdown.",
    "Group listeners and fetches under one `AbortController` per component or request.",
    "Bound every long-lived collection: LRU, TTL, ring buffer or WeakMap.",
    "Use ES modules or strict mode so accidental globals throw instead of leaking.",
    "Keep large data out of scopes that create long-lived closures; null out big fields when done.",
    "Reduce allocation in hot paths (per-frame or per-item loops) to cut GC pressure, but only after profiling shows GC time.",
    "Verify fixes with heap snapshot comparisons after repeating the action several times, not with a single snapshot.",
  ],

  interview: [
    {
      question: "How does the JavaScript garbage collector decide what to free? Are circular references a problem?",
      answer: "Modern engines use tracing collection: starting from roots (global object, stack, host-held callbacks) they mark everything reachable and reclaim the rest. Cycles are collected if nothing reachable points into them. Circular references were a problem only for reference-counting collectors, such as old Internet Explorer's DOM/COM objects.",
      level: "intermediate",
    },
    {
      question: "Name common causes of memory leaks in a single-page application and how you would find one.",
      answer: "Listeners and subscriptions not removed on unmount, intervals not cleared, unbounded caches, detached DOM nodes still referenced from JavaScript, observers not disconnected and closures retaining large data. To find one: take a heap snapshot, repeat the action N times, force GC, take another, use the Comparison view to find object counts that grow by N, then follow the Retainers path back to the root that keeps them alive.",
      level: "intermediate",
    },
    {
      question: "What is a generational garbage collector and why is it effective for JavaScript?",
      answer: "It splits the heap by object age. New objects go into a small young generation collected often by a fast copying scavenger whose cost depends on survivors; objects that survive are promoted to the old generation, collected less often with mark-compact. Since most JavaScript objects (temporaries, closures per event) die young, most garbage is reclaimed cheaply without scanning the large old generation.",
      level: "advanced",
    },
    {
      question: "Why does a WeakMap have no `size` and no iteration?",
      answer: "Entries disappear when their key object is collected, which happens at times chosen by the GC. Exposing size or iteration would make program behaviour depend on GC timing, so the API only allows lookups by a key you already hold.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "gc-ex-unreachable",
      title: "Which objects would be collected?",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `findGarbage(heap, roots)`. `heap` is an object mapping each object id to an array of ids it references; `roots` is an array of root ids. Return the ids that are **not** reachable from any root, sorted alphabetically. Handle cycles, and ignore references to ids that are not in `heap`.",
      requirements: ["Traverse from every root, following references", "Do not loop forever on cycles", "Ignore references to unknown ids", "Return unreachable ids sorted with `sort()`"],
      input: `findGarbage({ a: ["b"], b: [], c: ["d"], d: ["c"] }, ["a"])`,
      expectedOutput: `[ 'c', 'd' ]`,
      starter: `function findGarbage(heap, roots) {
  // Counts references instead of tracing: wrong for cycles and for unreferenced roots.
  const refCount = {};
  for (const id of Object.keys(heap)) refCount[id] = 0;
  for (const refs of Object.values(heap)) for (const r of refs) refCount[r] = (refCount[r] || 0) + 1;
  return Object.keys(heap).filter((id) => refCount[id] === 0 && !roots.includes(id)).sort();
}
`,
      hints: ["Reference counting cannot see that a cycle is unreachable; you need to trace from the roots instead.", "Use a `Set` of visited ids and a stack (or queue) seeded with the roots.", "Skip ids already visited and ids missing from `heap`, then return `Object.keys(heap).filter(id => !visited.has(id)).sort()`."],
      tests: [
        { description: "a simple cycle is garbage", call: `findGarbage({ a: ["b"], b: [], c: ["d"], d: ["c"] }, ["a"])`, expected: ["c", "d"] },
        { description: "everything reachable", call: `findGarbage({ win: ["app"], app: ["win"] }, ["win"])`, expected: [] },
        { description: "multiple roots", call: `findGarbage({ x: [], y: ["z"], z: [], w: [] }, ["x", "y"])`, expected: ["w"] },
        { description: "unknown references are ignored", call: `findGarbage({ a: ["ghost"], b: ["a"] }, ["a"])`, expected: ["b"] },
        { description: "self-reference only (hidden)", call: `findGarbage({ root: [], s: ["s"], t: ["s"] }, ["root"])`, expected: ["s", "t"], hidden: true },
      ],
      solution: `function findGarbage(heap, roots) {
  const visited = new Set();
  const stack = [...roots];
  while (stack.length) {
    const id = stack.pop();
    if (visited.has(id) || !(id in heap)) continue;
    visited.add(id);
    for (const ref of heap[id]) stack.push(ref);
  }
  return Object.keys(heap).filter((id) => !visited.has(id)).sort();
}`,
      explanation: "This is the mark phase of mark-and-sweep: a depth-first traversal from the roots with a visited set, so cycles terminate and each object is processed once (O(objects + references)). Everything left unmarked is what the sweep phase would free. The starter's reference counting fails exactly where real reference-counting collectors failed: cycles keep each other's count above zero.",
    },
    {
      kind: "code",
      id: "gc-ex-scope",
      title: "A disposable scope for listeners and timers",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`createScope()\` returning an object with:

- \`listen(target, type, handler)\`: adds an event listener to an \`EventTarget\` and returns a function that removes just that listener.
- \`timeout(fn, ms)\`: schedules \`fn\` and returns a function that cancels it.
- \`activeCount()\`: how many listeners and not-yet-fired timeouts the scope currently owns.
- \`dispose()\`: removes every listener and cancels every pending timeout owned by the scope.

This is the pattern behind component unmount logic: one call releases everything.`,
      requirements: ["Track every registration so `dispose` can undo it", "The returned remover/canceller also updates `activeCount`", "A timeout that has fired no longer counts as active", "After `dispose`, `activeCount()` is 0 and no handler or timeout runs"],
      input: `const s = createScope(); s.listen(window, "resize", onResize); s.timeout(save, 1000); s.dispose();`,
      expectedOutput: `No listener or timeout remains; s.activeCount() === 0`,
      starter: `function createScope() {
  return {
    listen(target, type, handler) {
      target.addEventListener(type, handler);
      return () => {};
    },
    timeout(fn, ms) {
      setTimeout(fn, ms);
      return () => {};
    },
    activeCount() {
      return 0;
    },
    dispose() {},
  };
}
`,
      hints: ["Keep a `Set` of cleanup functions; `activeCount()` is its size.", "Each cleanup function both undoes the registration and deletes itself from the Set.", "For timeouts, wrap `fn` so that when it fires it removes its own cleanup from the Set before running. `dispose` iterates over a copy of the Set (`[...cleanups]`) because cleanups modify it."],
      tests: [
        { description: "dispose removes all listeners", call: `(() => { const t = new EventTarget(); const s = createScope(); let n = 0; s.listen(t, "ping", () => n++); s.listen(t, "ping", () => n++); t.dispatchEvent(new Event("ping")); s.dispose(); t.dispatchEvent(new Event("ping")); return n; })()`, expected: 2 },
        { description: "activeCount before and after dispose", call: `(() => { const t = new EventTarget(); const s = createScope(); s.listen(t, "a", () => {}); s.listen(t, "b", () => {}); const before = s.activeCount(); s.dispose(); return [before, s.activeCount()]; })()`, expected: [2, 0] },
        { description: "the returned remover removes one listener", call: `(() => { const t = new EventTarget(); const s = createScope(); let n = 0; const off = s.listen(t, "ping", () => n++); s.listen(t, "other", () => {}); off(); t.dispatchEvent(new Event("ping")); return [n, s.activeCount()]; })()`, expected: [0, 1] },
        { description: "dispose cancels pending timeouts", call: `(async () => { const s = createScope(); let fired = 0; s.timeout(() => fired++, 5); s.dispose(); await new Promise((r) => setTimeout(r, 30)); return fired; })()`, expected: 0, hidden: true },
        { description: "a fired timeout is no longer active", call: `(async () => { const s = createScope(); let fired = 0; s.timeout(() => fired++, 1); const before = s.activeCount(); await new Promise((r) => setTimeout(r, 30)); return [before, fired, s.activeCount()]; })()`, expected: [1, 1, 0], hidden: true },
      ],
      solution: `function createScope() {
  const cleanups = new Set();
  return {
    listen(target, type, handler) {
      target.addEventListener(type, handler);
      const off = () => {
        target.removeEventListener(type, handler);
        cleanups.delete(off);
      };
      cleanups.add(off);
      return off;
    },
    timeout(fn, ms) {
      const id = setTimeout(() => {
        cleanups.delete(cancel);
        fn();
      }, ms);
      const cancel = () => {
        clearTimeout(id);
        cleanups.delete(cancel);
      };
      cleanups.add(cancel);
      return cancel;
    },
    activeCount() {
      return cleanups.size;
    },
    dispose() {
      for (const cleanup of [...cleanups]) cleanup();
    },
  };
}`,
      explanation: "Every registration stores a cleanup closure that knows how to undo itself, so the scope never needs to know what kind of resource it holds; observers, sockets or AbortControllers could be added the same way. Removing entries on fire/remove keeps the Set itself from leaking. Iterating over a copy in `dispose` avoids mutating the Set while looping over it. React's effect cleanups, Angular's `DestroyRef` and the TC39 `DisposableStack` follow the same design.",
    },
  ],

  quiz: [
    {
      id: "gc-q-cycle",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In modern JavaScript engines, two objects that reference each other are never garbage collected.",
      answer: false,
      explanation: "Tracing collectors free anything unreachable from the roots, cycles included. Only reference-counting collectors had trouble with cycles.",
    },
    {
      id: "gc-q-leak",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "A dashboard's memory grows each time the user switches tabs inside the app. Which are plausible causes? (Select all that apply)",
      options: [
        "Each tab adds a `window` resize listener on mount and never removes it",
        "Each tab starts a `setInterval` poller that is never cleared",
        "Each tab creates many short-lived arrays while rendering",
        "A module-level `Map` caches chart data per tab visit with a new key each time",
      ],
      answers: [0, 1, 3],
      explanation: "Listeners, intervals and an ever-growing cache each create a path from a root to per-visit data. Short-lived arrays are collected by the next scavenge; they cost CPU, not a growing baseline.",
      optionNotes: [null, null, "Temporary allocations raise GC frequency but do not raise the memory floor.", null],
    },
    {
      id: "gc-q-remove",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why does this component still respond to scroll after `destroy()`?",
      code: { language: "javascript", code: `class Sticky {\n  init() { window.addEventListener("scroll", this.update.bind(this)); }\n  destroy() { window.removeEventListener("scroll", this.update.bind(this)); }\n  update() { /* ... */ }\n}` },
      options: ["`scroll` listeners cannot be removed", "Each `bind` creates a new function, so `removeEventListener` gets a different reference", "`destroy` must use `capture: true`", "The listener is passive"],
      answer: 1,
      explanation: "Store the bound function once (`this.onScroll = this.update.bind(this)`) and pass the same reference to both calls, or use an AbortSignal.",
    },
    {
      id: "gc-q-weakmap",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Why can't you iterate over a `WeakMap`?",
      options: ["For performance reasons only", "Because its keys are strings", "Because entries disappear whenever the GC collects a key, so iteration results would depend on GC timing", "You can, with `for...of`"],
      answer: 2,
      explanation: "The language hides GC timing: WeakMap only allows lookups by keys you already hold.",
    },
    {
      id: "gc-q-generational",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "In V8, what mainly determines the cost of a young-generation scavenge?",
      options: ["The total number of objects allocated since the last GC", "The number of objects that survive", "The size of the old generation", "The number of functions defined"],
      answer: 1,
      explanation: "The scavenger copies only live objects; dead ones are reclaimed implicitly. That is why short-lived garbage is cheap.",
    },
    {
      id: "gc-q-snapshot",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "In a DevTools heap snapshot, which pane shows the chain of references from a GC root that keeps a selected object alive?",
      accepted: ["Retainers", "Retainers pane", "retainer", "retainers panel"],
      explanation: "The Retainers pane lists who references the selected object, up to a root. The leak fix is to break one edge on that path.",
    },
  ],

  recap: [
    "The GC frees what is unreachable from roots (globals, stack, host-held callbacks); cycles are collected.",
    "V8 is generational: cheap scavenges for the young generation, concurrent/incremental mark-compact for the old generation.",
    "A JavaScript leak is an unwanted reachable path: listeners, timers, unbounded caches, closures, detached DOM nodes, globals, observers.",
    "Prevent leaks with cleanup functions, AbortController, WeakMap/WeakSet and bounded collections.",
    "Find leaks with heap snapshot comparisons and the Retainers pane; a rising floor in the memory timeline is the symptom.",
  ],

  flashcards: [
    { id: "gc-fc-reach", kind: "definition", front: "Reachability", back: "An object is live if a chain of references leads to it from a GC root. Everything else may be collected." },
    { id: "gc-fc-leak", kind: "definition", front: "Memory leak (JavaScript)", back: "Memory that is no longer needed but still reachable, so the GC cannot free it." },
    { id: "gc-fc-gen", kind: "concept", front: "Generational hypothesis", back: "Most objects die young, so collect a small young generation often and the large old generation rarely." },
    { id: "gc-fc-abort", kind: "syntax", front: "Remove many listeners with one call", back: "`addEventListener(type, fn, { signal })` with a shared AbortController, then `controller.abort()`." },
    { id: "gc-fc-detached", kind: "mistake", front: "Detached DOM node", back: "An element removed from the document but still referenced from JS; it and its subtree stay in memory." },
  ],

  references: [
    { label: "MDN: Memory management", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Memory_management" },
    { label: "MDN: WeakMap", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WeakMap" },
    { label: "MDN: WeakRef", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WeakRef" },
    { label: "V8 blog: Trash talk, the Orinoco garbage collector", url: "https://v8.dev/blog/trash-talk" },
    { label: "Chrome DevTools: Fix memory problems", url: "https://developer.chrome.com/docs/devtools/memory-problems" },
    { label: "Node.js: Using heap snapshots", url: "https://nodejs.org/en/learn/diagnostics/memory/using-heap-snapshot" },
  ],
};

export default memoryLeaksAndGarbageCollection;
