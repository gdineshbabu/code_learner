import type { Lesson } from "@/types/content";

const asyncioFundamentals: Lesson = {
  slug: "asyncio-fundamentals",
  title: "asyncio: Coroutines, Tasks, TaskGroups and Timeouts",
  level: "advanced",
  minutes: 55,
  summary: "Write single-threaded concurrent I/O code with async/await: run coroutines, schedule Tasks, use TaskGroup for structured concurrency, apply timeouts and cancellation correctly, limit concurrency, and avoid blocking the event loop.",
  objectives: [
    "Explain coroutines, the event loop and the difference between awaiting a coroutine and creating a Task",
    "Run many operations concurrently with `asyncio.TaskGroup` and `asyncio.gather`, and handle their failures",
    "Apply `asyncio.timeout` and handle cancellation without swallowing `CancelledError`",
    "Limit concurrency with `Semaphore` and build producer/consumer pipelines with `asyncio.Queue`",
    "Use `async with`, `async for`, async generators, `asyncio.to_thread` and `httpx.AsyncClient`",
  ],
  keyConcepts: ["Coroutine", "Event loop", "asyncio.run", "Task", "TaskGroup", "gather", "asyncio.timeout", "Cancellation", "Semaphore", "asyncio.Queue", "Async context managers and iterators", "asyncio.to_thread", "httpx.AsyncClient"],

  what: `**asyncio** is Python's standard library for writing concurrent code with \`async\` and \`await\`. An \`async def\` function is a **coroutine function**: calling it does not run its body, it returns a **coroutine object**. The coroutine runs only when it is awaited or wrapped in a **Task** and driven by the **event loop**.

Inside a coroutine, \`await something\` means "pause me here until *something* is ready, and let the event loop run other tasks meanwhile". All of this happens on **one thread**: tasks take turns at \`await\` points, so thousands of network operations can be in flight without thousands of threads.`,

  why: `Modern backends and AI applications are dominated by waiting: HTTP calls to LLM and embedding APIs, database queries, websockets, message queues. Threads work for tens or hundreds of concurrent operations, but each costs an OS thread and shared-state locking. asyncio handles **tens of thousands** of concurrent connections cheaply, and because switches only happen at \`await\`, code between awaits never interleaves with other tasks, so most locking disappears.

Frameworks such as **FastAPI**, Starlette, aiohttp, and async database drivers (asyncpg, psycopg 3 async, SQLAlchemy's asyncio extension) are built on it, so understanding Tasks, cancellation and blocking calls is essential for writing services that stay responsive under load.`,

  how: `The **event loop** keeps a queue of ready callbacks and asks the operating system (via \`selectors\`: epoll on Linux, kqueue on macOS) which sockets are ready. A **Task** wraps a coroutine and steps it forward: it calls \`coro.send(None)\`, the coroutine runs until it awaits a **Future** that is not done yet, and control returns to the loop. When the I/O completes, the Future's result is set, and the Task is scheduled to resume exactly where it paused.

\`asyncio.run(main())\` creates a new loop, runs \`main()\` until it finishes, cancels leftover tasks, shuts down async generators and the default thread pool, and closes the loop. It is the normal entry point for scripts.

The model is very similar to the JavaScript event loop: \`async\`/\`await\` and single-threaded cooperative multitasking. Two differences matter: a JS promise starts running as soon as it is created, whereas a Python coroutine does nothing until awaited or wrapped in a Task; and Python has first-class **cancellation**, which JavaScript promises lack.`,

  subtopics: [
    {
      title: "Coroutines, await and asyncio.run",
      body: `\`await\` can only be used inside \`async def\` (or at the top level of the \`python -m asyncio\` REPL). You can await coroutines, Tasks, and Futures; together these are called **awaitables**. Awaiting a coroutine directly runs it *sequentially*, like a normal function call that may pause: two \`await\`s in a row take the sum of their times.

Calling a coroutine function without awaiting it is a common bug: you get \`RuntimeWarning: coroutine '...' was never awaited\` and nothing happens. Use \`asyncio.run()\` once, at the program's entry point; libraries should never call it themselves.`,
      code: {
        language: "python",
        code: `import asyncio

async def greet(name: str) -> str:
    await asyncio.sleep(0.1)
    return f"hello {name}"

coro = greet("ada")
print(type(coro).__name__)        # coroutine  (body has not run yet)
print(asyncio.run(coro))          # hello ada`,
      },
    },
    {
      title: "Tasks: running coroutines concurrently",
      body: `\`asyncio.create_task(coro)\` wraps a coroutine in a Task and schedules it to start at the loop's next opportunity, *without* waiting. Several Tasks then progress concurrently, and you \`await\` them later to collect results or exceptions.

The event loop keeps only a **weak reference** to tasks. A "fire-and-forget" task whose only reference is dropped can be garbage-collected mid-flight. Keep a reference (a set of background tasks, or better, a TaskGroup). An exception in a task that is never awaited is only logged when the task is destroyed ("Task exception was never retrieved"), so always await what you create.`,
    },
    {
      title: "TaskGroup vs gather: structured concurrency",
      body: `**\`asyncio.TaskGroup\`** (3.11+) is the recommended way to run tasks concurrently. Tasks created with \`tg.create_task()\` are all awaited when the \`async with\` block exits. If any task fails, the group **cancels the remaining tasks**, waits for them, and raises an **\`ExceptionGroup\`** containing every failure (handle it with \`except*\`, see the exceptions lesson in module 4). No task outlives the block: this is *structured concurrency*.

**\`asyncio.gather(*aws)\`** returns results in argument order. With the default \`return_exceptions=False\` the first exception propagates to the caller but the other awaitables keep running unsupervised; with \`return_exceptions=True\` exceptions are returned as values in the result list. \`gather\` is still handy for "collect results, tolerate failures" batches; prefer TaskGroup when one failure should stop the rest.`,
      code: {
        language: "python",
        code: `import asyncio

async def job(n: int) -> int:
    await asyncio.sleep(n / 10)
    if n == 2:
        raise ValueError(f"job {n} failed")
    return n

async def main() -> None:
    print(await asyncio.gather(job(1), job(2), job(3), return_exceptions=True))
    try:
        async with asyncio.TaskGroup() as tg:
            for n in (1, 2, 3):
                tg.create_task(job(n))
    except* ValueError as eg:
        print("group failed:", [str(e) for e in eg.exceptions])

asyncio.run(main())
# [1, ValueError('job 2 failed'), 3]
# group failed: ['job 2 failed']      (job 3 was cancelled)`,
      },
    },
    {
      title: "Timeouts and cancellation",
      body: `\`async with asyncio.timeout(seconds):\` (3.11+) cancels the enclosed code if it runs too long and raises the built-in **\`TimeoutError\`** at the \`async with\`. \`asyncio.wait_for(aw, timeout)\` is the older single-awaitable equivalent.

Cancellation works by raising **\`asyncio.CancelledError\`** inside the task at its current \`await\`. Since 3.8 it inherits from \`BaseException\`, so \`except Exception\` does not catch it. If you catch it to clean up, **re-raise it**: swallowing it breaks timeouts, TaskGroups and graceful shutdown, because they rely on the cancelled task actually finishing. Prefer \`try/finally\` or \`async with\` for cleanup, which run during cancellation automatically.`,
    },
    {
      title: "Semaphores, queues and async iteration",
      body: `**\`asyncio.Semaphore(n)\`** limits how many tasks enter a section at once: wrap each API call in \`async with sem:\` to respect a provider's concurrency limit while still creating all tasks up front.

**\`asyncio.Queue\`** connects producers and consumers with backpressure (\`maxsize\`). \`await q.put()\` and \`await q.get()\` suspend instead of blocking the thread; \`q.task_done()\` and \`await q.join()\` track completion. Python 3.13 added \`Queue.shutdown()\` to stop consumers cleanly.

**\`async with\`** calls \`__aenter__\`/\`__aexit__\` (e.g. HTTP clients, DB connections, locks), and **\`async for\`** iterates objects with \`__aiter__\`/\`__anext__\`. An **async generator** (\`async def\` containing \`yield\`) is the easiest way to produce items that require awaiting, such as pages from a paginated API or chunks of a streaming LLM response.`,
    },
    {
      title: "Never block the event loop",
      body: `Everything runs on one thread, so any call that blocks (\`time.sleep\`, \`requests.get\`, a synchronous database driver, heavy CPU work, reading a huge file) **freezes every task** until it returns. Symptoms: timeouts that fire late, a web server that stops answering health checks, concurrency that behaves sequentially.

Fixes: use async libraries (\`asyncio.sleep\`, \`httpx.AsyncClient\`, \`asyncpg\`); push unavoidable blocking calls to a thread with **\`await asyncio.to_thread(func, *args)\`** (3.9+); push CPU-heavy work to a process pool with \`loop.run_in_executor(process_pool, func, *args)\`. Running with \`PYTHONASYNCIODEBUG=1\` or \`asyncio.run(main(), debug=True)\` logs any callback that blocks the loop for more than 100 ms.`,
    },
  ],

  syntax: {
    body: "The essential asyncio vocabulary in one place:",
    code: {
      language: "python",
      code: `import asyncio

async def fetch(i: int) -> int:          # coroutine function
    await asyncio.sleep(0.1)             # suspension point
    return i

async def main() -> None:
    one = await fetch(1)                              # sequential
    task = asyncio.create_task(fetch(2))              # scheduled now, awaited later
    two = await task

    async with asyncio.TaskGroup() as tg:             # structured concurrency (3.11+)
        tasks = [tg.create_task(fetch(i)) for i in range(5)]
    results = [t.result() for t in tasks]

    many = await asyncio.gather(*(fetch(i) for i in range(5)), return_exceptions=True)

    async with asyncio.timeout(2):                    # raises TimeoutError (3.11+)
        await fetch(3)

    sem = asyncio.Semaphore(10)
    async with sem:
        await fetch(4)

    data = await asyncio.to_thread(blocking_call, "arg")   # run sync code in a thread

asyncio.run(main())`,
    },
  },

  examples: [
    {
      id: "sequential-vs-concurrent",
      title: "Sequential awaits vs concurrent tasks",
      level: "basic",
      language: "python",
      code: `import asyncio
import time

async def brew(name: str, seconds: float) -> str:
    await asyncio.sleep(seconds)
    return name

async def sequential() -> list[str]:
    return [await brew("tea", 1), await brew("coffee", 1)]

async def concurrent() -> list[str]:
    async with asyncio.TaskGroup() as tg:
        tea = tg.create_task(brew("tea", 1))
        coffee = tg.create_task(brew("coffee", 1))
    return [tea.result(), coffee.result()]

for fn in (sequential, concurrent):
    start = time.perf_counter()
    result = asyncio.run(fn())
    print(fn.__name__, result, f"{time.perf_counter() - start:.1f}s")`,
      expectedOutput: `sequential ['tea', 'coffee'] 2.0s
concurrent ['tea', 'coffee'] 1.0s`,
      explanation: "Awaiting a coroutine directly runs it to completion before the next line, so the sequential version takes about 2.0s. Creating Tasks schedules both at once; while one sleeps the loop runs the other, so the concurrent version takes about 1.0s. The TaskGroup waits for both tasks when the block exits, so `.result()` is safe afterwards.",
    },
    {
      id: "timeout-and-cancel",
      title: "Timeouts, cancellation and cleanup",
      level: "intermediate",
      language: "python",
      code: `import asyncio

async def slow_query() -> str:
    try:
        await asyncio.sleep(10)
        return "rows"
    except asyncio.CancelledError:
        print("query cancelled, releasing connection")
        raise                                  # always re-raise

async def main() -> None:
    try:
        async with asyncio.timeout(0.5):
            await slow_query()
    except TimeoutError:
        print("gave up after 0.5s")

asyncio.run(main())`,
      expectedOutput: `query cancelled, releasing connection
gave up after 0.5s`,
      explanation: "When the deadline passes, `asyncio.timeout` cancels the current task, so `CancelledError` is raised at the `await asyncio.sleep(10)` inside `slow_query`. The handler cleans up and re-raises; the timeout context manager then converts the cancellation into a `TimeoutError` at the `async with`. If `slow_query` had swallowed the `CancelledError`, the timeout could not work reliably.",
    },
    {
      id: "semaphore-rate-limit",
      title: "Limiting concurrency with a Semaphore",
      level: "intermediate",
      language: "python",
      code: `import asyncio
import time

sem = asyncio.Semaphore(3)
active = 0
peak = 0

async def call_api(i: int) -> int:
    global active, peak
    async with sem:
        active += 1
        peak = max(peak, active)
        await asyncio.sleep(0.5)       # simulated network latency
        active -= 1
        return i * i

async def main() -> None:
    start = time.perf_counter()
    async with asyncio.TaskGroup() as tg:
        tasks = [tg.create_task(call_api(i)) for i in range(9)]
    print([t.result() for t in tasks])
    print("peak concurrency:", peak)
    print(f"elapsed: {time.perf_counter() - start:.1f}s")

asyncio.run(main())`,
      expectedOutput: `[0, 1, 4, 9, 16, 25, 36, 49, 64]
peak concurrency: 3
elapsed: 1.5s`,
      explanation: "All 9 tasks are created immediately, but only 3 can hold the semaphore at a time, so they run in three waves of 0.5s, about 1.5s in total. The shared `active` counter needs no lock: the code between `await` points never interleaves with other tasks in asyncio. Results are read from the task list, so they are in creation order.",
    },
    {
      id: "queue-and-async-gen",
      title: "Producer/consumer with asyncio.Queue and an async generator",
      level: "advanced",
      language: "python",
      code: `import asyncio
from collections.abc import AsyncIterator

async def pages(total: int) -> AsyncIterator[list[int]]:
    """Simulates a paginated API: yields one page of ids at a time."""
    for start in range(0, total, 3):
        await asyncio.sleep(0.05)
        yield list(range(start, min(start + 3, total)))

async def producer(q: asyncio.Queue[int]) -> None:
    async for page in pages(7):
        for item_id in page:
            await q.put(item_id)          # waits if the queue is full
    q.shutdown()                          # 3.13: consumers get QueueShutDown once drained

async def consumer(name: str, q: asyncio.Queue[int], out: list[int]) -> None:
    while True:
        try:
            item_id = await q.get()
        except asyncio.QueueShutDown:
            return
        await asyncio.sleep(0.01)         # process the item
        out.append(item_id * 100)
        q.task_done()

async def main() -> None:
    q: asyncio.Queue[int] = asyncio.Queue(maxsize=4)
    out: list[int] = []
    async with asyncio.TaskGroup() as tg:
        tg.create_task(producer(q))
        for n in range(2):
            tg.create_task(consumer(f"c{n}", q, out))
    print(sorted(out))

asyncio.run(main())`,
      expectedOutput: `[0, 100, 200, 300, 400, 500, 600]`,
      explanation: "The async generator `pages` hides pagination behind `async for`. The bounded queue gives backpressure between fetching and processing. `Queue.shutdown()` (new in 3.13) lets consumers exit cleanly once the queue is drained: `get()` raises `QueueShutDown` instead of waiting forever. On 3.12 and earlier you would send one sentinel per consumer instead. The output is sorted because two consumers append in interleaved order.",
    },
    {
      id: "httpx-llm-batch",
      title: "Real-world: concurrent HTTP calls with httpx, limits, timeouts and a blocking step",
      level: "real-world",
      language: "python",
      code: `import asyncio
import hashlib
import httpx

MAX_CONCURRENT = 5

def checksum(body: bytes) -> str:
    # CPU-light sync helper; for heavy CPU work use a process pool instead
    return hashlib.sha256(body).hexdigest()[:12]

async def fetch_one(client: httpx.AsyncClient, sem: asyncio.Semaphore, url: str) -> tuple[str, str]:
    async with sem:
        try:
            async with asyncio.timeout(10):
                resp = await client.get(url)
                resp.raise_for_status()
        except (httpx.HTTPError, TimeoutError) as exc:
            return url, f"error: {type(exc).__name__}"
    digest = await asyncio.to_thread(checksum, resp.content)
    return url, digest

async def fetch_all(urls: list[str]) -> dict[str, str]:
    sem = asyncio.Semaphore(MAX_CONCURRENT)
    async with httpx.AsyncClient(follow_redirects=True) as client:   # one pooled client
        async with asyncio.TaskGroup() as tg:
            tasks = [tg.create_task(fetch_one(client, sem, u)) for u in urls]
    return dict(t.result() for t in tasks)

if __name__ == "__main__":
    urls = ["https://docs.python.org/3/", "https://www.python-httpx.org/", "https://nope.invalid/"]
    for url, outcome in asyncio.run(fetch_all(urls)).items():
        print(url, outcome)
# Each line is a URL and a 12-character hex digest, except:
# https://nope.invalid/ error: ConnectError`,
      explanation: "This is the shape of most async I/O batch jobs (scraping, calling an LLM or embedding API for many documents). One `AsyncClient` is shared so connections are pooled and reused; a semaphore respects the provider's concurrency limit; each request has its own deadline; per-item errors are converted into results so one bad URL does not cancel the whole TaskGroup. The synchronous helper runs via `asyncio.to_thread` so it cannot stall the loop. `httpx` is a third-party package (`uv add httpx`); the digests depend on the live pages, so only the error line is deterministic.",
    },
  ],

  internals: `### Coroutines are generators underneath

A coroutine object implements \`send()\` and \`throw()\` like a generator (see module 4). \`await x\` delegates to \`x.__await__()\`, much like \`yield from\`. When the innermost awaitable is a pending \`Future\`, its \`__await__\` *yields the Future itself* all the way up to the Task.

### What a Task does

\`Task.__step()\` calls \`coro.send(None)\`. If the coroutine yields a Future, the Task registers a done-callback on it and returns control to the loop. When the Future completes (for example the selector reports the socket is readable and the transport sets the result), the callback schedules \`__step\` again with \`loop.call_soon\`, and \`send()\` resumes the coroutine with the result. When the coroutine returns, \`StopIteration.value\` becomes the Task's result. \`task.cancel()\` simply arranges for the next step to call \`coro.throw(CancelledError())\`.

### The loop iteration

Each iteration of \`BaseEventLoop._run_once\` computes a timeout from the nearest scheduled timer (\`call_later\`, used by \`asyncio.sleep\`), calls \`selector.select(timeout)\` to collect ready I/O, moves due timers and ready I/O callbacks into the ready queue, and runs every callback currently in it. A callback that runs for 2 seconds delays every timer and socket by 2 seconds, which is exactly why blocking calls are so harmful.

### to_thread

\`asyncio.to_thread\` copies the current \`contextvars\` context and submits the function to the loop's default \`ThreadPoolExecutor\`, wrapping the resulting \`concurrent.futures.Future\` in an asyncio Future so it can be awaited. The GIL rules from the previous lesson still apply inside that thread.`,

  mistakes: [
    {
      title: "Calling a blocking function inside a coroutine",
      explanation: "`time.sleep` and `requests.get` block the only thread, freezing every other task. Use the async equivalent or `asyncio.to_thread`.",
      wrong: { language: "python", code: `async def handler(url):\n    time.sleep(1)\n    return requests.get(url).json()` },
      right: { language: "python", code: `async def handler(client: httpx.AsyncClient, url: str):\n    await asyncio.sleep(1)\n    resp = await client.get(url)\n    return resp.json()` },
    },
    {
      title: "Forgetting to await (or losing the task reference)",
      explanation: "Calling a coroutine function without `await` does nothing except emit a RuntimeWarning. A `create_task` result that is not stored can be garbage-collected, and its exceptions go unnoticed.",
      wrong: { language: "python", code: `async def main():\n    save_audit_log(event)                     # never runs\n    asyncio.create_task(send_email(user))     # reference dropped` },
      right: { language: "python", code: `async def main():\n    await save_audit_log(event)\n    async with asyncio.TaskGroup() as tg:\n        tg.create_task(send_email(user))` },
    },
    {
      title: "Swallowing CancelledError",
      explanation: "Catching `CancelledError` (or a bare `except BaseException`) without re-raising makes the task ignore cancellation, which breaks timeouts, TaskGroups and server shutdown.",
      wrong: { language: "python", code: `try:\n    await stream_tokens()\nexcept asyncio.CancelledError:\n    log.info("stopped")          # swallowed: task keeps going` },
      right: { language: "python", code: `try:\n    await stream_tokens()\nexcept asyncio.CancelledError:\n    log.info("stopped")\n    raise\nfinally:\n    await close_stream()` },
    },
    {
      title: "Unbounded fan-out",
      explanation: "Creating 10,000 tasks that all call an API at once triggers rate limits, exhausts sockets or memory. Bound concurrency with a Semaphore or a fixed pool of queue consumers.",
      wrong: { language: "python", code: `results = await asyncio.gather(*(embed(doc) for doc in docs))   # 10k simultaneous requests` },
      right: { language: "python", code: `sem = asyncio.Semaphore(8)\n\nasync def limited(doc):\n    async with sem:\n        return await embed(doc)\n\nresults = await asyncio.gather(*(limited(d) for d in docs))` },
    },
  ],

  bestPractices: [
    "Call `asyncio.run()` once at the entry point; keep the rest of the program as coroutines.",
    "Use `asyncio.TaskGroup` for concurrent work so no task is orphaned and failures cancel siblings; use `gather(return_exceptions=True)` only when partial failure is acceptable.",
    "Put a deadline on every network call with `asyncio.timeout` (or the client's own timeout) and bound fan-out with a `Semaphore`.",
    "Never block the loop: use async libraries, `asyncio.to_thread` for blocking I/O, and a process pool for CPU-heavy work; enable debug mode in development to catch slow callbacks.",
    "Let `CancelledError` propagate; do cleanup in `finally` or `async with` blocks.",
    "Reuse one `httpx.AsyncClient` (or DB pool) per application rather than creating a client per request.",
  ],

  interview: [
    {
      question: "What is the difference between `await coro()` and `asyncio.create_task(coro())`?",
      answer: "`await coro()` runs the coroutine immediately in the current task and waits for it to finish, so consecutive awaits are sequential. `create_task` wraps it in a Task scheduled on the event loop and returns at once, so it runs concurrently with the caller until you await the Task. You must keep a reference to the Task and eventually await it.",
      level: "intermediate",
    },
    {
      question: "Why is asyncio.TaskGroup preferred over gather?",
      answer: "TaskGroup implements structured concurrency: all tasks are awaited at the end of the block, and if one fails the others are cancelled and all errors are reported together as an ExceptionGroup. With gather's default settings, the first exception propagates but sibling tasks keep running unsupervised, and later errors can be lost.",
      level: "advanced",
    },
    {
      question: "How does cancellation work in asyncio, and why must CancelledError be re-raised?",
      answer: "`task.cancel()` makes the next resumption of the task raise `CancelledError` at its current await. Timeouts, TaskGroups and `asyncio.run` shutdown all rely on that exception unwinding the task. If code catches and swallows it, the task continues running, timeouts do not take effect, and shutdown can hang. It inherits from BaseException so `except Exception` does not catch it by accident.",
      level: "advanced",
    },
    {
      question: "When would you choose asyncio over threads for I/O?",
      answer: "When concurrency is high (thousands of connections), when the ecosystem is async (FastAPI, async DB drivers, httpx), or when you want explicit suspension points that reduce locking. Threads are simpler for a modest number of operations with synchronous libraries. Neither helps CPU-bound pure-Python work; use processes for that.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "async-retry-with-timeout",
      title: "Async retry with per-attempt timeout and backoff",
      difficulty: "medium",
      language: "python",
      prompt: "Write `async def retry(op, *, attempts=3, timeout=1.0, base_delay=0.1)` that awaits `op()` (a zero-argument coroutine function) with a per-attempt timeout. On `TimeoutError` or `ConnectionError` it waits `base_delay * 2**i` seconds and retries; after the last attempt it re-raises the final error. Any other exception propagates immediately. Demonstrate with a fake operation that fails twice with `ConnectionError` and then returns `\"ok\"`.",
      requirements: [
        "Use `async with asyncio.timeout(timeout)` around each attempt",
        "Use `await asyncio.sleep` for backoff (never `time.sleep`)",
        "Only `TimeoutError` and `ConnectionError` are retried",
        "Do not catch `CancelledError`",
      ],
      input: "fake op: fails, fails, then returns \"ok\"",
      expectedOutput: "attempt 1 failed: ConnectionError\nattempt 2 failed: ConnectionError\nok",
      hints: [
        "Loop `for i in range(attempts):` and `return` on success.",
        "Catch `(TimeoutError, ConnectionError) as exc`; if `i == attempts - 1`, `raise`.",
        "Make the fake op a closure or class with a call counter.",
      ],
      checklist: [
        "The demo prints two failure lines then `ok`, taking about 0.3s (0.1 + 0.2 of backoff)",
        "An op that always sleeps 5s raises `TimeoutError` after `attempts` tries",
        "An op that raises `ValueError` is not retried",
        "Cancelling the task running `retry` stops it immediately",
      ],
      solution: `import asyncio


async def retry(op, *, attempts: int = 3, timeout: float = 1.0, base_delay: float = 0.1):
    for i in range(attempts):
        try:
            async with asyncio.timeout(timeout):
                return await op()
        except (TimeoutError, ConnectionError) as exc:
            if i == attempts - 1:
                raise
            print(f"attempt {i + 1} failed: {type(exc).__name__}")
            await asyncio.sleep(base_delay * 2 ** i)


def flaky(failures: int):
    calls = 0

    async def op() -> str:
        nonlocal calls
        calls += 1
        await asyncio.sleep(0.01)
        if calls <= failures:
            raise ConnectionError("connection reset")
        return "ok"

    return op


print(asyncio.run(retry(flaky(2))))
# attempt 1 failed: ConnectionError
# attempt 2 failed: ConnectionError
# ok`,
      explanation: "Each attempt gets its own deadline, and only transient error types are retried, with exponentially growing waits implemented by `asyncio.sleep` so the loop stays free. A bare `raise` on the last attempt preserves the original traceback. `CancelledError` is a `BaseException`, so the `except` clause never catches it, and cancelling the caller interrupts either the attempt or the backoff sleep.",
    },
    {
      kind: "self-check",
      id: "bounded-crawler",
      title: "A bounded concurrent fetcher with a worker pool",
      difficulty: "hard",
      language: "python",
      prompt: "Write `async def process_all(items, handler, workers=4)` that processes every item with `await handler(item)` using exactly `workers` consumer tasks reading from an `asyncio.Queue`, inside a `TaskGroup`. Return a dict mapping item to result, or to `\"error: <ExceptionName>\"` if the handler raised an `Exception`. Show that with a handler sleeping 0.2s, 12 items and 4 workers the run takes about 0.6s.",
      requirements: [
        "Exactly `workers` consumer tasks are created, regardless of the number of items",
        "Per-item exceptions are recorded, not allowed to cancel the group",
        "Consumers exit cleanly when the work is done (Queue.shutdown or sentinels)",
        "No blocking calls are used",
      ],
      input: "12 items, handler sleeps 0.2s and raises ValueError for item 5",
      expectedOutput: "elapsed about 0.6s; result[5] == 'error: ValueError'; 11 successful results",
      hints: [
        "Fill the queue first, then call `q.shutdown()`; consumers stop on `asyncio.QueueShutDown`.",
        "Wrap `await handler(item)` in `try/except Exception as exc` and store the error string.",
        "12 items / 4 workers = 3 rounds x 0.2s.",
      ],
      checklist: [
        "Total time is about 0.6s for 12 items, 4 workers and 0.2s per item",
        "The returned dict has 12 keys and item 5 maps to `'error: ValueError'`",
        "Only 4 consumer tasks are created (verify with a counter or `len(asyncio.all_tasks())`)",
        "The function returns rather than hanging after the last item",
      ],
      solution: `import asyncio
import time


async def process_all(items, handler, workers: int = 4) -> dict:
    q: asyncio.Queue = asyncio.Queue()
    for item in items:
        q.put_nowait(item)
    q.shutdown()                      # existing items can still be read (3.13+)
    results: dict = {}

    async def consumer() -> None:
        while True:
            try:
                item = await q.get()
            except asyncio.QueueShutDown:
                return
            try:
                results[item] = await handler(item)
            except Exception as exc:
                results[item] = f"error: {type(exc).__name__}"
            finally:
                q.task_done()

    async with asyncio.TaskGroup() as tg:
        for _ in range(workers):
            tg.create_task(consumer())
    return results


async def handler(n: int) -> int:
    await asyncio.sleep(0.2)
    if n == 5:
        raise ValueError("bad item")
    return n * 2


start = time.perf_counter()
res = asyncio.run(process_all(range(12), handler))
print(f"{time.perf_counter() - start:.1f}s")              # 0.6s
print(res[5], sum(not isinstance(v, str) for v in res.values()))   # error: ValueError 11`,
      explanation: "A fixed pool of consumers bounds concurrency without a semaphore and without creating one task per item, which scales to millions of items. Calling `shutdown()` after enqueueing lets consumers drain the remaining items and then receive `QueueShutDown`. Catching `Exception` per item keeps one failure from cancelling the TaskGroup, while `CancelledError` still propagates. On Python 3.12 or older, replace `shutdown()` with one `None` sentinel per worker.",
    },
  ],

  quiz: [
    {
      id: "q-coro-not-run",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this print?",
      code: { language: "python", code: `import asyncio\n\nasync def hello():\n    print("hi")\n\nhello()\nprint("done")` },
      options: ["hi then done", "done (plus a RuntimeWarning that the coroutine was never awaited)", "done then hi", "A SyntaxError"],
      answer: 1,
      explanation: "Calling a coroutine function only creates a coroutine object; its body never runs because nothing awaits it. Python warns when the unawaited coroutine is garbage-collected.",
    },
    {
      id: "q-sequential-time",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Roughly how long does `main()` take?",
      code: { language: "python", code: `async def main():\n    await asyncio.sleep(1)\n    await asyncio.sleep(1)\n    await asyncio.gather(asyncio.sleep(1), asyncio.sleep(1))` },
      options: ["1 second", "2 seconds", "3 seconds", "4 seconds"],
      answer: 2,
      explanation: "The first two awaits are sequential (2s); the gather runs its two sleeps concurrently (1s). Total about 3s.",
    },
    {
      id: "q-blocking",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A FastAPI endpoint declared with `async def` calls `requests.get(...)`. Under load, all requests become slow, even health checks. What is the cause?",
      options: ["requests does not support HTTPS", "The blocking call stalls the single event-loop thread, so no other request can progress", "FastAPI limits async endpoints to one request at a time", "The GIL prevents async code from running"],
      answer: 1,
      explanation: "A synchronous network call inside a coroutine blocks the event loop. Use `httpx.AsyncClient`, `asyncio.to_thread`, or declare the endpoint with plain `def` so the framework runs it in a thread pool.",
    },
    {
      id: "q-taskgroup-failure",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Inside `async with asyncio.TaskGroup() as tg:`, one of three tasks raises `ValueError`. What happens? (Select all that apply)",
      options: ["The remaining tasks are cancelled", "The block exits with an ExceptionGroup containing the ValueError", "The other tasks continue running in the background after the block", "A plain ValueError is raised, not a group"],
      answers: [0, 1],
      explanation: "TaskGroup cancels the siblings, waits for them, and raises an `ExceptionGroup` (handle with `except*`). No task outlives the block.",
    },
    {
      id: "q-cancelled-base",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Since Python 3.8, `except Exception:` does not catch `asyncio.CancelledError`.",
      answer: true,
      explanation: "`CancelledError` inherits from `BaseException`, so ordinary error handling does not accidentally swallow cancellation.",
    },
    {
      id: "q-to-thread",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the call that runs the blocking function `parse_pdf(path)` without freezing the event loop: `text = await asyncio.________(parse_pdf, path)`",
      accepted: ["to_thread"],
      explanation: "`asyncio.to_thread` runs the function in the default thread pool and returns an awaitable for its result.",
    },
  ],

  recap: [
    "`async def` creates coroutines; they run only when awaited or wrapped in a Task, and `asyncio.run()` drives the top-level one.",
    "Awaiting sequentially adds up times; Tasks (ideally inside a `TaskGroup`) run concurrently, and failures cancel siblings and surface as an ExceptionGroup.",
    "Use `asyncio.timeout` for deadlines and always let `CancelledError` propagate; clean up in `finally`/`async with`.",
    "Bound concurrency with `Semaphore` or a fixed set of consumers on an `asyncio.Queue`; use async generators with `async for` for streamed data.",
    "Never block the loop: async libraries such as `httpx.AsyncClient`, `asyncio.to_thread` for blocking calls, process pools for CPU work.",
  ],

  flashcards: [
    { id: "fc-coroutine", kind: "definition", front: "What does calling an `async def` function return?", back: "A coroutine object; the body does not run until it is awaited or wrapped in a Task." },
    { id: "fc-taskgroup", kind: "syntax", front: "Run tasks concurrently with structured concurrency", back: "`async with asyncio.TaskGroup() as tg: tg.create_task(coro())`" },
    { id: "fc-timeout", kind: "syntax", front: "Put a 5-second deadline on a block of async code (3.11+)", back: "`async with asyncio.timeout(5): ...` raises `TimeoutError` on expiry." },
    { id: "fc-cancel", kind: "mistake", front: "What breaks if you swallow `CancelledError`?", back: "Timeouts, TaskGroup cancellation and graceful shutdown: the task keeps running. Always re-raise." },
    { id: "fc-blocking", kind: "interview", front: "How do you call a blocking library from async code?", back: "`await asyncio.to_thread(func, *args)` (threads) or `loop.run_in_executor(process_pool, ...)` for CPU-heavy work." },
  ],

  references: [
    { label: "Python docs: asyncio", url: "https://docs.python.org/3/library/asyncio.html" },
    { label: "Python docs: Coroutines and tasks (TaskGroup, timeout, to_thread)", url: "https://docs.python.org/3/library/asyncio-task.html" },
    { label: "Python docs: asyncio queues", url: "https://docs.python.org/3/library/asyncio-queue.html" },
    { label: "Python docs: Developing with asyncio", url: "https://docs.python.org/3/library/asyncio-dev.html" },
    { label: "HTTPX: Async support", url: "https://www.python-httpx.org/async/" },
    { label: "PEP 492: Coroutines with async and await syntax", url: "https://peps.python.org/pep-0492/" },
  ],
};

export default asyncioFundamentals;
