import type { Lesson } from "@/types/content";

const typeAnnotationsAndPrimitives: Lesson = {
  slug: "type-annotations-and-primitives",
  title: "Type Annotations and Primitive Types",
  level: "beginner",
  minutes: 30,
  summary: "Annotate variables, parameters and return values, and master the primitive types plus the special types any, unknown, void, never, null and undefined.",
  objectives: [
    "Write type annotations on variables, parameters and return values",
    "Use the seven primitive types: string, number, bigint, boolean, symbol, null and undefined",
    "Choose correctly between any, unknown, void and never",
    "Explain what strictNullChecks changes and handle possibly-missing values",
  ],
  keyConcepts: ["Type annotation", "Primitive types", "bigint", "symbol / unique symbol", "any vs unknown", "void", "never", "strictNullChecks"],

  what: `A **type annotation** is the \`: Type\` you write after a name to tell the compiler what kind of value it holds: \`let age: number\`, \`function greet(name: string): string\`. The annotation is erased at compile time (see *Introduction to TypeScript*), but until then the checker uses it to reject misuse.

The simplest types are the **primitive types**, which mirror JavaScript's primitive values exactly:

- \`string\`, \`number\` (all numbers, including \`NaN\` and \`Infinity\`), \`bigint\` (arbitrary-precision integers like \`10n\`), \`boolean\`, \`symbol\`, \`null\` and \`undefined\`.

TypeScript also has a few **special types** with no direct runtime counterpart: \`any\` (opt out of checking), \`unknown\` (a value that must be checked before use), \`void\` (a function returns nothing useful) and \`never\` (a value that can never exist).`,

  why: `Annotations are the contract between pieces of code. A function signature such as \`(amount: number, currency: string): string\` tells every caller what to pass and what they get back, and the compiler enforces it at every call site.

The special types matter even more in production code:

- \`unknown\` makes untrusted data (JSON, user input, caught errors) safe by forcing a check before use.
- \`never\` lets the compiler prove that all cases are handled, so adding a new case later produces an error instead of a silent bug.
- \`strictNullChecks\` eliminates the most common JavaScript crash, *Cannot read properties of undefined*, by making \`null\` and \`undefined\` explicit in types.`,

  how: `Each type describes a **set of values**. \`boolean\` is the set \`{ true, false }\`, \`string\` is every possible string, \`number\` every IEEE-754 double. Assigning a value is allowed when it belongs to the target set; a type is *assignable* to another when its set is a subset.

The special types are the edges of this picture:

- \`unknown\` is the **top type**: the set of all values. Anything can be assigned *to* it, but you can do almost nothing *with* it until you narrow it.
- \`never\` is the **bottom type**: the empty set. It is assignable to everything, and nothing (except \`never\`) is assignable to it.
- \`any\` is an escape hatch that behaves as both top and bottom at once: assignable to and from everything, with all checks disabled.

With \`strictNullChecks\` on (part of \`strict\`), \`null\` and \`undefined\` are separate types that are **not** members of \`string\`, \`number\` and so on. A value that may be missing must be typed as a union such as \`string | undefined\`, and the compiler requires a check before you use it.`,

  subtopics: [
    {
      title: "Where annotations go",
      body: `Annotations appear after a variable name, after each parameter, and between the parameter list and the body for the return type. Arrow functions use the same positions. Most local variables do **not** need annotations because TypeScript infers them from their initialiser (the *Type inference* lesson covers this in depth). Annotate **function parameters** (they cannot be inferred from a declaration) and **exported function return types** (they document and stabilise your API).`,
      code: {
        language: "typescript",
        code: `let title: string = "Dune";          // explicit, but redundant
let pages = 412;                       // inferred as number

function discount(price: number, percent: number): number {
  return price * (1 - percent / 100);
}

const toCents = (amount: number): number => Math.round(amount * 100);`,
      },
    },
    {
      title: "The primitive types",
      body: `Use the **lowercase** names. \`String\`, \`Number\` and \`Boolean\` (capitalised) refer to the wrapper object types and accept things like \`new String("x")\`, which you almost never want.

| Type | Example values | Notes |
|---|---|---|
| \`string\` | \`"a"\`, \`'hi'\` | All strings, including template literals |
| \`number\` | \`42\`, \`3.14\`, \`NaN\` | 64-bit floats; no separate int type |
| \`bigint\` | \`10n\`, \`BigInt(2) ** 64n\` | Requires \`target\` ES2020+; cannot mix with \`number\` in arithmetic |
| \`boolean\` | \`true\`, \`false\` | |
| \`symbol\` | \`Symbol("id")\` | Unique values; \`unique symbol\` types a specific \`const\` symbol |
| \`null\` / \`undefined\` | \`null\`, \`undefined\` | Separate types under \`strictNullChecks\` |`,
    },
    {
      title: "any vs unknown",
      body: `Both accept any value. The difference is what you may do afterwards:

- With \`any\` you may do **everything**: call it, read any property, pass it anywhere. Errors appear at runtime.
- With \`unknown\` you may do **nothing** except compare and check it. After a \`typeof\`, \`instanceof\` or other check, TypeScript *narrows* it to a usable type.

Values become \`any\` implicitly in several places: \`JSON.parse\`, \`res.json()\`, untyped libraries, and parameters without annotations when \`noImplicitAny\` is off. Since TypeScript 4.4, \`useUnknownInCatchVariables\` (part of \`strict\`) types \`catch (err)\` as \`unknown\`.`,
      code: {
        language: "typescript",
        code: `let a: any = "hello";
a.toFixed(2);            // compiles, throws TypeError at runtime

let u: unknown = "hello";
u.toUpperCase();          // error TS18046: 'u' is of type 'unknown'.
if (typeof u === "string") {
  u.toUpperCase();        // OK: narrowed to string
}`,
      },
    },
    {
      title: "void and never",
      body: `\`void\` is the return type of a function that does not return a meaningful value. Its runtime value is \`undefined\`, but \`void\` signals "ignore the result". A function *type* returning \`void\` may even be implemented by a function that returns something; the result is simply ignored (that is why \`arr.forEach(x => list.push(x))\` is allowed).

\`never\` is the type of something that cannot happen: a function that always throws or loops forever, a variable in a branch the checker has proven impossible, or the result of intersecting incompatible types such as \`string & number\`. Its most practical use is **exhaustiveness checking**, covered in depth in the *Discriminated unions* lesson.`,
      code: {
        language: "typescript",
        code: `function log(message: string): void {
  console.log(message);
}

function fail(message: string): never {
  throw new Error(message);
}`,
      },
    },
    {
      title: "strictNullChecks basics",
      body: `Without \`strictNullChecks\`, \`null\` and \`undefined\` are silently part of every type, so \`let name: string = null\` compiles and \`name.length\` crashes later. With it, you must say when a value may be missing, and the compiler forces you to deal with it:

- Check it: \`if (user !== undefined) …\`
- Provide a default: \`user ?? guest\`
- Use optional chaining: \`user?.name\`
- As a last resort, the **non-null assertion** \`user!.name\` tells the compiler "trust me". It is erased and checks nothing at runtime.

Methods like \`Array.prototype.find\` and \`Map.prototype.get\` are typed to return \`T | undefined\`, which is exactly where strict null checking catches real bugs.`,
    },
  ],

  syntax: {
    body: "Annotation positions and the special types in one place.",
    code: {
      language: "typescript",
      code: `let id: number = 1;
let name: string = "Ada";
let big: bigint = 9007199254740993n;
let active: boolean = true;
const key: unique symbol = Symbol("key");
let missing: string | undefined;          // may be undefined (strictNullChecks)

function parse(input: unknown): number { /* must narrow input first */ return 0; }
function notify(msg: string): void {}
function assertNever(value: never): never { throw new Error("Unexpected: " + value); }`,
    },
  },

  examples: [
    {
      id: "primitives-runtime",
      title: "Primitive types and their runtime typeof",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `const title: string = "TypeScript";
const version: number = 5.9;
const downloads: bigint = 2n ** 64n;
const stable: boolean = true;
const id: symbol = Symbol("id");
const nothing: null = null;
const notSet: undefined = undefined;

console.log(typeof title, typeof version, typeof downloads, typeof stable);
console.log(typeof id, typeof nothing, typeof notSet);
console.log(downloads);
console.log(id.toString());`,
      expectedOutput: `string number bigint boolean
symbol object undefined
18446744073709551616n
Symbol(id)`,
      explanation: "Each TypeScript primitive type corresponds to a JavaScript primitive, which you can observe with `typeof`. Note the historical JavaScript quirk: `typeof null` is `\"object\"`, so when narrowing you check `value === null` explicitly. `bigint` handles integers beyond `Number.MAX_SAFE_INTEGER` exactly.",
    },
    {
      id: "bigint-mixing",
      title: "bigint and number do not mix",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `const total: bigint = 10n;
const fee: number = 3;

// total + fee  -> error TS2365: Operator '+' cannot be applied to types 'bigint' and 'number'.
// The compiler mirrors a real runtime rule:
try {
  console.log((total as any) + fee);
} catch (err) {
  console.log((err as Error).constructor.name);
}

console.log(total + BigInt(fee));
console.log(Number(total) + fee);`,
      expectedOutput: `TypeError
13n
13`,
      explanation: "Here the type error mirrors real JavaScript behaviour: mixing `bigint` and `number` in arithmetic throws a `TypeError` at runtime. Convert explicitly with `BigInt(n)` or `Number(b)` (the latter may lose precision for large values).",
    },
    {
      id: "unknown-narrowing",
      title: "Making unknown usable by narrowing",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `function describe(value: unknown): string {
  if (typeof value === "string") return "string of length " + value.length;
  if (typeof value === "number") return "number " + value.toFixed(1);
  if (typeof value === "bigint") return "bigint " + value.toString();
  if (value === null) return "null";
  if (value === undefined) return "undefined";
  return "something else: " + typeof value;
}

console.log(describe("hello"));
console.log(describe(3.14159));
console.log(describe(7n));
console.log(describe(null));
console.log(describe(undefined));
console.log(describe([1, 2]));`,
      expectedOutput: `string of length 5
number 3.1
bigint 7
null
undefined
something else: object`,
      explanation: "Inside each `if`, TypeScript narrows `value` from `unknown` to the checked type, so `.length` and `.toFixed` are allowed only where they are safe. With `any` instead of `unknown`, `value.toFixed(1)` would compile on the first line and crash for strings.",
    },
    {
      id: "strict-null-find",
      title: "Handling possibly-undefined results",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `interface User {
  id: number;
  nickname?: string;
}

const users: User[] = [{ id: 1, nickname: "ada" }, { id: 2 }];

function displayName(id: number): string {
  const user = users.find((u) => u.id === id); // User | undefined
  // user.nickname  -> error TS18048: 'user' is possibly 'undefined'.
  if (!user) return "unknown user";
  return user.nickname ?? "user-" + user.id;
}

console.log(displayName(1));
console.log(displayName(2));
console.log(displayName(3));`,
      expectedOutput: `ada
user-2
unknown user`,
      explanation: "`find` returns `User | undefined`. Under `strictNullChecks` the compiler refuses `user.nickname` until the `undefined` case is handled. The optional property `nickname?` is `string | undefined`, handled with `??`. Both checks are real runtime code, so the function never crashes.",
    },
    {
      id: "catch-unknown",
      title: "Real-world: safe error messages from unknown catch variables",
      level: "real-world",
      language: "typescript",
      runnable: true,
      code: `function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}

const attempts: Array<() => void> = [
  () => { throw new Error("Network down"); },
  () => { throw "plain string"; },
  () => { throw { code: 42 }; },
];

for (const attempt of attempts) {
  try {
    attempt();
  } catch (err) { // err: unknown under strict
    console.log(errorMessage(err));
  }
}`,
      expectedOutput: `Network down
plain string
{"code":42}`,
      explanation: "JavaScript lets you `throw` anything, so `catch (err)` cannot assume an `Error`. Under `strict` (`useUnknownInCatchVariables`) TypeScript types it as `unknown`, and a small helper turns any thrown value into a message. This exact helper appears in many production codebases.",
    },
  ],

  internals: `### How the checker models primitive types

Internally every type is a \`Type\` object with **flags**. Primitive types are *intrinsic* singletons (\`stringType\`, \`numberType\`, \`bigintType\`, …) created once per program, so comparing \`string\` to \`string\` is a pointer comparison. \`any\`, \`unknown\`, \`never\` and \`void\` are intrinsics too.

**Assignability** (\`isTypeAssignableTo\`) checks quick paths first: anything is assignable to \`unknown\` and \`any\`; \`never\` is assignable to everything; \`any\` is assignable to everything except \`never\`. Only then does it fall back to structural comparison.

### What strictNullChecks really toggles

With \`strictNullChecks: false\`, the checker treats \`null\` and \`undefined\` as assignable to every type, and \`T | undefined\` is simplified back to \`T\`. Turning the flag on keeps them as distinct members of union types, and the control-flow analyser removes them as you add checks. The emitted JavaScript is identical either way: the flag affects only what is reported.

> [!NOTE]
> \`unique symbol\` is a subtype of \`symbol\` tied to one specific \`const\` declaration. It lets symbols be used as property keys in types, the way \`Symbol.iterator\` is declared in \`lib.es2015.iterable.d.ts\`.`,

  mistakes: [
    {
      title: "Using wrapper types instead of primitives",
      explanation: "`String`, `Number` and `Boolean` are the boxed object types. They accept primitive values but are not assignable to the primitive types, leading to confusing errors.",
      wrong: { language: "typescript", code: `function shout(text: String): String {\n  return text.toUpperCase();\n}` },
      right: { language: "typescript", code: `function shout(text: string): string {\n  return text.toUpperCase();\n}` },
    },
    {
      title: "Reaching for any when unknown would do",
      explanation: "`any` disables checking and spreads: everything derived from it is `any` too. `unknown` accepts the same values but makes you prove what they are.",
      wrong: { language: "typescript", code: `function size(data: any) {\n  return data.length; // compiles for numbers, returns undefined\n}` },
      right: { language: "typescript", code: `function size(data: unknown): number {\n  if (typeof data === \"string\" || Array.isArray(data)) return data.length;\n  return 0;\n}` },
    },
    {
      title: "Silencing null checks with the non-null assertion",
      explanation: "`value!` removes `null | undefined` from the type but performs no runtime check. If the assumption is wrong you get the crash strict mode was meant to prevent.",
      wrong: { language: "typescript", code: `const user = users.find((u) => u.id === id)!;\nconsole.log(user.name); // crashes when not found` },
      right: { language: "typescript", code: `const user = users.find((u) => u.id === id);\nif (!user) throw new Error(\`User \${id} not found\`);\nconsole.log(user.name);` },
    },
    {
      title: "Annotating everything",
      explanation: "Annotating every local variable adds noise and can make types *wider* than inferred ones. Annotate parameters and public return types; let inference handle locals.",
    },
  ],

  bestPractices: [
    "Always use lowercase primitive types (`string`, `number`, `boolean`, `bigint`, `symbol`).",
    "Prefer `unknown` over `any` for values whose type you do not know yet, and narrow before use.",
    "Keep `strictNullChecks` on (via `strict`) and model optional values as `T | undefined` explicitly.",
    "Annotate function parameters and exported return types; rely on inference for local variables.",
    "Use `never` return types for functions that always throw, so control-flow analysis knows code after the call is unreachable.",
  ],

  interview: [
    {
      question: "What is the difference between `any` and `unknown`?",
      answer: "Both accept any value. `any` disables type checking: you can access properties and call it freely, and it is assignable to every type. `unknown` is the type-safe top type: you cannot use it until you narrow it with checks like `typeof` or `instanceof`, and it is only assignable to `unknown` and `any`.",
      level: "beginner",
    },
    {
      question: "What is `never` used for?",
      answer: "`never` is the empty (bottom) type. It is the return type of functions that never return (always throw or loop forever), the type of impossible branches after exhaustive narrowing, and the result of contradictory types like `string & number`. It enables exhaustiveness checks: assigning a leftover value to `never` fails if a case was not handled.",
      level: "intermediate",
    },
    {
      question: "What changes when you enable strictNullChecks?",
      answer: "`null` and `undefined` stop being assignable to every type. They become distinct types you must include explicitly (`string | null`), and the compiler forces a check before using such values. APIs like `Array.find` and `Map.get` expose `| undefined` in their return types, preventing a large class of runtime crashes.",
      level: "intermediate",
    },
    {
      question: "Why can a function typed `() => void` return a value?",
      answer: "For function *types*, `void` means the caller will ignore the return value, so implementations that return something are still assignable. This is intentional so callbacks like `arr.forEach(x => other.push(x))` type-check even though `push` returns a number. A function *declaration* with an explicit `: void` return annotation, however, may not return a value.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "to-number",
      title: "Convert unknown input to a number",
      difficulty: "easy",
      language: "typescript",
      prompt: "Write `toNumber(value: unknown): number | null`. Return the value itself if it is a finite `number`; if it is a `bigint` within the safe integer range return it converted to `number`; if it is a non-empty string that `Number()` converts to a finite number (after trimming) return that number. Return `null` for everything else.",
      requirements: ["Narrow `unknown` with `typeof` checks", "Reject NaN and Infinity", "Reject bigints outside the safe integer range", "Reject empty or whitespace-only strings"],
      input: `toNumber(" 42 ")`,
      expectedOutput: "42",
      starter: `function toNumber(value: unknown): number | null {
  return null;
}
`,
      hints: [
        "Handle each `typeof` case in its own `if` block.",
        "`Number.isFinite(n)` rejects NaN and Infinity.",
        "Compare a bigint with `BigInt(Number.MAX_SAFE_INTEGER)` before converting.",
      ],
      tests: [
        { description: "a number", call: `toNumber(3.5)`, expected: 3.5 },
        { description: "a numeric string with spaces", call: `toNumber(" 42 ")`, expected: 42 },
        { description: "a small bigint", call: `toNumber(10n)`, expected: 10 },
        { description: "an object", call: `toNumber({})`, expected: null },
        { description: "an empty string", call: `toNumber("  ")`, expected: null, hidden: true },
        { description: "NaN", call: `toNumber(NaN)`, expected: null, hidden: true },
        { description: "huge bigint", call: `toNumber(2n ** 64n)`, expected: null, hidden: true },
        { description: "boolean", call: `toNumber(true)`, expected: null, hidden: true },
      ],
      solution: `function toNumber(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "bigint") {
    const max = BigInt(Number.MAX_SAFE_INTEGER);
    return value <= max && value >= -max ? Number(value) : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed === "") return null;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}`,
      explanation: "Each `typeof` check narrows `unknown` to one primitive type, so the operations inside each branch are type-safe. The empty-string check matters because `Number(\"\")` is `0`, a classic coercion trap. The `number | null` return type forces callers to handle failure.",
    },
    {
      kind: "code",
      id: "assert-never-shape",
      title: "Write a never-returning helper",
      difficulty: "medium",
      language: "typescript",
      prompt: "Write `fail(message: string): never` that throws an `Error` with the given message, and `requireValue<T>(value: T | null | undefined, name: string): T` that returns `value` when it is neither `null` nor `undefined`, and otherwise calls `fail` with the message `\"<name> is required\"`. Note that `0`, `\"\"` and `false` are valid values.",
      requirements: ["`fail` always throws and is typed `never`", "`requireValue` only rejects null and undefined", "Use the exact message format"],
      input: `requireValue(0, "count")`,
      expectedOutput: "0",
      starter: `function fail(message: string): never {
  throw new Error("not implemented");
}

function requireValue<T>(value: T | null | undefined, name: string): T {
  return value as T;
}
`,
      hints: [
        "Do not use a truthiness check: `if (!value)` would reject `0` and `\"\"`.",
        "`value === null || value === undefined` (or `value == null`) is the right check.",
        "Because `fail` returns `never`, TypeScript knows `value` is `T` after the check.",
      ],
      tests: [
        { description: "returns a present value", call: `requireValue("ok", "name")`, expected: "ok" },
        { description: "keeps 0", call: `requireValue(0, "count")`, expected: 0 },
        { description: "keeps false", call: `requireValue(false, "flag")`, expected: false },
        { description: "throws for undefined", call: `(() => { try { requireValue(undefined, "email"); return "no error"; } catch (e) { return e.message; } })()`, expected: "email is required" },
        { description: "throws for null", call: `(() => { try { requireValue(null, "id"); return "no error"; } catch (e) { return e.message; } })()`, expected: "id is required", hidden: true },
        { description: "fail throws its message", call: `(() => { try { fail("boom"); } catch (e) { return e.message; } })()`, expected: "boom", hidden: true },
      ],
      solution: `function fail(message: string): never {
  throw new Error(message);
}

function requireValue<T>(value: T | null | undefined, name: string): T {
  if (value === null || value === undefined) {
    return fail(name + " is required");
  }
  return value;
}`,
      explanation: "A `never`-returning function tells control-flow analysis that execution stops there. After the `if`, TypeScript has removed `null` and `undefined` from `value`'s type, so returning it as `T` needs no cast. Checking `null`/`undefined` explicitly (rather than truthiness) keeps legitimate falsy values.",
    },
    {
      kind: "self-check",
      id: "pick-the-type",
      title: "Pick the right special type",
      difficulty: "easy",
      language: "typescript",
      prompt: `Choose \`any\`, \`unknown\`, \`void\` or \`never\` for each blank and justify it.

\`\`\`ts
function handleClick(e: MouseEvent): ____ { console.log(e.x); }
function parseBody(raw: string): ____ { return JSON.parse(raw); }
function crash(reason: string): ____ { throw new Error(reason); }
function legacyBridge(x: ____) { /* calls an untyped legacy library */ }
\`\`\``,
      requirements: ["Fill each blank", "Justify each choice in one sentence"],
      hints: ["Which function returns nothing? Which never returns?", "Data you have not validated yet should force a check."],
      checklist: [
        "`handleClick` returns `void`: it returns nothing meaningful",
        "`parseBody` returns `unknown`: the caller must validate the parsed JSON",
        "`crash` returns `never`: it always throws",
        "`legacyBridge` may use `any` (deliberately isolated escape hatch), or better `unknown` if the code can narrow it",
      ],
      solution: `function handleClick(e: MouseEvent): void { console.log(e.x); }
function parseBody(raw: string): unknown { return JSON.parse(raw); }
function crash(reason: string): never { throw new Error(reason); }
function legacyBridge(x: unknown) { /* narrow before passing to the library */ }`,
      explanation: "`void` and `never` describe return behaviour (nothing useful vs. never returns). `unknown` is the safe default for unvalidated data; `any` should be a conscious, isolated choice.",
    },
  ],

  quiz: [
    {
      id: "q-unknown-use",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "Why does `function f(x: unknown) { return x.length; }` fail to compile?",
      options: ["`unknown` cannot be used as a parameter type", "You must narrow `unknown` before accessing properties", "`length` only exists on arrays", "It needs an explicit return type"],
      answer: 1,
      explanation: "`unknown` allows no operations until you narrow it, e.g. `if (typeof x === \"string\") return x.length;`. The error is TS18046: 'x' is of type 'unknown'.",
    },
    {
      id: "q-typeof-null",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this print?",
      code: { language: "typescript", code: `const v: null = null;\nconsole.log(typeof v);` },
      options: ["null", "object", "undefined", "never"],
      answer: 1,
      explanation: "The TypeScript type is `null`, but at runtime JavaScript's `typeof null` is `\"object\"` (a historical quirk). Types do not change runtime behaviour.",
    },
    {
      id: "q-never-assign",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A value of type `never` can be assigned to a variable of type `string`.",
      answer: true,
      explanation: "`never` is the bottom type (the empty set), and the empty set is a subset of every set, so `never` is assignable to every type. The reverse is false.",
    },
    {
      id: "q-bigint",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "typescript", code: `const a: bigint = 5n;\nconsole.log(a * 2n, typeof (a * 2n));` },
      options: ["10 number", "10n bigint", "TypeError", "10n number"],
      answer: 1,
      explanation: "Arithmetic between two bigints produces a bigint. The console shows bigints with the `n` suffix.",
    },
    {
      id: "q-wrapper",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which are the recommended types for primitive values? (Select all that apply)",
      options: ["`string`", "`Number`", "`boolean`", "`bigint`", "`Object`"],
      answers: [0, 2, 3],
      optionNotes: [null, "`Number` is the wrapper object type; use `number`.", null, null, "`Object` means almost anything non-nullish; it is not a primitive type."],
      explanation: "Use lowercase primitive types. The capitalised names are the boxed wrapper types.",
    },
    {
      id: "q-non-null",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which single character, written after an expression, tells TypeScript the value is not null or undefined without any runtime check?",
      accepted: ["!"],
      explanation: "The non-null assertion operator `!` (e.g. `user!.name`) is erased at compile time and checks nothing at runtime.",
    },
  ],

  recap: [
    "Annotations use `: Type` after variables, parameters and parameter lists; they are erased at runtime.",
    "Primitive types: `string`, `number`, `bigint`, `boolean`, `symbol`, `null`, `undefined` (always lowercase).",
    "`unknown` is the safe top type; `any` disables checking; `never` is the empty bottom type; `void` means 'no useful return value'.",
    "`strictNullChecks` makes missing values explicit (`T | undefined`) and forces you to handle them.",
    "The non-null assertion `!` is an unchecked promise; prefer real checks.",
  ],

  flashcards: [
    { id: "fc-top-bottom", kind: "concept", front: "Top and bottom types in TypeScript?", back: "`unknown` is the top type (all values). `never` is the bottom type (no values)." },
    { id: "fc-any-unknown", kind: "interview", front: "`any` vs `unknown` in one sentence", back: "`any` turns off checking; `unknown` accepts anything but must be narrowed before use." },
    { id: "fc-void", kind: "definition", front: "What does a `void` return type mean?", back: "The function returns no meaningful value (at runtime: `undefined`); callers should ignore the result." },
    { id: "fc-wrapper", kind: "mistake", front: "`name: String` - what is wrong?", back: "`String` is the wrapper object type. Use the primitive `string`." },
    { id: "fc-bigint", kind: "syntax", front: "Write a bigint literal for ten", back: "`10n` (or `BigInt(10)`); requires target ES2020+." },
  ],

  references: [
    { label: "TypeScript Handbook: Everyday Types", url: "https://www.typescriptlang.org/docs/handbook/2/everyday-types.html" },
    { label: "TypeScript Handbook: More on functions (void, never, unknown)", url: "https://www.typescriptlang.org/docs/handbook/2/functions.html#other-types-to-know-about" },
    { label: "TSConfig reference: strictNullChecks", url: "https://www.typescriptlang.org/tsconfig/#strictNullChecks" },
    { label: "MDN: BigInt", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/BigInt" },
  ],
};

export default typeAnnotationsAndPrimitives;
