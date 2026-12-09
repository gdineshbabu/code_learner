import type { Lesson } from "@/types/content";

const literalTypesAndEnums: Lesson = {
  slug: "literal-types-and-enums",
  title: "Literal Types, as const and Enums",
  level: "beginner",
  minutes: 35,
  summary: "Restrict values to exact strings, numbers or booleans with literal types, freeze data with as const, and understand what enums compile to and when to prefer alternatives.",
  objectives: [
    "Write string, number and boolean literal types and unions of literals",
    "Use `as const` to keep literal types and make data readonly",
    "Explain the JavaScript emitted for numeric, string and const enums, including reverse mappings",
    "Choose between enums, unions of literals and `as const` objects",
  ],
  keyConcepts: ["Literal type", "Union of literals", "as const", "Numeric enum", "String enum", "Reverse mapping", "const enum", "erasableSyntaxOnly"],

  what: `A **literal type** is a type that allows exactly **one** value: \`"GET"\`, \`404\` or \`true\`. On its own a single literal is rarely useful, but a **union of literals** such as \`"GET" | "POST" | "PUT" | "DELETE"\` describes a closed set of allowed values, like an enumeration.

\`as const\` (a **const assertion**) tells the compiler to infer the narrowest possible type for an expression: string and number values keep their literal types, arrays become \`readonly\` tuples and object properties become \`readonly\`.

An **enum** is a TypeScript feature that declares a named set of constants (\`enum Direction { Up, Down }\`). Unlike most TypeScript syntax, an enum is **not erased**: it compiles to a real JavaScript object.`,

  why: `Many values in real programs come from a small fixed set: HTTP methods, order statuses, log levels, theme names, feature flags. Typing them as \`string\` lets typos such as \`"DELTE"\` or \`"canceled"\` vs \`"cancelled"\` slip through to production.

Literal unions turn those typos into compile errors and give the editor exact autocompletion. \`as const\` lets you declare the allowed values once, as data you can iterate over at runtime, and derive the type from it so the list and the type can never drift apart.

Enums solve the same problem with a different trade-off: a runtime object plus a type. Knowing what they compile to explains their surprising behaviours (reverse mappings, \`Object.values\` returning numbers and names) and why some teams avoid them, especially now that Node.js can run TypeScript by stripping types, which enums do not support.`,

  how: `**Literal types.** Every string, number, boolean and bigint literal has its own type. \`const method = "GET"\` gets type \`"GET"\` because a \`const\` binding can never change. \`let method = "GET"\` is **widened** to \`string\`, because you might reassign it (the *Type inference* lesson covers widening in detail).

**as const.** The assertion stops widening for the whole expression and adds \`readonly\` recursively: \`["a", "b"] as const\` has type \`readonly ["a", "b"]\`. It emits no code; at runtime the array is a normal, mutable array (use \`Object.freeze\` if you also want runtime immutability).

**Enums.** \`enum Direction { Up, Down }\` declares both a **type** \`Direction\` and a **value** \`Direction\`. tsc emits an IIFE that fills an object. Numeric members auto-increment from 0 and get a **reverse mapping** (\`Direction[0] === "Up"\`). String members have no reverse mapping. \`const enum\` members are **inlined** at each use site by tsc and the object is not emitted, but only when tsc sees the whole program; per-file tools (isolatedModules) treat them like regular enums.`,

  subtopics: [
    {
      title: "String, number and boolean literal types",
      body: `Literal types work anywhere a type is expected. Combined in a union they behave like a checked enumeration with zero runtime cost:

\`\`\`text
error TS2345: Argument of type '"DELTE"' is not assignable to parameter of type 'Method'.
\`\`\`

\`boolean\` itself is just the union \`true | false\`. Numeric literal unions are handy for things like dice values or HTTP status codes you handle explicitly.`,
      code: {
        language: "typescript",
        code: `type Method = "GET" | "POST" | "PUT" | "DELETE";
type DiceRoll = 1 | 2 | 3 | 4 | 5 | 6;
type Enabled = true;

function request(method: Method, url: string) { /* ... */ }
request("GET", "/users");
// request("DELTE", "/users"); // error TS2345`,
      },
    },
    {
      title: "as const: single source of truth",
      body: `Declare the allowed values once as a readonly tuple and derive the union type from it with an indexed access type. The array exists at runtime (for validation, dropdowns, iteration) and the type is computed from it at compile time, so adding a value updates both.

\`typeof X[number]\` reads "the type of any element of X". The \`typeof\`/indexed-access syntax is explained in Module 7; for now treat it as a recipe.`,
      code: {
        language: "typescript",
        code: `const METHODS = ["GET", "POST", "PUT", "DELETE"] as const;
// typeof METHODS: readonly ["GET", "POST", "PUT", "DELETE"]
type Method = (typeof METHODS)[number];
// "GET" | "POST" | "PUT" | "DELETE"

const config = { retries: 3, mode: "strict" } as const;
// { readonly retries: 3; readonly mode: "strict" }
// config.retries = 4; // error TS2540: Cannot assign to 'retries' because it is a read-only property.`,
      },
    },
    {
      title: "Numeric and string enums and their emitted JavaScript",
      body: `Numeric enums start at \`0\` (or the first initialiser) and auto-increment. tsc emits a reverse mapping, so the object contains both \`name → number\` and \`number → name\` entries. String enums require every member to be initialised and have no reverse mapping.

\`\`\`ts
enum Direction { Up, Down }
enum Color { Red = "RED", Green = "GREEN" }
\`\`\`

compiles to:

\`\`\`js
var Direction;
(function (Direction) {
  Direction[Direction["Up"] = 0] = "Up";
  Direction[Direction["Down"] = 1] = "Down";
})(Direction || (Direction = {}));

var Color;
(function (Color) {
  Color["Red"] = "RED";
  Color["Green"] = "GREEN";
})(Color || (Color = {}));
\`\`\`

String enums are also **nominal-ish**: a plain string \`"RED"\` is not assignable to \`Color\`, you must write \`Color.Red\`.`,
    },
    {
      title: "const enums and the isolatedModules caveat",
      body: `\`const enum Level { Low, High }\` tells tsc to replace \`Level.High\` with \`1 /* Level.High */\` and emit no object. This saves bytes, but it requires whole-program knowledge. Babel, esbuild, SWC and Node.js type stripping compile one file at a time and cannot inline values imported from another file, so \`isolatedModules\` reports ambient const enum usage as an error, and library authors are advised not to export const enums from public \`.d.ts\` files. In most application code, a union of literals gives the same zero-cost result without the caveats.`,
    },
    {
      title: "Enums vs literal unions vs as const objects",
      body: `| | \`enum\` | Union of literals | \`as const\` object |
|---|---|---|---|
| Runtime value | Object (IIFE) | None | Plain object you wrote |
| Erasable / works with Node type stripping | No (needs \`--experimental-transform-types\`) | Yes | Yes |
| Passing a raw string | Rejected for string enums | Accepted if it matches | Accepted if it matches |
| Iterate values | Yes (beware numeric reverse mapping) | No (unless backed by an array) | Yes (\`Object.values\`) |
| Rename refactor | Easy (\`Color.Red\`) | Change every string | Easy (\`Color.Red\`) |

Since TypeScript 5.8, \`erasableSyntaxOnly\` reports enums as errors. Many teams therefore default to literal unions or \`as const\` objects and use enums only where an existing codebase already does.`,
      code: {
        language: "typescript",
        code: `// as const object: enum-like access AND erasable
const Color = { Red: "RED", Green: "GREEN" } as const;
type Color = (typeof Color)[keyof typeof Color]; // "RED" | "GREEN"

function paint(c: Color) { /* ... */ }
paint(Color.Red); // OK
paint("GREEN");   // also OK: it is just a string literal type`,
      },
    },
  ],

  syntax: {
    body: "Literal types, const assertions and the three enum forms.",
    code: {
      language: "typescript",
      code: `type Theme = "light" | "dark";          // union of string literals
type Port = 80 | 443;                    // union of number literals

const SIZES = ["sm", "md", "lg"] as const;   // readonly ["sm", "md", "lg"]
type Size = (typeof SIZES)[number];          // "sm" | "md" | "lg"

enum Status { Draft, Published }         // numeric: 0, 1 (+ reverse mapping)
enum Env { Dev = "dev", Prod = "prod" }  // string enum
const enum Flag { A = 1, B = 2 }         // inlined by tsc, no object emitted`,
    },
  },

  examples: [
    {
      id: "literal-union-runtime",
      title: "A union of literals backed by a runtime list",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `const THEMES = ["light", "dark", "system"] as const;
type Theme = (typeof THEMES)[number];

function isTheme(value: string): value is Theme {
  return (THEMES as readonly string[]).includes(value);
}

function applyTheme(input: string): string {
  const theme: Theme = isTheme(input) ? input : "system";
  return "Applied " + theme;
}

console.log(THEMES);
console.log(applyTheme("dark"));
console.log(applyTheme("purple"));`,
      expectedOutput: `[ 'light', 'dark', 'system' ]
Applied dark
Applied system`,
      explanation: "The tuple exists at runtime, so it can validate untrusted input; the `Theme` type is derived from it, so they never disagree. The cast to `readonly string[]` is needed because `includes` on a tuple of literals only accepts those literals. `value is Theme` is a type predicate, covered properly in Module 4.",
    },
    {
      id: "numeric-enum-reverse",
      title: "Numeric enums: reverse mapping and Object.values surprises",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `enum Status {
  Active,
  Suspended,
  Deleted = 10,
  Archived,
}

console.log(Status.Suspended, Status.Archived);
console.log(Status[0]);                // reverse mapping: number -> name
console.log(Object.keys(Status));
console.log(Object.values(Status));

// Only the names, filtering out the reverse-mapping entries:
const names = Object.keys(Status).filter((k) => Number.isNaN(Number(k)));
console.log(names);`,
      expectedOutput: `1 11
Active
[ '0', '1', '10', '11', 'Active', 'Suspended', 'Deleted', 'Archived' ]
[ 'Active', 'Suspended', 'Deleted', 'Archived', 0, 1, 10, 11 ]
[ 'Active', 'Suspended', 'Deleted', 'Archived' ]`,
      explanation: "Numeric members auto-increment from the previous value (`Archived` follows `Deleted = 10`, so it is `11`). The emitted object contains both directions of the mapping, and integer-like keys are always enumerated first in JavaScript. Iterating a numeric enum therefore yields names *and* numbers, a classic bug when building dropdowns.",
    },
    {
      id: "string-enum-vs-const-object",
      title: "String enum vs as const object",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `enum LogLevelEnum {
  Info = "info",
  Error = "error",
}

const LogLevel = {
  Info: "info",
  Error: "error",
} as const;
type LogLevel = (typeof LogLevel)[keyof typeof LogLevel];

function logWith(level: LogLevel, msg: string) {
  return "[" + level + "] " + msg;
}

console.log(LogLevelEnum);
console.log(LogLevel);
console.log(logWith(LogLevel.Error, "disk full"));
console.log(logWith("info", "started")); // a plain literal is fine here
console.log(LogLevelEnum.Info === "info");`,
      expectedOutput: `{ Info: 'info', Error: 'error' }
{ Info: 'info', Error: 'error' }
[error] disk full
[info] started
true`,
      explanation: "At runtime both produce the same object. The differences are at compile time: a parameter typed `LogLevelEnum` would reject the raw string `\"info\"`, while the `as const` version accepts it. The `as const` version is also erasable syntax, so it runs under Node.js type stripping and passes `erasableSyntaxOnly`.",
    },
    {
      id: "const-enum-emit",
      title: "What const enums compile to",
      level: "advanced",
      language: "typescript",
      code: `// ---- source ----
const enum Flag {
  Read = 1,
  Write = 2,
  Execute = 4,
}
const perms = Flag.Read | Flag.Write;

// ---- tsc output (no isolatedModules) ----
const perms = 1 /* Flag.Read */ | 2 /* Flag.Write */;
// no Flag object exists at runtime

// ---- with isolatedModules / per-file transpilers ----
// Sucrase, esbuild, SWC emit a normal enum object instead,
// and tsc reports TS2748 when an *ambient* const enum from a
// .d.ts file is used, because it cannot be inlined per file.`,
      explanation: "`const enum` trades runtime presence for inlining. It is safe inside a single project compiled by tsc, but its behaviour depends on the build tool, which is why it is discouraged in libraries and in projects built with esbuild/SWC/Vite. Bit flags like this are one of the few places numeric enums (or plain `as const` numbers) read well.",
    },
    {
      id: "order-status-machine",
      title: "Real-world: allowed transitions with literal types",
      level: "real-world",
      language: "typescript",
      runnable: true,
      code: `const ORDER_STATUSES = ["pending", "paid", "shipped", "cancelled"] as const;
type OrderStatus = (typeof ORDER_STATUSES)[number];

const transitions: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ["paid", "cancelled"],
  paid: ["shipped", "cancelled"],
  shipped: [],
  cancelled: [],
};

function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return transitions[from].includes(to);
}

console.log(canTransition("pending", "paid"));
console.log(canTransition("shipped", "cancelled"));
console.log(ORDER_STATUSES.filter((s) => transitions[s].length === 0));`,
      expectedOutput: `true
false
[ 'shipped', 'cancelled' ]`,
      explanation: "`Record<OrderStatus, ...>` forces the transition table to have an entry for **every** status: adding `\"refunded\"` to the tuple makes the compiler demand a new row. Typos like `\"canceled\"` are compile errors everywhere. All of this costs nothing at runtime beyond the data you would have written anyway.",
    },
  ],

  internals: `### How literal types and enums are represented

- **Literal types** are *fresh* when they come straight from an expression and *regular* once stored. Fresh literal types are what get widened (\`let x = "a"\` → \`string\`); a type annotation or \`as const\` keeps them.
- **Union enums.** Since TypeScript 5.0, every enum is a *union enum*: \`Status\` is the union of its member types \`Status.Active | Status.Suspended | ...\`, each member being a subtype of its literal value. This allows narrowing and exhaustiveness checks on enums, and it made assigning an unknown numeric literal (\`const s: Status = 42\`) an error. A variable of type \`number\` is still assignable to a numeric enum, a known soundness hole.
- **Emit.** tsc emits enums as \`var\` + IIFE so that multiple declarations of the same enum (declaration merging) can add members to one object. Constant members are computed at compile time; computed members (\`A = "x".length\`) are evaluated at runtime and cannot be used in const enums.
- **as const** affects only type inference. There is no runtime freeze, and \`readonly\` is enforced only by the checker.

> [!NOTE]
> The TypeScript team considers enums stable and supported, but new runtime-generating features are no longer added to the language. \`erasableSyntaxOnly\` (5.8) exists so codebases running under type stripping can opt out of enums explicitly.`,

  mistakes: [
    {
      title: "Iterating a numeric enum and getting numbers too",
      explanation: "Numeric enums have reverse mappings, so `Object.keys`/`Object.values` include both names and numbers. Filter numeric keys, use a string enum, or use an `as const` array.",
      wrong: { language: "typescript", code: `enum Size { S, M, L }\nconst options = Object.keys(Size); // ['0','1','2','S','M','L']` },
      right: { language: "typescript", code: `const SIZES = ["S", "M", "L"] as const;\nconst options = [...SIZES]; // ['S','M','L']` },
    },
    {
      title: "Losing literal types by declaring with let or a plain array",
      explanation: "Without `as const`, arrays of strings are inferred as `string[]`, so the derived type is just `string` and typos are accepted.",
      wrong: { language: "typescript", code: `const ROLES = ["admin", "user"];\ntype Role = (typeof ROLES)[number]; // string` },
      right: { language: "typescript", code: `const ROLES = ["admin", "user"] as const;\ntype Role = (typeof ROLES)[number]; // "admin" | "user"` },
    },
    {
      title: "Exporting const enums from a library",
      explanation: "Consumers built with isolatedModules tools (Vite, esbuild, SWC, Babel) cannot inline them and may hit runtime `undefined` or TS2748 errors. Export a regular enum, an `as const` object or a literal union instead.",
    },
    {
      title: "Expecting as const to freeze objects at runtime",
      explanation: "`as const` only changes types. Code that bypasses the checker (plain JavaScript callers, `any`) can still mutate the object. Combine with `Object.freeze` if runtime immutability matters.",
      wrong: { language: "typescript", code: `const cfg = { mode: "strict" } as const;\n(cfg as any).mode = "loose"; // succeeds at runtime` },
      right: { language: "typescript", code: `const cfg = Object.freeze({ mode: "strict" } as const);\n// runtime mutation is ignored (or throws in strict mode code)` },
    },
  ],

  bestPractices: [
    "Model closed sets of values with unions of literals instead of `string` or `number`.",
    "Declare allowed values once with `as const` and derive the type from the data, so validation and types never drift.",
    "Prefer literal unions or `as const` objects over enums in new code, especially if you run TypeScript with type stripping.",
    "If you use enums, prefer string enums: readable at runtime, no reverse mapping surprises.",
    "Avoid `const enum` in libraries and in projects built with per-file transpilers.",
  ],

  interview: [
    {
      question: "What does an enum compile to in TypeScript?",
      answer: "A real JavaScript object created in an IIFE. Numeric enums include a reverse mapping (`E[E[\"A\"] = 0] = \"A\"`), so the object maps names to numbers and numbers to names. String enums only map names to values. `const enum`s are inlined by tsc and emit no object when not using isolatedModules.",
      level: "intermediate",
    },
    {
      question: "What does `as const` do?",
      answer: "It is a const assertion: the compiler infers the narrowest type, keeping literal types instead of widening, turning arrays into readonly tuples and making object properties readonly, recursively. It produces no runtime code and does not freeze the value.",
      level: "beginner",
    },
    {
      question: "Why do many teams prefer union types over enums today?",
      answer: "Unions of literals are erased completely (zero runtime cost, compatible with Node.js type stripping and `erasableSyntaxOnly`), accept plain string values from JSON without conversion, and avoid numeric enum pitfalls such as reverse mappings and accepting any `number`. `as const` objects provide the `Color.Red` access style when wanted.",
      level: "intermediate",
    },
    {
      question: "Why are const enums problematic with isolatedModules?",
      answer: "Inlining a const enum member requires reading the enum's declaration, possibly in another file. Per-file transpilers cannot do that, so they emit regular enums or leave references to an object that may not exist. TypeScript therefore restricts ambient const enums under isolatedModules (TS2748).",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "parse-method",
      title: "Parse an HTTP method into a literal union",
      difficulty: "easy",
      language: "typescript",
      prompt: "Using the provided `METHODS` tuple, write `parseMethod(value: string): Method | null` that accepts the method case-insensitively and with surrounding whitespace, returning the canonical upper-case literal, or `null` when it is not a supported method.",
      requirements: ["Derive `Method` from `METHODS`", "Case-insensitive and trims whitespace", "Return `null` for unsupported values"],
      input: `parseMethod(" post ")`,
      expectedOutput: "POST",
      starter: `const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
type Method = (typeof METHODS)[number];

function parseMethod(value: string): Method | null {
  return null;
}
`,
      hints: [
        "Normalise first: `value.trim().toUpperCase()`.",
        "Use `METHODS.find((m) => m === normalized)`; `find` returns `Method | undefined`.",
        "Convert `undefined` to `null` with `?? null`.",
      ],
      tests: [
        { description: "lowercase with spaces", call: `parseMethod(" post ")`, expected: "POST" },
        { description: "already canonical", call: `parseMethod("DELETE")`, expected: "DELETE" },
        { description: "unsupported method", call: `parseMethod("TRACE")`, expected: null },
        { description: "empty string", call: `parseMethod("")`, expected: null, hidden: true },
      ],
      solution: `const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
type Method = (typeof METHODS)[number];

function parseMethod(value: string): Method | null {
  const normalized = value.trim().toUpperCase();
  return METHODS.find((m) => m === normalized) ?? null;
}`,
      explanation: "`find` over the readonly tuple returns an element typed as `Method`, so no cast is needed. The runtime tuple validates the input and the derived union types the result: callers get `\"POST\"` (a literal) rather than an arbitrary string.",
    },
    {
      kind: "code",
      id: "enum-names",
      title: "Work safely with a numeric enum",
      difficulty: "medium",
      language: "typescript",
      prompt: `Given \`enum Priority { Low = 1, Medium, High, Critical = 10 }\`, implement:

- \`priorityNames(): string[]\` returning only the member names in declaration order (no reverse-mapping entries).
- \`parsePriority(name: string): Priority | undefined\` returning the numeric value for an exact member name, or \`undefined\` for anything else (including numeric strings like \`"2"\`).`,
      requirements: ["Ignore reverse-mapping keys", "Reject numeric strings in parsePriority", "Keep the enum declaration unchanged"],
      input: `priorityNames()`,
      expectedOutput: "[ 'Low', 'Medium', 'High', 'Critical' ]",
      starter: `enum Priority {
  Low = 1,
  Medium,
  High,
  Critical = 10,
}

function priorityNames(): string[] {
  return Object.keys(Priority);
}

function parsePriority(name: string): Priority | undefined {
  return (Priority as any)[name];
}
`,
      hints: [
        "Reverse-mapping keys are numeric strings: `Number.isNaN(Number(key))` is false for them.",
        "Integer keys come first in `Object.keys`, but name keys keep declaration order.",
        "In `parsePriority`, check `priorityNames().includes(name)` before indexing.",
      ],
      tests: [
        { description: "names only", call: `priorityNames()`, expected: ["Low", "Medium", "High", "Critical"] },
        { description: "parse a name", call: `parsePriority("High")`, expected: 3 },
        { description: "parse Critical", call: `parsePriority("Critical")`, expected: 10 },
        { description: "numeric string is rejected", call: `parsePriority("2")`, expected: undefined },
        { description: "unknown name", call: `parsePriority("Urgent")`, expected: undefined, hidden: true },
        { description: "case-sensitive", call: `parsePriority("low")`, expected: undefined, hidden: true },
      ],
      solution: `enum Priority {
  Low = 1,
  Medium,
  High,
  Critical = 10,
}

function priorityNames(): string[] {
  return Object.keys(Priority).filter((key) => Number.isNaN(Number(key)));
}

function parsePriority(name: string): Priority | undefined {
  if (!priorityNames().includes(name)) return undefined;
  return Priority[name as keyof typeof Priority];
}`,
      explanation: "The starter shows both pitfalls: `Object.keys` returns `'1','2','3','10'` as well as names, and indexing with `\"2\"` returns the *name* `\"Medium\"` through the reverse mapping. Filtering numeric keys and validating the name before indexing fixes both. `keyof typeof Priority` is the union of member names.",
    },
    {
      kind: "self-check",
      id: "enum-to-union",
      title: "Refactor an enum to an erasable alternative",
      difficulty: "medium",
      language: "typescript",
      prompt: `This code must run under Node.js type stripping with \`erasableSyntaxOnly\`. Refactor it without changing call sites that use \`Role.Admin\` style access, and make \`"editor"\` from JSON acceptable to \`canEdit\`.

\`\`\`ts
enum Role { Admin = "admin", Editor = "editor", Viewer = "viewer" }
function canEdit(role: Role) { return role === Role.Admin || role === Role.Editor; }
\`\`\``,
      requirements: ["No enum", "Keep `Role.Admin` access", "Derive a `Role` type"],
      hints: ["An object literal with `as const` keeps literal values.", "The type is the union of the object's values: `(typeof Role)[keyof typeof Role]`."],
      checklist: [
        "`const Role = { Admin: \"admin\", Editor: \"editor\", Viewer: \"viewer\" } as const;`",
        "`type Role = (typeof Role)[keyof typeof Role];` resolves to `\"admin\" | \"editor\" | \"viewer\"`",
        "`canEdit(\"editor\")` now compiles (it failed with the string enum)",
        "The file contains no `enum` keyword and passes `erasableSyntaxOnly`",
      ],
      solution: `const Role = { Admin: "admin", Editor: "editor", Viewer: "viewer" } as const;
type Role = (typeof Role)[keyof typeof Role];

function canEdit(role: Role) {
  return role === Role.Admin || role === Role.Editor;
}

canEdit(Role.Admin);
canEdit("editor");`,
      explanation: "A value and a type can share a name (`Role`), so the object gives `Role.Admin` access at runtime and the alias gives the union at compile time, mimicking an enum with only erasable syntax.",
    },
  ],

  quiz: [
    {
      id: "q-enum-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "typescript", code: `enum E { A = 2, B, C }\nconsole.log(E.C, E[3]);` },
      options: ["4 B", "2 A", "4 undefined", "C B"],
      answer: 0,
      explanation: "Members auto-increment from the previous value: A=2, B=3, C=4. The reverse mapping makes `E[3]` equal `\"B\"`.",
    },
    {
      id: "q-as-const-type",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the type of `x` in `const x = [\"a\", \"b\"] as const;`?",
      options: ["string[]", "(\"a\" | \"b\")[]", "readonly [\"a\", \"b\"]", "[string, string]"],
      answer: 2,
      explanation: "`as const` keeps the literal types and makes the array a readonly tuple.",
    },
    {
      id: "q-string-enum-reverse",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "String enums have a reverse mapping from value to name.",
      answer: false,
      explanation: "Only numeric members get reverse mappings. `enum C { Red = \"RED\" }` emits just `C[\"Red\"] = \"RED\"`.",
    },
    {
      id: "q-erasable-enum",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A team runs services with `node src/main.ts` on Node.js 24 and enables `erasableSyntaxOnly`. Which declaration must they replace?",
      options: ["`type Mode = \"a\" | \"b\"`", "`const MODES = [\"a\", \"b\"] as const`", "`enum Mode { A, B }`", "`interface Options { mode: Mode }`"],
      answer: 2,
      explanation: "Enums generate JavaScript and cannot simply be stripped. The other declarations are erasable.",
    },
    {
      id: "q-derive-union",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the type so it becomes `\"sm\" | \"md\"`: `const SIZES = [\"sm\", \"md\"] as const; type Size = (typeof SIZES)[______];`",
      accepted: ["number"],
      explanation: "Indexing a tuple type with `number` gives the union of all its element types.",
    },
    {
      id: "q-literal-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`const LEVELS = [\"low\", \"high\"]; type Level = (typeof LEVELS)[number];` A typo `\"hgih\"` is accepted as a `Level`. Why?",
      options: ["Indexed access types do not work on arrays", "Without `as const` the array is `string[]`, so `Level` is `string`", "`typeof` cannot be used on constants", "Literal types are only checked in strict mode"],
      answer: 1,
      explanation: "The element type was widened to `string`. Add `as const` to keep the literals.",
    },
  ],

  recap: [
    "Literal types allow exactly one value; unions of literals model closed sets with zero runtime cost.",
    "`as const` stops widening and adds readonly recursively; it has no runtime effect.",
    "Derive types from runtime data (`(typeof ARR)[number]`) to keep validation and types in sync.",
    "Enums emit objects; numeric enums add reverse mappings, string enums do not; const enums are inlined only by whole-program tsc.",
    "Enums are not erasable: prefer literal unions or `as const` objects in code that runs with type stripping.",
  ],

  flashcards: [
    { id: "fc-literal", kind: "definition", front: "Literal type", back: "A type with exactly one value, such as `\"GET\"`, `404` or `true`." },
    { id: "fc-as-const", kind: "syntax", front: "Derive a union from a list of strings", back: "`const XS = [\"a\", \"b\"] as const; type X = (typeof XS)[number];`" },
    { id: "fc-reverse", kind: "concept", front: "What is an enum reverse mapping?", back: "For numeric members, the emitted object also maps the number back to the name: `E[0] === \"A\"`." },
    { id: "fc-enum-object", kind: "syntax", front: "Erasable alternative to `enum Color { Red = \"red\" }`", back: "`const Color = { Red: \"red\" } as const; type Color = (typeof Color)[keyof typeof Color];`" },
    { id: "fc-object-values", kind: "mistake", front: "Why does `Object.values(NumericEnum)` contain names and numbers?", back: "Because of the reverse mapping entries emitted for numeric members." },
  ],

  references: [
    { label: "TypeScript Handbook: Literal types", url: "https://www.typescriptlang.org/docs/handbook/2/everyday-types.html#literal-types" },
    { label: "TypeScript Handbook: Enums", url: "https://www.typescriptlang.org/docs/handbook/enums.html" },
    { label: "TypeScript 3.4 release notes: const assertions", url: "https://www.typescriptlang.org/docs/handbook/release-notes/typescript-3-4.html#const-assertions" },
    { label: "TypeScript 5.0 release notes: enums are union enums", url: "https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-0.html#all-enums-are-union-enums" },
  ],
};

export default literalTypesAndEnums;
