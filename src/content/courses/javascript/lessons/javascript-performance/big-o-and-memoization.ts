import type { Lesson } from "@/types/content";

const bigOAndMemoization: Lesson = {
  slug: "big-o-and-memoization",
  title: "Big O Introduction and Memoization",
  level: "intermediate",
  minutes: 45,
  summary: "Reason about how code scales with Big O notation, know the cost of common JavaScript operations, and trade memory for speed safely with memoization.",
  objectives: [
    "Describe time and space complexity with Big O and recognise the common classes",
    "Estimate the complexity of JavaScript code, including hidden costs in built-in methods",
    "Implement memoization for pure synchronous and asynchronous functions",
    "Bound memoization caches to avoid unbounded memory growth",
  ],
  keyConcepts: ["Big O", "Time complexity", "Space complexity", "Amortised O(1)", "Memoization", "Cache key", "LRU cache", "Promise memoization"],

  what: `**Big O notation** describes how the work (or memory) an algorithm needs **grows as the input grows**. \`O(n)\` means "roughly proportional to the input size", \`O(n²)\` means "doubling the input quadruples the work". It deliberately ignores constant factors and small inputs: it answers *"what happens when this list has 100,000 items instead of 100?"*

**Memoization** is an optimisation that caches the result of a function call keyed by its arguments, so repeated calls with the same arguments return the cached result instead of recomputing it. It trades memory for time and is only correct for **pure** functions (same inputs, same output, no side effects).`,

  why: `Most performance disasters in JavaScript are not slow engines but **bad growth**: a filter that calls \`includes\` on another array inside a loop works fine with 50 test records and freezes the tab with 50,000 production records. Big O gives you a vocabulary to spot that in code review before it ships.

Memoization fixes a different problem: **repeated identical work**. Re-deriving a sorted, filtered list on every render, recomputing an expensive layout for the same inputs, or fetching the same user three times in one page load all waste time. A cache keyed by inputs turns those repeats into lookups. Done carelessly, though, it becomes a memory leak or returns stale data, so you need to know the rules.`,

  how: `To find the Big O of code, **count how many times the innermost work runs as a function of n**, then keep only the fastest-growing term and drop constants:

- Sequential steps **add**: \`O(n) + O(n) = O(2n) = O(n)\`.
- Nested loops over the same input **multiply**: \`O(n) × O(n) = O(n²)\`.
- Halving the problem each step gives \`O(log n)\` (binary search).
- Built-in methods have their own cost: \`arr.includes(x)\` is O(n), \`set.has(x)\` is O(1) on average, \`arr.sort()\` is O(n log n).

Memoization wraps a function: compute a **key** from the arguments, look it up in a \`Map\`; on a hit return the stored value, on a miss call the function, store and return the result. For recursive functions with overlapping subproblems (Fibonacci, path counting, edit distance) this changes the complexity class, e.g. from \`O(2ⁿ)\` to \`O(n)\`.`,

  subtopics: [
    {
      title: "The common complexity classes",
      body: `| Class | Name | JavaScript example | n = 1,000 → steps |
|---|---|---|---|
| O(1) | constant | \`map.get(k)\`, \`arr[i]\`, \`arr.push(x)\` | 1 |
| O(log n) | logarithmic | binary search on a sorted array | ~10 |
| O(n) | linear | \`arr.find\`, \`arr.includes\`, one \`for\` loop | 1,000 |
| O(n log n) | linearithmic | \`arr.sort()\` | ~10,000 |
| O(n²) | quadratic | nested loops, \`includes\` inside \`filter\` | 1,000,000 |
| O(2ⁿ) | exponential | naive recursive Fibonacci, all subsets | astronomically many |

Big O usually describes the **worst case** unless stated otherwise. It is about growth, so an O(n) loop with an expensive body can be slower than an O(n log n) sort for small n: measure when constants matter.`,
    },
    {
      title: "Space complexity and amortised cost",
      body: `Memory is analysed the same way. \`arr.map(f)\` uses O(n) extra space; an in-place swap loop uses O(1). Recursion uses O(depth) stack space, which is why deep recursion can throw \`RangeError: Maximum call stack size exceeded\`.

Some operations are **amortised O(1)**: \`push\` occasionally has to grow the backing store (copying everything, O(n)), but because capacity grows geometrically those copies are rare, and the average cost per push stays constant. \`shift\`/\`unshift\`, in contrast, are O(n) every time because every element moves. Module 8's lesson *Mutation and Performance* lists the accidental O(n²) patterns these costs cause.`,
    },
    {
      title: "Hidden costs in everyday JavaScript",
      body: `- \`[...acc, x]\`, \`{ ...obj }\`, \`arr.slice()\`, \`concat\` copy: O(n) each. In a loop they become O(n²).
- \`arr.indexOf\`, \`includes\`, \`find\`, \`some\` scan: O(n). Convert to a \`Set\`/\`Map\` once (O(n)) for O(1) lookups.
- \`str += piece\` in a loop is optimised by engines (ropes), but \`arr.join("")\` remains the clear, predictable choice.
- \`JSON.parse(JSON.stringify(x))\` and \`structuredClone\` are O(size of the whole object graph).
- \`Object.keys(obj).length\` allocates an array of all keys: O(n), not O(1).`,
    },
    {
      title: "Memoization: rules for correctness",
      body: `1. **Only pure functions.** If the result depends on time, randomness, global state or I/O, a cached value can be wrong.
2. **A correct key.** One primitive argument is its own key. For several primitives, join them with a separator that cannot appear in the values, or nest Maps. Objects are compared by **reference**: two equal-looking objects are different keys, and \`JSON.stringify\` keys are slow and order-sensitive.
3. **Bounded memory.** An unbounded \`Map\` grows forever in a long-running app. Use an **LRU** (least recently used) limit, a TTL, or a \`WeakMap\` when the key is an object whose lifetime should control the entry.
4. **Never mutate cached results.** Callers share the same object; mutating it corrupts the cache for everyone.`,
    },
    {
      title: "Memoizing asynchronous functions",
      body: `For async functions, cache the **promise**, not the resolved value. Then concurrent callers asking for the same key share one in-flight request (request de-duplication). If the promise rejects, **delete** the entry so a later call can retry instead of receiving the cached failure forever.`,
      code: {
        language: "javascript",
        code: `function memoizeAsync(fn) {
  const cache = new Map();
  return (key) => {
    if (!cache.has(key)) {
      const p = fn(key).catch((err) => { cache.delete(key); throw err; });
      cache.set(key, p);
    }
    return cache.get(key);
  };
}`,
      },
    },
  ],

  syntax: {
    body: "A generic memoize for functions of primitive arguments, with an optional custom key and an LRU size limit:",
    code: {
      language: "javascript",
      code: `function memoize(fn, { key = (...args) => args.join("\\u0000"), max = 500 } = {}) {
  const cache = new Map();                 // Map keeps insertion order → cheap LRU
  return function memoized(...args) {
    const k = key(...args);
    if (cache.has(k)) {
      const value = cache.get(k);
      cache.delete(k); cache.set(k, value); // mark as most recently used
      return value;
    }
    const value = fn.apply(this, args);
    cache.set(k, value);
    if (cache.size > max) cache.delete(cache.keys().next().value); // evict least recent
    return value;
  };
}`,
    },
  },

  examples: [
    {
      id: "bo-counting",
      title: "Counting operations to see growth",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function countLinear(n) { let ops = 0; for (let i = 0; i < n; i++) ops++; return ops; }
function countQuadratic(n) { let ops = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) ops++; return ops; }
function countLog(n) { let ops = 0; for (let i = n; i > 1; i = Math.floor(i / 2)) ops++; return ops; }

for (const n of [10, 100, 1000]) {
  console.log(n, "→ log:", countLog(n), "linear:", countLinear(n), "quadratic:", countQuadratic(n));
}`,
      expectedOutput: `10 → log: 3 linear: 10 quadratic: 100
100 → log: 6 linear: 100 quadratic: 10000
1000 → log: 9 linear: 1000 quadratic: 1000000`,
      explanation: "Multiplying n by 10 adds about 3 steps to the logarithmic loop, multiplies the linear loop by 10 and the quadratic loop by 100. Counting operations instead of timing them makes the growth visible without noise from the JIT or the machine.",
    },
    {
      id: "bo-set-vs-includes",
      title: "From O(n × m) to O(n + m) with a Set",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const users = Array.from({ length: 2000 }, (_, i) => ({ id: i, name: "user" + i }));
const bannedIds = Array.from({ length: 1000 }, (_, i) => i * 2);

let comparisons = 0;
const slow = users.filter((u) => !bannedIds.some((id) => { comparisons++; return id === u.id; }));
console.log("slow:", slow.length, "comparisons:", comparisons);

let lookups = 0;
const banned = new Set(bannedIds);                 // O(m) once
const fast = users.filter((u) => { lookups++; return !banned.has(u.id); }); // O(1) each
console.log("fast:", fast.length, "lookups:", lookups);`,
      expectedOutput: `slow: 1000 comparisons: 1500500
fast: 1000 lookups: 2000`,
      explanation: "The nested scan performs about 1.5 million comparisons for 2,000 users; the Set version performs 2,000 constant-time lookups plus 1,000 insertions. With 20,000 users the first grows 100×, the second 10×. This is the single most common performance fix in JavaScript code reviews.",
    },
    {
      id: "bo-fib-memo",
      title: "Memoization changes the complexity class: Fibonacci",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `let calls = 0;
function fib(n) {
  calls++;
  return n < 2 ? n : fib(n - 1) + fib(n - 2);
}
console.log("naive fib(25) =", fib(25), "calls:", calls);

calls = 0;
const memo = new Map();
function fibMemo(n) {
  calls++;
  if (n < 2) return n;
  if (memo.has(n)) return memo.get(n);
  const value = fibMemo(n - 1) + fibMemo(n - 2);
  memo.set(n, value);
  return value;
}
console.log("memo fib(25) =", fibMemo(25), "calls:", calls);
console.log("memo fib(90) =", fibMemo(90));`,
      expectedOutput: `naive fib(25) = 75025 calls: 242785
memo fib(25) = 75025 calls: 49
memo fib(90) = 2880067194370816000`,
      explanation: "The naive version recomputes the same subproblems exponentially often: O(2ⁿ). With a cache each `n` is computed once, so the work is O(n) and fib(90) is instant (the naive version would take years). Note fib(90) already exceeds `Number.MAX_SAFE_INTEGER`, so the last digits are imprecise; use BigInt for exact large results (Module 9).",
    },
    {
      id: "bo-memo-async",
      title: "Real-world: de-duplicating requests with a memoized promise",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `let requests = 0;
async function fetchUser(id) {                 // stands in for fetch("/api/users/" + id)
  requests++;
  await new Promise((r) => setTimeout(r, 10));
  if (id === 0) throw new Error("not found");
  return { id, name: "user" + id };
}

function memoizeAsync(fn) {
  const cache = new Map();
  return (key) => {
    if (!cache.has(key)) {
      cache.set(key, fn(key).catch((err) => { cache.delete(key); throw err; }));
    }
    return cache.get(key);
  };
}

const getUser = memoizeAsync(fetchUser);
// Three components ask for the same user at the same time.
const [a, b, c] = await Promise.all([getUser(7), getUser(7), getUser(7)]);
console.log(a.name, a === b && b === c, "requests:", requests);

await getUser(0).catch((e) => console.log("first:", e.message));
await getUser(0).catch((e) => console.log("retry:", e.message));
console.log("requests:", requests);`,
      expectedOutput: `user7 true requests: 1
first: not found
retry: not found
requests: 3`,
      explanation: "Caching the promise means three simultaneous callers share one request and receive the same object. The failed lookup is evicted, so the retry really calls the server again (requests goes from 2 to 3) instead of replaying a cached error. Libraries like TanStack Query and SWR are elaborate versions of this idea with expiry and revalidation.",
    },
  ],

  visualization: {
    id: "dsa-big-o",
    caption: "Drag the input size and watch how the curves separate. Up to n ≈ 10 every class looks similar; by n = 1,000 the quadratic curve dwarfs the others. That is why code that passed tests on small fixtures can fail on production data.",
  },

  internals: `### Why Map/Set lookups are O(1) on average
V8 implements \`Map\` and \`Set\` as deterministic **hash tables** (an ordered table of entries plus hash buckets). A key's hash picks a bucket, so a lookup inspects only a few entries regardless of size. They resize (rehash) when they fill up, which is O(n) but rare, giving amortised O(1) inserts. Plain objects used as dictionaries are also hashed, but adding many dynamic keys moves them into "dictionary mode", and string-keyed objects coerce every key to a string, which is why \`Map\` is preferred for caches.

### Array.prototype.sort
V8 uses **TimSort** (since 2018): O(n log n) worst case, close to O(n) on already sorted or nearly sorted data, and **stable** as required by the specification since ES2019.

### Memoization and the garbage collector
A memo cache is a GC root as long as the memoized function is reachable: every cached key and value stays alive. Module-level memoized functions therefore live for the whole app lifetime, which is why unbounded caches are one of the most common memory leaks. A \`WeakMap\` keyed by objects lets entries disappear when the key object is collected; an LRU bound caps memory for primitive keys.

### Frameworks build on the same idea
React's \`useMemo\`/\`memo\` and the React Compiler, reselect's selectors and Vue's \`computed\` are memoization keyed by reference equality of inputs, with a cache size of one: they recompute only when an input reference changes.`,

  mistakes: [
    {
      title: "Memoizing an impure function",
      explanation: "If the output depends on anything besides the arguments (time, random numbers, a global, the network without expiry), the cache returns stale or wrong results.",
      wrong: { language: "javascript", code: `const greeting = memoize((name) => \`Good \${new Date().getHours() < 12 ? "morning" : "evening"}, \${name}\`);` },
      right: { language: "javascript", code: `const greeting = memoize((name, isMorning) => \`Good \${isMorning ? "morning" : "evening"}, \${name}\`);\ngreeting(user.name, new Date().getHours() < 12);` },
    },
    {
      title: "Using objects as keys by accident",
      explanation: "Keys are compared by identity (SameValueZero). A new options object on every call is always a cache miss, so the cache only grows. Use primitive keys, or a WeakMap keyed by long-lived objects.",
      wrong: { language: "javascript", code: `const cache = new Map();\nfunction getReport(opts) {\n  if (!cache.has(opts)) cache.set(opts, build(opts));\n  return cache.get(opts);\n}\ngetReport({ month: 3 }); getReport({ month: 3 }); // two entries` },
      right: { language: "javascript", code: `function getReport({ month, year }) {\n  const key = year + "-" + month;\n  if (!cache.has(key)) cache.set(key, build({ month, year }));\n  return cache.get(key);\n}` },
    },
    {
      title: "Caching rejected promises forever",
      explanation: "A transient network failure becomes permanent: every later call gets the same rejection. Evict the entry when the promise rejects.",
    },
    {
      title: "Optimising constants instead of growth",
      explanation: "Replacing `forEach` with a `for` loop saves nanoseconds; replacing a nested `includes` with a `Set` saves seconds. Fix the complexity class first, then measure before micro-optimising.",
    },
  ],

  bestPractices: [
    "Ask \"what is n in production?\" before writing nested loops over data.",
    "Convert repeated lookups into a `Map` or `Set` built once.",
    "Memoize only pure, expensive functions that are actually called repeatedly with the same inputs; measure the hit rate.",
    "Bound every long-lived cache (LRU, TTL) or use a `WeakMap` for object keys.",
    "For async memoization cache the promise and evict on rejection.",
    "Treat cached values as immutable.",
  ],

  interview: [
    {
      question: "What is the time complexity of checking whether two arrays share any element, and how would you improve it?",
      answer: "The naive approach, `a.some(x => b.includes(x))`, is O(n × m). Put one array into a `Set` (O(m)) and check each element of the other (O(n) lookups of O(1) average), for O(n + m) time and O(m) extra space.",
      level: "beginner",
    },
    {
      question: "What does amortised O(1) mean for `Array.prototype.push`?",
      answer: "Most pushes write into spare capacity in O(1). When capacity runs out, the engine allocates a larger backing store (growing by a constant factor) and copies all elements, O(n). Because growth is geometric, n pushes cause O(n) total copying, so the average cost per push is constant even though an individual push can be expensive.",
      level: "intermediate",
    },
    {
      question: "When is memoization a bad idea?",
      answer: "When the function is impure; when it is cheap compared with computing the key and looking it up; when arguments rarely repeat (low hit rate, so the cache only costs memory); when keys are fresh objects each call; and in long-running processes without a size bound, where the cache becomes a leak.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "bo-ex-duplicates",
      title: "Find duplicates in O(n)",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `findDuplicates(values)` that returns the values that appear more than once, each listed once, in the order in which their **second** occurrence appears. It must run in O(n) (no nested loops, no `indexOf`/`includes` inside the loop).",
      requirements: ["Single pass using a Set (or Map)", "Each duplicate appears once in the result", "Order by second occurrence"],
      input: `findDuplicates(["a", "b", "a", "c", "b", "a"])`,
      expectedOutput: `[ 'a', 'b' ]`,
      starter: `function findDuplicates(values) {
  return values.filter((v, i) => values.indexOf(v) !== i);
}
`,
      hints: ["Keep a `seen` Set and a `reported` Set.", "When a value is already in `seen` and not yet in `reported`, push it and add it to `reported`."],
      tests: [
        { description: "letters", call: `findDuplicates(["a", "b", "a", "c", "b", "a"])`, expected: ["a", "b"] },
        { description: "no duplicates", call: `findDuplicates([1, 2, 3])`, expected: [] },
        { description: "order by second occurrence", call: `findDuplicates([3, 1, 2, 1, 3])`, expected: [1, 3] },
        { description: "large input", call: `findDuplicates(Array.from({ length: 100000 }, (_, i) => i % 50000)).length`, expected: 50000, hidden: true },
      ],
      solution: `function findDuplicates(values) {
  const seen = new Set();
  const reported = new Set();
  const result = [];
  for (const v of values) {
    if (seen.has(v)) {
      if (!reported.has(v)) {
        reported.add(v);
        result.push(v);
      }
    } else {
      seen.add(v);
    }
  }
  return result;
}`,
      explanation: "Each element triggers at most a couple of O(1) Set operations, so the total is O(n) time and O(n) space. The starter's `indexOf` inside `filter` is O(n²) and also lists a value once per extra occurrence.",
    },
    {
      kind: "code",
      id: "bo-ex-memoize-lru",
      title: "Memoize with an LRU limit",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `memoize(fn, max)` for functions of one primitive argument. It caches results, returns cached values on a hit, and keeps at most `max` entries by evicting the **least recently used** entry (a hit counts as a use). Expose the cache size as `memoized.size()`.",
      requirements: ["Call `fn` at most once per cached argument", "A cache hit makes that entry most recently used", "Never exceed `max` entries", "`size()` returns the number of entries"],
      input: `const sq = memoize((x) => x * x, 2); sq(1); sq(2); sq(1); sq(3); // evicts 2`,
      expectedOutput: `cache holds 1 and 3`,
      starter: `function memoize(fn, max) {
  const cache = new Map();
  const memoized = (x) => {
    if (cache.has(x)) return cache.get(x);
    const value = fn(x);
    cache.set(x, value);
    return value;
  };
  memoized.size = () => cache.size;
  return memoized;
}
`,
      hints: ["A Map iterates keys in insertion order, so the first key is the least recently inserted.", "On a hit, `delete` the key and `set` it again to move it to the end.", "After inserting, if `cache.size > max`, delete `cache.keys().next().value`."],
      tests: [
        { description: "caches results", call: `(() => { let n = 0; const f = memoize((x) => { n++; return x * 2; }, 5); f(1); f(1); f(2); return [f(1), n]; })()`, expected: [2, 2] },
        { description: "never exceeds max", call: `(() => { const f = memoize((x) => x, 3); for (let i = 0; i < 10; i++) f(i); return f.size(); })()`, expected: 3 },
        { description: "evicts least recently used", call: `(() => { const calls = []; const f = memoize((x) => { calls.push(x); return x; }, 2); f(1); f(2); f(1); f(3); f(1); f(2); return calls; })()`, expected: [1, 2, 3, 2] },
        { description: "hit counts as use (hidden)", call: `(() => { const calls = []; const f = memoize((x) => { calls.push(x); return x; }, 2); f("a"); f("b"); f("a"); f("c"); f("a"); return calls; })()`, expected: ["a", "b", "c"], hidden: true },
      ],
      solution: `function memoize(fn, max) {
  const cache = new Map();
  const memoized = (x) => {
    if (cache.has(x)) {
      const value = cache.get(x);
      cache.delete(x);
      cache.set(x, value);          // most recently used goes last
      return value;
    }
    const value = fn(x);
    cache.set(x, value);
    if (cache.size > max) cache.delete(cache.keys().next().value);
    return value;
  };
  memoized.size = () => cache.size;
  return memoized;
}`,
      explanation: "A `Map` preserves insertion order, so re-inserting on every hit keeps the least recently used key at the front, and eviction is an O(1) delete of the first key. All operations stay O(1), and memory is capped at `max` entries, which makes the cache safe in long-running apps.",
    },
  ],

  quiz: [
    {
      id: "bo-q-nested",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the time complexity of `orders.filter((o) => customerIds.includes(o.customerId))` with n orders and m customer ids?",
      options: ["O(n)", "O(n + m)", "O(n × m)", "O(log n)"],
      answer: 2,
      explanation: "`includes` scans up to m elements for each of the n orders.",
    },
    {
      id: "bo-q-drop",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "A function loops over an array twice (one after the other) and then does 100 constant-time steps. What is its Big O?",
      options: ["O(2n + 100)", "O(n)", "O(n²)", "O(1)"],
      answer: 1,
      explanation: "Sequential loops add, constants and lower-order terms are dropped: O(2n + 100) simplifies to O(n).",
    },
    {
      id: "bo-q-shift",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Using `queue.shift()` to process a 100,000-element array from the front in a loop is O(n) overall.",
      answer: false,
      explanation: "Each `shift` moves all remaining elements, so the loop is O(n²). Use an index pointer or a proper queue.",
    },
    {
      id: "bo-q-memo-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "This memoized `getPrice` sometimes shows yesterday's price. Why?",
      code: { language: "javascript", code: `const getPrice = memoize((sku) => {\n  return priceTable[sku] * exchangeRate.current;\n});` },
      options: ["Map keys must be numbers", "The function is impure: it reads `priceTable` and `exchangeRate` that change over time", "memoize only works with recursion", "SKUs collide in the cache"],
      answer: 1,
      explanation: "The cache key is only `sku`, but the result also depends on mutable globals. Pass all inputs as arguments (and include them in the key), or add expiry.",
    },
    {
      id: "bo-q-fib",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "How many times is the memoized `fibMemo` from the lesson's example called (including cache hits) when computing `fibMemo(10)` on an empty cache?",
      options: ["10", "19", "177", "1024"],
      answer: 1,
      explanation: "Each n from 10 down to 2 is computed once and calls fibMemo(n-1) and fibMemo(n-2): 1 initial call + 2 × 9 = 19 calls. The naive version makes 177.",
    },
    {
      id: "bo-q-async",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which are correct for memoizing an async `loadUser(id)`? (Select all that apply)",
      options: ["Cache the promise so concurrent calls share one request", "Cache only after the promise resolves, so failures are never cached", "Delete the cache entry when the promise rejects", "Never evict entries, since user data rarely changes"],
      answers: [0, 2],
      explanation: "Caching the promise de-duplicates in-flight requests; evicting on rejection allows retries. Caching only after resolution lets concurrent callers start duplicate requests, and unbounded, never-expiring caches leak memory and serve stale data.",
    },
  ],

  recap: [
    "Big O describes growth: drop constants and lower-order terms; sequential steps add, nested steps multiply.",
    "Know the hidden costs: `includes`/`find`/`indexOf`/spread/`shift` are O(n); Map/Set lookups are O(1) on average; sort is O(n log n).",
    "Fix the complexity class before micro-optimising, and count or profile instead of guessing.",
    "Memoization caches results of pure functions by argument key; for overlapping subproblems it changes the complexity class.",
    "Bound caches (LRU/TTL/WeakMap), cache promises for async functions and evict failures.",
  ],

  flashcards: [
    { id: "bo-fc-bigo", kind: "definition", front: "Big O notation", back: "An upper bound on how an algorithm's time or space grows with input size, ignoring constants and lower-order terms." },
    { id: "bo-fc-set", kind: "concept", front: "How do you turn an O(n × m) membership check into O(n + m)?", back: "Build a Set (or Map) from one collection once, then use `has` for each element of the other." },
    { id: "bo-fc-memo", kind: "definition", front: "Memoization", back: "Caching a pure function's results keyed by its arguments so repeated calls are lookups." },
    { id: "bo-fc-async", kind: "interview", front: "What should an async memoizer cache, and what must it do on failure?", back: "Cache the promise (de-duplicates in-flight calls) and delete the entry when it rejects." },
    { id: "bo-fc-shift", kind: "mistake", front: "`while (queue.length) handle(queue.shift())` on a huge array", back: "O(n²): every shift moves all elements. Use an index pointer or a real queue." },
  ],

  references: [
    { label: "MDN: Map", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map" },
    { label: "MDN: Set", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set" },
    { label: "MDN: Array.prototype.sort()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort" },
    { label: "V8 blog: Getting things sorted in V8", url: "https://v8.dev/blog/array-sort" },
    { label: "react.dev: useMemo", url: "https://react.dev/reference/react/useMemo" },
  ],
};

export default bigOAndMemoization;
