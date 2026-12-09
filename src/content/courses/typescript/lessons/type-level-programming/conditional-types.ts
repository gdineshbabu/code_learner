import type { Lesson } from "@/types/content";

const conditionalTypes: Lesson = {
  slug: "conditional-types",
  title: "Conditional Types: if/else for the Type System",
  level: "advanced",
  minutes: 35,
  summary: "Choose between types with `T extends U ? X : Y`, extract parts of types with `infer`, and understand distribution over unions.",
  objectives: [
    "Read and write conditional types of the form `T extends U ? X : Y`",
    "Extract inner types with `infer` (return types, promise values, array elements)",
    "Predict when a conditional type distributes over a union and how to prevent it",
    "Re-implement built-in utilities such as `ReturnType`, `Awaited` and `Exclude`",
  ],
  keyConcepts: ["Conditional type", "extends as assignability test", "infer", "Distributive conditional types", "[T] extends [U]", "Deferred evaluation", "Recursive conditional types"],

  what: `A **conditional type** picks one of two types based on an assignability test:

\`\`\`ts
type IsString<T> = T extends string ? "yes" : "no";
\`\`\`

Read it as: *"if \`T\` is assignable to \`string\`, the result is \`\"yes\"\`, otherwise \`\"no\"\`"*. It is the type-level equivalent of the ternary operator, and it is the foundation of almost every advanced utility type: \`ReturnType\`, \`Awaited\`, \`Exclude\`, \`Extract\` and \`Parameters\` are all conditional types in \`lib.es5.d.ts\`.

Inside the \`extends\` clause you can declare a type variable with **\`infer\`** to capture part of the tested type, for example the element type of an array or the value inside a \`Promise\`.`,

  why: `Real APIs often return different types depending on their inputs: a \`find\` that returns \`T | undefined\`, a \`fetch\` wrapper whose result depends on a \`parse\` option, a library that unwraps promises. Without conditional types you would have to write many overloads or fall back to \`any\`.

Conditional types let you **compute** a type from another type, so the relationship stays correct when the input changes. Libraries such as Zod (\`z.infer<typeof schema>\`), tRPC, Prisma and React's typings rely on them to derive types from values instead of making you declare everything twice. Reading them fluently is essential for understanding library type errors in production code.`,

  how: `When the checker meets \`T extends U ? X : Y\`:

1. If \`T\` is still a **generic type parameter** (not yet known), evaluation is **deferred**: the conditional type stays unresolved until \`T\` is instantiated at a call site.
2. Once \`T\` is concrete, the checker tests whether \`T\` is assignable to \`U\`. If yes, the result is \`X\`; if it is definitely not, the result is \`Y\`.
3. While testing, any \`infer R\` placeholders in \`U\` are **inferred** from \`T\` (the same inference algorithm used for generic function calls), and \`R\` is available in the true branch.
4. If the checked type is a **naked type parameter** and it is instantiated with a **union**, the conditional is applied to **each member separately** and the results are unioned. This is called **distribution**.

All of this happens only at compile time. The emitted JavaScript is unaffected; runtime code must still produce values that match whatever type the conditional computes.`,

  subtopics: [
    {
      title: "extends means 'is assignable to'",
      body: `In a conditional type, \`extends\` is not about classes. It asks the same question as an assignment: *could a value of type \`T\` be stored in a variable of type \`U\`?* So \`"a" extends string\` is true, \`{ id: 1, name: "x" } extends { id: number }\` is true (extra properties are fine structurally), and \`string extends "a"\` is false.

Two special cases: \`any\` produces the **union of both branches** (\`any extends string ? 1 : 2\` is \`1 | 2\`), and \`never\` as a naked type parameter produces \`never\` (an empty union distributes over zero members).`,
      code: {
        language: "typescript",
        code: `type A = "a" extends string ? true : false;              // true
type B = string extends "a" ? true : false;              // false
type C = { id: 1; name: "x" } extends { id: number } ? true : false; // true
type D = any extends string ? 1 : 2;                     // 1 | 2`,
      },
    },
    {
      title: "Extracting types with infer",
      body: `\`infer R\` declares a fresh type variable inside the \`extends\` clause. The checker infers it by matching \`T\` against the pattern. If the match succeeds, \`R\` holds the captured part. You can add a constraint with \`infer R extends string\` (TypeScript 4.7+), which makes the match fail unless the inferred type satisfies the constraint.

When a pattern contains several overload signatures, \`infer\` uses the **last** overload, which is why \`ReturnType\` of an overloaded function can be surprising.`,
      code: {
        language: "typescript",
        code: `type ElementOf<T> = T extends readonly (infer E)[] ? E : never;
type MyReturnType<T> = T extends (...args: any[]) => infer R ? R : never;
type FirstArg<T> = T extends (first: infer A, ...rest: any[]) => any ? A : never;
type NumericId<T> = T extends { id: infer I extends number } ? I : never;

type E1 = ElementOf<string[]>;                       // string
type R1 = MyReturnType<() => Promise<number>>;       // Promise<number>
type F1 = FirstArg<(name: string, age: number) => void>; // string
type N1 = NumericId<{ id: 42 }>;                     // 42
type N2 = NumericId<{ id: "42" }>;                   // never`,
      },
    },
    {
      title: "Distributive conditional types",
      body: `When the checked type is a **naked** type parameter (just \`T\`, not \`T[]\` or \`[T]\`) and you pass a union, the conditional runs once per member:

\`ToArray<string | number>\` with \`type ToArray<T> = T extends any ? T[] : never\` becomes \`string[] | number[]\`, not \`(string | number)[]\`.

Distribution is what makes \`Exclude<T, U> = T extends U ? never : T\` work: each member that matches \`U\` becomes \`never\` and disappears from the union. To **disable** distribution, wrap both sides in a one-element tuple: \`[T] extends [U]\`. This is also the standard way to test for \`never\` (\`[T] extends [never]\`), because a naked \`never\` distributes to \`never\` instead of reaching either branch.`,
      code: {
        language: "typescript",
        code: `type ToArray<T> = T extends any ? T[] : never;
type ToArrayND<T> = [T] extends [any] ? T[] : never;

type X = ToArray<string | number>;     // string[] | number[]
type Y = ToArrayND<string | number>;   // (string | number)[]

type IsNever<T> = [T] extends [never] ? true : false;
type BadIsNever<T> = T extends never ? true : false;
type N1 = IsNever<never>;     // true
type N2 = BadIsNever<never>;  // never (distributed over zero members)`,
      },
    },
    {
      title: "Recursive conditional types and their limits",
      body: `Conditional types may refer to themselves, which enables unwrapping nested structures: the built-in \`Awaited<T>\` recursively unwraps promises (and any *thenable*), and \`Flatten<T>\` can unwrap nested arrays.

The checker protects itself with limits: instantiation depth around 100 levels for most recursion (about 1000 for tail-recursive conditional types since TypeScript 4.5) and a cap on the number of type instantiations. Exceeding them produces **TS2589: Type instantiation is excessively deep and possibly infinite**. Keep recursion shallow, prefer tail position (the recursive call is the whole branch), and avoid recursing over large unions.`,
      code: {
        language: "typescript",
        code: `type MyAwaited<T> =
  T extends null | undefined ? T :
  T extends object & { then(onfulfilled: infer F, ...args: infer _): any }
    ? F extends (value: infer V, ...args: infer _) => any
      ? MyAwaited<V>          // tail-recursive: unwrap nested promises
      : never
    : T;

type A1 = MyAwaited<Promise<Promise<number>>>; // number
type A2 = MyAwaited<string>;                    // string`,
      },
    },
  ],

  syntax: {
    body: "The general shape, with `infer` and a constrained `infer`. All parts are compile-time only.",
    code: {
      language: "typescript",
      code: `// basic
type Check<T> = T extends string ? "string" : "other";

// infer a part of the type
type Unpromise<T> = T extends Promise<infer V> ? V : T;

// infer with a constraint (TS 4.7+)
type FirstString<T> = T extends [infer H extends string, ...unknown[]] ? H : never;

// nested conditionals read like else-if chains
type TypeName<T> =
  T extends string ? "string" :
  T extends number ? "number" :
  T extends boolean ? "boolean" :
  T extends undefined ? "undefined" :
  T extends Function ? "function" :
  "object";

// prevent distribution
type NoDistribute<T> = [T] extends [string] ? true : false;`,
    },
  },

  examples: [
    {
      id: "type-name-runtime",
      title: "A conditional return type mirrored by runtime code",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `type TypeName<T> =
  T extends string ? "string" :
  T extends number ? "number" :
  T extends boolean ? "boolean" :
  T extends undefined ? "undefined" :
  T extends Function ? "function" :
  "object";

// The return type is computed from the argument type:
// typeName("hi")  has type "string"
// typeName(42)    has type "number"
function typeName<T>(value: T): TypeName<T> {
  const t = typeof value;
  const name = t === "function" ? "function" : t === "string" || t === "number" || t === "boolean" || t === "undefined" ? t : "object";
  return name as TypeName<T>; // the cast is needed: TS cannot verify runtime logic against a deferred conditional
}

console.log(typeName("hi"));
console.log(typeName(42));
console.log(typeName(() => 1));
console.log(typeName([1, 2]));`,
      expectedOutput: `string
number
function
object`,
      explanation: "The conditional type gives callers a precise literal return type, while the runtime implementation uses `typeof`. Inside the generic function `T` is unknown, so `TypeName<T>` is *deferred* and TypeScript cannot prove that `name` matches it: a single `as` cast at the implementation boundary is the standard (and honest) way to bridge the two. Keep that cast small and test the runtime logic.",
    },
    {
      id: "infer-unwrap",
      title: "Unwrapping promises: Awaited in practice",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `async function loadUser() {
  return { id: 1, name: "Ada" };
}

// type LoadUserResult = ReturnType<typeof loadUser>;          // Promise<{ id: number; name: string }>
// type User = Awaited<ReturnType<typeof loadUser>>;           // { id: number; name: string }
type User = Awaited<ReturnType<typeof loadUser>>;

const cache = new Map<number, User>();

async function getUser(id: number): Promise<User> {
  const hit = cache.get(id);
  if (hit) return hit;
  const user = await loadUser();
  cache.set(id, user);
  return user;
}

const first = await getUser(1);
const second = await getUser(1);
console.log(first);
console.log(first === second, cache.size);`,
      expectedOutput: `{ id: 1, name: 'Ada' }
true 1`,
      explanation: "`ReturnType` uses `infer` to grab the return type of `loadUser` (a `Promise`), and `Awaited` recursively unwraps it to the user object. The cache is typed from the function itself, so if `loadUser` later returns more fields, `User` updates automatically: no duplicated interface to forget.",
    },
    {
      id: "exclude-distribution",
      title: "Distribution: Exclude and Extract filtering a union",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `type MyExclude<T, U> = T extends U ? never : T;
type MyExtract<T, U> = T extends U ? T : never;

type Event = "click" | "keydown" | "keyup" | "scroll";
type KeyEvent = MyExtract<Event, \`key\${string}\`>;   // "keydown" | "keyup"
type OtherEvent = MyExclude<Event, \`key\${string}\`>; // "click" | "scroll"

// Runtime mirror: a filter whose result type matches the computed union
const allEvents: Event[] = ["click", "keydown", "keyup", "scroll"];

function isKeyEvent(e: Event): e is KeyEvent {
  return e.startsWith("key");
}

const keyEvents: KeyEvent[] = allEvents.filter(isKeyEvent);
const others = allEvents.filter((e): e is OtherEvent => !isKeyEvent(e));
console.log(keyEvents);
console.log(others);`,
      expectedOutput: `[ 'keydown', 'keyup' ]
[ 'click', 'scroll' ]`,
      explanation: "Because `T` is naked in `T extends U`, `MyExclude<Event, ...>` is evaluated per member: `\"click\"` does not match the `key${string}` pattern, so it stays; `\"keydown\"` matches, so it becomes `never` and vanishes. The type guards give the filtered arrays the same narrowed types at runtime.",
    },
    {
      id: "api-response",
      title: "Real-world: response type chosen by a flag",
      level: "real-world",
      language: "typescript",
      runnable: true,
      code: `interface Order { id: string; total: number }

type FetchResult<Raw extends boolean> = Raw extends true ? string : Order[];

// Simulated transport: always returns JSON text
function transport(): string {
  return '[{"id":"o1","total":30},{"id":"o2","total":12.5}]';
}

function fetchOrders<Raw extends boolean = false>(options?: { raw?: Raw }): FetchResult<Raw> {
  const text = transport();
  if (options?.raw) return text as FetchResult<Raw>;
  return JSON.parse(text) as FetchResult<Raw>;
}

const orders = fetchOrders();               // Order[]
const raw = fetchOrders({ raw: true });     // string
console.log(orders.map((o) => o.total));
console.log(typeof raw, raw.length);`,
      expectedOutput: `[ 30, 12.5 ]
string 49`,
      explanation: "The literal type of the `raw` option (`true` or the default `false`) flows into `FetchResult<Raw>`, so callers get `Order[]` or `string` without overloads. This is how libraries like tRPC or Axios-style wrappers expose option-dependent results. The casts inside the implementation are unavoidable because `Raw` is unresolved there; keep them in one place.",
    },
  ],

  internals: `### How the checker evaluates a conditional type

- **Deferral.** \`getConditionalType\` first checks whether the check type or extends type contains unresolved type parameters. If so, it creates a *deferred* conditional type object; it is re-evaluated when the generic is instantiated with concrete types. That is why inside a generic function body \`TypeName<T>\` is opaque and assignments to it need a cast.
- **Inference for \`infer\`.** The checker runs the same \`inferTypes\` routine used for generic calls, matching the check type against the extends type and collecting candidates for each \`infer\` variable. Candidates in covariant positions are unioned; in contravariant positions (function parameters) they are intersected.
- **Distribution.** When the check type is a naked type parameter, instantiation maps the conditional over each constituent of a union (\`mapType\`). \`[T]\` is not naked, so no mapping occurs.
- **Caching and limits.** Instantiations are cached by type identity. A depth counter (instantiationDepth, 100; 1000 for tail-recursive conditionals) and an instantiation count limit (5,000,000) prevent runaway recursion, reporting TS2589.

> [!NOTE]
> All of this work is erased. The emitted JavaScript contains only the runtime function bodies, which is why every example above pairs a computed type with ordinary runtime logic.`,

  mistakes: [
    {
      title: "Accidentally distributing over a union",
      explanation: "A naked type parameter distributes. If you want to ask a question about the union *as a whole*, wrap both sides in tuples.",
      wrong: { language: "typescript", code: `type IsString<T> = T extends string ? true : false;\ntype R = IsString<string | number>; // boolean (true | false), not false` },
      right: { language: "typescript", code: `type IsString<T> = [T] extends [string] ? true : false;\ntype R = IsString<string | number>; // false` },
    },
    {
      title: "Testing for never with a naked parameter",
      explanation: "`never` is the empty union, so distributing over it yields `never` and neither branch is chosen.",
      wrong: { language: "typescript", code: `type IsNever<T> = T extends never ? true : false;\ntype R = IsNever<never>; // never` },
      right: { language: "typescript", code: `type IsNever<T> = [T] extends [never] ? true : false;\ntype R = IsNever<never>; // true` },
    },
    {
      title: "Expecting a conditional type to narrow runtime values",
      explanation: "A conditional return type does not make the implementation type-safe by itself: inside the function the type is deferred, and you need a cast. The runtime logic must be tested separately, because the compiler cannot verify that it agrees with the type.",
      wrong: { language: "typescript", code: `function parse<T extends boolean>(raw: T): T extends true ? string : number {\n  return raw ? "x" : 1;\n  // error TS2322: Type '\"x\" | 1' is not assignable to type 'T extends true ? string : number'.\n}` },
      right: { language: "typescript", code: `function parse(raw: true): string;\nfunction parse(raw: false): number;\nfunction parse(raw: boolean): string | number {\n  return raw ? "x" : 1; // overloads are checked against the implementation signature\n}` },
    },
    {
      title: "Writing deeply recursive types over large inputs",
      explanation: "Recursing character by character over long strings or over big tuples quickly hits TS2589 and slows the editor for everyone. Prefer simpler types or tail-recursive forms, and measure with `tsc --extendedDiagnostics`.",
    },
  ],

  bestPractices: [
    "Reach for built-ins first (`ReturnType`, `Parameters`, `Awaited`, `Exclude`, `Extract`, `NonNullable`) before writing your own conditional types.",
    "Derive types from values (`Awaited<ReturnType<typeof fn>>`) instead of duplicating interfaces that can drift.",
    "Use `[T] extends [U]` whenever you mean the union as a whole, and always for `never` checks.",
    "Keep conditional types small and named; nested chains longer than a few levels are hard to read in error messages.",
    "When a function's return type is conditional, isolate the single cast in the implementation and cover the runtime branches with tests, or use overloads when there are only a few cases.",
  ],

  interview: [
    {
      question: "What is a distributive conditional type?",
      answer: "A conditional type whose checked type is a naked type parameter. When instantiated with a union, it is applied to each member separately and the results are unioned. `Exclude<T, U> = T extends U ? never : T` relies on it. Wrapping in a tuple (`[T] extends [U]`) disables distribution.",
      level: "advanced",
    },
    {
      question: "How does `infer` work? Implement `ReturnType`.",
      answer: "`infer R` introduces a type variable inside the extends clause that the checker infers by pattern matching. `type ReturnType<T extends (...args: any) => any> = T extends (...args: any) => infer R ? R : any;` For overloaded functions, inference uses the last signature.",
      level: "intermediate",
    },
    {
      question: "Why does a function with a conditional return type usually need a cast in its body?",
      answer: "Inside the body, the type parameter is unresolved, so the conditional type is deferred. TypeScript cannot evaluate which branch applies and does not narrow the type parameter from runtime checks, so a returned `string | number` is not assignable to the deferred type. A single cast at the return (or a set of overloads) bridges the gap, and tests verify the runtime logic.",
      level: "expert",
    },
    {
      question: "What does TS2589 mean and how do you fix it?",
      answer: "\"Type instantiation is excessively deep and possibly infinite\": a recursive type exceeded the checker's depth or instantiation limits. Fix it by limiting recursion depth (e.g. a counter tuple), using tail-recursive conditional types, narrowing the input union, or simplifying the type.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "write-conditional-utilities",
      title: "Implement four utility types",
      difficulty: "medium",
      language: "typescript",
      prompt: `Implement these without using the built-in utilities, then state what each test resolves to.

\`\`\`ts
type MyNonNullable<T> = /* remove null and undefined */;
type MyParameters<T> = /* tuple of parameter types */;
type Unbox<T> = /* element of array, value of Promise, otherwise T */;
type IsUnion<T> = /* true for unions, false otherwise */;

type T1 = MyNonNullable<string | null | undefined>;
type T2 = MyParameters<(a: string, b?: number) => void>;
type T3 = Unbox<Promise<boolean>>;
type T4 = Unbox<number[]>;
type T5 = IsUnion<"a" | "b">;
type T6 = IsUnion<"a">;
\`\`\``,
      requirements: ["Use `infer` where a part must be extracted", "Make `IsUnion` work for both unions and single types", "Do not use any built-in utility type"],
      hints: [
        "`MyNonNullable` is a distributive conditional that maps null/undefined to never.",
        "`MyParameters` matches `(...args: infer P) => any`.",
        "For `IsUnion`, compare the distributed form `T extends any ? [T] : never` with the non-distributed `[T]`: they differ only for unions.",
      ],
      checklist: [
        "`T1` resolves to `string`",
        "`T2` resolves to `[a: string, b?: number | undefined]`",
        "`T3` resolves to `boolean` and `T4` to `number`",
        "`T5` resolves to `true` and `T6` to `false`",
        "No built-in utility types were used",
      ],
      solution: `type MyNonNullable<T> = T extends null | undefined ? never : T;
type MyParameters<T> = T extends (...args: infer P) => any ? P : never;
type Unbox<T> = T extends readonly (infer E)[] ? E : T extends Promise<infer V> ? V : T;
type IsUnion<T, U = T> = T extends any ? ([U] extends [T] ? false : true) : never;

// IsUnion explained: T distributes; for each member T, compare the whole union U
// with that single member. For a union, [U] extends [member] is false, so the
// result is true (true | true -> true). For a single type it is false.`,
      explanation: "`MyNonNullable` and `IsUnion` both rely on distribution, while `[U] extends [T]` deliberately avoids it. `infer P` on a rest parameter captures a labelled tuple, including optional elements, which is exactly what `Parameters` returns.",
    },
    {
      kind: "code",
      id: "unwrap-value",
      title: "Runtime unwrap that matches an Unbox type",
      difficulty: "medium",
      language: "typescript",
      prompt: `Given \`type Unboxed<T> = T extends readonly (infer E)[] ? E | undefined : T extends Promise<infer V> ? Promise<V> : T;\`, write \`unbox<T>(value: T): Unboxed<T>\` that behaves accordingly at runtime:

- arrays → their **first** element (or \`undefined\` if empty),
- promises → a promise of the resolved value (just return the awaited value in an async-compatible way),
- anything else → the value itself.`,
      requirements: ["Use `Array.isArray` for arrays", "Detect promises with `instanceof Promise`", "Return other values unchanged"],
      input: "unbox([3, 4])",
      expectedOutput: "3",
      starter: `type Unboxed<T> = T extends readonly (infer E)[] ? E | undefined : T extends Promise<infer V> ? Promise<V> : T;

function unbox<T>(value: T): Unboxed<T> {
  return value as Unboxed<T>;
}
`,
      hints: [
        "Check `Array.isArray(value)` first and return `value[0]`.",
        "For a promise, return `value.then((v) => v)` so callers still await it.",
        "The single cast `as Unboxed<T>` belongs at each return.",
      ],
      tests: [
        { description: "array gives first element", call: "unbox([3, 4])", expected: 3 },
        { description: "empty array gives undefined", call: "unbox([]) === undefined", expected: true },
        { description: "plain value unchanged", call: `unbox("x")`, expected: "x" },
        { description: "promise resolves to value", call: "unbox(Promise.resolve(7))", expected: 7 },
        { description: "object unchanged", call: "unbox({ a: 1 })", expected: { a: 1 }, hidden: true },
      ],
      solution: `type Unboxed<T> = T extends readonly (infer E)[] ? E | undefined : T extends Promise<infer V> ? Promise<V> : T;

function unbox<T>(value: T): Unboxed<T> {
  if (Array.isArray(value)) return value[0] as Unboxed<T>;
  if (value instanceof Promise) return value.then((v) => v) as Unboxed<T>;
  return value as Unboxed<T>;
}`,
      explanation: "The conditional type describes the three cases for callers; the runtime checks implement them in the same order (array first, then promise, then fallback). Because `Unboxed<T>` is deferred inside the function, each branch casts once. Testing every branch is what keeps the type and the behaviour in sync.",
    },
    {
      kind: "code",
      id: "exclude-values",
      title: "Exclude at runtime",
      difficulty: "easy",
      language: "typescript",
      prompt: "Write `excludeValues<T, U extends T>(values: readonly T[], remove: readonly U[]): Exclude<T, U>[]` that returns the values not present in `remove`, preserving order. This is the runtime analogue of the distributive `Exclude` type.",
      requirements: ["Preserve the original order", "Use a Set for lookups", "Do not mutate the input"],
      input: `excludeValues(["a", "b", "c"], ["b"])`,
      expectedOutput: "[ 'a', 'c' ]",
      starter: `function excludeValues<T, U extends T>(values: readonly T[], remove: readonly U[]): Exclude<T, U>[] {
  return [];
}
`,
      hints: ["Create `new Set<T>(remove)`.", "Filter with `!set.has(v)` and cast the result to `Exclude<T, U>[]`."],
      tests: [
        { description: "removes one value", call: `excludeValues(["a", "b", "c"], ["b"])`, expected: ["a", "c"] },
        { description: "removes several", call: "excludeValues([1, 2, 3, 4], [1, 4])", expected: [2, 3] },
        { description: "nothing to remove", call: "excludeValues([1, 2], [])", expected: [1, 2], hidden: true },
      ],
      solution: `function excludeValues<T, U extends T>(values: readonly T[], remove: readonly U[]): Exclude<T, U>[] {
  const blocked = new Set<T>(remove);
  return values.filter((v) => !blocked.has(v)) as Exclude<T, U>[];
}`,
      explanation: "`filter` cannot prove that the remaining elements exclude `U`, so one cast expresses the guarantee the runtime logic provides. Called with literal unions such as `(\"a\" | \"b\" | \"c\")[]`, the result type is `(\"a\" | \"c\")[]`.",
    },
  ],

  quiz: [
    {
      id: "q-distribute",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `R` resolve to?",
      code: { language: "typescript", code: `type Wrap<T> = T extends any ? { value: T } : never;\ntype R = Wrap<string | number>;` },
      options: ["{ value: string | number }", "{ value: string } | { value: number }", "never", "{ value: any }"],
      answer: 1,
      explanation: "`T` is naked, so the conditional distributes over the union, producing one object type per member.",
    },
    {
      id: "q-infer-last-overload",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "For an overloaded function, `ReturnType<typeof fn>` returns the union of all overload return types.",
      answer: false,
      explanation: "Inference from an overloaded function type uses only the last overload signature (usually the most general one).",
    },
    {
      id: "q-never-check",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "`type IsNever<T> = T extends never ? true : false;` gives `never` for `IsNever<never>`. What fixes it?",
      options: ["`T extends never | undefined`", "`[T] extends [never] ? true : false`", "`T extends unknown ? false : true`", "`NonNullable<T> extends never`"],
      answer: 1,
      optionNotes: ["Still a naked parameter, still distributes over never.", null, "Still distributes; never produces never.", "Still distributive when T is naked inside."],
      explanation: "Wrapping in a tuple stops distribution, so `[never] extends [never]` is evaluated once and is true.",
    },
    {
      id: "q-infer-keyword",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Fill the gap: `type Elem<T> = T extends (______ E)[] ? E : never;`",
      accepted: ["infer"],
      explanation: "`infer E` declares a type variable captured from the matched type.",
    },
    {
      id: "q-builtins",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which built-in utility types are implemented as conditional types? (Select all that apply)",
      options: ["Exclude", "ReturnType", "Partial", "Extract", "Pick"],
      answers: [0, 1, 3],
      explanation: "`Exclude`, `ReturnType` and `Extract` are conditional types in `lib.es5.d.ts`. `Partial` and `Pick` are mapped types.",
    },
  ],

  recap: [
    "`T extends U ? X : Y` tests assignability and picks a branch at compile time.",
    "`infer R` captures part of a type; constrained `infer R extends C` refines the match.",
    "Naked type parameters distribute over unions; `[T] extends [U]` stops it.",
    "Conditional types over unresolved generics are deferred, so implementations need a cast or overloads.",
    "Recursive conditionals are powerful but limited (TS2589); built-ins like `Awaited` cover most needs.",
  ],

  flashcards: [
    { id: "fc-cond", kind: "syntax", front: "Conditional type syntax", back: "`T extends U ? X : Y`, where `extends` means *is assignable to*." },
    { id: "fc-distributive", kind: "concept", front: "When does a conditional type distribute?", back: "When the checked type is a naked type parameter instantiated with a union: it is applied per member and the results are unioned." },
    { id: "fc-no-distribute", kind: "syntax", front: "How to prevent distribution", back: "Wrap in tuples: `[T] extends [U] ? X : Y`." },
    { id: "fc-infer", kind: "definition", front: "`infer`", back: "Declares a type variable inside an `extends` clause, inferred by pattern matching against the checked type." },
    { id: "fc-ts2589", kind: "mistake", front: "TS2589", back: "Type instantiation is excessively deep and possibly infinite: a recursive type hit the checker's limits." },
  ],

  references: [
    { label: "TypeScript Handbook: Conditional Types", url: "https://www.typescriptlang.org/docs/handbook/2/conditional-types.html" },
    { label: "TypeScript Handbook: Utility Types", url: "https://www.typescriptlang.org/docs/handbook/utility-types.html" },
    { label: "TypeScript 4.5 release notes: tail-recursive conditional types", url: "https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-5.html" },
  ],
};

export default conditionalTypes;
