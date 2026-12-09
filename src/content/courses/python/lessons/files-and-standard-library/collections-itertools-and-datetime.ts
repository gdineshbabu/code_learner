import type { Lesson } from "@/types/content";

const collectionsItertoolsAndDatetime: Lesson = {
  slug: "collections-itertools-and-datetime",
  title: "The Standard Library Toolbox: collections, itertools, functools, heapq and datetime",
  level: "intermediate",
  minutes: 50,
  summary: "Replace hand-written loops and data structures with battle-tested standard-library tools: Counter, defaultdict, deque, namedtuple and ChainMap; itertools and functools for composable iteration; heapq and bisect for ordered data; and timezone-aware datetimes with zoneinfo.",
  objectives: [
    "Pick the right container from `collections` (Counter, defaultdict, deque, namedtuple, ChainMap) for a task",
    "Compose lazy pipelines with `itertools` (chain, groupby, batched, pairwise, accumulate, product)",
    "Use `functools.partial`, `reduce` and `lru_cache` appropriately",
    "Maintain priority queues and sorted lists with `heapq` and `bisect`",
    "Handle dates and times correctly with aware datetimes, UTC storage and `zoneinfo`",
  ],
  keyConcepts: ["Counter", "defaultdict", "deque", "namedtuple vs dataclass", "ChainMap", "itertools", "groupby needs sorted input", "batched / pairwise", "functools.partial / reduce / lru_cache", "heapq", "bisect", "Aware vs naive datetime", "zoneinfo", "timedelta"],

  what: `Python is often described as "batteries included". Beyond the built-in types from module 02, the standard library ships specialised, C-accelerated building blocks:

- **\`collections\`**: \`Counter\` (multiset/counting), \`defaultdict\` (dict with automatic default values), \`deque\` (fast double-ended queue), \`namedtuple\` (lightweight immutable records), \`ChainMap\` (layered lookups).
- **\`itertools\`**: lazy iterator algebra such as \`chain\`, \`groupby\`, \`batched\`, \`pairwise\`, \`accumulate\`, \`product\`, \`islice\`.
- **\`functools\`**: higher-order helpers such as \`partial\`, \`reduce\`, \`lru_cache\`/\`cache\`.
- **\`heapq\`** and **\`bisect\`**: priority queues and binary search over plain lists.
- **\`datetime\`** and **\`zoneinfo\`**: dates, times, durations and IANA time zones.`,

  why: `Hand-rolled versions of these tools are a classic source of slow or wrong code: counting with nested \`if key in d\` checks, using \`list.pop(0)\` as a queue (O(n) per pop), sorting a whole list every time you insert, grouping rows with fragile index juggling, or storing local times without a zone so that every daylight-saving change corrupts reports and schedules.

The standard-library versions are tested by millions of programs, implemented in C where it matters, and instantly recognisable to other Python developers, so code that uses them is shorter, faster and easier to review.`,

  how: `Most of these tools build on protocols you already know. \`Counter\` and \`defaultdict\` are **dict subclasses**: \`defaultdict\` overrides \`__missing__\`, which \`dict.__getitem__\` calls when a key is absent. \`deque\` is a doubly linked list of fixed-size blocks, giving O(1) appends and pops at both ends. \`itertools\` functions take iterables and return **iterators** that compute values on demand (module 04), so pipelines run in constant memory.

\`heapq\` treats an ordinary list as a binary min-heap (the parent at index \`k\` is never larger than children at \`2k+1\` and \`2k+2\`). \`bisect\` performs binary search on an already sorted list.

A \`datetime\` is a naive wall-clock value unless it carries a \`tzinfo\`. \`zoneinfo.ZoneInfo("Europe/Berlin")\` loads rules from the system's IANA time-zone database (or the \`tzdata\` package) and computes the UTC offset for each instant, including daylight-saving transitions.`,

  subtopics: [
    {
      title: "Counter, defaultdict and deque",
      body: `\`Counter(iterable)\` counts hashable items; \`most_common(n)\` returns the top \`n\`, missing keys read as \`0\`, and counters support \`+\`, \`-\` (drops non-positive counts), \`&\` and \`|\`. \`defaultdict(list)\` creates an empty list the first time a key is accessed, perfect for grouping; \`defaultdict(int)\` for counting when you need a plain mapping.

\`deque\` provides O(1) \`append\`/\`appendleft\`/\`pop\`/\`popleft\`. Use it for queues (BFS, work queues) instead of \`list.pop(0)\`, which shifts every element. \`deque(maxlen=n)\` keeps only the last \`n\` items, the idiomatic "tail" or sliding history buffer.`,
      code: {
        language: "python",
        code: `from collections import Counter, deque

print(Counter("mississippi").most_common(2))   # [('i', 4), ('s', 4)]
print(Counter(a=3, b=1) - Counter(a=1, b=2))   # Counter({'a': 2})

recent = deque(maxlen=3)
for n in range(1, 6):
    recent.append(n)
print(recent)                                   # deque([3, 4, 5], maxlen=3)`,
      },
    },
    {
      title: "namedtuple vs dataclass, and ChainMap",
      body: `\`namedtuple("Point", "x y")\` (or the typed \`typing.NamedTuple\`) creates a tuple subclass with named fields: immutable, hashable, unpackable and memory-light. It is ideal for small records returned from functions or rows from \`csv\`/\`sqlite3\`. Because it *is* a tuple, \`Point(1, 2) == (1, 2)\` is \`True\` and it can be indexed, which is sometimes surprising. When you need defaults with validation, methods, mutability control or no tuple behaviour, prefer a \`@dataclass\` (module 05).

\`ChainMap(cli, env, defaults)\` looks keys up in each mapping in order without copying them. It models layered configuration and nested scopes; writes go to the first mapping only.`,
      code: {
        language: "python",
        code: `from collections import ChainMap
from typing import NamedTuple

class Point(NamedTuple):
    x: float
    y: float = 0.0

p = Point(3)
print(p, p == (3, 0.0), p._replace(y=4))   # Point(x=3, y=0.0) True Point(x=3, y=4)

cfg = ChainMap({"debug": True}, {"port": 9000}, {"debug": False, "port": 8000})
print(cfg["port"], cfg["debug"])           # 9000 True`,
      },
    },
    {
      title: "itertools: composable lazy iteration",
      body: `- \`chain(a, b)\` / \`chain.from_iterable(lists)\`: iterate several iterables as one.
- \`groupby(iterable, key)\`: groups **consecutive** items with equal keys. Sort by the same key first, or equal keys that are not adjacent form separate groups.
- \`batched(iterable, n)\` (3.12+): tuples of up to \`n\` items, for chunked API calls or bulk inserts. Python 3.13 adds \`strict=True\` to require full batches.
- \`pairwise(iterable)\` (3.10+): overlapping pairs \`(a, b), (b, c)\`, for deltas between consecutive readings.
- \`accumulate(iterable, func=operator.add)\`: running totals (or running max with \`func=max\`).
- \`product\`, \`permutations\`, \`combinations\`: combinatorics without nested loops.
- \`islice\`, \`takewhile\`, \`dropwhile\`, \`count\`, \`cycle\`, \`tee\` were introduced with generators in module 04.`,
    },
    {
      title: "functools, heapq and bisect",
      body: `\`functools.partial(func, *args, **kwargs)\` pre-fills arguments, creating a specialised callable (useful for callbacks and \`key=\` functions). \`reduce(func, iterable, initial)\` folds a sequence into one value; prefer \`sum\`, \`max\`, \`math.prod\` or a loop when they are clearer. \`lru_cache(maxsize=...)\` and \`cache\` memoise pure functions; module 03 built a memoising decorator by hand, and \`cache_info()\` shows hits and misses.

\`heapq.heappush/heappop\` maintain a min-heap in O(log n); push tuples like \`(priority, seq, item)\` so ties never compare the items themselves. \`nlargest\`/\`nsmallest\` find top-k efficiently. \`bisect.bisect_left/right\` locate insertion points in O(log n); \`insort\` inserts keeping order; all accept \`key=\` since 3.10.`,
    },
    {
      title: "datetime and zoneinfo: aware times, stored in UTC",
      body: `A **naive** datetime has no \`tzinfo\` and means "some wall-clock time somewhere". An **aware** datetime has a \`tzinfo\` and identifies an exact instant. Rules that prevent most time bugs:

1. Get the current instant with \`datetime.now(tz=UTC)\` (\`from datetime import UTC\`, 3.11+). \`datetime.utcnow()\` and \`utcfromtimestamp()\` are **deprecated since 3.12** because they return *naive* values that look local.
2. Store and compute in UTC; convert to a user's zone with \`.astimezone(ZoneInfo("Asia/Kolkata"))\` only for display or for "every day at 09:00 local" rules.
3. Exchange timestamps as ISO 8601: \`dt.isoformat()\` and \`datetime.fromisoformat(s)\` (which accepts \`Z\` since 3.11).
4. \`timedelta\` represents a duration. Arithmetic on aware datetimes that share the same \`tzinfo\` is **wall-clock** arithmetic; to measure elapsed real time across a DST change, convert both to UTC first.
5. \`ZoneInfo\` needs time-zone data; on Windows and slim containers install the \`tzdata\` package.`,
    },
  ],

  syntax: {
    body: "Imports and the most common calls:",
    code: {
      language: "python",
      code: `from collections import Counter, defaultdict, deque, namedtuple, ChainMap
from itertools import chain, groupby, batched, pairwise, accumulate, product, islice
from functools import partial, reduce, lru_cache, cache
import heapq, bisect, operator
from datetime import datetime, date, time, timedelta, UTC
from zoneinfo import ZoneInfo

counts = Counter(words); counts.most_common(10)
groups = defaultdict(list); groups[key].append(item)
q = deque(); q.append(x); q.popleft()
for key, grp in groupby(sorted(rows, key=k), key=k): ...
for chunk in batched(items, 100): ...
heapq.heappush(heap, (priority, seq, task)); heapq.heappop(heap)
i = bisect.bisect_left(sorted_list, value)
now = datetime.now(tz=UTC)
local = now.astimezone(ZoneInfo("Europe/Berlin"))
tomorrow = now + timedelta(days=1)
datetime.fromisoformat("2025-03-01T12:00:00Z")`,
    },
  },

  examples: [
    {
      id: "counter-defaultdict",
      title: "Counting and grouping words",
      level: "basic",
      language: "python",
      code: `from collections import Counter, defaultdict

words = "the cat and the hat and the bat".split()

print(Counter(words).most_common(2))

by_letter = defaultdict(list)
for w in words:
    by_letter[w[0]].append(w)
print(dict(by_letter))`,
      expectedOutput: `[('the', 3), ('and', 2)]
{'t': ['the', 'the', 'the'], 'c': ['cat'], 'a': ['and', 'and'], 'h': ['hat'], 'b': ['bat']}`,
      explanation: "`Counter` replaces the `if word in counts` dance. `defaultdict(list)` calls `list()` the first time each letter is seen, so `append` always works. Keys appear in first-insertion order because dicts preserve insertion order.",
    },
    {
      id: "itertools-tour",
      title: "groupby, batched, pairwise, accumulate and chain",
      level: "intermediate",
      language: "python",
      code: `from itertools import groupby, batched, pairwise, accumulate, chain, product

events = [("bob", 3), ("ann", 5), ("bob", 1), ("ann", 2)]
events.sort(key=lambda e: e[0])                 # groupby needs sorted input
for name, group in groupby(events, key=lambda e: e[0]):
    print(name, sum(n for _, n in group))

print(list(batched(range(7), 3)))
print([b - a for a, b in pairwise([1, 4, 9, 16])])
print(list(accumulate([5, -2, 4])))
print(list(chain([1, 2], (3,), "ab")))
print(len(list(product("ab", repeat=3))))`,
      expectedOutput: `ann 7
bob 4
[(0, 1, 2), (3, 4, 5), (6,)]
[3, 5, 7]
[5, 3, 7]
[1, 2, 3, 'a', 'b']
8`,
      explanation: "Without the sort, `groupby` would emit `bob`, `ann`, `bob`, `ann` as four separate groups. `batched` yields a shorter final tuple, `pairwise` gives overlapping neighbours (here the gaps between squares), `accumulate` gives running totals, and `product(\"ab\", repeat=3)` enumerates all 2³ = 8 combinations.",
    },
    {
      id: "functools-cache",
      title: "partial, reduce and lru_cache with cache statistics",
      level: "intermediate",
      language: "python",
      code: `import operator
from functools import partial, reduce, lru_cache

parse_hex = partial(int, base=16)
print(parse_hex("ff"))

print(reduce(operator.mul, [1, 2, 3, 4], 1))

@lru_cache(maxsize=128)
def fib(n: int) -> int:
    return n if n < 2 else fib(n - 1) + fib(n - 2)

print(fib(80))
print(fib.cache_info())`,
      expectedOutput: `255
24
23416728348467685
CacheInfo(hits=78, misses=81, maxsize=128, currsize=81)`,
      explanation: "`partial` fixes `base=16`, producing a one-argument parser suitable for `map`. Each `fib(k)` for k = 0..80 is computed once (81 misses); every second recursive call finds its result already cached (78 hits). Without the cache, `fib(80)` would make roughly 10^16 calls.",
    },
    {
      id: "heap-bisect",
      title: "Priority queue with heapq and grading with bisect",
      level: "advanced",
      language: "python",
      code: `import heapq
import bisect
from itertools import count

heap, seq = [], count()
for priority, task in [(3, "write report"), (1, "fix prod bug"), (2, "review PR"), (1, "page on-call")]:
    heapq.heappush(heap, (priority, next(seq), task))   # seq breaks ties FIFO

while heap:
    priority, _, task = heapq.heappop(heap)
    print(priority, task)

cutoffs, letters = [60, 70, 80, 90], "FDCBA"
print([letters[bisect.bisect_right(cutoffs, s)] for s in [55, 70, 85, 99]])`,
      expectedOutput: `1 fix prod bug
1 page on-call
2 review PR
3 write report
['F', 'C', 'B', 'A']`,
      explanation: "Tuples compare element by element. The monotonically increasing sequence number makes equal priorities come out in insertion order and guarantees Python never has to compare the task objects themselves (which may not be orderable). `bisect_right` returns how many cutoffs are ≤ the score, which indexes directly into the grade letters.",
    },
    {
      id: "datetime-zoneinfo",
      title: "Real-world: scheduling across time zones and DST",
      level: "real-world",
      language: "python",
      code: `from datetime import datetime, timedelta, UTC
from zoneinfo import ZoneInfo

berlin = ZoneInfo("Europe/Berlin")
meeting = datetime(2025, 3, 30, 9, 0, tzinfo=berlin)   # EU summer time starts this day
print(meeting.isoformat())

as_utc = meeting.astimezone(UTC)
print(as_utc.isoformat())
print(as_utc.astimezone(ZoneInfo("America/New_York")).isoformat())

day_before = meeting - timedelta(days=1)
print(day_before.isoformat())
print(meeting - day_before)                          # wall-clock difference
print(meeting.astimezone(UTC) - day_before.astimezone(UTC))   # real elapsed time`,
      expectedOutput: `2025-03-30T09:00:00+02:00
2025-03-30T07:00:00+00:00
2025-03-30T03:00:00-04:00
2025-03-29T09:00:00+01:00
1 day, 0:00:00
23:00:00`,
      explanation: "`ZoneInfo` picks the right offset for each instant: +02:00 after the switch, +01:00 the day before. Subtracting two datetimes with the *same* tzinfo ignores offsets (wall-clock arithmetic), so it reports one day even though only 23 real hours passed. Convert to UTC before measuring durations; store UTC in databases (`timestamptz` in PostgreSQL) and convert to local zones only at the edges.",
    },
  ],

  internals: `### C implementations

\`collections.deque\`, \`defaultdict\` and the \`Counter\` counting loop (\`_count_elements\`) are implemented in C in \`_collectionsmodule.c\`. A \`deque\` stores items in linked blocks of 64 pointers, so appends at either end touch one block and never shift existing elements; indexing into the middle is O(n), which is why it is not a general list replacement.

\`defaultdict\` works through the \`__missing__\` hook: \`dict.__getitem__\` calls \`self.__missing__(key)\` on a miss, and \`defaultdict.__missing__\` calls \`default_factory()\`, stores the result and returns it. Note that only \`d[key]\` triggers this; \`d.get(key)\` and \`key in d\` do not create entries.

### itertools and functools

All \`itertools\` functions are C iterators holding only the state they need (for \`groupby\`, the current key and a shared underlying iterator, which is why a group becomes invalid once you advance to the next one). \`lru_cache\` is implemented in C too: it builds a key from the positional and keyword arguments (so they must be hashable), stores results in a dict, and maintains a doubly linked list to evict the least recently used entry when \`maxsize\` is reached. \`maxsize=None\` (what \`cache\` uses) skips the list entirely.

### heapq

\`heapq\` keeps the invariant \`heap[k] <= heap[2k+1]\` and \`heap[k] <= heap[2k+2]\`, so \`heap[0]\` is always the minimum. Push sifts the new item up, pop moves the last item to the root and sifts it down, each O(log n). \`heapify\` is O(n).

### datetime and zoneinfo

\`datetime\` stores fields (year … microsecond, \`fold\`, \`tzinfo\`). \`utcoffset()\` asks the \`tzinfo\` object; \`ZoneInfo\` binary-searches the zone's transition table (from TZif files) for the offset in effect. The \`fold\` attribute (PEP 495) disambiguates repeated wall times when clocks go back.`,

  mistakes: [
    {
      title: "groupby on unsorted data",
      explanation: "`groupby` only groups *adjacent* equal keys, so unsorted input yields duplicate groups and wrong totals.",
      wrong: { language: "python", code: `for team, rows in groupby(rows, key=lambda r: r["team"]):
    totals[team] = sum(r["points"] for r in rows)   # later groups overwrite earlier ones` },
      right: { language: "python", code: `key = lambda r: r["team"]
for team, rows_in_team in groupby(sorted(rows, key=key), key=key):
    totals[team] = sum(r["points"] for r in rows_in_team)
# or simply: totals = defaultdict(int); totals[r["team"]] += r["points"]` },
    },
    {
      title: "Using list.pop(0) as a queue",
      explanation: "Removing from the front of a list shifts every remaining element: O(n) per pop, O(n²) overall. A `deque` pops from the left in O(1).",
      wrong: { language: "python", code: `queue = [start]
while queue:
    node = queue.pop(0)` },
      right: { language: "python", code: `from collections import deque
queue = deque([start])
while queue:
    node = queue.popleft()` },
    },
    {
      title: "Naive datetimes and utcnow()",
      explanation: "`datetime.utcnow()` returns a naive value with no zone; comparing it with aware values raises `TypeError`, and `.timestamp()` on it interprets it as *local* time, silently shifting it. It is deprecated since 3.12.",
      wrong: { language: "python", code: `created = datetime.utcnow()          # naive, deprecated
expires = created + timedelta(hours=1)` },
      right: { language: "python", code: `from datetime import datetime, timedelta, UTC
created = datetime.now(tz=UTC)       # aware
expires = created + timedelta(hours=1)` },
    },
    {
      title: "Caching functions with unhashable or mutable arguments",
      explanation: "`lru_cache` keys on arguments, so passing a list raises `TypeError: unhashable type: 'list'`, and caching a method on instances keeps every `self` alive for the life of the cache. Pass tuples, and cache module-level pure functions.",
      wrong: { language: "python", code: `@lru_cache
def total(prices: list[float]) -> float: ...
total([1.0, 2.0])     # TypeError: unhashable type: 'list'` },
      right: { language: "python", code: `@lru_cache
def total(prices: tuple[float, ...]) -> float: ...
total((1.0, 2.0))` },
    },
  ],

  bestPractices: [
    "Reach for `Counter`, `defaultdict` and `deque` before writing counting, grouping or queue logic by hand.",
    "Sort by the same key before `groupby`, or use a `defaultdict(list)` when you do not need streaming.",
    "Use `batched` for chunked API calls and bulk database inserts instead of manual index slicing.",
    "Push `(priority, sequence, item)` tuples onto heaps so ties are stable and items are never compared.",
    "Keep every datetime aware: `datetime.now(tz=UTC)`, store UTC, convert with `zoneinfo` at the edges, and serialise as ISO 8601.",
    "Only memoise pure functions with hashable arguments, and set a `maxsize` for unbounded input spaces.",
  ],

  interview: [
    {
      question: "Why is `deque` better than `list` for a FIFO queue?",
      answer: "A list is a contiguous array: `pop(0)` and `insert(0, x)` move every element, O(n). A `deque` is a doubly linked list of fixed-size blocks, so `append`, `appendleft`, `pop` and `popleft` are O(1). The trade-off is O(n) random access in the middle. `deque(maxlen=n)` also gives a bounded buffer that discards old items automatically.",
      level: "intermediate",
    },
    {
      question: "What is the difference between a naive and an aware datetime, and how should a backend store timestamps?",
      answer: "A naive datetime has no `tzinfo`, so it does not identify an instant; an aware datetime includes an offset/zone and does. Backends should create aware UTC values (`datetime.now(tz=UTC)`), store them in UTC (e.g. PostgreSQL `timestamptz`), transmit ISO 8601 strings with offsets, and convert to user zones with `zoneinfo` only for display or for local-time rules such as \"every day at 09:00 in Berlin\".",
      level: "intermediate",
    },
    {
      question: "How does `functools.lru_cache` work and when should you avoid it?",
      answer: "It wraps a function with a dict keyed by the call's arguments and a linked list tracking recency; on a hit it returns the stored result, on a miss it calls the function and evicts the least recently used entry if `maxsize` is exceeded. Avoid it for impure functions (time, I/O, randomness), for unhashable arguments, for methods where it would keep instances alive, and for unbounded key spaces without a `maxsize`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "access-log-stats",
      title: "Access-log statistics with Counter, deque and batched",
      difficulty: "medium",
      language: "python",
      prompt: "Each access-log line has the form `<status> <path>`, e.g. `200 /home`. Write `analyse(lines: Iterable[str], tail: int = 3) -> tuple[list[tuple[str, int]], list[str], list[tuple[str, ...]]]` that returns: (1) the top 2 paths among 5xx responses with counts, (2) the last `tail` lines (stripped), (3) all paths in input order, chunked into tuples of 2. Process the input in a single pass.",
      requirements: [
        "Use `Counter` for 5xx paths and `deque(maxlen=tail)` for the tail",
        "Use `itertools.batched` for chunking",
        "Do not convert `lines` to a list up front (it may be a file object)",
      ],
      input: "['200 /a', '500 /pay', '503 /pay', '502 /login', '200 /b']",
      expectedOutput: "([('/pay', 2), ('/login', 1)], ['503 /pay', '502 /login', '200 /b'], [('/a', '/pay'), ('/pay', '/login'), ('/b',)])",
      hints: [
        "`status, path = line.split(maxsplit=1)` splits each line once.",
        "A status is 5xx when `status.startswith(\"5\")`.",
        "Collect paths into a list during the pass, then `list(batched(paths, 2))` at the end.",
      ],
      checklist: [
        "The sample input produces exactly the expected tuple",
        "Only one loop iterates over `lines`",
        "`tail=1` returns only the final line",
        "An input with no 5xx lines returns an empty list for part (1)",
      ],
      solution: `from collections import Counter, deque
from collections.abc import Iterable
from itertools import batched


def analyse(lines: Iterable[str], tail: int = 3):
    errors: Counter[str] = Counter()
    last: deque[str] = deque(maxlen=tail)
    paths: list[str] = []
    for raw in lines:
        line = raw.strip()
        if not line:
            continue
        status, path = line.split(maxsplit=1)
        if status.startswith("5"):
            errors[path] += 1
        last.append(line)
        paths.append(path)
    return errors.most_common(2), list(last), list(batched(paths, 2))


print(analyse(["200 /a", "500 /pay", "503 /pay", "502 /login", "200 /b"]))
# ([('/pay', 2), ('/login', 1)], ['503 /pay', '502 /login', '200 /b'], [('/a', '/pay'), ('/pay', '/login'), ('/b',)])`,
      explanation: "One pass feeds three specialised structures: `Counter` aggregates, the bounded `deque` silently drops old lines, and `batched` chunks at the end. Accepting any `Iterable[str]` means the same function works on a list in tests and on an open file in production.",
    },
    {
      kind: "self-check",
      id: "next-run",
      title: "Compute the next daily run time across DST",
      difficulty: "hard",
      language: "python",
      prompt: "Write `next_run(now: datetime, hour: int, tz_name: str) -> datetime` for a job that must run every day at `hour`:00 **local time** in `tz_name`. `now` is an aware UTC datetime. Return the next run as an aware UTC datetime strictly after `now`. Raise `ValueError` if `now` is naive.",
      requirements: [
        "Use `zoneinfo.ZoneInfo` and `datetime.UTC`",
        "Compute the candidate in local time, then convert to UTC",
        "Handle the case where today's run time has already passed",
        "Reject naive input with `ValueError`",
      ],
      input: "next_run(datetime(2025, 3, 29, 9, 0, tzinfo=UTC), 8, \"Europe/Berlin\")",
      expectedOutput: "2025-03-30 06:00:00+00:00",
      hints: [
        "`now.tzinfo is None` (or `now.utcoffset() is None`) detects naive values.",
        "Convert with `now.astimezone(ZoneInfo(tz_name))`, then build `datetime.combine(local.date(), time(hour), tzinfo=tz)`.",
        "If that candidate is not after the local now, use `local.date() + timedelta(days=1)`. Build the next day with `combine` rather than adding 24 hours, so DST is respected.",
      ],
      checklist: [
        "The sample returns `2025-03-30 06:00:00+00:00` (local 08:00 at +02:00 after the DST switch, not 07:00)",
        "`next_run(datetime(2025, 1, 10, 6, 0, tzinfo=UTC), 8, \"Europe/Berlin\")` returns `2025-01-10 07:00:00+00:00` (same day)",
        "Passing a naive datetime raises `ValueError`",
        "The result's `tzinfo` is UTC",
      ],
      solution: `from datetime import UTC, datetime, time, timedelta
from zoneinfo import ZoneInfo


def next_run(now: datetime, hour: int, tz_name: str) -> datetime:
    if now.tzinfo is None or now.utcoffset() is None:
        raise ValueError("now must be timezone-aware")
    tz = ZoneInfo(tz_name)
    local_now = now.astimezone(tz)
    candidate = datetime.combine(local_now.date(), time(hour), tzinfo=tz)
    if candidate <= local_now:
        candidate = datetime.combine(local_now.date() + timedelta(days=1), time(hour), tzinfo=tz)
    return candidate.astimezone(UTC)


print(next_run(datetime(2025, 3, 29, 9, 0, tzinfo=UTC), 8, "Europe/Berlin"))
# 2025-03-30 06:00:00+00:00`,
      explanation: "At 09:00 UTC on 29 March it is 10:00 in Berlin, so today's 08:00 has passed. The next run is 08:00 local on 30 March, by which time Berlin is on summer time (+02:00), giving 06:00 UTC. Adding `timedelta(hours=24)` to the UTC time would have produced 07:00 UTC, i.e. 09:00 local: the classic DST scheduling bug.",
    },
  ],

  quiz: [
    {
      id: "q-groupby-unsorted",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "python", code: `from itertools import groupby
print([k for k, _ in groupby("aabaa")])` },
      options: ["['a', 'b']", "['a', 'b', 'a']", "['a', 'a', 'b', 'a', 'a']", "['b', 'a']"],
      answer: 1,
      explanation: "`groupby` groups consecutive equal items: `aa`, `b`, `aa`, so the keys are `a`, `b`, `a`.",
    },
    {
      id: "q-defaultdict-get",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "With `d = defaultdict(list)`, calling `d.get(\"x\")` inserts the key `\"x\"` with an empty list.",
      answer: false,
      explanation: "Only `d[key]` triggers `__missing__`. `get` returns `None` and leaves the dict unchanged.",
    },
    {
      id: "q-deque-maxlen",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is `list(d)` after `d = deque([1, 2, 3], maxlen=3); d.append(4); d.appendleft(0)`?",
      options: ["[0, 1, 2]", "[0, 2, 3]", "[1, 2, 3, 4]", "[2, 3, 4]"],
      answer: 1,
      explanation: "`append(4)` drops the leftmost item → `[2, 3, 4]`; `appendleft(0)` drops the rightmost → `[0, 2, 3]`.",
    },
    {
      id: "q-utcnow",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A service records `created_at` timestamps for a global user base. Which call should it use?",
      options: ["`datetime.utcnow()`", "`datetime.now()`", "`datetime.now(tz=UTC)`", "`time.localtime()`"],
      answer: 2,
      explanation: "`datetime.now(tz=UTC)` returns an aware UTC instant. `utcnow()` is naive and deprecated since 3.12; `now()` is naive local time.",
      optionNotes: ["Naive and deprecated since Python 3.12.", "Naive local time of the server.", null, "A struct_time in server-local time, not a datetime."],
    },
    {
      id: "q-heap-ties",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "`heapq.heappush(heap, (1, task))` sometimes raises `TypeError: '<' not supported between instances of 'Task' and 'Task'`. Why, and what is the fix?",
      options: [
        "heapq only accepts integers; push `id(task)` instead",
        "When priorities tie, tuples compare the next element (the Task); insert a unique sequence number between priority and task",
        "The heap must be heapified after each push",
        "Tasks must be pushed with `heappushpop`",
      ],
      answer: 1,
      explanation: "Tuple comparison falls through to the second element on ties. `(priority, next(counter), task)` guarantees the comparison is decided before reaching the task and keeps FIFO order for equal priorities.",
    },
    {
      id: "q-batched",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which `itertools` function (3.12+) turns `range(5)` into `(0, 1), (2, 3), (4,)` when called with `n=2`?",
      accepted: ["batched", "itertools.batched"],
      explanation: "`itertools.batched(iterable, n)` yields tuples of up to `n` items; the last may be shorter unless `strict=True` (3.13).",
    },
  ],

  recap: [
    "`Counter` counts, `defaultdict` groups, `deque` gives O(1) queues and bounded buffers, `namedtuple`/`NamedTuple` are light immutable records, `ChainMap` layers mappings.",
    "`itertools` builds lazy pipelines; remember `groupby` needs input sorted by the same key, and `batched`/`pairwise` cover chunking and neighbours.",
    "`functools.partial` specialises callables, `reduce` folds, `lru_cache`/`cache` memoise pure functions with hashable arguments.",
    "`heapq` turns a list into a priority queue; `bisect` searches and inserts into sorted lists in O(log n).",
    "Use aware datetimes everywhere: `datetime.now(tz=UTC)`, store UTC, convert with `zoneinfo`, and measure durations in UTC.",
  ],

  flashcards: [
    { id: "fc-counter", kind: "syntax", front: "Top 3 most frequent items in `words`", back: "`Counter(words).most_common(3)`" },
    { id: "fc-groupby", kind: "mistake", front: "Why did `groupby` produce the same key twice?", back: "It groups only consecutive equal keys; sort by the same key first." },
    { id: "fc-deque", kind: "concept", front: "Idiomatic \"keep the last N items\" buffer", back: "`collections.deque(maxlen=N)`" },
    { id: "fc-aware", kind: "definition", front: "Aware datetime", back: "A datetime with a `tzinfo` that yields a UTC offset, so it identifies an exact instant." },
    { id: "fc-utcnow", kind: "interview", front: "Replacement for deprecated `datetime.utcnow()`", back: "`datetime.now(tz=UTC)` (`from datetime import UTC`, 3.11+)." },
  ],

  references: [
    { label: "Python docs: collections", url: "https://docs.python.org/3/library/collections.html" },
    { label: "Python docs: itertools", url: "https://docs.python.org/3/library/itertools.html" },
    { label: "Python docs: functools", url: "https://docs.python.org/3/library/functools.html" },
    { label: "Python docs: heapq", url: "https://docs.python.org/3/library/heapq.html" },
    { label: "Python docs: bisect", url: "https://docs.python.org/3/library/bisect.html" },
    { label: "Python docs: datetime", url: "https://docs.python.org/3/library/datetime.html" },
    { label: "Python docs: zoneinfo", url: "https://docs.python.org/3/library/zoneinfo.html" },
  ],
};

export default collectionsItertoolsAndDatetime;
