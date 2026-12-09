import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Events and EventEmitter                                           */
/* -------------------------------------------------------------------------- */

const eventsAndEmitter: Lesson = {
  slug: "events-and-eventemitter",
  title: "Events and the EventEmitter",
  level: "intermediate",
  minutes: 30,
  summary: "Node's event-driven building block: how EventEmitter stores and synchronously calls listeners, the special 'error' event, once/off, promise helpers and listener leaks.",
  objectives: [
    "Create emitters and register, remove and one-shot listeners",
    "Explain that emit() is synchronous and what that implies for ordering and errors",
    "Handle the special 'error' event correctly",
    "Detect and fix listener leaks; use events.once/events.on with AbortSignal",
  ],
  keyConcepts: ["Observer pattern", "EventEmitter", "Synchronous emit", "'error' event", "once / off", "MaxListenersExceededWarning", "events.once / events.on", "EventTarget"],

  what: `An **event** is a named signal that something happened: a request arrived, data is available, a file finished, a process received \`SIGTERM\`. **\`EventEmitter\`** (from \`node:events\`) is the class that lets objects publish events and lets other code subscribe with listener functions: the *observer* pattern.

Much of Node's API is built on it: \`http.Server\` emits \`'request'\` and \`'close'\`, every stream emits \`'data'\`, \`'end'\`, \`'error'\`, \`process\` emits \`'exit'\`, \`'uncaughtException'\` and signals, and child processes emit \`'exit'\`. Node also implements the web-standard \`EventTarget\`/\`Event\` API, used by \`AbortSignal\` and \`BroadcastChannel\`.`,

  why: `Events decouple *producers* from *consumers*: an upload service can emit \`'uploaded'\` without knowing that a thumbnailer, an audit logger and a metrics counter are listening. Adding a new consumer requires no change to the producer.

Production-relevant behaviour you must know:

- \`emit()\` calls listeners **synchronously**, so a slow listener slows the emitter, and a throwing listener throws *into the code that called \`emit\`*.
- An \`'error'\` event with **no listener crashes the process**. Unhandled stream errors are a leading cause of Node crashes.
- Adding a listener per request to a long-lived emitter leaks memory; Node warns after 10 listeners for one event.`,

  how: `An \`EventEmitter\` keeps a map from event name to an array of listener functions.

- \`on(name, fn)\` (alias \`addListener\`) appends \`fn\`; \`prependListener\` inserts at the front. If a \`'newListener'\` listener exists, it is notified first.
- \`once(name, fn)\` registers a wrapper that removes itself and then calls \`fn\`.
- \`emit(name, ...args)\` copies the current listener array, then calls each listener **in registration order, synchronously**, with \`this\` set to the emitter (for non-arrow functions). It returns \`true\` if there were listeners.
- \`off(name, fn)\` (alias \`removeListener\`) removes the most recently added matching instance; \`removeAllListeners(name)\` removes all.
- If \`emit("error", err)\` finds no \`'error'\` listener, it **throws** \`err\` (or an \`ERR_UNHANDLED_ERROR\` wrapper for non-Error values).
- When more than \`getMaxListeners()\` (default 10) listeners are added for one event, Node prints a \`MaxListenersExceededWarning\` once. It is only a warning, intended to reveal leaks.`,

  subtopics: [
    {
      title: "Creating your own emitters",
      body: `Extend \`EventEmitter\` (or compose one) and call \`this.emit\`. Document the events and their arguments; with TypeScript you can type them: \`class Queue extends EventEmitter<{ job: [Job]; drained: [] }>\` (the generic parameter is supported by \`@types/node\`).`,
      code: {
        language: "javascript",
        code: `import { EventEmitter } from "node:events";

class JobQueue extends EventEmitter {
  #jobs = [];
  add(job) {
    this.#jobs.push(job);
    this.emit("added", job, this.#jobs.length);
  }
}

const queue = new JobQueue();
queue.on("added", (job, size) => console.log(\`added \${job.id}, size \${size}\`));
queue.once("added", () => console.log("first job ever"));
queue.add({ id: "a1" });
queue.add({ id: "a2" });
// added a1, size 1
// first job ever
// added a2, size 2`,
      },
    },
    {
      title: "The 'error' event",
      body: `By convention, emitters report failures with \`emit("error", err)\`. If nobody listens, Node throws the error, usually crashing the process with the stack trace of the emitter. Always attach \`'error'\` listeners to streams, sockets, servers and your own emitters, or use APIs that convert errors to promise rejections (\`pipeline\`, \`events.once\`).

\`new EventEmitter({ captureRejections: true })\` routes rejections from \`async\` listeners to the \`'error'\` event (or a \`Symbol.for("nodejs.rejection")\` method) instead of leaving them unhandled.`,
    },
    {
      title: "Promise helpers: events.once and events.on",
      body: `\`await once(emitter, "ready")\` resolves with the event's arguments array, and **rejects if \`'error'\` is emitted first**. \`for await (const [msg] of on(emitter, "message"))\` turns events into an async iterator. Both accept \`{ signal }\` so you can cancel waiting with an \`AbortController\` or \`AbortSignal.timeout(ms)\`.`,
      code: {
        language: "javascript",
        code: `import { once, on } from "node:events";

const server = app.listen(3000);
await once(server, "listening");                       // rejects on 'error' (e.g. EADDRINUSE)

const [code] = await once(child, "exit", { signal: AbortSignal.timeout(5000) });

for await (const [line] of on(rl, "line", { signal })) {
  console.log(line);
}`,
      },
    },
    {
      title: "Listener leaks",
      body: `A listener keeps its closure (and everything the closure references) alive for as long as the emitter lives. Registering a listener on a long-lived emitter (\`process\`, a shared DB client, a global bus) inside a request handler adds one more listener per request, and memory grows forever. The \`MaxListenersExceededWarning\` is the classic symptom:

\`\`\`text
(node:4242) MaxListenersExceededWarning: Possible EventEmitter memory leak detected.
11 error listeners added to [Client]. MaxListeners is 10. Use emitter.setMaxListeners() to increase limit
\`\`\`

Fix the leak (remove listeners with \`off\`, use \`once\`, or register once at startup) instead of raising the limit.`,
    },
  ],

  syntax: {
    body: "The EventEmitter API surface you will use most:",
    code: {
      language: "javascript",
      code: `import { EventEmitter, once, on } from "node:events";

const e = new EventEmitter();
e.on("data", handler);          // add (alias addListener)
e.once("ready", handler);       // add, auto-removed after first call
e.prependListener("data", fn);  // add to the front
e.off("data", handler);         // remove (alias removeListener)
e.emit("data", 1, 2);           // call listeners synchronously → boolean
e.listenerCount("data");        // number
e.eventNames();                 // ['data', 'ready']
e.setMaxListeners(20);          // raise the leak warning threshold
e.removeAllListeners("data");`,
    },
  },

  examples: [
    {
      id: "emit-is-sync",
      title: "emit() runs listeners synchronously, in order",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Minimal emitter with the same semantics as Node's for on/emit.
class Emitter {
  #listeners = new Map();
  on(name, fn) {
    if (!this.#listeners.has(name)) this.#listeners.set(name, []);
    this.#listeners.get(name).push(fn);
    return this;
  }
  emit(name, ...args) {
    const list = this.#listeners.get(name);
    if (!list) return false;
    for (const fn of [...list]) fn.apply(this, args);
    return true;
  }
}

const orders = new Emitter();
orders.on("created", (o) => console.log("  email sent for", o.id));
orders.on("created", (o) => console.log("  stock reserved for", o.id));

console.log("before emit");
const had = orders.emit("created", { id: 42 });
console.log("after emit, had listeners:", had);
console.log("emit with no listeners:", orders.emit("cancelled"));`,
      expectedOutput: `before emit
  email sent for 42
  stock reserved for 42
after emit, had listeners: true
emit with no listeners: false`,
      explanation: "Both listeners finish before `emit` returns: there is no queue and no event loop involved. If a listener needs to do slow work it should start async work (or `setImmediate`) instead of blocking the emitter. The boolean return tells you whether anyone was listening.",
    },
    {
      id: "event-target",
      title: "The web-standard EventTarget (also built into Node)",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const target = new EventTarget();

target.addEventListener("tick", (event) => console.log("tick", event.detail.n));
target.addEventListener("tick", () => console.log("once only"), { once: true });

target.dispatchEvent(new CustomEvent("tick", { detail: { n: 1 } }));
target.dispatchEvent(new CustomEvent("tick", { detail: { n: 2 } }));

// AbortSignal is an EventTarget: this is how cancellation is delivered.
const controller = new AbortController();
controller.signal.addEventListener("abort", () => console.log("aborted:", controller.signal.reason));
controller.abort("client disconnected");`,
      expectedOutput: `tick 1
once only
tick 2
aborted: client disconnected`,
      explanation: "`EventTarget` is the browser's event API; Node implements it for web compatibility. Differences from `EventEmitter`: listeners receive an `Event` object, there is no special `'error'` event, duplicate registrations of the same function are ignored, and errors thrown by listeners are reported as uncaught exceptions instead of propagating to `dispatchEvent`.",
    },
    {
      id: "error-event",
      title: "Advanced: the 'error' event crashes the process when unhandled",
      level: "advanced",
      language: "javascript",
      filename: "error-event.mjs",
      code: `import { EventEmitter } from "node:events";
import { createReadStream } from "node:fs";

const e = new EventEmitter();
try {
  e.emit("error", new Error("disk full"));
} catch (err) {
  console.log("emit threw:", err.message); // emit threw: disk full
}

// Streams report failures through 'error'. Without a listener this kills the process:
createReadStream("/does/not/exist");
// node:events:497
//       throw er; // Unhandled 'error' event
//       ^
// Error: ENOENT: no such file or directory, open '/does/not/exist'
// Emitted 'error' event on ReadStream instance at: …

// Fix: listen, or use pipeline() / events.once() which turn errors into rejections.
createReadStream("/does/not/exist").on("error", (err) => console.log("handled:", err.code));
// handled: ENOENT`,
      explanation: "Because the stream's open happens asynchronously, its `'error'` is emitted later from the event loop, where no `try/catch` can intercept it: the process crashes. This is why every stream, socket and server you create must have an error path.",
    },
    {
      id: "listener-leak",
      title: "Real-world: a listener leak in a request handler",
      level: "real-world",
      language: "javascript",
      code: `// LEAK: one new listener on a long-lived client per request.
app.get("/orders", async (req, res) => {
  db.on("error", (err) => log.error({ err, path: req.url }, "db error")); // captures req!
  res.json(await db.query("SELECT * FROM orders"));
});
// After 11 requests:
// MaxListenersExceededWarning: Possible EventEmitter memory leak detected.
// 11 error listeners added to [Client]. MaxListeners is 10. …

// FIX: register once at startup; handle per-request failures where they occur.
db.on("error", (err) => log.error({ err }, "db error"));
app.get("/orders", async (req, res) => {
  res.json(await db.query("SELECT * FROM orders")); // rejections reach the error handler
});`,
      explanation: "Each listener closure captures `req`, so every request object stays reachable from `db` forever. Heap usage climbs until the process is killed. The warning at 11 listeners is the early signal; raising `setMaxListeners` would only hide it.",
    },
  ],

  internals: `### Data structure

\`lib/events.js\` stores listeners in \`this._events\`, an object created with \`Object.create(null)\` (no prototype keys). For performance, a single listener is stored as a **bare function**, and only the second listener converts the entry into an array. \`_eventsCount\` tracks the number of event names.

\`emit\` special-cases \`'error'\`, then reads \`_events[type]\`. For an array it calls \`arrayClone\` first, so listeners added or removed *during* an emit do not affect the current dispatch. Listeners are invoked with \`ReflectApply(listener, this, args)\`.

\`once\` stores a wrapper whose \`.listener\` property points to the original function, so \`off(name, original)\` can find and remove it before it fires.

### Why emit is synchronous

Synchronous dispatch is predictable and cheap: no allocations for queue entries, no extra event-loop turns. The price is that listeners must be fast. Core APIs that must not surprise users with synchronous callbacks (e.g. errors detected inside a constructor) defer the *emit itself* with \`process.nextTick\`.

### EventTarget vs EventEmitter

Node's \`EventTarget\` (\`lib/internal/event_target.js\`) follows the DOM spec: listeners are deduplicated, \`once\`/\`signal\` options exist, and errors thrown by listeners are reported via \`process.on("error")\`-like uncaught handling instead of propagating. \`NodeEventTarget\` adds some EventEmitter-style methods for compatibility.`,

  mistakes: [
    {
      title: "No 'error' listener on emitters and streams",
      explanation: "An unhandled `'error'` event throws, usually from inside the event loop, crashing the process.",
      wrong: { language: "javascript", code: `const socket = net.connect(5432, "db");\nsocket.write(query);` },
      right: { language: "javascript", code: `const socket = net.connect(5432, "db");\nsocket.on("error", (err) => logger.error({ err }, "db socket failed"));\nsocket.write(query);` },
    },
    {
      title: "Adding listeners per request to long-lived emitters",
      explanation: "Each listener and its closure stay alive as long as the emitter. Register long-lived listeners once, or remove per-request listeners when the request finishes.",
    },
    {
      title: "Removing a listener with a different function reference",
      explanation: "`off` needs the same function object that was added. Inline arrow functions cannot be removed later.",
      wrong: { language: "javascript", code: `emitter.on("data", (d) => handle(d));\nemitter.off("data", (d) => handle(d)); // a different function: nothing removed` },
      right: { language: "javascript", code: `const onData = (d) => handle(d);\nemitter.on("data", onData);\nemitter.off("data", onData);` },
    },
    {
      title: "Expecting async listeners to be awaited",
      explanation: "`emit` ignores return values, so promises returned by `async` listeners are not awaited and their rejections become unhandled rejections (unless `captureRejections` is enabled). Use explicit async coordination (`Promise.all` over handlers, a queue) when you need completion.",
    },
  ],

  bestPractices: [
    "Always handle `'error'` on emitters, streams, sockets and servers, or use promise-based helpers that reject.",
    "Keep listeners fast; start async work instead of blocking inside `emit`.",
    "Use named functions when you need to remove listeners; prefer `once` for one-shot events.",
    "Treat `MaxListenersExceededWarning` as a leak report; fix the cause before raising the limit.",
    "Use `events.once`/`events.on` with `AbortSignal` to wait for events with timeouts.",
    "Document (or type) each event's name and payload as part of your module's API.",
  ],

  interview: [
    {
      question: "Is EventEmitter.emit synchronous or asynchronous?",
      answer: "Synchronous. emit iterates over a copy of the listener array and calls each listener in registration order before returning. Any exception thrown by a listener propagates out of emit. To defer, a listener (or the emitter) must schedule work explicitly with process.nextTick, setImmediate or promises.",
      level: "intermediate",
    },
    {
      question: "What happens when an EventEmitter emits 'error' with no listener?",
      answer: "emit throws the error (wrapping non-Error values in ERR_UNHANDLED_ERROR). If that happens inside an event-loop callback, it becomes an uncaught exception and the process crashes by default. That is why streams, sockets and servers must always have an error handler.",
      level: "intermediate",
    },
    {
      question: "What does MaxListenersExceededWarning mean?",
      answer: "More than the configured maximum (default 10) listeners were added for a single event on one emitter. Node prints the warning once as a hint of a likely memory leak, typically listeners being added per request or per operation without being removed. It does not prevent the listener from being added.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "tiny-event-emitter",
      title: "Implement a tiny EventEmitter",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`class TinyEmitter\` with:
- \`on(name, fn)\` and \`once(name, fn)\`, both returning \`this\`;
- \`off(name, fn)\` that also removes a listener registered with \`once\` (pass the original function);
- \`emit(name, ...args)\` that calls listeners synchronously in registration order on a **copy** of the list and returns \`true\` if there were listeners, else \`false\`;
- \`listenerCount(name)\`;
- Node's error rule: \`emit("error", err)\` with no \`'error'\` listener **throws** \`err\`.`,
      requirements: ["Registration order is preserved", "once listeners run at most once", "off works for once listeners", "Unhandled 'error' throws"],
      starter: `class TinyEmitter {
  constructor() {
    this.listeners = {};
  }
  on(name, fn) {
    (this.listeners[name] ??= []).push(fn);
    return this;
  }
  once(name, fn) {
    return this.on(name, fn);
  }
  off(name, fn) {
    return this;
  }
  emit(name, ...args) {
    for (const fn of this.listeners[name] ?? []) fn(...args);
    return true;
  }
  listenerCount(name) {
    return (this.listeners[name] ?? []).length;
  }
}
`,
      hints: [
        "For `once`, register a wrapper that calls `this.off(name, wrapper)` before calling `fn`, and store `wrapper.listener = fn`.",
        "In `off`, find the last index where `l === fn || l.listener === fn` and splice it out.",
        "In `emit`, handle `name === \"error\"` with no listeners first; otherwise iterate over `[...list]`.",
      ],
      tests: [
        {
          description: "calls listeners in order with arguments",
          call: `(() => { const out = []; const e = new TinyEmitter(); e.on("x", (a) => out.push("1:" + a)).on("x", (a) => out.push("2:" + a)); const had = e.emit("x", "hi"); return [out, had, e.emit("y")]; })()`,
          expected: [["1:hi", "2:hi"], true, false],
        },
        {
          description: "once runs only once",
          call: `(() => { let n = 0; const e = new TinyEmitter(); e.once("x", () => n++); e.emit("x"); e.emit("x"); return [n, e.listenerCount("x")]; })()`,
          expected: [1, 0],
        },
        {
          description: "off removes on and once listeners",
          call: `(() => { let n = 0; const f = () => n++; const g = () => n += 10; const e = new TinyEmitter(); e.on("x", f); e.once("x", g); e.off("x", f); e.off("x", g); e.emit("x"); return [n, e.listenerCount("x")]; })()`,
          expected: [0, 0],
        },
        {
          description: "unhandled error throws",
          call: `(() => { const e = new TinyEmitter(); try { e.emit("error", new Error("boom")); return "no throw"; } catch (err) { return err.message; } })()`,
          expected: "boom",
        },
        {
          description: "listener added during emit does not run in that emit",
          call: `(() => { const out = []; const e = new TinyEmitter(); e.on("x", () => { out.push("a"); e.on("x", () => out.push("late")); }); e.emit("x"); e.emit("x"); return out; })()`,
          expected: ["a", "a", "late"],
          hidden: true,
        },
        {
          description: "handled error does not throw",
          call: `(() => { const e = new TinyEmitter(); let got; e.on("error", (err) => { got = err.message; }); e.emit("error", new Error("handled")); return got; })()`,
          expected: "handled",
          hidden: true,
        },
      ],
      solution: `class TinyEmitter {
  constructor() {
    this.listeners = {};
  }
  on(name, fn) {
    (this.listeners[name] ??= []).push(fn);
    return this;
  }
  once(name, fn) {
    const wrapper = (...args) => {
      this.off(name, wrapper);
      fn.apply(this, args);
    };
    wrapper.listener = fn;
    return this.on(name, wrapper);
  }
  off(name, fn) {
    const list = this.listeners[name];
    if (!list) return this;
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i] === fn || list[i].listener === fn) {
        list.splice(i, 1);
        break;
      }
    }
    if (list.length === 0) delete this.listeners[name];
    return this;
  }
  emit(name, ...args) {
    const list = this.listeners[name];
    if (!list || list.length === 0) {
      if (name === "error") throw args[0];
      return false;
    }
    for (const fn of [...list]) fn.apply(this, args);
    return true;
  }
  listenerCount(name) {
    return (this.listeners[name] ?? []).length;
  }
}`,
      explanation: "The `once` wrapper removes itself before calling the original, so even if the listener emits the same event recursively it will not run twice. Storing `wrapper.listener` lets `off` match the original function, exactly like Node. Iterating over a copy freezes the listener set for the current emit, and throwing on an unhandled `'error'` reproduces Node's crash-by-default behaviour.",
    },
    {
      kind: "self-check",
      id: "fix-listener-leak",
      title: "Find and fix an event listener leak",
      difficulty: "medium",
      language: "javascript",
      prompt: `This WebSocket server leaks memory. Explain why and fix it.

\`\`\`js
const bus = new EventEmitter(); // app-wide

wss.on("connection", (socket) => {
  bus.on("broadcast", (msg) => socket.send(msg));
  socket.on("message", (msg) => bus.emit("broadcast", msg));
});
\`\`\``,
      requirements: ["Identify what keeps each socket alive", "Remove the listener at the right moment", "Handle errors"],
      hints: ["What happens to the `broadcast` listener when the socket closes?", "Keep a reference to the listener so you can `off` it in the socket's `'close'` handler."],
      checklist: [
        "Explains that each connection adds a `broadcast` listener that captures `socket`, and it is never removed",
        "Closed sockets stay reachable from `bus`, and sending to them throws or wastes work",
        "Stores the listener in a variable and calls `bus.off(\"broadcast\", listener)` on `socket` `'close'`",
        "Adds a `socket.on(\"error\", …)` handler",
        "Mentions that `bus.setMaxListeners(0)` would hide, not fix, the problem (and is needed only for legitimately many listeners)",
      ],
      solution: `const bus = new EventEmitter();
bus.setMaxListeners(0); // many sockets legitimately listen; leaks are prevented below

wss.on("connection", (socket) => {
  const onBroadcast = (msg) => socket.send(msg);
  bus.on("broadcast", onBroadcast);

  socket.on("message", (msg) => bus.emit("broadcast", msg));
  socket.on("error", (err) => logger.warn({ err }, "socket error"));
  socket.on("close", () => bus.off("broadcast", onBroadcast));
});`,
      explanation: "Listeners are strong references. Tying the listener's lifetime to the socket's lifetime (remove on close) lets closed sockets be garbage-collected. Here many listeners are expected, so raising the max is legitimate only *after* the removal is in place.",
    },
  ],

  quiz: [
    {
      id: "q-emit-order",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is logged?",
      code: { language: "javascript", code: `const e = new EventEmitter();\ne.on("x", () => console.log("listener"));\nconsole.log("before");\ne.emit("x");\nconsole.log("after");` },
      options: ["before, after, listener", "before, listener, after", "listener, before, after", "before, after"],
      answer: 1,
      explanation: "emit is synchronous: the listener runs before emit returns.",
    },
    {
      id: "q-error-unhandled",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Emitting 'error' on an EventEmitter with no 'error' listener is silently ignored.",
      answer: false,
      explanation: "It throws the error, which usually crashes the process.",
    },
    {
      id: "q-once-promise",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What does `await once(server, \"listening\")` do if the server emits 'error' (e.g. EADDRINUSE) first?",
      options: ["Waits forever", "Resolves with the error", "Rejects with the error", "Crashes the process"],
      answer: 2,
      explanation: "`events.once` listens for 'error' too and rejects, which makes startup failures catchable with try/await.",
    },
    {
      id: "q-max-listeners",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "What is the default maximum number of listeners per event before Node prints a leak warning?",
      accepted: ["10", "ten"],
      explanation: "The default is 10 (`EventEmitter.defaultMaxListeners`); exceeding it prints MaxListenersExceededWarning once.",
    },
  ],

  recap: [
    "EventEmitter maps event names to listener arrays; many core objects extend it.",
    "emit() is synchronous, calls listeners in order on a copy of the list, and returns whether any existed.",
    "Unhandled 'error' events throw and usually crash the process.",
    "once wraps listeners; off needs the same function reference.",
    "Leaks come from listeners added per operation to long-lived emitters; the 10-listener warning flags them.",
  ],

  flashcards: [
    { id: "fc-emit-sync", kind: "concept", front: "Does `emit` queue listeners on the event loop?", back: "No. It calls them synchronously, in registration order, before returning." },
    { id: "fc-error-event", kind: "mistake", front: "What happens on `emit('error')` without a listener?", back: "The error is thrown; inside an event-loop callback that crashes the process." },
    { id: "fc-events-once", kind: "syntax", front: "How do you await an event with a timeout?", back: "`await once(emitter, 'ready', { signal: AbortSignal.timeout(5000) })` from `node:events`." },
    { id: "fc-leak-warning", kind: "interview", front: "MaxListenersExceededWarning indicates?", back: "Likely listener leak: >10 listeners for one event on one emitter, often added per request." },
  ],

  references: [
    { label: "Node.js API: Events", url: "https://nodejs.org/api/events.html" },
    { label: "MDN: EventTarget", url: "https://developer.mozilla.org/en-US/docs/Web/API/EventTarget" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Buffers                                                            */
/* -------------------------------------------------------------------------- */

const buffers: Lesson = {
  slug: "buffers",
  title: "Buffers: Binary Data and Encodings",
  level: "intermediate",
  minutes: 30,
  summary: "Work with raw bytes in Node: Buffer as a Uint8Array subclass, allocation and pooling, encodings (utf8, base64, hex), multi-byte characters split across chunks, and reading binary protocols.",
  objectives: [
    "Create Buffers safely and explain alloc vs allocUnsafe",
    "Convert between strings and bytes with the right encoding",
    "Avoid corrupting multi-byte characters that span chunk boundaries",
    "Read and write integers with explicit endianness",
  ],
  keyConcepts: ["Bytes vs characters", "Buffer extends Uint8Array", "alloc vs allocUnsafe", "Buffer pool", "Encodings", "subarray shares memory", "Endianness", "TextDecoder streaming"],

  what: `A **Buffer** is a fixed-length sequence of raw **bytes** (integers 0–255). Node uses Buffers wherever data is binary or not yet decoded: file contents, network packets, hashes, images, compressed data.

Since Node 4, \`Buffer\` is a **subclass of \`Uint8Array\`**, so it works anywhere a typed array is accepted and supports indexing (\`buf[0]\`), \`length\` and iteration. It adds Node-specific helpers: encoding conversion (\`toString("base64")\`), \`Buffer.concat\`, \`equals\`, \`readUInt32BE\` and friends.

Strings in JavaScript are sequences of UTF-16 code units; bytes are not characters. \`"é".length\` is 1, but it is **2 bytes** in UTF-8.`,

  why: `Every byte that enters or leaves a Node process (sockets, files, child process pipes) arrives as binary data. Mistakes with Buffers cause:

- **Corrupted text**: decoding each network chunk separately splits a multi-byte UTF-8 character and produces \`\\uFFFD\` replacement characters.
- **Security leaks**: \`Buffer.allocUnsafe\` returns uninitialised memory that may contain old data (passwords, tokens) if you send it without filling it.
- **Wrong sizes**: \`Content-Length\` set from \`string.length\` instead of \`Buffer.byteLength(string)\` breaks HTTP responses containing non-ASCII text.
- **Broken protocols**: reading a 32-bit integer with the wrong endianness.`,

  how: `**Memory.** A Buffer's bytes live in an \`ArrayBuffer\` backing store **outside the V8 heap**, so large binary data does not bloat the GC-managed heap (it appears in \`process.memoryUsage().arrayBuffers\`).

**Allocation.**
- \`Buffer.alloc(n)\` allocates and **zero-fills**: safe.
- \`Buffer.allocUnsafe(n)\` skips zero-filling: faster, but contains arbitrary old memory until you overwrite it. For sizes below \`Buffer.poolSize >>> 1\` (4 KiB), it slices from a pre-allocated **8 KiB pool**, so small allocations are cheap.
- \`Buffer.from(string, encoding)\`, \`Buffer.from(array)\`, \`Buffer.from(arrayBuffer, offset, length)\` (shares memory).

**Encodings** for \`Buffer.from(str, enc)\` and \`buf.toString(enc)\`: \`utf8\` (default), \`utf16le\`, \`latin1\`, \`ascii\`, \`base64\`, \`base64url\`, \`hex\`.

**Views.** \`buf.subarray(start, end)\` returns a new Buffer **sharing the same memory**: writing to one changes the other. (\`buf.slice\` behaves the same for Buffers but is deprecated in docs because \`Uint8Array.prototype.slice\` copies.) Use \`Buffer.from(buf)\` or \`Uint8Array.prototype.slice\` to copy.`,

  subtopics: [
    {
      title: "Bytes vs characters",
      body: `UTF-8 uses 1 byte for ASCII, 2 bytes for most Latin/Greek/Cyrillic accents, 3 bytes for most CJK characters and 4 bytes for emoji. JavaScript's \`length\` counts UTF-16 code units (emoji count as 2). For anything that measures bytes (HTTP \`Content-Length\`, database column limits, file sizes) use \`Buffer.byteLength(str)\` or \`new TextEncoder().encode(str).length\`.`,
      code: {
        language: "javascript",
        code: `"cafe".length;               // 4
Buffer.byteLength("cafe");   // 4
"café".length;               // 4
Buffer.byteLength("café");   // 5
"🚀".length;                 // 2 (surrogate pair)
Buffer.byteLength("🚀");     // 4`,
      },
    },
    {
      title: "Encodings in practice",
      body: `- **hex**: 2 characters per byte; used for hashes and IDs (\`crypto.createHash("sha256").digest("hex")\`).
- **base64**: 4 characters per 3 bytes (+33%); used to embed binary in JSON, email, data URLs.
- **base64url**: base64 with \`-\` and \`_\` instead of \`+\` and \`/\`, and no \`=\` padding; safe in URLs and used by JWTs.
- **latin1** maps bytes 0–255 one-to-one to code points; useful for legacy protocols but not a general text encoding.

Decoding invalid UTF-8 replaces bad sequences with U+FFFD (�) silently; use \`new TextDecoder("utf-8", { fatal: true })\` when you must reject invalid input.`,
    },
    {
      title: "Chunks and multi-byte characters",
      body: `Streams deliver data in arbitrary chunks. A 2-byte character can be split with the first byte at the end of one chunk and the second at the start of the next. Calling \`chunk.toString()\` on each chunk corrupts it. Solutions: \`stream.setEncoding("utf8")\` (uses a \`StringDecoder\` internally), \`string_decoder\`, \`TextDecoder\` with \`{ stream: true }\`, or collect all chunks and \`Buffer.concat\` before decoding.`,
    },
    {
      title: "Binary protocols and endianness",
      body: `Network protocols specify byte order. **Big-endian** (network byte order) stores the most significant byte first; **little-endian** stores it last (x86 and ARM are little-endian internally). Buffers expose explicit methods (\`readUInt16BE\`, \`readInt32LE\`, \`writeBigUInt64BE\`, \`readFloatLE\`), and \`DataView\` provides the same in standard JavaScript (\`getUint32(offset, littleEndian)\`).`,
      code: {
        language: "javascript",
        code: `const header = Buffer.alloc(6);
header.writeUInt8(1, 0);          // version
header.writeUInt8(7, 1);          // message type
header.writeUInt32BE(1024, 2);    // payload length, network byte order
console.log(header);              // <Buffer 01 07 00 00 04 00>
console.log(header.readUInt32BE(2)); // 1024
console.log(header.readUInt32LE(2)); // 262144 (wrong byte order)`,
      },
    },
  ],

  syntax: {
    body: "Creating, converting, combining and comparing Buffers:",
    code: {
      language: "javascript",
      code: `const a = Buffer.from("héllo", "utf8");     // <Buffer 68 c3 a9 6c 6c 6f>
const b = Buffer.from("68656c6c6f", "hex");  // 'hello'
const c = Buffer.alloc(16);                  // 16 zero bytes
const d = Buffer.allocUnsafe(16).fill(0);    // fast, then explicitly filled

a.toString("base64");      // 'aMOpbGxv'
a.toString("hex");         // '68c3a96c6c6f'
a.length;                  // 6 (bytes)
Buffer.concat([a, b]);     // new Buffer with both
a.subarray(0, 1);          // shares memory with a
a.equals(Buffer.from("héllo")); // true
Buffer.isBuffer(a);        // true
a instanceof Uint8Array;   // true`,
    },
  },

  examples: [
    {
      id: "bytes-vs-length",
      title: "Characters vs bytes with TextEncoder",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const encoder = new TextEncoder(); // standard API; Buffer.from(str) in Node

for (const text of ["hello", "café", "日本", "🚀"]) {
  const bytes = encoder.encode(text);
  console.log(text, "length:", text.length, "bytes:", bytes.length, "hex:", [...bytes].map((b) => b.toString(16).padStart(2, "0")).join(" "));
}`,
      expectedOutput: `hello length: 5 bytes: 5 hex: 68 65 6c 6c 6f
café length: 4 bytes: 5 hex: 63 61 66 c3 a9
日本 length: 2 bytes: 6 hex: e6 97 a5 e6 9c ac
🚀 length: 2 bytes: 4 hex: f0 9f 9a 80`,
      explanation: "`length` counts UTF-16 code units, not bytes. The rocket emoji is one character, two UTF-16 code units and four UTF-8 bytes. Any limit or header that is defined in bytes must be computed on the encoded data (`Buffer.byteLength` in Node).",
    },
    {
      id: "split-utf8",
      title: "A multi-byte character split across chunks",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const bytes = new TextEncoder().encode("über"); // c3 bc 62 65 72
const chunk1 = bytes.subarray(0, 1);               // c3 (first half of ü)
const chunk2 = bytes.subarray(1);                  // bc 62 65 72

// Wrong: decode each chunk independently
const naive = new TextDecoder().decode(chunk1) + new TextDecoder().decode(chunk2);
console.log("naive:", naive, "| contains U+FFFD:", naive.includes("\\uFFFD"));

// Right: a streaming decoder keeps incomplete bytes between calls
const decoder = new TextDecoder();
const streamed = decoder.decode(chunk1, { stream: true }) + decoder.decode(chunk2);
console.log("streamed:", streamed);`,
      expectedOutput: `naive: ��ber | contains U+FFFD: true
streamed: über`,
      explanation: "Each half of the 2-byte sequence is invalid on its own, so independent decoding produces two replacement characters. A streaming decoder buffers the dangling `c3` byte until the next chunk completes it. In Node, `readable.setEncoding(\"utf8\")` and `StringDecoder` do the same.",
    },
    {
      id: "binary-header",
      title: "Advanced: reading a binary header with DataView",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Frame: [version u8][type u8][length u32 big-endian][payload…]
const frame = new Uint8Array([2, 5, 0x00, 0x00, 0x01, 0x00, 104, 105]);
const view = new DataView(frame.buffer, frame.byteOffset, frame.byteLength);

const version = view.getUint8(0);
const type = view.getUint8(1);
const length = view.getUint32(2);           // big-endian is the DataView default
const lengthLE = view.getUint32(2, true);   // misread as little-endian
const payload = frame.subarray(6);          // a view, no copy

console.log({ version, type, length, lengthLE });
console.log(new TextDecoder().decode(payload));`,
      expectedOutput: `{ version: 2, type: 5, length: 256, lengthLE: 65536 }
hi`,
      explanation: "Bytes `00 00 01 00` are 256 in big-endian and 65536 in little-endian. In Node you would write `buf.readUInt32BE(2)`. Note the `byteOffset` argument: a Buffer (or subarray) may be a view into a larger shared ArrayBuffer (e.g. the 8 KiB pool), so always pass offset and length when creating a DataView.",
    },
    {
      id: "collect-body",
      title: "Real-world: collecting a request body with a size limit",
      level: "real-world",
      language: "javascript",
      filename: "read-body.mjs",
      code: `export async function readJsonBody(req, limit = 1_000_000) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {          // chunks are Buffers
    size += chunk.length;
    if (size > limit) {
      const err = new Error("Payload too large");
      err.status = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks, size).toString("utf8"); // decode once, at the end
  return JSON.parse(text);
}

// POST {"name":"Zoë"}  ->  { name: 'Zoë' }
// POST 5 MB body       ->  Error: Payload too large (status 413)`,
      explanation: "Collecting Buffers and decoding once avoids split-character corruption; summing `chunk.length` measures bytes, which is what a limit should constrain. `Buffer.concat(list, totalLength)` avoids recomputing the total. Framework body parsers (Express's `express.json({ limit })`) do exactly this.",
    },
  ],

  internals: `### Allocation and the pool

\`Buffer.allocUnsafe(size)\` and \`Buffer.from(string)\` for small sizes slice from a shared 8 KiB \`ArrayBuffer\` pool (\`Buffer.poolSize = 8192\`, used for sizes below 4096). Pool slices share one backing store, which is why \`buf.buffer\` may be much larger than the Buffer and why \`byteOffset\` matters. A single small Buffer that is retained can keep the whole 8 KiB pool slab alive. \`Buffer.alloc\` and \`allocUnsafeSlow\` never use the pool.

### Off-heap memory and GC

Backing stores are allocated with the system allocator and reported to V8 as *external memory*, which influences GC scheduling. They are freed when the JavaScript \`ArrayBuffer\` object is collected. Heavy Buffer churn shows up as growth in \`arrayBuffers\`/\`external\` and RSS rather than \`heapUsed\`.

### Encoding implementation

UTF-8 and base64 conversions are implemented in C++ using **simdutf**, which validates and transcodes with SIMD instructions; this is why \`Buffer.from(str)\` and \`toString("base64")\` are very fast. \`Buffer.isUtf8()\` and \`Buffer.isAscii()\` (Node 18.14+/19.6+) expose simdutf validation directly.

### Maximum size

\`buffer.constants.MAX_LENGTH\` is the largest Buffer the platform allows (it depends on the architecture and V8 version; on 64-bit systems it is many gigabytes). \`fs.readFile\` has its own limit of 2 GiB and fails with \`ERR_FS_FILE_TOO_LARGE\`, which is another reason to stream large files.`,

  mistakes: [
    {
      title: "Sending allocUnsafe memory without filling it",
      explanation: "`Buffer.allocUnsafe` may contain data from previously freed memory, such as other users' requests. Fill it completely before exposing it, or use `Buffer.alloc`.",
      wrong: { language: "javascript", code: `const buf = Buffer.allocUnsafe(1024);\nbuf.write(shortMessage);\nsocket.write(buf); // leaks up to 1 KB of old memory` },
      right: { language: "javascript", code: `const buf = Buffer.alloc(1024);   // zero-filled\nconst n = buf.write(shortMessage);\nsocket.write(buf.subarray(0, n));` },
    },
    {
      title: "Using string.length for byte sizes",
      explanation: "HTTP `Content-Length` is in bytes. Non-ASCII text makes `str.length` too small, truncating responses.",
      wrong: { language: "javascript", code: `res.setHeader("Content-Length", body.length);` },
      right: { language: "javascript", code: `res.setHeader("Content-Length", Buffer.byteLength(body));` },
    },
    {
      title: "Decoding each chunk separately",
      explanation: "Multi-byte characters split across chunks become U+FFFD. Use `setEncoding`, `StringDecoder`/`TextDecoder` with streaming, or concatenate then decode.",
      wrong: { language: "javascript", code: `let body = "";\nreq.on("data", (chunk) => { body += chunk.toString(); });` },
      right: { language: "javascript", code: `req.setEncoding("utf8");\nlet body = "";\nreq.on("data", (text) => { body += text; });` },
    },
    {
      title: "Assuming subarray copies",
      explanation: "`subarray` (and `Buffer#slice`) return views into the same memory; modifying the view modifies the original, and retaining a small view keeps the large parent alive. Copy with `Buffer.from(view)` when you need independence.",
    },
  ],

  bestPractices: [
    "Use `Buffer.alloc` by default; use `allocUnsafe` only when you immediately overwrite every byte.",
    "Specify encodings explicitly (`toString(\"utf8\")`, `Buffer.from(s, \"base64\")`).",
    "Measure sizes in bytes (`Buffer.byteLength`) for limits and headers.",
    "Decode streaming text with `setEncoding`, `StringDecoder` or a streaming `TextDecoder`.",
    "Compare secrets with `crypto.timingSafeEqual(a, b)` rather than `a.equals(b)`.",
    "Prefer standard `Uint8Array`/`TextEncoder` APIs in code that should also run in browsers.",
  ],

  interview: [
    {
      question: "What is a Buffer and how does it relate to Uint8Array?",
      answer: "A Buffer is Node's representation of a fixed-length byte sequence. Since Node 4 it is a subclass of Uint8Array, so it supports typed-array operations, plus Node-specific helpers for encodings, concatenation, comparison and reading/writing integers with explicit endianness. Its memory lives outside the V8 heap in an ArrayBuffer backing store.",
      level: "intermediate",
    },
    {
      question: "Why is Buffer.allocUnsafe faster than Buffer.alloc, and when is it dangerous?",
      answer: "allocUnsafe skips zero-filling and, for sizes under 4 KiB, slices from a pre-allocated 8 KiB pool. The memory may contain old data, so sending or persisting it before overwriting every byte can leak sensitive information. alloc zero-fills and is safe.",
      level: "intermediate",
    },
    {
      question: "How do you correctly decode a UTF-8 stream?",
      answer: "Avoid calling toString on each chunk, because multi-byte characters may be split across chunks. Use readable.setEncoding('utf8') or a StringDecoder/TextDecoder in streaming mode, which buffers incomplete byte sequences, or collect all Buffers, Buffer.concat them and decode once.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "hex-roundtrip",
      title: "Hex encode and decode bytes",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `toHex(bytes)` that turns a `Uint8Array` into a lowercase hex string (two characters per byte), and `fromHex(hex)` that turns a hex string back into a `Uint8Array`. `fromHex` must throw an `Error` with message `Invalid hex` for odd lengths or non-hex characters.",
      requirements: ["Two lowercase hex digits per byte (pad with 0)", "fromHex returns a Uint8Array", "Validate input"],
      input: "toHex(new Uint8Array([0, 15, 255]))",
      expectedOutput: `"000fff"`,
      starter: `function toHex(bytes) {
  return [...bytes].map((b) => b.toString(16)).join("");
}

function fromHex(hex) {
  return new Uint8Array();
}
`,
      hints: [
        "`b.toString(16).padStart(2, \"0\")` gives exactly two digits.",
        "Validate with `/^([0-9a-fA-F]{2})*$/` before parsing.",
        "Parse each pair with `parseInt(hex.slice(i, i + 2), 16)`.",
      ],
      tests: [
        { description: "pads single digits", call: "toHex(new Uint8Array([0, 15, 255]))", expected: "000fff" },
        { description: "round-trip", call: `Array.from(fromHex(toHex(new TextEncoder().encode("Hi!"))))`, expected: [72, 105, 33] },
        { description: "fromHex returns Uint8Array", call: `fromHex("ff00") instanceof Uint8Array`, expected: true },
        { description: "invalid input throws", call: `[(() => { try { fromHex("abc"); return "ok"; } catch (e) { return e.message; } })(), (() => { try { fromHex("zz"); return "ok"; } catch (e) { return e.message; } })()]`, expected: ["Invalid hex", "Invalid hex"], hidden: true },
        { description: "uppercase input accepted", call: `Array.from(fromHex("0A0B"))`, expected: [10, 11], hidden: true },
      ],
      solution: `function toHex(bytes) {
  let out = "";
  for (const b of bytes) out += b.toString(16).padStart(2, "0");
  return out;
}

function fromHex(hex) {
  if (!/^([0-9a-fA-F]{2})*$/.test(hex)) throw new Error("Invalid hex");
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}`,
      explanation: "Each byte is exactly two hex digits, so padding is essential (`0x0f` must become `0f`, not `f`). Validating before parsing avoids `parseInt` silently accepting partial input. Node's `Buffer.from(hex, \"hex\")` stops at the first invalid character instead of throwing, which is why explicit validation is wise for user input.",
    },
    {
      kind: "code",
      id: "frame-parser",
      title: "Parse length-prefixed frames from a byte stream",
      difficulty: "hard",
      language: "javascript",
      prompt: `A TCP protocol sends messages as frames: a **2-byte big-endian length** followed by that many bytes of UTF-8 text. TCP may split or merge frames arbitrarily. Write \`createFrameParser()\` returning an object with \`push(chunk)\`: it accepts a \`Uint8Array\` chunk and returns an array of **all complete messages** (decoded strings) now available, keeping incomplete data for the next call.`,
      requirements: ["Handle frames split across chunks", "Handle several frames in one chunk", "Handle a length prefix split across chunks", "Decode UTF-8 only once a frame is complete"],
      starter: `function createFrameParser() {
  return {
    push(chunk) {
      const len = (chunk[0] << 8) | chunk[1];
      return [new TextDecoder().decode(chunk.subarray(2, 2 + len))];
    },
  };
}
`,
      hints: [
        "Keep a `pending` Uint8Array; on each push, create a new array of `pending.length + chunk.length` and copy both in.",
        "Loop: while at least 2 bytes are pending, read `len = (p[0] << 8) | p[1]`; if fewer than `2 + len` bytes are pending, stop.",
        "Otherwise decode `p.subarray(2, 2 + len)`, push it to the results, and set `pending = p.subarray(2 + len)`.",
      ],
      tests: [
        {
          description: "one complete frame",
          call: `createFrameParser().push(new Uint8Array([0, 2, 104, 105]))`,
          expected: ["hi"],
        },
        {
          description: "two frames in one chunk",
          call: `createFrameParser().push(new Uint8Array([0, 1, 97, 0, 2, 98, 99]))`,
          expected: ["a", "bc"],
        },
        {
          description: "frame split across chunks",
          call: `(() => { const p = createFrameParser(); return [p.push(new Uint8Array([0, 3, 102])), p.push(new Uint8Array([111, 111]))]; })()`,
          expected: [[], ["foo"]],
        },
        {
          description: "length prefix split, multi-byte char split",
          call: `(() => { const p = createFrameParser(); const body = new TextEncoder().encode("é!"); return [p.push(new Uint8Array([0])), p.push(new Uint8Array([3, body[0]])), p.push(new Uint8Array([body[1], body[2]]))]; })()`,
          expected: [[], [], ["é!"]],
          hidden: true,
        },
        {
          description: "empty frame",
          call: `createFrameParser().push(new Uint8Array([0, 0, 0, 1, 120]))`,
          expected: ["", "x"],
          hidden: true,
        },
      ],
      solution: `function createFrameParser() {
  let pending = new Uint8Array(0);
  const decoder = new TextDecoder();

  return {
    push(chunk) {
      const merged = new Uint8Array(pending.length + chunk.length);
      merged.set(pending, 0);
      merged.set(chunk, pending.length);
      pending = merged;

      const messages = [];
      while (pending.length >= 2) {
        const len = (pending[0] << 8) | pending[1];
        if (pending.length < 2 + len) break;           // wait for more data
        messages.push(decoder.decode(pending.subarray(2, 2 + len)));
        pending = pending.subarray(2 + len);
      }
      return messages;
    },
  };
}`,
      explanation: "TCP is a byte stream with no message boundaries, so every binary protocol needs framing. Buffering until a complete frame exists also guarantees that UTF-8 decoding never sees a partial character. In Node you would use `Buffer.concat` and `buf.readUInt16BE(0)`; for production parsers, avoid re-copying on every push by keeping a list of chunks and an offset.",
    },
  ],

  quiz: [
    {
      id: "q-bytelength",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is `Buffer.byteLength(\"naïve\")`?",
      options: ["5", "6", "10", "4"],
      answer: 1,
      explanation: "`ï` takes 2 bytes in UTF-8; the other four letters take 1 byte each.",
    },
    {
      id: "q-alloc-unsafe",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about `Buffer.allocUnsafe(100)` are true? (Select all that apply)",
      options: ["It may contain old data from memory", "It is zero-filled", "It may be sliced from the shared 8 KiB pool", "It is allocated on the V8 heap"],
      answers: [0, 2],
      explanation: "allocUnsafe skips zero-filling and uses the pool for sizes under 4 KiB. Buffer memory lives outside the V8 heap.",
    },
    {
      id: "q-subarray",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is printed?",
      code: { language: "javascript", code: `const a = Buffer.from("abc");\nconst b = a.subarray(0, 1);\nb[0] = 0x7a; // 'z'\nconsole.log(a.toString());` },
      options: ["abc", "zbc", "z", "An error"],
      answer: 1,
      explanation: "subarray shares memory with the original, so writing to `b` changes `a`.",
    },
    {
      id: "q-base64url",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which Buffer encoding name produces URL-safe base64 without padding (used in JWTs)?",
      accepted: ["base64url"],
      explanation: "`base64url` replaces `+`/`/` with `-`/`_` and omits `=` padding.",
    },
  ],

  recap: [
    "Buffer = fixed-length bytes, a Uint8Array subclass with memory outside the V8 heap.",
    "alloc zero-fills; allocUnsafe is faster but may expose old memory; small allocations use an 8 KiB pool.",
    "Strings ↔ bytes need an encoding: utf8, base64, base64url, hex, latin1, utf16le.",
    "Bytes ≠ characters: use byteLength for limits; decode streams with a streaming decoder.",
    "subarray shares memory; binary protocols need explicit endianness and framing.",
  ],

  flashcards: [
    { id: "fc-buffer-def", kind: "definition", front: "What is a Buffer?", back: "A fixed-length sequence of bytes; a Uint8Array subclass with encoding and binary helpers, stored off the V8 heap." },
    { id: "fc-unsafe", kind: "mistake", front: "Risk of `Buffer.allocUnsafe`?", back: "Uninitialised memory may contain old sensitive data; overwrite every byte or use `Buffer.alloc`." },
    { id: "fc-split-char", kind: "concept", front: "Why can `chunk.toString()` corrupt text?", back: "A multi-byte UTF-8 character can be split across chunks; decoding halves yields U+FFFD." },
    { id: "fc-endian", kind: "syntax", front: "Read a 32-bit unsigned big-endian integer at offset 4?", back: "`buf.readUInt32BE(4)` or `new DataView(buf.buffer, buf.byteOffset).getUint32(4)`." },
  ],

  references: [
    { label: "Node.js API: Buffer", url: "https://nodejs.org/api/buffer.html" },
    { label: "Node.js API: String decoder", url: "https://nodejs.org/api/string_decoder.html" },
    { label: "MDN: TextDecoder", url: "https://developer.mozilla.org/en-US/docs/Web/API/TextDecoder" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 3: Streams                                                            */
/* -------------------------------------------------------------------------- */

const streams: Lesson = {
  slug: "streams",
  title: "Streams: Readable, Writable, Transform and Backpressure",
  level: "advanced",
  minutes: 45,
  summary: "Process data piece by piece with constant memory: the four stream types, highWaterMark and backpressure, pipeline() for safe composition, async iteration and Web Streams interop.",
  objectives: [
    "Describe Readable, Writable, Duplex and Transform streams and object mode",
    "Explain backpressure: highWaterMark, write() returning false and 'drain'",
    "Compose streams safely with pipeline() and async generators",
    "Convert between Node streams and Web Streams",
  ],
  keyConcepts: ["Readable / Writable / Duplex / Transform", "Chunks", "highWaterMark", "Backpressure", "'drain'", "Flowing vs paused mode", "pipeline()", "Async iteration", "Object mode", "Web Streams"],

  what: `A **stream** is an abstraction for data that arrives or leaves **over time, in chunks**, instead of all at once. Node has four base types in \`node:stream\`:

| Type | Direction | Examples |
|---|---|---|
| **Readable** | source | \`fs.createReadStream\`, HTTP request (server side), \`process.stdin\` |
| **Writable** | sink | \`fs.createWriteStream\`, HTTP response, \`process.stdout\` |
| **Duplex** | both, independent | TCP socket (\`net.Socket\`) |
| **Transform** | both, output derived from input | \`zlib.createGzip()\`, \`crypto.createCipheriv\`, CSV parsers |

Streams carry Buffers (or strings) by default; **object mode** streams carry arbitrary JavaScript values. All streams are EventEmitters (\`'data'\`, \`'end'\`, \`'error'\`, \`'finish'\`, \`'close'\`, \`'drain'\`).`,

  why: `Without streams, serving a 4 GB video or exporting 10 million rows means loading everything into memory first: high latency (nothing is sent until everything is ready), huge memory use, and crashes. With streams, memory stays roughly constant (a few chunks in flight), the first byte goes out immediately, and stages run concurrently (read → compress → upload).

The key benefit is **backpressure**: when a slow consumer (a client on a mobile network, a slow disk) cannot keep up, the producer is paused automatically instead of buffering unbounded data in memory. Ignoring backpressure is a classic cause of out-of-memory crashes in Node services.`,

  how: `Every stream has an internal **buffer** and a **highWaterMark** threshold: 64 KiB for byte streams by default (16 KiB before Node 22) and 16 objects in object mode.

**Writable side.** \`writable.write(chunk)\` adds the chunk to the buffer and returns \`false\` once the buffered size reaches \`highWaterMark\`. That return value is the backpressure signal: the producer should stop writing and wait for the **\`'drain'\`** event, emitted when the buffer has been flushed. Writing anyway still works, but memory grows without limit.

**Readable side.** A readable calls its \`_read()\` to fetch data and \`push()\`es chunks into its buffer; \`push\` returns \`false\` when the buffer is full, so the source stops reading. In **paused mode** consumers pull with \`read()\` / \`'readable'\`; attaching a \`'data'\` listener or calling \`pipe()\` switches to **flowing mode**, where chunks are pushed to the consumer as fast as they arrive.

**pipe and pipeline.** \`src.pipe(dest)\` wires the two: it writes each chunk to \`dest\`, pauses \`src\` when \`write\` returns \`false\`, resumes on \`'drain'\`. But \`pipe\` does **not** forward errors or destroy the other streams on failure. **\`pipeline(src, ...transforms, dest)\`** (from \`node:stream/promises\`) does: it handles backpressure, propagates the first error, destroys every stream on failure (closing file descriptors and sockets), and returns a promise.`,

  subtopics: [
    {
      title: "Consuming readables: async iteration",
      body: `The simplest correct way to read a stream is \`for await (const chunk of readable)\`. It respects backpressure (the next chunk is not read until your loop body finishes), propagates errors as exceptions, and destroys the stream if you \`break\`. Async generators can also *be* transforms inside \`pipeline\`.`,
      code: {
        language: "javascript",
        code: `import { createReadStream, createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import { createGzip } from "node:zlib";

await pipeline(
  createReadStream("access.log"),
  async function* (source) {               // a transform written as an async generator
    for await (const chunk of source) yield chunk.toString().toUpperCase();
  },
  createGzip(),
  createWriteStream("access.log.gz"),
);
console.log("compressed"); // runs only after everything is flushed; throws on any error`,
      },
    },
    {
      title: "Implementing custom streams",
      body: `Subclass or use the simplified constructor and implement \`read\`, \`write\`/\`final\`, or \`transform\`/\`flush\`. Call the callback to signal completion (or pass an error); call \`this.push(chunk)\` to emit data from a readable/transform. \`Readable.from(iterable)\` creates a readable from any (async) iterable.`,
      code: {
        language: "javascript",
        code: `import { Transform, Readable } from "node:stream";

const toLines = new Transform({
  readableObjectMode: true,         // emits strings (objects), consumes bytes
  transform(chunk, encoding, callback) {
    this.tail = (this.tail ?? "") + chunk.toString("utf8");
    const lines = this.tail.split("\\n");
    this.tail = lines.pop();        // keep the incomplete last line
    for (const line of lines) this.push(line);
    callback();
  },
  flush(callback) {
    if (this.tail) this.push(this.tail);
    callback();
  },
});

Readable.from(["a\\nb", "c\\nd"]).pipe(toLines).on("data", (line) => console.log(line));
// a
// bc
// d`,
      },
    },
    {
      title: "Backpressure by hand",
      body: `When you write to a stream in a loop (not via \`pipe\`/\`pipeline\`), you must honour \`write()\`'s return value. With \`events.once\` the pattern is short:`,
      code: {
        language: "javascript",
        code: `import { once } from "node:events";

async function writeRows(rows, out) {
  for (const row of rows) {
    if (!out.write(JSON.stringify(row) + "\\n")) {
      await once(out, "drain");     // wait until the buffer has been flushed
    }
  }
  out.end();
  await once(out, "finish");
}`,
      },
    },
    {
      title: "Web Streams interop",
      body: `Node also implements the WHATWG **Web Streams** API (\`ReadableStream\`, \`WritableStream\`, \`TransformStream\`, \`TextDecoderStream\`, \`CompressionStream\`) as globals. \`fetch()\` response bodies are Web \`ReadableStream\`s. Convert with \`Readable.fromWeb(webStream)\` / \`Readable.toWeb(nodeReadable)\` (and the \`Writable\`/\`Duplex\` equivalents). \`pipeline\` also accepts web streams directly. Web Streams use the same backpressure idea, expressed through \`desiredSize\` and promise-returning \`write()\`.`,
      code: {
        language: "javascript",
        code: `import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createWriteStream } from "node:fs";

const res = await fetch("https://example.com/big.csv");
await pipeline(Readable.fromWeb(res.body), createWriteStream("big.csv")); // constant memory download`,
      },
    },
  ],

  syntax: {
    body: "The core stream APIs:",
    code: {
      language: "javascript",
      code: `import { Readable, Writable, Transform, PassThrough } from "node:stream";
import { pipeline, finished } from "node:stream/promises";

readable.on("data", (chunk) => {});    // flowing mode
for await (const chunk of readable) {} // preferred consumption
readable.pause(); readable.resume();
readable.setEncoding("utf8");

const ok = writable.write(chunk);      // false => wait for 'drain'
writable.end(lastChunk);               // then 'finish'

await pipeline(src, transform1, transform2, dest);
await finished(stream);                // resolves when done, rejects on error
stream.destroy(err);                   // abort and release resources`,
    },
  },

  examples: [
    {
      id: "generator-pipeline",
      title: "Stream-like processing with async generators",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Each stage pulls one chunk at a time: this is how pipeline() with
// async generators works in Node, and it runs anywhere.
async function* source() {
  for (const chunk of ["id,amount\\n1,10\\n2,", "25\\n3,7\\n"]) {
    console.log("read chunk");
    yield chunk;
  }
}

async function* splitLines(chunks) {
  let tail = "";
  for await (const chunk of chunks) {
    const lines = (tail + chunk).split("\\n");
    tail = lines.pop();
    yield* lines;
  }
  if (tail) yield tail;
}

async function* parseRows(lines) {
  let header = true;
  for await (const line of lines) {
    if (header) { header = false; continue; }
    const [id, amount] = line.split(",");
    yield { id: Number(id), amount: Number(amount) };
  }
}

let total = 0;
for await (const row of parseRows(splitLines(source()))) {
  console.log("row", row.id);
  total += row.amount;
}
console.log("total", total);`,
      expectedOutput: `read chunk
row 1
read chunk
row 2
row 3
total 42`,
      explanation: "The output interleaves reading and processing: the second chunk is only read after row 1 has been consumed. That is pull-based backpressure: memory holds one chunk and one partial line, no matter how large the input. Row 2 spans both chunks, which the line splitter handles by carrying the tail forward.",
    },
    {
      id: "web-stream-backpressure",
      title: "Backpressure with Web Streams (desiredSize)",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const received = [];
const slowSink = new WritableStream(
  {
    async write(chunk) {
      await new Promise((r) => setTimeout(r, 10)); // a slow consumer
      received.push(chunk);
    },
  },
  new CountQueuingStrategy({ highWaterMark: 2 }),
);

const writer = slowSink.getWriter();
const sizes = [];
for (const chunk of ["a", "b", "c", "d"]) {
  writer.write(chunk);           // not awaited: just queueing
  sizes.push(writer.desiredSize);
}
console.log("desiredSize after each write:", sizes.join(", "));

await writer.ready;              // resolves when the queue drops below highWaterMark
console.log("ready again, desiredSize:", writer.desiredSize > 0);
await writer.close();
console.log("received:", received.join(""));`,
      expectedOutput: `desiredSize after each write: 1, 0, -1, -2
ready again, desiredSize: true
received: abcd`,
      explanation: "`desiredSize` is `highWaterMark - queued`. Once it reaches 0 or below, the producer should wait on `writer.ready`, the Web Streams equivalent of Node's `write()` returning `false` and the `'drain'` event. Here the producer ignores the signal and the queue grows to -2; a producer that awaited `writer.ready` before each write would never exceed the mark.",
    },
    {
      id: "pipe-vs-pipeline",
      title: "Advanced: why pipeline() instead of pipe()",
      level: "advanced",
      language: "javascript",
      filename: "serve-gzip.mjs",
      code: `import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { createGzip } from "node:zlib";
import { pipeline } from "node:stream/promises";

createServer(async (req, res) => {
  // BAD: if the client disconnects, res errors but the file stream and gzip keep
  // running (file descriptor leak); if the file is missing, the error is unhandled.
  // createReadStream("big.log").pipe(createGzip()).pipe(res);

  res.setHeader("Content-Encoding", "gzip");
  try {
    await pipeline(createReadStream("big.log"), createGzip(), res);
  } catch (err) {
    // ERR_STREAM_PREMATURE_CLOSE when the client aborts; ENOENT if the file is missing
    console.log("stream failed:", err.code);
    if (!res.headersSent) res.writeHead(500).end();
  }
}).listen(3000);

// Client disconnects mid-download -> "stream failed: ERR_STREAM_PREMATURE_CLOSE",
// and all three streams are destroyed (the file descriptor is closed).`,
      explanation: "`pipe` only forwards data and backpressure. Errors in any stream are not propagated, and other streams are not cleaned up, so aborted downloads leak file descriptors until the process hits EMFILE. `pipeline` destroys every stream when one fails and reports the error once.",
    },
    {
      id: "csv-export",
      title: "Real-world: streaming a database export to S3-compatible storage",
      level: "real-world",
      language: "javascript",
      filename: "export.mjs",
      code: `import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { createGzip } from "node:zlib";

async function* toCsv(rows) {
  yield "id,email,created_at\\n";
  for await (const row of rows) {
    yield \`\${row.id},\${row.email},\${row.created_at.toISOString()}\\n\`;
  }
}

export async function exportUsers(db, upload) {
  const cursor = db.query("SELECT id, email, created_at FROM users").stream(); // object mode, ~100 rows buffered
  await pipeline(
    cursor,
    toCsv,
    createGzip(),
    upload.createWriteStream("exports/users.csv.gz"),
  );
}
// Exports 20 million rows with ~50 MB RSS; a slow upload pauses the database cursor.`,
      explanation: "Each stage only holds a few chunks. If the upload is slow, backpressure propagates all the way back: gzip stops reading, the generator stops pulling, and the database cursor stops fetching rows. This is the production pattern for exports, ETL jobs and log shipping.",
    },
  ],

  visualization: {
    id: "node-streams",
    caption: "Adjust the producer and consumer speeds and the highWaterMark. Watch the buffer fill until write() returns false, the producer pause, and the 'drain' event resume it. Turn backpressure off to see memory grow without bound.",
  },

  internals: `### Readable state machine

Each Readable has a \`ReadableState\`: a buffer (a linked list of chunks, \`BufferList\`), \`length\` (bytes or objects buffered), \`highWaterMark\`, and flags like \`flowing\` (\`null\` initially, \`true\`/\`false\` once a consumer chooses), \`ended\`, \`destroyed\`. \`read()\` calls \`_read(size)\` when \`length < highWaterMark\`; \`push()\` appends and returns \`length < highWaterMark\`. In flowing mode, \`'data'\` is emitted as chunks arrive and \`flow()\` repeatedly calls \`read()\`.

### Writable state machine

\`WritableState\` tracks \`length\` (including the chunk currently being written), a buffered request queue, \`writing\`, \`needDrain\` and \`corked\`. \`write()\` computes \`ret = state.length < state.highWaterMark\`; if false it sets \`needDrain\`. When \`_write\`'s callback fires and the queue is empty with \`needDrain\` set, \`'drain'\` is emitted (asynchronously, via \`process.nextTick\`). \`cork()\`/\`uncork()\` batch small writes into one \`_writev\` call, which is how HTTP sends headers and body in one packet.

### Destroy and error propagation

\`destroy(err)\` sets \`destroyed\`, calls \`_destroy\`, and emits \`'error'\` (if given) and \`'close'\`. Since Node 14, \`autoDestroy\` is on by default, so streams destroy themselves after \`'end'\`/\`'finish'\`. \`pipeline\` attaches \`finished()\` (eos) listeners to every stream and destroys all of them when any errors or closes prematurely.

### Default highWaterMark

Node 22 raised the default from 16 KiB to **64 KiB** for byte streams, which reduces per-chunk overhead for file and network I/O. \`fs.createReadStream\` has always used 64 KiB. You can read and set the default with \`stream.getDefaultHighWaterMark()\` / \`setDefaultHighWaterMark()\`.`,

  mistakes: [
    {
      title: "Ignoring write()'s return value",
      explanation: "Writing in a tight loop without checking `write()` buffers everything in memory when the destination is slower than the source.",
      wrong: { language: "javascript", code: `for (const row of millionsOfRows) {\n  out.write(JSON.stringify(row) + "\\n"); // memory explodes on a slow disk\n}` },
      right: { language: "javascript", code: `for (const row of millionsOfRows) {\n  if (!out.write(JSON.stringify(row) + "\\n")) await once(out, "drain");\n}` },
    },
    {
      title: "Using pipe() without error handling",
      explanation: "`pipe` does not propagate errors or destroy the other streams. A failure leaves descriptors open and may crash the process with an unhandled `'error'`.",
      wrong: { language: "javascript", code: `fs.createReadStream(src).pipe(zlib.createGzip()).pipe(fs.createWriteStream(dest));` },
      right: { language: "javascript", code: `await pipeline(fs.createReadStream(src), zlib.createGzip(), fs.createWriteStream(dest));` },
    },
    {
      title: "Buffering a whole stream into memory unnecessarily",
      explanation: "Collecting all chunks (or calling `.text()` / `readFile`) defeats the purpose of streaming for large data. Process chunk by chunk and stream the output.",
    },
    {
      title: "Mixing consumption styles",
      explanation: "Attaching a `'data'` listener and also using `for await`, or `pipe` plus `'readable'`, makes streams fight over data. Pick one consumption method per stream.",
    },
  ],

  bestPractices: [
    "Use `pipeline()` from `node:stream/promises` for composing streams; avoid bare `pipe()`.",
    "Consume readables with `for await`; write transforms as async generators where possible.",
    "Honour backpressure when writing manually: check `write()` and await `'drain'`.",
    "Always handle errors and abort cleanly (`AbortSignal` with `pipeline(..., { signal })`).",
    "Use object mode for record streams; keep chunk sizes reasonable for byte streams.",
    "Convert `fetch` bodies with `Readable.fromWeb` (or pass web streams to `pipeline` directly).",
  ],

  interview: [
    {
      question: "What is backpressure and how do Node streams implement it?",
      answer: "Backpressure is the mechanism that slows a fast producer down to the pace of a slow consumer so buffers do not grow without bound. Each stream has a highWaterMark. writable.write() returns false when the buffered size reaches it, and the producer should wait for 'drain'. On the readable side push() returns false and _read is not called again until the buffer drains. pipe() and pipeline() do this automatically by pausing and resuming the source.",
      level: "intermediate",
    },
    {
      question: "Why prefer stream.pipeline over readable.pipe?",
      answer: "pipe handles data flow and backpressure but does not propagate errors or clean up: if one stream errors, others stay open and errors may be unhandled. pipeline wires the same flow, destroys all streams when any fails or closes early, reports a single error via callback or promise, and accepts async generators and AbortSignal.",
      level: "intermediate",
    },
    {
      question: "What are the four stream types? Give an example of each.",
      answer: "Readable (fs.createReadStream, an HTTP request on the server), Writable (fs.createWriteStream, an HTTP response), Duplex with independent read and write sides (a TCP socket), and Transform whose output is computed from its input (zlib.createGzip, a CSV parser). PassThrough is a trivial Transform.",
      level: "beginner",
    },
    {
      question: "What is the difference between flowing and paused mode?",
      answer: "In paused mode data stays buffered until the consumer calls read() (typically in a 'readable' handler). In flowing mode data is emitted via 'data' events as soon as it is available. Adding a 'data' listener, calling resume() or pipe() switches to flowing; pause() or removing pipe destinations switches back. for await uses the paused-mode read() mechanism under the hood.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "line-splitter",
      title: "Chunk-boundary-safe line splitter",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `createLineSplitter()` returning `{ push(chunk), flush() }`. `push` takes a string chunk and returns an array of complete lines (without the newline); text after the last `\\n` is kept for later. `flush()` returns the remaining partial line as a one-element array (or `[]` if empty). Support both `\\n` and `\\r\\n` line endings (strip the `\\r`).",
      requirements: ["Lines may span chunks", "Several lines may be in one chunk", "Handle \\r\\n", "flush returns any remainder"],
      input: `(() => { const s = createLineSplitter(); return [s.push("a\\nb"), s.push("c\\n"), s.flush()]; })()`,
      expectedOutput: `[["a"], ["bc"], []]`,
      starter: `function createLineSplitter() {
  return {
    push(chunk) {
      return chunk.split("\\n");
    },
    flush() {
      return [];
    },
  };
}
`,
      hints: [
        "Keep a `tail` string in the closure; prepend it to each chunk before splitting.",
        "After `split(\"\\n\")`, the last element is incomplete: store it as the new tail.",
        "Strip a trailing `\\r` from each complete line with `line.endsWith(\"\\r\") ? line.slice(0, -1) : line`.",
      ],
      tests: [
        { description: "line spanning chunks", call: `(() => { const s = createLineSplitter(); return [s.push("a\\nb"), s.push("c\\n"), s.flush()]; })()`, expected: [["a"], ["bc"], []] },
        { description: "multiple lines in one chunk", call: `createLineSplitter().push("x\\ny\\nz\\n")`, expected: ["x", "y", "z"] },
        { description: "flush returns the remainder", call: `(() => { const s = createLineSplitter(); s.push("partial"); return s.flush(); })()`, expected: ["partial"] },
        { description: "CRLF split between chunks", call: `(() => { const s = createLineSplitter(); return [s.push("one\\r"), s.push("\\ntwo\\r\\n")]; })()`, expected: [[], ["one", "two"]], hidden: true },
        { description: "empty lines are preserved", call: `createLineSplitter().push("a\\n\\nb\\n")`, expected: ["a", "", "b"], hidden: true },
      ],
      solution: `function createLineSplitter() {
  let tail = "";
  const clean = (line) => (line.endsWith("\\r") ? line.slice(0, -1) : line);
  return {
    push(chunk) {
      const parts = (tail + chunk).split("\\n");
      tail = parts.pop();
      return parts.map(clean);
    },
    flush() {
      const rest = clean(tail);
      tail = "";
      return rest === "" ? [] : [rest];
    },
  };
}`,
      explanation: "Chunk boundaries are arbitrary, so the incomplete final piece must be carried over. Because `\\r` is only stripped from *complete* lines, a `\\r\\n` split across chunks still works: the `\\r` stays in the tail until the `\\n` arrives. This is the core of `readline` and of every line-oriented Transform stream.",
    },
    {
      kind: "code",
      id: "backpressure-writable",
      title: "A writable with highWaterMark and drain",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`createWritable({ highWaterMark, sink })\` modelling a Node Writable. \`sink(chunk)\` is an async function that writes **one chunk at a time** (never call it concurrently). Return an object with:
- \`write(chunk)\`: queue the string chunk, start processing if idle, and return \`buffered < highWaterMark\` where \`buffered\` is the total length of all queued chunks **including the one being written**. If it returns \`false\`, remember that a drain is needed.
- \`onDrain(fn)\`: register a listener called once each time the queue becomes empty after a \`write\` returned \`false\`.
- a \`buffered\` getter.`,
      requirements: ["Sequential sink calls in order", "Correct boolean from write()", "Drain fires only after a false return, when the queue empties", "buffered decreases as chunks complete"],
      starter: `function createWritable({ highWaterMark, sink }) {
  let buffered = 0;
  return {
    write(chunk) {
      buffered += chunk.length;
      sink(chunk);
      return true;
    },
    onDrain(fn) {},
    get buffered() {
      return buffered;
    },
  };
}
`,
      hints: [
        "Keep a `queue`, a `writing` flag, a `needDrain` flag and a list of drain listeners.",
        "Process with an async loop: `while (queue.length) { await sink(queue[0]); buffered -= queue.shift().length; }`.",
        "When the loop ends, set `writing = false`; if `needDrain`, reset it and call every drain listener.",
      ],
      tests: [
        {
          description: "write returns false once highWaterMark is reached; drain fires once",
          call: `(async () => { let drains = 0; const w = createWritable({ highWaterMark: 10, sink: () => new Promise((r) => setTimeout(r, 5)) }); w.onDrain(() => drains++); const results = [w.write("aaaa"), w.write("bbbb"), w.write("cccc")]; await new Promise((r) => setTimeout(r, 60)); return { results, drains, buffered: w.buffered }; })()`,
          expected: { results: [true, true, false], drains: 1, buffered: 0 },
        },
        {
          description: "sink is called sequentially, in order",
          call: `(async () => { const log = []; let active = 0, max = 0; const w = createWritable({ highWaterMark: 100, sink: async (c) => { active++; max = Math.max(max, active); await new Promise((r) => setTimeout(r, 3)); log.push(c); active--; } }); w.write("x"); w.write("y"); w.write("z"); await new Promise((r) => setTimeout(r, 40)); return { log, max }; })()`,
          expected: { log: ["x", "y", "z"], max: 1 },
        },
        {
          description: "no drain when write never returned false",
          call: `(async () => { let drains = 0; const w = createWritable({ highWaterMark: 100, sink: async () => {} }); w.onDrain(() => drains++); w.write("hello"); await new Promise((r) => setTimeout(r, 20)); return drains; })()`,
          expected: 0,
          hidden: true,
        },
        {
          description: "buffered counts the in-flight chunk",
          call: `(async () => { const w = createWritable({ highWaterMark: 5, sink: () => new Promise((r) => setTimeout(r, 10)) }); const first = w.write("abc"); const sizeNow = w.buffered; await new Promise((r) => setTimeout(r, 30)); return [first, sizeNow, w.buffered]; })()`,
          expected: [true, 3, 0],
          hidden: true,
        },
      ],
      solution: `function createWritable({ highWaterMark, sink }) {
  const queue = [];
  const drainListeners = [];
  let buffered = 0;
  let writing = false;
  let needDrain = false;

  async function processQueue() {
    writing = true;
    while (queue.length > 0) {
      await sink(queue[0]);
      buffered -= queue.shift().length;
    }
    writing = false;
    if (needDrain) {
      needDrain = false;
      for (const fn of drainListeners) fn();
    }
  }

  return {
    write(chunk) {
      queue.push(chunk);
      buffered += chunk.length;
      const ok = buffered < highWaterMark;
      if (!ok) needDrain = true;
      if (!writing) processQueue();
      return ok;
    },
    onDrain(fn) {
      drainListeners.push(fn);
    },
    get buffered() {
      return buffered;
    },
  };
}`,
      explanation: "This mirrors Node's `WritableState`: `length` includes the chunk being written, `write()` returns `length < highWaterMark`, a false return sets `needDrain`, and `'drain'` is emitted when the buffer empties. The writable still accepts data after returning `false`; backpressure is a cooperative protocol, which is exactly why producers that ignore the return value can exhaust memory.",
    },
  ],

  quiz: [
    {
      id: "q-write-false",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "`writable.write(chunk)` returned `false`. What does that mean?",
      options: ["The chunk was rejected and must be re-sent", "The internal buffer reached highWaterMark; stop writing until 'drain'", "The stream has ended", "An error occurred"],
      answer: 1,
      optionNotes: ["The chunk was accepted and buffered.", null, "Writing after end throws ERR_STREAM_WRITE_AFTER_END instead.", "Errors are reported via 'error'."],
      explanation: "false is the backpressure signal. The chunk is buffered; further writes should wait for 'drain'.",
    },
    {
      id: "q-pipeline-benefit",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "What does `pipeline()` do that `pipe()` does not? (Select all that apply)",
      options: ["Propagates errors from any stream", "Destroys all streams when one fails", "Handles backpressure", "Returns a promise (from node:stream/promises)"],
      answers: [0, 1, 3],
      explanation: "Both handle backpressure. pipeline additionally propagates errors, cleans up all streams and offers a promise API.",
    },
    {
      id: "q-socket-type",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "A TCP socket (`net.Socket`) is which stream type?",
      options: ["Readable", "Writable", "Duplex", "Transform"],
      answer: 2,
      explanation: "A socket has independent readable and writable sides: Duplex. A Transform's output is derived from its input.",
    },
    {
      id: "q-hwm-default",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "In Node 22+, what is the default highWaterMark for byte streams, in KiB? (number)",
      accepted: ["64", "64 KiB", "64KiB", "64kb"],
      explanation: "Node 22 raised the default from 16 KiB to 64 KiB. Object-mode streams default to 16 objects.",
    },
    {
      id: "q-memory-scenario",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A job reads 5 GB from S3 and writes it to local disk using `source.on(\"data\", (c) => file.write(c))`. Memory climbs to several GB on slow disks. Best fix?",
      options: ["Increase --max-old-space-size", "Use pipeline(source, file) so the source pauses when the file's buffer is full", "Call file.write synchronously", "Use a bigger highWaterMark"],
      answer: 1,
      explanation: "The 'data' handler ignores write()'s return value, so data piles up in the writable's buffer. pipeline applies backpressure (and error handling).",
    },
  ],

  recap: [
    "Four stream types: Readable, Writable, Duplex, Transform; object mode carries JS values.",
    "highWaterMark (64 KiB bytes / 16 objects by default) sets buffer thresholds.",
    "Backpressure: write() returns false → wait for 'drain'; push() returns false → stop reading.",
    "Use pipeline() for composition: backpressure, error propagation and cleanup.",
    "Consume with for await; write transforms as async generators.",
    "Web Streams are built in; convert with Readable.fromWeb/toWeb.",
  ],

  flashcards: [
    { id: "fc-backpressure", kind: "definition", front: "What is backpressure?", back: "Slowing a fast producer to a slow consumer's pace so buffers stay bounded (write() → false, wait for 'drain')." },
    { id: "fc-pipeline", kind: "syntax", front: "Safe way to chain streams?", back: "`await pipeline(src, ...transforms, dest)` from `node:stream/promises`." },
    { id: "fc-pipe-problem", kind: "mistake", front: "What does `pipe()` not do?", back: "Propagate errors or destroy the other streams on failure (leaks descriptors, unhandled errors)." },
    { id: "fc-stream-types", kind: "concept", front: "Duplex vs Transform?", back: "Duplex: independent read and write sides (socket). Transform: output computed from input (gzip)." },
  ],

  references: [
    { label: "Node.js API: Stream", url: "https://nodejs.org/api/stream.html" },
    { label: "Node.js Learn: Backpressuring in streams", url: "https://nodejs.org/en/learn/modules/backpressuring-in-streams" },
    { label: "Node.js API: Web Streams", url: "https://nodejs.org/api/webstreams.html" },
    { label: "MDN: Streams API", url: "https://developer.mozilla.org/en-US/docs/Web/API/Streams_API" },
  ],
};

const eventsStreamsBuffers: Module = {
  slug: "events-streams-buffers",
  title: "Events, Buffers and Streams",
  level: "intermediate",
  introduction: `Node's I/O model rests on three building blocks. **EventEmitter** lets objects announce that something happened; **Buffers** hold raw bytes; **streams** combine both to move data through a program in chunks, with backpressure keeping memory bounded. Together they explain how HTTP requests, file reads, sockets and compression actually work under the hood.`,
  objectives: [
    "Use EventEmitter correctly, including error events and leak prevention",
    "Handle binary data and text encodings with Buffers",
    "Build and compose streams with pipeline() and async generators",
    "Explain and apply backpressure to keep memory usage constant",
  ],
  lessons: [eventsAndEmitter, buffers, streams],
  quiz: [
    {
      id: "m-esb-emit",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "EventEmitter listeners are queued and run on a later turn of the event loop.",
      answer: false,
      explanation: "emit() calls listeners synchronously.",
    },
    {
      id: "m-esb-content-length",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Responses containing emoji are cut off at the client. The handler sets `Content-Length: body.length`. Fix?",
      options: ["Use `Buffer.byteLength(body)`", "Remove UTF-8", "Use `body.length * 2`", "Send the body twice"],
      answer: 0,
      explanation: "Content-Length is in bytes; emoji take 4 UTF-8 bytes but count as 2 in string length.",
    },
    {
      id: "m-esb-pipeline",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A file download endpoint leaks file descriptors when clients disconnect early. It uses `fs.createReadStream(p).pipe(res)`. Best fix?",
      options: ["Call gc() after each request", "Use `pipeline(fs.createReadStream(p), res)` and handle its rejection", "Increase ulimit", "Read the file with readFileSync"],
      answer: 1,
      explanation: "pipeline destroys the file stream when the response closes prematurely, closing the descriptor.",
    },
    {
      id: "m-esb-types",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these are Readable streams (or have a readable side)? (Select all that apply)",
      options: ["http.IncomingMessage (server request)", "http.ServerResponse", "net.Socket", "process.stdin", "fs.createWriteStream(...)"],
      answers: [0, 2, 3],
      explanation: "The request and stdin are Readable, a socket is Duplex. The response and write streams are Writable.",
    },
  ],
  assignment: {
    title: "Streaming log processor",
    brief: "Build a CLI that reads a large NDJSON log file (one JSON object per line), filters entries by level, enriches them, and writes gzip-compressed output, using constant memory and emitting progress events.",
    requirements: [
      "Use `pipeline()` with `fs.createReadStream`, a line-splitting step, a JSON-parsing transform (object mode), a filter, `zlib.createGzip()` and `fs.createWriteStream`",
      "Decode bytes correctly across chunk boundaries (no corrupted UTF-8)",
      "Expose an EventEmitter-based progress reporter emitting `progress` every 10,000 lines and `done` at the end",
      "Handle malformed lines by counting them, not crashing",
      "Support cancellation with Ctrl+C via an AbortController passed to `pipeline`",
    ],
    acceptanceCriteria: [
      "Processing a 2 GB file keeps RSS below 150 MB",
      "Output decompresses to exactly the filtered lines",
      "Killing the input mid-way (or Ctrl+C) leaves no open file descriptors and exits with a clear message",
      "Unit tests cover the line splitter with chunks split mid-line and mid-character",
    ],
    stretchGoals: ["Accept input from `fetch()` (convert with `Readable.fromWeb`) as well as from files"],
  },
  summary: [
    "EventEmitter dispatches synchronously; unhandled 'error' events crash; listener leaks are flagged at 10.",
    "Buffers hold bytes off the V8 heap; choose encodings explicitly and measure sizes in bytes.",
    "Streams process data in chunks; highWaterMark and backpressure keep memory bounded.",
    "pipeline() is the safe way to compose streams; async generators make transforms easy.",
  ],
};

export default eventsStreamsBuffers;
