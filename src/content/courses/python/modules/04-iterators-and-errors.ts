import type { Lesson, Module } from "@/types/content";

const iteratorsAndGenerators: Lesson = {
  slug: "iterators-and-generators",
  title: "Iterators, Generators and yield from",
  level: "intermediate",
  minutes: 40,
  summary: "Understand the iterator protocol behind every for loop, write generator functions that produce values lazily, delegate with yield from, and build memory-efficient data pipelines.",
  objectives: [
    "Distinguish iterables from iterators and implement the iterator protocol",
    "Write generator functions and explain how they suspend and resume",
    "Use `yield from` to delegate to sub-generators and receive their return value",
    "Build lazy, composable pipelines that process large data in constant memory",
  ],
  keyConcepts: ["Iterable", "Iterator", "__iter__ / __next__", "StopIteration", "Generator function", "Generator object", "yield from", "Lazy evaluation", "send()"],

  what: `An **iterable** is anything you can loop over: it has an \`__iter__\` method that returns an **iterator**. An **iterator** is an object with a \`__next__\` method that returns the next value or raises \`StopIteration\` when exhausted. Iterators are also iterable (their \`__iter__\` returns themselves).

A **generator function** is any function containing \`yield\`. Calling it does not run the body; it returns a **generator object**, an iterator whose \`__next__\` runs the body until the next \`yield\`, hands out that value and *pauses*, keeping all local variables intact. \`yield from sub\` delegates to another iterable or generator until it is exhausted.`,

  why: `Iteration is everywhere in Python: \`for\` loops, comprehensions, unpacking, \`sum\`, \`dict(...)\`, \`zip\`, file objects, database cursors, HTTP streaming responses. Knowing the protocol lets you make your own objects work with all of them.

Generators solve a practical production problem: **memory**. Reading a 20 GB log file into a list crashes a container; iterating it line by line with a generator pipeline uses a few kilobytes. Generators also express "produce a sequence" logic (pagination, tree traversal, retries, streaming) much more simply than a hand-written iterator class with explicit state.`,

  how: `A \`for x in obj\` loop is roughly:

\`\`\`python
it = iter(obj)            # calls type(obj).__iter__(obj)
while True:
    try:
        x = next(it)      # calls type(it).__next__(it)
    except StopIteration:
        break
    ...body...
\`\`\`

When a generator function is called, CPython creates a generator object holding a **frame** (instruction pointer, local variables, value stack) that is *not* on the call stack. Each \`next()\` pushes that frame, resumes execution after the last \`yield\`, and pops it again at the next \`yield\`. When the function returns, the generator raises \`StopIteration\` (with the return value attached as \`StopIteration.value\`).

\`yield from sub\` loops over \`sub\`, re-yielding every value, forwarding \`send()\`/\`throw()\` calls into it, and evaluates to the sub-generator's **return value**.`,

  subtopics: [
    {
      title: "Iterables vs iterators",
      body: `A **list** is iterable but not an iterator: each \`iter(list)\` creates a fresh iterator, so you can loop over a list many times. A **generator**, file object, \`zip\`, \`map\` or \`enumerate\` object *is* an iterator: it remembers its position and can be consumed only once.

Quick test: \`iter(x) is x\` is \`True\` for iterators. \`range\` is a re-iterable *sequence*, not an iterator.`,
      code: {
        language: "python",
        code: `nums = [10, 20]
it = iter(nums)
print(next(it), next(it))   # 10 20
print(iter(it) is it)       # True: iterators return themselves
r = range(3)
print(iter(r) is r, list(r), list(r))   # False [0, 1, 2] [0, 1, 2]`,
      },
    },
    {
      title: "Generator functions and their lifecycle",
      body: `A generator object moves through states: \`GEN_CREATED\` (nothing ran yet), \`GEN_RUNNING\`, \`GEN_SUSPENDED\` (paused at a \`yield\`) and \`GEN_CLOSED\` (\`inspect.getgeneratorstate\` shows them). Code before the first \`yield\` only runs on the first \`next()\`, so argument validation inside a generator is *deferred*; validate in a regular wrapper function if you need to fail fast.

\`gen.close()\` raises \`GeneratorExit\` inside the generator so \`finally\` blocks run, which is how generators clean up resources when a consumer stops early.`,
    },
    {
      title: "Delegation with yield from",
      body: `\`yield from iterable\` replaces \`for x in iterable: yield x\` and does more: it forwards values sent with \`.send()\` and exceptions thrown with \`.throw()\` to the sub-generator, and returns the sub-generator's \`return\` value. It is ideal for recursive structures (trees, nested lists) and for composing generators.`,
      code: {
        language: "python",
        code: `def flatten(items):
    for item in items:
        if isinstance(item, list):
            yield from flatten(item)
        else:
            yield item

print(list(flatten([1, [2, [3, 4]], 5])))   # [1, 2, 3, 4, 5]`,
      },
    },
    {
      title: "Lazy pipelines and infinite sequences",
      body: `Chain generators so that each stage pulls one item at a time from the previous one: \`parse(filter(read(path)))\`. Nothing happens until the final consumer asks for values, and only one item is in flight. Infinite generators (\`itertools.count()\`, a \`while True\` generator) are safe as long as the consumer stops: use \`itertools.islice\`, \`takewhile\` or a \`break\`.

\`itertools\` (covered in the stdlib lesson) provides optimised C building blocks: \`chain\`, \`islice\`, \`takewhile\`, \`groupby\`, \`batched\` (3.12+).`,
    },
    {
      title: "send(): generators as coroutines (briefly)",
      body: `\`value = yield result\` both produces a value and receives one: \`gen.send(x)\` resumes the generator and makes the \`yield\` expression evaluate to \`x\`. You must "prime" a fresh generator with \`next(gen)\` (or \`send(None)\`) first. This was the foundation of early asyncio coroutines; today, \`async def\` coroutines replace it for concurrency, but \`send\` remains useful for stateful consumers like running averages.`,
      code: {
        language: "python",
        code: `def running_avg():
    total = count = 0
    avg = None
    while True:
        value = yield avg
        total += value
        count += 1
        avg = total / count

ra = running_avg()
next(ra)                                   # prime
print(ra.send(10), ra.send(20), ra.send(60))   # 10.0 15.0 30.0`,
      },
    },
  ],

  syntax: {
    body: "Protocol methods and generator syntax:",
    code: {
      language: "python",
      code: `class Things:
    def __iter__(self):          # makes the object iterable
        yield from self._items   # simplest: make __iter__ a generator

it = iter(obj)       # get an iterator
next(it)             # next value or StopIteration
next(it, default)    # next value or default

def gen(n):
    for i in range(n):
        yield i              # produce a value and pause
    return "done"            # becomes StopIteration.value

def wrapper():
    result = yield from gen(3)   # delegate; result == "done"

squares = (x * x for x in range(10))   # generator expression`,
    },
  },

  examples: [
    {
      id: "gen-pause",
      title: "Watching a generator pause and resume",
      level: "basic",
      language: "python",
      code: `def gen():
    print("start")
    yield 1
    print("middle")
    yield 2
    print("end")

g = gen()
print(type(g).__name__)
print(next(g))
print(next(g))
try:
    next(g)
except StopIteration:
    print("done")`,
      expectedOutput: `generator
start
1
middle
2
end
done`,
      explanation: "Calling `gen()` runs nothing: `start` is only printed on the first `next`. Each `next` runs until the following `yield` and pauses. After the last `yield`, the function body finishes (printing `end`) and the generator raises `StopIteration`.",
    },
    {
      id: "iterable-class",
      title: "Re-iterable class vs one-shot iterator",
      level: "intermediate",
      language: "python",
      code: `class Countdown:
    """Iterable: each loop gets a fresh generator."""
    def __init__(self, start):
        self.start = start
    def __iter__(self):
        n = self.start
        while n > 0:
            yield n
            n -= 1

class CountdownIterator:
    """Iterator: stores its position, so it is single-use."""
    def __init__(self, start):
        self.current = start
    def __iter__(self):
        return self
    def __next__(self):
        if self.current <= 0:
            raise StopIteration
        self.current -= 1
        return self.current + 1

c1 = Countdown(3)
print(list(c1), list(c1))
c2 = CountdownIterator(3)
print(list(c2), list(c2))`,
      expectedOutput: `[3, 2, 1] [3, 2, 1]
[3, 2, 1] []`,
      explanation: "Making `__iter__` a generator method is the simplest way to write a well-behaved iterable: every loop gets a new, independent generator. The explicit iterator class keeps state on itself, so a second pass finds it already exhausted. Collections should be iterables; cursors and streams are iterators.",
    },
    {
      id: "yield-from-return",
      title: "yield from returns the sub-generator's result",
      level: "advanced",
      language: "python",
      code: `def inner():
    yield 1
    yield 2
    return "inner done"

def outer():
    result = yield from inner()
    print("inner returned:", result)
    yield 3

print(list(outer()))`,
      expectedOutput: `inner returned: inner done
[1, 2, 3]`,
      explanation: "`yield from` re-yields 1 and 2, then evaluates to the value of `inner`'s `return` statement (carried by `StopIteration.value`). The print runs while `list()` is still consuming the generator, which is why it appears before the list is printed.",
    },
    {
      id: "infinite-islice",
      title: "Infinite generators with islice",
      level: "intermediate",
      language: "python",
      code: `import itertools
import sys

def naturals():
    n = 1
    while True:
        yield n
        n += 1

odd_squares = (n * n for n in naturals() if n % 2)
print(list(itertools.islice(odd_squares, 4)))

as_list = [n for n in range(100_000)]
as_gen = (n for n in range(100_000))
print(sys.getsizeof(as_list) > 800_000, sys.getsizeof(as_gen) < 300)`,
      expectedOutput: `[1, 9, 25, 49]
True True`,
      explanation: "The pipeline is infinite, but `islice` stops after four items, so only 7 naturals are ever generated. The list of 100,000 ints needs about 800 KB just for its pointer array; the generator object is a couple of hundred bytes regardless of length (exact sizes vary by version, hence the comparisons).",
    },
    {
      id: "csv-pipeline",
      title: "Real-world: a streaming parsing pipeline",
      level: "real-world",
      language: "python",
      code: `def read_lines(source):
    for line in source:            # a file object would stream lines here
        yield line.strip()

def non_blank(lines):
    return (line for line in lines if line and not line.startswith("#"))

def parse(lines):
    for line in lines:
        name, age = line.split(",")
        try:
            yield name, int(age)
        except ValueError:
            print(f"skipping bad row: {line!r}")

raw = ["# exported 2026-12-08", "alice,30", "", "bob,x", "carol,41"]
pipeline = parse(non_blank(read_lines(raw)))
print(dict(pipeline))`,
      expectedOutput: `skipping bad row: 'bob,x'
{'alice': 30, 'carol': 41}`,
      explanation: "Each stage is a generator, so the pipeline processes one line at a time. In production, `read_lines` would iterate an open file (`with open(path, encoding=\"utf-8\") as f`), and the same code handles a 10-line or a 10-million-line file with the same memory. Stages are tiny, individually testable functions.",
    },
  ],

  internals: `### Generator frames

Since 3.11, CPython stores a generator's frame data inline in the generator object. On \`next()\`, the interpreter links that frame into the current thread's frame chain and resumes at the saved instruction offset; at \`yield\` (\`YIELD_VALUE\` opcode) it saves the offset and unlinks it. This is why generators are cheap: no thread, no OS involvement, just a saved frame.

### StopIteration and PEP 479

Since Python 3.7 (PEP 479), a \`StopIteration\` that *escapes* from inside a generator body (for example, an inner \`next(it)\` on an exhausted iterator) is converted into \`RuntimeError: generator raised StopIteration\`. Before that change, such bugs silently ended the generator early. A generator signals completion only by returning.

### yield from

\`yield from\` compiles to \`GET_YIELD_FROM_ITER\` and a \`SEND\` loop. \`SEND\` passes the value from the caller into the sub-iterator (calling \`__next__\` when the value is \`None\`). This delegation machinery is exactly what \`await\` reuses: an \`async def\` coroutine is a close relative of a generator, and \`await x\` behaves like \`yield from x.__await__()\`.

### Closing and cleanup

When a generator object is garbage-collected while suspended, CPython calls \`close()\`, raising \`GeneratorExit\` at the paused \`yield\` so \`finally\` and \`with\` blocks inside it run. Do not \`yield\` inside a \`finally\` that handles \`GeneratorExit\`: the runtime raises \`RuntimeError: generator ignored GeneratorExit\`.`,

  mistakes: [
    {
      title: "Iterating the same iterator twice",
      explanation: "Generators, file objects, `map`, `zip` and `filter` are single-use. The second pass silently produces nothing.",
      wrong: { language: "python", code: `rows = (parse(l) for l in lines)\nvalid = [r for r in rows if r.ok]\ncount = sum(1 for _ in rows)   # 0: already consumed` },
      right: { language: "python", code: `rows = [parse(l) for l in lines]   # materialise when you need two passes\nvalid = [r for r in rows if r.ok]\ncount = len(rows)` },
    },
    {
      title: "Expecting a generator function to validate arguments immediately",
      explanation: "No code in a generator body runs until the first `next()`, so errors appear far from the call site. Split into a normal function that validates and an inner generator.",
      wrong: { language: "python", code: `def chunks(items, size):\n    if size <= 0:\n        raise ValueError("size must be positive")   # raised only when iterated\n    ...yield...` },
      right: { language: "python", code: `def chunks(items, size):\n    if size <= 0:\n        raise ValueError("size must be positive")   # raised at call time\n    return _chunks(items, size)\n\ndef _chunks(items, size):\n    for i in range(0, len(items), size):\n        yield items[i:i + size]` },
    },
    {
      title: "Using a for loop to re-yield instead of yield from",
      explanation: "A manual loop works for plain values but does not forward `send()`/`throw()` or capture the sub-generator's return value.",
      wrong: { language: "python", code: `def walk(node):\n    yield node.value\n    for child in node.children:\n        for v in walk(child):\n            yield v` },
      right: { language: "python", code: `def walk(node):\n    yield node.value\n    for child in node.children:\n        yield from walk(child)` },
    },
  ],

  bestPractices: [
    "Make collection classes iterable by writing `__iter__` as a generator method.",
    "Use generator pipelines for large or streaming data; materialise into a list only when you need random access or multiple passes.",
    "Validate arguments eagerly in a wrapper function rather than inside the generator body.",
    "Use `yield from` for delegation and recursion.",
    "Prefer `itertools` building blocks over hand-written iterator logic.",
  ],

  interview: [
    {
      question: "What is the difference between an iterable and an iterator?",
      answer: "An iterable implements `__iter__` returning a new iterator (lists, dicts, strings, ranges). An iterator implements `__next__` (returning values then raising StopIteration) and an `__iter__` that returns itself. Iterables can be looped over many times; iterators are consumed once.",
      level: "beginner",
    },
    {
      question: "How does a generator work internally?",
      answer: "Calling a generator function creates a generator object holding a suspended frame. `next()` resumes the frame until the next `yield`, which saves the instruction pointer and returns the value. Local state lives in the frame between calls. Returning raises StopIteration with the return value.",
      level: "intermediate",
    },
    {
      question: "What does `yield from` do beyond a for loop?",
      answer: "It forwards `send()` values and `throw()`n exceptions to the sub-generator, handles `close()`, and evaluates to the sub-generator's return value. It was the basis of generator-based coroutines before `async`/`await`.",
      level: "advanced",
    },
    {
      question: "Why would you use a generator instead of returning a list?",
      answer: "Lower memory (one item at a time), faster time-to-first-result, support for infinite or streaming sources, and the ability for consumers to stop early without computing the rest.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "chunked-gen",
      title: "Write a batching generator",
      difficulty: "medium",
      language: "python",
      prompt: "Write `batched(iterable, n)` that yields tuples of up to `n` items from **any** iterable (including generators, so you cannot use `len` or slicing). Raise `ValueError` immediately (at call time) if `n < 1`. (Python 3.12 added `itertools.batched`; implement it yourself.)",
      requirements: ["Works on generators and other one-shot iterators", "The final batch may be shorter", "Validation happens at call time, not on first iteration", "Use `itertools.islice`"],
      input: "list(batched(\"abcdefg\", 3))",
      expectedOutput: "[('a', 'b', 'c'), ('d', 'e', 'f'), ('g',)]",
      hints: [
        "Call `iter(iterable)` once and repeatedly take `tuple(islice(it, n))`.",
        "Stop when the tuple is empty: `while batch := tuple(islice(it, n)):`.",
        "Split into an outer normal function (validation) and an inner generator.",
      ],
      checklist: [
        "`list(batched(\"abcdefg\", 3))` returns `[('a', 'b', 'c'), ('d', 'e', 'f'), ('g',)]`",
        "`list(batched((x for x in range(4)), 2))` returns `[(0, 1), (2, 3)]`",
        "`list(batched([], 3))` returns `[]`",
        "`batched([1], 0)` raises `ValueError` without iterating",
      ],
      solution: `from itertools import islice


def batched(iterable, n):
    if n < 1:
        raise ValueError("n must be at least 1")
    return _batched(iter(iterable), n)


def _batched(it, n):
    while batch := tuple(islice(it, n)):
        yield batch


print(list(batched("abcdefg", 3)))   # [('a', 'b', 'c'), ('d', 'e', 'f'), ('g',)]`,
      explanation: "Taking slices from a *single* iterator advances it, so each `islice` call continues where the previous one stopped. The walrus loop ends when a batch comes back empty. The wrapper function makes validation eager.",
    },
    {
      kind: "self-check",
      id: "tree-walk",
      title: "Walk a file tree with yield from",
      difficulty: "medium",
      language: "python",
      prompt: "Given a nested dict representing folders (`dict` values are sub-folders, `int` values are file sizes), write `walk(tree, prefix=\"\")` that yields `(path, size)` for every file, depth-first in insertion order. Then compute the total size and the largest file using the generator.",
      requirements: ["Recursive generator using `yield from`", "Paths joined with `/`", "Total and max computed by consuming the generator (no intermediate list needed for the total)"],
      input: "tree = {\"src\": {\"app.py\": 120, \"lib\": {\"util.py\": 40}}, \"README.md\": 10}",
      expectedOutput: "[('src/app.py', 120), ('src/lib/util.py', 40), ('README.md', 10)]\n170\n('src/app.py', 120)",
      hints: ["Iterate `tree.items()`; if the value is a dict, `yield from walk(value, path + \"/\")`.", "`max(walk(tree), key=lambda item: item[1])`."],
      checklist: [
        "`list(walk(tree))` returns `[('src/app.py', 120), ('src/lib/util.py', 40), ('README.md', 10)]`",
        "`sum(size for _, size in walk(tree))` returns `170`",
        "`max(walk(tree), key=lambda i: i[1])` returns `('src/app.py', 120)`",
        "An empty tree yields nothing",
      ],
      solution: `def walk(tree, prefix=""):
    for name, value in tree.items():
        path = prefix + name
        if isinstance(value, dict):
            yield from walk(value, path + "/")
        else:
            yield path, value


tree = {"src": {"app.py": 120, "lib": {"util.py": 40}}, "README.md": 10}
print(list(walk(tree)))
print(sum(size for _, size in walk(tree)))        # 170
print(max(walk(tree), key=lambda item: item[1]))  # ('src/app.py', 120)`,
      explanation: "Each recursive call returns a new generator; `yield from` streams its items through the parent. Because `walk` is a function returning fresh generators, it can be called three times for three passes; a single generator object could not.",
    },
  ],

  quiz: [
    {
      id: "q-gen-call",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this print?",
      code: { language: "python", code: `def g():\n    print("running")\n    yield 1\n\nx = g()\nprint("created")` },
      options: ["running, then created", "created", "running", "Nothing"],
      answer: 1,
      explanation: "Calling a generator function only creates the generator object; the body (and its print) runs on the first `next()`.",
    },
    {
      id: "q-iterator-test",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these are iterators (single-use)? (Select all that apply)",
      options: ["`[1, 2, 3]`", "`map(str, [1, 2])`", "`range(5)`", "`(x for x in \"ab\")`", "An open file object"],
      answers: [1, 3, 4],
      explanation: "Lists and ranges are re-iterable iterables. `map` objects, generators and file objects are iterators.",
    },
    {
      id: "q-yield-from-value",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "In `result = yield from sub()`, `result` receives the value of which statement inside `sub`? (one word)",
      accepted: ["return"],
      explanation: "The sub-generator's `return` value is carried by StopIteration.value and becomes the value of the `yield from` expression.",
    },
    {
      id: "q-exhausted",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`lines = open(path)`; `n = sum(1 for _ in lines)`; `first = next(lines, None)`. Why is `first` None?",
      options: ["The file is empty", "The file iterator was consumed by the count", "`next` does not work on files", "`sum` closes the file"],
      answer: 1,
      explanation: "File objects are iterators; counting lines advanced to the end. Re-open the file or `seek(0)`.",
    },
    {
      id: "q-pep479",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "In Python 3.13, if code inside a generator body calls `next()` on an exhausted iterator and does not catch the `StopIteration`, the generator simply ends quietly.",
      answer: false,
      explanation: "Since PEP 479 (3.7), such a StopIteration is converted into `RuntimeError: generator raised StopIteration`, so the bug is visible.",
    },
  ],

  recap: [
    "Iterables produce iterators via `__iter__`; iterators produce values via `__next__` and raise StopIteration.",
    "Generator functions return generator objects that suspend at `yield` and keep local state.",
    "Generators are lazy and single-use; code before the first `yield` runs on the first `next()`.",
    "`yield from` delegates to a sub-iterator, forwards send/throw and returns its return value.",
    "Chained generators form constant-memory pipelines for large or infinite data.",
  ],

  flashcards: [
    { id: "fc-protocol", kind: "definition", front: "Iterator protocol", back: "`__iter__` returns the iterator; `__next__` returns the next value or raises StopIteration." },
    { id: "fc-generator", kind: "concept", front: "What does calling a generator function return?", back: "A generator object (an iterator); the body has not started running." },
    { id: "fc-yieldfrom", kind: "syntax", front: "Recursively flatten with generators", back: "`yield from flatten(child)` inside the loop over children." },
    { id: "fc-twice", kind: "mistake", front: "Why does a second loop over a generator do nothing?", back: "Generators are single-use iterators; materialise to a list or recreate the generator." },
  ],

  references: [
    { label: "Python docs: Iterator types", url: "https://docs.python.org/3/library/stdtypes.html#iterator-types" },
    { label: "Python docs: Generators (expressions reference)", url: "https://docs.python.org/3/reference/expressions.html#yield-expressions" },
    { label: "PEP 380: Syntax for delegating to a subgenerator", url: "https://peps.python.org/pep-0380/" },
    { label: "PEP 479: Change StopIteration handling inside generators", url: "https://peps.python.org/pep-0479/" },
  ],
};

const exceptionsAndContextManagers: Lesson = {
  slug: "exceptions-and-context-managers",
  title: "Exceptions and Context Managers",
  level: "intermediate",
  minutes: 45,
  summary: "Handle errors deliberately with try/except/else/finally, custom exception hierarchies, exception chaining and exception groups, and manage resources reliably with the with statement and contextlib.",
  objectives: [
    "Use try/except/else/finally and explain exactly when each block runs",
    "Design custom exception classes and chain them with `raise ... from`",
    "Choose between EAFP and LBYL styles",
    "Handle multiple concurrent errors with ExceptionGroup and `except*`",
    "Write context managers with classes and with `contextlib.contextmanager`",
  ],
  keyConcepts: ["Exception hierarchy", "try/except/else/finally", "raise from", "Custom exceptions", "EAFP", "ExceptionGroup / except*", "Context manager protocol", "contextlib"],

  what: `An **exception** is an object that represents an error or unusual condition. \`raise\` signals one; it propagates up the call stack until a matching \`except\` clause handles it, or the program terminates with a traceback. All built-in exceptions inherit from \`BaseException\`; the ones you normally catch inherit from **\`Exception\`**.

A **context manager** is an object used with the \`with\` statement that sets something up on entry (\`__enter__\`) and **guarantees** cleanup on exit (\`__exit__\`), whether the block finished normally or raised. Files, locks, database transactions, temporary directories and HTTP sessions are all context managers.`,

  why: `Production code fails constantly: networks time out, files are missing, users send garbage. Good error handling decides *where* each failure is handled, preserves the original cause for debugging, and never leaves resources (connections, file handles, locks) dangling.

Bad error handling is one of the most expensive bug classes: a bare \`except:\` that swallows \`KeyboardInterrupt\`, a \`except Exception: pass\` that hides data corruption, a lost root cause that makes a 3 a.m. incident take hours to diagnose, or a lock that is never released after an error and deadlocks the service.`,

  how: `When \`raise\` executes, Python creates (or uses) an exception object, records the **traceback** (the chain of frames), and unwinds the stack frame by frame. In each frame it checks the active \`try\` blocks' \`except\` clauses in order, using \`isinstance\` against the listed classes. The first match handles it.

For \`try / except / else / finally\`:

- \`try\` runs first.
- \`except\` runs if a matching exception occurred in \`try\`.
- \`else\` runs only if \`try\` raised **nothing** (keep the "success path" there, so its own errors are not caught by the \`except\`).
- \`finally\` **always** runs, even after \`return\`, \`break\` or an unhandled exception.

The \`with\` statement calls \`__enter__\` (its return value goes to the \`as\` target), runs the block, then calls \`__exit__(exc_type, exc, tb)\`. If \`__exit__\` returns a truthy value, the exception is **suppressed**; otherwise it propagates.`,

  subtopics: [
    {
      title: "The exception hierarchy and what to catch",
      body: `\`BaseException\` is the root. \`SystemExit\`, \`KeyboardInterrupt\` and \`GeneratorExit\` inherit from it *directly* so that \`except Exception\` does not catch them. Under \`Exception\` are groups like \`ArithmeticError\` (\`ZeroDivisionError\`), \`LookupError\` (\`KeyError\`, \`IndexError\`), \`OSError\` (\`FileNotFoundError\`, \`PermissionError\`, \`TimeoutError\`), \`ValueError\`, \`TypeError\`.

Catch the **most specific** exception you can actually handle, as close as possible to where you can do something useful. Let everything else propagate to a top-level handler that logs and reports it.`,
    },
    {
      title: "try / except / else / finally",
      body: `Multiple \`except\` clauses are checked in order, so put subclasses first. Group exceptions with a tuple: \`except (KeyError, ValueError) as exc:\`. The \`as\` name is deleted at the end of the \`except\` block (to break a reference cycle via the traceback), so copy it if you need it later.`,
      code: {
        language: "python",
        code: `def parse_age(text):
    try:
        age = int(text)
    except ValueError:
        print(f"not a number: {text!r}")
        return None
    else:
        print("parsed ok")
        return age
    finally:
        print("cleanup")

print(parse_age("42"))   # parsed ok / cleanup / 42
print(parse_age("x"))    # not a number: 'x' / cleanup / None`,
      },
    },
    {
      title: "Custom exceptions and exception chaining",
      body: `Define a base exception per library or domain (\`class PaymentError(Exception)\`) and specific subclasses (\`InsufficientFunds\`, \`CardDeclined\`). Callers can then catch the whole family or one case. Add useful attributes and call \`super().__init__(message)\`.

When translating a low-level error into a domain error, use **\`raise NewError(...) from exc\`**. The original is stored in \`__cause__\` and printed as "The above exception was the direct cause of the following exception". Implicit chaining (raising inside an \`except\`) sets \`__context__\` instead ("During handling of the above exception, another exception occurred"). \`raise ... from None\` hides the context when it is pure noise. Since 3.11, \`exc.add_note("...")\` attaches extra context lines to a traceback.`,
    },
    {
      title: "EAFP vs LBYL",
      body: `**LBYL** ("look before you leap") checks first: \`if key in d: value = d[key]\`. **EAFP** ("easier to ask forgiveness than permission") tries and handles failure: \`try: value = d[key] except KeyError: ...\`. Python favours EAFP because it avoids race conditions (a file can be deleted between \`os.path.exists()\` and \`open()\`) and duplicate lookups. Use LBYL when failure is common and cheap to detect, or when the "try" would have side effects.`,
    },
    {
      title: "ExceptionGroup and except* (3.11+)",
      body: `Concurrent code can fail in several ways at once (e.g. three of ten tasks in an \`asyncio.TaskGroup\`). An **\`ExceptionGroup\`** bundles multiple exceptions. \`except* ValueError\` handles the \`ValueError\`s in the group while letting the others continue to propagate; several \`except*\` clauses can each run for the same group. Validation code can also raise a group to report all problems at once.`,
      code: {
        language: "python",
        code: `errors = [ValueError("name is required"), ValueError("age must be >= 0"), KeyError("email")]
try:
    raise ExceptionGroup("invalid user", errors)
except* ValueError as group:
    for e in group.exceptions:
        print("value problem:", e)
except* KeyError as group:
    print("missing keys:", [e.args[0] for e in group.exceptions])
# value problem: name is required
# value problem: age must be >= 0
# missing keys: ['email']`,
      },
    },
    {
      title: "Context managers and contextlib",
      body: `Write one as a class with \`__enter__\`/\`__exit__\`, or more concisely with \`@contextlib.contextmanager\`: code before \`yield\` is setup, the yielded value is the \`as\` target, and code in \`finally\` after the \`yield\` is cleanup. Other helpers: \`contextlib.suppress(FileNotFoundError)\` ignores specific errors, \`ExitStack\` manages a dynamic number of context managers, \`closing()\` calls \`.close()\`, and \`nullcontext()\` is a do-nothing stand-in. Async code uses \`async with\` and \`@asynccontextmanager\`.`,
    },
  ],

  syntax: {
    body: "The full forms:",
    code: {
      language: "python",
      code: `try:
    risky()
except (TimeoutError, ConnectionError) as exc:
    handle(exc)
except ValueError:
    raise                      # re-raise the current exception unchanged
else:
    on_success()
finally:
    always_cleanup()

class AppError(Exception):
    """Base class for this application's errors."""

raise AppError("bad config") from original_exc

with open(path, encoding="utf-8") as f, lock:
    ...

from contextlib import contextmanager

@contextmanager
def managed():
    resource = acquire()
    try:
        yield resource
    finally:
        release(resource)`,
    },
  },

  examples: [
    {
      id: "custom-exception",
      title: "A custom exception with useful attributes",
      level: "basic",
      language: "python",
      code: `class PaymentError(Exception):
    """Base class for payment failures."""

class InsufficientFunds(PaymentError):
    def __init__(self, balance: int, amount: int):
        super().__init__(f"balance {balance} < {amount}")
        self.balance = balance
        self.amount = amount

def withdraw(balance: int, amount: int) -> int:
    if amount > balance:
        raise InsufficientFunds(balance, amount)
    return balance - amount

try:
    withdraw(10, 25)
except PaymentError as exc:
    print(type(exc).__name__, exc, "short by", exc.amount - exc.balance)`,
      expectedOutput: `InsufficientFunds balance 10 < 25 short by 15`,
      explanation: "Catching the base class `PaymentError` handles every payment failure, while the specific subclass carries structured data (`balance`, `amount`) that calling code can use without parsing the message.",
    },
    {
      id: "raise-from",
      title: "Translating errors with raise ... from",
      level: "intermediate",
      language: "python",
      code: `class ConfigError(Exception):
    pass

def load_port(config: dict) -> int:
    try:
        return int(config["port"])
    except (KeyError, ValueError) as exc:
        raise ConfigError(f"invalid port in {config!r}") from exc

try:
    load_port({"port": "eighty"})
except ConfigError as exc:
    print(exc)
    print("cause:", repr(exc.__cause__))`,
      expectedOutput: `invalid port in {'port': 'eighty'}
cause: ValueError("invalid literal for int() with base 10: 'eighty'")`,
      explanation: "Callers only need to know about `ConfigError`, but the original `ValueError` is preserved in `__cause__` and would be printed above the ConfigError in an unhandled traceback. This is how libraries hide implementation details without losing debugging information.",
    },
    {
      id: "context-manager-class",
      title: "A context manager class: setup and guaranteed teardown",
      level: "intermediate",
      language: "python",
      code: `class Section:
    def __init__(self, name):
        self.name = name
    def __enter__(self):
        print("enter", self.name)
        return self
    def __exit__(self, exc_type, exc, tb):
        print("exit", self.name, exc_type.__name__ if exc_type else None)
        return False          # do not suppress exceptions

with Section("a"):
    print("body")

try:
    with Section("b"):
        1 / 0
except ZeroDivisionError:
    print("propagated")`,
      expectedOutput: `enter a
body
exit a None
enter b
exit b ZeroDivisionError
propagated`,
      explanation: "`__exit__` runs in both cases. It receives the exception details when the block failed, and because it returns `False` the exception continues to propagate. Returning `True` would swallow it, which is rarely what you want.",
    },
    {
      id: "contextmanager-decorator",
      title: "contextmanager, suppress and ExitStack",
      level: "advanced",
      language: "python",
      code: `from contextlib import ExitStack, contextmanager, suppress
import os

@contextmanager
def tag(name):
    print(f"<{name}>")
    try:
        yield name.upper()
    finally:
        print(f"</{name}>")

with tag("p") as value:
    print("content", value)

with suppress(FileNotFoundError):
    os.remove("definitely-missing-file.tmp")
print("still running")

with ExitStack() as stack:
    for name in ["ul", "li"]:
        stack.enter_context(tag(name))
    print("both open")`,
      expectedOutput: `<p>
content P
</p>
still running
<ul>
<li>
both open
</li>
</ul>`,
      explanation: "The generator-based context manager runs up to `yield` on entry and the `finally` on exit. `suppress` ignores only the named exception type. `ExitStack` enters a variable number of context managers and exits them in reverse order (LIFO), just like nested `with` statements would.",
    },
    {
      id: "transaction-real-world",
      title: "Real-world: a database transaction helper",
      level: "real-world",
      language: "python",
      code: `import sqlite3
from contextlib import contextmanager

@contextmanager
def transaction(conn: sqlite3.Connection):
    try:
        yield conn
    except Exception:
        conn.rollback()
        raise
    else:
        conn.commit()

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE accounts (name TEXT PRIMARY KEY, balance INTEGER CHECK (balance >= 0))")
conn.executemany("INSERT INTO accounts VALUES (?, ?)", [("ada", 100), ("bob", 20)])
conn.commit()

def transfer(src: str, dst: str, amount: int) -> None:
    with transaction(conn):
        conn.execute("UPDATE accounts SET balance = balance + ? WHERE name = ?", (amount, dst))
        conn.execute("UPDATE accounts SET balance = balance - ? WHERE name = ?", (amount, src))

transfer("ada", "bob", 30)
try:
    transfer("bob", "ada", 500)
except sqlite3.IntegrityError as exc:
    print("rejected:", exc)
print(conn.execute("SELECT name, balance FROM accounts ORDER BY name").fetchall())`,
      expectedOutput: `rejected: CHECK constraint failed: balance >= 0
[('ada', 70), ('bob', 50)]`,
      explanation: "The second transfer credits ada first, then fails the CHECK constraint when debiting bob. The context manager rolls back, so ada's credit is undone and balances stay consistent; then it re-raises so the caller knows. Commit happens only in `else`, i.e. when the block raised nothing. (`sqlite3.Connection` is itself a context manager with the same commit/rollback semantics; writing it yourself shows the pattern used for any resource.)",
    },
  ],

  internals: `### Zero-cost exceptions (3.11+)

Before 3.11, entering a \`try\` block pushed a block onto a per-frame stack (\`SETUP_FINALLY\`). Since 3.11, CPython uses an **exception table** stored in the code object (\`co_exceptiontable\`) that maps instruction ranges to handlers. Entering \`try\` costs nothing at run time; the table is consulted only when an exception is actually raised. Raising and catching is still relatively expensive (allocation of the exception and traceback objects), so do not use exceptions for hot-path control flow where a cheap check works.

### Tracebacks

Each frame the exception passes through adds a traceback entry (\`tb_frame\`, \`tb_lineno\`). Since 3.11, tracebacks include fine-grained **position information** (\`^^^^\` markers under the exact sub-expression that failed), and 3.13 colours tracebacks in the terminal.

### The with statement

\`with cm as x:\` compiles to: evaluate \`cm\`, look up \`type(cm).__enter__\` and \`__exit__\` (on the *type*, not the instance), call \`__enter__\`, bind \`x\`, run the block inside an exception-table-protected region, then call \`__exit__(None, None, None)\` on success or \`__exit__(type, value, tb)\` on error, re-raising unless it returns truthy. \`@contextmanager\` wraps a generator in a \`_GeneratorContextManager\` whose \`__exit__\` calls \`gen.throw(exc)\` so that the exception appears at the \`yield\`.`,

  mistakes: [
    {
      title: "Bare except or catching Exception and passing",
      explanation: "A bare `except:` catches `KeyboardInterrupt` and `SystemExit` too, so Ctrl+C stops working. `except Exception: pass` hides bugs. Catch specific exceptions and log what you cannot handle.",
      wrong: { language: "python", code: `try:\n    process(order)\nexcept:\n    pass` },
      right: { language: "python", code: `try:\n    process(order)\nexcept PaymentError as exc:\n    logger.warning("payment failed for %s: %s", order.id, exc)\n    mark_for_retry(order)` },
    },
    {
      title: "Losing the original cause",
      explanation: "Raising a new exception without `from` (or with `from None`) when the cause matters makes debugging much harder.",
      wrong: { language: "python", code: `except KeyError:\n    raise ConfigError("missing setting") from None   # cause hidden` },
      right: { language: "python", code: `except KeyError as exc:\n    raise ConfigError("missing setting") from exc` },
    },
    {
      title: "Too much code inside try",
      explanation: "A large try block catches errors from lines you did not intend to protect, masking bugs. Keep `try` minimal and move the success path to `else`.",
      wrong: { language: "python", code: `try:\n    data = json.loads(text)\n    total = sum(item["price"] for item in data)   # KeyError here is also 'invalid JSON'\nexcept (ValueError, KeyError):\n    total = 0` },
      right: { language: "python", code: `try:\n    data = json.loads(text)\nexcept json.JSONDecodeError as exc:\n    raise BadPayload("invalid JSON") from exc\nelse:\n    total = sum(item["price"] for item in data)` },
    },
    {
      title: "Managing resources without with",
      explanation: "If an exception occurs between `open` and `close`, the file stays open until garbage collection (and on other implementations possibly much longer).",
      wrong: { language: "python", code: `f = open("report.txt", "w", encoding="utf-8")\nf.write(render())   # if render() raises, f is never closed\nf.close()` },
      right: { language: "python", code: `with open("report.txt", "w", encoding="utf-8") as f:\n    f.write(render())` },
    },
  ],

  bestPractices: [
    "Catch the narrowest exception type you can handle; let others propagate to a central handler that logs with the traceback.",
    "Define a base exception per package and specific subclasses with structured attributes.",
    "Use `raise ... from exc` when translating exceptions across layers.",
    "Use `with` for every resource that needs cleanup; write context managers for your own resources.",
    "Keep `try` blocks small and put the success path in `else`.",
  ],

  interview: [
    {
      question: "Explain the order of execution of try/except/else/finally.",
      answer: "`try` runs; if it raises a matching exception, that `except` runs; if it raises nothing, `else` runs; `finally` runs last in all cases, even after `return` or an unhandled exception. A `return` in `finally` overrides other returns and swallows exceptions, so avoid it (3.14 warns about it).",
      level: "beginner",
    },
    {
      question: "What is the difference between `__cause__` and `__context__`?",
      answer: "`__cause__` is set by explicit chaining (`raise X from Y`) and shown as 'the direct cause'. `__context__` is set automatically when an exception is raised while handling another, shown as 'during handling of the above exception'. `from None` sets `__suppress_context__` to hide the context.",
      level: "intermediate",
    },
    {
      question: "Why does Python prefer EAFP?",
      answer: "It avoids race conditions between the check and the action (time-of-check to time-of-use), avoids duplicate work (checking and then doing the same lookup), and keeps the happy path uncluttered. Exceptions are cheap to set up in modern CPython (zero-cost try).",
      level: "intermediate",
    },
    {
      question: "How do you write a context manager, and what does `__exit__` returning True do?",
      answer: "Implement `__enter__` and `__exit__(exc_type, exc, tb)` on a class, or decorate a generator with `@contextlib.contextmanager` (setup, `yield`, cleanup in `finally`). If `__exit__` returns a truthy value, the exception raised in the block is suppressed.",
      level: "intermediate",
    },
    {
      question: "What are exception groups for?",
      answer: "Representing several unrelated exceptions raised together, typically by concurrent tasks (asyncio.TaskGroup) or by validation that collects all errors. `except*` lets each clause handle the matching subset while the rest continue propagating.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "safe-divide-report",
      title: "Robust parsing with precise handlers",
      difficulty: "medium",
      language: "python",
      prompt: "Write `parse_ratio(text: str) -> float` that parses strings like `\"3/4\"`. Raise a custom `RatioError` (subclass of `ValueError`) chained from the original exception for: a missing `/` , non-numeric parts, and a zero denominator. Return the float otherwise.",
      requirements: ["Define `RatioError(ValueError)`", "Use `raise RatioError(...) from exc` for conversion and division errors", "Keep each `try` block minimal", "Messages include the offending input with `!r`"],
      input: "parse_ratio(\"3/4\")",
      expectedOutput: "0.75",
      hints: [
        "`numerator, denominator = text.split(\"/\")` raises ValueError when the count is wrong.",
        "Catch `ZeroDivisionError` separately so the message can be specific.",
      ],
      checklist: [
        "`parse_ratio(\"3/4\")` returns `0.75`",
        "`parse_ratio(\"3\")` raises `RatioError` whose `__cause__` is a `ValueError`",
        "`parse_ratio(\"a/2\")` raises `RatioError` with message containing `'a/2'`",
        "`parse_ratio(\"1/0\")` raises `RatioError` whose `__cause__` is a `ZeroDivisionError`",
        "`except ValueError` in calling code also catches `RatioError`",
      ],
      solution: `class RatioError(ValueError):
    """Raised when a ratio string cannot be parsed."""


def parse_ratio(text: str) -> float:
    try:
        num_text, den_text = text.split("/")
        num, den = float(num_text), float(den_text)
    except ValueError as exc:
        raise RatioError(f"not a valid ratio: {text!r}") from exc
    try:
        return num / den
    except ZeroDivisionError as exc:
        raise RatioError(f"zero denominator in {text!r}") from exc


print(parse_ratio("3/4"))   # 0.75
for bad in ["3", "a/2", "1/0"]:
    try:
        parse_ratio(bad)
    except RatioError as exc:
        print(exc, "<-", type(exc.__cause__).__name__)
# not a valid ratio: '3' <- ValueError
# not a valid ratio: 'a/2' <- ValueError
# zero denominator in '1/0' <- ZeroDivisionError`,
      explanation: "Subclassing `ValueError` lets existing callers keep catching `ValueError`, while new callers can be specific. Unpacking the split result into two names raises `ValueError` for both too few and too many parts, so one handler covers both. Chaining preserves the precise root cause.",
    },
    {
      kind: "self-check",
      id: "timer-cm",
      title: "Write a timing context manager both ways",
      difficulty: "medium",
      language: "python",
      prompt: "Implement a `timer(label)` context manager twice: once as a class and once with `@contextmanager`. On exit it prints `\"<label>: <ms> ms\"` (rounded to whole milliseconds) even when the block raises, and it must not suppress exceptions. The `as` target should be an object whose `.elapsed` attribute holds seconds after the block.",
      requirements: ["Use `time.perf_counter()`", "Print in `finally`/`__exit__` so failures are timed too", "Return a falsy value from `__exit__`", "The yielded/returned object exposes `.elapsed`"],
      input: "with timer(\"sleep\") as t: time.sleep(0.05)",
      expectedOutput: "sleep: 50 ms   (approximately; exact value varies)",
      hints: [
        "Class version: store `self.start` in `__enter__`, compute `self.elapsed` in `__exit__`, return `self` from `__enter__`.",
        "Generator version: create a small object (e.g. `types.SimpleNamespace(elapsed=0.0)`), yield it, and set `elapsed` in `finally`.",
      ],
      checklist: [
        "`with timer(\"x\") as t: pass` prints `x: 0 ms` and `t.elapsed` is a small float",
        "A block that raises `ValueError` still prints the timing line, and the ValueError propagates",
        "`__exit__` returns `False` (or `None`)",
        "Both versions produce the same output format",
      ],
      solution: `import time
from contextlib import contextmanager
from types import SimpleNamespace


class Timer:
    def __init__(self, label):
        self.label = label
        self.elapsed = 0.0

    def __enter__(self):
        self.start = time.perf_counter()
        return self

    def __exit__(self, exc_type, exc, tb):
        self.elapsed = time.perf_counter() - self.start
        print(f"{self.label}: {self.elapsed * 1000:.0f} ms")
        return False


@contextmanager
def timer(label):
    result = SimpleNamespace(elapsed=0.0)
    start = time.perf_counter()
    try:
        yield result
    finally:
        result.elapsed = time.perf_counter() - start
        print(f"{label}: {result.elapsed * 1000:.0f} ms")


with timer("sleep") as t:
    time.sleep(0.05)       # prints about "sleep: 50 ms"
print(t.elapsed > 0.04)    # True`,
      explanation: "Both versions put the measurement in code that always runs (`__exit__` / `finally`). Neither suppresses exceptions: `__exit__` returns False, and the generator version re-raises automatically because the exception is thrown into it at `yield` and not caught. `perf_counter` is monotonic, unlike `time.time()`, which can jump when the system clock is adjusted.",
    },
  ],

  quiz: [
    {
      id: "q-else-finally",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "python", code: `def f():\n    try:\n        return "try"\n    finally:\n        print("finally")\n\nprint(f())` },
      options: ["try", "finally then try", "try then finally", "finally"],
      answer: 1,
      explanation: "`finally` runs before the function actually returns, so `finally` is printed first, then the returned value `try` is printed by the caller.",
    },
    {
      id: "q-except-order",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why does the `FileNotFoundError` handler never run?",
      code: { language: "python", code: `try:\n    open("missing.txt")\nexcept OSError:\n    print("os error")\nexcept FileNotFoundError:\n    print("not found")` },
      options: ["FileNotFoundError is not raised by open", "OSError is checked first and FileNotFoundError is a subclass of it", "Only one except clause is allowed", "It needs `as exc`"],
      answer: 1,
      explanation: "Clauses are tried in order with isinstance; the broader `OSError` matches first. Put specific subclasses before their parents.",
    },
    {
      id: "q-kbint",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`except Exception:` catches `KeyboardInterrupt`.",
      answer: false,
      explanation: "`KeyboardInterrupt` and `SystemExit` inherit from `BaseException` directly, precisely so that `except Exception` does not catch them.",
    },
    {
      id: "q-suppress",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete: `with contextlib.________(FileNotFoundError): os.remove(path)` ignores a missing file.",
      accepted: ["suppress"],
      explanation: "`contextlib.suppress(*exceptions)` suppresses the listed exception types raised in the block.",
    },
    {
      id: "q-exit-true",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What happens if a context manager's `__exit__` returns `True` after the block raised `ValueError`?",
      options: ["The ValueError propagates", "The ValueError is suppressed and execution continues after the with block", "A RuntimeError is raised", "The block is retried"],
      answer: 1,
      explanation: "A truthy return value from `__exit__` tells Python the exception was handled.",
    },
    {
      id: "q-except-star",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "An `ExceptionGroup` contains a `ValueError` and a `TypeError`. The code has `except* ValueError:` and `except* TypeError:` clauses. Which run? (Select all that apply)",
      options: ["The ValueError clause", "The TypeError clause", "Only the first matching clause", "Neither; ExceptionGroup must be caught by name"],
      answers: [0, 1],
      explanation: "Unlike plain `except`, each `except*` clause handles its matching subset of the group, so both run.",
    },
  ],

  recap: [
    "Exceptions propagate up the stack until a matching `except`; catch specific types where you can handle them.",
    "`else` runs on success, `finally` always runs; keep `try` blocks small.",
    "Create domain exception hierarchies and chain with `raise ... from exc`.",
    "Python prefers EAFP: try the operation and handle the specific failure.",
    "ExceptionGroup + `except*` handle multiple simultaneous errors (3.11+).",
    "`with` guarantees cleanup via `__enter__`/`__exit__`; `@contextmanager`, `suppress` and `ExitStack` simplify writing and combining them.",
  ],

  flashcards: [
    { id: "fc-else", kind: "concept", front: "When does the `else` of a try statement run?", back: "Only when the `try` block raised no exception." },
    { id: "fc-from", kind: "syntax", front: "Translate an exception and keep its cause", back: "`raise DomainError(\"...\") from exc`" },
    { id: "fc-bare", kind: "mistake", front: "What is wrong with a bare `except:`?", back: "It also catches KeyboardInterrupt/SystemExit and hides bugs. Catch specific exceptions." },
    { id: "fc-cm", kind: "definition", front: "Context manager protocol", back: "`__enter__()` (value bound by `as`) and `__exit__(exc_type, exc, tb)` (truthy return suppresses)." },
    { id: "fc-eafp", kind: "interview", front: "EAFP", back: "Easier to Ask Forgiveness than Permission: try the operation and catch the failure instead of checking first." },
  ],

  references: [
    { label: "Python tutorial: Errors and exceptions", url: "https://docs.python.org/3/tutorial/errors.html" },
    { label: "Python docs: Built-in exceptions (hierarchy)", url: "https://docs.python.org/3/library/exceptions.html#exception-hierarchy" },
    { label: "Python docs: contextlib", url: "https://docs.python.org/3/library/contextlib.html" },
    { label: "PEP 654: Exception groups and except*", url: "https://peps.python.org/pep-0654/" },
    { label: "PEP 343: The with statement", url: "https://peps.python.org/pep-0343/" },
  ],
};

const iteratorsAndErrors: Module = {
  slug: "iterators-and-errors",
  title: "Iterators, Generators, Exceptions and Context Managers",
  level: "intermediate",
  introduction: `This module covers two protocols that make Python code both elegant and robust. The iterator protocol (and generators built on it) lets you process data lazily in constant memory. The exception and context-manager protocols let you handle failures deliberately and release resources reliably. Together they are the backbone of idiomatic production Python.`,
  objectives: [
    "Implement and consume iterables, iterators and generators",
    "Build lazy, composable data pipelines with generators and `yield from`",
    "Design exception hierarchies and handle errors precisely, including exception groups",
    "Manage resources with `with`, custom context managers and contextlib",
  ],
  lessons: [iteratorsAndGenerators, exceptionsAndContextManagers],
  quiz: [
    {
      id: "m4-lazy",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A script loads a 15 GB CSV with `rows = f.readlines()` and is killed by the OOM killer. What is the idiomatic fix?",
      options: ["Increase swap", "Iterate the file object line by line through generator stages", "Use a tuple instead of a list", "Call `gc.collect()` after reading"],
      answer: 1,
      explanation: "File objects are iterators over lines; generator pipelines keep only the current line in memory.",
    },
    {
      id: "m4-gen-once",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A generator object can be iterated multiple times from the beginning.",
      answer: false,
      explanation: "Generators are single-use iterators. Call the generator function again for a new one.",
    },
    {
      id: "m4-finally",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which block is the right place to release a lock acquired before `try`?",
      options: ["`except`", "`else`", "`finally`", "After the try statement"],
      answer: 2,
      explanation: "`finally` runs whether or not an exception occurred (or better: use `with lock:`).",
    },
    {
      id: "m4-chain",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your repository layer catches `psycopg.OperationalError` and raises `RepositoryUnavailable`. How should it raise to keep debugging information?",
      options: ["`raise RepositoryUnavailable()`", "`raise RepositoryUnavailable() from exc`", "`raise RepositoryUnavailable() from None`", "`return RepositoryUnavailable()`"],
      answer: 1,
      explanation: "`from exc` records the original error as `__cause__` and prints it in tracebacks.",
    },
    {
      id: "m4-yield-from",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is `list(g())`?",
      code: { language: "python", code: `def g():\n    yield from range(2)\n    yield from "ab"` },
      options: ["[0, 1, 'a', 'b']", "[range(2), 'ab']", "[0, 1, 'ab']", "TypeError"],
      answer: 0,
      explanation: "`yield from` works with any iterable, re-yielding each element.",
    },
  ],
  assignment: {
    title: "A resilient log-processing tool",
    brief: "Write `logstats.py` that streams a large access log, parses each line, skips and counts malformed lines, and prints per-status counts and the slowest endpoints. It must handle huge files in constant memory and fail gracefully on unreadable input.",
    requirements: [
      "A generator pipeline: read lines → filter blanks/comments → parse → aggregate",
      "Malformed lines raise a custom `ParseError` inside the parser, which the pipeline catches, counts and skips",
      "File access uses `with open(..., encoding=\"utf-8\")`; a missing file results in a clear message and exit code 1",
      "A `@contextmanager` named `timed(label)` reports the total processing time",
      "At least one `yield from`",
    ],
    acceptanceCriteria: [
      "Peak memory does not grow with file size (verify with a 1-million-line generated file)",
      "The summary prints valid and malformed line counts that add up to the total",
      "`ParseError` is chained (`from exc`) from the underlying ValueError",
      "Ctrl+C stops the program (no bare `except:`)",
    ],
    stretchGoals: ["Collect validation errors for one line into an ExceptionGroup and report them with `except*`", "Accept multiple files and use `ExitStack` to open them"],
  },
  summary: [
    "`for` loops use the iterator protocol: `iter()` then `next()` until StopIteration.",
    "Generators are lazy, single-use iterators with suspended frames; `yield from` delegates.",
    "Handle specific exceptions, keep `try` small, use `else`/`finally`, and chain with `from`.",
    "Context managers guarantee cleanup; contextlib makes them easy to write and compose.",
  ],
};

export default iteratorsAndErrors;
