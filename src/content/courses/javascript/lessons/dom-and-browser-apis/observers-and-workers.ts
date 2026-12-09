import type { Lesson } from "@/types/content";

const observersAndWorkers: Lesson = {
  slug: "observers-and-workers",
  title: "IntersectionObserver, MutationObserver and Web Workers",
  level: "advanced",
  minutes: 40,
  summary: "React to visibility and DOM changes without polling, and move CPU-heavy work off the main thread with Web Workers and message passing.",
  objectives: [
    "Use IntersectionObserver for lazy loading, infinite scroll and visibility tracking",
    "Use MutationObserver to react to DOM changes and explain its microtask batching",
    "Create a Web Worker, exchange messages and explain structured cloning and transferables",
    "Choose between observers, event listeners, polling and workers for a given problem",
  ],
  keyConcepts: ["IntersectionObserver", "rootMargin and threshold", "MutationObserver", "MutationRecord", "Microtask batching", "Web Worker", "postMessage", "Structured clone", "Transferable objects", "Module workers"],

  what: `Browsers provide **observer APIs** that notify you when something changes, instead of making you check repeatedly:

- **\`IntersectionObserver\`** reports when an element enters or leaves the viewport (or another scroll container), and by how much it is visible.
- **\`MutationObserver\`** reports changes to the DOM tree: added/removed children, attribute changes, text changes.

**Web Workers** run JavaScript on a **background thread** with its own event loop and global scope (\`self\`). A worker has no access to the DOM; it communicates with the page by sending **messages** (\`postMessage\` / \`message\` events). Data is copied with the **structured clone algorithm** or **transferred** without copying.`,

  why: `These APIs replace patterns that make pages slow:

- Lazy loading images or implementing infinite scroll with a \`scroll\` listener that calls \`getBoundingClientRect()\` on every frame forces layout repeatedly. \`IntersectionObserver\` computes intersections inside the browser's rendering pipeline, asynchronously and cheaply.
- Detecting when third-party code or a framework inserts elements (to attach behaviour, track ads, or auto-resize content) used to require polling or the deprecated Mutation Events, which fired synchronously on every change.
- Parsing a 50 MB CSV, resizing images, or running a search index on the main thread freezes input and animation. A worker keeps the UI responsive at 60 fps while the work runs in parallel on another CPU core.`,

  how: `**IntersectionObserver.** You create an observer with a callback and options (\`root\`, \`rootMargin\`, \`threshold\`), then \`observe(element)\`. During each rendering update the browser computes the intersection rectangle of every observed target with the root. When a target crosses one of the thresholds, an \`IntersectionObserverEntry\` is queued and the callback runs later (as a task), batched with other entries.

**MutationObserver.** You \`observe(node, { childList, attributes, characterData, subtree, attributeFilter, attributeOldValue })\`. Every matching DOM change appends a \`MutationRecord\` to the observer's queue and schedules a **microtask**. When the current script finishes, that microtask delivers **all queued records in one callback**, so 1,000 appended rows produce one callback, not 1,000.

**Web Workers.** \`new Worker(url, { type: "module" })\` starts a new thread running that script. \`worker.postMessage(data, transfer?)\` serialises \`data\` with structured clone (or moves \`ArrayBuffer\`s listed in \`transfer\`) and queues a \`message\` event on the other side. Each side processes messages in its own event loop, so communication is always asynchronous.`,

  subtopics: [
    {
      title: "IntersectionObserver",
      body: `Key options:

- \`root\`: the scroll container to intersect with (\`null\` = viewport).
- \`rootMargin\`: grows or shrinks the root box, e.g. \`"200px 0px"\` to start loading 200 px **before** an image scrolls into view.
- \`threshold\`: a ratio or array of ratios (\`0\` = any pixel visible, \`1\` = fully visible, \`[0, 0.5, 1]\` = notify at each).

Each entry has \`isIntersecting\`, \`intersectionRatio\`, \`boundingClientRect\`, \`intersectionRect\`, \`rootBounds\`, \`target\` and \`time\`. Call \`unobserve(target)\` once an image has loaded, and \`disconnect()\` when the component is destroyed. For plain image lazy loading, the native \`loading="lazy"\` attribute is simpler; use IntersectionObserver for custom behaviour (infinite scroll, analytics "viewed" events, play/pause video).`,
      code: {
        language: "javascript",
        code: `const observer = new IntersectionObserver((entries, obs) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    const img = entry.target;
    img.src = img.dataset.src;   // start the real download
    obs.unobserve(img);          // only once per image
  }
}, { rootMargin: "200px 0px", threshold: 0 });

document.querySelectorAll("img[data-src]").forEach((img) => observer.observe(img));`,
      },
    },
    {
      title: "MutationObserver",
      body: `Specify **what** to watch; observing \`subtree: true\` with \`childList\` and \`attributes\` on \`document.body\` of a busy app can produce a lot of records, so keep the scope narrow and use \`attributeFilter\`.

Records have \`type\` (\`"childList"\`, \`"attributes"\`, \`"characterData"\`), \`target\`, \`addedNodes\`, \`removedNodes\`, \`attributeName\` and \`oldValue\` (if requested). \`observer.takeRecords()\` synchronously empties the pending queue, useful right before \`disconnect()\`. Be careful when the callback itself mutates the observed tree: that produces new records and can loop forever.`,
      code: {
        language: "javascript",
        code: `const observer = new MutationObserver((records) => {
  for (const r of records) {
    for (const node of r.addedNodes) {
      if (node.nodeType === Node.ELEMENT_NODE && node.matches("[data-tooltip]")) {
        attachTooltip(node);
      }
    }
  }
});
observer.observe(document.querySelector("#app"), { childList: true, subtree: true });`,
      },
    },
    {
      title: "Web Workers and message passing",
      body: `A **dedicated worker** belongs to one page. Inside it, \`self\` is a \`DedicatedWorkerGlobalScope\`: \`fetch\`, timers, \`IndexedDB\`, \`WebSocket\` and \`OffscreenCanvas\` are available; \`document\`, \`window\` and \`localStorage\` are not. Use \`{ type: "module" }\` to allow \`import\` statements in the worker.

**Structured clone** copies objects, arrays, \`Map\`, \`Set\`, \`Date\`, \`RegExp\`, typed arrays, \`Blob\`, and handles cycles. It **cannot** copy functions, DOM nodes or class prototypes (instances arrive as plain objects), and throws a \`DataCloneError\` for functions. **Transferables** (\`ArrayBuffer\`, \`MessagePort\`, \`ImageBitmap\`, \`OffscreenCanvas\`) can be moved instead of copied: the sender's buffer becomes detached (byteLength 0), which makes sending large binary data essentially free.

Other kinds: **shared workers** (shared between tabs of an origin) and **service workers** (network proxy for offline support and push; covered with PWAs).`,
      code: {
        language: "javascript",
        code: `// main.js
const worker = new Worker(new URL("./hash-worker.js", import.meta.url), { type: "module" });
const buffer = await file.arrayBuffer();
worker.postMessage({ id: 1, buffer }, [buffer]); // transfer: buffer.byteLength is now 0
worker.onmessage = (e) => console.log("hash", e.data.hash);
worker.onerror = (e) => console.error("worker failed", e.message);

// hash-worker.js
self.onmessage = async (e) => {
  const digest = await crypto.subtle.digest("SHA-256", e.data.buffer);
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  self.postMessage({ id: e.data.id, hash });
};`,
      },
    },
  ],

  syntax: {
    body: "Constructors and core methods of the three APIs:",
    code: {
      language: "javascript",
      code: `// IntersectionObserver
const io = new IntersectionObserver(callback, { root: null, rootMargin: "0px", threshold: [0, 1] });
io.observe(el); io.unobserve(el); io.disconnect();

// MutationObserver
const mo = new MutationObserver((records, observer) => { /* ... */ });
mo.observe(node, { childList: true, attributes: true, subtree: true, attributeFilter: ["class"] });
const pending = mo.takeRecords(); mo.disconnect();

// Web Worker
const worker = new Worker("worker.js", { type: "module" });
worker.postMessage(message, transferList);
worker.addEventListener("message", (e) => e.data);
worker.terminate();
// inside worker.js
self.addEventListener("message", (e) => self.postMessage(result));`,
    },
  },

  examples: [
    {
      id: "intersection-math",
      title: "What intersectionRatio measures",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Rectangles as IntersectionObserver sees them (viewport coordinates)
const viewport = { top: 0, left: 0, width: 400, height: 800 };

function intersectionRatio(target, root, margin = 0) {
  const r = { top: root.top - margin, left: root.left, bottom: root.top + root.height + margin, right: root.left + root.width };
  const top = Math.max(target.top, r.top);
  const bottom = Math.min(target.top + target.height, r.bottom);
  const left = Math.max(target.left, r.left);
  const right = Math.min(target.left + target.width, r.right);
  const visible = Math.max(0, bottom - top) * Math.max(0, right - left);
  return visible / (target.width * target.height);
}

const cards = [
  { name: "fully visible", top: 100, left: 0, width: 400, height: 200 },
  { name: "half below fold", top: 700, left: 0, width: 400, height: 200 },
  { name: "below fold", top: 900, left: 0, width: 400, height: 200 },
];
for (const card of cards) console.log(card.name, intersectionRatio(card, viewport));
console.log("below fold with rootMargin 200px:", intersectionRatio(cards[2], viewport, 200));`,
      expectedOutput: `fully visible 1
half below fold 0.5
below fold 0
below fold with rootMargin 200px: 0.5`,
      explanation: "`intersectionRatio` is the visible area of the target divided by its total area. A positive `rootMargin` enlarges the root box, so an element 100 px below the fold already counts as half-intersecting; that is how lazy loaders start downloads before content scrolls into view. The browser performs this computation during rendering, off your JavaScript's critical path.",
    },
    {
      id: "microtask-batching",
      title: "Why MutationObserver callbacks are batched",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Model of MutationObserver delivery: records queue up and are delivered
// in ONE callback from a microtask after the current script finishes.
function createObserver(callback) {
  let queue = [];
  let scheduled = false;
  return {
    notify(record) {
      queue.push(record);
      if (!scheduled) {
        scheduled = true;
        queueMicrotask(() => {
          scheduled = false;
          const records = queue;
          queue = [];
          callback(records);
        });
      }
    },
  };
}

const observer = createObserver((records) => console.log("callback with", records.length, "records:", records.join(", ")));

console.log("script: appending 3 rows");
observer.notify("add row1");
observer.notify("add row2");
observer.notify("set class");
console.log("script: done");
setTimeout(() => {
  observer.notify("add row4");
  console.log("timer task done");
}, 0);`,
      expectedOutput: `script: appending 3 rows
script: done
callback with 3 records: add row1, add row2, set class
timer task done
callback with 1 records: add row4`,
      explanation: "The first record schedules a microtask; later records just join the queue. The callback runs after the synchronous script completes but **before** the timer task, which is exactly how real MutationObservers behave: changes are reported asynchronously, but before the browser renders or handles the next event. The deprecated Mutation Events fired synchronously for every single change, which was very slow.",
    },
    {
      id: "structured-clone",
      title: "What survives postMessage (structured clone)",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `class Point {
  constructor(x, y) { this.x = x; this.y = y; }
  length() { return Math.hypot(this.x, this.y); }
}

const message = {
  when: new Date("2025-03-01T00:00:00Z"),
  tags: new Set(["a", "b"]),
  scores: new Map([["ada", 10]]),
  point: new Point(3, 4),
};
message.self = message; // cycles are fine

const copy = structuredClone(message);
console.log(copy.when instanceof Date, copy.tags.has("b"), copy.scores.get("ada"));
console.log(copy.self === copy, copy === message);
console.log(copy.point instanceof Point, copy.point, typeof copy.point.length);

try {
  structuredClone({ onDone: () => {} });
} catch (err) {
  console.log(err.name);
}

const buffer = new ArrayBuffer(8);
const moved = structuredClone(buffer, { transfer: [buffer] });
console.log(buffer.byteLength, moved.byteLength);`,
      expectedOutput: `true true 10
true false
false { x: 3, y: 4 } undefined
DataCloneError
0 8`,
      explanation: "`structuredClone` uses the same algorithm as `postMessage`. Dates, Sets, Maps and cycles survive; class instances lose their prototype (methods are gone); functions throw `DataCloneError`. Transferring an `ArrayBuffer` moves ownership: the original becomes detached (`byteLength` 0) and no bytes are copied, which is how you hand megabytes of image or audio data to a worker cheaply.",
    },
    {
      id: "worker-pool-real",
      title: "Real-world: promise-based worker calls with request ids",
      level: "real-world",
      language: "javascript",
      code: `// main.js: wrap a worker so each call returns a promise
export function createWorkerClient(url) {
  const worker = new Worker(url, { type: "module" });
  const pending = new Map();
  let nextId = 0;

  worker.addEventListener("message", (event) => {
    const { id, result, error } = event.data;
    const call = pending.get(id);
    if (!call) return;
    pending.delete(id);
    error ? call.reject(new Error(error)) : call.resolve(result);
  });
  worker.addEventListener("error", (event) => {
    for (const call of pending.values()) call.reject(new Error(event.message));
    pending.clear();
  });

  return {
    call(method, params, transfer = []) {
      const id = nextId++;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        worker.postMessage({ id, method, params }, transfer);
      });
    },
    terminate: () => worker.terminate(),
  };
}

// search-worker.js
const index = new Map();
const methods = {
  addDocuments(docs) { for (const d of docs) index.set(d.id, d.text.toLowerCase()); return index.size; },
  search(query) { const q = query.toLowerCase(); return [...index].filter(([, t]) => t.includes(q)).map(([id]) => id); },
};
self.addEventListener("message", ({ data: { id, method, params } }) => {
  try {
    self.postMessage({ id, result: methods[method](params) });
  } catch (err) {
    self.postMessage({ id, error: err.message });
  }
});

// usage
const search = createWorkerClient(new URL("./search-worker.js", import.meta.url));
await search.call("addDocuments", products);
const ids = await search.call("search", input.value); // UI never blocks`,
      explanation: "`postMessage` is fire-and-forget, so the client assigns each request an id and keeps its `resolve`/`reject` in a Map until the matching response arrives. Responses can come back in any order. Errors thrown inside the worker are serialised as messages, and a fatal worker error rejects every pending call so no promise hangs forever. Libraries like Comlink implement this same pattern.",
    },
  ],

  internals: `### IntersectionObserver in the rendering pipeline
The HTML standard's *update the rendering* steps include "run the update intersection observations steps". After layout, the browser computes each target's intersection with its root and compares the ratio to the thresholds crossed since last time; entries are queued and the callback runs in a separate task. Because it uses already-computed layout, it never forces extra layout the way \`getBoundingClientRect()\` in a scroll listener does. Cross-origin iframes can use it to know if they are visible without leaking layout information.

### MutationObserver and microtasks
Each observer has a *record queue*. When a mutation occurs on an observed node, the browser appends a record and, if not already pending, queues a **mutation observer microtask**. That microtask runs in the next microtask checkpoint, invoking every observer with records in creation order. This makes it run before rendering and before the next task, so you can correct DOM changes before the user sees them.

### Workers are real threads
Each dedicated worker gets its own OS thread (or a pooled thread), its own JavaScript heap and isolate (in V8), and its own event loop. That isolation is why workers cannot touch DOM objects: the DOM is not thread-safe. Starting a worker costs time and memory (a fresh isolate, typically a few MB), so reuse workers or use a small pool rather than creating one per task. \`SharedArrayBuffer\` plus \`Atomics\` allows true shared memory, but requires cross-origin isolation headers (\`COOP\`/\`COEP\`).`,

  mistakes: [
    {
      title: "Lazy loading with a scroll listener and getBoundingClientRect",
      explanation: "Scroll events fire many times per frame on some devices, and each `getBoundingClientRect()` may force layout. Use IntersectionObserver (or `loading=\"lazy\"` for images).",
      wrong: { language: "javascript", code: `window.addEventListener("scroll", () => {\n  for (const img of images) {\n    if (img.getBoundingClientRect().top < innerHeight) img.src = img.dataset.src;\n  }\n});` },
      right: { language: "javascript", code: `const io = new IntersectionObserver((entries) => {\n  for (const e of entries) if (e.isIntersecting) { e.target.src = e.target.dataset.src; io.unobserve(e.target); }\n});\nimages.forEach((img) => io.observe(img));` },
    },
    {
      title: "Mutating the observed DOM inside a MutationObserver callback",
      explanation: "Changing the observed subtree produces new records and calls the callback again, potentially forever. Guard with a check (only act on nodes not yet processed), disconnect while mutating, or observe a narrower target.",
    },
    {
      title: "Sending huge objects to a worker by copy, or expecting methods to survive",
      explanation: "Structured clone copies the entire object graph, which itself can block the main thread for large data, and class instances arrive without their methods. Transfer `ArrayBuffer`s, send plain data, and rebuild instances on the other side.",
      wrong: { language: "javascript", code: `worker.postMessage({ pixels: imageData.data.slice() }); // copies megabytes` },
      right: { language: "javascript", code: `const buf = imageData.data.buffer;\nworker.postMessage({ buf }, [buf]); // transfers, zero-copy` },
    },
  ],

  bestPractices: [
    "Prefer `loading=\"lazy\"` for simple image lazy loading; use IntersectionObserver for custom visibility logic, with `rootMargin` to prefetch early.",
    "Unobserve elements once handled and disconnect observers when components unmount.",
    "Scope MutationObservers narrowly (specific container, `attributeFilter`) to keep record volume low.",
    "Move CPU-heavy, DOM-free work (parsing, compression, search, image processing) to a Web Worker; keep workers alive and reuse them.",
    "Wrap worker messaging in a promise-based request/response layer with ids and error propagation.",
    "Transfer large binary buffers instead of copying them.",
  ],

  interview: [
    {
      question: "Why is IntersectionObserver more efficient than checking positions in a scroll handler?",
      answer: "A scroll handler runs on the main thread very frequently and each getBoundingClientRect can force synchronous layout. IntersectionObserver computes intersections inside the browser's rendering steps using layout it already has, and delivers batched entries asynchronously, only when thresholds are crossed.",
      level: "intermediate",
    },
    {
      question: "When does a MutationObserver callback run?",
      answer: "Asynchronously but soon: mutations queue records and schedule a microtask. After the current script (and earlier microtasks) completes, the callback receives all records accumulated so far in one batch, before the browser renders or runs the next task.",
      level: "advanced",
    },
    {
      question: "What can and cannot be sent to a Web Worker?",
      answer: "Anything the structured clone algorithm supports: primitives, plain objects, arrays, Date, RegExp, Map, Set, typed arrays, ArrayBuffer, Blob, File, ImageBitmap, and cyclic graphs. Functions, DOM nodes and symbols cannot be cloned (DataCloneError), and class instances lose their prototypes. Transferables like ArrayBuffer and MessagePort can be moved instead of copied.",
      level: "intermediate",
    },
    {
      question: "A Web Worker is not making your app faster. Why might that be?",
      answer: "The work may be small relative to message overhead (cloning large inputs both ways can cost more than the computation), a new worker may be spawned per task (startup cost), the bottleneck may be DOM/rendering work that cannot move to a worker, or the main thread may still block waiting for results synchronously in other ways. Measure, transfer buffers, and batch work.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "visible-ratio",
      title: "Compute the intersection ratio",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `visibleRatio(target, root)` where both are rectangles `{ top, left, width, height }`. Return the fraction of the target's area inside the root (0 to 1). A zero-area target returns 0.",
      requirements: ["Clamp the overlap to 0 when there is no intersection", "Divide by the target's area", "Return 0 for zero-area targets"],
      input: "visibleRatio({ top: 700, left: 0, width: 400, height: 200 }, { top: 0, left: 0, width: 400, height: 800 })",
      expectedOutput: "0.5",
      starter: `function visibleRatio(target, root) {
  return 1;
}
`,
      hints: ["Overlap height = `Math.min(bottoms) - Math.max(tops)`, clamped with `Math.max(0, …)`.", "Do the same horizontally, multiply, and divide by `width * height`."],
      tests: [
        { description: "half visible vertically", call: "visibleRatio({ top: 700, left: 0, width: 400, height: 200 }, { top: 0, left: 0, width: 400, height: 800 })", expected: 0.5 },
        { description: "not visible", call: "visibleRatio({ top: 900, left: 0, width: 100, height: 100 }, { top: 0, left: 0, width: 400, height: 800 })", expected: 0 },
        { description: "quarter visible (corner)", call: "visibleRatio({ top: -50, left: -50, width: 100, height: 100 }, { top: 0, left: 0, width: 400, height: 800 })", expected: 0.25 },
        { description: "zero-area target", call: "visibleRatio({ top: 10, left: 10, width: 0, height: 10 }, { top: 0, left: 0, width: 400, height: 800 })", expected: 0, hidden: true },
      ],
      solution: `function visibleRatio(target, root) {
  const area = target.width * target.height;
  if (area === 0) return 0;
  const h = Math.min(target.top + target.height, root.top + root.height) - Math.max(target.top, root.top);
  const w = Math.min(target.left + target.width, root.left + root.width) - Math.max(target.left, root.left);
  return (Math.max(0, h) * Math.max(0, w)) / area;
}`,
      explanation: "The intersection of two axis-aligned rectangles is bounded by the larger of the two starting edges and the smaller of the two ending edges on each axis. Negative extents mean no overlap. This is the quantity `entry.intersectionRatio` reports (the browser also clips by ancestors' overflow).",
    },
    {
      kind: "code",
      id: "microtask-batcher",
      title: "Batch notifications like MutationObserver",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `createBatcher(callback)` returning a function `record(item)`. Items recorded during the same synchronous run must be delivered to `callback` **once**, as an array, in a microtask. Items recorded after delivery start a new batch.",
      requirements: ["Use queueMicrotask (or a resolved promise)", "Schedule at most one microtask per batch", "Deliver items in recording order", "Reset the queue before calling the callback"],
      input: "record(1); record(2); record(3); await null; record(4);",
      expectedOutput: "callback([1, 2, 3]) then callback([4])",
      starter: `function createBatcher(callback) {
  return function record(item) {
    callback([item]);
  };
}
`,
      hints: ["Keep `let queue = []` and `let scheduled = false` in the closure.", "Swap the queue for a new array before calling the callback, so items recorded inside the callback start a new batch."],
      tests: [
        {
          description: "groups synchronous records",
          call: "(async () => { const calls = []; const record = createBatcher((b) => calls.push(b)); record(1); record(2); record(3); await null; record(4); await null; return calls; })()",
          expected: [[1, 2, 3], [4]],
        },
        {
          description: "delivery is asynchronous",
          call: "(() => { const calls = []; const record = createBatcher((b) => calls.push(b)); record('a'); return calls.length; })()",
          expected: 0,
        },
        {
          description: "records made inside the callback form a new batch",
          call: "(async () => { const calls = []; let record; record = createBatcher((b) => { calls.push(b); if (b[0] === 'x') record('y'); }); record('x'); await null; await null; return calls; })()",
          expected: [["x"], ["y"]],
          hidden: true,
        },
      ],
      solution: `function createBatcher(callback) {
  let queue = [];
  let scheduled = false;
  return function record(item) {
    queue.push(item);
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      const batch = queue;
      queue = [];
      scheduled = false;
      callback(batch);
    });
  };
}`,
      explanation: "Only the first record in a run schedules a microtask; the rest join the queue. The microtask runs after the synchronous code, so it sees every item. Swapping in a fresh array and resetting the flag *before* invoking the callback lets the callback record new items safely: they go into a new batch with its own microtask. MutationObserver, Vue's scheduler and React's batching follow this shape.",
    },
    {
      kind: "code",
      id: "rpc-port",
      title: "Request/response over a message port",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `createRpc(port)`. `port` has `postMessage(msg)` and you must assign `port.onmessage = (event) => ...` where `event.data` is `{ id, result }` or `{ id, error }`. Return `call(method, params)` which posts `{ id, method, params }` (ids start at 1 and increment) and returns a promise that resolves with `result` or rejects with `new Error(error)` when the matching response arrives. Responses may arrive in **any order**; unknown ids are ignored.",
      requirements: ["Unique incrementing ids starting at 1", "Track pending calls in a Map", "Resolve/reject the matching call only", "Ignore responses with unknown ids"],
      input: "const rpc = createRpc(port); await rpc('add', [2, 3])",
      expectedOutput: "5",
      starter: `function createRpc(port) {
  return function call(method, params) {
    port.postMessage({ method, params });
    return new Promise(() => {});
  };
}
`,
      hints: [
        "`const pending = new Map(); let nextId = 1;`",
        "In `call`, create the promise and store `{ resolve, reject }` under the id before posting.",
        "In `onmessage`, look up `pending.get(event.data.id)`, delete it, and settle it.",
      ],
      tests: [
        {
          description: "resolves results, out of order",
          call: `(async () => { const port = { postMessage(msg) { const delay = msg.method === "slow" ? 20 : 1; setTimeout(() => port.onmessage({ data: { id: msg.id, result: msg.method + ":" + msg.params } }), delay); } }; const call = createRpc(port); return Promise.race([Promise.all([call("slow", 1), call("fast", 2)]), new Promise((r) => setTimeout(() => r("timeout"), 80))]); })()`,
          expected: ["slow:1", "fast:2"],
        },
        {
          description: "rejects with worker error",
          call: `(async () => { const port = { postMessage(msg) { setTimeout(() => port.onmessage({ data: { id: msg.id, error: "boom" } }), 1); } }; const call = createRpc(port); return Promise.race([call("x"), new Promise((r) => setTimeout(() => r("timeout"), 50))]).then((v) => "resolved:" + v, (e) => e.message); })()`,
          expected: "boom",
        },
        {
          description: "posts incrementing ids",
          call: `(async () => { const sent = []; const port = { postMessage(msg) { sent.push(msg); setTimeout(() => port.onmessage({ data: { id: msg.id, result: null } }), 1); } }; const call = createRpc(port); await Promise.race([Promise.all([call("a", 1), call("b", 2)]), new Promise((r) => setTimeout(r, 50))]); return sent; })()`,
          expected: [{ id: 1, method: "a", params: 1 }, { id: 2, method: "b", params: 2 }],
        },
        {
          description: "ignores unknown ids",
          call: `(async () => { const port = { postMessage(msg) { setTimeout(() => { port.onmessage({ data: { id: 999, result: "stray" } }); port.onmessage({ data: { id: msg.id, result: "ok" } }); }, 1); } }; const call = createRpc(port); return Promise.race([call("m"), new Promise((r) => setTimeout(() => r("timeout"), 50))]); })()`,
          expected: "ok",
          hidden: true,
        },
      ],
      solution: `function createRpc(port) {
  const pending = new Map();
  let nextId = 1;

  port.onmessage = (event) => {
    const { id, result, error } = event.data;
    const entry = pending.get(id);
    if (!entry) return;               // unknown or already settled
    pending.delete(id);
    if (error !== undefined) entry.reject(new Error(error));
    else entry.resolve(result);
  };

  return function call(method, params) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      port.postMessage({ id, method, params });
    });
  };
}`,
      explanation: "Messages carry no built-in reply channel, so correlation ids connect each response to its request. Storing the promise's `resolve`/`reject` in a Map keyed by id lets responses arrive in any order. Deleting entries when settled prevents memory leaks and double settlement. Real implementations add timeouts and reject all pending calls if the worker crashes.",
    },
  ],

  quiz: [
    {
      id: "q-io-margin",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You want images to start loading about one screen before they become visible. Which IntersectionObserver option helps?",
      options: ["`threshold: 1`", "`rootMargin: \"100% 0px\"`", "`root: document.body`", "`subtree: true`"],
      answer: 1,
      optionNotes: ["That waits until fully visible, which is later, not earlier.", null, "Changing the root does not extend the detection area.", "`subtree` is a MutationObserver option."],
      explanation: "A positive `rootMargin` expands the root's box, so targets count as intersecting before they reach the viewport.",
    },
    {
      id: "q-mo-timing",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "`list` is observed with `{ childList: true }`. What is logged?",
      code: { language: "javascript", code: `new MutationObserver((recs) => console.log("records", recs.length)).observe(list, { childList: true });\nlist.append(document.createElement("li"));\nlist.append(document.createElement("li"));\nconsole.log("sync done");\nsetTimeout(() => console.log("timeout"));` },
      options: ["records 1, records 1, sync done, timeout", "sync done, records 2, timeout", "sync done, timeout, records 2", "records 2, sync done, timeout"],
      answer: 1,
      explanation: "Records are batched and delivered in a microtask after the synchronous script, before the timer task runs.",
    },
    {
      id: "q-worker-dom",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Code inside a dedicated Web Worker can call `document.querySelector`.",
      answer: false,
      explanation: "Workers have no DOM access. They send messages to the main thread, which updates the DOM.",
    },
    {
      id: "q-clone",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which values can be sent with `postMessage` without throwing? (Select all that apply)",
      options: ["`new Map([[1, 2]])`", "`{ fn: () => 1 }`", "`new Date()`", "An object with a reference to itself", "A DOM element"],
      answers: [0, 2, 3],
      explanation: "Structured clone supports Maps, Dates and cycles. Functions and DOM nodes throw a DataCloneError.",
    },
    {
      id: "q-transfer",
      format: "text",
      category: "output",
      difficulty: "medium",
      prompt: "After `worker.postMessage(buf, [buf])` where `buf` is an 8-byte ArrayBuffer, what is `buf.byteLength` on the main thread?",
      accepted: ["0"],
      explanation: "Transferring moves the buffer to the worker; the original is detached and has byteLength 0.",
    },
  ],

  recap: [
    "IntersectionObserver reports visibility changes asynchronously without forcing layout; tune with `rootMargin` and `threshold`.",
    "MutationObserver batches DOM change records and delivers them in a microtask after the current script.",
    "Web Workers run JavaScript on another thread without DOM access, communicating via `postMessage`.",
    "Messages are structured-cloned (Maps, Dates, cycles OK; functions and DOM nodes not); large buffers should be transferred.",
    "Wrap worker messaging in id-based request/response promises and reuse workers.",
  ],

  flashcards: [
    { id: "fc-io", kind: "definition", front: "What does `intersectionRatio` represent?", back: "Visible area of the target inside the root divided by the target's total area (0–1)." },
    { id: "fc-mo", kind: "concept", front: "When are MutationObserver callbacks invoked?", back: "In a microtask after the current script, with all records batched." },
    { id: "fc-worker", kind: "interview", front: "What can a Web Worker not access?", back: "The DOM (`document`, `window`), and storage like `localStorage`. It can use fetch, timers, IndexedDB." },
    { id: "fc-transfer", kind: "syntax", front: "How do you send an ArrayBuffer to a worker without copying?", back: "`worker.postMessage(buf, [buf])`: the transfer list moves it." },
    { id: "fc-clone-fn", kind: "mistake", front: "What happens if you postMessage an object containing a function?", back: "It throws a `DataCloneError`; functions cannot be structured-cloned." },
  ],

  references: [
    { label: "MDN: Intersection Observer API", url: "https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API" },
    { label: "MDN: MutationObserver", url: "https://developer.mozilla.org/en-US/docs/Web/API/MutationObserver" },
    { label: "MDN: Using Web Workers", url: "https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers" },
    { label: "MDN: The structured clone algorithm", url: "https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Structured_clone_algorithm" },
    { label: "MDN: Transferable objects", url: "https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects" },
  ],
};

export default observersAndWorkers;
