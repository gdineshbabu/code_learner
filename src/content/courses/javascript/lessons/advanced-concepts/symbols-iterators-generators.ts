import type { Lesson } from "@/types/content";

const symbolsIteratorsGenerators: Lesson = {
  slug: "symbols-iterators-generators",
  title: "Symbols, Iterators and Generators",
  level: "advanced",
  minutes: 40,
  summary: "Use symbols as collision-free keys and protocol hooks, implement the iteration protocol by hand, and let generators build lazy, pausable iterators for you.",
  objectives: [
    "Create symbols, explain their uniqueness and when to use the global registry",
    "Use well-known symbols such as Symbol.iterator and Symbol.toPrimitive to hook into language behaviour",
    "Implement the iterable and iterator protocols by hand",
    "Write generator functions, including infinite sequences, two-way communication and delegation with yield*",
    "Consume asynchronous data with async generators and for await...of",
  ],
  keyConcepts: ["Symbol", "Symbol.for registry", "Well-known symbols", "Iterable protocol", "Iterator protocol", "Generator function", "yield / yield*", "Lazy evaluation", "Async iteration"],

  what: `A **symbol** is a primitive value that is guaranteed to be unique. \`Symbol("id") === Symbol("id")\` is \`false\`. Symbols are mainly used as **property keys** that cannot clash with any other key, and the language itself uses a set of **well-known symbols** (\`Symbol.iterator\`, \`Symbol.toPrimitive\`, …) as hooks that let your objects plug into built-in behaviour.

The most important hook is \`Symbol.iterator\`. An object with a \`[Symbol.iterator]()\` method is **iterable**: \`for...of\`, spread, destructuring and \`Array.from\` can consume it. That method returns an **iterator**: an object with a \`next()\` method returning \`{ value, done }\` results.

A **generator function** (\`function*\`) is the easy way to write iterators. Calling it returns a generator object that is both an iterator and an iterable; each \`yield\` pauses the function and hands one value to the consumer.`,

  why: `These features solve real design problems:

- **Collision-free metadata.** Libraries can attach data or behaviour to objects they do not own using symbol keys, without risking a clash with user properties or showing up in \`JSON.stringify\` and \`Object.keys\`.
- **One loop for every collection.** Arrays, strings, Maps, Sets, NodeLists, typed arrays and your own data structures all work with \`for...of\` because they share one protocol.
- **Laziness.** Generators produce values on demand, so you can model infinite sequences, paginate an API, or stream a huge file line by line without building the whole result in memory.
- **Readable async streams.** Async generators and \`for await...of\` are how Node.js streams, \`fetch\` body readers and paginated SDKs are consumed in modern code.`,

  how: `**Symbols** are created with \`Symbol(description)\`. The description is only a label for debugging; identity comes from the value itself. \`Symbol.for(key)\` looks up or creates a symbol in a **global registry**, so the same key returns the same symbol everywhere (even across iframes and workers' realms that share the registry semantics).

**Iteration protocol.** When you write \`for (const x of obj)\`, the engine:

1. Calls \`obj[Symbol.iterator]()\` to get an iterator (throws \`TypeError: obj is not iterable\` if missing).
2. Repeatedly calls \`iterator.next()\` and reads \`done\` and \`value\` from the result.
3. Stops when \`done\` is \`true\`. If the loop exits early (\`break\`, \`return\`, a thrown error), it calls \`iterator.return()\` if present so the iterator can clean up.

**Generators.** Calling a \`function*\` does not run its body. It creates a suspended generator object. Each \`next()\` resumes the body until the next \`yield\` (returns \`{ value, done: false }\`) or until the function returns (\`{ value: returnValue, done: true }\`). The engine saves the function's execution context (locals, position) between calls, which is what makes the function *pausable*.`,

  subtopics: [
    {
      title: "Symbols: unique keys and the global registry",
      body: `\`Symbol()\` always returns a new, unique value. Symbols are **primitives** (\`typeof s === "symbol"\`) and cannot be implicitly converted to strings (\`"" + s\` throws a \`TypeError\`), though \`String(s)\` and \`s.description\` work.

Symbol-keyed properties are skipped by \`for...in\`, \`Object.keys\`, \`Object.entries\` and \`JSON.stringify\`. They are **not private**: \`Object.getOwnPropertySymbols(obj)\` and \`Reflect.ownKeys(obj)\` list them. Use \`#private\` fields when you need real privacy.

\`Symbol.for("app.cache")\` returns the same symbol every time for the same key, and \`Symbol.keyFor(sym)\` returns the key of a registered symbol. Use the registry when separate bundles or packages must agree on a symbol; use plain \`Symbol()\` otherwise.`,
      code: {
        language: "javascript",
        code: `const id = Symbol("id");
const user = { name: "Ada", [id]: 42 };

console.log(Object.keys(user));                  // [ 'name' ]
console.log(JSON.stringify(user));               // {"name":"Ada"}
console.log(Object.getOwnPropertySymbols(user)); // [ Symbol(id) ]
console.log(Symbol.for("app") === Symbol.for("app")); // true`,
      },
    },
    {
      title: "Well-known symbols: hooks into the language",
      body: `The language defines symbols on the \`Symbol\` constructor that it looks up when performing certain operations. Defining them on your objects customises that behaviour:

| Symbol | Used by |
|---|---|
| \`Symbol.iterator\` | \`for...of\`, spread, destructuring, \`Array.from\`, \`new Map(iterable)\` |
| \`Symbol.asyncIterator\` | \`for await...of\` |
| \`Symbol.toPrimitive\` | conversion to number/string (\`+obj\`, template literals, \`obj > 1\`) |
| \`Symbol.toStringTag\` | \`Object.prototype.toString.call(obj)\` → \`[object Tag]\` |
| \`Symbol.hasInstance\` | \`x instanceof C\` |

\`Symbol.toPrimitive\` receives a *hint* (\`"number"\`, \`"string"\` or \`"default"\`) telling you which kind of value the engine wants.`,
    },
    {
      title: "Iterables vs iterators",
      body: `An **iterable** has a \`[Symbol.iterator]()\` method. An **iterator** has a \`next()\` method. They are different roles:

- Arrays are iterables. Each call to \`arr[Symbol.iterator]()\` returns a **fresh** iterator, so you can loop over an array many times.
- An iterator is usually **single-use**: once it reports \`done: true\` it stays exhausted.
- Built-in iterators (and generator objects) are *also* iterable: their \`[Symbol.iterator]()\` returns \`this\`. That is why you can \`for...of\` over \`map.entries()\`, but only once.

Consumers of the protocol include \`for...of\`, spread (\`[...x]\`, \`f(...x)\`), array destructuring, \`Array.from\`, \`Promise.all\`, \`new Map\`/\`new Set\`, and \`yield*\`. Note that **plain objects are not iterable**: use \`Object.entries(obj)\` to iterate them.`,
    },
    {
      title: "Generator functions and yield",
      body: `A \`function*\` returns a generator. \`yield value\` pauses and emits a value; the next \`next()\` call resumes right after it. Generators make lazy and infinite sequences natural: an infinite \`while (true)\` loop is fine because it only advances when someone asks for the next value.

Generators are **two-way**: the argument passed to \`next(x)\` becomes the result of the paused \`yield\` expression. The first \`next()\` argument is ignored because no \`yield\` is waiting yet.

Generator objects also have \`return(value)\` (finishes the generator, running any \`finally\` blocks) and \`throw(error)\` (throws the error at the paused \`yield\`, where a \`try/catch\` inside the generator can handle it).`,
      code: {
        language: "javascript",
        code: `function* ids(prefix) {
  let n = 1;
  while (true) yield prefix + n++; // infinite, but lazy
}
const next = ids("user-");
console.log(next.next().value); // user-1
console.log(next.next().value); // user-2`,
      },
    },
    {
      title: "Delegation with yield*",
      body: `\`yield* iterable\` yields every value of another iterable (or generator) in turn, then evaluates to that generator's **return value**. It is how you compose generators, for example to walk a tree recursively: a node yields its own value and then \`yield*\`s each child's traversal.`,
    },
    {
      title: "Async generators, for await...of and iterator helpers",
      body: `An \`async function*\` can \`await\` inside and \`yield\` values; its \`next()\` returns a **promise** of \`{ value, done }\`. Consume it with \`for await (const x of source)\`, which also works with any object that has \`[Symbol.asyncIterator]\` (Node.js readable streams, \`ReadableStream\` in modern runtimes). This is the cleanest way to consume paginated APIs.

**Iterator helpers** (ES2025, available since Node.js 22 and current browsers) add lazy methods on iterators: \`.map()\`, \`.filter()\`, \`.take(n)\`, \`.drop(n)\`, \`.flatMap()\`, \`.reduce()\`, \`.toArray()\`, and \`Iterator.from()\`. They let you write \`naturals().filter(isPrime).take(5).toArray()\` without materialising an infinite array.`,
    },
  ],

  syntax: {
    body: "The protocol shapes and the generator syntax side by side.",
    code: {
      language: "javascript",
      code: `// Iterable: has [Symbol.iterator]() that returns an iterator
const iterable = {
  [Symbol.iterator]() {
    let i = 0;
    // Iterator: has next() that returns { value, done }
    return {
      next() {
        return i < 3 ? { value: i++, done: false } : { value: undefined, done: true };
      },
      return() { // optional: called on early exit (break)
        return { value: undefined, done: true };
      },
    };
  },
};

// Generator function: the engine builds the iterator for you
function* gen() {
  const received = yield 1;    // pause, emit 1, receive next(x)
  yield* [2, 3];               // delegate to another iterable
  return "done";               // final { value: "done", done: true }
}

// Async generator + for await
async function* pages() { yield await Promise.resolve([1, 2]); }
for await (const page of pages()) console.log(page);`,
    },
  },

  examples: [
    {
      id: "sig-symbol-basics",
      title: "Symbols as collision-free keys",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const a = Symbol("id");
const b = Symbol("id");
console.log(a === b, a.description, typeof a);

// A library tags objects it does not own without clashing with user keys
const TRACKED = Symbol("tracked");
const order = { id: 7, tracked: "user data" };
order[TRACKED] = true;

console.log(order.tracked, order[TRACKED]);
console.log(Object.keys(order));
console.log(JSON.stringify(order));
console.log(Reflect.ownKeys(order));

// The global registry returns the same symbol for the same key
console.log(Symbol.for("app.version") === Symbol.for("app.version"));
console.log(Symbol.keyFor(Symbol.for("app.version")), Symbol.keyFor(a));

try {
  console.log("key: " + a);
} catch (err) {
  console.log(err.name);
}`,
      expectedOutput: `false id symbol
user data true
[ 'id', 'tracked' ]
{"id":7,"tracked":"user data"}
[ 'id', 'tracked', Symbol(tracked) ]
true
app.version undefined
TypeError`,
      explanation: "Two symbols with the same description are still different values. The symbol-keyed property does not collide with the string key `tracked`, and it is hidden from `Object.keys` and JSON but visible to `Reflect.ownKeys`, so symbols give *collision safety*, not privacy. Only registry symbols have a key for `Symbol.keyFor`. Implicit string conversion of a symbol throws a `TypeError` to prevent accidental use as text.",
    },
    {
      id: "sig-custom-iterable",
      title: "A custom iterable Range, by hand",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class Range {
  constructor(start, end, step = 1) {
    this.start = start;
    this.end = end;
    this.step = step;
  }
  [Symbol.iterator]() {
    let current = this.start;
    const { end, step } = this;
    return {
      next() {
        if (current <= end) {
          const value = current;
          current += step;
          return { value, done: false };
        }
        return { value: undefined, done: true };
      },
      return() {
        console.log("cleanup on early exit");
        return { value: undefined, done: true };
      },
    };
  }
}

const r = new Range(1, 10, 3);
console.log([...r]);
const [first, second] = r;
console.log(first, second);
console.log(Math.max(...r));
for (const n of r) {
  if (n > 4) break;
  console.log("loop", n);
}`,
      expectedOutput: `[ 1, 4, 7, 10 ]
cleanup on early exit
1 4
10
loop 1
loop 4
cleanup on early exit`,
      explanation: "Every consumer calls `[Symbol.iterator]()` afresh, so the same `Range` can be spread, destructured and looped repeatedly. Destructuring `[first, second]` only needs two values, so it closes the iterator by calling `return()`. So does `break`. Spread and `Math.max(...r)` run the iterator to completion, so `return()` is not called. This is the hook generators use to run `finally` blocks and that streams use to release resources.",
    },
    {
      id: "sig-generator-lazy",
      title: "Lazy infinite sequences with generators",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function* naturals() {
  let n = 1;
  while (true) yield n++;
}

function* take(iterable, count) {
  if (count <= 0) return;
  for (const value of iterable) {
    yield value;
    if (--count === 0) return;
  }
}

function* filter(iterable, predicate) {
  for (const value of iterable) if (predicate(value)) yield value;
}

const isPrime = (n) => {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
};

console.log([...take(filter(naturals(), isPrime), 6)]);

// Same pipeline with ES2025 iterator helpers (Node.js 22+)
console.log(naturals().filter(isPrime).take(6).toArray());

const it = naturals();
console.log(it.next(), it.next());`,
      expectedOutput: `[ 2, 3, 5, 7, 11, 13 ]
[ 2, 3, 5, 7, 11, 13 ]
{ value: 1, done: false } { value: 2, done: false }`,
      explanation: "`naturals()` never ends, but nothing runs until a consumer pulls a value. `take` returns after six values; returning from the `for...of` closes the upstream generators, so the infinite loop is abandoned cleanly. The second line shows the built-in iterator helpers doing the same thing. Each stage processes one value at a time, so memory use is constant regardless of how far the sequence goes.",
    },
    {
      id: "sig-two-way",
      title: "Two-way generators: next(value), return() and throw()",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function* runningAverage() {
  let total = 0;
  let count = 0;
  let average = undefined;
  try {
    while (true) {
      try {
        const value = yield average; // pause; receive the next number
        total += value;
        count++;
        average = total / count;
      } catch (err) {
        console.log("ignored bad input:", err.message);
      }
    }
  } finally {
    console.log("closed after", count, "values");
  }
}

const avg = runningAverage();
console.log(avg.next().value);      // start: runs to the first yield
console.log(avg.next(10).value);
console.log(avg.next(20).value);
console.log(avg.throw(new Error("NaN reading")).value);
console.log(avg.next(60).value);
console.log(avg.return("bye"));
console.log(avg.next(5));`,
      expectedOutput: `undefined
10
15
ignored bad input: NaN reading
15
30
closed after 3 values
{ value: 'bye', done: true }
{ value: undefined, done: true }`,
      explanation: "The first `next()` only starts the generator; its argument would be ignored. Each later `next(x)` makes the paused `yield` evaluate to `x`. `throw(err)` raises the error *at* the paused `yield`, where the inner `try/catch` handles it and the loop yields the unchanged average. `return(v)` acts like a `return` statement at the pause point: `finally` runs, and the generator is finished for good.",
    },
    {
      id: "sig-tree-and-async",
      title: "Real-world: tree traversal with yield* and paginated APIs with async generators",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// 1. Depth-first traversal of a nested menu, composed with yield*
const menu = {
  label: "root",
  children: [
    { label: "File", children: [{ label: "Open", children: [] }, { label: "Save", children: [] }] },
    { label: "Edit", children: [{ label: "Undo", children: [] }] },
  ],
};

function* walk(node, depth = 0) {
  yield "  ".repeat(depth) + node.label;
  for (const child of node.children) yield* walk(child, depth + 1);
}
for (const line of walk(menu)) console.log(line);

// 2. Consuming a paginated API lazily
const fakeApi = (cursor) =>
  new Promise((resolve) =>
    setTimeout(() => {
      const pages = { start: { items: [1, 2], next: "p2" }, p2: { items: [3, 4], next: "p3" }, p3: { items: [5], next: null } };
      resolve(pages[cursor]);
    }, 5),
  );

async function* allItems() {
  let cursor = "start";
  while (cursor) {
    const page = await fakeApi(cursor);
    console.log("fetched", cursor);
    yield* page.items;
    cursor = page.next;
  }
}

for await (const item of allItems()) {
  console.log("item", item);
  if (item === 3) break; // page p3 is never requested
}`,
      expectedOutput: `root
  File
    Open
    Save
  Edit
    Undo
fetched start
item 1
item 2
fetched p2
item 3`,
      explanation: "`yield*` flattens the recursive traversal without building intermediate arrays. The async generator hides cursor-based pagination behind a plain `for await` loop; because consumption is pull-based, breaking out early means the third page is never fetched. This is the pattern used by AWS SDK v3 paginators and many REST clients.",
    },
  ],

  internals: `### Symbols in the engine

A symbol is a heap-allocated primitive with a unique identity and an optional description. Property lookup by symbol uses the same hidden-class and dictionary machinery as string keys; symbols are simply keys that no string can equal. The global registry is a per-agent table from string keys to symbols, so \`Symbol.for\` is a hash lookup.

### Generators are suspended execution contexts

When a generator yields, V8 does not keep a native stack frame alive. It saves the interpreter registers (locals, temporaries) and the bytecode offset into the generator object (\`JSGeneratorObject\`), then returns to the caller. \`next()\` restores the registers and jumps back to the saved offset. This is the same machinery that powers \`async/await\`: an async function is essentially a generator driven by promise resolutions.

The spec models generator state as \`suspendedStart\`, \`suspendedYield\`, \`executing\` and \`completed\`. Calling \`next()\` on an executing generator (from inside itself) throws a \`TypeError\`.

### Iterator result objects and performance

Every \`next()\` conceptually allocates a \`{ value, done }\` object. For arrays, V8 recognises \`for...of\` over unmodified array iterators and optimises it to an indexed loop, so the protocol costs almost nothing there. Custom iterators and generators do pay for the result objects and resumptions, which is usually negligible but can matter in very hot numeric loops.

> [!NOTE]
> Iterator helpers (\`Iterator.prototype.map\`, \`take\`, …) are part of ES2025. They shipped in V8 12.x (Chrome 122, Node.js 22). On older runtimes, write small generator helpers like \`take\` and \`filter\` above.`,

  mistakes: [
    {
      title: "Reusing an exhausted iterator or generator",
      explanation: "Generator objects and built-in iterators (`map.keys()`, `arr.values()`) are single-use. Once consumed, they yield nothing. Keep the *iterable* (or a function that creates the generator) and request a new iterator each time.",
      wrong: { language: "javascript", code: `const evens = (function* () { yield 2; yield 4; })();\nconsole.log([...evens]); // [ 2, 4 ]\nconsole.log([...evens]); // [] (already done)` },
      right: { language: "javascript", code: `const evens = { *[Symbol.iterator]() { yield 2; yield 4; } };\nconsole.log([...evens]); // [ 2, 4 ]\nconsole.log([...evens]); // [ 2, 4 ]` },
    },
    {
      title: "Expecting the first next(value) to reach the generator",
      explanation: "The first `next()` starts the generator and runs it to the first `yield`; there is no paused `yield` to receive the argument yet, so it is discarded. Prime the generator with an empty `next()` first, or pass initial data as a function argument.",
      wrong: { language: "javascript", code: `function* echo() { const x = yield; console.log(x); }\nconst g = echo();\ng.next("hello"); // "hello" is lost; nothing logged yet` },
      right: { language: "javascript", code: `const g = echo();\ng.next();        // run to the first yield\ng.next("hello"); // logs "hello"` },
    },
    {
      title: "Treating symbol keys as private",
      explanation: "Symbol-keyed properties are hidden from `Object.keys` and JSON, but `Object.getOwnPropertySymbols` and `Reflect.ownKeys` reveal them, and anyone holding the symbol can read them. For real privacy use `#private` class fields or a WeakMap.",
    },
    {
      title: "Using for...of on a plain object",
      explanation: "Plain objects do not implement `Symbol.iterator`, so `for (const x of {a: 1})` throws `TypeError: ... is not iterable`. Iterate `Object.entries(obj)`, `Object.keys(obj)` or use a `Map`.",
      wrong: { language: "javascript", code: `for (const [k, v] of { a: 1 }) {} // TypeError` },
      right: { language: "javascript", code: `for (const [k, v] of Object.entries({ a: 1 })) console.log(k, v);` },
    },
    {
      title: "Forgetting cleanup when a consumer breaks early",
      explanation: "If your generator holds a resource (file handle, DB cursor, timer), put the cleanup in `finally`. `break`, `return` and thrown errors in the consumer call `iterator.return()`, which runs `finally`. Code after the loop inside the generator would never run.",
    },
  ],

  bestPractices: [
    "Make data structures iterable with a generator method: `*[Symbol.iterator]() { ... }` is shorter and less error-prone than a hand-written `next()`.",
    "Return a fresh iterator from `[Symbol.iterator]()` each time so the object can be iterated repeatedly.",
    "Use generators for lazy pipelines over large or unbounded data; materialise with spread or `.toArray()` only at the edge.",
    "Put resource cleanup in `finally` inside generators so early exits from consumers release resources.",
    "Use `Symbol.for` only when independent code must share a symbol; prefer local `Symbol()` to avoid accidental sharing.",
    "Prefer `#private` fields over symbol keys when you need privacy; use symbols for protocol hooks and collision-free metadata.",
    "Consume streams and paginated APIs with `for await...of` and async generators instead of manual callback plumbing.",
  ],

  interview: [
    {
      question: "What is the difference between an iterable and an iterator?",
      answer: "An iterable is any object with a `[Symbol.iterator]()` method; calling it returns an iterator. An iterator is an object with a `next()` method that returns `{ value, done }`. Arrays are iterables that hand out a fresh iterator each time; iterators are usually single-use. Built-in iterators and generators are both: their `[Symbol.iterator]()` returns `this`.",
      level: "intermediate",
    },
    {
      question: "How do generators work, and how are they related to async/await?",
      answer: "Calling a generator function returns a suspended generator object without running the body. Each `next()` resumes execution until the next `yield`, saving the function's locals and position in the generator object. `async/await` is built on the same suspend/resume mechanism: an async function suspends at `await` and is resumed by the promise's resolution, similar to a generator driven by a runner (which is how libraries like `co` implemented async before ES2017).",
      level: "advanced",
    },
    {
      question: "Why were symbols added to the language?",
      answer: "To provide guaranteed-unique property keys. That lets the language add new protocol hooks (`Symbol.iterator`, `Symbol.asyncIterator`, `Symbol.toPrimitive`) without breaking existing code that might already use a string key like `\"iterator\"`, and lets libraries attach metadata to shared objects without collisions.",
      level: "intermediate",
    },
    {
      question: "What happens when you `break` out of a `for...of` loop over a generator?",
      answer: "The loop calls the iterator's `return()` method. For a generator, that resumes it as if a `return` statement executed at the paused `yield`: `finally` blocks run and the generator becomes completed. This allows cleanup of resources held by the generator.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "sig-ex-chunk",
      title: "Lazy chunking generator",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write a generator function `chunk(iterable, size)` that yields arrays of up to `size` consecutive items from **any iterable** (arrays, strings, Sets, other generators). The last chunk may be shorter. It must work on infinite iterables when only part of the output is consumed. Also write `firstChunks(iterable, size, n)` that returns an array of the first `n` chunks.",
      requirements: ["Use `function*`", "Do not convert the input to an array first", "Yield a final partial chunk if items remain", "`firstChunks` must stop after `n` chunks"],
      input: "[...chunk([1, 2, 3, 4, 5], 2)]",
      expectedOutput: "[ [ 1, 2 ], [ 3, 4 ], [ 5 ] ]",
      starter: `function* chunk(iterable, size) {
  // Collect items into a buffer and yield it when full.
}

function firstChunks(iterable, size, n) {
  // Pull n chunks from chunk(iterable, size).
  return [];
}
`,
      hints: [
        "Loop with `for (const item of iterable)` and push into a `buffer` array.",
        "When `buffer.length === size`, `yield buffer` and start a new array.",
        "After the loop, yield the buffer if it is not empty. For `firstChunks`, loop over `chunk(...)` and stop when you have `n` results.",
      ],
      tests: [
        { description: "chunks an array", call: "[...chunk([1, 2, 3, 4, 5], 2)]", expected: [[1, 2], [3, 4], [5]] },
        { description: "chunks a string", call: "[...chunk('abcdef', 3)]", expected: [["a", "b", "c"], ["d", "e", "f"]] },
        { description: "empty input yields nothing", call: "[...chunk([], 4)]", expected: [] },
        { description: "works with a Set", call: "[...chunk(new Set([1, 1, 2, 3]), 2)]", expected: [[1, 2], [3]] },
        { description: "first chunks of an infinite generator", call: "firstChunks((function* () { let i = 0; while (true) yield i++; })(), 3, 2)", expected: [[0, 1, 2], [3, 4, 5]], hidden: true },
      ],
      solution: `function* chunk(iterable, size) {
  let buffer = [];
  for (const item of iterable) {
    buffer.push(item);
    if (buffer.length === size) {
      yield buffer;
      buffer = [];
    }
  }
  if (buffer.length > 0) yield buffer;
}

function firstChunks(iterable, size, n) {
  const result = [];
  if (n <= 0) return result;
  for (const group of chunk(iterable, size)) {
    result.push(group);
    if (result.length === n) break; // closes the generator chain
  }
  return result;
}`,
      explanation: "`for...of` works on any iterable, so the generator never needs to know the input type. Values are pulled one at a time, so an infinite source is fine as long as the consumer stops. Breaking out of the loop in `firstChunks` calls `return()` on the chunk generator, which in turn closes the infinite source generator.",
    },
    {
      kind: "code",
      id: "sig-ex-linked-list",
      title: "Make a linked list iterable",
      difficulty: "medium",
      language: "javascript",
      prompt: "Complete the `LinkedList` class so instances are **iterable** with `for...of` and spread, yielding values from head to tail. Also add a `[Symbol.toPrimitive](hint)` method: for the `\"number\"` hint return the list's length, otherwise return the values joined with `\" -> \"` (e.g. `\"1 -> 2 -> 3\"`).",
      requirements: ["Implement `[Symbol.iterator]` (a generator method is fine)", "Each iteration starts from the head again", "Implement `[Symbol.toPrimitive]` using the hint"],
      input: "const l = LinkedList.from([1, 2, 3]); [...l]",
      expectedOutput: "[ 1, 2, 3 ]",
      starter: `class LinkedList {
  constructor() {
    this.head = null;
    this.length = 0;
  }
  append(value) {
    const node = { value, next: null };
    if (!this.head) this.head = node;
    else {
      let cur = this.head;
      while (cur.next) cur = cur.next;
      cur.next = node;
    }
    this.length++;
    return this;
  }
  static from(values) {
    const list = new LinkedList();
    for (const v of values) list.append(v);
    return list;
  }
  // Add [Symbol.iterator] and [Symbol.toPrimitive] here.
}
`,
      hints: [
        "A generator method is written `*[Symbol.iterator]() { ... }`.",
        "Walk from `this.head` following `.next` and `yield node.value`.",
        "In `[Symbol.toPrimitive](hint)`, check `hint === \"number\"`; for strings use `[...this].join(\" -> \")`.",
      ],
      tests: [
        { description: "spread yields values in order", call: "[...LinkedList.from([1, 2, 3])]", expected: [1, 2, 3] },
        { description: "can be iterated twice", call: "(() => { const l = LinkedList.from(['a', 'b']); return [...l].concat([...l]); })()", expected: ["a", "b", "a", "b"] },
        { description: "string conversion", call: "`${LinkedList.from([1, 2, 3])}`", expected: "1 -> 2 -> 3" },
        { description: "numeric conversion gives length", call: "+LinkedList.from([5, 6, 7, 8])", expected: 4 },
        { description: "empty list", call: "[...new LinkedList()].length + Number(new LinkedList())", expected: 0, hidden: true },
      ],
      solution: `class LinkedList {
  constructor() {
    this.head = null;
    this.length = 0;
  }
  append(value) {
    const node = { value, next: null };
    if (!this.head) this.head = node;
    else {
      let cur = this.head;
      while (cur.next) cur = cur.next;
      cur.next = node;
    }
    this.length++;
    return this;
  }
  static from(values) {
    const list = new LinkedList();
    for (const v of values) list.append(v);
    return list;
  }
  *[Symbol.iterator]() {
    for (let node = this.head; node; node = node.next) {
      yield node.value;
    }
  }
  [Symbol.toPrimitive](hint) {
    if (hint === "number") return this.length;
    return [...this].join(" -> ");
  }
}`,
      explanation: "Each call to the generator method creates a new generator starting from `this.head`, so the list can be iterated any number of times. Template literals request the `\"string\"` hint and unary `+` requests `\"number\"`, so one method controls both conversions.",
    },
  ],

  quiz: [
    {
      id: "sig-q-symbol-equal",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this print?",
      code: { language: "javascript", code: `console.log(Symbol("x") === Symbol("x"), Symbol.for("x") === Symbol.for("x"));` },
      options: ["true true", "false false", "false true", "true false"],
      answer: 2,
      optionNotes: ["Every `Symbol()` call creates a new unique symbol, whatever its description.", "`Symbol.for` uses the global registry and returns the same symbol for the same key.", null, "It is the other way round."],
      explanation: "`Symbol()` always creates a unique value; the description is only a label. `Symbol.for(key)` looks up the global registry, so both calls return the same symbol.",
    },
    {
      id: "sig-q-generator-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "javascript", code: `function* g() {\n  const a = yield 1;\n  const b = yield a * 2;\n  return a + b;\n}\nconst it = g();\nconsole.log(it.next(5).value, it.next(10).value, it.next(3).value);` },
      options: ["1 20 13", "5 10 3", "1 10 15", "1 20 undefined"],
      answer: 0,
      optionNotes: [null, "`next(x)` returns the *yielded* value, not the argument.", "The first `next(5)` argument is ignored, so `a` is 10, not 5.", "The final `next` reaches `return a + b`, whose value is reported with `done: true`."],
      explanation: "The first `next(5)` runs to `yield 1` (argument ignored). `next(10)` makes `a = 10` and yields `20`. `next(3)` makes `b = 3` and returns `13` with `done: true`.",
    },
    {
      id: "sig-q-consumers",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these use the iteration protocol (`Symbol.iterator`)? (Select all that apply)",
      options: ["`[...value]`", "`const [a, b] = value`", "`for (const k in value)`", "`new Map(value)`", "`Object.keys(value)`"],
      answers: [0, 1, 3],
      explanation: "Spread, array destructuring and the `Map`/`Set` constructors consume iterables. `for...in` enumerates string property keys and `Object.keys` reads own enumerable keys; neither uses `Symbol.iterator`.",
    },
    {
      id: "sig-q-bug-reuse",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why does the second log print an empty array?",
      code: { language: "javascript", code: `const entries = new Map([["a", 1], ["b", 2]]).entries();\nconsole.log([...entries].length); // 2\nconsole.log([...entries]);        // []` },
      options: [
        "Spreading a Map deletes its entries",
        "`entries()` returns a single-use iterator that is exhausted after the first spread",
        "Maps can only be iterated once",
        "Spread does not work on Map iterators",
      ],
      answer: 1,
      explanation: "`map.entries()` returns an iterator. Its `[Symbol.iterator]()` returns itself, so the second spread continues from the exhausted state. Spread the Map itself (or call `entries()` again) to iterate again.",
    },
    {
      id: "sig-q-json",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Symbol-keyed properties are private: no code outside the object can discover them.",
      answer: false,
      explanation: "They are skipped by `Object.keys`, `for...in` and `JSON.stringify`, but `Object.getOwnPropertySymbols` and `Reflect.ownKeys` list them. Use `#private` fields for true privacy.",
    },
    {
      id: "sig-q-async-iter",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which well-known symbol must an object implement to be consumed by `for await...of` (without falling back to the sync protocol)? Write it as `Symbol.xxx`.",
      accepted: ["Symbol.asyncIterator"],
      explanation: "`for await...of` looks for `[Symbol.asyncIterator]` first, whose iterator's `next()` returns promises. If it is missing, it falls back to `[Symbol.iterator]` and awaits each value.",
    },
  ],

  recap: [
    "Symbols are unique primitives; use them as collision-free keys and protocol hooks, not for privacy.",
    "`Symbol.for(key)` shares symbols through a global registry; `Symbol()` never repeats.",
    "Well-known symbols (`iterator`, `asyncIterator`, `toPrimitive`, `toStringTag`, `hasInstance`) customise built-in operations.",
    "Iterable = has `[Symbol.iterator]()`; iterator = has `next()` returning `{ value, done }`; `return()` is called on early exit.",
    "Generators pause at `yield`, resume on `next(value)`, and support `return()`/`throw()`; `yield*` delegates.",
    "Generators are lazy: infinite sequences are fine as long as the consumer stops.",
    "Async generators plus `for await...of` turn paginated APIs and streams into simple loops; ES2025 iterator helpers add lazy `map`/`filter`/`take`.",
  ],

  flashcards: [
    { id: "sig-fc-iterable", kind: "definition", front: "What makes an object iterable?", back: "A `[Symbol.iterator]()` method that returns an iterator: an object with `next()` returning `{ value, done }`." },
    { id: "sig-fc-first-next", kind: "mistake", front: "Why is the argument of the first `gen.next(x)` ignored?", back: "The first call only starts the generator; no paused `yield` exists yet to receive the value." },
    { id: "sig-fc-yield-star", kind: "syntax", front: "What does `yield* other` do?", back: "Yields every value from the iterable `other`, then evaluates to the delegated generator's return value." },
    { id: "sig-fc-toprimitive", kind: "concept", front: "What does `Symbol.toPrimitive` receive?", back: "A hint: `\"number\"`, `\"string\"` or `\"default\"`, describing the conversion the engine wants." },
    { id: "sig-fc-break", kind: "interview", front: "What happens to a generator when the consuming `for...of` breaks?", back: "`return()` is called: the generator completes as if `return` ran at the paused `yield`, so `finally` blocks execute." },
  ],

  references: [
    { label: "MDN: Symbol", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Symbol" },
    { label: "MDN: Iteration protocols", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Iteration_protocols" },
    { label: "MDN: Generator", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Generator" },
    { label: "MDN: for await...of", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/for-await...of" },
    { label: "MDN: Iterator helpers", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Iterator" },
  ],
};

export default symbolsIteratorsGenerators;
