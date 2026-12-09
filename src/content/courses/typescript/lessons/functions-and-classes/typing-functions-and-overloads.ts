import type { Lesson } from "@/types/content";

const typingFunctionsAndOverloads: Lesson = {
  slug: "typing-functions-and-overloads",
  title: "Typing Functions: Parameters, Function Types, this and Overloads",
  level: "intermediate",
  minutes: 35,
  summary: "Annotate parameters and return types, describe callbacks with function types, type `this`, understand void, and write overloads only when a union or generic cannot express the signature.",
  objectives: [
    "Annotate parameters and return types, including optional, default and rest parameters",
    "Describe functions as values with function type expressions and call signatures",
    "Explain how `void` differs from `undefined` for return types and callbacks",
    "Declare a `this` parameter for functions that depend on their receiver",
    "Write overload signatures with a compatible implementation, and know when to prefer unions or generics",
  ],
  keyConcepts: ["Parameter annotations", "Return type inference", "Optional and default parameters", "Rest parameters", "Function type expression", "Call signature", "this parameter", "void", "Overload signatures", "Implementation signature"],

  what: `Functions are where most type information flows in a TypeScript program. You annotate each **parameter** (\`price: number\`), optionally the **return type** (\`: string\`), and TypeScript checks every call against that signature: argument count, argument types and how the result is used.

Functions are also values, so TypeScript has types *for* functions: **function type expressions** such as \`(item: Item) => boolean\`, and **call signatures** inside object types for functions that also carry properties.

**Overloads** let one function present several distinct signatures to callers, for example \`parse(input: string): Date\` and \`parse(input: number): Date\`, backed by a single implementation.`,

  why: `Function signatures are the contracts between modules and between teams. A precise signature:

- Rejects wrong calls at compile time (\`setTimeout("5", 100)\`, a missing argument, a swapped parameter order).
- Documents intent: \`onChange: (value: string) => void\` tells readers exactly what a callback receives and that its result is ignored.
- Makes callbacks safe: when you pass an arrow function to \`map\` or an event handler, its parameters are typed automatically through **contextual typing**.
- Guides refactoring: change a parameter type and every incompatible caller lights up.

Overloads matter for library-style APIs whose return type depends on the arguments, such as \`document.createElement("canvas")\` returning \`HTMLCanvasElement\`.`,

  how: `For each call, the checker resolves the callee's signatures and performs **overload resolution**:

1. Candidate signatures are tried **in declaration order**.
2. For each, the argument count must fit (required ≤ args ≤ total, or a rest parameter), and each argument must be assignable to the parameter type. Arrow functions passed as arguments are **contextually typed** from the parameter's function type.
3. The first signature that fits is chosen and its return type becomes the type of the call expression. If none fits, you get an error describing the closest candidate (*No overload matches this call*).

Return types are **inferred** from \`return\` statements when not annotated: the union of all returned expressions' types. Function types are compared **structurally**: a function with fewer parameters is assignable to a function type expecting more (extra arguments are simply ignored in JavaScript), and parameter types are checked contravariantly under \`strictFunctionTypes\`.`,

  subtopics: [
    {
      title: "Optional, default and rest parameters",
      body: `- **Optional** \`name?: string\`: the parameter may be omitted; its type inside the function is \`string | undefined\`. Optional parameters must come after required ones.
- **Default** \`retries = 3\`: also optional for callers; the type is inferred from the default (\`number\`) and is never \`undefined\` inside the body because the default applies when \`undefined\` is passed.
- **Rest** \`...ids: number[]\`: collects remaining arguments into an array; can also be a tuple type (\`...args: [string, number]\`) for exact positional typing.

Destructured parameters are annotated as a whole: \`function f({ a, b }: { a: number; b?: string })\`, not per variable.`,
      code: {
        language: "typescript",
        code: `function connect(host: string, port = 5432, label?: string): string {
  return (label ?? "db") + "@" + host + ":" + port; // port: number, label: string | undefined
}

function sum(...values: number[]): number {
  return values.reduce((a, b) => a + b, 0);
}

function createUser({ name, admin = false }: { name: string; admin?: boolean }) {
  return { name, admin };
}`,
      },
    },
    {
      title: "Function type expressions and call signatures",
      body: `A function type expression \`(a: number, b: number) => number\` describes a function value. Parameter names are required in the syntax but are documentation only; compatibility depends on positions and types.

When a function also has properties (like a middleware with a \`displayName\`), use an object type with a **call signature**: \`{ (input: string): number; displayName: string }\`. A **construct signature** (\`new (x: number): Point\`) describes something callable with \`new\`.

Contextual typing means you rarely annotate callback parameters yourself: in \`[1, 2].map((n) => n * 2)\`, \`n\` is inferred as \`number\` from \`map\`'s signature.`,
      code: {
        language: "typescript",
        code: `type Comparator<T> = (a: T, b: T) => number;

type Handler = {
  (event: string): void;   // call signature
  description: string;     // plus a property
};

const byLength: Comparator<string> = (a, b) => a.length - b.length; // a, b: string`,
      },
    },
    {
      title: "void vs undefined",
      body: `A return type of \`void\` means "the result should not be used". It is not the same as \`undefined\`:

- A function **declared** with \`: void\` may not return a value (except \`undefined\`).
- A function **type** with a \`void\` return, used for a callback, accepts functions that *do* return something; the value is simply ignored. That is why \`[1, 2].forEach((n) => list.push(n))\` compiles even though \`push\` returns a number.
- \`: undefined\` (allowed without an explicit \`return\` since TypeScript 5.1) means callers may rely on the result being \`undefined\`.

\`never\` is the return type of functions that never return normally: they always throw or loop forever.`,
      code: {
        language: "typescript",
        code: `type Listener = (value: string) => void;
const values: string[] = [];
const listener: Listener = (v) => values.push(v); // OK: return value ignored

function fail(message: string): never {
  throw new Error(message);
}`,
      },
    },
    {
      title: "Typing this",
      body: `JavaScript decides \`this\` at call time. TypeScript lets you declare the expected receiver with a fake first parameter named \`this\`, which is erased at compile time. The compiler then rejects calls with the wrong receiver, such as detaching a method and calling it standalone.

\`noImplicitThis\` (part of \`strict\`) reports functions where \`this\` would implicitly be \`any\`. Arrow functions have no own \`this\`, so they cannot declare a \`this\` parameter; they capture the surrounding one.`,
      code: {
        language: "typescript",
        code: `interface Counter { count: number }

function increment(this: Counter, by: number) {
  this.count += by;
}

const c: Counter = { count: 0 };
increment.call(c, 2); // OK
// increment(2);      // error TS2684: The 'this' context of type 'void' is not assignable to method's 'this' of type 'Counter'.`,
      },
    },
    {
      title: "Overloads: signatures vs implementation",
      body: `An overloaded function has two or more **overload signatures** (no body) followed by one **implementation signature** with a body. Callers see **only the overload signatures**; the implementation signature is hidden and must be general enough to accept every overload.

Rules worth remembering:

- Order overloads from most specific to most general, because resolution picks the first match.
- The implementation must manually check arguments at runtime; overloads are erased and produce a single JavaScript function.
- **Prefer a union parameter** when the return type does not depend on which variant was passed, and **prefer generics** when the return type is a direct function of an argument type. Use overloads when the relationship is a lookup table (string literal → specific type) or the parameter lists differ in shape.`,
      code: {
        language: "typescript",
        code: `function toArray(value: string): string[];
function toArray(value: number): number[];
function toArray(value: string | number): (string | number)[] {  // implementation, hidden
  return [value];
}

const a = toArray("x"); // string[]
const b = toArray(1);   // number[]
// toArray(true);       // error TS2769: No overload matches this call.`,
      },
    },
  ],

  syntax: {
    body: "Function declarations, expressions and types side by side.",
    code: {
      language: "typescript",
      code: `// declaration with parameter and return annotations
function area(width: number, height: number): number {
  return width * height;
}

// arrow function stored in a typed variable
const greet: (name: string) => string = (name) => "Hi " + name;

// optional, default and rest
function log(message: string, level = "info", ...tags: string[]): void {}

// this parameter
function handler(this: HTMLElement, ev: MouseEvent) {}

// overloads
function pad(value: string, width: number): string;
function pad(value: number, width: number): string;
function pad(value: string | number, width: number): string {
  return String(value).padStart(width);
}`,
    },
  },

  examples: [
    {
      id: "params-defaults-rest",
      title: "Optional, default and rest parameters at runtime",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `function formatName(first: string, last?: string, separator = " "): string {
  return last === undefined ? first : first + separator + last;
}

function average(label: string, ...scores: number[]): string {
  if (scores.length === 0) return label + ": no scores";
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  return label + ": " + avg.toFixed(1);
}

console.log(formatName("Ada"));
console.log(formatName("Ada", "Lovelace"));
console.log(formatName("Lovelace", "Ada", ", "));
console.log(average("math", 90, 75, 88));
console.log(average("art"));`,
      expectedOutput: `Ada
Ada Lovelace
Lovelace, Ada
math: 84.3
art: no scores`,
      explanation: "`last` is `string | undefined` inside the function, so it must be checked before concatenating. `separator` is plain `string` because the default fills in `undefined`. `scores` is always an array (possibly empty), never `undefined`.",
    },
    {
      id: "function-types-callbacks",
      title: "Function types and contextual typing for callbacks",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `type Predicate<T> = (item: T) => boolean;
type Transform<T, R> = (item: T) => R;

function pipeline<T, R>(items: T[], keep: Predicate<T>, map: Transform<T, R>): R[] {
  const out: R[] = [];
  for (const item of items) {
    if (keep(item)) out.push(map(item));
  }
  return out;
}

interface Order { id: number; total: number; paid: boolean }

const orders: Order[] = [
  { id: 1, total: 40, paid: true },
  { id: 2, total: 15, paid: false },
  { id: 3, total: 99, paid: true },
];

// o is inferred as Order from the function types: no annotations needed
const paidLabels = pipeline(orders, (o) => o.paid, (o) => "#" + o.id + " $" + o.total);
console.log(paidLabels);

// A function with fewer parameters is assignable to a type expecting more:
const alwaysTrue: Predicate<Order> = () => true;
console.log(pipeline(orders, alwaysTrue, (o) => o.id));`,
      expectedOutput: `[ '#1 $40', '#3 $99' ]
[ 1, 2, 3 ]`,
      explanation: "The arrow functions get their parameter types from `Predicate<T>` and `Transform<T, R>` once `T` is inferred as `Order` from the first argument. `() => true` is a valid `Predicate<Order>` because ignoring arguments is always safe in JavaScript.",
    },
    {
      id: "this-parameter",
      title: "Declaring this and binding methods",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `interface Account {
  owner: string;
  balance: number;
}

function deposit(this: Account, amount: number): string {
  this.balance += amount;
  return this.owner + " now has " + this.balance;
}

const acc: Account = { owner: "Grace", balance: 10 };

console.log(deposit.call(acc, 5));

const boundDeposit = deposit.bind(acc); // (amount: number) => string
console.log(boundDeposit(20));

// The compiled JavaScript has no 'this' parameter:
console.log("declared parameters:", deposit.length);`,
      expectedOutput: `Grace now has 15
Grace now has 35
declared parameters: 1`,
      explanation: "The `this: Account` parameter exists only for the checker: `deposit.length` is 1 at runtime because it was erased. With `strictBindCallApply` (part of `strict`), `call` and `bind` are typed precisely, so `deposit.call(acc, \"5\")` would be a compile error.",
    },
    {
      id: "overloads-runtime",
      title: "Overloads with a single runtime implementation",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `function parseDate(timestamp: number): Date;
function parseDate(iso: string): Date;
function parseDate(year: number, month: number, day: number): Date;
function parseDate(a: number | string, month?: number, day?: number): Date {
  if (typeof a === "string") return new Date(a);
  if (month !== undefined && day !== undefined) {
    return new Date(Date.UTC(a, month - 1, day));
  }
  return new Date(a);
}

console.log(parseDate(0).toISOString());
console.log(parseDate("2024-02-29T12:00:00Z").toISOString());
console.log(parseDate(2025, 12, 31).toISOString());
// parseDate(2025, 12);  // error TS2575: No overload expects 2 arguments, but overloads do exist that expect either 1 or 3 arguments.
console.log(typeof parseDate, parseDate.length);`,
      expectedOutput: `1970-01-01T00:00:00.000Z
2024-02-29T12:00:00.000Z
2025-12-31T00:00:00.000Z
function 3`,
      explanation: "Callers see three clean signatures and cannot call the 2-argument form that the implementation signature would technically allow. At runtime there is one function whose body inspects its arguments; the overload signatures are erased.",
    },
    {
      id: "overload-vs-union",
      title: "Real-world: overloads for a typed element factory",
      level: "real-world",
      language: "typescript",
      runnable: true,
      code: `interface InputField { kind: "input"; value: string }
interface Checkbox { kind: "checkbox"; checked: boolean }
interface Slider { kind: "slider"; value: number; min: number; max: number }

// The return type depends on the literal argument: a lookup table.
function createField(kind: "input"): InputField;
function createField(kind: "checkbox"): Checkbox;
function createField(kind: "slider"): Slider;
function createField(kind: "input" | "checkbox" | "slider"): InputField | Checkbox | Slider {
  switch (kind) {
    case "input": return { kind, value: "" };
    case "checkbox": return { kind, checked: false };
    case "slider": return { kind, value: 50, min: 0, max: 100 };
  }
}

const slider = createField("slider"); // Slider, so .max is available
const box = createField("checkbox");  // Checkbox
console.log(slider.max - slider.min, box.checked);

// When the return type does NOT depend on the argument, a union is simpler:
function describeLength(value: string | unknown[]): string {
  return "length " + value.length;
}
console.log(describeLength("abc"), describeLength([1, 2]));`,
      expectedOutput: `100 false
length 3 length 2`,
      explanation: "This mirrors how `document.createElement` is typed in lib.dom.d.ts (through a map type plus a generic, the modern alternative). Overloads shine when each literal argument maps to a different result type. `describeLength` always returns `string`, so splitting it into overloads would only add noise.",
    },
  ],

  internals: `### How signatures are checked

- **Signature objects.** Each function declaration produces a \`Signature\` with type parameters, parameters, a minimum argument count, a rest flag and a (possibly inferred) return type. Overloaded functions have several signatures on one symbol; the implementation signature is excluded from the symbol's visible signatures.
- **Overload resolution** (\`resolveCall\`) runs in passes: first excluding context-sensitive arguments (unannotated arrow functions), inferring type arguments from the rest, then re-checking with contextual types. This two-phase approach is why \`pipeline(orders, (o) => …)\` can infer \`T\` from \`orders\` before typing \`o\`.
- **Variance of parameters.** With \`strictFunctionTypes\`, parameters of *function type* properties are checked **contravariantly** (a handler for \`Animal\` can be used where a handler for \`Dog\` is expected, not vice versa). Parameters of *method* syntax (\`method(x: T): void\`) remain **bivariant** for historical compatibility with DOM and array types; prefer property syntax (\`method: (x: T) => void\`) in your own interfaces for stricter checks.
- **Return type inference** unions the types of all \`return\` expressions after widening literals (\`return "a"\` gives \`string\` unless the context expects a literal). Functions with no reachable return get \`void\`; those that never complete get \`never\` (for function expressions/arrows).

### What is emitted

Overload signatures, the \`this\` parameter and all annotations are erased. Default parameters and rest parameters are native JavaScript (down-levelled only for very old targets), so they cost nothing extra.`,

  mistakes: [
    {
      title: "Implementation signature not visible to callers",
      explanation: "With overloads, only the overload signatures are callable. Developers often expect the broad implementation signature to be usable too.",
      wrong: { language: "typescript", code: `function len(s: string): number;\nfunction len(a: unknown[]): number;\nfunction len(x: string | unknown[]) { return x.length; }\n\ndeclare const v: string | unknown[];\nlen(v); // error TS2769: No overload matches this call.` },
      right: { language: "typescript", code: `// No overloads needed: the return type does not depend on the variant\nfunction len(x: string | unknown[]): number { return x.length; }\nlen(v); // OK` },
    },
    {
      title: "Ordering overloads from general to specific",
      explanation: "Resolution picks the first matching overload, so a general signature placed first hides the specific ones.",
      wrong: { language: "typescript", code: `function fn(x: unknown): unknown;\nfunction fn(x: string): string; // never chosen\nfunction fn(x: unknown) { return x; }` },
      right: { language: "typescript", code: `function fn(x: string): string;\nfunction fn(x: unknown): unknown;\nfunction fn(x: unknown) { return x; }` },
    },
    {
      title: "Using `Function` or `any` for callbacks",
      explanation: "The `Function` type accepts any callable and returns `any` when called, so argument and return types go unchecked. Write the precise function type.",
      wrong: { language: "typescript", code: `function retry(task: Function, times: number) {\n  return task(); // any\n}` },
      right: { language: "typescript", code: `function retry<T>(task: () => Promise<T>, times: number): Promise<T> {\n  return task();\n}` },
    },
    {
      title: "Optional parameter instead of a default",
      explanation: "`retries?: number` forces every use inside the body to handle `undefined`. If there is a sensible default, declare it and the type stays `number`.",
      wrong: { language: "typescript", code: `function fetchWithRetry(url: string, retries?: number) {\n  for (let i = 0; i < (retries ?? 3); i++) { /* ... */ }\n}` },
      right: { language: "typescript", code: `function fetchWithRetry(url: string, retries = 3) {\n  for (let i = 0; i < retries; i++) { /* ... */ }\n}` },
    },
  ],

  bestPractices: [
    "Always annotate parameters; annotate return types on exported/public functions so their contract cannot change accidentally.",
    "Let contextual typing type callback parameters instead of repeating annotations.",
    "Use `void` for callbacks whose result is ignored, and `never` for functions that always throw.",
    "Prefer unions or generics over overloads; reach for overloads only when the return type depends on the argument in a table-like way.",
    "Use property syntax (`onSave: (x: Doc) => void`) rather than method syntax in interfaces to get strict parameter checking.",
    "Replace long positional parameter lists with a single options object parameter.",
  ],

  interview: [
    {
      question: "What is the difference between overload signatures and the implementation signature?",
      answer: "Overload signatures are the public, body-less declarations that callers can use. The implementation signature is the last declaration with a body; it must be compatible with all overloads but is not callable directly. All of them compile to a single JavaScript function whose body must check arguments at runtime.",
      level: "intermediate",
    },
    {
      question: "Why does `[1, 2].forEach(n => arr.push(n))` compile if forEach's callback returns void?",
      answer: "A `void` return in a function *type* means the caller ignores the result, so functions returning any value are assignable to it. Only function *declarations* annotated `: void` are prevented from returning values.",
      level: "intermediate",
    },
    {
      question: "When would you use a `this` parameter?",
      answer: "For standalone functions that are called with an explicit receiver: event handlers assigned to DOM properties, functions added to prototypes, or utilities invoked via call/apply. The `this` parameter is erased at compile time but lets the compiler reject calls with the wrong or missing receiver.",
      level: "intermediate",
    },
    {
      question: "Explain parameter bivariance and strictFunctionTypes.",
      answer: "Under `strictFunctionTypes`, parameters of function-typed properties are compared contravariantly: `(x: Animal) => void` is assignable to `(x: Dog) => void` but not the other way around. Method-syntax declarations remain bivariant for compatibility (e.g. Array<T> methods), so a less safe assignment can slip through when interfaces use method syntax.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "compose-functions",
      title: "Compose typed functions",
      difficulty: "easy",
      language: "typescript",
      prompt: "Write `compose<A, B, C>(f: (b: B) => C, g: (a: A) => B): (a: A) => C` that returns a function applying `g` first and then `f`. Also write `applyAll(value: number, ...fns: ((n: number) => number)[]): number` that applies each function in order (left to right) and returns the result.",
      requirements: ["`compose` returns a new function", "`applyAll` uses a rest parameter", "With no functions, `applyAll` returns the value unchanged"],
      input: `compose((n: number) => n * 2, (s: string) => s.length)("abc")`,
      expectedOutput: "6",
      starter: `function compose<A, B, C>(f: (b: B) => C, g: (a: A) => B): (a: A) => C {
  return (a) => undefined as unknown as C;
}

function applyAll(value: number, ...fns: ((n: number) => number)[]): number {
  return value;
}
`,
      hints: [
        "`compose` returns `(a) => f(g(a))`.",
        "`applyAll` can loop over `fns` updating a variable, or use `reduce`.",
        "`fns.reduce((acc, fn) => fn(acc), value)` handles the empty case automatically.",
      ],
      tests: [
        { description: "compose string length then double", call: `compose((n) => n * 2, (s) => s.length)("abc")`, expected: 6 },
        { description: "applyAll in order", call: `applyAll(2, (n) => n + 1, (n) => n * 10)`, expected: 30 },
        { description: "applyAll with no functions", call: `applyAll(7)`, expected: 7 },
        { description: "order matters", call: `applyAll(2, (n) => n * 10, (n) => n + 1)`, expected: 21, hidden: true },
        { description: "compose returns a reusable function", call: `(() => { const f = compose((n) => n + 1, (n) => n * 3); return [f(1), f(2)]; })()`, expected: [4, 7], hidden: true },
      ],
      solution: `function compose<A, B, C>(f: (b: B) => C, g: (a: A) => B): (a: A) => C {
  return (a) => f(g(a));
}

function applyAll(value: number, ...fns: ((n: number) => number)[]): number {
  return fns.reduce((acc, fn) => fn(acc), value);
}`,
      explanation: "The function types tie the pieces together: `g`'s output type `B` must match `f`'s input. The returned arrow function's parameter `a` is contextually typed as `A`. The rest parameter `fns` is always an array, so `reduce` with an initial value works for zero functions.",
    },
    {
      kind: "code",
      id: "format-overloads",
      title: "Implement an overloaded formatter",
      difficulty: "medium",
      language: "typescript",
      prompt: `Implement \`format\` with these overloads:

\`\`\`ts
function format(value: number, decimals: number): string;   // fixed decimals: format(3.14159, 2) → "3.14"
function format(value: Date): string;                         // ISO date only: "2024-05-01"
function format(value: string[], separator?: string): string; // joined, default separator ", "
\`\`\`

Write the implementation signature yourself and check the arguments at runtime.`,
      requirements: ["Three overload signatures exactly as above", "One implementation that checks argument types", "Dates formatted as YYYY-MM-DD from `toISOString()`"],
      input: `format(3.14159, 2)`,
      expectedOutput: `"3.14"`,
      starter: `function format(value: number, decimals: number): string;
function format(value: Date): string;
function format(value: string[], separator?: string): string;
function format(value: number | Date | string[], extra?: number | string): string {
  return "";
}
`,
      hints: [
        "Check `typeof value === \"number\"` first and use `toFixed(extra as number)`.",
        "Use `value instanceof Date` and `toISOString().slice(0, 10)`.",
        "For arrays, `value.join(typeof extra === \"string\" ? extra : \", \")`.",
      ],
      tests: [
        { description: "number with decimals", call: `format(3.14159, 2)`, expected: "3.14" },
        { description: "date", call: `format(new Date("2024-05-01T10:00:00Z"))`, expected: "2024-05-01" },
        { description: "array default separator", call: `format(["a", "b", "c"])`, expected: "a, b, c" },
        { description: "array custom separator", call: `format(["a", "b"], " | ")`, expected: "a | b", hidden: true },
        { description: "zero decimals", call: `format(2.5, 0)`, expected: "3", hidden: true },
      ],
      solution: `function format(value: number, decimals: number): string;
function format(value: Date): string;
function format(value: string[], separator?: string): string;
function format(value: number | Date | string[], extra?: number | string): string {
  if (typeof value === "number") {
    return value.toFixed(typeof extra === "number" ? extra : 0);
  }
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return value.join(typeof extra === "string" ? extra : ", ");
}`,
      explanation: "The overloads give callers precise combinations (you cannot pass a separator with a Date). The implementation signature is the union of all of them, and runtime checks (`typeof`, `instanceof`) narrow it, because the overloads are erased and only one function exists at runtime.",
    },
    {
      kind: "self-check",
      id: "overload-or-not",
      title: "Overload, union or generic?",
      difficulty: "medium",
      language: "typescript",
      prompt: `For each function, decide whether to type it with overloads, a union parameter or a generic, and write the signature(s):

1. \`first(list)\`: returns the first element of any array.
2. \`byteLength(input)\`: input is a string or an ArrayBuffer; always returns a number.
3. \`getSetting(key)\`: \`"theme"\` returns \`"light" | "dark"\`, \`"fontSize"\` returns \`number\`, \`"autosave"\` returns \`boolean\`.`,
      requirements: ["Pick one technique per function", "Write the signature(s)", "Justify each choice in one sentence"],
      hints: ["Ask: does the return type depend on the argument type?", "If yes, is it a direct copy of the argument type (generic) or a table lookup (overloads or an indexed map type)?"],
      checklist: [
        "1 uses a generic: `function first<T>(list: T[]): T | undefined`",
        "2 uses a union: `function byteLength(input: string | ArrayBuffer): number`",
        "3 uses overloads (one per key) or a settings map with `K extends keyof Settings` returning `Settings[K]`",
        "Each choice is justified by whether and how the return type depends on the argument",
      ],
      solution: `// 1. Return type is derived directly from the argument type: generic
function first<T>(list: T[]): T | undefined { return list[0]; }

// 2. Return type never changes: union parameter
function byteLength(input: string | ArrayBuffer): number {
  return typeof input === "string" ? new TextEncoder().encode(input).length : input.byteLength;
}

// 3. Table lookup from literal key to type: overloads...
function getSetting(key: "theme"): "light" | "dark";
function getSetting(key: "fontSize"): number;
function getSetting(key: "autosave"): boolean;
function getSetting(key: string): unknown { return settings[key as keyof typeof settings]; }

// ...or, scaling better, a map type with a generic key:
interface Settings { theme: "light" | "dark"; fontSize: number; autosave: boolean }
declare const settings: Settings;
function getSetting2<K extends keyof Settings>(key: K): Settings[K] { return settings[key]; }`,
      explanation: "Overloads are the right tool only when results vary per argument in a way generics cannot express directly. For lookup tables, the `K extends keyof T` → `T[K]` pattern (covered in the Generics and Type Operators modules) usually replaces overloads and scales to many keys.",
    },
  ],

  quiz: [
    {
      id: "q-optional-type",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Inside `function f(name?: string) { … }`, what is the type of `name`?",
      options: ["`string`", "`string | undefined`", "`string | null`", "`any`"],
      answer: 1,
      explanation: "An optional parameter may be omitted, in which case it is `undefined`, so its type inside the body is `string | undefined`.",
    },
    {
      id: "q-void-callback",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`const cb: () => void = () => 42;` is a compile error.",
      answer: false,
      explanation: "A `void` return type in a function type means the result is ignored, so a function returning a number is assignable. Only a function *declaration* annotated `: void` may not return a value.",
    },
    {
      id: "q-overload-visible",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why does the last line fail to compile?",
      code: { language: "typescript", code: `function id(x: string): string;\nfunction id(x: number): number;\nfunction id(x: string | number) { return x; }\n\nconst v: string | number = Math.random() > 0.5 ? "a" : 1;\nid(v);` },
      options: ["Overloads cannot return their argument", "The implementation signature is not callable; no single overload accepts `string | number`", "`Math.random` is not typed", "Overloads must be in a class"],
      answer: 1,
      explanation: "Callers only see the overloads. Neither accepts the union, so resolution fails with TS2769. Add a third overload `(x: string | number): string | number` or use a generic.",
    },
    {
      id: "q-this-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "typescript", code: `function show(this: { n: number }, extra: number) {\n  return this.n + extra;\n}\nconsole.log(show.call({ n: 1 }, 2), show.length);` },
      options: ["3 2", "3 1", "NaN 1", "3 0"],
      answer: 1,
      explanation: "`call` sets `this` to `{ n: 1 }`, giving 3. The `this` parameter is erased, so the compiled function has one declared parameter: `length` is 1.",
    },
    {
      id: "q-overload-order",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Overloads are tried in declaration order, so they should be ordered from most ______ to most general.",
      accepted: ["specific"],
      explanation: "The first overload that matches wins. A general signature placed first would hide more specific ones.",
    },
    {
      id: "q-never-return",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the best return type for `function fail(msg: string) { throw new Error(msg); }`?",
      options: ["`void`", "`undefined`", "`never`", "`Error`"],
      answer: 2,
      explanation: "The function never completes normally, so `never` is accurate and lets control-flow analysis treat code after a call as unreachable.",
    },
  ],

  recap: [
    "Annotate parameters; return types are inferred but worth annotating on public APIs.",
    "Optional (`x?`) parameters are `T | undefined`; defaults keep the type `T`; rest parameters are arrays or tuples.",
    "Function types `(a: A) => R` describe callbacks; call signatures describe callable objects with properties.",
    "`void` callbacks ignore results; `never` means the function never returns.",
    "A `this` parameter types the receiver and is erased.",
    "Overloads expose several signatures over one implementation; prefer unions or generics when they suffice.",
  ],

  flashcards: [
    { id: "fc-fn-type", kind: "syntax", front: "Type of a function taking a string and returning a number", back: "`(value: string) => number`" },
    { id: "fc-impl-sig", kind: "concept", front: "Can callers use an overloaded function's implementation signature?", back: "No. Only the overload signatures are visible; the implementation must be compatible with all of them." },
    { id: "fc-void", kind: "concept", front: "`void` vs `undefined` return", back: "`void`: result should be ignored (callbacks may return anything). `undefined`: the result is exactly `undefined` and may be relied on." },
    { id: "fc-this", kind: "syntax", front: "Declare the receiver type of a function", back: "`function f(this: Counter, by: number) { … }` (the `this` parameter is erased)" },
    { id: "fc-function-type", kind: "mistake", front: "Why avoid the `Function` type?", back: "Calling it returns `any` and arguments are unchecked; write a precise function type instead." },
  ],

  references: [
    { label: "TypeScript Handbook: More on Functions", url: "https://www.typescriptlang.org/docs/handbook/2/functions.html" },
    { label: "TypeScript Handbook: Function overloads", url: "https://www.typescriptlang.org/docs/handbook/2/functions.html#function-overloads" },
    { label: "TypeScript 5.1 release notes: undefined-returning functions", url: "https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-1.html" },
  ],
};

export default typingFunctionsAndOverloads;
