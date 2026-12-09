import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Type narrowing and type guards                                   */
/* -------------------------------------------------------------------------- */

const typeNarrowingAndTypeGuards: Lesson = {
  slug: "type-narrowing-and-type-guards",
  title: "Type Narrowing and Type Guards: Teaching the Compiler What Your Checks Prove",
  level: "intermediate",
  minutes: 35,
  summary: "How control-flow analysis refines union and unknown types after typeof, in, instanceof and equality checks, and how to write your own type predicates and assertion functions.",
  objectives: [
    "Explain how control-flow analysis narrows a declared type to a smaller type at each point in the code",
    "Use typeof, truthiness, equality, in and instanceof checks to narrow unions",
    "Write user-defined type predicates (`value is T`) and assertion functions (`asserts value is T`)",
    "Handle `unknown` values safely and know when TypeScript 5.5 infers predicates for you",
  ],
  keyConcepts: ["Narrowing", "Control-flow analysis", "typeof guard", "in operator narrowing", "instanceof narrowing", "Type predicate", "Assertion function", "Inferred type predicates (TS 5.5)"],

  what: `**Narrowing** is the process by which TypeScript refines a value's type from a broad *declared* type (such as \`string | number\` or \`unknown\`) to a more specific type inside a block of code, based on the runtime checks you write.

A **type guard** is any expression the compiler understands as proving something about a type: \`typeof x === "string"\`, \`x instanceof Date\`, \`"id" in x\`, \`x !== null\`, or a call to a function whose return type is a **type predicate** like \`value is User\`.

Narrowing is how TypeScript bridges the gap between static types and real JavaScript checks: you write ordinary \`if\` statements, and the compiler tracks what each branch has proven.`,

  why: `Real programs constantly deal with values that could be one of several things: an ID that is \`string | number\`, a DOM lookup that returns \`Element | null\`, a parsed JSON body of type \`unknown\`, a function that receives either a single item or an array.

Without narrowing you would need casts (\`x as string\`) everywhere, and casts are unchecked promises that hide bugs. With narrowing, the compiler **verifies** that you handled each possibility before using a value: forgetting a \`null\` check is a compile error instead of a production \`TypeError: Cannot read properties of null\`.

Custom type guards let you package validation logic (for API payloads, events, messages) into reusable functions that both check at runtime **and** inform the type system.`,

  how: `The binder builds a **control-flow graph** of every function: branches, returns, loops, assignments. When the checker asks "what is the type of \`x\` at this position?", it walks backwards through that graph from the reference to the declaration, applying each condition it passes:

1. Start from the **declared type** (\`string | number | null\`).
2. On the \`true\` branch of \`typeof x === "string"\`, filter the union to members compatible with \`string\`; on the \`false\` branch, remove them.
3. After an early \`return\` or \`throw\`, code that follows only sees the remaining possibilities.
4. An **assignment** resets the narrowed type to the assigned value's type (still within the declared type).

The resulting type at that point is called the **narrowed type**. Nothing happens at runtime: the checks are your JavaScript, and the narrowing is purely the compiler reasoning about them.`,

  subtopics: [
    {
      title: "typeof, truthiness and equality narrowing",
      body: `\`typeof\` checks narrow primitives: \`"string"\`, \`"number"\`, \`"bigint"\`, \`"boolean"\`, \`"symbol"\`, \`"undefined"\`, \`"object"\`, \`"function"\`. Remember the JavaScript quirk: \`typeof null === "object"\`, so TypeScript narrows \`typeof x === "object"\` to \`object | null\`.

**Truthiness** checks (\`if (x)\`) remove \`null\` and \`undefined\`, but also reject \`0\`, \`""\` and \`NaN\` at runtime, which is a frequent bug for numbers and strings. **Equality** checks (\`===\`, \`!==\`, and \`== null\` which matches both \`null\` and \`undefined\`) narrow to the compared literal or remove it.`,
      code: {
        language: "typescript",
        code: `function label(input: string | number | null) {
  if (input == null) return "none";        // input: null (or undefined)
  if (typeof input === "number") {
    return input.toFixed(1);               // input: number
  }
  return input.toUpperCase();              // input: string
}`,
      },
    },
    {
      title: "The in operator and instanceof",
      body: `\`"prop" in value\` narrows a union of object types to the members that declare \`prop\` (as required or optional). Since TypeScript 4.9, \`in\` also works on \`unknown\`/\`object\` values whose shape is not known: after \`"id" in data\`, \`data\` is typed \`object & Record<"id", unknown>\`, which is what makes manual validation of JSON ergonomic.

\`x instanceof C\` narrows to the instance type of class \`C\`. It works only with values that have a runtime constructor (classes, \`Date\`, \`Error\`, \`Map\`), never with interfaces or type aliases, which do not exist at runtime.`,
      code: {
        language: "typescript",
        code: `type Fish = { swim(): void };
type Bird = { fly(): void };

function move(animal: Fish | Bird) {
  if ("swim" in animal) animal.swim(); // Fish
  else animal.fly();                    // Bird
}

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}`,
      },
    },
    {
      title: "User-defined type predicates: value is T",
      body: `When a check is too complex for the built-in guards, write a function returning a **type predicate**. The return type \`value is User\` tells the compiler: "if this returns \`true\`, the argument is a \`User\`". Callers then get narrowing in both branches.

The compiler **trusts** your predicate: it only checks that the function returns a boolean. If the body checks the wrong things, the types lie. Keep predicates small, test them, and make them check every property the type requires.

Since **TypeScript 5.5**, simple predicates are **inferred**: \`const isString = (x: unknown) => typeof x === "string"\` is automatically typed \`(x: unknown) => x is string\`, and \`array.filter((x) => x !== undefined)\` now produces \`T[]\` instead of \`(T | undefined)[]\`.`,
      code: {
        language: "typescript",
        code: `interface User { id: number; name: string }

function isUser(value: unknown): value is User {
  return typeof value === "object" && value !== null &&
    "id" in value && typeof value.id === "number" &&
    "name" in value && typeof value.name === "string";
}

const ids = [1, undefined, 3].filter((n) => n !== undefined);
// TS 5.5+: number[]   (before 5.5: (number | undefined)[])`,
      },
    },
    {
      title: "Assertion functions: asserts value is T",
      body: `An **assertion function** throws if a condition is false and returns normally otherwise. Its return type \`asserts value is T\` (or plain \`asserts condition\`) narrows the argument for **all code after the call**, without wrapping the rest of the function in an \`if\`.

Two rules are easy to trip over: the function must be declared with an explicit type annotation when it is an arrow function stored in a variable (\`const assertX: (v: unknown) => asserts v is X = ...\`), otherwise you get *TS2775: Assertions require every name in the call target to be declared with an explicit type annotation*. And an assertion function must not return a value.`,
      code: {
        language: "typescript",
        code: `function assertIsString(value: unknown, name: string): asserts value is string {
  if (typeof value !== "string") {
    throw new TypeError(name + " must be a string");
  }
}

function greet(input: unknown) {
  assertIsString(input, "input");
  return input.toUpperCase(); // input: string from here on
}`,
      },
    },
    {
      title: "Working with unknown",
      body: `\`unknown\` is the type-safe counterpart of \`any\`: every value is assignable **to** \`unknown\`, but you can do almost nothing **with** an \`unknown\` value until you narrow it. That makes it the right type for \`JSON.parse\` results, \`catch\` clause variables (\`useUnknownInCatchVariables\`, on under \`strict\`), message events and any untrusted input. Narrow with \`typeof\`, \`Array.isArray\`, \`in\`, \`instanceof\` or your own predicates, or hand it to a schema validator.`,
    },
  ],

  syntax: {
    body: "The guard forms TypeScript recognises. The predicate and assertion signatures are the only new syntax; the rest are ordinary JavaScript expressions.",
    code: {
      language: "typescript",
      code: `typeof x === "string"          // primitive check
x === null / x != null          // equality / nullish check
if (x) { }                      // truthiness
"key" in x                      // property existence
x instanceof Date               // constructor check
Array.isArray(x)                // narrows to any[] / T[]

function isFoo(x: unknown): x is Foo { /* return boolean */ }
function assertFoo(x: unknown): asserts x is Foo { /* throw if not */ }
function assert(cond: unknown, msg?: string): asserts cond { /* throw if falsy */ }`,
    },
  },

  examples: [
    {
      id: "typeof-narrowing",
      title: "Narrowing a union with typeof and Array.isArray",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `function normalize(input: string | number | string[]): string[] {
  if (typeof input === "string") {
    return input.split(",").map((s) => s.trim()); // input: string
  }
  if (typeof input === "number") {
    return [String(input)];                       // input: number
  }
  return input;                                   // input: string[]
}

console.log(normalize("a, b,c"));
console.log(normalize(42));
console.log(normalize(["x", "y"]));`,
      expectedOutput: `[ 'a', 'b', 'c' ]
[ '42' ]
[ 'x', 'y' ]`,
      explanation: "Each `if` that returns removes a member from the union for the code after it. By the final line only `string[]` remains, so `return input` type-checks without a cast. The checks are plain JavaScript: the compiler just follows them.",
    },
    {
      id: "truthiness-pitfall",
      title: "Truthiness narrowing and the zero bug",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `function formatQuantityBuggy(qty: number | undefined): string {
  if (qty) return qty + " items";   // narrows away undefined... and 0
  return "unknown quantity";
}

function formatQuantity(qty: number | undefined): string {
  if (qty !== undefined) return qty + " items";
  return "unknown quantity";
}

console.log(formatQuantityBuggy(3));
console.log(formatQuantityBuggy(0));
console.log(formatQuantity(0));
console.log(formatQuantity(undefined));`,
      expectedOutput: `3 items
unknown quantity
0 items
unknown quantity`,
      explanation: "Both versions type-check: in each, `qty` is `number` inside the `if`. But a truthiness check also treats `0` as missing at runtime. Narrowing tells you what the *type* is; it does not tell you whether the check matches your intent. Use explicit `!== undefined` or `!= null` for numbers and strings.",
    },
    {
      id: "in-and-instanceof",
      title: "Narrowing objects with in and instanceof",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type Failure = HttpError | Error | { code: string };

function describe(failure: Failure): string {
  if (failure instanceof HttpError) {
    return "HTTP " + failure.status + ": " + failure.message;
  }
  if (failure instanceof Error) {
    return "Error: " + failure.message;
  }
  return "Code " + failure.code; // { code: string }
}

console.log(describe(new HttpError(404, "Not found")));
console.log(describe(new Error("boom")));
console.log(describe({ code: "E_TIMEOUT" }));`,
      expectedOutput: `HTTP 404: Not found
Error: boom
Code E_TIMEOUT`,
      explanation: "Order matters: `HttpError` is checked first because it is also an `Error`. After both `instanceof` checks fail, only the plain object type is left. `instanceof` works here because classes exist at runtime; you could not write `failure instanceof SomeInterface`.",
    },
    {
      id: "type-predicate",
      title: "A reusable type predicate for API payloads",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `interface Product {
  sku: string;
  price: number;
  tags: string[];
}

function isProduct(value: unknown): value is Product {
  return (
    typeof value === "object" && value !== null &&
    "sku" in value && typeof value.sku === "string" &&
    "price" in value && typeof value.price === "number" &&
    "tags" in value && Array.isArray(value.tags) &&
    value.tags.every((t: unknown) => typeof t === "string")
  );
}

const payload: unknown = JSON.parse(
  '[{"sku":"A1","price":10,"tags":["new"]},{"sku":"B2","price":"free","tags":[]}]'
);

const items: unknown[] = Array.isArray(payload) ? payload : [];
const products = items.filter(isProduct); // Product[]
console.log(products.length);
console.log(products.map((p) => p.sku + "=" + p.price));`,
      expectedOutput: `1
[ 'A1=10' ]`,
      explanation: "`isProduct` performs real runtime checks and, through its `value is Product` return type, tells the compiler what a `true` result means. Passing it to `filter` uses the overload `filter<S extends T>(pred: (v: T) => v is S): S[]`, so `products` is `Product[]` and `p.sku` is safe. The invalid item with a string price is dropped.",
    },
    {
      id: "assertion-function",
      title: "Real-world: assertion functions for invariants",
      level: "real-world",
      language: "typescript",
      runnable: true,
      code: `function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error("Assertion failed: " + message);
}

interface Session { userId?: string; expiresAt: number }

function requireUser(session: Session, now: number): string {
  assert(session.expiresAt > now, "session expired");
  assert(session.userId, "no user in session");
  return session.userId.toUpperCase(); // userId: string after the assertion
}

console.log(requireUser({ userId: "u_42", expiresAt: 200 }, 100));
try {
  requireUser({ expiresAt: 200 }, 100);
} catch (err) {
  console.log((err as Error).message);
}
try {
  requireUser({ userId: "u_1", expiresAt: 50 }, 100);
} catch (err) {
  console.log((err as Error).message);
}`,
      expectedOutput: `U_42
Assertion failed: no user in session
Assertion failed: session expired`,
      explanation: "`asserts condition` narrows whatever expression was passed, here `session.userId`, for all following code. This keeps the happy path flat: no nested `if` blocks, yet `toUpperCase()` is type-safe. Node's `assert` module is typed the same way in `@types/node`.",
    },
  ],

  internals: `### How control-flow analysis works

- **Flow nodes.** During binding, every statement and condition gets a *flow node*: \`FlowCondition\` (true/false branch of an expression), \`FlowAssignment\`, \`FlowLabel\` (merge points after \`if\`/loops), \`FlowCall\` (for assertion functions).
- **Backwards walk.** \`getFlowTypeOfReference\` starts at a reference such as \`x\` and walks the flow graph backwards. At each condition it applies a *narrowing function* (\`narrowTypeByTypeof\`, \`narrowTypeByInKeyword\`, \`narrowTypeByInstanceof\`, \`narrowTypeByTypePredicate\` …) to filter the union; at merge points it unions the types of incoming branches. Results are cached per node.
- **References that can be narrowed.** Identifiers, \`this\`, and property access chains like \`a.b.c\` on \`const\` or readonly-ish paths. Since TypeScript 4.4, conditions stored in \`const\` variables (\`const isStr = typeof x === "string"; if (isStr) …\`) are followed too (aliased conditions).
- **Invalidation.** Assigning to a variable resets its narrowing. Narrowing of \`let\` variables and parameters is lost inside callbacks if they are reassigned anywhere, because the callback might run later; TypeScript 5.4 improved this by preserving narrowing in closures created after the last assignment.

### Predicates are trusted

For \`value is T\`, the checker verifies only that the body returns \`boolean\` and that \`T\` is assignable to the parameter's type. The *correctness* of the check is your responsibility, exactly like a cast. TypeScript 5.5's inferred predicates are safer because the compiler derives them from the body and only infers when the \`false\` branch genuinely means "not T".`,

  mistakes: [
    {
      title: "Writing a type predicate that checks too little",
      explanation: "The compiler believes whatever your predicate claims. Checking only one property makes every other property access a potential runtime crash.",
      wrong: { language: "typescript", code: `function isUser(v: any): v is User {\n  return "id" in v; // name, email never checked\n}` },
      right: { language: "typescript", code: `function isUser(v: unknown): v is User {\n  return typeof v === "object" && v !== null &&\n    "id" in v && typeof v.id === "number" &&\n    "name" in v && typeof v.name === "string";\n}` },
    },
    {
      title: "Truthiness checks on numbers and strings",
      explanation: "`if (value)` removes `undefined` from the type but also skips `0` and `\"\"` at runtime. Use `!== undefined` or `!= null` when zero or empty string are valid values.",
      wrong: { language: "typescript", code: `function setPage(page?: number) {\n  if (page) goTo(page); // page 0 is silently ignored\n}` },
      right: { language: "typescript", code: `function setPage(page?: number) {\n  if (page !== undefined) goTo(page);\n}` },
    },
    {
      title: "Using instanceof with an interface",
      explanation: "Interfaces and type aliases are erased, so they cannot appear on the right of `instanceof` (error TS2693: 'User' only refers to a type, but is being used as a value here). Use `in`, a discriminant property or a type predicate.",
      wrong: { language: "typescript", code: `if (value instanceof User) { } // User is an interface` },
      right: { language: "typescript", code: `if (isUser(value)) { }` },
    },
    {
      title: "Casting instead of narrowing",
      explanation: "`as` silences the compiler without checking anything. Prefer a check the compiler can follow; reserve `as` for cases where you know more than the compiler and can justify it in a comment.",
      wrong: { language: "typescript", code: `const el = document.getElementById("app") as HTMLDivElement;\nel.textContent = "hi"; // crashes if the element is missing` },
      right: { language: "typescript", code: `const el = document.getElementById("app");\nif (!(el instanceof HTMLDivElement)) throw new Error("#app missing");\nel.textContent = "hi";` },
    },
  ],

  bestPractices: [
    "Type untrusted input as `unknown` and narrow it; never start from `any`.",
    "Prefer built-in guards (`typeof`, `in`, `instanceof`, `===`) that the compiler verifies over hand-written predicates, and predicates over `as` casts.",
    "Make type predicates check every property of the target type, and unit-test them with invalid inputs.",
    "Use assertion functions for invariants at the start of a function to keep the happy path flat.",
    "Compare numbers and strings explicitly with `!== undefined` / `!= null` rather than relying on truthiness.",
    "For large or nested payloads, use a schema library (Zod, Valibot, ArkType) that derives both the validator and the type from one definition.",
  ],

  interview: [
    {
      question: "What is type narrowing in TypeScript?",
      answer: "Narrowing is the compiler refining a value's declared type to a more specific type at a given point in the code, based on control flow and runtime checks such as typeof, instanceof, in, equality and type predicates. It is purely static analysis: the runtime only executes your JavaScript checks.",
      level: "beginner",
    },
    {
      question: "What is the difference between a type predicate and an assertion function?",
      answer: "A type predicate (`x is T`) returns a boolean and narrows `x` in the branch where the result is true (and excludes T in the false branch). An assertion function (`asserts x is T`) returns void and throws on failure; it narrows `x` for all code after the call. Predicates suit `if`/`filter`; assertions suit invariants and preconditions.",
      level: "intermediate",
    },
    {
      question: "Why is `unknown` preferred over `any` for untrusted data?",
      answer: "`any` disables checking, so mistakes propagate silently. `unknown` accepts any value but forbids operations until you narrow it, forcing validation at the boundary. Both describe the same runtime values; only `unknown` keeps the compiler on your side.",
      level: "intermediate",
    },
    {
      question: "What changed with inferred type predicates in TypeScript 5.5?",
      answer: "TypeScript 5.5 infers a `x is T` return type for functions whose body is a narrowing check, when returning true implies T and returning false implies not T. The visible win is `arr.filter(x => x !== undefined)` producing `T[]`. It is not inferred for truthiness checks like `x => !!x` on numbers, because false could also mean 0.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "is-string-array",
      title: "Write a type predicate for string arrays",
      difficulty: "easy",
      language: "typescript",
      prompt: "Write `isStringArray(value: unknown): value is string[]` that returns `true` only for arrays whose every element is a string (an empty array counts). Then write `joinTags(value: unknown): string` that returns the elements joined with `\", \"` when `value` is a string array, and `\"(invalid)\"` otherwise.",
      requirements: ["Use a `value is string[]` return type", "Reject non-arrays and arrays containing non-strings", "`joinTags` must use `isStringArray` for narrowing"],
      input: `joinTags(["ts", "js"])`,
      expectedOutput: "ts, js",
      starter: `function isStringArray(value: unknown): value is string[] {
  return false;
}

function joinTags(value: unknown): string {
  return "(invalid)";
}
`,
      hints: [
        "`Array.isArray(value)` narrows `unknown` to `any[]`.",
        "Combine it with `.every((item) => typeof item === \"string\")`.",
        "In `joinTags`, inside `if (isStringArray(value))` you can call `value.join(\", \")`.",
      ],
      tests: [
        { description: "valid tags", call: `joinTags(["ts", "js"])`, expected: "ts, js" },
        { description: "mixed array is invalid", call: `joinTags(["ts", 1])`, expected: "(invalid)" },
        { description: "predicate rejects a string", call: `isStringArray("ts")`, expected: false },
        { description: "empty array is a string array", call: `isStringArray([])`, expected: true, hidden: true },
        { description: "null is invalid", call: `joinTags(null)`, expected: "(invalid)", hidden: true },
      ],
      solution: `function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function joinTags(value: unknown): string {
  if (isStringArray(value)) {
    return value.join(", ");
  }
  return "(invalid)";
}`,
      explanation: "The predicate performs the runtime check once and teaches the compiler its meaning. In `joinTags`, the `true` branch sees `value: string[]`, so `.join` is allowed without any cast. `every` returns `true` for an empty array, which matches the type `string[]`.",
    },
    {
      kind: "code",
      id: "parse-event",
      title: "Narrow an unknown message into a typed event",
      difficulty: "medium",
      language: "typescript",
      prompt: `A WebSocket delivers messages of type \`unknown\`. Write \`describeEvent(msg: unknown): string\` that handles:

- \`{ type: "click", x: number, y: number }\` → \`"click at x,y"\` (e.g. \`"click at 3,4"\`)
- \`{ type: "key", key: string }\` → \`"key <key>"\` (e.g. \`"key Enter"\`)
- anything else (including wrong field types) → \`"ignored"\`

Use \`typeof\`, \`in\` and equality narrowing; do not use \`any\` or \`as\`.`,
      requirements: ["No `any` and no `as` casts", "Validate field types, not just the `type` tag", "Return exactly the formats above"],
      input: `describeEvent({ type: "click", x: 3, y: 4 })`,
      expectedOutput: "click at 3,4",
      starter: `function describeEvent(msg: unknown): string {
  return "ignored";
}
`,
      hints: [
        "First check `typeof msg === \"object\" && msg !== null && \"type\" in msg`.",
        "After `\"x\" in msg`, TypeScript lets you read `msg.x` as `unknown`; check it with `typeof`.",
        "Handle each `type` value in its own `if` and fall through to `\"ignored\"`.",
      ],
      tests: [
        { description: "click event", call: `describeEvent({ type: "click", x: 3, y: 4 })`, expected: "click at 3,4" },
        { description: "key event", call: `describeEvent({ type: "key", key: "Enter" })`, expected: "key Enter" },
        { description: "unknown type", call: `describeEvent({ type: "scroll" })`, expected: "ignored" },
        { description: "string message", call: `describeEvent("click")`, expected: "ignored" },
        { description: "click with string coordinates", call: `describeEvent({ type: "click", x: "3", y: 4 })`, expected: "ignored", hidden: true },
        { description: "null", call: `describeEvent(null)`, expected: "ignored", hidden: true },
        { description: "key without key field", call: `describeEvent({ type: "key" })`, expected: "ignored", hidden: true },
      ],
      solution: `function describeEvent(msg: unknown): string {
  if (typeof msg !== "object" || msg === null || !("type" in msg)) {
    return "ignored";
  }
  if (
    msg.type === "click" &&
    "x" in msg && typeof msg.x === "number" &&
    "y" in msg && typeof msg.y === "number"
  ) {
    return "click at " + msg.x + "," + msg.y;
  }
  if (msg.type === "key" && "key" in msg && typeof msg.key === "string") {
    return "key " + msg.key;
  }
  return "ignored";
}`,
      explanation: "Each `in` check adds the property (typed `unknown`) to the narrowed object type (TypeScript 4.9+), and each `typeof` check narrows that property further. The compiler accepts `msg.x` only after both checks, so the code is fully safe without casts.",
    },
    {
      kind: "code",
      id: "assert-defined",
      title: "Write an assertion function",
      difficulty: "medium",
      language: "typescript",
      prompt: "Write `assertDefined<T>(value: T, name: string): asserts value is NonNullable<T>` that throws `Error(name + \" is required\")` when `value` is `null` or `undefined`. Then write `totalWeight(items: { weight?: number }[]): number` that asserts every item's `weight` is defined (use the name `\"weight\"`) and returns the sum.",
      requirements: ["Use an `asserts value is NonNullable<T>` signature", "Throw for null and undefined only (0 is valid)", "`totalWeight` must call `assertDefined`"],
      input: `totalWeight([{ weight: 2 }, { weight: 0 }])`,
      expectedOutput: "2",
      starter: `function assertDefined<T>(value: T, name: string): asserts value is NonNullable<T> {
}

function totalWeight(items: { weight?: number }[]): number {
  return 0;
}
`,
      hints: [
        "Use `value === null || value === undefined` (or `value == null`).",
        "Inside the loop, call `assertDefined(item.weight, \"weight\")` and then add `item.weight`.",
        "Do not use a truthiness check, or a weight of 0 will throw.",
      ],
      tests: [
        { description: "sums weights", call: `totalWeight([{ weight: 2 }, { weight: 3 }])`, expected: 5 },
        { description: "zero is valid", call: `totalWeight([{ weight: 2 }, { weight: 0 }])`, expected: 2 },
        { description: "missing weight throws", call: `(() => { try { totalWeight([{ weight: 1 }, {}]); return "no error"; } catch (e) { return e.message; } })()`, expected: "weight is required" },
        { description: "empty list", call: `totalWeight([])`, expected: 0, hidden: true },
        { description: "assertDefined passes for 0", call: `(() => { assertDefined(0, "n"); return "ok"; })()`, expected: "ok", hidden: true },
      ],
      solution: `function assertDefined<T>(value: T, name: string): asserts value is NonNullable<T> {
  if (value === null || value === undefined) {
    throw new Error(name + " is required");
  }
}

function totalWeight(items: { weight?: number }[]): number {
  let total = 0;
  for (const item of items) {
    assertDefined(item.weight, "weight");
    total += item.weight; // number, not number | undefined
  }
  return total;
}`,
      explanation: "After `assertDefined(item.weight, ...)` returns, control-flow analysis knows `item.weight` is `NonNullable<number | undefined>`, i.e. `number`, so the addition compiles. Checking `null`/`undefined` explicitly keeps `0` valid.",
    },
  ],

  quiz: [
    {
      id: "q-typeof-null",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "`value` has type `string[] | null`. Inside `if (typeof value === \"object\") { … }`, what is its type?",
      options: ["`string[]`", "`string[] | null`", "`object`", "`never`"],
      answer: 1,
      optionNotes: ["`typeof null` is also \"object\", so null is not removed.", null, "TypeScript keeps the original union members that match.", "Both members match \"object\"."],
      explanation: "In JavaScript `typeof null === \"object\"`, and TypeScript models that faithfully: the narrowed type is still `string[] | null`. Add `value !== null` to remove null.",
    },
    {
      id: "q-predicate-trust",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "TypeScript verifies that the body of a `value is User` function actually checks every property of `User`.",
      answer: false,
      explanation: "The compiler only checks that the function returns a boolean. A predicate's correctness is your responsibility; a sloppy predicate is as unsafe as an `as` cast.",
    },
    {
      id: "q-output-zero",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this print?",
      code: { language: "typescript", code: `function show(n?: number) {\n  if (n) return "value " + n;\n  return "empty";\n}\nconsole.log(show(0), show(5));` },
      options: ["value 0 value 5", "empty value 5", "empty empty", "value 0 empty"],
      answer: 1,
      explanation: "`0` is falsy, so the truthiness check sends it to the `empty` branch even though it is a valid number. Compare with `n !== undefined` instead.",
    },
    {
      id: "q-asserts-syntax",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the return type so that code after `check(x)` treats `x` as a `Date`: `function check(x: unknown): ______ { if (!(x instanceof Date)) throw new Error(); }`",
      accepted: ["asserts x is Date"],
      explanation: "`asserts x is Date` makes `check` an assertion function: if it returns normally, `x` is narrowed to `Date` for the rest of the scope.",
    },
    {
      id: "q-guards-multi",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which expressions does TypeScript use to narrow a union type? (Select all that apply)",
      options: ["`\"kind\" in value`", "`value instanceof Map`", "`Array.isArray(value)`", "`value as string`", "`typeof value === \"bigint\"`"],
      answers: [0, 1, 2, 4],
      optionNotes: [null, null, null, "A cast changes the type unconditionally without any check; it is not narrowing.", null],
      explanation: "`in`, `instanceof`, `Array.isArray` (declared as a predicate in lib.d.ts) and `typeof` are all guards. `as` is an unchecked type assertion.",
    },
    {
      id: "q-filter-55",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "With TypeScript 5.5+, what is the type of `ok` in `const ok = [1, null, 2].filter((x) => x !== null);`?",
      options: ["`(number | null)[]`", "`number[]`", "`unknown[]`", "`never[]`"],
      answer: 1,
      explanation: "TypeScript 5.5 infers the arrow function as the predicate `(x: number | null) => x is number`, so `filter` returns `number[]`. Earlier versions returned `(number | null)[]`.",
    },
  ],

  recap: [
    "Narrowing refines a declared type at each point in the code using control-flow analysis of your checks.",
    "Built-in guards: `typeof`, truthiness, `===`/`== null`, `in`, `instanceof`, `Array.isArray`.",
    "`value is T` predicates narrow in branches; `asserts value is T` narrows everything after the call.",
    "The compiler trusts predicates: make them check every property.",
    "Use `unknown` for untrusted data; TS 5.5 infers simple predicates, fixing `filter` results.",
  ],

  flashcards: [
    { id: "fc-narrowing", kind: "definition", front: "What is narrowing?", back: "The compiler refining a declared type to a more specific one at a point in the code, based on control flow and checks." },
    { id: "fc-predicate", kind: "syntax", front: "Type predicate syntax", back: "`function isX(v: unknown): v is X { return /* boolean */ }`" },
    { id: "fc-asserts", kind: "syntax", front: "Assertion function syntax", back: "`function assertX(v: unknown): asserts v is X { if (!ok) throw … }`" },
    { id: "fc-typeof-null", kind: "mistake", front: "Why doesn't `typeof x === \"object\"` remove null?", back: "Because `typeof null === \"object\"` in JavaScript; add `x !== null`." },
    { id: "fc-unknown", kind: "concept", front: "`unknown` vs `any`", back: "Both accept any value. `unknown` forbids use until narrowed; `any` disables checking." },
  ],

  references: [
    { label: "TypeScript Handbook: Narrowing", url: "https://www.typescriptlang.org/docs/handbook/2/narrowing.html" },
    { label: "TypeScript 3.7 release notes: assertion functions", url: "https://www.typescriptlang.org/docs/handbook/release-notes/typescript-3-7.html#assertion-functions" },
    { label: "TypeScript 5.5 release notes: inferred type predicates", url: "https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-5.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Discriminated unions                                             */
/* -------------------------------------------------------------------------- */

const discriminatedUnions: Lesson = {
  slug: "discriminated-unions",
  title: "Discriminated Unions and Exhaustiveness Checking",
  level: "intermediate",
  minutes: 35,
  summary: "Model data that can be in one of several shapes with a shared literal tag, switch over it safely, and let `never` prove you handled every case.",
  objectives: [
    "Define discriminated (tagged) unions with a literal discriminant property",
    "Narrow them with `switch` and `if` on the discriminant",
    "Enforce exhaustiveness with `never` and an `assertNever` helper",
    "Model state machines, API results and reducer actions so impossible states cannot be represented",
  ],
  keyConcepts: ["Discriminant property", "Tagged union", "Literal types", "Exhaustiveness checking", "never", "assertNever", "Impossible states", "Reducer actions"],

  what: `A **discriminated union** (also called a *tagged union* or *sum type*) is a union of object types that all share one property, the **discriminant**, whose type is a different **literal** in each member:

\`\`\`ts
type Shape =
  | { kind: "circle"; radius: number }
  | { kind: "rect"; width: number; height: number };
\`\`\`

Checking the discriminant (\`shape.kind === "circle"\`) tells the compiler exactly which member you have, so the other properties of that member become available. Combined with the \`never\` type, the compiler can also prove that a \`switch\` handles **every** member, a property called **exhaustiveness**.`,

  why: `Many bugs come from data that can be in several states, modelled with a bag of optional fields:

\`\`\`ts
{ loading: boolean; data?: User; error?: string }
\`\`\`

This type allows nonsense such as \`loading: true\` *and* an \`error\`, or neither \`data\` nor \`error\` after loading. Every consumer has to guess which combinations are real.

Discriminated unions make **impossible states unrepresentable**: each state carries exactly the data that exists in that state. When you later add a new state (say \`"refreshing"\`), exhaustiveness checking turns every \`switch\` that forgot it into a **compile error**, which is the safest kind of refactor. Redux actions, React reducers, API responses, workflow states, AST nodes and message protocols are all modelled this way in production code.`,

  how: `When the checker narrows a union by a property comparison (\`x.kind === "circle"\`), it keeps only the members whose \`kind\` type is compatible with \`"circle"\`. For this to work well, the discriminant must be a **literal type** (string, number or boolean literal, or \`undefined\`/\`null\`) in each member.

In a \`switch (x.kind)\`, each \`case\` narrows \`x\` to the matching members, and the compiler subtracts handled members as it goes. In the \`default\` branch (or after the switch, when every case returns), the remaining type is \`never\` if all members were handled. Assigning \`x\` to a variable of type \`never\` is legal only in that situation, so \`const check: never = x\` becomes a compile-time proof of exhaustiveness. If a member was missed, the assignment fails with *Type '{ kind: "triangle"; … }' is not assignable to type 'never'*.`,

  subtopics: [
    {
      title: "Anatomy of a discriminated union",
      body: `Three ingredients:

1. Several object types (interfaces or type aliases).
2. A **common property** present in all of them (\`kind\`, \`type\`, \`status\` are conventional names).
3. A **distinct literal type** for that property in each member.

The discriminant can also be destructured: since TypeScript 4.6, \`const { kind, payload } = action; if (kind === "add") payload…\` narrows \`payload\` too, as long as the destructured variables are \`const\`.`,
      code: {
        language: "typescript",
        code: `interface Circle { kind: "circle"; radius: number }
interface Rect   { kind: "rect"; width: number; height: number }
interface Tri    { kind: "triangle"; base: number; height: number }

type Shape = Circle | Rect | Tri;

function area(s: Shape): number {
  if (s.kind === "circle") return Math.PI * s.radius ** 2; // s: Circle
  if (s.kind === "rect") return s.width * s.height;        // s: Rect
  return (s.base * s.height) / 2;                          // s: Tri
}`,
      },
    },
    {
      title: "Exhaustiveness with never and assertNever",
      body: `\`never\` is the type with no values. After every member of a union has been handled, the remaining type is \`never\`. An \`assertNever\` helper exploits this twice: at **compile time** its parameter of type \`never\` rejects any unhandled member, and at **runtime** it throws if an unexpected value arrives anyway (for example a new \`kind\` from an older client or a bad payload).

An alternative is \`satisfies never\` in the default branch (\`default: throw new Error(x satisfies never)\`), or enabling a lint rule such as \`@typescript-eslint/switch-exhaustiveness-check\`.`,
      code: {
        language: "typescript",
        code: `function assertNever(value: never): never {
  throw new Error("Unhandled case: " + JSON.stringify(value));
}

function perimeter(s: Shape): number {
  switch (s.kind) {
    case "circle": return 2 * Math.PI * s.radius;
    case "rect": return 2 * (s.width + s.height);
    default: return assertNever(s);
    // error TS2345: Argument of type 'Tri' is not assignable to parameter of type 'never'.
  }
}`,
      },
    },
    {
      title: "Making impossible states unrepresentable",
      body: `Replace boolean flags and optional fields with explicit states. Consumers can no longer read \`data\` while loading, and there is no state where both \`data\` and \`error\` exist. This pattern is often called a **state machine type**: transitions become functions from one state to another, and the compiler checks that each transition produces a valid state.`,
      code: {
        language: "typescript",
        code: `// Before: 2^3 combinations, most of them invalid
type RequestStateLoose = { loading: boolean; data?: User; error?: string };

// After: exactly four valid states
type RequestState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; data: User }
  | { status: "error"; error: string };`,
      },
    },
    {
      title: "Result types for error handling",
      body: `A \`Result\` union (\`{ ok: true; value: T } | { ok: false; error: E }\`) uses a **boolean** literal as discriminant. It makes failure part of a function's type, so callers must check \`ok\` before reading \`value\`. This is common for parsing, validation and expected business errors, while exceptions stay reserved for truly unexpected failures. (Generic \`Result<T, E>\` types are covered further in the *Generics* module.)`,
    },
  ],

  syntax: {
    body: "The building blocks: a literal discriminant, narrowing with switch, and a `never`-based exhaustiveness check.",
    code: {
      language: "typescript",
      code: `type Event =
  | { type: "created"; id: string }
  | { type: "deleted"; id: string; reason: string };

function handle(e: Event) {
  switch (e.type) {
    case "created":
      return "new " + e.id;
    case "deleted":
      return "gone " + e.id + " (" + e.reason + ")";
    default: {
      const unreachable: never = e; // compile error if a case is missing
      throw new Error("Unknown event " + JSON.stringify(unreachable));
    }
  }
}`,
    },
  },

  examples: [
    {
      id: "shape-area",
      title: "Computing areas with a switch",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `type Shape =
  | { kind: "circle"; radius: number }
  | { kind: "square"; side: number }
  | { kind: "rect"; width: number; height: number };

function area(shape: Shape): number {
  switch (shape.kind) {
    case "circle":
      return Math.round(Math.PI * shape.radius ** 2);
    case "square":
      return shape.side ** 2;
    case "rect":
      return shape.width * shape.height;
  }
}

const shapes: Shape[] = [
  { kind: "circle", radius: 2 },
  { kind: "square", side: 3 },
  { kind: "rect", width: 2, height: 5 },
];
console.log(shapes.map(area));`,
      expectedOutput: `[ 13, 9, 10 ]`,
      explanation: "Inside each `case`, `shape` is narrowed to one member, so `shape.radius` is only accessible in the circle branch. The function has no `default`, yet TypeScript does not complain about a missing return: with `strict` it knows the switch is exhaustive, so the end of the function is unreachable.",
    },
    {
      id: "assert-never-runtime",
      title: "assertNever at compile time and at runtime",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `function assertNever(value: never): never {
  throw new Error("Unhandled value: " + JSON.stringify(value));
}

type Status = { state: "active" } | { state: "suspended"; until: string };

function badge(s: Status): string {
  switch (s.state) {
    case "active":
      return "green";
    case "suspended":
      return "orange until " + s.until;
    default:
      return assertNever(s);
  }
}

console.log(badge({ state: "active" }));
console.log(badge({ state: "suspended", until: "2026-01-01" }));

// Simulate a payload from a newer API version that the types don't know about:
const fromServer = JSON.parse('{"state":"banned"}');
try {
  badge(fromServer);
} catch (err) {
  console.log((err as Error).message);
}`,
      expectedOutput: `green
orange until 2026-01-01
Unhandled value: {"state":"banned"}`,
      explanation: "At compile time `assertNever(s)` only type-checks because `s` is `never` in `default`. At runtime, data from outside (here a `JSON.parse` result typed `any`) can still contain unknown states, and `assertNever` fails loudly instead of returning `undefined`. Adding `{ state: \"banned\" }` to `Status` would make the `default` line a compile error until a case is added.",
    },
    {
      id: "request-state",
      title: "Modelling request state without impossible combinations",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `interface User { name: string }

type RequestState =
  | { status: "idle" }
  | { status: "loading"; startedAt: number }
  | { status: "success"; data: User }
  | { status: "error"; message: string; retryable: boolean };

function render(state: RequestState): string {
  switch (state.status) {
    case "idle":
      return "Press load";
    case "loading":
      return "Loading since t=" + state.startedAt;
    case "success":
      return "Hello, " + state.data.name;
    case "error":
      return state.retryable ? "Error: " + state.message + " (retry)" : "Error: " + state.message;
  }
}

const timeline: RequestState[] = [
  { status: "idle" },
  { status: "loading", startedAt: 100 },
  { status: "error", message: "timeout", retryable: true },
  { status: "success", data: { name: "Ada" } },
];
for (const s of timeline) console.log(render(s));`,
      expectedOutput: `Press load
Loading since t=100
Error: timeout (retry)
Hello, Ada`,
      explanation: "Each state carries only the data that exists in it: there is no `data` while loading and no `message` on success. Writing `state.data` in the `error` case would be a compile error (Property 'data' does not exist on type '{ status: \"error\"; … }'), so a whole class of UI bugs disappears.",
    },
    {
      id: "result-type",
      title: "Advanced: a Result type with a boolean discriminant",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `type Result<T> = { ok: true; value: T } | { ok: false; error: string };

function parseAge(input: string): Result<number> {
  const n = Number(input);
  if (!Number.isInteger(n)) return { ok: false, error: "not an integer: " + input };
  if (n < 0 || n > 150) return { ok: false, error: "out of range: " + n };
  return { ok: true, value: n };
}

for (const raw of ["42", "abc", "200"]) {
  const result = parseAge(raw);
  if (result.ok) {
    console.log("age", result.value);   // result: { ok: true; value: number }
  } else {
    console.log("invalid", result.error); // result: { ok: false; error: string }
  }
}`,
      expectedOutput: `age 42
invalid not an integer: abc
invalid out of range: 200`,
      explanation: "`true` and `false` are literal types, so `ok` works as a discriminant. Callers cannot read `value` without checking `ok` first, which makes the failure path impossible to forget, unlike a thrown exception that is invisible in the function's type.",
    },
    {
      id: "cart-reducer",
      title: "Real-world: a typed reducer for a shopping cart",
      level: "real-world",
      language: "typescript",
      runnable: true,
      code: `interface Item { id: string; price: number; qty: number }
interface CartState { items: Item[] }

type CartAction =
  | { type: "add"; item: Item }
  | { type: "remove"; id: string }
  | { type: "setQty"; id: string; qty: number }
  | { type: "clear" };

function assertNever(x: never): never {
  throw new Error("Unknown action: " + JSON.stringify(x));
}

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "add":
      return { items: [...state.items, action.item] };
    case "remove":
      return { items: state.items.filter((i) => i.id !== action.id) };
    case "setQty":
      return {
        items: state.items.map((i) => (i.id === action.id ? { ...i, qty: action.qty } : i)),
      };
    case "clear":
      return { items: [] };
    default:
      return assertNever(action);
  }
}

const actions: CartAction[] = [
  { type: "add", item: { id: "a", price: 10, qty: 1 } },
  { type: "add", item: { id: "b", price: 5, qty: 2 } },
  { type: "setQty", id: "a", qty: 3 },
  { type: "remove", id: "b" },
];
const final = actions.reduce(cartReducer, { items: [] });
console.log(final.items);
console.log("total:", final.items.reduce((sum, i) => sum + i.price * i.qty, 0));`,
      expectedOutput: `[ { id: 'a', price: 10, qty: 3 } ]
total: 30`,
      explanation: "This is exactly how `useReducer` (React) and Redux reducers are typed. Each action carries only its own payload, the reducer narrows on `type`, and `assertNever` guarantees that adding a new action type (e.g. `applyCoupon`) produces compile errors in every reducer that does not handle it yet.",
    },
  ],

  internals: `### What the checker does

- **Discriminant detection.** A property is treated as discriminant when it exists in (at least some) union members and has a **unit type** (a literal, \`null\` or \`undefined\`) in at least one of them. Comparisons with \`===\`, \`!==\`, \`switch\` cases, and \`in\`/truthiness on that property trigger \`narrowTypeByDiscriminant\`, which filters the union by the property's type.
- **Switch narrowing.** For \`switch (x.kind)\`, each clause narrows by the union of its case labels (fall-through cases accumulate). The implicit default clause gets the union minus all handled literals. When that set is empty, the type is \`never\` and the switch is marked *exhaustive*, which is how TypeScript knows the end of the function is unreachable (no TS2366 "Function lacks ending return statement").
- **Performance.** Unions are stored as sorted, deduplicated sets of types. For large discriminated unions (hundreds of members, e.g. AST node types), TypeScript builds a map from discriminant value to member, so narrowing stays fast instead of comparing every member.

### Runtime cost

None beyond the property comparison you write. Unlike enums or classes, a discriminated union is just plain objects with a string property, which is why it serialises perfectly to JSON and works across network boundaries.`,

  mistakes: [
    {
      title: "Using a non-literal discriminant",
      explanation: "If the tag is typed as `string` instead of a literal, the compiler cannot tell members apart and nothing narrows. This often happens when objects are built in variables without a type annotation or `as const`.",
      wrong: { language: "typescript", code: `interface A { kind: string; a: number }\ninterface B { kind: string; b: number }\nfunction f(x: A | B) {\n  if (x.kind === "a") x.a; // error: Property 'a' does not exist on type 'A | B'\n}` },
      right: { language: "typescript", code: `interface A { kind: "a"; a: number }\ninterface B { kind: "b"; b: number }\nfunction f(x: A | B) {\n  if (x.kind === "a") x.a; // OK\n}` },
    },
    {
      title: "A default branch that hides missing cases",
      explanation: "A `default` that returns a fallback value silently swallows new members. You lose the compile error you wanted when someone adds a state.",
      wrong: { language: "typescript", code: `switch (action.type) {\n  case "add": return add(state, action);\n  default: return state; // new action types are silently ignored\n}` },
      right: { language: "typescript", code: `switch (action.type) {\n  case "add": return add(state, action);\n  default: return assertNever(action); // compile error until handled\n}` },
    },
    {
      title: "Optional flags instead of states",
      explanation: "`{ isLoading: boolean; error?: string; data?: T }` allows invalid combinations and forces every consumer to re-derive the real state. Use one union with a `status` discriminant.",
    },
    {
      title: "Destructuring the discriminant into a let variable",
      explanation: "Narrowing via destructured discriminants (TS 4.6+) only works for `const` bindings or parameters that are never reassigned. With `let`, the compiler cannot trust the relationship between the variables.",
      wrong: { language: "typescript", code: `let { type, payload } = action;\nif (type === "add") payload.item; // not narrowed` },
      right: { language: "typescript", code: `const { type, payload } = action;\nif (type === "add") payload.item; // narrowed` },
    },
  ],

  bestPractices: [
    "Use one consistent discriminant name across the codebase (`type` for actions/events, `status` or `kind` for states).",
    "End every `switch` over a union with `default: return assertNever(x)` (or enable the `switch-exhaustiveness-check` lint rule).",
    "Model states as unions so each state carries only the data valid in it; avoid parallel boolean flags.",
    "Prefer string literal discriminants over enums: they serialise to JSON as-is and need no import to construct.",
    "Validate the discriminant of external data at runtime; exhaustiveness is only guaranteed for values the compiler has seen.",
  ],

  interview: [
    {
      question: "What is a discriminated union and why is it useful?",
      answer: "A union of object types sharing a property whose type is a different literal in each member. Checking that property narrows the value to one member, giving type-safe access to member-specific fields. It models data with several distinct shapes (states, actions, results) and makes invalid combinations unrepresentable.",
      level: "beginner",
    },
    {
      question: "How do you make the compiler verify that a switch handles every case?",
      answer: "After all cases, the remaining type is `never`. Assign it to a `never`-typed variable or pass it to `assertNever(x: never): never`, which fails to compile if any member is unhandled and throws at runtime for unexpected values. With `strict`, a function whose switch returns in every case also gets no 'missing return' error.",
      level: "intermediate",
    },
    {
      question: "When would you choose a Result union over throwing exceptions?",
      answer: "For expected failures that callers must handle, such as validation or parsing errors, because the failure becomes part of the return type and cannot be ignored. Exceptions remain appropriate for unexpected failures (bugs, infrastructure errors) that should unwind to a central handler. TypeScript does not track thrown types, so exceptions are invisible in signatures.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "exhaustive-reducer",
      title: "Implement an exhaustive counter reducer",
      difficulty: "easy",
      language: "typescript",
      prompt: `Implement \`counterReducer(state: number, action: Action): number\` for:

\`\`\`ts
type Action =
  | { type: "increment"; by: number }
  | { type: "decrement"; by: number }
  | { type: "reset" };
\`\`\`

Use a \`switch\` on \`action.type\` and an \`assertNever\` helper in \`default\` that throws \`Error("Unknown action")\`.`,
      requirements: ["Switch on the discriminant", "`reset` returns 0", "Unknown actions throw `Unknown action`"],
      input: `counterReducer(5, { type: "increment", by: 2 })`,
      expectedOutput: "7",
      starter: `type Action =
  | { type: "increment"; by: number }
  | { type: "decrement"; by: number }
  | { type: "reset" };

function assertNever(value: never): never {
  throw new Error("Unknown action");
}

function counterReducer(state: number, action: Action): number {
  return state;
}
`,
      hints: [
        "Write one `case` per action type and return the new number.",
        "`action.by` is only available in the increment and decrement cases.",
        "In `default`, `return assertNever(action);`.",
      ],
      tests: [
        { description: "increment", call: `counterReducer(5, { type: "increment", by: 2 })`, expected: 7 },
        { description: "decrement", call: `counterReducer(5, { type: "decrement", by: 3 })`, expected: 2 },
        { description: "reset", call: `counterReducer(9, { type: "reset" })`, expected: 0 },
        { description: "unknown action throws", call: `(() => { try { counterReducer(1, { type: "double" }); return "no error"; } catch (e) { return e.message; } })()`, expected: "Unknown action", hidden: true },
        { description: "reduce a list of actions", call: `[{ type: "increment", by: 5 }, { type: "decrement", by: 1 }, { type: "increment", by: 10 }].reduce(counterReducer, 0)`, expected: 14, hidden: true },
      ],
      solution: `type Action =
  | { type: "increment"; by: number }
  | { type: "decrement"; by: number }
  | { type: "reset" };

function assertNever(value: never): never {
  throw new Error("Unknown action");
}

function counterReducer(state: number, action: Action): number {
  switch (action.type) {
    case "increment":
      return state + action.by;
    case "decrement":
      return state - action.by;
    case "reset":
      return 0;
    default:
      return assertNever(action);
  }
}`,
      explanation: "Each case narrows `action`, so `action.by` is only accessed where it exists. In `default` the type is `never`, which is why `assertNever(action)` compiles; at runtime it rejects unknown actions coming from untyped code.",
    },
    {
      kind: "code",
      id: "traffic-light",
      title: "A type-safe state machine",
      difficulty: "medium",
      language: "typescript",
      prompt: `Model a traffic light:

\`\`\`ts
type Light =
  | { color: "red"; secondsLeft: number }
  | { color: "green"; secondsLeft: number }
  | { color: "yellow" };
\`\`\`

Write \`next(light: Light): Light\`:
- red → green with \`secondsLeft: 30\`
- green → yellow
- yellow → red with \`secondsLeft: 20\`

Then write \`tick(light: Light): Light\`: for red/green, decrease \`secondsLeft\` by 1; when it would reach 0, return \`next(light)\` instead. Yellow always transitions with \`next\`.`,
      requirements: ["Use switch on `color` in `next`", "Return new objects (no mutation)", "`tick` transitions when secondsLeft reaches 0"],
      input: `next({ color: "red", secondsLeft: 3 })`,
      expectedOutput: "{ color: 'green', secondsLeft: 30 }",
      starter: `type Light =
  | { color: "red"; secondsLeft: number }
  | { color: "green"; secondsLeft: number }
  | { color: "yellow" };

function next(light: Light): Light {
  return light;
}

function tick(light: Light): Light {
  return light;
}
`,
      hints: [
        "`next` is a switch with three cases that each return a literal object.",
        "In `tick`, handle yellow first: `if (light.color === \"yellow\") return next(light);`.",
        "After that check, `light.secondsLeft` is available; compare `light.secondsLeft - 1` with 0.",
      ],
      tests: [
        { description: "red to green", call: `next({ color: "red", secondsLeft: 3 })`, expected: { color: "green", secondsLeft: 30 } },
        { description: "green to yellow", call: `next({ color: "green", secondsLeft: 1 })`, expected: { color: "yellow" } },
        { description: "yellow to red", call: `next({ color: "yellow" })`, expected: { color: "red", secondsLeft: 20 } },
        { description: "tick counts down", call: `tick({ color: "green", secondsLeft: 5 })`, expected: { color: "green", secondsLeft: 4 } },
        { description: "tick transitions at zero", call: `tick({ color: "red", secondsLeft: 1 })`, expected: { color: "green", secondsLeft: 30 }, hidden: true },
        { description: "tick on yellow", call: `tick({ color: "yellow" })`, expected: { color: "red", secondsLeft: 20 }, hidden: true },
        { description: "input is not mutated", call: `(() => { const l = { color: "green", secondsLeft: 5 }; tick(l); return l.secondsLeft; })()`, expected: 5, hidden: true },
      ],
      solution: `type Light =
  | { color: "red"; secondsLeft: number }
  | { color: "green"; secondsLeft: number }
  | { color: "yellow" };

function next(light: Light): Light {
  switch (light.color) {
    case "red":
      return { color: "green", secondsLeft: 30 };
    case "green":
      return { color: "yellow" };
    case "yellow":
      return { color: "red", secondsLeft: 20 };
  }
}

function tick(light: Light): Light {
  if (light.color === "yellow") return next(light);
  const remaining = light.secondsLeft - 1;
  if (remaining <= 0) return next(light);
  return { ...light, secondsLeft: remaining };
}`,
      explanation: "After the yellow check, `light` is narrowed to the red or green member, both of which have `secondsLeft`. The exhaustive switch in `next` needs no default return under `strict`, and the yellow state simply cannot carry a timer, so code that reads one does not compile.",
    },
    {
      kind: "self-check",
      id: "refactor-loose-state",
      title: "Refactor a flag-based type into a discriminated union",
      difficulty: "medium",
      language: "typescript",
      prompt: `A file upload component uses:

\`\`\`ts
interface UploadState {
  isUploading: boolean;
  progress?: number;
  fileUrl?: string;
  errorMessage?: string;
  isCancelled?: boolean;
}
\`\`\`

Rewrite it as a discriminated union and write \`statusText(s: UploadState): string\` with an exhaustive switch.`,
      requirements: ["One member per real state", "Each member carries only its own data", "Exhaustive switch with a never check"],
      hints: ["List the real states first: nothing selected, uploading, done, failed, cancelled.", "Progress only exists while uploading; the URL only exists when done."],
      checklist: [
        "Union has members such as `idle`, `uploading` (with `progress`), `done` (with `fileUrl`), `failed` (with `errorMessage`), `cancelled`",
        "A single literal discriminant (e.g. `status`) is present in every member",
        "No member has optional fields that belong to another state",
        "`statusText` uses `switch (s.status)` and ends with `assertNever(s)` or a `never` assignment",
        "Reading `s.fileUrl` outside the `done` case would be a compile error",
      ],
      solution: `type UploadState =
  | { status: "idle" }
  | { status: "uploading"; progress: number }
  | { status: "done"; fileUrl: string }
  | { status: "failed"; errorMessage: string }
  | { status: "cancelled" };

function assertNever(x: never): never {
  throw new Error("Unexpected state: " + JSON.stringify(x));
}

function statusText(s: UploadState): string {
  switch (s.status) {
    case "idle": return "Choose a file";
    case "uploading": return "Uploading " + Math.round(s.progress * 100) + "%";
    case "done": return "Uploaded to " + s.fileUrl;
    case "failed": return "Failed: " + s.errorMessage;
    case "cancelled": return "Upload cancelled";
    default: return assertNever(s);
  }
}`,
      explanation: "The original interface allowed 32 combinations of flags, most of them meaningless. The union has exactly five states, each with the data it needs, and the exhaustive switch guarantees every UI text is defined.",
    },
  ],

  quiz: [
    {
      id: "q-du-requirement",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What must the discriminant property's type be in each member of a discriminated union?",
      options: ["`string`", "A literal type (such as `\"circle\"` or `true`)", "An enum", "A symbol"],
      answer: 1,
      optionNotes: ["With plain `string` every member looks the same and nothing narrows.", null, "Enum members work because they are literal-like, but literals are the general rule.", "Symbols are not used as discriminants."],
      explanation: "Narrowing compares the property against a literal and keeps only members whose literal type matches, so each member needs a distinct literal (unit) type.",
    },
    {
      id: "q-never-default",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In the `default` branch of a switch that handles every member of a union, what is the type of the switched value?",
      options: ["`unknown`", "`any`", "`never`", "The full union"],
      answer: 2,
      explanation: "All members have been subtracted, leaving `never`. That is why `const x: never = value` there compiles, and fails as soon as a member is missing.",
    },
    {
      id: "q-du-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After adding `{ type: \"applyCoupon\"; code: string }` to `CartAction`, nothing fails to compile, but coupons are ignored at runtime. Which reducer code explains it?",
      options: ["`default: return assertNever(action);`", "`default: return state;`", "A switch with no default where every case returns", "`const _exhaustive: never = action;` in default"],
      answer: 1,
      explanation: "A fallback `default` accepts any unhandled action, so the compiler cannot help. Both `assertNever` and a `never` assignment would produce an error for the new action.",
    },
    {
      id: "q-du-output",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this print?",
      code: { language: "typescript", code: `type R = { ok: true; value: number } | { ok: false; error: string };\nconst rs: R[] = [{ ok: true, value: 2 }, { ok: false, error: "x" }, { ok: true, value: 3 }];\nconsole.log(rs.reduce((n, r) => (r.ok ? n + r.value : n), 0));` },
      options: ["5", "2", "NaN", "\"2x3\""],
      answer: 0,
      explanation: "Only the `ok: true` members contribute their `value`: 2 + 3 = 5. Inside `r.ok ? … : …` the first branch narrows `r` to the success member.",
    },
    {
      id: "q-du-boolean",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A boolean property such as `ok: true` / `ok: false` can serve as a discriminant.",
      answer: true,
      explanation: "`true` and `false` are literal types, so they discriminate exactly like string literals.",
    },
    {
      id: "q-du-helper",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the helper signature used for exhaustiveness checks: `function assertNever(value: ____): never`",
      accepted: ["never"],
      explanation: "The parameter type `never` means the call only compiles when every union member has been handled.",
    },
  ],

  recap: [
    "A discriminated union shares a literal-typed tag property across all members.",
    "Comparing the tag (`if`/`switch`) narrows to one member and unlocks its fields.",
    "When every member is handled the remaining type is `never`; `assertNever` turns missed cases into compile errors and unexpected data into runtime errors.",
    "Model states and actions as unions to make impossible states unrepresentable.",
    "`Result` unions with `ok: true | false` make failure part of the type.",
  ],

  flashcards: [
    { id: "fc-du", kind: "definition", front: "Discriminated union", back: "A union of object types sharing a property with a distinct literal type per member, used to narrow to one member." },
    { id: "fc-assert-never", kind: "syntax", front: "assertNever helper", back: "`function assertNever(x: never): never { throw new Error(\"Unhandled: \" + JSON.stringify(x)); }`" },
    { id: "fc-impossible", kind: "concept", front: "\"Make impossible states unrepresentable\"", back: "Design types so invalid combinations (loading + error + data) cannot be constructed, usually via a discriminated union." },
    { id: "fc-default", kind: "mistake", front: "Why is `default: return state` risky in a reducer?", back: "It silently handles new action types, so the compiler cannot warn you when a case is missing." },
  ],

  references: [
    { label: "TypeScript Handbook: Discriminated unions", url: "https://www.typescriptlang.org/docs/handbook/2/narrowing.html#discriminated-unions" },
    { label: "TypeScript Handbook: Exhaustiveness checking", url: "https://www.typescriptlang.org/docs/handbook/2/narrowing.html#exhaustiveness-checking" },
    { label: "React: Typing useReducer", url: "https://react.dev/learn/typescript#typing-usereducer" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const narrowing: Module = {
  slug: "narrowing",
  title: "Narrowing, Type Guards and Discriminated Unions",
  level: "intermediate",
  introduction: "Unions describe values that can be one of several types; narrowing is how you safely use them. This module shows how TypeScript's control-flow analysis follows your runtime checks, how to write your own type predicates and assertion functions, and how discriminated unions with exhaustiveness checking let you model states, actions and results so that impossible states cannot be represented.",
  objectives: [
    "Narrow unions and `unknown` values with built-in guards",
    "Write and test user-defined type predicates and assertion functions",
    "Design discriminated unions for states, actions and results",
    "Enforce exhaustive handling with `never`",
  ],
  lessons: [typeNarrowingAndTypeGuards, discriminatedUnions],
  quiz: [
    {
      id: "m4-guard-kinds",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these narrow `value: Date | string | null` to `Date` inside the `if`? (Select all that apply)",
      options: ["`if (value instanceof Date)`", "`if (typeof value === \"object\")`", "`if (value && typeof value !== \"string\")`", "`if (value as Date)`"],
      answers: [0, 2],
      optionNotes: [null, "`typeof null` is \"object\", so the type is `Date | null`.", null, "`as` is a cast, not a check; the condition just tests truthiness of the cast value."],
      explanation: "`instanceof Date` narrows directly. Truthiness removes `null` (and empty string), and `typeof !== \"string\"` removes `string`, leaving `Date`.",
    },
    {
      id: "m4-predicate",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What does the return type `value is Order` tell the compiler?",
      options: ["The function always returns an Order", "If the function returns true, the argument is an Order", "The argument is converted to an Order", "The function throws unless the argument is an Order"],
      answer: 1,
      explanation: "A type predicate links a boolean result to the argument's type. Throwing on failure is the behaviour of an assertion function (`asserts value is Order`).",
    },
    {
      id: "m4-exhaustive",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You add a new member to a `PaymentEvent` union used in 12 switch statements across the code base. How do you guarantee the compiler lists every switch that must handle it?",
      options: ["Add a `default: break` to every switch", "End every switch with `default: return assertNever(event)`", "Use an enum instead", "Add `// @ts-check` to each file"],
      answer: 1,
      explanation: "With an `assertNever` (or `never` assignment) in each default, any switch missing the new member fails to compile, giving you a precise to-do list.",
    },
    {
      id: "m4-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "typescript", code: `type A = { kind: "a"; n: number } | { kind: "b"; s: string };\nconst xs: A[] = [{ kind: "b", s: "hi" }, { kind: "a", n: 2 }];\nconsole.log(xs.map((x) => (x.kind === "a" ? x.n * 10 : x.s.length)));` },
      options: ["[ 2, 20 ]", "[ 'hi', 20 ]", "[ 2, 2 ]", "[ 20, 2 ]"],
      answer: 0,
      explanation: "For `{ kind: \"b\", s: \"hi\" }` the result is `\"hi\".length`, i.e. 2. For `{ kind: \"a\", n: 2 }` it is `2 * 10 = 20`.",
    },
    {
      id: "m4-unknown",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "You can call `.toUpperCase()` directly on a value typed `unknown`.",
      answer: false,
      explanation: "`unknown` forbids property access and calls until you narrow it, e.g. with `typeof value === \"string\"`.",
    },
  ],
  assignment: {
    title: "Type-safe message handling for a chat client",
    brief: "Build the message-processing core of a chat client. Raw messages arrive from a WebSocket as `unknown`. Validate them into a discriminated union of message types, then process them with an exhaustive reducer that updates the client's state.",
    requirements: [
      "Define a `ServerMessage` discriminated union with at least four members (e.g. `message`, `typing`, `userJoined`, `userLeft`) using a `type` discriminant",
      "Write `parseServerMessage(raw: unknown): ServerMessage | null` using built-in guards and at least one custom type predicate; no `any` and no `as` casts",
      "Model the connection as a union (`connecting`, `connected`, `reconnecting` with attempt count, `closed` with reason)",
      "Write a `chatReducer(state, message)` that handles every message type with an `assertNever` default",
    ],
    acceptanceCriteria: [
      "`tsc --strict --noEmit` passes with no casts in the parsing code",
      "Adding a fifth message type to the union produces compile errors in the reducer until it is handled",
      "Malformed messages (wrong field types, unknown `type`) are rejected by the parser and covered by tests",
      "No state allows reading a reconnect attempt count while `connected`",
    ],
    stretchGoals: ["Replace the hand-written parser with a schema library and derive the union type from the schema", "Add an assertion function used at startup to verify required configuration"],
  },
  summary: [
    "Control-flow analysis narrows declared types based on `typeof`, equality, truthiness, `in`, `instanceof` and predicates.",
    "Type predicates and assertion functions package runtime validation into reusable, type-aware helpers; the compiler trusts them.",
    "Discriminated unions model data with several shapes; a literal tag lets the compiler narrow to one member.",
    "`never`-based exhaustiveness checks turn forgotten cases into compile errors.",
  ],
};

export default narrowing;
