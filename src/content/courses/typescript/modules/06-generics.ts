import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Generics                                                         */
/* -------------------------------------------------------------------------- */

const generics: Lesson = {
  slug: "generics",
  title: "Generics: Writing Reusable, Type-Safe Code",
  level: "intermediate",
  minutes: 35,
  summary: "Type parameters let one function, interface or class work with many types while keeping the relationship between inputs and outputs.",
  objectives: [
    "Write generic functions and explain how TypeScript infers type arguments",
    "Create generic interfaces, type aliases and classes",
    "Use multiple type parameters and default type arguments",
    "Apply `const` type parameters (TS 5.0) and `NoInfer` (TS 5.4) to control inference",
    "Explain why generics are erased at runtime and how to work around it",
  ],
  keyConcepts: ["Type parameter", "Type argument", "Type argument inference", "Generic interface", "Generic class", "Default type parameter", "const type parameter", "NoInfer"],

  what: `A **generic** is code that is parameterised by a type. Just as a function takes value parameters, a generic function takes **type parameters**, written in angle brackets:

\`\`\`ts
function first<T>(items: T[]): T | undefined {
  return items[0];
}
\`\`\`

\`T\` is a placeholder. Each time \`first\` is called, \`T\` is replaced by a concrete **type argument**: \`first([1, 2])\` returns \`number | undefined\`, \`first(["a"])\` returns \`string | undefined\`. Usually you do not write the type argument yourself: TypeScript **infers** it from the values you pass.

Interfaces, type aliases and classes can be generic too: \`Array<T>\`, \`Promise<T>\`, \`Map<K, V>\` and React's \`useState<S>\` are all generics you already use.`,

  why: `Without generics you must choose between two bad options:

- **Duplicate code** for every type: \`firstNumber\`, \`firstString\`, \`firstUser\`…
- **Lose type information** with \`any\` or \`unknown\`: \`function first(items: any[]): any\` accepts everything, but the caller gets \`any\` back, so a typo like \`first(users).nmae\` compiles and fails at runtime.

Generics keep the **relationship** between input and output types: "whatever element type goes in, that element type comes out". This is what makes typed collections, API clients (\`get<User>("/me")\`), state stores, caches, form libraries and ORMs possible without sacrificing safety. Almost every library you will use exposes a generic API.`,

  how: `Generics are purely a **compile-time** mechanism:

1. **Declaration.** \`<T>\` introduces a type variable scoped to the function, interface, type alias or class.
2. **Instantiation.** At a call site the checker determines the type argument, either explicitly (\`first<string>(...)\`) or by **inference**: it collects *candidates* for \`T\` from each argument whose parameter type mentions \`T\`, then picks the best common candidate.
3. **Substitution.** The signature is instantiated with the chosen type (\`(items: string[]) => string | undefined\`) and the call is checked against it.
4. **Erasure.** The emitted JavaScript contains no \`<T>\`; \`first\` is a single ordinary function. There is **no runtime specialisation** (unlike C++ templates) and no reified type information (unlike C#), so you cannot write \`new T()\` or \`x instanceof T\`.`,

  subtopics: [
    {
      title: "Generic functions and type argument inference",
      body: `Inference works from arguments to type parameters. When several arguments provide candidates, TypeScript tries to find one type that covers them, and reports an error if they conflict.

You can always pass type arguments explicitly. This is useful when nothing can be inferred (e.g. an empty array) or when you want a wider type than the one inferred.

> [!TIP]
> If a type parameter appears **only once** in a signature (for example only in the return type), it is usually a smell: it does not relate anything, and \`get<T>(): T\` is just a disguised type assertion.`,
      code: {
        language: "typescript",
        code: `function pair<A, B>(a: A, b: B): [A, B] {
  return [a, b];
}

const p1 = pair(1, "one");            // [number, string]  (inferred)
const p2 = pair<string, number>("a", 1);
const empty = first<number>([]);      // number | undefined, nothing to infer from

function longer<T>(a: T, b: T): T { return a; }
longer(1, "x");
// error TS2345: Argument of type 'string' is not assignable to parameter of type 'number'.`,
      },
    },
    {
      title: "Generic interfaces, type aliases and classes",
      body: `Any named type can take parameters. The type arguments are supplied where the type is **used**.

For classes, the type parameter belongs to the **instance side**: static members cannot refer to \`T\`, because there is only one class object at runtime shared by all instantiations.`,
      code: {
        language: "typescript",
        code: `interface ApiResponse<T> {
  data: T;
  status: number;
}

type Nullable<T> = T | null;

class Box<T> {
  constructor(public value: T) {}
  map<U>(fn: (value: T) => U): Box<U> {
    return new Box(fn(this.value));
  }
}

const res: ApiResponse<string[]> = { data: ["a"], status: 200 };
const len = new Box("hello").map((s) => s.length); // Box<number>`,
      },
    },
    {
      title: "Multiple type parameters and defaults",
      body: `Use as many type parameters as there are *independent* types to relate, and give them meaningful names once there is more than one (\`TKey\`, \`TValue\`, \`TError\`). A **default** (\`<T = unknown>\`) is used when the type argument is neither provided nor inferable, which is handy for generic interfaces where most users want the same type. Parameters with defaults must come after required ones.`,
      code: {
        language: "typescript",
        code: `interface Result<TValue, TError = Error> {
  ok: boolean;
  value?: TValue;
  error?: TError;
}

const r1: Result<number> = { ok: true, value: 1 };            // TError = Error
const r2: Result<number, string> = { ok: false, error: "x" };`,
      },
    },
    {
      title: "`const` type parameters (TypeScript 5.0)",
      body: `By default, inference *widens* literals: passing \`["a", "b"]\` infers \`string[]\`. Adding the \`const\` modifier to a type parameter asks TypeScript to infer as if the argument were written with \`as const\`: \`readonly ["a", "b"]\`. Callers no longer need to remember \`as const\`, which is why route builders, schema libraries and event maps use it.

The modifier only affects **literals written directly** in the call. If you pass a variable that was already widened to \`string[]\`, there is nothing to preserve. Pair it with a \`readonly\` constraint (\`const T extends readonly unknown[]\`), otherwise a mutable-array constraint can make inference fall back to the wider type.`,
      code: {
        language: "typescript",
        code: `function names<T extends readonly string[]>(list: T) { return list; }
const a = names(["get", "post"]);        // string[]

function routes<const T extends readonly string[]>(list: T) { return list; }
const b = routes(["get", "post"]);       // readonly ["get", "post"]
type Method = (typeof b)[number];        // "get" | "post"`,
      },
    },
    {
      title: "`NoInfer<T>` (TypeScript 5.4)",
      body: `Sometimes a type parameter appears in several places but only **one** of them should be used to infer it. Wrapping the other occurrences in the built-in \`NoInfer<T>\` tells the checker "do not collect candidates here, just check against the result". Without it, a mistake in the second argument silently widens \`T\` instead of being reported.`,
      code: {
        language: "typescript",
        code: `function createLight<C extends string>(colors: C[], initial?: C) {}
createLight(["red", "green"], "blue");   // OK!? C was widened to "red" | "green" | "blue"

function createLight2<C extends string>(colors: C[], initial?: NoInfer<C>) {}
createLight2(["red", "green"], "blue");
// error TS2345: Argument of type '"blue"' is not assignable to parameter of type '"red" | "green"'.`,
      },
    },
  ],

  syntax: {
    body: "Type parameters are declared in angle brackets after the name (or before the parameter list of an arrow function) and used like any other type.",
    code: {
      language: "typescript",
      code: `// function declaration
function identity<T>(value: T): T { return value; }

// arrow function (in .tsx files write <T,> to avoid JSX ambiguity)
const wrap = <T>(value: T): T[] => [value];

// interface, type alias, class
interface Page<T> { items: T[]; next: string | null }
type Pair<A, B = A> = [A, B];
class Queue<T> { private items: T[] = []; }

// explicit type argument at the call site
identity<string>("hi");

// const type parameter and NoInfer
function tuple<const T extends readonly unknown[]>(...items: T) { return items; }
function fill<T>(items: T[], fallback: NoInfer<T>) {}`,
    },
  },

  examples: [
    {
      id: "first-inference",
      title: "One function, many element types",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `function first<T>(items: T[]): T | undefined {
  return items[0];
}

const n = first([10, 20, 30]);   // T inferred as number
const s = first(["a", "b"]);     // T inferred as string
const none = first<number>([]);  // explicit: nothing to infer from

console.log(n, s, none);
console.log(typeof first, first.length);`,
      expectedOutput: `10 a undefined
function 1`,
      explanation: "The checker infers `T` separately at each call, so `n` is `number | undefined` and `s` is `string | undefined`; calling `s.toFixed()` would be a compile error. At runtime there is exactly one ordinary function with one parameter: `<T>` was erased.",
    },
    {
      id: "generic-stack",
      title: "A generic class: Stack<T>",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `class Stack<T> {
  private items: T[] = [];

  push(item: T): this {
    this.items.push(item);
    return this;
  }
  pop(): T | undefined {
    return this.items.pop();
  }
  peek(): T | undefined {
    return this.items[this.items.length - 1];
  }
  get size(): number {
    return this.items.length;
  }
}

const numbers = new Stack<number>();
numbers.push(1).push(2).push(3);
// numbers.push("4"); // error TS2345: 'string' is not assignable to 'number'

console.log(numbers.pop(), numbers.peek(), numbers.size);
console.log(numbers);`,
      expectedOutput: `3 2 2
Stack { items: [ 1, 2 ] }`,
      explanation: "`Stack<number>` and `Stack<string>` are the same class at runtime; the type argument only exists for the checker, which rejects pushing a string into a number stack. Returning `this` from `push` keeps chaining typed correctly, even in subclasses.",
    },
    {
      id: "zip-two-params",
      title: "Multiple type parameters: zip",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `function zip<A, B>(as: A[], bs: B[]): [A, B][] {
  const length = Math.min(as.length, bs.length);
  const out: [A, B][] = [];
  for (let i = 0; i < length; i++) {
    out.push([as[i], bs[i]]);
  }
  return out;
}

const ids = [1, 2, 3];
const names = ["Ada", "Grace"];
const rows = zip(ids, names); // [number, string][]

for (const [id, name] of rows) {
  console.log(id + " -> " + name.toUpperCase());
}
console.log(rows);`,
      expectedOutput: `1 -> ADA
2 -> GRACE
[ [ 1, 'Ada' ], [ 2, 'Grace' ] ]`,
      explanation: "`A` and `B` are inferred independently from each argument. Because the result type is `[A, B][]`, destructuring gives `id: number` and `name: string`, so `name.toUpperCase()` is checked. With a single `T` for both arrays the call would fail, since `number` and `string` conflict.",
    },
    {
      id: "runtime-erasure",
      title: "Generics are erased: pass a constructor instead of `new T()`",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `// function create<T>(): T { return new T(); }
// error TS2693: 'T' only refers to a type, but is being used as a value here.

function create<T>(ctor: new () => T): T {
  return new ctor();
}

class Logger {
  level = "info";
}
class Counter {
  count = 0;
}

const logger = create(Logger);   // T inferred as Logger
const counter = create(Counter); // T inferred as Counter

console.log(logger, logger instanceof Logger);
console.log(counter);`,
      expectedOutput: `Logger { level: 'info' } true
Counter { count: 0 }`,
      explanation: "There is no runtime value for `T`, so the type must be paired with something that *does* exist at runtime: a constructor. The construct signature `new () => T` lets TypeScript infer `T` from the class you pass. Dependency-injection containers (Angular, NestJS) and ORMs use exactly this pattern.",
    },
    {
      id: "generic-store",
      title: "Real-world: a typed state store",
      level: "real-world",
      language: "typescript",
      runnable: true,
      code: `interface Store<S> {
  getState(): S;
  setState(update: (state: S) => S): void;
  subscribe(listener: (state: S) => void): () => void;
}

function createStore<S>(initial: S): Store<S> {
  let state = initial;
  const listeners = new Set<(state: S) => void>();
  return {
    getState: () => state,
    setState(update) {
      state = update(state);
      listeners.forEach((listener) => listener(state));
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

// S is inferred as { count: number; step: number }
const counter = createStore({ count: 0, step: 2 });
const unsubscribe = counter.subscribe((s) => console.log("count is", s.count));

counter.setState((s) => ({ ...s, count: s.count + s.step }));
counter.setState((s) => ({ ...s, count: s.count + s.step }));
unsubscribe();
counter.setState((s) => ({ ...s, count: 100 }));
console.log(counter.getState());`,
      expectedOutput: `count is 2
count is 4
{ count: 100, step: 2 }`,
      explanation: "The state type is written once (inferred from the initial value) and flows into every method: listeners receive `S`, updaters must return `S`. Returning `{ ...s, count: \"x\" }` would be a compile error. This is a miniature version of how Zustand, Redux Toolkit and React's `useState<S>` are typed.",
    },
  ],

  internals: `### How inference chooses a type argument

For a call, the checker walks each argument and its parameter type in parallel, *inferring from* the argument type *to* the parameter type. Every place \`T\` appears yields a **candidate**. Candidates from covariant positions (parameters, properties) are combined into a best common supertype; candidates from contravariant positions (callback parameters) are combined differently. Literal candidates are **widened** (\`"a"\` to \`string\`) unless the type parameter has a primitive constraint, a \`const\` modifier, or is used in a position that preserves literals.

Inference happens in **multiple passes**: context-insensitive arguments are processed first, then context-sensitive callbacks such as \`(s) => s.count\` are checked with \`T\` already fixed. That is why the callback parameter in \`createStore\` gets its type without annotation.

### Instantiation and caching

Each generic signature or type is stored once. Instantiations such as \`Stack<number>\` are created lazily by substituting type arguments through a *type mapper*, and cached by type identity, so repeated uses are cheap. Very deep generic types can hit the instantiation depth limit (\`TS2589: Type instantiation is excessively deep and possibly infinite\`).

### Erasure

Emitted JavaScript contains one function or class regardless of how many instantiations exist. This keeps bundles small but means generic code must never depend on \`T\` at runtime: pass values (constructors, keys, validators) when behaviour must vary by type.`,

  mistakes: [
    {
      title: "Using `any` instead of a type parameter",
      explanation: "`any` accepts everything but also returns `any`, so the caller loses all type information. A type parameter keeps the input-output relationship.",
      wrong: { language: "typescript", code: `function last(items: any[]): any {\n  return items[items.length - 1];\n}\nconst x = last([1, 2]);\nx.toUpperCase(); // compiles, crashes at runtime` },
      right: { language: "typescript", code: `function last<T>(items: T[]): T | undefined {\n  return items[items.length - 1];\n}\nconst x = last([1, 2]); // number | undefined\nx?.toUpperCase(); // error TS2339: Property 'toUpperCase' does not exist on type 'number'` },
    },
    {
      title: "A type parameter used only in the return type",
      explanation: "A type parameter that relates nothing is an unchecked cast in disguise: the caller can pick any `T` and nothing verifies it. Return `unknown` and validate, or accept a parser/validator argument that produces `T`.",
      wrong: { language: "typescript", code: `async function getJson<T>(url: string): Promise<T> {\n  return (await fetch(url)).json(); // trusts the caller blindly\n}` },
      right: { language: "typescript", code: `async function getJson<T>(url: string, parse: (data: unknown) => T): Promise<T> {\n  return parse(await (await fetch(url)).json()); // T comes from a real check\n}` },
    },
    {
      title: "Trying to use a type parameter at runtime",
      explanation: "`new T()`, `x instanceof T` and `typeof T` do not work because `T` is erased. Pass a constructor or a type guard as an argument.",
      wrong: { language: "typescript", code: `function isOf<T>(value: unknown): value is T {\n  return value instanceof T; // error TS2693: 'T' only refers to a type\n}` },
      right: { language: "typescript", code: `function isOf<T>(value: unknown, ctor: new (...args: any[]) => T): value is T {\n  return value instanceof ctor;\n}` },
    },
    {
      title: "Too many type parameters",
      explanation: "Every type parameter should relate at least two positions. `function log<T>(msg: T): void` gains nothing over `msg: unknown` and makes signatures harder to read. Remove type parameters that appear only once.",
    },
  ],

  bestPractices: [
    "Let TypeScript infer type arguments; pass them explicitly only when inference has nothing to work with or picks something too narrow.",
    "Use a type parameter only when it relates two or more positions (input to output, argument to argument).",
    "Name single parameters `T`; with several, use descriptive names such as `TKey`, `TValue`, `TError`.",
    "Give generic interfaces sensible defaults (`<TError = Error>`) to keep common usages short.",
    "Use `const` type parameters for APIs that should preserve literal types, and `NoInfer` to stop secondary arguments from influencing inference.",
    "Pass runtime values (constructors, validators, keys) whenever behaviour must depend on the type.",
  ],

  interview: [
    {
      question: "What problem do generics solve that `any` does not?",
      answer: "Both accept values of any type, but `any` disables checking and loses the type on the way out. A type parameter is a variable that captures the actual type at each call, so relationships such as \"returns the same type it receives\" are checked and preserved for the caller.",
      level: "beginner",
    },
    {
      question: "Do TypeScript generics exist at runtime?",
      answer: "No. Type parameters are erased; a generic function compiles to a single JavaScript function. You cannot use `new T()` or `instanceof T`. When behaviour depends on the type, pass a runtime value such as a constructor (`new () => T`) or a validation function.",
      level: "intermediate",
    },
    {
      question: "What does a `const` type parameter do?",
      answer: "Introduced in TypeScript 5.0, `<const T>` makes inference treat literal arguments as if they had `as const`: arrays become readonly tuples and strings keep their literal types. It affects only literals written at the call site, and works best with a `readonly` constraint.",
      level: "advanced",
    },
    {
      question: "When would you use `NoInfer<T>`?",
      answer: "When a type parameter appears in several parameters but only one should determine it. Wrapping the others in `NoInfer` (TypeScript 5.4) excludes them from inference, so a wrong value there is reported as an error instead of widening `T` to accept it. Typical cases: default values, initial selections, fallback values.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "generic-group-by",
      title: "Generic groupBy",
      difficulty: "easy",
      language: "typescript",
      prompt: "Implement `groupBy<T>(items: T[], keyOf: (item: T) => string): Record<string, T[]>`. It returns an object whose keys are the results of `keyOf` and whose values are arrays of the items with that key, in their original order.",
      requirements: ["Use a type parameter `T` so the callback and the result are typed", "Preserve the original item order inside each group", "Return an empty object for an empty input"],
      input: `groupBy([1, 2, 3, 4], (n) => (n % 2 === 0 ? "even" : "odd"))`,
      expectedOutput: "{ odd: [ 1, 3 ], even: [ 2, 4 ] }",
      starter: `function groupBy<T>(items: T[], keyOf: (item: T) => string): Record<string, T[]> {
  const groups: Record<string, T[]> = {};
  // Put every item into groups[keyOf(item)]
  return groups;
}
`,
      hints: [
        "Loop over `items` and compute `const key = keyOf(item)`.",
        "Create the array the first time you see a key: `groups[key] ??= []`.",
        "Then `groups[key].push(item)`.",
      ],
      tests: [
        { description: "odd and even numbers", call: `groupBy([1, 2, 3, 4], (n) => (n % 2 === 0 ? "even" : "odd"))`, expected: { odd: [1, 3], even: [2, 4] } },
        { description: "objects grouped by a property", call: `groupBy([{ n: "a", t: "x" }, { n: "b", t: "y" }, { n: "c", t: "x" }], (o) => o.t)`, expected: { x: [{ n: "a", t: "x" }, { n: "c", t: "x" }], y: [{ n: "b", t: "y" }] } },
        { description: "empty input", call: `groupBy([], (x) => String(x))`, expected: {} },
        { description: "strings by first letter", call: `groupBy(["apple", "avocado", "banana"], (s) => s[0])`, expected: { a: ["apple", "avocado"], b: ["banana"] }, hidden: true },
      ],
      solution: `function groupBy<T>(items: T[], keyOf: (item: T) => string): Record<string, T[]> {
  const groups: Record<string, T[]> = {};
  for (const item of items) {
    const key = keyOf(item);
    (groups[key] ??= []).push(item);
  }
  return groups;
}`,
      explanation: "Because the callback is typed `(item: T) => string`, TypeScript infers `T` from `items` first and then types the callback parameter automatically: `(o) => o.t` knows `o` has a `t` property. The result keeps the element type, so `groupBy(users, ...).admin[0].email` is fully checked. Since ES2024 the built-in `Object.groupBy` does the same job and is typed similarly in `lib.es2024`.",
    },
    {
      kind: "code",
      id: "result-helpers",
      title: "A generic Result type with helpers",
      difficulty: "medium",
      language: "typescript",
      prompt: `Model operations that can fail without throwing. Given

\`\`\`ts
type Result<T, E = string> = { ok: true; value: T } | { ok: false; error: E };
\`\`\`

implement \`ok(value)\`, \`err(error)\`, \`mapResult(result, fn)\` (applies \`fn\` to the value of a successful result, passes failures through unchanged) and \`unwrapOr(result, fallback)\` (value if ok, otherwise fallback).`,
      requirements: ["`ok` and `err` build the two variants", "`mapResult` must not call `fn` for failures", "`unwrapOr` returns the fallback for failures"],
      input: `mapResult(ok(2), (n) => n * 10)`,
      expectedOutput: "{ ok: true, value: 20 }",
      starter: `type Result<T, E = string> = { ok: true; value: T } | { ok: false; error: E };

function ok<T>(value: T): Result<T, never> {
  throw new Error("not implemented");
}

function err<E>(error: E): Result<never, E> {
  throw new Error("not implemented");
}

function mapResult<T, U, E>(result: Result<T, E>, fn: (value: T) => U): Result<U, E> {
  throw new Error("not implemented");
}

function unwrapOr<T, E>(result: Result<T, E>, fallback: T): T {
  throw new Error("not implemented");
}
`,
      hints: [
        "`ok` returns `{ ok: true, value }` and `err` returns `{ ok: false, error }`.",
        "In `mapResult`, check `result.ok`: TypeScript narrows the union in each branch.",
        "For failures, return the original `result` object: its type `{ ok: false; error: E }` is assignable to `Result<U, E>`.",
      ],
      tests: [
        { description: "ok builds a success", call: `ok(5)`, expected: { ok: true, value: 5 } },
        { description: "err builds a failure", call: `err("boom")`, expected: { ok: false, error: "boom" } },
        { description: "map a success", call: `mapResult(ok(2), (n) => n * 10)`, expected: { ok: true, value: 20 } },
        { description: "map passes failures through", call: `mapResult(err("boom"), (n) => n * 10)`, expected: { ok: false, error: "boom" } },
        { description: "unwrapOr on success", call: `unwrapOr(ok("v"), "fallback")`, expected: "v" },
        { description: "unwrapOr on failure", call: `unwrapOr(err("x"), 0)`, expected: 0, hidden: true },
        { description: "fn not called for failures", call: `(() => { let calls = 0; mapResult(err("e"), () => { calls++; return 1; }); return calls; })()`, expected: 0, hidden: true },
      ],
      solution: `type Result<T, E = string> = { ok: true; value: T } | { ok: false; error: E };

function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}

function mapResult<T, U, E>(result: Result<T, E>, fn: (value: T) => U): Result<U, E> {
  return result.ok ? ok(fn(result.value)) : result;
}

function unwrapOr<T, E>(result: Result<T, E>, fallback: T): T {
  return result.ok ? result.value : fallback;
}`,
      explanation: "`ok` returns `Result<T, never>` and `err` returns `Result<never, E>`: `never` is assignable to everything, so each helper fits any `Result<T, E>` the caller expects. Checking `result.ok` narrows the discriminated union, so `result.value` is only reachable in the success branch. This is the same shape used by libraries such as neverthrow and by Rust's `Result`.",
    },
    {
      kind: "code",
      id: "lru-cache",
      title: "A generic LRU cache class",
      difficulty: "hard",
      language: "typescript",
      prompt: "Implement `class LruCache<K, V>` with a `constructor(capacity: number)`, `get(key): V | undefined`, `set(key, value): void`, `has(key): boolean` and a `size` getter. When `set` adds a new key and the cache is over capacity, evict the **least recently used** entry. Both `get` and `set` count as a use.",
      requirements: ["Type the keys and values with `K` and `V`", "`get` on a missing key returns `undefined`", "Evict the least recently used entry when capacity is exceeded"],
      input: `const c = new LruCache(2); c.set("a", 1); c.set("b", 2); c.get("a"); c.set("c", 3);`,
      expectedOutput: `"b" was evicted: c.has("b") === false`,
      starter: `class LruCache<K, V> {
  constructor(private capacity: number) {}

  get(key: K): V | undefined {
    return undefined;
  }

  set(key: K, value: V): void {}

  has(key: K): boolean {
    return false;
  }

  get size(): number {
    return 0;
  }
}
`,
      hints: [
        "A `Map` remembers insertion order: its first key is the oldest.",
        "To mark a key as recently used, `delete` it and `set` it again so it moves to the end.",
        "After inserting, if `map.size > capacity`, delete `map.keys().next().value`.",
      ],
      tests: [
        { description: "stores and reads values", call: `(() => { const c = new LruCache(2); c.set("a", 1); return [c.get("a"), c.size]; })()`, expected: [1, 1] },
        { description: "evicts the least recently used key", call: `(() => { const c = new LruCache(2); c.set("a", 1); c.set("b", 2); c.get("a"); c.set("c", 3); return [c.has("a"), c.has("b"), c.has("c")]; })()`, expected: [true, false, true] },
        { description: "updating a key does not grow the cache", call: `(() => { const c = new LruCache(2); c.set("a", 1); c.set("a", 5); c.set("b", 2); return [c.get("a"), c.size]; })()`, expected: [5, 2] },
        { description: "set counts as a use", call: `(() => { const c = new LruCache(2); c.set("a", 1); c.set("b", 2); c.set("a", 3); c.set("c", 4); return [c.has("a"), c.has("b")]; })()`, expected: [true, false], hidden: true },
        { description: "works with non-string keys", call: `(() => { const c = new LruCache(1); const k = { id: 1 }; c.set(k, "x"); return c.get(k); })()`, expected: "x", hidden: true },
      ],
      solution: `class LruCache<K, V> {
  private entries = new Map<K, V>();

  constructor(private capacity: number) {}

  get(key: K): V | undefined {
    if (!this.entries.has(key)) return undefined;
    const value = this.entries.get(key) as V;
    this.entries.delete(key);
    this.entries.set(key, value); // move to most-recent position
    return value;
  }

  set(key: K, value: V): void {
    this.entries.delete(key);
    this.entries.set(key, value);
    if (this.entries.size > this.capacity) {
      const oldest = this.entries.keys().next().value as K;
      this.entries.delete(oldest);
    }
  }

  has(key: K): boolean {
    return this.entries.has(key);
  }

  get size(): number {
    return this.entries.size;
  }
}`,
      explanation: "`Map<K, V>` is itself generic, so the class simply forwards its own type parameters. `Map` iterates in insertion order, which gives O(1) LRU bookkeeping: delete + re-set moves a key to the end, and the first key is always the least recently used. The `as V` is safe because `has` was checked first; it is needed because `V` itself may include `undefined`.",
    },
  ],

  quiz: [
    {
      id: "q-infer-first",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Given `function first<T>(items: T[]): T | undefined`, what is the type of `first([true, false])`?",
      options: ["`any`", "`boolean | undefined`", "`true | undefined`", "`T | undefined`"],
      answer: 1,
      optionNotes: ["Generics never fall back to `any` here: `T` is inferred.", null, "Array elements are widened: `[true, false]` is `boolean[]`.", "`T` is replaced by the inferred type argument at each call."],
      explanation: "`T` is inferred from the argument type `boolean[]`, so the return type is `boolean | undefined`.",
    },
    {
      id: "q-runtime-generic",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "typescript", code: `function wrap<T>(value: T): T[] {\n  return [value];\n}\nconsole.log(wrap<string>("a").length, wrap.length, typeof wrap);` },
      options: ["1 1 function", "1 2 function", "1 1 generic", "It does not compile"],
      answer: 0,
      explanation: "The type parameter is erased: `wrap` is a normal function with one declared parameter, so `wrap.length` is 1. The returned array has one element.",
    },
    {
      id: "q-new-t",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why does `function make<T>(): T { return new T(); }` not compile?",
      options: ["Generic functions cannot return values", "`T` only exists at compile time, so there is no constructor to call", "You must write `new T<T>()`", "Classes cannot be generic"],
      answer: 1,
      explanation: "Type parameters are erased; there is no runtime value named `T` (TS2693). Accept a constructor parameter typed `new () => T` instead.",
    },
    {
      id: "q-const-param",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "With `function f<const T extends readonly string[]>(x: T): T`, what is the type of `f([\"a\", \"b\"])`?",
      options: ["`string[]`", "`(\"a\" | \"b\")[]`", "`readonly [\"a\", \"b\"]`", "`readonly string[]`"],
      answer: 2,
      explanation: "A `const` type parameter infers as if the literal had `as const`, producing a readonly tuple of literal types.",
    },
    {
      id: "q-noinfer",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "In `function pick<T extends string>(options: T[], initial: NoInfer<T>)`, calling `pick([\"a\", \"b\"], \"c\")` is a compile error.",
      answer: true,
      explanation: "`NoInfer` prevents `\"c\"` from becoming an inference candidate, so `T` is `\"a\" | \"b\"` and `\"c\"` is rejected. Without `NoInfer`, `T` would widen to `\"a\" | \"b\" | \"c\"`.",
    },
    {
      id: "q-default-param",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the declaration so `Response` without a type argument means `Response<unknown>`: `interface Response<T ___ unknown> { data: T }` (just the missing symbol)",
      accepted: ["="],
      explanation: "Default type arguments use `=`: `interface Response<T = unknown>`.",
    },
  ],

  recap: [
    "A type parameter (`<T>`) is a variable for a type, filled in at each use site.",
    "TypeScript usually infers type arguments from the arguments you pass.",
    "Interfaces, type aliases and classes can all be generic; defaults use `<T = Default>`.",
    "`const` type parameters (5.0) keep literal types; `NoInfer` (5.4) blocks inference from a position.",
    "Generics are erased: pass constructors or validators when behaviour depends on the type.",
  ],

  flashcards: [
    { id: "fc-type-param", kind: "definition", front: "Type parameter vs type argument?", back: "Parameter: the placeholder in the declaration (`<T>`). Argument: the concrete type supplied or inferred at use (`first<number>`)." },
    { id: "fc-erased", kind: "concept", front: "Why can't you write `new T()`?", back: "Type parameters are erased at compile time. Pass a constructor `ctor: new () => T` instead." },
    { id: "fc-const-tp", kind: "syntax", front: "Preserve literal types from a call argument without `as const`", back: "`function f<const T extends readonly unknown[]>(x: T)` (TypeScript 5.0+)." },
    { id: "fc-noinfer", kind: "syntax", front: "Stop a parameter from influencing inference of T", back: "Type it `NoInfer<T>` (TypeScript 5.4+)." },
    { id: "fc-single-use", kind: "mistake", front: "`function parse<T>(json: string): T` - what is wrong?", back: "`T` appears only in the return type, so it is an unchecked cast. Return `unknown` or take a validator that produces `T`." },
  ],

  references: [
    { label: "TypeScript Handbook: Generics", url: "https://www.typescriptlang.org/docs/handbook/2/generics.html" },
    { label: "TypeScript 5.0 release notes: const type parameters", url: "https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-0.html" },
    { label: "TypeScript 5.4 release notes: NoInfer", url: "https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-4.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Generic constraints                                              */
/* -------------------------------------------------------------------------- */

const genericConstraints: Lesson = {
  slug: "generic-constraints",
  title: "Generic Constraints: Restricting What a Type Parameter Can Be",
  level: "intermediate",
  minutes: 30,
  summary: "Use `extends` to require capabilities from type parameters, relate parameters with `K extends keyof T`, and understand the classic constraint errors.",
  objectives: [
    "Constrain type parameters with `extends` to access properties safely",
    "Relate two type parameters with `K extends keyof T` and return `T[K]`",
    "Decide between a constrained type parameter and a plain union or base type",
    "Diagnose and fix \"could be instantiated with a different subtype\" errors",
  ],
  keyConcepts: ["extends constraint", "keyof constraint", "Indexed access T[K]", "Constraint vs union", "Type parameter in constraint", "Subtype instantiation error"],

  what: `An unconstrained type parameter \`T\` could be **anything**: \`number\`, \`null\`, a function. So inside a generic function you can do almost nothing with a \`T\` value except pass it around. A **constraint** narrows the set of allowed type arguments:

\`\`\`ts
function longest<T extends { length: number }>(a: T, b: T): T
\`\`\`

\`T extends { length: number }\` reads "\`T\` can be any type that has a numeric \`length\`". Inside the function you may use \`a.length\`; callers may pass strings, arrays or any object with \`length\`, and the **exact** type they pass is still returned.

Constraints can also refer to **other** type parameters. The most common form is \`K extends keyof T\`: "\`K\` must be one of the keys of \`T\`".`,

  why: `Constraints let generic code be both **flexible** and **useful**:

- A sorting helper needs values that can be compared; a \`pluck\` helper needs a key that really exists on the object.
- Without a constraint you would have to cast inside the function, losing safety.
- Without generics at all (just accepting \`{ length: number }\`), callers would get back the wider base type and lose their specific type.

\`K extends keyof T\` is the foundation of type-safe property access in real libraries: \`lodash.pick\`, ORM \`select\` clauses, form libraries (\`register("email")\`), typed event emitters and i18n keys all rely on it to turn typos into compile errors.`,

  how: `When a type parameter has a constraint, the checker uses two rules:

1. **At the call site** the inferred (or explicit) type argument must be **assignable to the constraint**. Otherwise you get an error such as \`Argument of type 'number' is not assignable to parameter of type '{ length: number; }'\`.
2. **Inside the function** a value of type \`T\` is treated as having at least the members of its constraint (the checker uses the constraint as the *apparent type*), so \`a.length\` is allowed.

Crucially, the body must work for **every** type that satisfies the constraint, not just the constraint itself. That is why you cannot return a plain \`{ length: 0 }\` where \`T\` is expected: the caller might have chosen \`T = string[]\`.

For \`K extends keyof T\`, the return type \`T[K]\` (an *indexed access type*) is resolved per call: \`get(user, "id")\` returns \`number\`, \`get(user, "name\")\` returns \`string\`.`,

  subtopics: [
    {
      title: "Constraining to a shape",
      body: `Any type can be a constraint: an object shape, a primitive (\`T extends string\`), a union (\`T extends string | number\`), a function type or a class instance type. Constraining to a primitive has a side effect worth knowing: it makes inference **keep literal types**, because the checker assumes you care about the specific value.`,
      code: {
        language: "typescript",
        code: `function longest<T extends { length: number }>(a: T, b: T): T {
  return a.length >= b.length ? a : b;
}
longest("apple", "fig");      // T = string
longest([1, 2], [3]);         // T = number[]
longest(10, 20);
// error TS2345: Argument of type 'number' is not assignable to parameter of type '{ length: number; }'.

function tag<T extends string>(value: T) { return value; }
const t = tag("draft");       // "draft" (literal kept because of the string constraint)`,
      },
    },
    {
      title: "`K extends keyof T`: relating two type parameters",
      body: `A constraint can mention an earlier type parameter. \`keyof T\` is the union of \`T\`'s property names, so \`K extends keyof T\` guarantees that \`obj[key]\` is valid, and \`T[K]\` gives the precise property type. With an array of keys (\`K[]\`), \`K\` becomes a union of the keys passed, which is what makes a typed \`pick\` possible.`,
      code: {
        language: "typescript",
        code: `function get<T, K extends keyof T>(obj: T, key: K): T[K] {
  return obj[key];
}

const user = { id: 1, name: "Ada", admin: true };
get(user, "name");   // string
get(user, "admin");  // boolean
get(user, "email");
// error TS2345: Argument of type '"email"' is not assignable to parameter of type '"id" | "name" | "admin"'.`,
      },
    },
    {
      title: "Constraint vs union vs base type",
      body: `You do not always need a type parameter. Ask: **does the caller need back the exact type they passed?**

- If no, a plain parameter type is simpler: \`function len(x: { length: number }): number\`.
- If yes, use a constrained type parameter: \`function longest<T extends { length: number }>(a: T, b: T): T\`.

Also beware of union *parameters* versus constrained *type parameters*. \`(items: string[] | number[])\` cannot be \`.map\`ped with a single callback type in older versions and does not tell the caller which variant came back, while \`<T extends string | number>(items: T[]): T\` keeps the exact element type.`,
      code: {
        language: "typescript",
        code: `// No relationship needed: plain type is best
function size(x: { length: number }): number { return x.length; }

// Relationship needed: the caller gets their own type back
function shortest<T extends { length: number }>(items: T[]): T | undefined {
  return items.reduce<T | undefined>((min, x) => (min === undefined || x.length < min.length ? x : min), undefined);
}
const word = shortest(["tree", "a", "bush"]); // string | undefined, not { length: number }`,
      },
    },
    {
      title: "\"could be instantiated with a different subtype\"",
      body: `This famous error (TS2322) appears when you return or assign a value of the **constraint type** where \`T\` is required. The checker reminds you that \`T\` is chosen by the caller and may be a **subtype** with more properties, so a value that only satisfies the constraint is not necessarily a \`T\`.

Fixes, in order of preference: return the constraint type instead of \`T\`; build the result from the \`T\` value you received (e.g. \`{ ...input, id }\`); or take a factory function from the caller.`,
      code: {
        language: "typescript",
        code: `function withId<T extends { id: number }>(): T {
  return { id: 0 };
  // error TS2322: Type '{ id: number; }' is not assignable to type 'T'.
  //   '{ id: number; }' is assignable to the constraint of type 'T', but 'T' could be
  //   instantiated with a different subtype of constraint '{ id: number; }'.
}

// Fix: derive the result from a T you were given
function withNewId<T extends { id: number }>(item: T, id: number): T {
  return { ...item, id };
}`,
      },
    },
  ],

  syntax: {
    body: "Constraints are written with `extends` inside the angle brackets. A constraint may reference earlier type parameters, and a parameter can have both a constraint and a default.",
    code: {
      language: "typescript",
      code: `function f<T extends { length: number }>(x: T): T { return x; }

function get<T, K extends keyof T>(obj: T, key: K): T[K] { return obj[key]; }

function merge<T extends object, U extends object>(a: T, b: U): T & U {
  return { ...a, ...b };
}

// constraint + default
interface Repository<TEntity extends { id: string } = { id: string }> {
  findById(id: string): Promise<TEntity | null>;
}`,
    },
  },

  examples: [
    {
      id: "longest-constraint",
      title: "Requiring a `length` property",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `function longest<T extends { length: number }>(a: T, b: T): T {
  return a.length >= b.length ? a : b;
}

console.log(longest("apple", "fig"));
console.log(longest([1, 2], [1, 2, 3]));
console.log(longest({ length: 5, label: "custom" }, { length: 2, label: "short" }));
// longest(10, 20); // compile error: number has no 'length'`,
      expectedOutput: `apple
[ 1, 2, 3 ]
{ length: 5, label: 'custom' }`,
      explanation: "Inside `longest` the constraint makes `a.length` legal. Each call keeps the caller's specific type: strings return a string, arrays an array, and the custom object keeps its `label` property in the result type.",
    },
    {
      id: "keyof-get",
      title: "`K extends keyof T` for safe property access",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `function getProperty<T, K extends keyof T>(obj: T, key: K): T[K] {
  return obj[key];
}

const user = { id: 7, name: "Ada", admin: true };

const name = getProperty(user, "name");   // string
const id = getProperty(user, "id");       // number
const admin = getProperty(user, "admin"); // boolean
// getProperty(user, "email"); // error: '"email"' is not assignable to '"id" | "name" | "admin"'

console.log(name.toUpperCase(), id + 1, !admin);`,
      expectedOutput: "ADA 8 false",
      explanation: "`keyof typeof user` is `\"id\" | \"name\" | \"admin\"`, so `K` can only be one of those strings. The return type `T[K]` is looked up per call, which is why `name.toUpperCase()` and `id + 1` are both type-checked correctly.",
    },
    {
      id: "typed-pick",
      title: "A typed `pick` with an array of keys",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `function pick<T extends object, K extends keyof T>(obj: T, keys: readonly K[]): Pick<T, K> {
  const result = {} as Pick<T, K>;
  for (const key of keys) {
    if (key in obj) result[key] = obj[key];
  }
  return result;
}

const user = { id: 7, name: "Ada", email: "ada@example.com", passwordHash: "x9f..." };

const publicUser = pick(user, ["id", "name"]); // { id: number; name: string }
console.log(publicUser);
console.log(Object.keys(publicUser).includes("passwordHash"));`,
      expectedOutput: `{ id: 7, name: 'Ada' }
false`,
      explanation: "Passing `[\"id\", \"name\"]` infers `K = \"id\" | \"name\"`, and the built-in `Pick<T, K>` mapped type (see the *Utility types* lesson) builds the result type from it. Accessing `publicUser.passwordHash` would be a compile error. The `{} as Pick<T, K>` assertion is the usual, contained escape hatch for building such objects.",
    },
    {
      id: "sort-by-key",
      title: "Constraining the key and the value type",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `type Comparable = string | number;

// Only keys whose values are comparable are allowed.
type ComparableKeys<T> = { [K in keyof T]: T[K] extends Comparable ? K : never }[keyof T];

function sortBy<T, K extends ComparableKeys<T>>(items: readonly T[], key: K): T[] {
  return [...items].sort((a, b) => {
    const x = a[key] as Comparable;
    const y = b[key] as Comparable;
    return x < y ? -1 : x > y ? 1 : 0;
  });
}

const products = [
  { title: "Mouse", price: 25, tags: ["usb"] },
  { title: "Desk", price: 300, tags: ["office"] },
  { title: "Cable", price: 5, tags: [] as string[] },
];

console.log(sortBy(products, "price").map((p) => p.title));
console.log(sortBy(products, "title").map((p) => p.price));
// sortBy(products, "tags"); // error: '"tags"' is not assignable to '"title" | "price"'`,
      expectedOutput: `[ 'Cable', 'Mouse', 'Desk' ]
[ 5, 300, 25 ]`,
      explanation: "The constraint `K extends ComparableKeys<T>` is computed from `T`: a mapped type keeps only keys whose value is a string or number (mapped and conditional types are covered in module 8). Sorting by `tags` is rejected at compile time instead of producing nonsense at runtime. Copying with `[...items]` keeps the function free of side effects.",
    },
    {
      id: "typed-emitter",
      title: "Real-world: a typed event emitter",
      level: "real-world",
      language: "typescript",
      runnable: true,
      code: `type AppEvents = {
  login: { userId: string };
  logout: { userId: string; reason: string };
};

class Emitter<E extends Record<string, unknown>> {
  private handlers = new Map<keyof E, Array<(payload: never) => void>>();

  on<K extends keyof E>(event: K, handler: (payload: E[K]) => void): void {
    const list = this.handlers.get(event) ?? [];
    list.push(handler as (payload: never) => void);
    this.handlers.set(event, list);
  }

  emit<K extends keyof E>(event: K, payload: E[K]): void {
    for (const handler of this.handlers.get(event) ?? []) {
      (handler as (payload: E[K]) => void)(payload);
    }
  }
}

const bus = new Emitter<AppEvents>();
bus.on("login", (p) => console.log("login:", p.userId));
bus.on("logout", (p) => console.log("logout:", p.userId, "because", p.reason));

bus.emit("login", { userId: "u1" });
bus.emit("logout", { userId: "u1", reason: "timeout" });
// bus.emit("login", { id: "u1" });  // error: 'id' does not exist in type '{ userId: string; }'
// bus.emit("signup", {});            // error: '"signup"' is not assignable to '"login" | "logout"'`,
      expectedOutput: `login: u1
logout: u1 because timeout`,
      explanation: "`E extends Record<string, unknown>` requires an event map; `K extends keyof E` ties each event name to its payload type `E[K]`, so handlers get typed payloads without annotations. Note that `AppEvents` is a `type` alias: object type aliases satisfy an index-signature constraint implicitly, while an `interface` would not (TS2344), a subtle but common surprise.",
    },
  ],

  internals: `### Constraints during checking

Each type parameter stores its constraint. When the checker needs the members of a value typed \`T\` (for \`a.length\`), it asks for the **apparent type**, which for a type parameter is its constraint (or \`unknown\` when unconstrained, which is why nothing is allowed on a bare \`T\` under \`strict\`).

At a call site, inference runs first without looking at constraints; afterwards, each inferred type argument is checked against its constraint (with earlier type arguments substituted in, so \`keyof T\` becomes \`"id" | "name"\`). If inference produces nothing, the **constraint itself** becomes the type argument, which is why an empty call like \`pick(user, [])\` infers \`K\` as \`never\`.

### Why \`T\` is not its constraint

Assignability **to** a type parameter is deliberately strict: almost nothing except another \`T\` (or \`never\`, or \`any\`) is assignable to \`T\`, because the checker must prove the body correct for **all** valid instantiations at once. Assignability **from** \`T\` uses its constraint: a \`T extends { id: number }\` is assignable to \`{ id: number }\`. This asymmetry explains the "different subtype" error.

### Deferred indexed access

\`T[K]\` with generic \`T\` and \`K\` stays **deferred** inside the function: it is not resolved until the call site supplies concrete types. Inside the body, \`obj[key]\` has type \`T[K]\`, and writes like \`result[key] = obj[key]\` are allowed because both sides are the same deferred type.`,

  mistakes: [
    {
      title: "Returning a constraint-typed value as `T`",
      explanation: "A value that only satisfies the constraint is not necessarily the caller's `T`. Return the constraint type, or build the result from the `T` you received.",
      wrong: { language: "typescript", code: `function reset<T extends { count: number }>(state: T): T {\n  return { count: 0 };\n  // TS2322: ... 'T' could be instantiated with a different subtype of constraint '{ count: number; }'\n}` },
      right: { language: "typescript", code: `function reset<T extends { count: number }>(state: T): T {\n  return { ...state, count: 0 }; // keeps every other property of T\n}` },
    },
    {
      title: "Using `string` for keys instead of `keyof T`",
      explanation: "`key: string` makes every typo compile and forces a cast or an index signature. Constrain the key to `keyof T` so the compiler checks it and returns the precise property type.",
      wrong: { language: "typescript", code: `function get<T>(obj: T, key: string) {\n  return (obj as any)[key]; // any, typos accepted\n}` },
      right: { language: "typescript", code: `function get<T, K extends keyof T>(obj: T, key: K): T[K] {\n  return obj[key];\n}` },
    },
    {
      title: "Adding a type parameter when a plain type would do",
      explanation: "`function count<T extends unknown[]>(items: T): number` gains nothing over `(items: unknown[]): number` because `T` is never used again. Use constraints only when the exact type must flow somewhere.",
      wrong: { language: "typescript", code: `function count<T extends unknown[]>(items: T): number { return items.length; }` },
      right: { language: "typescript", code: `function count(items: readonly unknown[]): number { return items.length; }` },
    },
    {
      title: "Constraining an event map with an interface",
      explanation: "Interfaces are not given an implicit index signature, so `interface Events { login: {...} }` fails `E extends Record<string, unknown>` with TS2344. Use a `type` alias for such maps, or constrain with `E extends object` / `{ [K in keyof E]: unknown }`.",
    },
  ],

  bestPractices: [
    "Add a constraint only for what the body actually uses (`{ length: number }`, not a full `Array` type).",
    "Use `K extends keyof T` and return `T[K]` for any helper that reads properties by name.",
    "Prefer `readonly K[]` / `readonly T[]` parameters: they accept both mutable and readonly arrays.",
    "When you hit \"could be instantiated with a different subtype\", build results from the input `T` rather than casting.",
    "If the caller does not need its own type back, drop the type parameter and use a plain parameter type.",
  ],

  interview: [
    {
      question: "What does `T extends X` mean in a type parameter list?",
      answer: "It is a constraint: callers may only supply type arguments assignable to `X`, and inside the generic code values of type `T` can use the members of `X`. Unlike class `extends`, it does not mean inheritance; any structurally compatible type qualifies.",
      level: "beginner",
    },
    {
      question: "Explain `function get<T, K extends keyof T>(obj: T, key: K): T[K]`.",
      answer: "`keyof T` is the union of `T`'s keys, so `K` must be one of them, which makes `obj[key]` valid and rejects typos. `T[K]` is an indexed access type giving the property's type, resolved per call: with `key = \"id\"` the result is `T[\"id\"]`. If `K` is a union (from an array of keys) the result is the union of those property types.",
      level: "intermediate",
    },
    {
      question: "Why does TypeScript say a value \"is assignable to the constraint of type 'T', but 'T' could be instantiated with a different subtype\"?",
      answer: "Because generic code must be valid for every possible `T`. The caller chooses `T`, which can be a subtype with extra or narrower properties (`{ id: 1; name: string }`). A value that only matches the constraint (`{ id: number }`) is therefore not guaranteed to be a `T`. Return the constraint type, derive the value from an input of type `T`, or accept a factory.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "index-by",
      title: "Index records by a key",
      difficulty: "easy",
      language: "typescript",
      prompt: "Implement `indexBy<T, K extends keyof T>(items: T[], key: K): Record<string, T>` that returns an object mapping `String(item[key])` to the item. If two items share a key, the **last** one wins.",
      requirements: ["Constrain the key with `keyof T`", "Convert key values to strings with `String`", "Later items overwrite earlier ones with the same key"],
      input: `indexBy([{ id: 1, n: "a" }, { id: 2, n: "b" }], "id")`,
      expectedOutput: "{ '1': { id: 1, n: 'a' }, '2': { id: 2, n: 'b' } }",
      starter: `function indexBy<T, K extends keyof T>(items: T[], key: K): Record<string, T> {
  return {};
}
`,
      hints: [
        "Start with `const result: Record<string, T> = {};`.",
        "For each item, `result[String(item[key])] = item;`.",
      ],
      tests: [
        { description: "index by numeric id", call: `indexBy([{ id: 1, n: "a" }, { id: 2, n: "b" }], "id")`, expected: { "1": { id: 1, n: "a" }, "2": { id: 2, n: "b" } } },
        { description: "index by string key", call: `indexBy([{ code: "PT", name: "Portugal" }], "code")`, expected: { PT: { code: "PT", name: "Portugal" } } },
        { description: "last one wins", call: `indexBy([{ k: "x", v: 1 }, { k: "x", v: 2 }], "k")`, expected: { x: { k: "x", v: 2 } }, hidden: true },
        { description: "empty input", call: `indexBy([], "id")`, expected: {}, hidden: true },
      ],
      solution: `function indexBy<T, K extends keyof T>(items: T[], key: K): Record<string, T> {
  const result: Record<string, T> = {};
  for (const item of items) {
    result[String(item[key])] = item;
  }
  return result;
}`,
      explanation: "`K extends keyof T` lets callers pass only real property names (`indexBy(users, \"emial\")` fails to compile), and `item[key]` is typed `T[K]`. `String(...)` is needed because object keys are always strings at runtime, whatever the property type.",
    },
    {
      kind: "code",
      id: "merge-defaults",
      title: "Merge defaults without losing the type",
      difficulty: "medium",
      language: "typescript",
      prompt: "Implement `mergeDefaults<T extends object>(defaults: T, overrides: Partial<T>): T`. It returns a **new** object containing every default, replaced by the override where the override value is not `undefined`. It must not mutate either argument.",
      requirements: ["Constrain `T` to objects", "Ignore override values that are `undefined`", "Do not mutate `defaults` or `overrides`"],
      input: `mergeDefaults({ retries: 3, timeout: 1000 }, { timeout: 500 })`,
      expectedOutput: "{ retries: 3, timeout: 500 }",
      starter: `function mergeDefaults<T extends object>(defaults: T, overrides: Partial<T>): T {
  return defaults;
}
`,
      hints: [
        "Start from a copy: `const result = { ...defaults };`.",
        "Loop with `for (const key of Object.keys(overrides) as (keyof T)[])`.",
        "Skip keys whose override value is `undefined`; otherwise assign `result[key] = overrides[key] as T[keyof T]`.",
      ],
      tests: [
        { description: "override one value", call: `mergeDefaults({ retries: 3, timeout: 1000 }, { timeout: 500 })`, expected: { retries: 3, timeout: 500 } },
        { description: "undefined overrides are ignored", call: `mergeDefaults({ a: 1, b: 2 }, { a: undefined, b: 5 })`, expected: { a: 1, b: 5 } },
        { description: "defaults are not mutated", call: `(() => { const d = { a: 1 }; mergeDefaults(d, { a: 2 }); return d.a; })()`, expected: 1 },
        { description: "returns a new object", call: `(() => { const d = { a: 1 }; return mergeDefaults(d, {}) === d; })()`, expected: false, hidden: true },
        { description: "falsy values still override", call: `mergeDefaults({ debug: true, level: 3 }, { debug: false, level: 0 })`, expected: { debug: false, level: 0 }, hidden: true },
      ],
      solution: `function mergeDefaults<T extends object>(defaults: T, overrides: Partial<T>): T {
  const result = { ...defaults };
  for (const key of Object.keys(overrides) as (keyof T)[]) {
    const value = overrides[key];
    if (value !== undefined) {
      result[key] = value as T[keyof T];
    }
  }
  return result;
}`,
      explanation: "The `object` constraint allows spreading; `Partial<T>` lets callers override any subset of keys with correctly typed values. `Object.keys` returns `string[]` (an object may have extra keys at runtime), so the cast to `(keyof T)[]` is a deliberate, local assertion. Checking `!== undefined` instead of truthiness keeps valid falsy overrides such as `false` and `0`. Returning `result` (built from `defaults: T`) avoids the \"different subtype\" error.",
    },
    {
      kind: "self-check",
      id: "fix-subtype-error",
      title: "Fix the \"different subtype\" error",
      difficulty: "medium",
      language: "typescript",
      prompt: `This function fails to compile with TS2322. Explain why, then write two different fixes.

\`\`\`ts
interface Entity { id: string; createdAt: Date }

function touch<T extends Entity>(entity: T): T {
  return { id: entity.id, createdAt: new Date() };
}
\`\`\``,
      requirements: ["Explain the error in one or two sentences", "Fix 1: keep the generic signature", "Fix 2: change the signature"],
      hints: ["What if the caller passes a `User` that also has `email`?", "Spreading the input keeps every property of `T`."],
      checklist: [
        "Explanation mentions that `T` may be a subtype of `Entity` with more properties, so `{ id, createdAt }` is not a `T`",
        "Fix 1 returns `{ ...entity, createdAt: new Date() }` and keeps `<T extends Entity>(entity: T): T`",
        "Fix 2 drops the type parameter: `function touch(entity: Entity): Entity` (callers lose their specific type)",
        "You can state which fix is better for callers who pass a `User` and need `email` afterwards (Fix 1)",
      ],
      solution: `interface Entity { id: string; createdAt: Date }

// Fix 1: derive the result from the T we received
function touch<T extends Entity>(entity: T): T {
  return { ...entity, createdAt: new Date() };
}

// Fix 2: no generic; return the base type
function touchBase(entity: Entity): Entity {
  return { id: entity.id, createdAt: new Date() };
}`,
      explanation: "The caller chooses `T`. With `T = User` (`Entity` plus `email`), the original body would return an object without `email` while claiming it is a `User`. Spreading the input preserves every property of whatever `T` is; the checker accepts `{ ...entity, createdAt }` as `T` because the spread of `T` with a property of the same type is still `T`.",
    },
  ],

  quiz: [
    {
      id: "q-constraint-call",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "Given `function longest<T extends { length: number }>(a: T, b: T): T`, which call fails to compile?",
      options: ["`longest(\"ab\", \"c\")`", "`longest([1], [2, 3])`", "`longest(3, 4)`", "`longest({ length: 1 }, { length: 2 })`"],
      answer: 2,
      explanation: "`number` has no `length` property, so it does not satisfy the constraint. Strings, arrays and objects with `length` do.",
    },
    {
      id: "q-keyof-return",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "With `function get<T, K extends keyof T>(o: T, k: K): T[K]` and `const cfg = { port: 80, host: \"x\" }`, what is the type of `get(cfg, \"port\")`?",
      options: ["`unknown`", "`number`", "`string | number`", "`\"port\"`"],
      answer: 1,
      explanation: "`K` is inferred as `\"port\"`, and `T[\"port\"]` is `number`. The union `string | number` would only appear with `K = keyof T`.",
    },
    {
      id: "q-subtype-error",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "Why is `function make<T extends { id: number }>(): T { return { id: 1 }; }` rejected?",
      options: ["Generic functions cannot return object literals", "`T` might be a subtype with more required properties, so `{ id: 1 }` is not necessarily a `T`", "`id` must be a string", "The constraint must use `implements`"],
      answer: 1,
      explanation: "The checker must prove the body correct for every `T` that satisfies the constraint. `{ id: 1 }` satisfies the constraint but not, for example, `T = { id: number; name: string }`.",
    },
    {
      id: "q-output-pick",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "typescript", code: `function pluck<T, K extends keyof T>(items: T[], key: K): T[K][] {\n  return items.map((item) => item[key]);\n}\nconsole.log(pluck([{ a: 1, b: "x" }, { a: 2, b: "y" }], "b"));` },
      options: ["[ 'x', 'y' ]", "[ 1, 2 ]", "[ { b: 'x' }, { b: 'y' } ]", "It does not compile"],
      answer: 0,
      explanation: "`K` is `\"b\"`, so the function maps each item to its `b` property. The result type is `string[]`.",
    },
    {
      id: "q-type-vs-interface-constraint",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "An `interface Events { a: { x: number } }` satisfies the constraint `E extends Record<string, unknown>`.",
      answer: false,
      explanation: "Interfaces do not get an implicit index signature, so they are not assignable to `Record<string, unknown>` (TS2344). An equivalent `type` alias does satisfy it.",
    },
    {
      id: "q-keyof-keyword",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the constraint so `K` must be a property name of `T`: `function f<T, K extends _____ T>(o: T, k: K)`",
      accepted: ["keyof"],
      explanation: "`keyof T` produces the union of `T`'s property names.",
    },
  ],

  recap: [
    "`T extends X` restricts type arguments to types assignable to `X` and lets the body use `X`'s members.",
    "`K extends keyof T` relates two parameters; `T[K]` returns the exact property type.",
    "Use a type parameter only if the caller needs their specific type back; otherwise use a plain type.",
    "Nothing but a `T` is assignable to `T`: build results from inputs to avoid the \"different subtype\" error.",
    "Constraints can be computed from other type parameters (e.g. only keys with comparable values).",
  ],

  flashcards: [
    { id: "fc-constraint", kind: "definition", front: "Generic constraint", back: "`<T extends X>`: `T` must be assignable to `X`; inside the generic, `T` has at least `X`'s members." },
    { id: "fc-keyof-k", kind: "syntax", front: "Type-safe property getter signature", back: "`function get<T, K extends keyof T>(obj: T, key: K): T[K]`" },
    { id: "fc-subtype", kind: "mistake", front: "\"'T' could be instantiated with a different subtype of constraint\"", back: "You returned a constraint-shaped value where `T` is required. Build it from the `T` input (`{ ...input, x }`) or return the constraint type." },
    { id: "fc-interface-index", kind: "concept", front: "Why doesn't my interface satisfy `Record<string, unknown>`?", back: "Interfaces have no implicit index signature; object type aliases do. Use `type` for such maps." },
  ],

  references: [
    { label: "TypeScript Handbook: Generic constraints", url: "https://www.typescriptlang.org/docs/handbook/2/generics.html#generic-constraints" },
    { label: "TypeScript Handbook: Keyof type operator", url: "https://www.typescriptlang.org/docs/handbook/2/keyof-types.html" },
    { label: "TypeScript Handbook: Indexed access types", url: "https://www.typescriptlang.org/docs/handbook/2/indexed-access-types.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const genericsModule: Module = {
  slug: "generics",
  title: "Generics",
  level: "intermediate",
  introduction: "Generics let you write a function, interface or class once and use it with many types, without falling back to `any`. This module covers type parameters, how TypeScript infers type arguments, generic classes and interfaces, defaults, the TypeScript 5.x `const` type parameters and `NoInfer`, and then constraints, which let generic code require capabilities such as a `length` property or a valid key of another type.",
  objectives: [
    "Write generic functions, interfaces and classes that preserve input-output type relationships",
    "Predict how TypeScript infers type arguments and steer inference with `const` and `NoInfer`",
    "Constrain type parameters with `extends` and `keyof`",
    "Explain why generics are erased and design APIs that pass runtime values when needed",
  ],
  lessons: [generics, genericConstraints],
  quiz: [
    {
      id: "m6-why-generics",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the main advantage of `function id<T>(x: T): T` over `function id(x: any): any`?",
      options: ["It runs faster", "The caller gets back the same type it passed in", "It validates the value at runtime", "It prevents `null` from being passed"],
      answer: 1,
      explanation: "A type parameter captures the argument's type and returns it, keeping type information. `any` discards it. Neither version adds runtime checks.",
    },
    {
      id: "m6-erasure",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`Stack<number>` and `Stack<string>` compile to two different JavaScript classes.",
      answer: false,
      explanation: "Generics are erased. There is one `Stack` class at runtime; type arguments only exist during type checking.",
    },
    {
      id: "m6-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "typescript", code: `function last<T>(items: readonly T[], fallback: T): T {\n  return items.length ? items[items.length - 1] : fallback;\n}\nconsole.log(last([], "none"), last([1, 2], 0));` },
      options: ["none 2", "undefined 2", "none 0", "It does not compile"],
      answer: 0,
      explanation: "The empty array returns the fallback `\"none\"`; the second call returns the last element `2`.",
    },
    {
      id: "m6-keyof",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You want `sortBy(users, \"createdAt\")` to reject misspelled keys at compile time. Which signature fits?",
      options: ["`sortBy(items: any[], key: string)`", "`sortBy<T>(items: T[], key: string)`", "`sortBy<T, K extends keyof T>(items: T[], key: K)`", "`sortBy<T extends string>(items: T[], key: T)`"],
      answer: 2,
      explanation: "`K extends keyof T` restricts the key to real property names of the element type.",
    },
    {
      id: "m6-const",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements about TypeScript 5.x inference features are true? (Select all that apply)",
      options: [
        "`<const T>` infers literal and readonly tuple types from literal arguments",
        "`NoInfer<T>` excludes a position from type argument inference",
        "`<const T>` makes the returned value frozen at runtime",
        "`NoInfer` was added in TypeScript 5.4",
      ],
      answers: [0, 1, 3],
      explanation: "Both features are compile-time only. `const` type parameters (5.0) change inference, not runtime behaviour; nothing is frozen.",
    },
    {
      id: "m6-subtype",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "`function clear<T extends { items: unknown[] }>(x: T): T { return { items: [] }; }` fails to compile. Which body fixes it while keeping the signature?",
      options: ["`return { items: [] } as any;`", "`return { ...x, items: [] };`", "`return x.items = [];`", "`return {} as T;`"],
      answer: 1,
      optionNotes: ["Compiles, but silently drops other properties of `T`: the type lies.", null, "That returns the array, not `T`.", "Compiles, but returns an object missing every property: a lie to the compiler."],
      explanation: "Spreading `x` keeps every property of the caller's `T` and replaces only `items`, so the result really is a `T`.",
    },
  ],
  assignment: {
    title: "Build a typed in-memory repository",
    brief: "Implement a generic `Repository<T extends { id: string }>` class for an in-memory data store, the kind used in tests and prototypes before a real database is plugged in. It must be fully type-safe for any entity type.",
    requirements: [
      "`create(entity: T)`, `findById(id: string): T | undefined`, `update(id, changes: Partial<Omit<T, \"id\">>)` and `delete(id): boolean`",
      "`findBy<K extends keyof T>(key: K, value: T[K]): T[]` that only accepts real keys and matching value types",
      "`sortBy` helper restricted to keys with string or number values",
      "Use it with at least two entity types (e.g. `User` and `Product`) in the same file",
    ],
    acceptanceCriteria: [
      "`tsc --noEmit --strict` passes with no `any` in the repository implementation",
      "`repo.findBy(\"emial\", \"x\")` and `repo.findBy(\"age\", \"thirty\")` are compile errors",
      "`update` cannot change the `id`",
      "A small script demonstrates create, find, update, delete and sort with logged output",
    ],
    stretchGoals: ["Return a `Result<T, \"NOT_FOUND\">` from `update` instead of throwing", "Add an `onChange` typed event emitter to the repository"],
  },
  summary: [
    "Type parameters relate input and output types; inference usually fills them in.",
    "Interfaces, type aliases and classes can be generic, with defaults for common cases.",
    "`const` type parameters and `NoInfer` give fine control over inference in TypeScript 5.x.",
    "Constraints (`extends`, `keyof`) restrict type arguments and unlock safe property access.",
    "Generics are erased: pass constructors or validators when runtime behaviour depends on the type.",
  ],
};

export default genericsModule;
