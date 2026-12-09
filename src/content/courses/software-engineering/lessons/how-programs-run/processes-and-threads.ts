import type { Lesson } from "@/types/content";

const processesAndThreads: Lesson = {
  slug: "processes-and-threads",
  title: "Processes, Threads and Concurrency",
  level: "beginner",
  minutes: 45,
  summary: "How the operating system runs many programs at once with processes and threads, the difference between concurrency and parallelism, and how JavaScript achieves concurrency on a single thread with the event loop.",
  objectives: [
    "Explain what a process and a thread are and what each one owns",
    "Distinguish concurrency from parallelism and give an example of each",
    "Describe how the OS scheduler and context switches share CPU cores",
    "Explain how JavaScript's event loop provides concurrency on one thread, and when to use workers",
    "Recognise race conditions and deadlocks and prevent them with serialization",
  ],
  keyConcepts: ["Process", "Thread", "Scheduler", "Context switch", "Concurrency vs parallelism", "Event loop", "Microtasks and macrotasks", "Worker threads", "Race condition", "Mutex", "Deadlock"],

  what: `When you start a program, the operating system creates a **process**: a running instance of that program with its own private memory (address space), open files, network sockets and at least one **thread**. A **thread** is a sequence of instructions being executed: it has its own program counter, registers and call stack, but **shares the memory of its process** with the other threads in that process.

Running multiple things "at the same time" comes in two flavours:

- **Concurrency**: several tasks are *in progress* during the same period, taking turns (a single cook switching between three pans).
- **Parallelism**: several tasks are *executing at the same instant* on different CPU cores (three cooks).

JavaScript runs your code on **one thread** and achieves concurrency with an **event loop**, while the runtime (Node.js's libuv, the browser) uses extra threads behind the scenes for I/O.`,

  why: `Servers handle thousands of simultaneous requests, UIs must stay responsive while data loads, and data pipelines want to use every CPU core. Choosing the wrong model causes real failures:

- A CPU-heavy loop on Node.js's main thread **blocks every other request** on that server.
- Two requests updating the same balance at once produce a **lost update** (a race condition) and money disappears.
- Two threads waiting on each other's locks **deadlock** and the service hangs without any error.

Knowing what processes, threads and the event loop actually do lets you pick the right tool (async I/O, worker threads, multiple processes) and design code that is correct under concurrency.`,

  how: `The **operating system scheduler** decides which thread runs on which core. Each thread gets a short **time slice** (a few milliseconds); when it expires, or the thread blocks waiting for I/O, the OS performs a **context switch**: it saves the thread's registers and program counter, then restores another thread's. With more runnable threads than cores you get concurrency by interleaving; with multiple cores you also get parallelism.

**Processes are isolated**: the CPU's memory management unit gives each one its own virtual address space, so a crash or bug in one cannot corrupt another. Communicating between processes requires **IPC** (pipes, sockets, shared memory). **Threads in a process share memory**, which makes communication cheap but makes simultaneous access to the same data dangerous.

**JavaScript's model** avoids most of that danger: your code runs on a single thread that executes one task at a time to completion. When you start I/O (a timer, a network request, a file read), the runtime performs it elsewhere and later queues a callback. The **event loop** repeatedly takes the next task from the queue, runs it to completion, then drains the **microtask queue** (promise reactions) before the next task. For CPU-heavy work you opt into real parallelism with **worker threads** (Node.js \`worker_threads\`, browser Web Workers), which have separate heaps and communicate by message passing.`,

  subtopics: [
    {
      title: "Processes: isolation and cost",
      body: `A process owns: a virtual address space (code, heap, stacks), file descriptors, environment variables, a process ID (PID) and security context (user, permissions). Isolation is the big benefit: Chrome runs each site in its own renderer process so a crashing or compromised tab cannot read another site's memory.

The cost is weight. Creating a process means setting up page tables and copying or mapping memory, and processes cannot share JavaScript objects directly: they exchange **serialised messages** over IPC. In Node.js you create processes with \`child_process\` (run another program) or the \`cluster\` module (fork several copies of your server that share a listening port). In production, people more often run several container replicas behind a load balancer and let the orchestrator manage processes.`,
      code: {
        language: "bash",
        code: `# Inspect processes and their threads on Linux/macOS
ps aux | grep node          # list node processes with PID, CPU and memory
top -H -p <pid>             # Linux: show the threads of one process
node -e "console.log(process.pid, require('os').availableParallelism())"
# prints this process's PID and how many cores Node.js thinks it can use`,
      },
    },
    {
      title: "Threads, scheduling and context switches",
      body: `Threads are lighter than processes: they share the process's heap, so creating one only needs a new stack and register set. The scheduler interleaves runnable threads using time slices and priorities. A thread can be **running**, **ready** (waiting for a core) or **blocked** (waiting for I/O, a lock or a timer).

A context switch costs a few microseconds directly, plus indirect costs: the new thread's data is not in the CPU caches yet. That is why "one thread per connection" servers struggle at tens of thousands of connections, and why event-driven designs (Node.js, nginx) and lightweight green threads (Go goroutines, Java 21 virtual threads) became popular for I/O-heavy workloads.`,
    },
    {
      title: "Concurrency vs parallelism",
      body: `Concurrency is about **structure**: dealing with many things at once. Parallelism is about **execution**: doing many things at once.

| | Concurrency | Parallelism |
|---|---|---|
| Needs multiple cores? | No | Yes |
| Typical goal | Responsiveness, overlapping waits (I/O) | Throughput on CPU-heavy work |
| JavaScript tool | Promises, async/await, the event loop | Worker threads, multiple processes |
| Example | A server waiting on 1,000 database queries | Resizing 1,000 images on 8 cores |

A Node.js server is highly concurrent (thousands of in-flight requests) but, for your JavaScript, not parallel: while one callback computes, all the others wait. Waiting on I/O is free because nothing runs during the wait; **computing** blocks the loop.`,
    },
    {
      title: "The event loop: tasks and microtasks",
      body: `The event loop processes work in a fixed order:

1. Run the current **task** (a script, a timer callback, an I/O callback) to completion. Nothing interrupts it.
2. Drain the **microtask queue** completely: promise \`.then\` reactions, \`await\` continuations, \`queueMicrotask\` callbacks.
3. (Browsers) render if needed, then take the next task.

So synchronous code always finishes first, then promise callbacks, then timers, even \`setTimeout(fn, 0)\`. Node.js organises tasks into **phases** (timers, poll for I/O, check for \`setImmediate\`, close callbacks) and also has \`process.nextTick\`, which runs before promise microtasks. I/O itself is done by the operating system (epoll, kqueue, IOCP) or, for file system and DNS work, by **libuv's thread pool** (4 threads by default, configurable with \`UV_THREADPOOL_SIZE\`). See the JavaScript and Node.js courses for the full details.`,
    },
    {
      title: "Race conditions, locks and deadlocks",
      body: `A **race condition** happens when the result depends on the timing of concurrent operations. The classic form is **read-modify-write**: two workers read the same value, both compute a new value, and the second write overwrites the first (a *lost update*).

In multi-threaded languages this happens at the instruction level and is fixed with a **mutex** (mutual exclusion lock), atomics or immutable data. In JavaScript your synchronous code cannot be interrupted, but races still occur **across \`await\` points**: any \`await\` lets other tasks run and change shared state. The same applies across processes and servers sharing a database, where you use transactions, row locks (\`SELECT ... FOR UPDATE\`) or atomic updates (\`UPDATE accounts SET balance = balance - 30\`).

A **deadlock** happens when tasks wait for each other in a cycle (A holds lock 1 and wants lock 2, B holds lock 2 and wants lock 1). Prevent it by always acquiring locks in the **same global order**, holding them briefly, and using timeouts.`,
      code: {
        language: "javascript",
        code: `// Race across an await: both calls read 100 before either writes
let stock = 100;
async function reserve(qty) {
  const current = stock;        // read
  await saveAuditLog(qty);      // other tasks run here!
  stock = current - qty;        // write based on a stale read
}`,
      },
    },
    {
      title: "Worker threads for CPU-bound work",
      body: `When a task needs a lot of CPU (image processing, hashing passwords with a high cost factor, parsing a huge file), move it off the main thread. **Node.js \`worker_threads\`** and browser **Web Workers** each run a separate JavaScript engine instance with its **own heap and event loop**. They communicate with \`postMessage\`, which copies data using the structured clone algorithm, or transfers ownership of an \`ArrayBuffer\` with zero copying. \`SharedArrayBuffer\` plus \`Atomics\` allow true shared memory for advanced cases.

Workers are not free: each costs several megabytes and some startup time, so reuse them through a **pool** (for example the \`piscina\` library) rather than spawning one per request. This platform's own code runner executes your examples inside a Web Worker so that an infinite loop cannot freeze the page.`,
      code: {
        language: "javascript",
        filename: "hash-in-worker.mjs (Node.js 24, display only)",
        code: `import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { pbkdf2Sync } from "node:crypto";

if (isMainThread) {
  const worker = new Worker(new URL(import.meta.url), { workerData: "s3cret" });
  worker.on("message", (hash) => console.log("hash:", hash.slice(0, 16)));
  console.log("main thread is still free to handle requests");
} else {
  // CPU-heavy work runs in parallel on another core
  const hash = pbkdf2Sync(workerData, "salt", 600_000, 32, "sha256").toString("hex");
  parentPort.postMessage(hash);
}`,
      },
    },
  ],

  syntax: {
    body: "The JavaScript primitives for scheduling work on the event loop and coordinating concurrent tasks:",
    code: {
      language: "javascript",
      code: `setTimeout(fn, ms);              // schedule a task (macrotask) after at least ms
queueMicrotask(fn);              // run fn right after the current task
Promise.resolve().then(fn);      // promise reaction: also a microtask
await promise;                   // pause this async function; others may run

await Promise.all([a(), b()]);        // run concurrently, fail fast on first rejection
await Promise.allSettled([a(), b()]); // run concurrently, collect every outcome
await Promise.race([work(), timeout()]); // first to settle wins

// Node.js only:
// process.nextTick(fn)          runs before promise microtasks
// setImmediate(fn)              runs in the "check" phase after I/O
// new Worker(file)              real parallelism on another thread`,
    },
  },

  examples: [
    {
      id: "event-loop-order",
      title: "Sync code, microtasks, then tasks",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `console.log("1: synchronous start");

setTimeout(() => console.log("5: timer task"), 0);

Promise.resolve().then(() => console.log("3: promise microtask"));
queueMicrotask(() => console.log("4: queued microtask"));

console.log("2: synchronous end");`,
      expectedOutput: `1: synchronous start
2: synchronous end
3: promise microtask
4: queued microtask
5: timer task`,
      explanation: "The script itself is one task and runs to completion first. Then the microtask queue is drained in FIFO order (the promise reaction, then the queued microtask). Only after that does the event loop pick the next task, the timer callback, even though its delay was 0.",
    },
    {
      id: "sequential-vs-concurrent",
      title: "Concurrency on one thread: overlapping waits",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const log = [];
const fakeRequest = (name, ms) =>
  new Promise((resolve) => {
    log.push("start " + name);
    setTimeout(() => { log.push("end " + name); resolve(name); }, ms);
  });

// Sequential: each request waits for the previous one (total ~ 30+10+20 ms)
for (const [name, ms] of [["A", 30], ["B", 10], ["C", 20]]) {
  await fakeRequest(name, ms);
}
console.log("sequential:", log.join(", "));

// Concurrent: all three waits overlap (total ~ 30 ms, the slowest one)
log.length = 0;
const results = await Promise.all([fakeRequest("A", 30), fakeRequest("B", 10), fakeRequest("C", 20)]);
console.log("concurrent:", log.join(", "));
console.log(results);`,
      expectedOutput: `sequential: start A, end A, start B, end B, start C, end C
concurrent: start A, start B, start C, end B, end C, end A
[ 'A', 'B', 'C' ]`,
      explanation: "There is only one JavaScript thread, yet the concurrent version finishes in roughly the time of the slowest request because the *waiting* overlaps. Completion order follows the delays (B, C, A), but `Promise.all` returns results in input order. This is why `Promise.all` over independent database calls is one of the easiest latency wins in Node.js code.",
    },
    {
      id: "race-condition",
      title: "A lost update across await, and a fix with a mutex",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `let balance = 100;

async function withdraw(amount) {
  const current = balance;           // READ
  await Promise.resolve();           // any await lets other tasks run
  balance = current - amount;        // WRITE based on a stale read
}

await Promise.all([withdraw(30), withdraw(50)]);
console.log("without lock:", balance);  // expected 20!

// A promise-based mutex: each critical section waits for the previous one
function createMutex() {
  let last = Promise.resolve();
  return (criticalSection) => {
    const result = last.then(() => criticalSection());
    last = result.catch(() => {});    // keep the chain alive if one fails
    return result;
  };
}

balance = 100;
const lock = createMutex();
await Promise.all([lock(() => withdraw(30)), lock(() => withdraw(50))]);
console.log("with lock:", balance);`,
      expectedOutput: `without lock: 50
with lock: 20`,
      explanation: "Both withdrawals read `100` before either writes, so the second write (100 - 50) overwrites the first: 30 is lost. JavaScript never interrupts synchronous code, but every `await` is a point where other tasks interleave. The mutex chains critical sections so each read-modify-write completes before the next begins. Across multiple servers the same bug needs a database-level solution such as an atomic `UPDATE ... SET balance = balance - $1` or a transaction with row locks.",
    },
    {
      id: "blocking-the-loop",
      title: "A CPU-bound task blocks every other callback",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const events = [];
setTimeout(() => events.push("timer fired"), 0);

// Simulate CPU-heavy work: nothing else can run until this loop ends
let checksum = 0;
for (let i = 0; i < 5_000_000; i++) checksum = (checksum + i) % 1_000_003;
events.push("heavy work done");

// Yield to the event loop so the timer finally gets its turn
await new Promise((resolve) => setTimeout(resolve, 0));
console.log(events);
console.log(checksum);`,
      expectedOutput: `[ 'heavy work done', 'timer fired' ]
120`,
      explanation: "The timer was due immediately, but it could not run until the synchronous loop finished. On a Node.js server that loop would delay **every** request, health check and timer. Fixes: move the work to a worker thread, split it into chunks that yield with `setImmediate`/`setTimeout`, or do it in another service.",
    },
    {
      id: "concurrency-pool",
      title: "Real world: limiting concurrency with a worker pool",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Process many jobs, but never more than 'limit' at once
// (protects a database or a rate-limited API from being overwhelmed)
async function mapWithConcurrency(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const index = next++;            // claim an index synchronously: no race
      results[index] = await fn(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

let inFlight = 0;
let maxInFlight = 0;
const fetchPrice = async (sku) => {
  inFlight++;
  maxInFlight = Math.max(maxInFlight, inFlight);
  await new Promise((r) => setTimeout(r, 5));
  inFlight--;
  return sku.length * 10;
};

const prices = await mapWithConcurrency(["a", "bb", "ccc", "dddd", "eeeee"], 2, fetchPrice);
console.log(prices, "max concurrent:", maxInFlight);`,
      expectedOutput: `[ 10, 20, 30, 40, 50 ] max concurrent: 2`,
      explanation: "`Promise.all(items.map(fn))` would fire all requests at once, which can exhaust a connection pool or trigger rate limits. Here two \"workers\" pull indexes from a shared counter. Claiming `next++` happens synchronously, so no two workers get the same index even though they share state. Libraries such as `p-limit` implement the same idea.",
    },
  ],

  visualization: {
    id: "js-event-loop",
    caption: "Watch synchronous code run on the call stack while timers and promises wait in their queues. Notice that the microtask queue is fully drained before the next task (such as a timer callback) is taken.",
  },

  internals: `### Behind the scenes

- **Process creation.** On Linux, \`fork()\` duplicates a process using copy-on-write pages, and \`execve()\` replaces its program. Node.js's \`child_process.spawn\` uses libuv, which wraps these calls (and \`CreateProcess\` on Windows).
- **Threads** are kernel-scheduled entities (on Linux both processes and threads are "tasks" created by \`clone()\` with different sharing flags). The Completely Fair Scheduler, replaced by the EEVDF scheduler in Linux 6.6, picks the runnable task that has received the least CPU time relative to its weight.
- **Node.js threads.** A running Node.js process has one main JavaScript thread plus several helper threads: V8's background compiler and garbage collector threads and libuv's thread pool for file system, DNS lookups, \`crypto.pbkdf2\` and zlib. Network sockets do not use the pool; they rely on the OS's non-blocking I/O notification (epoll on Linux, kqueue on macOS, IOCP on Windows).
- **Run-to-completion** is guaranteed per agent: each worker is a separate agent with its own heap and event loop, which is why workers cannot share ordinary objects and must use message passing or \`SharedArrayBuffer\`.
- **Atomics.** On shared memory, \`Atomics.add\`, \`Atomics.compareExchange\` and \`Atomics.wait/notify\` compile to CPU atomic instructions (such as \`lock xadd\` on x86) that make a read-modify-write indivisible, the hardware basis of every mutex.`,

  mistakes: [
    {
      title: "Running CPU-heavy work on the Node.js main thread",
      explanation: "Synchronous hashing, large JSON parsing or image processing inside a request handler blocks all other requests. Move it to a worker pool or a separate service.",
      wrong: { language: "javascript", code: `app.post("/register", (req, res) => {\n  const hash = crypto.pbkdf2Sync(req.body.password, salt, 600_000, 32, "sha256");\n  // every other request waits ~0.5 s\n});` },
      right: { language: "javascript", code: `app.post("/register", async (req, res) => {\n  const hash = await pbkdf2(req.body.password, salt, 600_000, 32, "sha256");\n  // util.promisify(crypto.pbkdf2): runs on the libuv thread pool\n});` },
    },
    {
      title: "Awaiting independent operations one by one",
      explanation: "Sequential awaits on unrelated I/O add their latencies together. Start them together and await all of them.",
      wrong: { language: "javascript", code: `const user = await getUser(id);\nconst orders = await getOrders(id);\nconst prefs = await getPrefs(id);` },
      right: { language: "javascript", code: `const [user, orders, prefs] = await Promise.all([\n  getUser(id), getOrders(id), getPrefs(id),\n]);` },
    },
    {
      title: "Read-modify-write across an await",
      explanation: "Reading shared state, awaiting, then writing a value derived from the old read loses concurrent updates. Make the update atomic (in the database), or serialise access with a lock or queue.",
      wrong: { language: "javascript", code: `const product = await db.getProduct(id);\nawait db.setStock(id, product.stock - qty);` },
      right: { language: "sql", code: `UPDATE products SET stock = stock - $2\nWHERE id = $1 AND stock >= $2\nRETURNING stock;` },
    },
    {
      title: "Believing async means parallel",
      explanation: "`async` functions run on the same single thread. They help only when the work is waiting (I/O). Wrapping a CPU-bound loop in `async` or a promise does not make it run in the background.",
    },
  ],

  bestPractices: [
    "Keep the event loop free: do CPU-heavy work in worker threads or separate services.",
    "Run independent I/O concurrently with `Promise.all`, but cap concurrency for large batches to protect downstream systems.",
    "Treat every `await` as a point where shared state may change; avoid read-modify-write across it.",
    "Prefer atomic operations in the data store (single UPDATE statements, transactions) over application-level locks when several processes share data.",
    "Acquire multiple locks in a consistent global order and always use timeouts to avoid deadlocks.",
    "Reuse expensive concurrency resources (worker pools, database connection pools) instead of creating them per request.",
  ],

  interview: [
    {
      question: "What is the difference between a process and a thread?",
      answer: "A process is a running program with its own isolated virtual address space and OS resources. A thread is an execution path inside a process with its own stack and registers but sharing the process's memory with other threads. Processes give isolation at higher creation and communication cost (IPC); threads are cheaper and share data easily but need synchronisation.",
      level: "beginner",
    },
    {
      question: "Node.js is single-threaded. How can it handle thousands of concurrent connections?",
      answer: "Your JavaScript runs on one thread, but I/O is non-blocking: the runtime hands socket work to the OS (epoll/kqueue/IOCP) and file/DNS/crypto work to libuv's thread pool, then queues callbacks when results are ready. While a request waits on I/O, the thread serves other requests. This works well for I/O-bound workloads; CPU-bound work blocks the loop and needs worker threads or more processes.",
      level: "intermediate",
    },
    {
      question: "Explain concurrency vs parallelism with an example.",
      answer: "Concurrency is managing several tasks whose lifetimes overlap, possibly by interleaving on one core: a Node.js server handling many requests that mostly wait on a database. Parallelism is executing several tasks at the same instant on multiple cores: encoding video frames on 8 cores with worker threads. Concurrency is about structure, parallelism about simultaneous execution.",
      level: "beginner",
    },
    {
      question: "Can you have a race condition in single-threaded JavaScript?",
      answer: "Yes. Synchronous code cannot be interrupted, but an async function yields at every `await`, so a read-modify-write that spans an await can interleave with another task and lose an update. Races also occur between multiple Node.js processes or servers sharing a database or cache. Fixes include atomic database operations, transactions, optimistic concurrency (version columns) or serialising work through a lock or queue.",
      level: "intermediate",
    },
    {
      question: "What conditions are needed for a deadlock and how do you prevent it?",
      answer: "The four Coffman conditions: mutual exclusion, hold and wait, no preemption and circular wait. Breaking any one prevents deadlock; the practical approach is to acquire locks in a consistent global order (removing circular wait), keep critical sections short and use lock timeouts. Databases detect deadlocks and abort one transaction, so application code should retry such transactions.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "create-mutex",
      title: "Build a promise-based mutex",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`createMutex()\`. It returns a function \`lock(fn)\` that runs the async function \`fn\` only after every previously locked function has **finished** (resolved or rejected), and returns a promise for \`fn\`'s result. A rejection in one critical section must not prevent later ones from running.`,
      requirements: ["Critical sections never overlap", "lock(fn) resolves with fn's result", "A failing section does not block the queue"],
      input: "Two locked functions that each log, await, then log again",
      expectedOutput: "[ 'a1', 'a2', 'b1', 'b2' ]",
      starter: `function createMutex() {
  return (fn) => fn();
}
`,
      hints: [
        "Keep a variable holding the promise of the most recently queued section.",
        "Each new section should start with `previous.then(() => fn())`.",
        "Store a version of that promise with `.catch(() => {})` attached so the chain continues after a failure, but return the original promise to the caller.",
      ],
      tests: [
        {
          description: "sections do not interleave",
          call: `(async () => { const log = []; const lock = createMutex(); await Promise.all([lock(async () => { log.push("a1"); await null; log.push("a2"); }), lock(async () => { log.push("b1"); await null; log.push("b2"); })]); return log; })()`,
          expected: ["a1", "a2", "b1", "b2"],
        },
        {
          description: "returns the function's result",
          call: `(async () => { const lock = createMutex(); return await lock(async () => 42); })()`,
          expected: 42,
        },
        {
          description: "a failure does not block later sections",
          call: `(async () => { const lock = createMutex(); const a = lock(async () => { throw new Error("boom"); }).catch((e) => e.message); const b = lock(async () => "ok"); return [await a, await b]; })()`,
          expected: ["boom", "ok"],
        },
        {
          description: "fixes the lost update",
          call: `(async () => { let balance = 100; const lock = createMutex(); const withdraw = async (n) => { const c = balance; await null; balance = c - n; }; await Promise.all([lock(() => withdraw(30)), lock(() => withdraw(50))]); return balance; })()`,
          expected: 20,
          hidden: true,
        },
      ],
      solution: `function createMutex() {
  let last = Promise.resolve();
  return (fn) => {
    const result = last.then(() => fn());
    last = result.catch(() => {});
    return result;
  };
}`,
      explanation: "Each call chains onto the previous section's promise, so sections run strictly one after another. The stored `last` swallows errors so that one failing section does not reject the whole chain, while the caller still receives the original promise and can handle the rejection.",
    },
    {
      kind: "code",
      id: "limit-concurrency",
      title: "Run async jobs with a concurrency limit",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`mapWithConcurrency(items, limit, fn)\`. It calls the async function \`fn(item, index)\` for every item, never has more than \`limit\` calls in flight at the same time, and resolves with the results **in input order**. If any call rejects, the returned promise rejects.`,
      requirements: ["Results are in input order", "At most `limit` calls run at once", "Starts new calls as soon as a slot frees up", "Works when limit > items.length"],
      input: `mapWithConcurrency([1, 2, 3], 2, async (n) => n * 2)`,
      expectedOutput: "[ 2, 4, 6 ]",
      starter: `async function mapWithConcurrency(items, limit, fn) {
  return Promise.all(items.map((item, i) => fn(item, i)));
}
`,
      hints: [
        "Start `limit` worker loops; each one repeatedly claims the next index until none remain.",
        "Claim indexes with a shared counter (`const i = next++`); this is synchronous, so two workers never claim the same index.",
        "Write each result to `results[i]` so the order matches the input regardless of completion order.",
      ],
      tests: [
        { description: "doubles in order", call: `mapWithConcurrency([1, 2, 3], 2, async (n) => n * 2)`, expected: [2, 4, 6] },
        {
          description: "never exceeds the limit",
          call: `(async () => { let active = 0, max = 0; await mapWithConcurrency([1,2,3,4,5,6], 2, async () => { active++; max = Math.max(max, active); await new Promise((r) => setTimeout(r, 2)); active--; }); return max; })()`,
          expected: 2,
        },
        {
          description: "order kept when later items finish first",
          call: `mapWithConcurrency([30, 5, 10], 3, (ms, i) => new Promise((r) => setTimeout(() => r(i), ms)))`,
          expected: [0, 1, 2],
        },
        { description: "empty input", call: `mapWithConcurrency([], 4, async (x) => x)`, expected: [], hidden: true },
      ],
      solution: `async function mapWithConcurrency(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  }
  const workers = Array.from({ length: Math.min(limit, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}`,
      explanation: "The pool starts `limit` workers. Each worker synchronously claims an index, awaits the job, then claims another, so at most `limit` jobs are pending at once and a free slot is refilled immediately. Results are stored by index, so completion order does not matter. If a job rejects, that worker's promise rejects and so does `Promise.all`.",
    },
    {
      kind: "self-check",
      id: "choose-concurrency-model",
      title: "Choose the right concurrency model",
      difficulty: "medium",
      language: "text",
      prompt: `For each scenario, choose between **async I/O on the event loop**, **worker threads** or **separate processes/containers**, and justify your choice in one or two sentences:

1. An API that calls three other HTTP services and combines the results.
2. Generating thumbnails for every uploaded photo inside the same Node.js service.
3. Running an untrusted, user-supplied plugin.
4. Using all 16 cores of a server for a stateless HTTP API.`,
      requirements: ["Pick one model per scenario", "Justify each choice with isolation, CPU vs I/O or resource arguments"],
      hints: [
        "Ask first: is the work waiting (I/O) or computing (CPU)?",
        "Ask second: does a crash or a malicious action need to be contained?",
      ],
      checklist: [
        "Scenario 1 uses async I/O with Promise.all because the work is waiting on the network",
        "Scenario 2 uses a worker thread pool because image processing is CPU-bound and would block the event loop",
        "Scenario 3 uses a separate process or sandboxed container because only process isolation protects memory and resources from untrusted code",
        "Scenario 4 runs several processes (cluster module or multiple container replicas behind a load balancer) because a single Node.js process runs JavaScript on one core",
      ],
      solution: `1. Async I/O: all three calls are network waits; start them concurrently with
   Promise.all (with timeouts). No extra threads are needed.
2. Worker threads (a pool such as piscina): resizing is CPU-bound and would block
   every other request on the main thread. Alternatively, a separate job queue worker.
3. Separate process or container: threads share memory, so only process (or VM)
   isolation can contain a crash, a memory leak or malicious code. Add resource limits.
4. Multiple processes: one per core via the cluster module, or (more common today)
   several container replicas behind a load balancer. Each Node.js process uses one
   core for JavaScript.`,
      explanation: "The decision framework is: I/O-bound work uses async concurrency; CPU-bound work in the same app uses worker threads; isolation and scaling across cores or machines uses processes. Most real systems combine all three.",
    },
  ],

  quiz: [
    {
      id: "q-shared",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which resource do threads of the same process share?",
      options: ["Their call stacks", "Their program counters", "The heap (process memory)", "Their CPU registers"],
      answer: 2,
      explanation: "Each thread has its own stack, program counter and registers, but all threads in a process share its address space, including the heap.",
    },
    {
      id: "q-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `setTimeout(() => console.log("A"), 0);\nPromise.resolve().then(() => console.log("B"));\nconsole.log("C");` },
      options: ["A B C", "C A B", "C B A", "B C A"],
      answer: 2,
      explanation: "Synchronous code first (C), then microtasks (the promise reaction B), then the next task (timer A).",
    },
    {
      id: "q-parallel",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Marking a CPU-heavy function as `async` makes it run in parallel with other JavaScript code.",
      answer: false,
      explanation: "`async` functions run on the same thread. Only worker threads or separate processes provide parallel execution of JavaScript.",
    },
    {
      id: "q-race-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Two requests call this at the same time with `qty = 1` when stock is 5. Stock ends at 4 instead of 3. Why?",
      code: { language: "javascript", code: `async function buy(id, qty) {\n  const { stock } = await db.getProduct(id);\n  await db.updateStock(id, stock - qty);\n}` },
      options: [
        "`db.updateStock` is not awaited",
        "Both requests read 5 before either writes, so one update is lost",
        "JavaScript threads overwrite each other's variables",
        "The subtraction should use BigInt",
      ],
      answer: 1,
      explanation: "This is a read-modify-write race across await points. Use an atomic `UPDATE ... SET stock = stock - $1` or a transaction with a row lock.",
    },
    {
      id: "q-workers",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which tasks are good candidates for worker threads in a Node.js web server? (Select all that apply)",
      options: ["Resizing uploaded images", "Waiting for a PostgreSQL query", "Parsing a 500 MB CSV file", "Calling a third-party REST API"],
      answers: [0, 2],
      explanation: "Image processing and huge parses are CPU-bound. Database queries and HTTP calls are I/O waits that the event loop already handles concurrently.",
    },
    {
      id: "q-deadlock",
      format: "text",
      category: "concept",
      difficulty: "hard",
      prompt: "Name the situation where two tasks each hold a lock the other one needs, so both wait forever.",
      accepted: ["deadlock", "a deadlock"],
      explanation: "A deadlock requires a circular wait. Acquiring locks in a consistent order prevents it.",
    },
  ],

  recap: [
    "A process is an isolated running program; threads are execution paths inside it that share its memory.",
    "The OS scheduler time-slices threads across cores; context switches have direct and cache costs.",
    "Concurrency means overlapping tasks (possibly on one core); parallelism means simultaneous execution on several cores.",
    "JavaScript runs one task at a time: sync code, then all microtasks, then the next task. I/O happens elsewhere and returns as callbacks.",
    "CPU-bound work blocks the event loop; move it to worker threads or other processes.",
    "Races happen across `await` points and across processes; use atomic operations, locks or queues.",
  ],

  flashcards: [
    { id: "fc-process-thread", kind: "definition", front: "Process vs thread", back: "Process: isolated address space plus resources. Thread: execution path (stack, registers, PC) sharing its process's memory." },
    { id: "fc-concurrency", kind: "concept", front: "Concurrency vs parallelism", back: "Concurrency: dealing with many tasks over the same period (interleaving). Parallelism: executing tasks at the same instant on multiple cores." },
    { id: "fc-microtask", kind: "concept", front: "When do promise callbacks run relative to `setTimeout(fn, 0)`?", back: "Before it. After each task the event loop drains all microtasks (promise reactions) before taking the next task (timers)." },
    { id: "fc-race", kind: "mistake", front: "`const x = await read(); await write(x - 1);` under concurrent calls", back: "Lost update: two callers can read the same value. Use an atomic update, a transaction or a lock." },
    { id: "fc-threadpool", kind: "interview", front: "What uses libuv's thread pool in Node.js?", back: "File system operations, DNS lookup (`dns.lookup`), some crypto (pbkdf2, scrypt) and zlib. Network sockets use OS non-blocking I/O instead. Default size 4 (`UV_THREADPOOL_SIZE`)." },
  ],

  references: [
    { label: "MDN: The event loop and execution model", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Event_loop" },
    { label: "MDN: Using microtasks (queueMicrotask)", url: "https://developer.mozilla.org/en-US/docs/Web/API/HTML_DOM_API/Microtask_guide" },
    { label: "Node.js docs: The Node.js event loop", url: "https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick" },
    { label: "Node.js docs: Don't block the event loop", url: "https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop" },
    { label: "Node.js API: worker_threads", url: "https://nodejs.org/api/worker_threads.html" },
  ],
};

export default processesAndThreads;
