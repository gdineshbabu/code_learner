import type { Lesson } from "@/types/content";

const interfacesAndTypeAliases: Lesson = {
  slug: "interfaces-and-type-aliases",
  title: "Interfaces and Type Aliases",
  level: "beginner",
  minutes: 35,
  summary: "Name and reuse types with interfaces and type aliases, extend them, understand declaration merging, and know when to choose which.",
  objectives: [
    "Declare interfaces with properties, methods, call signatures and index signatures",
    "Extend interfaces (single and multiple) and compose aliases with intersections",
    "Explain declaration merging and use it to augment existing types",
    "Choose between `interface` and `type` with clear reasoning",
  ],
  keyConcepts: ["interface", "type alias", "extends", "Declaration merging", "Module augmentation", "Method vs property signatures", "Intersection (&)"],

  what: `Writing the same object type inline everywhere quickly becomes unreadable. TypeScript gives you two ways to **name** a type:

- An **interface** declares a named object shape: \`interface User { id: number; name: string }\`. Interfaces can **extend** other interfaces and can be **declared multiple times**, with the declarations merging into one.
- A **type alias** gives a name to **any** type: \`type ID = string | number\`, \`type Point = { x: number; y: number }\`, \`type Handler = (e: Event) => void\`. Aliases can name unions, tuples, primitives, functions and computed types that interfaces cannot express.

For plain object shapes the two are almost interchangeable. Both are erased at runtime and both are compared structurally.`,

  why: `Named types are the vocabulary of a codebase. A \`User\`, \`Order\` or \`ApiResponse\` type defined once and imported everywhere means:

- A change to the shape (adding a required field) is reported at every place that must be updated.
- Editors show meaningful names in hovers and errors instead of giant inline object types.
- Teams can share contracts between frontend and backend, or between a library and its users.

Declaration merging solves a specific real-world problem: adding properties to types you do not own, such as \`Window\`, Express's \`Request\` (\`req.user\`) or a library's theme type, without forking the library.`,

  how: `Both forms introduce a **name in the type namespace**; neither creates a runtime value.

- An \`interface\` creates a named *object type*. \`extends\` copies the base members into the new interface and checks that overridden members are compatible. The checker caches the resolved members of an interface, which makes large interface hierarchies fast to check.
- A \`type\` alias is a name for whatever type expression is on the right. Most aliases are transparent: hovering shows the expanded type. Composition uses **intersection** (\`A & B\`), which combines members; conflicting members produce \`never\` instead of an error at the declaration.
- **Declaration merging**: when two \`interface\` declarations with the same name exist in the same scope (including across files via module or global augmentation), the compiler merges their members into one interface. Type aliases cannot merge; a duplicate \`type\` name is an error (TS2300).`,

  subtopics: [
    {
      title: "Declaring interfaces",
      body: `An interface can contain properties (optional and readonly, as in *Arrays, tuples and object types*), methods, index signatures and even call or construct signatures.

Methods can be written in **method syntax** (\`format(x: number): string\`) or **property syntax** (\`format: (x: number) => string\`). They differ subtly: under \`strictFunctionTypes\`, property-syntax function types are checked **contravariantly** (stricter), while method syntax stays *bivariant* for compatibility with patterns like DOM event handlers. Prefer property syntax for callbacks you want checked strictly.`,
      code: {
        language: "typescript",
        code: `interface Formatter {
  readonly locale: string;
  format(value: number): string;           // method signature
  onError?: (err: Error) => void;           // optional property holding a function
}

interface Comparator<T> {
  (a: T, b: T): number;                      // call signature: the object is callable
}`,
      },
    },
    {
      title: "Extending interfaces and composing aliases",
      body: `\`interface Admin extends User { permissions: string[] }\` creates a subtype with all \`User\` members plus new ones. An interface can extend several interfaces at once, and can also extend an object-shaped type alias.

The type-alias equivalent is an **intersection**: \`type Admin = User & { permissions: string[] }\`. The key difference appears with conflicts: \`extends\` reports an error immediately if a member is redeclared with an incompatible type, while an intersection silently produces \`never\` for that property, which only surfaces later as a confusing error.`,
      code: {
        language: "typescript",
        code: `interface Timestamped { createdAt: Date; updatedAt: Date }
interface Entity { id: string }
interface Post extends Entity, Timestamped { title: string }

type Draft = Post & { status: "draft" };

interface Bad extends Entity { id: number }
// error TS2430: Interface 'Bad' incorrectly extends interface 'Entity'.
//   Types of property 'id' are incompatible.`,
      },
    },
    {
      title: "Declaration merging and augmentation",
      body: `Interfaces with the same name in the same scope merge. This is how TypeScript's own \`lib\` files grow across versions (\`interface Array<T>\` is declared in several lib files) and how you add properties to third-party types:

- **Global augmentation**: inside a module file, wrap declarations in \`declare global { … }\` to extend \`Window\` or \`globalThis\`.
- **Module augmentation**: \`declare module "express-serve-static-core" { interface Request { user?: User } }\` adds \`req.user\` for all Express handlers.

Merging is powerful but also a hazard: an accidental second \`interface User\` in the same global scope silently merges instead of erroring. Keep your files as modules (any \`import\`/\`export\` makes a file a module) so declarations are scoped.`,
      code: {
        language: "typescript",
        filename: "types/globals.d.ts",
        code: `export {};

declare global {
  interface Window {
    analytics?: { track(event: string): void };
  }
}

// elsewhere: window.analytics?.track("signup"); // fully typed`,
      },
    },
    {
      title: "Interface or type: how to choose",
      body: `| Need | Use |
|---|---|
| Union, tuple, primitive alias, function type, mapped/conditional type | \`type\` (interfaces cannot express these) |
| Object shape that others may augment (public library API, global types) | \`interface\` |
| Object shape extended in a hierarchy | \`interface\` (clear errors, cached, faster for the checker) |
| Combining object types ad hoc | either: \`extends\` or \`&\` |

The TypeScript team's guidance is: *use \`interface\` until you need features from \`type\`*. Many teams instead standardise on \`type\` everywhere for consistency. Either choice is fine if it is applied consistently; the differences that matter in practice are **merging**, **expressiveness** and **error quality on conflicts**.`,
    },
  ],

  syntax: {
    body: "Interfaces and type aliases side by side.",
    code: {
      language: "typescript",
      code: `interface User {
  readonly id: number;
  name: string;
  email?: string;
  greet(): string;
}

interface Admin extends User {
  permissions: string[];
}

type ID = string | number;                    // alias for a union
type Point = { x: number; y: number };        // alias for an object type
type Pair<T> = [T, T];                        // generic alias for a tuple
type Listener = (event: string) => void;      // alias for a function type
type AdminAlias = User & { permissions: string[] }; // intersection`,
    },
  },

  examples: [
    {
      id: "interface-basic",
      title: "An interface used by several values",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `interface Product {
  readonly sku: string;
  name: string;
  price: number;
  discount?: number;
}

function finalPrice(p: Product): number {
  return p.price * (1 - (p.discount ?? 0));
}

const catalog: Product[] = [
  { sku: "KB-1", name: "Keyboard", price: 50 },
  { sku: "MS-2", name: "Mouse", price: 20, discount: 0.25 },
];

for (const p of catalog) {
  console.log(p.name + ": " + finalPrice(p));
}`,
      expectedOutput: `Keyboard: 50
Mouse: 15`,
      explanation: "The `Product` interface is the single source of truth for the shape. Every literal in `catalog` is checked against it (with excess property checks), and `finalPrice` can rely on `price` being a number and `discount` being optional.",
    },
    {
      id: "extends-hierarchy",
      title: "Extending interfaces",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `interface Entity {
  id: string;
}
interface Timestamped {
  createdAt: Date;
}
interface Comment extends Entity, Timestamped {
  body: string;
  authorId: string;
}

function summarize(item: Entity & Timestamped): string {
  return item.id + " @ " + item.createdAt.toISOString().slice(0, 10);
}

const c: Comment = {
  id: "c1",
  createdAt: new Date("2025-03-14T12:00:00Z"),
  body: "Nice post!",
  authorId: "u7",
};

console.log(summarize(c));
console.log(Object.keys(c));`,
      expectedOutput: `c1 @ 2025-03-14
[ 'id', 'createdAt', 'body', 'authorId' ]`,
      explanation: "`Comment` inherits members from two interfaces. Because typing is structural, a `Comment` is also accepted wherever `Entity & Timestamped` is expected. Note that `extends` for interfaces is purely a type relationship; nothing is inherited at runtime (unlike `class extends`).",
    },
    {
      id: "alias-only-features",
      title: "Things only type aliases can name",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `type ID = string | number;
type RGB = [red: number, green: number, blue: number];
type Formatter = (value: number) => string;

const toHex: Formatter = (n) => n.toString(16).padStart(2, "0");

function colorToHex([r, g, b]: RGB): string {
  return "#" + [r, g, b].map(toHex).join("");
}

function normalizeId(id: ID): string {
  return typeof id === "number" ? "id-" + id : id;
}

console.log(colorToHex([255, 128, 0]));
console.log(normalizeId(42), normalizeId("id-7"));`,
      expectedOutput: `#ff8000
id-42 id-7`,
      explanation: "Unions (`ID`), tuples (`RGB`) and function types (`Formatter`) cannot be written as interfaces (a function type could be written as an interface with a call signature, but the alias is far more readable). This expressiveness is the main reason type aliases exist.",
    },
    {
      id: "intersection-conflict",
      title: "Conflicts: extends errors, intersections become never",
      level: "advanced",
      language: "typescript",
      code: `interface A { status: string }

interface B extends A { status: number }
// error TS2430: Interface 'B' incorrectly extends interface 'A'.
//   Types of property 'status' are incompatible.
//     Type 'number' is not assignable to type 'string'.

type C = A & { status: number };   // no error here...
const c: C = { status: 200 };
// ...but here: error TS2322: Type 'number' is not assignable to type 'never'.
// (status is string & number, which reduces to never)`,
      explanation: "With `extends`, the mistake is reported where it was made. With an intersection, `status` becomes `string & number`, which is `never`; the error only appears when someone tries to create a value, often far from the type definition. This is one practical reason to prefer `interface ... extends` for object hierarchies.",
    },
    {
      id: "declaration-merging-request",
      title: "Real-world: augmenting a library's Request type",
      level: "real-world",
      language: "typescript",
      filename: "src/types/express.d.ts",
      code: `// Teach Express that authenticated requests carry a user.
import type { UserClaims } from "../auth/claims";

declare module "express-serve-static-core" {
  interface Request {
    user?: UserClaims;
    requestId: string;
  }
}

// ---- src/routes/me.ts ----
import type { Request, Response } from "express";

export function me(req: Request, res: Response) {
  if (!req.user) return res.status(401).json({ error: "unauthenticated" });
  res.json({ id: req.user.sub, requestId: req.requestId }); // fully typed
}`,
      explanation: "Express declares `Request` as an interface inside the `express-serve-static-core` module. Re-declaring `interface Request` inside `declare module` merges new members into it, so every handler in the project sees `req.user` and `req.requestId`. This only works because interfaces merge; a type alias could not be augmented. The file must be a module (it has an `import`) and be included by tsconfig.",
    },
  ],

  internals: `### Symbols, declarations and merging

In the binder, every declaration is attached to a **symbol**. An interface declaration creates a symbol with the \`Interface\` flag; when the binder meets another interface with the same name in the same container, it adds the new declaration to the **same symbol** instead of reporting a duplicate. Later the checker resolves the interface's members by walking all its declarations (\`getDeclaredTypeOfSymbol\`, \`resolveDeclaredMembers\`). A \`type\` alias symbol has the \`TypeAlias\` flag, which is not mergeable, so a second declaration triggers TS2300 "Duplicate identifier".

### Why interfaces can be faster to check

An interface is a named, cached object type. Relationships between named interfaces (\`Admin\` assignable to \`User\`?) are cached by identity, and \`extends\` clauses are checked once at the declaration. A large intersection of object types must be normalised and compared member-by-member wherever it is used. The TypeScript performance wiki therefore recommends **interfaces over intersections** for composing object types in big codebases.

> [!NOTE]
> Since TypeScript 4.2, the compiler tries to preserve alias names in hovers and error messages, so the old advice "use interfaces because errors show the name" is far less important than it used to be.`,

  mistakes: [
    {
      title: "Accidental declaration merging",
      explanation: "In script files (no `import`/`export`) all top-level declarations are global. Two unrelated `interface Config` declarations merge silently, mixing their members.",
      wrong: { language: "typescript", code: `// a.ts (no imports/exports)\ninterface Config { port: number }\n// b.ts (no imports/exports)\ninterface Config { theme: string }\n// Config now requires BOTH port and theme everywhere` },
      right: { language: "typescript", code: `// a.ts\nexport interface ServerConfig { port: number }\n// b.ts\nexport interface UiConfig { theme: string }` },
    },
    {
      title: "Trying to express a union with an interface",
      explanation: "Interfaces only describe object types. A union of shapes needs a type alias.",
      wrong: { language: "typescript", code: `interface Result = Success | Failure; // syntax error` },
      right: { language: "typescript", code: `type Result = Success | Failure;` },
    },
    {
      title: "Intersecting types with conflicting properties",
      explanation: "`A & B` where both define `id` with different types produces `id: never`. The error surfaces far away from the definition. Use `interface extends` to get an error at the declaration, or `Omit<A, \"id\"> & B` to replace a property intentionally.",
      wrong: { language: "typescript", code: `type Row = { id: string } & { id: number }; // id: never` },
      right: { language: "typescript", code: `type Row = Omit<{ id: string; name: string }, \"id\"> & { id: number };` },
    },
    {
      title: "Using method syntax for callbacks that should be checked strictly",
      explanation: "Method signatures are bivariant in their parameters even under `strictFunctionTypes`, so an unsafe handler can be assigned. Use property syntax for function-typed members.",
      wrong: { language: "typescript", code: `interface Bus { on(handler: (e: Event) => void): void; handle(e: Event): void }` },
      right: { language: "typescript", code: `interface Bus { on(handler: (e: Event) => void): void; handle: (e: Event) => void }` },
    },
  ],

  bestPractices: [
    "Pick one convention (interface-first or type-first) per codebase and enforce it with a lint rule such as `@typescript-eslint/consistent-type-definitions`.",
    "Use `interface ... extends` for object hierarchies: errors appear at the declaration and checking is faster than large intersections.",
    "Use type aliases for unions, tuples, function types and computed types.",
    "Keep every file a module so declarations do not merge by accident; put intentional augmentations in a dedicated `.d.ts` file.",
    "Name types after domain concepts (`Invoice`, `LineItem`), not implementation details (`InvoiceObj`, `IInvoice`).",
  ],

  interview: [
    {
      question: "What are the differences between `interface` and `type`?",
      answer: "Both can describe object shapes and are structurally compared and erased. Interfaces can be extended with `extends` and support declaration merging (reopening). Type aliases can name any type: unions, tuples, primitives, function, mapped and conditional types, but cannot be reopened. Conflicts in `extends` are reported at the declaration, while intersections silently produce `never`. Interfaces are cached by name, which can be faster for the checker in large hierarchies.",
      level: "beginner",
    },
    {
      question: "What is declaration merging and where is it useful?",
      answer: "When multiple interface (or namespace, or interface+class) declarations with the same name exist in one scope, the compiler merges them into a single declaration. It is used to augment global types (`declare global { interface Window { … } }`) and library types via module augmentation (e.g. adding `user` to Express's `Request`), and by TypeScript's own lib files to add members per ECMAScript version.",
      level: "intermediate",
    },
    {
      question: "Can a class implement a type alias?",
      answer: "Yes, if the alias resolves to an object type (or intersection of object types) with statically known members. A class cannot implement a union type alias, because it must satisfy a single known shape.",
      level: "intermediate",
    },
    {
      question: "Why might method syntax and property syntax in an interface behave differently?",
      answer: "Under `strictFunctionTypes`, parameters of function types written as properties are checked contravariantly, whereas parameters of method signatures remain bivariant. Method bivariance exists for compatibility (e.g. array methods and DOM handlers), but it allows some unsound assignments, so property syntax gives stricter checking for callbacks.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "shape-registry",
      title: "Implement an interface-based shape area calculator",
      difficulty: "easy",
      language: "typescript",
      prompt: `Given the interfaces below, write \`totalArea(shapes: readonly Shape[]): number\` that sums the areas, and \`describe(shape: Shape): string\` that returns \`"<name>: <area rounded to 2 decimals>"\`.

\`\`\`ts
interface Shape {
  readonly name: string;
  area(): number;
}
\`\`\`

Also create two factories, \`circle(r: number): Shape\` (name \`"circle"\`) and \`rect(w: number, h: number): Shape\` (name \`"rect"\`), that return objects implementing the interface.`,
      requirements: ["Factories return plain objects that satisfy `Shape`", "`describe` uses `toFixed(2)`", "`totalArea` works for an empty list"],
      input: "describe(circle(1))",
      expectedOutput: "circle: 3.14",
      starter: `interface Shape {
  readonly name: string;
  area(): number;
}

function circle(r: number): Shape {
  return { name: "circle", area: () => 0 };
}

function rect(w: number, h: number): Shape {
  return { name: "rect", area: () => 0 };
}

function totalArea(shapes: readonly Shape[]): number {
  return 0;
}

function describe(shape: Shape): string {
  return "";
}
`,
      hints: [
        "A circle's area is `Math.PI * r * r`.",
        "`totalArea` can be a `reduce` over `shape.area()`.",
        "`describe` returns `shape.name + \": \" + shape.area().toFixed(2)`.",
      ],
      tests: [
        { description: "describe a circle", call: "describe(circle(1))", expected: "circle: 3.14" },
        { description: "describe a rectangle", call: "describe(rect(2, 3))", expected: "rect: 6.00" },
        { description: "total area", call: "Math.round(totalArea([rect(2, 3), rect(1, 1)]))", expected: 7 },
        { description: "empty list", call: "totalArea([])", expected: 0, hidden: true },
      ],
      solution: `interface Shape {
  readonly name: string;
  area(): number;
}

function circle(r: number): Shape {
  return { name: "circle", area: () => Math.PI * r * r };
}

function rect(w: number, h: number): Shape {
  return { name: "rect", area: () => w * h };
}

function totalArea(shapes: readonly Shape[]): number {
  return shapes.reduce((sum, s) => sum + s.area(), 0);
}

function describe(shape: Shape): string {
  return shape.name + ": " + shape.area().toFixed(2);
}`,
      explanation: "The interface describes a capability (`area()`) without caring how objects are built. Plain object literals from factory functions satisfy it structurally; no class or `implements` keyword is needed. Code that consumes `Shape` works with any future shape.",
    },
    {
      kind: "code",
      id: "merge-defaults",
      title: "Apply defaults to an options interface",
      difficulty: "medium",
      language: "typescript",
      prompt: `An HTTP client accepts options:

\`\`\`ts
interface ClientOptions { baseUrl: string; timeoutMs?: number; retries?: number; headers?: Record<string, string> }
interface ResolvedOptions extends Required<ClientOptions> {}
\`\`\`

Write \`resolveOptions(opts: ClientOptions): ResolvedOptions\` with defaults \`timeoutMs: 5000\`, \`retries: 2\`, \`headers: {}\`. Remove a trailing \`/\` from \`baseUrl\`. Explicit values (including \`0\`) must win over defaults. Return a new object, and copy \`headers\` so the result does not share the caller's object.`,
      requirements: ["Use `??` so 0 is respected", "Strip one trailing slash", "Copy the headers object"],
      input: `resolveOptions({ baseUrl: "https://api.test/", retries: 0 })`,
      expectedOutput: "{ baseUrl: 'https://api.test', timeoutMs: 5000, retries: 0, headers: {} }",
      starter: `interface ClientOptions {
  baseUrl: string;
  timeoutMs?: number;
  retries?: number;
  headers?: Record<string, string>;
}
interface ResolvedOptions extends Required<ClientOptions> {}

function resolveOptions(opts: ClientOptions): ResolvedOptions {
  return { baseUrl: opts.baseUrl, timeoutMs: 0, retries: 0, headers: {} };
}
`,
      hints: [
        "`opts.timeoutMs ?? 5000` keeps `0` but replaces `undefined`.",
        "`baseUrl.endsWith(\"/\") ? baseUrl.slice(0, -1) : baseUrl`.",
        "`{ ...opts.headers }` creates a shallow copy (spreading `undefined` gives `{}`).",
      ],
      tests: [
        { description: "defaults and trailing slash", call: `resolveOptions({ baseUrl: "https://api.test/", retries: 0 })`, expected: { baseUrl: "https://api.test", timeoutMs: 5000, retries: 0, headers: {} } },
        { description: "explicit values win", call: `resolveOptions({ baseUrl: "http://x", timeoutMs: 100, retries: 5, headers: { a: "1" } })`, expected: { baseUrl: "http://x", timeoutMs: 100, retries: 5, headers: { a: "1" } } },
        { description: "headers are copied", call: `(() => { const h = { a: "1" }; const r = resolveOptions({ baseUrl: "x", headers: h }); return r.headers !== h; })()`, expected: true, hidden: true },
        { description: "timeout 0 is respected", call: `resolveOptions({ baseUrl: "x", timeoutMs: 0 }).timeoutMs`, expected: 0, hidden: true },
      ],
      solution: `interface ClientOptions {
  baseUrl: string;
  timeoutMs?: number;
  retries?: number;
  headers?: Record<string, string>;
}
interface ResolvedOptions extends Required<ClientOptions> {}

function resolveOptions(opts: ClientOptions): ResolvedOptions {
  const baseUrl = opts.baseUrl.endsWith("/") ? opts.baseUrl.slice(0, -1) : opts.baseUrl;
  return {
    baseUrl,
    timeoutMs: opts.timeoutMs ?? 5000,
    retries: opts.retries ?? 2,
    headers: { ...opts.headers },
  };
}`,
      explanation: "The public `ClientOptions` interface keeps most fields optional for callers, while `ResolvedOptions` (built by extending `Required<ClientOptions>`) guarantees every field is present for internal code. Converting once at the edge means the rest of the client never checks for `undefined`. `??` only falls back on `null`/`undefined`, unlike `||`, which would override `0`.",
    },
    {
      kind: "self-check",
      id: "augment-window",
      title: "Augment a global type safely",
      difficulty: "medium",
      language: "typescript",
      prompt: "Your app injects a feature-flag client as `window.flags` with a method `isEnabled(name: string): boolean`. Write the declaration file that makes `window.flags?.isEnabled(\"beta\")` type-check everywhere, and explain why it must use an interface rather than a type alias.",
      requirements: ["A `.d.ts` file that is a module", "Uses `declare global`", "Property is optional because the script may not have loaded"],
      hints: ["A file becomes a module when it contains `export {}` or any import/export.", "Inside `declare global`, re-open `interface Window`."],
      checklist: [
        "The file contains `export {}` (or another import/export) so it is a module",
        "`declare global { interface Window { … } }` wraps the declaration",
        "`flags` is optional (`flags?:`) and has `isEnabled(name: string): boolean`",
        "The explanation mentions that interfaces merge while type aliases cannot be re-declared",
        "The file is included by tsconfig (e.g. under `src/` or listed in `include`)",
      ],
      solution: `// src/types/flags.d.ts
export {};

declare global {
  interface Window {
    flags?: {
      isEnabled(name: string): boolean;
    };
  }
}`,
      explanation: "`Window` is declared as an interface in `lib.dom.d.ts`; re-opening it merges your member into the built-in declaration. A type alias cannot be re-opened (duplicate identifier), so augmentation is only possible with interfaces.",
    },
  ],

  quiz: [
    {
      id: "q-alias-only",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which of these can be written with `type` but **not** with `interface`? (Select all that apply)",
      options: ["`string | number`", "`[number, number]`", "`{ id: number }`", "`\"GET\" | \"POST\"`"],
      answers: [0, 1, 3],
      explanation: "Interfaces describe object types only. Unions, tuples and literal unions require a type alias. An object shape works with both.",
    },
    {
      id: "q-merge",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Given these declarations in the same module, which object literal is a valid `Box`?",
      code: { language: "typescript", code: `interface Box { width: number }\ninterface Box { height: number }` },
      options: ["`{ width: 1 }`", "`{ height: 1 }`", "`{ width: 1, height: 2 }`", "Neither: duplicate identifier error"],
      answer: 2,
      explanation: "The two interface declarations merge into `{ width: number; height: number }`, so both properties are required.",
    },
    {
      id: "q-duplicate-type",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Declaring `type Box = { width: number }` twice in the same scope merges the two declarations.",
      answer: false,
      explanation: "Type aliases cannot merge. A second declaration is error TS2300: Duplicate identifier 'Box'.",
    },
    {
      id: "q-intersection-never",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "`type T = { id: string } & { id: number }`. What is the type of `T[\"id\"]`?",
      options: ["string | number", "string", "never", "It is a compile error at the declaration"],
      answer: 2,
      explanation: "Intersection combines members: `id` must be both `string` and `number`, which is impossible, so it reduces to `never`. No error appears at the declaration, only when creating a value.",
    },
    {
      id: "q-augment",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You need every Express handler to see `req.tenantId: string`. What is the idiomatic solution?",
      options: ["Cast `req as any` in every handler", "Module augmentation: re-declare `interface Request` inside `declare module \"express-serve-static-core\"`", "Create `type Request = Express.Request & { tenantId: string }` and hope it merges", "Fork @types/express"],
      answer: 1,
      explanation: "Express's `Request` is an interface, so module augmentation merges the new member into it for the whole project.",
    },
    {
      id: "q-extends-keyword",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete: `interface Admin ______ User { permissions: string[] }`",
      accepted: ["extends"],
      explanation: "`extends` makes `Admin` include all members of `User` plus its own.",
    },
  ],

  recap: [
    "Interfaces name object shapes; type aliases name any type (unions, tuples, functions, computed types).",
    "Interfaces compose with `extends` (conflicts reported at the declaration); aliases compose with `&` (conflicts become `never`).",
    "Only interfaces merge; use this for global and module augmentation.",
    "Both are erased at runtime and compared structurally.",
    "Choose a consistent convention; reach for `type` when you need what interfaces cannot express.",
  ],

  flashcards: [
    { id: "fc-merge", kind: "definition", front: "Declaration merging", back: "Multiple `interface` declarations with the same name in one scope combine into a single interface." },
    { id: "fc-choose", kind: "interview", front: "When must you use `type` instead of `interface`?", back: "For unions, tuples, primitives, function types, mapped and conditional types." },
    { id: "fc-augment", kind: "syntax", front: "Add a property to the global `Window` type", back: "In a module `.d.ts`: `declare global { interface Window { myProp?: T } }`" },
    { id: "fc-conflict", kind: "mistake", front: "`{ a: string } & { a: number }` - what happens?", back: "`a` becomes `never`; the error only appears when creating a value. `extends` would error at the declaration." },
    { id: "fc-method-prop", kind: "concept", front: "Method vs property syntax for function members?", back: "Property syntax (`fn: (x: T) => void`) is checked contravariantly under strictFunctionTypes; method syntax is bivariant." },
  ],

  references: [
    { label: "TypeScript Handbook: Differences between type aliases and interfaces", url: "https://www.typescriptlang.org/docs/handbook/2/everyday-types.html#differences-between-type-aliases-and-interfaces" },
    { label: "TypeScript Handbook: Declaration merging", url: "https://www.typescriptlang.org/docs/handbook/declaration-merging.html" },
    { label: "TypeScript wiki: Performance (prefer interfaces over intersections)", url: "https://github.com/microsoft/TypeScript/wiki/Performance#preferring-interfaces-over-intersections" },
  ],
};

export default interfacesAndTypeAliases;
