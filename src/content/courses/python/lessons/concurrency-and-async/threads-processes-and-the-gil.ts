import type { Lesson } from "@/types/content";

const threadsProcessesAndTheGil: Lesson = {
  slug: "threads-processes-and-the-gil",
  title: "Threads, Processes and the GIL",
  level: "advanced",
  minutes: 50,
  summary: "Understand concurrency vs parallelism in Python, what the Global Interpreter Lock really does, and when to reach for threads, processes, concurrent.futures or the free-threaded 3.13 build.",
  objectives: [
    "Distinguish concurrency from parallelism and I/O-bound from CPU-bound work",
    "Explain what the GIL protects, when it is released and why it limits CPU-bound threads",
    "Use threading.Thread, Lock and queue.Queue safely",
    "Run work in pools with ThreadPoolExecutor and ProcessPoolExecutor (map, submit, as_completed)",
    "Explain multiprocessing start methods, pickling and the main guard, and the free-threaded build",
  ],
  keyConcepts: ["Concurrency vs parallelism", "I/O-bound vs CPU-bound", "GIL", "threading.Thread", "Race condition", "Lock", "queue.Queue", "concurrent.futures", "multiprocessing start methods", "Free-threaded CPython (PEP 703)"],

  what: `**Concurrency** means structuring a program so several tasks are *in progress* at the same time; **parallelism** means several tasks are literally *executing* at the same instant on different CPU cores. Python gives you three tools for this:

- **Threads** (\`threading\`, \`ThreadPoolExecutor\`): many threads inside one process, sharing memory.
- **Processes** (\`multiprocessing\`, \`ProcessPoolExecutor\`): separate interpreters with separate memory, communicating by pickling data.
- **asyncio** (next lesson): many tasks cooperatively sharing a single thread.

In standard CPython, a **Global Interpreter Lock (GIL)** allows only one thread at a time to execute Python bytecode. Threads therefore give you concurrency, but not parallel execution of pure-Python code.`,

  why: `Most real programs wait: on HTTP calls, databases, disks, LLM APIs. Running 100 network requests one after another takes 100 times as long as one; running them concurrently takes roughly as long as the slowest one. Other programs crunch numbers (resizing images, parsing large files, computing embeddings locally) and need several cores to finish in reasonable time.

Picking the wrong tool is a classic production mistake: adding threads to a CPU-bound job and seeing *no* speedup (or a slowdown), or spawning processes for tiny I/O tasks and paying huge pickling and start-up costs. Knowing what the GIL does and does not prevent also stops a dangerous myth: the GIL does **not** make your code thread-safe.`,

  how: `Each thread in CPython is a real operating-system thread. To run Python bytecode a thread must hold the GIL. The running thread drops the GIL:

- whenever it performs **blocking I/O** (socket reads, file reads, \`time.sleep\`) or calls a C extension that releases it (NumPy, hashlib on large inputs, zlib, many database drivers);
- when the **switch interval** expires (\`sys.getswitchinterval()\`, 0.005 s by default) and another thread is waiting: the interpreter sets a "drop request" flag checked between bytecodes.

So I/O-bound threads overlap their waiting almost perfectly, while CPU-bound Python threads take turns on one core.

**Processes** sidestep the GIL completely: each child is a separate interpreter with its own GIL. The price is that arguments and results must be **pickled** and sent between processes, and each process costs memory and start-up time.

\`concurrent.futures\` wraps both models behind one interface: an **Executor** with \`submit()\` (returns a \`Future\`) and \`map()\`, so you can switch between threads and processes by changing one class name.`,

  subtopics: [
    {
      title: "Concurrency vs parallelism, I/O-bound vs CPU-bound",
      body: `Ask one question first: **where does the time go?** If a task spends most of its time waiting on something outside the CPU (network, disk, a database, a subprocess), it is **I/O-bound**; threads or asyncio give big wins because the waits overlap. If it spends its time executing Python code (loops, parsing, pure-Python math), it is **CPU-bound**; only multiple processes (or a free-threaded build, or a C extension that releases the GIL) make it faster.

| Workload | Best default | Why |
|---|---|---|
| Many HTTP/DB calls, simple code | \`ThreadPoolExecutor\` | Waits overlap, GIL released during I/O |
| Thousands of concurrent connections | \`asyncio\` | One thread, very low per-task cost |
| Pure-Python number crunching | \`ProcessPoolExecutor\` | One GIL per process, true parallelism |
| NumPy / vectorised work | Often a single thread | The C code already uses multiple cores or releases the GIL |

Measure with \`time.perf_counter()\` or a profiler before and after: concurrency adds complexity that must pay for itself.`,
    },
    {
      title: "The GIL: what it protects and what it does not",
      body: `The GIL exists to keep CPython's internals simple and fast: reference counts, the memory allocator and built-in objects can be updated without fine-grained locks. It guarantees that **a single bytecode instruction** is not interleaved with another thread's, which is why operations like \`list.append\` or \`dict[key] = value\` are atomic in CPython.

It does **not** make *your* multi-step operations atomic. \`counter += 1\` is several bytecodes (load, add, store); a thread switch between the load and the store loses an update. Check-then-act sequences (\`if key not in cache: cache[key] = compute()\`) have the same problem. Whether you *observe* the lost update depends on the Python version and timing, which makes these bugs intermittent and hard to reproduce. Protect shared mutable state with a \`threading.Lock\`, or avoid sharing it altogether by passing messages through a \`queue.Queue\`.`,
      code: {
        language: "python",
        code: `import dis

def bump():
    global counter
    counter += 1

dis.dis(bump)
# Shows several separate instructions, roughly:
#   LOAD_GLOBAL  counter
#   LOAD_CONST   1
#   BINARY_OP    +=
#   STORE_GLOBAL counter
# A thread switch can happen between any two of them.`,
      },
    },
    {
      title: "threading.Thread, Lock and queue.Queue",
      body: `Create a thread with \`threading.Thread(target=func, args=(...))\`, start it with \`.start()\`, and wait for it with \`.join()\`. Threads share all module-level and object state. Three primitives cover most needs:

- **\`Lock\`** (use it as a context manager: \`with lock:\`) to make a multi-step update atomic. \`RLock\` can be re-acquired by the thread that holds it.
- **\`queue.Queue\`**: a thread-safe FIFO with blocking \`put()\`/\`get()\`, plus \`task_done()\`/\`join()\` to wait until all items are processed. It is the safest way to hand work between threads because only the queue is shared.
- **\`Event\`** for one-shot signals (e.g. "shut down") and \`Semaphore\` to cap how many threads use a resource at once.

\`daemon=True\` threads are killed abruptly when the main thread exits; prefer non-daemon threads plus an explicit shutdown signal so work is not lost mid-write.`,
    },
    {
      title: "concurrent.futures: pools, futures and as_completed",
      body: `An executor manages a pool of workers. \`executor.submit(fn, *args)\` schedules one call and returns a **\`Future\`**: call \`.result(timeout=...)\` to wait for the value (it re-raises the worker's exception in your thread). \`executor.map(fn, iterable)\` returns results **in input order**, raising the first exception when you reach it. \`concurrent.futures.as_completed(futures)\` yields futures **in completion order**, ideal for progress reporting.

Use executors as context managers: leaving the \`with\` block calls \`shutdown(wait=True)\`. In Python 3.13 \`ThreadPoolExecutor\` defaults to \`min(32, os.process_cpu_count() + 4)\` workers and \`ProcessPoolExecutor\` to \`os.process_cpu_count()\`; set \`max_workers\` explicitly when you are protecting a rate-limited API or a database connection pool.`,
      code: {
        language: "python",
        code: `from concurrent.futures import ThreadPoolExecutor, as_completed

def square(n):
    return n * n

with ThreadPoolExecutor(max_workers=4) as pool:
    print(list(pool.map(square, [1, 2, 3])))          # [1, 4, 9]  (input order)
    futures = {pool.submit(square, n): n for n in [4, 5]}
    for fut in as_completed(futures):                   # completion order
        print(futures[fut], "->", fut.result())
# 4 -> 16 and 5 -> 25, in whichever order they finish`,
      },
    },
    {
      title: "multiprocessing: start methods, pickling and the main guard",
      body: `A child process can be started in three ways:

- **spawn**: start a fresh interpreter and *re-import* your main module. Default on **Windows** and **macOS** (since 3.8).
- **fork**: copy the parent process (fast, but unsafe if the parent has threads or open locks). Default on Linux in **3.13**.
- **forkserver**: fork from a clean helper process. Python **3.14** made it the default on Linux because forking a multi-threaded parent can deadlock.

Because \`spawn\` re-imports the main module, code that creates processes **must** sit under \`if __name__ == "__main__":\`; otherwise every child tries to create its own pool and you get a \`RuntimeError\` (or a process explosion). Everything sent to or from a worker (the function, its arguments, its return value) must be **picklable**: module-level functions are, but lambdas, nested functions, open files, locks and database connections are not. Pickling large objects costs time, so send small inputs (paths, ids) and let workers load data themselves.`,
    },
    {
      title: "Free-threaded CPython (3.13)",
      body: `[PEP 703](https://peps.python.org/pep-0703/) makes the GIL optional. Python 3.13 ships an **experimental free-threaded build** (installed as \`python3.13t\`; the official macOS/Windows installers offer it as an option, and \`uv python install 3.13t\` works too). In that build, CPU-bound threads run truly in parallel. \`sys._is_gil_enabled()\` reports whether the GIL is active; importing a C extension that is not marked free-thread-safe re-enables it unless you set \`PYTHON_GIL=0\`.

Trade-offs in 3.13: single-threaded code is noticeably slower, many third-party wheels are not yet available for it, and races in *your* code that the GIL used to hide become far more likely. Python 3.14 moved the build from experimental to officially supported but still optional. For production in 2026, the default advice stands: processes for CPU-bound Python, threads or asyncio for I/O, and evaluate the free-threaded build where you control every dependency.`,
    },
  ],

  syntax: {
    body: "The core APIs side by side:",
    code: {
      language: "python",
      code: `import threading
import queue
from concurrent.futures import ThreadPoolExecutor, ProcessPoolExecutor, as_completed

# Raw thread
t = threading.Thread(target=work, args=(1,), name="worker-1")
t.start()
t.join()

# Lock around a multi-step update
lock = threading.Lock()
with lock:
    balance -= amount

# Thread-safe hand-off
q: queue.Queue[str] = queue.Queue(maxsize=100)
q.put("job")
item = q.get()
q.task_done()

# Pools (same interface for threads and processes)
with ThreadPoolExecutor(max_workers=8) as pool:
    results = list(pool.map(fetch, urls))           # input order
    futures = [pool.submit(fetch, u) for u in urls]
    for fut in as_completed(futures):               # completion order
        print(fut.result())

if __name__ == "__main__":                          # required for process pools with spawn
    with ProcessPoolExecutor() as pool:
        totals = list(pool.map(crunch, chunks))`,
    },
  },

  examples: [
    {
      id: "threads-overlap-io",
      title: "Threads overlap waiting: 5 sleeps in about 1 second",
      level: "basic",
      language: "python",
      code: `import threading
import time

def download(name: str) -> None:
    time.sleep(1)                 # stands in for a network call; releases the GIL
    print(f"{name} done")

start = time.perf_counter()
threads = [threading.Thread(target=download, args=(f"file{i}",)) for i in range(5)]
for t in threads:
    t.start()
for t in threads:
    t.join()
print(f"elapsed: {time.perf_counter() - start:.1f}s")`,
      expectedOutput: `file0 done
file1 done
file2 done
file3 done
file4 done
elapsed: 1.0s`,
      explanation: "Each thread spends its time in `time.sleep`, which releases the GIL, so all five waits overlap and the total is about 1.0s instead of 5.0s. The five `done` lines can appear in any order because they finish at almost the same moment; the order shown is the most common one, not a guarantee. `join()` makes the main thread wait for all of them before printing the elapsed time.",
    },
    {
      id: "lock-protects-counter",
      title: "A Lock makes a read-modify-write atomic",
      level: "intermediate",
      language: "python",
      code: `import threading

class Counter:
    def __init__(self) -> None:
        self.value = 0
        self._lock = threading.Lock()

    def increment(self) -> None:
        with self._lock:           # load + add + store happen as one unit
            self.value += 1

def worker(counter: Counter, n: int) -> None:
    for _ in range(n):
        counter.increment()

counter = Counter()
threads = [threading.Thread(target=worker, args=(counter, 100_000)) for _ in range(4)]
for t in threads:
    t.start()
for t in threads:
    t.join()
print(counter.value)`,
      expectedOutput: `400000`,
      explanation: "Without the lock, `self.value += 1` is several bytecodes and a thread switch between the load and the store can lose increments, so the result could be less than 400000 (how often depends on the Python version and timing, which is exactly why such bugs are dangerous). With the lock the output is always exactly 400000. Keeping the lock private inside the class means callers cannot forget it.",
    },
    {
      id: "cpu-bound-processes",
      title: "CPU-bound work: threads vs processes",
      level: "intermediate",
      language: "python",
      code: `import time
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor

def count_primes(limit: int) -> int:
    count = 0
    for n in range(2, limit):
        if all(n % d for d in range(2, int(n ** 0.5) + 1)):
            count += 1
    return count

def timed(executor_cls) -> None:
    start = time.perf_counter()
    with executor_cls(max_workers=4) as pool:
        results = list(pool.map(count_primes, [200_000] * 4))
    print(executor_cls.__name__, results[0], f"{time.perf_counter() - start:.1f}s")

if __name__ == "__main__":
    timed(ThreadPoolExecutor)
    timed(ProcessPoolExecutor)

# Typical output on a 4+ core machine with the standard (GIL) build:
# ThreadPoolExecutor 17984 2.4s
# ProcessPoolExecutor 17984 0.7s`,
      explanation: "Both pools compute the same answer (there are 17984 primes below 200,000). With threads, the four CPU-bound tasks take turns holding the GIL, so the run takes about as long as doing them sequentially. With processes, each worker has its own interpreter and GIL, giving close to a 4x speedup minus process start-up and pickling overhead. Exact timings depend on your machine; the ratio is what matters. The `__main__` guard is mandatory because macOS and Windows use the spawn start method.",
    },
    {
      id: "queue-pipeline",
      title: "Producer/consumer with queue.Queue and a sentinel",
      level: "advanced",
      language: "python",
      code: `import queue
import threading

SENTINEL = None
jobs: queue.Queue[int | None] = queue.Queue(maxsize=10)
results: list[int] = []
results_lock = threading.Lock()

def consumer() -> None:
    while True:
        item = jobs.get()
        try:
            if item is SENTINEL:
                return
            with results_lock:
                results.append(item * 10)
        finally:
            jobs.task_done()

workers = [threading.Thread(target=consumer) for _ in range(3)]
for w in workers:
    w.start()

for n in range(1, 7):
    jobs.put(n)              # blocks if the queue is full (backpressure)
for _ in workers:
    jobs.put(SENTINEL)       # one stop signal per consumer

jobs.join()                  # wait until every item has been task_done()
for w in workers:
    w.join()
print(sorted(results))`,
      expectedOutput: `[10, 20, 30, 40, 50, 60]`,
      explanation: "Only the queue (and the lock-protected results list) is shared. `maxsize=10` provides backpressure: a fast producer blocks instead of filling memory. Each consumer stops when it receives a sentinel, so we send one per consumer. `task_done()` in `finally` guarantees `jobs.join()` cannot hang even if processing raises. The results are sorted because consumers finish in nondeterministic order.",
    },
    {
      id: "threadpool-http",
      title: "Real-world: fetching URLs concurrently with progress and error handling",
      level: "real-world",
      language: "python",
      code: `from concurrent.futures import ThreadPoolExecutor, as_completed
import urllib.request

URLS = [
    "https://docs.python.org/3/",
    "https://peps.python.org/",
    "https://invalid.example.invalid/",
]

def fetch(url: str) -> int:
    with urllib.request.urlopen(url, timeout=10) as resp:
        return len(resp.read())

def fetch_all(urls: list[str]) -> dict[str, int | str]:
    out: dict[str, int | str] = {}
    with ThreadPoolExecutor(max_workers=8) as pool:
        future_to_url = {pool.submit(fetch, u): u for u in urls}
        for fut in as_completed(future_to_url):
            url = future_to_url[fut]
            try:
                out[url] = fut.result()
            except OSError as exc:            # URLError and timeouts are OSErrors
                out[url] = f"error: {type(exc).__name__}"
            print(f"{len(out)}/{len(urls)} {url}")
    return out

if __name__ == "__main__":
    results = fetch_all(URLS)
    print(results["https://invalid.example.invalid/"])
# Progress lines appear in completion order, e.g. "1/3 https://..."
# The last line prints: error: URLError`,
      explanation: "This is the everyday pattern for I/O-bound batch jobs: submit everything, map each future back to its input with a dict, and handle each result as it completes so one failure does not abort the batch. `fut.result()` re-raises the worker's exception in the main thread, where it is caught per URL. `max_workers` caps concurrency so you do not overwhelm the remote servers. Byte counts vary as the pages change, so only the error line is deterministic.",
    },
  ],

  internals: `### How the GIL hands over

CPython's evaluation loop checks an "eval breaker" flag between bytecodes. A thread that wants the GIL waits on a condition variable for up to the switch interval (5 ms). If the GIL is not released voluntarily in that time, the waiter sets the *drop request* flag; the running thread notices it at the next check, releases the GIL, and the OS decides which waiting thread runs next. Blocking calls in C (\`read\`, \`recv\`, \`select\`, \`sleep\`) are wrapped in \`Py_BEGIN_ALLOW_THREADS\` / \`Py_END_ALLOW_THREADS\`, which release and re-acquire the GIL around the system call. That is why I/O overlaps but pure-Python loops do not.

### Futures and executors

\`ThreadPoolExecutor\` keeps an internal \`queue.SimpleQueue\` of work items and starts worker threads lazily (reusing idle ones). Each work item holds a \`Future\`; the worker runs the function and calls \`set_result\` or \`set_exception\`, which wakes anyone blocked in \`result()\` or \`as_completed\`. \`ProcessPoolExecutor\` adds a management thread that pickles work items onto a \`multiprocessing\` queue, and unpickles results coming back. If a worker process dies abruptly, the pool becomes *broken* and pending futures raise \`BrokenProcessPool\`.

### Free threading

The free-threaded build replaces the GIL with per-object locking and *biased reference counting* (the owning thread updates counts cheaply; other threads use atomic operations), uses the thread-safe \`mimalloc\` allocator, and makes some objects "immortal" to avoid contended refcount updates. This extra bookkeeping is why single-threaded performance is lower in 3.13.`,

  mistakes: [
    {
      title: "Using threads to speed up CPU-bound Python code",
      explanation: "With the standard GIL build, CPU-bound threads take turns on one core, so a pure-Python computation split across threads is no faster (often slightly slower due to switching). Use processes, vectorised libraries or the free-threaded build.",
      wrong: { language: "python", code: `with ThreadPoolExecutor() as pool:\n    totals = list(pool.map(parse_and_score, huge_chunks))   # pure Python, no speedup` },
      right: { language: "python", code: `if __name__ == "__main__":\n    with ProcessPoolExecutor() as pool:\n        totals = list(pool.map(parse_and_score, huge_chunks, chunksize=16))` },
    },
    {
      title: "Assuming the GIL makes compound operations thread-safe",
      explanation: "Check-then-act and read-modify-write sequences can interleave between bytecodes. Use a lock or a queue.",
      wrong: { language: "python", code: `if user_id not in cache:          # two threads can both see "missing"\n    cache[user_id] = load_user(user_id)` },
      right: { language: "python", code: `with cache_lock:\n    if user_id not in cache:\n        cache[user_id] = load_user(user_id)` },
    },
    {
      title: "Creating a process pool without the main guard",
      explanation: "Under the spawn start method (macOS, Windows) each child re-imports the main module; without the guard every child tries to start a pool too, which fails with a RuntimeError about bootstrapping.",
      wrong: { language: "python", code: `from concurrent.futures import ProcessPoolExecutor\n\nwith ProcessPoolExecutor() as pool:\n    print(list(pool.map(crunch, data)))` },
      right: { language: "python", code: `from concurrent.futures import ProcessPoolExecutor\n\ndef main() -> None:\n    with ProcessPoolExecutor() as pool:\n        print(list(pool.map(crunch, data)))\n\nif __name__ == "__main__":\n    main()` },
    },
    {
      title: "Sending unpicklable objects to worker processes",
      explanation: "Lambdas, nested functions, open files, sockets and DB connections cannot be pickled, so `pool.map(lambda x: ..., items)` fails with a PicklingError. Use module-level functions and let each worker open its own resources.",
      wrong: { language: "python", code: `pool.map(lambda row: score(row, model), rows)` },
      right: { language: "python", code: `from functools import partial\n\ndef score_row(row, model_path):\n    return score(row, load_model(model_path))\n\npool.map(partial(score_row, model_path="model.bin"), rows)` },
    },
  ],

  bestPractices: [
    "Profile first and classify the bottleneck as I/O-bound or CPU-bound before choosing threads, processes or asyncio.",
    "Prefer `concurrent.futures` executors over raw `Thread`/`Process` objects; use them as context managers so they always shut down.",
    "Share as little mutable state as possible; pass work through `queue.Queue` and guard any remaining shared state with a `Lock` held for the shortest possible time.",
    "Always set `max_workers` deliberately when calling rate-limited services or a fixed-size connection pool.",
    "Put process-pool code under `if __name__ == \"__main__\":`, use module-level functions, and send small picklable inputs (ids, paths) rather than big objects.",
    "Treat the free-threaded build as an opt-in experiment: test every C extension and expect latent race conditions to surface.",
  ],

  interview: [
    {
      question: "What is the GIL, and why do multi-threaded web scrapers still get faster in Python?",
      answer: "The Global Interpreter Lock is a mutex in CPython that lets only one thread execute Python bytecode at a time, simplifying memory management and reference counting. Scrapers are I/O-bound: threads release the GIL while blocked on network reads, so many requests wait in parallel even though only one thread runs Python code at any instant.",
      level: "intermediate",
    },
    {
      question: "Does the GIL make Python code thread-safe?",
      answer: "No. It makes individual bytecodes atomic (so `list.append` is safe), but any multi-step operation such as `x += 1`, check-then-set on a dict, or updating two related fields can be interrupted between steps. Shared mutable state still needs locks, or a design that avoids sharing (queues, immutable data, per-thread state).",
      level: "intermediate",
    },
    {
      question: "When would you choose ProcessPoolExecutor over ThreadPoolExecutor, and what are the costs?",
      answer: "For CPU-bound pure-Python work, because each process has its own interpreter and GIL. Costs: process start-up time, higher memory use, and pickling of the function, arguments and results; unpicklable objects cannot be sent at all. Use `chunksize` in `map` to amortise overhead for many small items, and keep payloads small.",
      level: "advanced",
    },
    {
      question: "What changed with free-threaded Python?",
      answer: "PEP 703 made the GIL optional. Python 3.13 shipped an experimental free-threaded build (`python3.13t`) where threads run Python code in parallel; 3.14 made it officially supported but still a separate, optional build. It costs some single-threaded speed, requires extensions to declare compatibility, and exposes races that the GIL previously made rare.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "parallel-word-count",
      title: "Parallel word count across files",
      difficulty: "medium",
      language: "python",
      prompt: "Write `count_words(paths: list[str]) -> dict[str, int]` that counts word frequencies across many text files using `ProcessPoolExecutor`. Each worker counts one file and returns a `collections.Counter`; the parent merges them. Include a `main()` that runs it on all `*.txt` files in a directory given on the command line and prints the 3 most common words.",
      requirements: [
        "The worker is a module-level function that receives a path (not file contents)",
        "Results are merged in the parent with `Counter.update` or `+=`",
        "Process-pool code runs only under `if __name__ == \"__main__\":`",
        "Words are lowercased and split on whitespace",
      ],
      input: "a.txt: \"the cat the\"   b.txt: \"The dog\"",
      expectedOutput: "[('the', 3), ('cat', 1), ('dog', 1)]",
      hints: [
        "`Counter(text.lower().split())` counts one file.",
        "`with ProcessPoolExecutor() as pool: for c in pool.map(count_file, paths): total.update(c)`.",
        "`sorted(Path(sys.argv[1]).glob(\"*.txt\"))` lists the files; pass `str(p)` or the Path itself (Paths are picklable).",
      ],
      checklist: [
        "For the sample files the output is `[('the', 3), ('cat', 1), ('dog', 1)]`",
        "No lambda or nested function is passed to the pool",
        "Running the script on macOS/Windows does not raise a bootstrapping RuntimeError",
        "Workers open files themselves with an explicit `encoding=\"utf-8\"`",
      ],
      solution: `import sys
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path


def count_file(path: Path) -> Counter[str]:
    text = path.read_text(encoding="utf-8")
    return Counter(text.lower().split())


def count_words(paths: list[Path]) -> Counter[str]:
    total: Counter[str] = Counter()
    with ProcessPoolExecutor() as pool:
        for partial_count in pool.map(count_file, paths):
            total.update(partial_count)
    return total


def main() -> None:
    paths = sorted(Path(sys.argv[1]).glob("*.txt"))
    print(count_words(paths).most_common(3))


if __name__ == "__main__":
    main()
# For a.txt = "the cat the" and b.txt = "The dog":
# [('the', 3), ('cat', 1), ('dog', 1)]`,
      explanation: "Sending paths instead of file contents keeps pickling cheap; each worker does the expensive reading and counting in its own interpreter, in parallel. `Counter` objects are picklable and merge with `update`. `most_common` breaks ties by insertion order, which is why `cat` (seen first) precedes `dog`. The `main()` + guard structure is what makes the spawn start method safe.",
    },
    {
      kind: "self-check",
      id: "thread-safe-rate-limited-fetcher",
      title: "A thread-safe cache with bounded concurrency",
      difficulty: "hard",
      language: "python",
      prompt: "Write a class `CachedFetcher(fetch, max_concurrent)` whose method `get(key)` returns `fetch(key)`, caching results so each key is fetched **at most once** even when many threads ask for the same key simultaneously, and never runs more than `max_concurrent` fetches at the same time. Demonstrate it with 20 threads requesting 5 distinct keys using a fake `fetch` that sleeps 0.2s and counts its calls.",
      requirements: [
        "Use a `threading.Lock` to protect the cache dictionary",
        "Use a `threading.Semaphore(max_concurrent)` around the fetch call",
        "Concurrent requests for the same key wait for a single in-flight fetch (use a per-key `Lock` or a `Future`)",
        "The fake fetch is called exactly 5 times for 5 distinct keys",
      ],
      input: "20 threads calling get(i % 5)",
      expectedOutput: "fetch calls: 5",
      hints: [
        "Store a `concurrent.futures.Future` per key in the cache: the first caller creates it and does the fetch, everyone else calls `.result()`.",
        "Hold the cache lock only while reading/inserting the Future, never while fetching.",
        "Wrap the fetch in `with self._sem:` to cap concurrency.",
      ],
      checklist: [
        "Exactly 5 fetch calls are made for 20 requests over 5 keys",
        "The cache lock is never held during the slow `fetch` call",
        "With `max_concurrent=2`, at most two fetches overlap (verify with a counter of active fetches)",
        "An exception in `fetch` is delivered to every waiter for that key",
      ],
      solution: `import threading
import time
from concurrent.futures import Future, ThreadPoolExecutor


class CachedFetcher:
    def __init__(self, fetch, max_concurrent: int) -> None:
        self._fetch = fetch
        self._sem = threading.Semaphore(max_concurrent)
        self._lock = threading.Lock()
        self._cache: dict[object, Future] = {}

    def get(self, key):
        with self._lock:
            fut = self._cache.get(key)
            owner = fut is None
            if owner:
                fut = Future()
                self._cache[key] = fut
        if owner:
            try:
                with self._sem:
                    fut.set_result(self._fetch(key))
            except Exception as exc:
                fut.set_exception(exc)
        return fut.result()


calls = 0
active = 0
peak = 0
counter_lock = threading.Lock()


def slow_fetch(key):
    global calls, active, peak
    with counter_lock:
        calls += 1
        active += 1
        peak = max(peak, active)
    time.sleep(0.2)
    with counter_lock:
        active -= 1
    return f"value-{key}"


fetcher = CachedFetcher(slow_fetch, max_concurrent=2)
with ThreadPoolExecutor(max_workers=20) as pool:
    values = list(pool.map(fetcher.get, [i % 5 for i in range(20)]))

print("fetch calls:", calls)        # fetch calls: 5
print("peak concurrency:", peak)    # peak concurrency: 2
print(values[:5])                   # ['value-0', 'value-1', 'value-2', 'value-3', 'value-4']`,
      explanation: "The cache stores a Future per key, so the first caller becomes the owner and performs the fetch while later callers block on `fut.result()` instead of fetching again. The lock only guards the quick dictionary check-and-insert, avoiding the check-then-act race without serialising the slow work. The semaphore limits simultaneous fetches, and `set_exception` propagates failures to every waiter. `pool.map` returns values in input order, so the first five are keys 0 to 4.",
    },
  ],

  quiz: [
    {
      id: "q-io-vs-cpu",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "A script downloads 500 small JSON files from an API and saves them. Which tool gives the biggest speedup with the least effort?",
      options: ["`ProcessPoolExecutor` with 500 workers", "`ThreadPoolExecutor` with a bounded number of workers", "A single thread with a faster CPU", "Rewriting the loop as a list comprehension"],
      answer: 1,
      optionNotes: ["Processes add pickling and start-up cost and do not help with waiting on the network.", null, "The script is waiting on the network, not on the CPU.", "A comprehension does not overlap network waits."],
      explanation: "The work is I/O-bound: threads release the GIL while waiting for responses, so the downloads overlap. Bounding the workers respects the API's rate limits.",
    },
    {
      id: "q-gil-atomic",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Because of the GIL, `counter += 1` on a shared global is atomic and needs no lock.",
      answer: false,
      explanation: "`+=` compiles to separate load, add and store bytecodes; a thread switch between them can lose updates. Only single bytecode operations on built-ins (like `list.append`) are effectively atomic.",
    },
    {
      id: "q-map-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`slow(n)` sleeps for `n` seconds and returns `n`. What does this print?",
      code: { language: "python", code: `from concurrent.futures import ThreadPoolExecutor\n\nwith ThreadPoolExecutor(3) as pool:\n    print(list(pool.map(slow, [3, 1, 2])))` },
      options: ["[1, 2, 3]", "[3, 1, 2]", "[3, 2, 1]", "It depends on scheduling"],
      answer: 1,
      explanation: "`Executor.map` yields results in the order of the inputs, regardless of which finished first. Use `as_completed` for completion order.",
    },
    {
      id: "q-spawn-guard",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A script that creates a `ProcessPoolExecutor` at module level works on Linux with Python 3.13 but fails on macOS with a RuntimeError about the bootstrapping phase. Why?",
      options: ["macOS does not support multiprocessing", "macOS uses the spawn start method, which re-imports the main module, so the pool code must be under `if __name__ == \"__main__\":`", "The GIL is stricter on macOS", "macOS requires `daemon=True`"],
      answer: 1,
      explanation: "With spawn each child re-imports the main module. Without the main guard every child tries to create its own pool, which multiprocessing detects and rejects. Linux in 3.13 defaults to fork, which hides the bug.",
    },
    {
      id: "q-pickle",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which of these can be passed as the function to `ProcessPoolExecutor.map`? (Select all that apply)",
      options: ["A function defined at module top level", "A lambda", "`functools.partial` of a top-level function with picklable arguments", "A function defined inside another function"],
      answers: [0, 2],
      explanation: "Functions are pickled by reference (module + qualified name), so only importable top-level functions work. A `partial` is picklable if its function and arguments are. Lambdas and nested functions cannot be found by name in the child.",
    },
    {
      id: "q-free-threaded",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "The PEP that made the GIL optional and introduced the free-threaded CPython build is PEP ___.",
      accepted: ["703", "pep 703"],
      explanation: "PEP 703, \"Making the Global Interpreter Lock Optional in CPython\", landed as an experimental build in Python 3.13.",
    },
  ],

  recap: [
    "Concurrency overlaps waiting; parallelism uses several cores. Classify work as I/O-bound or CPU-bound first.",
    "The GIL lets one thread run Python bytecode at a time; it is released during blocking I/O and by many C extensions, so threads help I/O but not pure-Python CPU work.",
    "The GIL does not protect multi-step operations: use `Lock`, or share only a `queue.Queue`.",
    "`concurrent.futures` gives one interface for thread and process pools: `map` (input order), `submit` + `as_completed` (completion order).",
    "Process pools need the main guard (spawn re-imports the module) and picklable, top-level functions; Python 3.13 also offers an experimental free-threaded build.",
  ],

  flashcards: [
    { id: "fc-gil", kind: "definition", front: "What is the GIL?", back: "CPython's Global Interpreter Lock: only one thread executes Python bytecode at a time. Released during blocking I/O and by many C extensions." },
    { id: "fc-choose", kind: "concept", front: "I/O-bound vs CPU-bound: which tool?", back: "I/O-bound: threads or asyncio. CPU-bound pure Python: processes (or the free-threaded build)." },
    { id: "fc-ascompleted", kind: "syntax", front: "Process futures in the order they finish", back: "`for fut in concurrent.futures.as_completed(futures): fut.result()`" },
    { id: "fc-guard", kind: "mistake", front: "Why must process-pool code be under `if __name__ == \"__main__\":`?", back: "The spawn start method (macOS, Windows) re-imports the main module in each child; without the guard children try to start pools too." },
    { id: "fc-switch", kind: "interview", front: "Default GIL switch interval?", back: "5 ms (`sys.getswitchinterval()` returns 0.005)." },
  ],

  references: [
    { label: "Python docs: threading", url: "https://docs.python.org/3/library/threading.html" },
    { label: "Python docs: concurrent.futures", url: "https://docs.python.org/3/library/concurrent.futures.html" },
    { label: "Python docs: multiprocessing (start methods)", url: "https://docs.python.org/3/library/multiprocessing.html#contexts-and-start-methods" },
    { label: "Python docs: queue", url: "https://docs.python.org/3/library/queue.html" },
    { label: "Python HOWTO: Free-threaded CPython support", url: "https://docs.python.org/3/howto/free-threading-python.html" },
    { label: "PEP 703: Making the GIL optional", url: "https://peps.python.org/pep-0703/" },
  ],
};

export default threadsProcessesAndTheGil;
