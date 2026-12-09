import type { Lesson } from "@/types/content";

const workerThreads: Lesson = {
  slug: "worker-threads",
  title: "Worker Threads: Parallel JavaScript for CPU-Bound Work",
  level: "advanced",
  minutes: 45,
  summary: "Run CPU-heavy JavaScript in parallel with node:worker_threads: Worker, parentPort and workerData, structured-clone messaging, zero-copy transfers, SharedArrayBuffer with Atomics, MessageChannel, worker pools and resource limits.",
  objectives: [
    "Decide when worker threads help (CPU-bound JavaScript) and when they do not (I/O)",
    "Create workers and exchange data with workerData, postMessage and parentPort",
    "Explain structured clone, transferList and SharedArrayBuffer and choose between them",
    "Use a worker pool (such as Piscina) with bounded queues, timeouts and resource limits",
    "Handle worker errors, exits and graceful shutdown",
  ],
  keyConcepts: ["node:worker_threads", "isMainThread / parentPort / workerData", "Structured clone", "transferList", "SharedArrayBuffer", "Atomics", "MessageChannel", "Worker pool (Piscina)", "resourceLimits", "V8 isolate per worker"],

  what: `\`node:worker_threads\` lets one Node process run **several JavaScript threads in parallel**. Each \`Worker\` is a separate thread with its **own V8 isolate, heap and event loop**; it runs a script (or inline code) and communicates with the thread that created it by **passing messages**.

The core API:

| API | Where | Purpose |
|---|---|---|
| \`new Worker(file, { workerData })\` | creator | Start a thread running \`file\`, with initial data |
| \`isMainThread\` | anywhere | \`true\` on the main thread, \`false\` inside a worker |
| \`workerData\` | worker | A structured-cloned copy of the data passed at creation |
| \`parentPort.postMessage(v)\` / \`.on("message")\` | worker | Talk to the creator |
| \`worker.postMessage(v)\` / \`worker.on("message")\` | creator | Talk to the worker |
| \`worker.on("error" / "exit")\` | creator | Uncaught exceptions and thread termination |
| \`MessageChannel\`, \`SharedArrayBuffer\`, \`Atomics\` | both | Extra channels and shared memory |

Workers are for **CPU-bound JavaScript**: image and PDF processing, compression of large payloads in pure JS, parsing huge documents, cryptographic or numeric computation, template rendering at scale. They are *not* for I/O, which Node already handles asynchronously on the main thread (see the *Non-blocking I/O and the libuv Thread Pool* lesson).`,

  why: `Node runs your JavaScript on a single thread. That is ideal for I/O-heavy servers, but one CPU-heavy request blocks **every** request on the instance:

- A report endpoint that builds a 20 MB CSV with complex formatting holds the event loop for 3 seconds; health checks time out and the load balancer kills the pod.
- Resizing an uploaded image in pure JavaScript makes p99 latency of unrelated endpoints spike.
- Parsing a large XML feed with a synchronous parser stalls WebSocket heartbeats, disconnecting clients.

You could split the work into chunks with \`setImmediate\` (partitioning), but that only interleaves the work; it never uses a second core. Worker threads give you **real parallelism inside one process**, cheaper than spawning processes (shared process memory, fast messaging, optional shared memory) and without changing your deployment model.`,

  how: `When you call \`new Worker("./resize.js")\`:

1. Node creates a new OS thread, then a fresh **V8 isolate** with its own heap and a new **libuv event loop**. Node's bootstrap runs again inside it (built-in modules are available; \`process.env\` is a copy).
2. \`workerData\` is serialised with the **structured clone algorithm** (the HTML standard, as in browsers) and deserialised in the worker.
3. A \`MessagePort\` pair links the two threads. \`postMessage(value)\` clones \`value\` into a queue; the receiving thread's event loop picks it up and emits \`'message'\`.
4. Objects in the \`transferList\` (\`ArrayBuffer\`, \`MessagePort\`, \`FileHandle\`…) are **moved** instead of copied: the sender's copy becomes detached (length 0) and the receiver gets the memory without a copy.
5. A \`SharedArrayBuffer\` is neither copied nor moved: both threads see **the same memory**, and \`Atomics\` provides race-free reads, writes and waits.
6. When the worker's event loop has nothing left to do (or it calls \`process.exit()\`, or the creator calls \`worker.terminate()\`), the thread stops and \`'exit'\` fires with the exit code. An uncaught exception emits \`'error'\` on the \`Worker\` object and then \`'exit'\` with code 1; it does **not** crash the main thread.

Starting a worker costs tens of milliseconds and several MB of memory, so production code keeps a **pool** of long-lived workers and feeds tasks to them rather than spawning one per request.`,

  subtopics: [
    {
      title: "When worker threads help, and when they do not",
      body: `| Workload | Use workers? | Why |
|---|---|---|
| \`JSON.parse\` of a 200 MB file, image processing in JS, heavy regex, hashing in pure JS | **Yes** | CPU-bound JavaScript blocks the event loop |
| Database queries, HTTP calls, file reads | **No** | Already async; a worker only adds messaging overhead |
| \`crypto.scrypt\`, async \`zlib\` | Usually no | Already run on the libuv thread pool |
| \`bcrypt.hashSync\`, \`zlib.gzipSync\` in a request handler | Switch to the async API first | The async variants already offload the work |
| Native addons such as \`sharp\` | Usually no | They run work on their own threads |

Rule of thumb: measure first. If \`perf_hooks.monitorEventLoopDelay()\` shows long delays and the CPU profile points at your own JavaScript, workers (or partitioning) are the answer.`,
    },
    {
      title: "Structured clone: what can cross the boundary",
      body: `Messages and \`workerData\` are copied with the **structured clone algorithm**, which supports primitives, plain objects, arrays, \`Date\`, \`RegExp\`, \`Map\`, \`Set\`, \`ArrayBuffer\` and typed arrays, \`Error\` objects, \`BigInt\` and cyclic references. It does **not** support functions (throws \`DataCloneError\`), and class instances arrive as **plain objects** without their prototype. Getters are evaluated, symbols-keyed properties are dropped. Design messages as plain data (DTOs) and reconstruct classes on the other side if needed. You can try the same algorithm in any modern runtime with the global \`structuredClone()\`.`,
      code: {
        language: "javascript",
        code: `structuredClone({ when: new Date(0), tags: new Set(["a"]) }); // ok, types preserved
structuredClone({ run() {} });          // throws DataCloneError
structuredClone(new URL("https://x")); // URL is not cloneable: DataCloneError`,
      },
    },
    {
      title: "Zero-copy transfer with transferList",
      body: `Cloning a 100 MB buffer copies 100 MB. Pass it in the **transfer list** instead: \`worker.postMessage(buf, [buf])\` (or \`postMessage({ pixels }, [pixels.buffer])\`). Ownership moves to the receiver and the sender's \`ArrayBuffer\` becomes detached (\`byteLength === 0\`). Note that Node's \`Buffer.from()\`/\`Buffer.alloc()\` of small sizes may use a shared internal pool; transferring such a buffer's underlying \`ArrayBuffer\` would detach the pool, so Node refuses it. Allocate dedicated memory (\`new ArrayBuffer\`, \`Buffer.allocUnsafeSlow\`) for data you plan to transfer.`,
    },
    {
      title: "SharedArrayBuffer and Atomics",
      body: `A \`SharedArrayBuffer\` posted to a worker is **shared**, not copied: both threads read and write the same bytes. Plain reads and writes can race, so use \`Atomics\`: \`Atomics.add(view, i, 1)\` is an indivisible increment, \`Atomics.load/store\` guarantee visibility, \`Atomics.wait(view, i, expected)\` blocks the **worker** thread until \`Atomics.notify(view, i)\` (do not call \`wait\` on the main thread of a server; it blocks the event loop). Shared memory is the fastest way to share large numeric data (counters, ring buffers, matrices) but it is low-level; prefer messages unless profiling proves copying is the bottleneck.`,
      code: {
        language: "javascript",
        code: `// main.mjs
const shared = new SharedArrayBuffer(4);
const counter = new Int32Array(shared);
const workers = [1, 2, 3, 4].map(() => new Worker(new URL("./count.mjs", import.meta.url), { workerData: shared }));
await Promise.all(workers.map((w) => once(w, "exit")));
console.log(Atomics.load(counter, 0)); // 4000000 (each worker adds 1,000,000)

// count.mjs
import { workerData } from "node:worker_threads";
const counter = new Int32Array(workerData);
for (let i = 0; i < 1_000_000; i++) Atomics.add(counter, 0, 1);
// With counter[0]++ instead, the total would usually be less than 4000000 (lost updates).`,
      },
    },
    {
      title: "MessageChannel: direct worker-to-worker communication",
      body: `\`new MessageChannel()\` creates a pair of entangled ports (\`port1\`, \`port2\`). Transfer one end to a worker (\`worker.postMessage({ port }, [port])\`) and you get a dedicated channel: for example, a request/response channel per task, or two workers talking directly without routing every message through the main thread. \`BroadcastChannel\` sends one message to every thread subscribed to the same name. Ports keep the event loop alive until closed or \`unref()\`-ed.`,
    },
    {
      title: "Worker pools, limits and lifecycle",
      body: `Spawning a worker per task wastes 30–50 ms and several MB each time and allows unbounded thread counts. A **pool** creates N workers (typically \`os.availableParallelism() - 1\`) and queues tasks. **Piscina** is the de facto library (used by Fastify and the Node ecosystem): it handles queueing, \`maxQueue\` back-pressure, task cancellation with \`AbortSignal\`, idle timeouts and worker restarts on crash.

Protect the process with \`resourceLimits\` (\`maxOldGenerationSizeMb\`, \`maxYoungGenerationSizeMb\`, \`stackSizeMb\`): a worker exceeding them is terminated with \`ERR_WORKER_OUT_OF_MEMORY\` instead of taking down the whole process. Always listen for \`'error'\` and \`'exit'\`, reject pending tasks, and replace dead workers.`,
    },
  ],

  syntax: {
    body: "A single file that acts as both the main script and the worker, using `isMainThread`:",
    code: {
      language: "javascript",
      filename: "fib.mjs",
      code: `import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";

function fib(n) { return n < 2 ? n : fib(n - 1) + fib(n - 2); }

if (isMainThread) {
  const worker = new Worker(new URL(import.meta.url), { workerData: { n: 40 } });
  worker.on("message", (result) => console.log("fib(40) =", result));
  worker.on("error", (err) => console.error("worker failed:", err));
  worker.on("exit", (code) => console.log("worker exited with code", code));
  console.log("main thread is still free");
} else {
  parentPort.postMessage(fib(workerData.n));
}

// $ node fib.mjs
// main thread is still free
// fib(40) = 102334155
// worker exited with code 0`,
    },
  },

  examples: [
    {
      id: "structured-clone-semantics",
      title: "What survives structured clone",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// postMessage and workerData use this exact algorithm.
const message = { user: { name: "Ada" }, roles: new Set(["admin"]), created: new Date(0) };
const copy = structuredClone(message);

copy.user.name = "Grace";             // a deep copy: the original is untouched
console.log(message.user.name, copy.user.name);
console.log(copy.roles instanceof Set, copy.created.toISOString());

class Point { constructor(x) { this.x = x; } norm() { return Math.abs(this.x); } }
const p = structuredClone(new Point(1));
console.log(p instanceof Point, p);   // prototype is lost

try {
  structuredClone({ callback() {} });
} catch (err) {
  console.log(err.name);              // functions cannot be cloned
}`,
      expectedOutput: `Ada Grace
true 1970-01-01T00:00:00.000Z
false { x: 1 }
DataCloneError`,
      explanation: "Messages between threads are deep copies. Built-in types like `Set` and `Date` survive, but class instances become plain objects and functions throw `DataCloneError`. Design worker messages as plain data and keep behaviour (functions, classes) in the worker's own code.",
    },
    {
      id: "transfer-detaches",
      title: "Transferring an ArrayBuffer moves it (zero-copy)",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const pixels = new ArrayBuffer(1024 * 1024); // 1 MiB of image data
new Uint8Array(pixels)[0] = 255;

// Copy: both sides own 1 MiB.
const copied = structuredClone(pixels);
console.log("after copy:", pixels.byteLength, copied.byteLength);

// Transfer: ownership moves, the sender's buffer is detached.
const moved = structuredClone(pixels, { transfer: [pixels] });
console.log("after transfer:", pixels.byteLength, moved.byteLength);
console.log("first byte:", new Uint8Array(moved)[0]);

// In Node the same thing is written: worker.postMessage(pixels, [pixels]);`,
      expectedOutput: `after copy: 1048576 1048576
after transfer: 0 1048576
first byte: 255`,
      explanation: "A transfer hands over the underlying memory instead of copying it, so it costs the same for 1 KB or 1 GB. The sender can no longer use the buffer (its `byteLength` is 0), which prevents both threads from mutating the same memory without synchronisation.",
    },
    {
      id: "chunked-parallel-split",
      title: "Splitting CPU work into chunks for N workers (modelled)",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Count primes below 200,000 by splitting the range across 4 "workers".
function isPrime(n) {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
}

function chunks(start, end, parts) {
  const size = Math.ceil((end - start) / parts);
  const out = [];
  for (let s = start; s < end; s += size) out.push([s, Math.min(s + size, end)]);
  return out;
}

// In Node each call below would be pool.run({ from, to }) on a separate thread.
async function countPrimes([from, to]) {
  let count = 0;
  for (let n = from; n < to; n++) if (isPrime(n)) count++;
  return count;
}

const ranges = chunks(0, 200_000, 4);
console.log(ranges);
const partials = await Promise.all(ranges.map(countPrimes));
console.log(partials, "total:", partials.reduce((a, b) => a + b, 0));`,
      expectedOutput: `[ [ 0, 50000 ], [ 50000, 100000 ], [ 100000, 150000 ], [ 150000, 200000 ] ]
[ 5133, 4459, 4256, 4136 ] total: 17984`,
      explanation: "Parallel work needs a **decomposition**: independent chunks whose results combine cheaply (here, a sum). Chunks should be large enough that messaging overhead is small compared with the work, and numerous enough to keep every core busy. Note the uneven partial counts: equal-sized ranges are not always equal amounts of work, which is why pools hand out smaller tasks dynamically rather than one static chunk per thread.",
    },
    {
      id: "piscina-server",
      title: "Real-world: an HTTP endpoint backed by a Piscina pool",
      level: "real-world",
      language: "javascript",
      filename: "server.mjs",
      code: `// npm install piscina
import { createServer } from "node:http";
import { availableParallelism } from "node:os";
import { Piscina } from "piscina";

const pool = new Piscina({
  filename: new URL("./render-report.mjs", import.meta.url).href,
  maxThreads: Math.max(1, availableParallelism() - 1), // leave a core for the event loop
  maxQueue: 100,                                       // back-pressure: reject beyond this
  idleTimeout: 30_000,
  resourceLimits: { maxOldGenerationSizeMb: 256 },
});

createServer(async (req, res) => {
  if (req.url !== "/report") { res.writeHead(404).end(); return; }
  const signal = AbortSignal.timeout(5_000);
  try {
    const csv = await pool.run({ month: "2026-11" }, { signal });
    res.writeHead(200, { "content-type": "text/csv" }).end(csv);
  } catch (err) {
    const busy = err.message.includes("Task queue is at limit");
    res.writeHead(busy ? 503 : 500).end(busy ? "busy, retry later" : "report failed");
  }
}).listen(3000);

// render-report.mjs (runs inside a worker)
// export default async function ({ month }) { /* CPU-heavy formatting */ return csvString; }

// While 3 reports render, GET /health on the same process still answers in ~1 ms.`,
      explanation: "The pool caps parallelism at the number of spare cores, queues extra tasks, and turns a full queue into a fast 503 instead of unbounded memory growth. `AbortSignal.timeout` cancels tasks that take too long, and `resourceLimits` stops one runaway report from exhausting the process heap. The event loop stays free to serve other requests.",
    },
  ],

  visualization: {
    id: "node-event-loop",
    caption: "Each worker thread runs its **own** copy of this event loop. Watch how a long synchronous task blocks the loop's phases; moving that task into a worker leaves the main loop's phases cycling freely while the worker's loop is busy.",
  },

  internals: `### One isolate and one event loop per worker

A \`Worker\` is not a lightweight coroutine; it is a real OS thread hosting a separate **V8 isolate** (its own heap, garbage collector and JIT state) and a separate **libuv loop**. That is why objects cannot be shared by reference: two isolates cannot safely point into each other's heaps. Only \`SharedArrayBuffer\` memory (allocated outside any heap) and transferred \`ArrayBuffer\` backing stores cross the boundary without copying.

### What workers share

All workers live in one **process**: they share the PID, file descriptor table, the libuv thread pool (4 threads by default, so heavy \`fs\` use in many workers still contends), environment (copied at start unless \`env: SHARE_ENV\`) and native memory. \`process.exit()\` inside a worker only stops that worker. \`process.chdir()\` and changing signal handlers are not available inside workers.

### Messaging cost

\`postMessage\` serialises with V8's ValueSerializer, enqueues the bytes on the port, and wakes the target loop via a libuv async handle. Small messages cost microseconds; large object graphs cost time proportional to their size **on both threads** (serialise and deserialise). If a 50 MB JSON object takes 300 ms to clone, a worker that saves 200 ms of CPU is a net loss. Send buffers (transferred) or compact data instead of rich object graphs.

### Memory and limits

Each worker has its own heap with its own limits (\`resourceLimits\`), and a base cost of several MB. A worker that runs out of heap is terminated with \`ERR_WORKER_OUT_OF_MEMORY\` and the main thread survives. Unhandled exceptions in a worker emit \`'error'\` on the \`Worker\` object; unhandled promise rejections in a worker also terminate it (Node's default \`--unhandled-rejections=throw\`).`,

  mistakes: [
    {
      title: "Using worker threads for I/O",
      explanation: "Database queries, HTTP calls and file reads are already non-blocking. Moving them into workers adds thread start-up and messaging overhead and does not increase throughput. Use workers only for CPU-bound JavaScript.",
      wrong: { language: "javascript", code: `// one worker per request, just to run a SQL query
app.get("/users", (req, res) => {
  const w = new Worker("./query-users.js");
  w.on("message", (rows) => res.json(rows));
});` },
      right: { language: "javascript", code: `app.get("/users", async (req, res) => {
  res.json(await db.query("select id, name from users")); // async I/O on the main thread
});` },
    },
    {
      title: "Spawning a new worker for every task",
      explanation: "Each worker boots a new isolate (tens of milliseconds, several MB). Under load this multiplies latency and memory and can create hundreds of threads. Keep a fixed-size pool and queue tasks with a maximum queue length.",
      wrong: { language: "javascript", code: `const result = await runInNewWorker("./resize.js", image); // per request` },
      right: { language: "javascript", code: `const pool = new Piscina({ filename: resizeUrl, maxThreads: 3, maxQueue: 50 });
const result = await pool.run(image, { transferList: [image.buffer] });` },
    },
    {
      title: "Ignoring 'error' and 'exit' events",
      explanation: "If a worker throws, the promise you wrapped around its `'message'` event never settles and the request hangs forever. Reject on `'error'` and on a non-zero `'exit'`.",
      wrong: { language: "javascript", code: `new Promise((resolve) => worker.once("message", resolve));` },
      right: { language: "javascript", code: `new Promise((resolve, reject) => {
  worker.once("message", resolve);
  worker.once("error", reject);
  worker.once("exit", (code) => { if (code !== 0) reject(new Error(\`worker exited with \${code}\`)); });
});` },
    },
    {
      title: "Sending class instances or functions in messages",
      explanation: "Structured clone drops prototypes and throws on functions. A `Money` instance arrives as `{ cents: 100 }` without its methods. Send plain data and rebuild objects in the receiver.",
    },
    {
      title: "Updating shared memory without Atomics",
      explanation: "`view[0]++` on a `SharedArrayBuffer` is a read-modify-write that can interleave between threads and lose updates. Use `Atomics.add`, `Atomics.compareExchange` and friends.",
      wrong: { language: "javascript", code: `counter[0]++; // lost updates under contention` },
      right: { language: "javascript", code: `Atomics.add(counter, 0, 1);` },
    },
  ],

  bestPractices: [
    "Profile first: use workers only when CPU-bound JavaScript is measurably blocking the event loop.",
    "Use a pool (Piscina or your own) sized to `os.availableParallelism() - 1`, with a bounded queue that turns overload into fast 503s.",
    "Keep messages small and plain; transfer large `ArrayBuffer`s instead of cloning them.",
    "Set `resourceLimits` so one runaway task cannot exhaust process memory.",
    "Always handle `'error'` and `'exit'`, reject in-flight tasks, and replace crashed workers.",
    "Prefer messages over `SharedArrayBuffer`; when you do share memory, access it only through `Atomics`.",
    "Terminate or `unref()` workers on shutdown so the process can exit cleanly.",
  ],

  interview: [
    {
      question: "Node is single-threaded. How do worker threads fit into that picture?",
      answer: "Your JavaScript normally runs on one thread with one event loop, while libuv uses extra threads internally for I/O. Worker threads add additional JavaScript threads, each with its own V8 isolate, heap and event loop, inside the same process. They do not share JS objects; they communicate by structured-clone messages, transferable buffers or SharedArrayBuffer. So Node is single-threaded per isolate, but a process can run several isolates in parallel.",
      level: "intermediate",
    },
    {
      question: "When would you choose worker threads over child processes or clustering?",
      answer: "Worker threads suit CPU-bound JavaScript tasks inside one service: they start faster than processes, share process memory and can transfer or share buffers without copying. Child processes suit running other programs or isolating untrusted or crash-prone code (a crash cannot corrupt the parent). Clustering (or multiple container replicas) scales an entire HTTP server across cores for more request throughput, not to offload individual heavy tasks.",
      level: "advanced",
    },
    {
      question: "What is the difference between cloning, transferring and sharing data between workers?",
      answer: "Cloning (the default for postMessage) deep-copies with the structured clone algorithm, costing time proportional to size on both sides. Transferring (transferList) moves ownership of an ArrayBuffer or MessagePort with no copy; the sender's buffer becomes detached. Sharing uses SharedArrayBuffer: both threads see the same memory simultaneously, which is fastest but requires Atomics to avoid races.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "split-ranges",
      title: "Split work into balanced ranges",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `splitRanges(total, parts)` that splits the items `0 … total-1` into at most `parts` contiguous half-open ranges `[start, end]`, as balanced as possible: sizes differ by at most 1, and the **first** ranges get the extra items. Never return empty ranges (if `total < parts`, return `total` ranges).",
      requirements: ["Return an array of `[start, end]` pairs (end exclusive)", "Sizes differ by at most one; larger ranges come first", "No empty ranges"],
      input: "splitRanges(10, 3)",
      expectedOutput: "[ [ 0, 4 ], [ 4, 7 ], [ 7, 10 ] ]",
      starter: `function splitRanges(total, parts) {
  const size = Math.floor(total / parts);
  const out = [];
  for (let i = 0; i < parts; i++) out.push([i * size, (i + 1) * size]);
  return out;
}
`,
      hints: [
        "Compute `base = Math.floor(total / parts)` and `extra = total % parts`.",
        "Range i has `base + (i < extra ? 1 : 0)` items; keep a running `start`, and stop when a range would be empty.",
      ],
      tests: [
        { description: "uneven split", call: "splitRanges(10, 3)", expected: [[0, 4], [4, 7], [7, 10]] },
        { description: "even split", call: "splitRanges(8, 4)", expected: [[0, 2], [2, 4], [4, 6], [6, 8]] },
        { description: "fewer items than parts", call: "splitRanges(2, 4)", expected: [[0, 1], [1, 2]] },
        { description: "nothing to do", call: "splitRanges(0, 4)", expected: [], hidden: true },
      ],
      solution: `function splitRanges(total, parts) {
  const base = Math.floor(total / parts);
  const extra = total % parts;
  const out = [];
  let start = 0;
  for (let i = 0; i < parts; i++) {
    const size = base + (i < extra ? 1 : 0);
    if (size === 0) break;
    out.push([start, start + size]);
    start += size;
  }
  return out;
}`,
      explanation: "Distributing the remainder one item at a time keeps every worker's share within one item of the others, so no thread finishes far later than the rest. The ranges are plain arrays of numbers, which are cheap to send through `postMessage` as task descriptors.",
    },
    {
      kind: "code",
      id: "bounded-pool",
      title: "Implement a bounded task pool",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`async function runPool(tasks, size)\` where \`tasks\` is an array of functions that each return a promise. Run them with **at most \`size\` in flight at once** (like a worker pool with \`size\` threads) and resolve with the results **in the original order**. If any task rejects, \`runPool\` must reject with that error.`,
      requirements: ["Never exceed `size` concurrent tasks", "Results keep input order", "Start the next task as soon as one finishes", "Propagate rejections"],
      starter: `async function runPool(tasks, size) {
  return Promise.all(tasks.map((task) => task()));
}
`,
      hints: [
        "Start `size` 'lanes'. Each lane loops: take the next index, await that task, store the result at that index.",
        "Use a shared `next` counter; `await Promise.all(lanes)` then return the results array.",
      ],
      tests: [
        {
          description: "keeps input order",
          call: `runPool([30, 10, 20].map((ms, i) => () => new Promise((r) => setTimeout(() => r(i), ms))), 2)`,
          expected: [0, 1, 2],
        },
        {
          description: "never exceeds the pool size",
          call: `(async () => { let active = 0, max = 0; const task = () => new Promise((r) => { active++; max = Math.max(max, active); setTimeout(() => { active--; r(1); }, 5); }); await runPool(Array.from({ length: 7 }, () => task), 3); return max; })()`,
          expected: 3,
        },
        {
          description: "rejects when a task fails",
          call: `runPool([() => Promise.resolve(1), () => Promise.reject(new Error("boom"))], 2).then(() => "ok", (e) => e.message)`,
          expected: "boom",
        },
        {
          description: "empty task list",
          call: "runPool([], 4)",
          expected: [],
          hidden: true,
        },
      ],
      solution: `async function runPool(tasks, size) {
  const results = new Array(tasks.length);
  let next = 0;
  async function lane() {
    while (next < tasks.length) {
      const index = next++;
      results[index] = await tasks[index]();
    }
  }
  const lanes = Array.from({ length: Math.min(size, tasks.length) }, lane);
  await Promise.all(lanes);
  return results;
}`,
      explanation: "Each lane plays the role of one worker thread: it pulls the next task from a shared queue (the `next` index) as soon as it is free. Because JavaScript is single-threaded, `next++` is race-free. Storing results by index preserves input order even when tasks finish out of order. Piscina implements the same idea across real threads, plus a queue limit and cancellation.",
    },
  ],

  quiz: [
    {
      id: "q-wt-io",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A service spends most of its time waiting for PostgreSQL queries and is slow under load. A colleague proposes running each query in a worker thread. What is the best response?",
      options: [
        "Good idea: workers make queries run in parallel",
        "Workers will not help: queries are already non-blocking I/O; look at pool size, indexes and query plans",
        "Use SharedArrayBuffer to share the connection",
        "Increase UV_THREADPOOL_SIZE to 1024",
      ],
      answer: 1,
      explanation: "Network I/O is already concurrent on the main thread. The bottleneck is likely the database or its connection pool. Workers help only for CPU-bound JavaScript.",
      optionNotes: [null, null, "Connections cannot be shared through a SharedArrayBuffer, and it would not help.", "Database drivers use sockets, not the libuv thread pool."],
    },
    {
      id: "q-wt-clone",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A worker receives a message created with `worker.postMessage(new Money(500))`, where `Money` has a `format()` method. What does `msg.format` evaluate to inside the worker?",
      options: ["The format function", "undefined", "It throws DataCloneError when sending", "null"],
      answer: 1,
      explanation: "Structured clone copies own data properties into a plain object; the prototype (and so `format`) is lost. Only functions stored as own properties would make cloning throw.",
    },
    {
      id: "q-wt-transfer",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "After `worker.postMessage(buf, [buf])` where `buf` is an `ArrayBuffer`, the sending thread can still read the original data from `buf`.",
      answer: false,
      explanation: "Transferring moves ownership; the sender's ArrayBuffer is detached and its byteLength becomes 0.",
    },
    {
      id: "q-wt-crash",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "A worker throws an uncaught exception. What happens by default?",
      options: [
        "The whole process crashes",
        "The Worker object emits 'error', then 'exit' with code 1; the main thread keeps running",
        "The exception is silently ignored",
        "The worker restarts automatically",
      ],
      answer: 1,
      explanation: "Workers are isolated: their uncaught errors surface as 'error' events on the Worker object. Restarting is your (or your pool library's) job.",
    },
    {
      id: "q-wt-atomics",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Complete the call that increments index 0 of an `Int32Array` over a `SharedArrayBuffer` without lost updates: `_____.add(view, 0, 1)`",
      accepted: ["Atomics"],
      explanation: "`Atomics.add` performs an indivisible read-modify-write on shared memory.",
    },
  ],

  recap: [
    "Each worker is an OS thread with its own V8 isolate, heap and event loop; they share the process.",
    "Use workers for CPU-bound JavaScript, not for I/O that is already non-blocking.",
    "Messages are structured clones: deep copies of plain data; functions throw, prototypes are lost.",
    "Transfer large ArrayBuffers (zero-copy, sender detached) or share with SharedArrayBuffer plus Atomics.",
    "Use a bounded pool (Piscina) with resource limits, timeouts and error/exit handling.",
  ],

  flashcards: [
    { id: "fc-wt-when", kind: "concept", front: "When do worker threads help?", back: "When CPU-bound JavaScript blocks the event loop (parsing, image processing, heavy computation). Not for async I/O." },
    { id: "fc-wt-api", kind: "syntax", front: "Worker-side globals for talking to the creator?", back: "`parentPort` (postMessage / on('message')), `workerData` (initial cloned data) and `isMainThread === false`." },
    { id: "fc-wt-transfer", kind: "definition", front: "What does a transferList do?", back: "Moves ownership of ArrayBuffers/MessagePorts to the receiver without copying; the sender's buffer is detached (byteLength 0)." },
    { id: "fc-wt-sab", kind: "definition", front: "SharedArrayBuffer vs ArrayBuffer in postMessage?", back: "SharedArrayBuffer is shared (both threads see the same memory, use Atomics); ArrayBuffer is cloned or transferred." },
    { id: "fc-wt-pool", kind: "mistake", front: "Why not create one worker per request?", back: "Each boots a new isolate (tens of ms, several MB) and thread count becomes unbounded. Use a fixed pool with a bounded queue." },
  ],

  references: [
    { label: "Node.js API: Worker threads", url: "https://nodejs.org/api/worker_threads.html" },
    { label: "Node.js Learn: Don't block the event loop", url: "https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop" },
    { label: "MDN: structuredClone()", url: "https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone" },
    { label: "MDN: Atomics", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Atomics" },
    { label: "Piscina (worker pool)", url: "https://github.com/piscinajs/piscina" },
  ],
};

export default workerThreads;
