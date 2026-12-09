import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Introduction to TypeScript / JavaScript vs TypeScript            */
/* -------------------------------------------------------------------------- */

const introductionToTypeScript: Lesson = {
  slug: "introduction-to-typescript",
  title: "Introduction to TypeScript: A Static Type System for JavaScript",
  level: "beginner",
  minutes: 25,
  summary: "What TypeScript is, how it relates to JavaScript, and why its types disappear before your code runs.",
  objectives: [
    "Explain what TypeScript adds to JavaScript and what it deliberately does not change",
    "Describe the compile step: type checking and type erasure",
    "Compare JavaScript and TypeScript for the same program and spot which bugs each catches",
    "Explain why runtime validation is still needed at system boundaries",
  ],
  keyConcepts: ["Superset of JavaScript", "Static type checking", "Type erasure", "Structural typing", "Compile time vs runtime", "Gradual typing"],

  what: `**TypeScript** is a programming language built by Microsoft (first released in 2012) that adds a **static type system** on top of JavaScript. Every valid JavaScript program is also syntactically valid TypeScript, which is why it is called a **superset** of JavaScript.

You write \`.ts\` (or \`.tsx\`) files with optional **type annotations** such as \`price: number\`. The TypeScript compiler (\`tsc\`) does two separate jobs:

1. **Type checking**: it analyses your program and reports code that would misuse a value, for example calling a method that does not exist or passing a string where a number is expected.
2. **Emitting JavaScript**: it removes the type syntax and outputs plain JavaScript that runs in any browser or in Node.js.

Types exist only at **compile time**. The JavaScript that actually runs contains no trace of them.`,

  why: `JavaScript is dynamically typed: a typo such as \`user.emial\` or a call like \`total("10")\` is only discovered when that exact line runs, often in production. As codebases and teams grow, these errors become expensive.

TypeScript moves a large class of bugs from **runtime to edit time**:

- Misspelled properties, missing arguments and wrong argument types are reported as you type.
- Refactors (renaming a field, changing a function signature) show every place that must change.
- Editors get precise autocompletion, go-to-definition and inline documentation from the types.
- Types act as **checked documentation** for APIs shared between teams, frontends and backends.

This is why most large JavaScript projects (VS Code, Angular, Next.js, NestJS, Deno and many more) are written in TypeScript.`,

  how: `TypeScript sits *in front of* JavaScript as a development-time tool:

1. **Parse.** \`tsc\` parses your \`.ts\` files into an AST, exactly like a JavaScript engine would, plus type syntax.
2. **Bind and check.** The *binder* creates symbols for every declaration; the *checker* computes the type of every expression and compares it with what is expected. Mismatches become diagnostics such as \`error TS2322: Type 'string' is not assignable to type 'number'.\`
3. **Emit.** The *emitter* strips annotations, interfaces and type aliases, optionally down-levels modern syntax for older targets, and writes \`.js\` (and optionally \`.d.ts\` declaration files and source maps).

By default \`tsc\` still emits JavaScript even when there are type errors (unless \`noEmitOnError\` is set), because type checking and emitting are independent. The emitted code then runs on a normal engine, which knows nothing about your types. This is called **type erasure**.`,

  subtopics: [
    {
      title: "JavaScript vs TypeScript at a glance",
      body: `| | JavaScript | TypeScript |
|---|---|---|
| Typing | Dynamic: checked while running | Static: checked before running, then erased |
| Files | \`.js\`, \`.mjs\`, \`.cjs\` | \`.ts\`, \`.tsx\`, \`.mts\`, \`.cts\`, \`.d.ts\` |
| Runs directly in browsers | Yes | No: must be compiled or type-stripped first |
| Errors like \`undefined is not a function\` | Found at runtime | Mostly found in the editor |
| Runtime behaviour | Defined by ECMAScript | **Identical**: TypeScript does not change JavaScript semantics |

TypeScript deliberately follows ECMAScript. New runtime features (optional chaining, \`??\`, decorators, \`using\`) arrive in TypeScript when they reach Stage 3 in TC39, and TypeScript avoids inventing new runtime behaviour. A few older features such as \`enum\` and \`namespace\` do generate code; modern guidance treats them with care (see the *Literal types and enums* lesson).`,
    },
    {
      title: "Type erasure: types are gone at runtime",
      body: `Because types are erased, you **cannot** inspect a TypeScript type while the program runs. There is no \`typeof\` for an interface and no way to ask "is this value a \`User\`?" without writing JavaScript that checks the shape yourself.

This has a crucial consequence: data that enters your program from **outside** (HTTP responses, \`JSON.parse\`, form input, environment variables, databases) is not checked by TypeScript. An annotation such as \`const user: User = await res.json()\` is a *promise you make to the compiler*, not a check. Validate external data at runtime (manually, or with libraries such as Zod or Valibot) and let TypeScript protect everything inside the boundary.`,
      code: {
        language: "typescript",
        code: `interface User { id: number; name: string }

// Compiles fine, but nothing checks the JSON at runtime:
const user: User = JSON.parse('{"id":"42"}');
user.name.toUpperCase(); // TypeError at runtime: name is undefined`,
      },
    },
    {
      title: "Structural typing",
      body: `TypeScript compares types by their **shape** (structure), not by their name. If an object has at least the properties a type requires, with compatible types, it is assignable to that type, even if it was never declared as that type. This matches how JavaScript code is actually written ("duck typing") and is different from nominal type systems like Java or C#, where a class must explicitly declare that it implements an interface.`,
      code: {
        language: "typescript",
        code: `interface Point { x: number; y: number }

function length(p: Point) {
  return Math.hypot(p.x, p.y);
}

const vector = { x: 3, y: 4, label: "v1" };
length(vector); // OK: vector has x and y, the extra label is fine`,
      },
    },
    {
      title: "Gradual adoption",
      body: `TypeScript is **gradually typed**. You can rename one \`.js\` file to \`.ts\` at a time, enable \`allowJs\` so \`.ts\` and \`.js\` coexist, or even type-check plain JavaScript using JSDoc comments with \`// @ts-check\`. Strictness is opt-in through compiler options (\`strict\`, \`noImplicitAny\`, …), so a legacy codebase can start loose and tighten over time. New projects should start with \`strict: true\`.`,
    },
  ],

  syntax: {
    body: "A type annotation follows a colon after a variable, parameter or before a function body. Everything after the colon is erased when compiled.",
    code: {
      language: "typescript",
      code: `// variable annotation
let count: number = 0;

// parameter and return type annotations
function greet(name: string): string {
  return "Hello, " + name;
}

// object type described with an interface
interface Product {
  id: number;
  title: string;
  price: number;
}

const p: Product = { id: 1, title: "Keyboard", price: 49 };`,
    },
  },

  examples: [
    {
      id: "erased-at-runtime",
      title: "Types are erased: the program runs exactly like JavaScript",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `interface Product {
  title: string;
  price: number;
}

function formatPrice(product: Product): string {
  return product.title + ": $" + product.price.toFixed(2);
}

const keyboard: Product = { title: "Keyboard", price: 49 };
console.log(formatPrice(keyboard));

// The interface does not exist at runtime: only the object does.
console.log(typeof keyboard);
console.log(Object.keys(keyboard));`,
      expectedOutput: `Keyboard: $49.00
object
[ 'title', 'price' ]`,
      explanation: "When this file is compiled, `interface Product` and the `: Product` / `: string` annotations disappear. What runs is plain JavaScript: an object literal and a function. `typeof` reports the JavaScript type `object`, because there is no runtime representation of `Product`.",
    },
    {
      id: "js-vs-ts-bug",
      title: "The bug TypeScript would have caught",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `function addTax(amount: number, rate: number): number {
  return amount + amount * rate;
}

console.log(addTax(100, 0.2));

// In a .ts file the next line is a compile error:
// error TS2345: Argument of type 'string' is not assignable to parameter of type 'number'.
// The sandbox only strips types, so we can see what plain JavaScript would do:
const fromForm: any = "100";
console.log(addTax(fromForm, 0.2));`,
      expectedOutput: `120
10020`,
      explanation: "With numbers the function works. When a string slips in (typical for form input), JavaScript's `+` concatenates `\"100\"` with `20`, producing `\"10020\"` silently. Here we used `any` to bypass the checker on purpose; without it, `tsc` reports **TS2345** before the code ever ships. This is the core value of TypeScript: the bad call is rejected at compile time instead of corrupting data at runtime.",
    },
    {
      id: "structural-typing-runtime",
      title: "Structural typing: any object with the right shape works",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `interface HasName {
  name: string;
}

function shout(thing: HasName): string {
  return thing.name.toUpperCase() + "!";
}

class Dog {
  constructor(public name: string, public breed: string) {}
}

const city = { name: "Lisbon", population: 545_000 };

console.log(shout(new Dog("Rex", "Collie")));
console.log(shout(city));
console.log(shout({ name: "literal" }));`,
      expectedOutput: `REX!
LISBON!
LITERAL!`,
      explanation: "`Dog` never says it implements `HasName`, and `city` is a plain object, yet both are accepted because they *have* a `name: string` property. TypeScript checks shape, not declared names. Note `public name` in the constructor: this TypeScript-only shorthand (a *parameter property*) is one of the few features that generates code (`this.name = name`).",
    },
    {
      id: "boundary-validation",
      title: "Real-world: validating data at the boundary",
      level: "real-world",
      language: "typescript",
      runnable: true,
      code: `interface User {
  id: number;
  email: string;
}

// The annotation alone would not protect us: JSON.parse returns any.
function parseUser(json: string): User {
  const data: unknown = JSON.parse(json);
  if (
    typeof data === "object" && data !== null &&
    "id" in data && typeof data.id === "number" &&
    "email" in data && typeof data.email === "string"
  ) {
    return { id: data.id, email: data.email };
  }
  throw new Error("Invalid user payload");
}

console.log(parseUser('{"id":1,"email":"ada@example.com"}'));

try {
  parseUser('{"id":"1"}');
} catch (err) {
  console.log((err as Error).message);
}`,
      expectedOutput: `{ id: 1, email: 'ada@example.com' }
Invalid user payload`,
      explanation: "Typing the parsed value as `unknown` forces us to check it before use. The `typeof` and `in` checks are real JavaScript that runs, and TypeScript understands them (it *narrows* `data` step by step), so after the `if` it knows `data.id` is a number. This pattern, validate at the edge and trust types inside, is how production TypeScript stays safe even though types are erased.",
    },
  ],

  internals: `### Inside the TypeScript compiler

The compiler (written in TypeScript itself, in \`src/compiler\`) is organised as a pipeline:

- **Scanner and parser** turn source text into an AST (\`SourceFile\` nodes).
- **Binder** walks the AST, creates **symbols** for declarations, builds scopes and the **control-flow graph** used later for narrowing.
- **Checker** (by far the largest part, tens of thousands of lines) lazily computes types for expressions and checks *assignability* between them. Most of what you learn in this course is the checker's behaviour.
- **Transformers and emitter** remove type syntax, down-level syntax for the chosen \`target\`, and print JavaScript, \`.d.ts\` files and source maps.

The same compiler runs inside your editor through **tsserver**, the language service that powers completions, quick fixes and rename refactorings in VS Code and other editors.

### Type stripping without type checking

Many tools skip the checker entirely and only remove types: esbuild, SWC, Babel, Sucrase (used by this platform's sandbox), Bun, Deno and Node.js's built-in type stripping. They are fast because they process each file independently, which is why the \`isolatedModules\` option exists. In those setups you still run \`tsc --noEmit\` (in CI or your editor) to get type errors.

> [!NOTE]
> In 2025 the TypeScript team announced a native port of the compiler written in Go (planned to ship as TypeScript 7) that is roughly ten times faster. It is an implementation change: the type system and the language you learn here stay the same.`,

  mistakes: [
    {
      title: "Trusting annotations on external data",
      explanation: "An annotation on data from `fetch`, `JSON.parse` or `process.env` does not validate anything. The compiler simply believes you. Type it as `unknown` and validate it.",
      wrong: { language: "typescript", code: `const res = await fetch("/api/user");\nconst user: User = await res.json(); // no check happens` },
      right: { language: "typescript", code: `const res = await fetch("/api/user");\nconst user = parseUser(await res.json()); // runtime validation returns a real User` },
    },
    {
      title: "Expecting TypeScript to change runtime behaviour",
      explanation: "TypeScript does not add runtime checks, does not make `+` stricter and does not prevent `undefined` at runtime. If a value is typed wrongly (via `any`, a bad cast or bad input), JavaScript semantics apply.",
      wrong: { language: "typescript", code: `function double(n: number) { return n * 2; }\n// \"I typed it, so it can never receive a string at runtime\"` },
      right: { language: "typescript", code: `function double(n: number) {\n  if (typeof n !== \"number\") throw new TypeError(\"n must be a number\"); // public API boundary\n  return n * 2;\n}` },
    },
    {
      title: "Using `any` to silence errors",
      explanation: "`any` turns off type checking for a value and everything it touches, spreading silently through your code. Prefer `unknown` (which forces a check) or a precise type.",
      wrong: { language: "typescript", code: `function getName(data: any) {\n  return data.profile.name; // no error, crashes if profile is missing\n}` },
      right: { language: "typescript", code: `function getName(data: { profile?: { name: string } }) {\n  return data.profile?.name ?? \"anonymous\";\n}` },
    },
  ],

  bestPractices: [
    "Start new projects with `strict: true`; loosening later is easy, tightening a large codebase is hard.",
    "Treat every boundary (network, storage, user input, env vars) as `unknown` and validate it at runtime.",
    "Let the editor's language service run continuously and fix red squiggles as you go instead of in a big batch.",
    "Run `tsc --noEmit` in CI even if your bundler strips types, so type errors block merges.",
    "Prefer precise types to `any`; if you must escape the type system, isolate it in one small, well-tested function.",
  ],

  interview: [
    {
      question: "What is the difference between TypeScript and JavaScript?",
      answer: "TypeScript is a superset of JavaScript that adds a static type system. Code is type-checked at compile time and the types are then erased, producing ordinary JavaScript. Runtime semantics are the same as JavaScript; TypeScript only changes what is caught before the code runs and improves tooling.",
      level: "beginner",
    },
    {
      question: "Does TypeScript perform type checks at runtime?",
      answer: "No. Types are erased during compilation, so there is no runtime representation of interfaces or type aliases. Runtime checks must be written in JavaScript (typeof, instanceof, `in`, schema validators). TypeScript understands those checks and narrows types accordingly.",
      level: "beginner",
    },
    {
      question: "What does it mean that TypeScript is structurally typed?",
      answer: "Compatibility is decided by the shape of types, not by their declared names. An object is assignable to a type if it has all the required members with compatible types. Two interfaces with identical members are interchangeable. To simulate nominal typing you use techniques such as branded types or classes with private fields.",
      level: "intermediate",
    },
    {
      question: "Why does tsc emit JavaScript even when there are type errors?",
      answer: "Type checking and emitting are independent phases. Emit only needs syntax, so tsc can still produce output; this supports gradual migration. Set `noEmitOnError: true` to block emit, and in practice gate builds with `tsc --noEmit` in CI.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "parse-port",
      title: "Validate a port number from a string",
      difficulty: "easy",
      language: "typescript",
      prompt: "Environment variables are always strings (or missing), whatever your types say. Write `parsePort(value: string | undefined): number | null` that returns the port as a number if `value` is a string of digits representing an integer from 1 to 65535, and `null` otherwise.",
      requirements: ["Return `null` for `undefined` or empty strings", "Accept only digits (no signs, decimals or spaces)", "Return `null` for 0 or values above 65535"],
      input: `parsePort("8080")`,
      expectedOutput: "8080",
      starter: `function parsePort(value: string | undefined): number | null {
  // Types are erased: you must check the actual string at runtime.
  return null;
}
`,
      hints: [
        "Handle `undefined` first, then check the format.",
        "A regular expression such as `/^\\d+$/` accepts only digits.",
        "After `Number(value)`, check the range `1 <= port <= 65535`.",
      ],
      tests: [
        { description: "valid port", call: `parsePort("8080")`, expected: 8080 },
        { description: "undefined", call: `parsePort(undefined)`, expected: null },
        { description: "not a number", call: `parsePort("http")`, expected: null },
        { description: "out of range", call: `parsePort("70000")`, expected: null },
        { description: "zero is invalid", call: `parsePort("0")`, expected: null, hidden: true },
        { description: "decimals are invalid", call: `parsePort("80.5")`, expected: null, hidden: true },
        { description: "upper bound", call: `parsePort("65535")`, expected: 65535, hidden: true },
      ],
      solution: `function parsePort(value: string | undefined): number | null {
  if (value === undefined || !/^\\d+$/.test(value)) return null;
  const port = Number(value);
  return port >= 1 && port <= 65535 ? port : null;
}`,
      explanation: "The signature tells callers the truth: input may be missing and the result may be `null`, so the compiler forces them to handle both. Inside, real runtime checks (regex and range) do the validation, because the type `string` says nothing about the string's content.",
    },
    {
      kind: "code",
      id: "is-point",
      title: "Check a shape at runtime",
      difficulty: "medium",
      language: "typescript",
      prompt: "Write `isPoint(value: unknown): boolean` that returns `true` only when `value` is a non-null object with numeric `x` and `y` properties (finite numbers). Extra properties are allowed, mirroring structural typing.",
      requirements: ["Reject `null`, primitives and arrays", "Require both `x` and `y` to be finite numbers", "Allow extra properties"],
      input: `isPoint({ x: 1, y: 2, label: "a" })`,
      expectedOutput: "true",
      starter: `function isPoint(value: unknown): boolean {
  return false;
}
`,
      hints: [
        "Start with `typeof value === \"object\" && value !== null`.",
        "Use `Array.isArray` to reject arrays.",
        "Use `Number.isFinite` on `(value as { x?: unknown }).x` and `.y`.",
      ],
      tests: [
        { description: "a plain point", call: `isPoint({ x: 1, y: 2 })`, expected: true },
        { description: "extra properties are fine", call: `isPoint({ x: 0, y: -3, label: "a" })`, expected: true },
        { description: "null", call: `isPoint(null)`, expected: false },
        { description: "string coordinates", call: `isPoint({ x: "1", y: 2 })`, expected: false },
        { description: "missing y", call: `isPoint({ x: 1 })`, expected: false, hidden: true },
        { description: "NaN is not finite", call: `isPoint({ x: NaN, y: 1 })`, expected: false, hidden: true },
        { description: "arrays are rejected", call: `isPoint([1, 2])`, expected: false, hidden: true },
      ],
      solution: `function isPoint(value: unknown): boolean {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const candidate = value as { x?: unknown; y?: unknown };
  return Number.isFinite(candidate.x) && Number.isFinite(candidate.y);
}`,
      explanation: "This is the runtime counterpart of the structural type `{ x: number; y: number }`. `Number.isFinite` returns false for non-numbers without coercion, so `\"1\"` and `NaN` are rejected. In the *Type guards* lesson you will turn this into `value is Point` so TypeScript narrows the type for callers.",
    },
    {
      kind: "self-check",
      id: "spot-the-errors",
      title: "Predict the compiler errors",
      difficulty: "easy",
      language: "typescript",
      prompt: `Without running anything, list every line \`tsc --strict\` would reject and why.

\`\`\`ts
interface Book { title: string; pages: number }

const b: Book = { title: "Dune", pages: "412" };
function pageCount(book: Book) { return book.pagez; }
pageCount({ title: "Emma" });
const n: number = pageCount(b) + 1;
\`\`\``,
      requirements: ["Name the line", "Describe the error in your own words", "Suggest a fix"],
      hints: ["Check each value against the property types in `Book`.", "Look closely at property names and at required properties."],
      checklist: [
        "Line 3: `pages: \"412\"`: TS2322, type 'string' is not assignable to type 'number' (fix: `pages: 412`)",
        "Line 4: `book.pagez`: TS2551, property 'pagez' does not exist on type 'Book'. Did you mean 'pages'?",
        "Line 5: TS2345, the argument is missing the required property 'pages'",
        "Line 6 is fine once line 4 is fixed, because `pageCount` then returns `number`",
      ],
      solution: `interface Book { title: string; pages: number }

const b: Book = { title: "Dune", pages: 412 };
function pageCount(book: Book) { return book.pages; }
pageCount({ title: "Emma", pages: 474 });
const n: number = pageCount(b) + 1;`,
      explanation: "Each error is caught before the code runs. In plain JavaScript the same file would run and produce `undefined + 1 = NaN` silently. Notice how the misspelling is reported with a suggestion: the checker knows every property of `Book`.",
    },
  ],

  quiz: [
    {
      id: "q-erasure",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What happens to an `interface` declaration when TypeScript compiles to JavaScript?",
      options: ["It becomes a JavaScript class", "It is removed completely", "It becomes a runtime validation function", "It becomes a frozen object"],
      answer: 1,
      optionNotes: ["Interfaces have no runtime representation; only classes produce code.", null, "TypeScript never generates validators from types.", "Only enums produce objects, and they are not frozen."],
      explanation: "Interfaces and type aliases are pure compile-time constructs. They are erased during emit, which is why you cannot check `x instanceof SomeInterface`.",
    },
    {
      id: "q-output-concat",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "This file compiles because of the `as any`. What does it print when run?",
      code: { language: "typescript", code: `function inc(n: number): number {\n  return n + 1;\n}\nconsole.log(inc("41" as any));` },
      options: ["42", "411", "TypeError", "NaN"],
      answer: 1,
      explanation: "Types are erased, so `inc` receives the string `\"41\"`. JavaScript's `+` with a string concatenates: `\"41\" + 1` is `\"411\"`. TypeScript adds no runtime checks.",
    },
    {
      id: "q-superset",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Every syntactically valid JavaScript file is also syntactically valid TypeScript.",
      answer: true,
      explanation: "TypeScript is a syntactic superset of JavaScript. Renaming a `.js` file to `.ts` always parses, although the checker may then report type errors.",
    },
    {
      id: "q-structural",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`function area(r: { width: number; height: number })` is called with `const box = { width: 2, height: 3, depth: 4 }` (a variable, not a literal). What does the compiler do?",
      options: ["Reports an error because of the extra `depth` property", "Accepts it, because `box` has the required shape", "Requires `box` to be declared with an interface first", "Accepts it but removes `depth` at runtime"],
      answer: 1,
      explanation: "TypeScript is structurally typed: `box` has `width` and `height` of type number, so it is assignable. Extra properties are only reported for **fresh object literals** passed directly (excess property checking), not for variables.",
    },
    {
      id: "q-boundaries",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which values should be treated as untrusted and validated at runtime even in a fully typed codebase? (Select all that apply)",
      options: ["The result of `JSON.parse`", "`process.env.PORT`", "A response body from `fetch`", "The return value of a typed internal helper that takes `number` and returns `number`"],
      answers: [0, 1, 2],
      explanation: "Anything crossing a boundary into the program can contain anything at runtime. Internal functions whose inputs are already checked by the compiler can be trusted, as long as no `any` or unsafe cast is involved.",
    },
    {
      id: "q-tsc-emits",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which compiler option stops `tsc` from writing JavaScript files when there are type errors?",
      accepted: ["noEmitOnError", "noemitonerror", "--noEmitOnError"],
      explanation: "`noEmitOnError: true` makes tsc skip emit if any error is reported. Without it, tsc emits JavaScript regardless of type errors.",
    },
  ],

  recap: [
    "TypeScript = JavaScript + a static type system; the runtime semantics are JavaScript's.",
    "`tsc` checks types and emits JavaScript as two independent jobs; types are erased in the output.",
    "Typing is structural: shape matters, not the declared name.",
    "Types do not validate external data; treat boundaries as `unknown` and check at runtime.",
    "Adoption can be gradual (`allowJs`, JSDoc + `@ts-check`), but new projects should start `strict`.",
  ],

  flashcards: [
    { id: "fc-superset", kind: "definition", front: "Why is TypeScript called a superset of JavaScript?", back: "All valid JavaScript syntax is valid TypeScript; TypeScript adds type syntax on top." },
    { id: "fc-erasure", kind: "concept", front: "What is type erasure?", back: "Removing all type annotations, interfaces and type aliases during compilation, so the emitted JavaScript has no runtime knowledge of types." },
    { id: "fc-structural", kind: "concept", front: "Structural vs nominal typing?", back: "Structural: compatibility by shape (TypeScript). Nominal: compatibility by declared name/inheritance (Java, C#)." },
    { id: "fc-boundary", kind: "mistake", front: "`const data: User = await res.json()`: what is wrong?", back: "Nothing is validated. `res.json()` returns `any`; the annotation is an unchecked promise to the compiler. Use `unknown` + runtime validation." },
    { id: "fc-tsserver", kind: "interview", front: "What powers TypeScript editor features?", back: "`tsserver`, the language service built on the same compiler: completions, diagnostics, rename, quick fixes." },
  ],

  references: [
    { label: "TypeScript Handbook: TypeScript for JavaScript programmers", url: "https://www.typescriptlang.org/docs/handbook/typescript-in-5-minutes.html" },
    { label: "TypeScript Handbook: The Basics", url: "https://www.typescriptlang.org/docs/handbook/2/basic-types.html" },
    { label: "TypeScript Handbook: Type compatibility", url: "https://www.typescriptlang.org/docs/handbook/type-compatibility.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Installation and configuration                                   */
/* -------------------------------------------------------------------------- */

const installationAndConfiguration: Lesson = {
  slug: "installation-and-configuration",
  title: "Installing TypeScript and Running Your First Project",
  level: "beginner",
  minutes: 30,
  summary: "Install the compiler per project, create a tsconfig.json, and choose between tsc, tsx, bundlers and Node.js type stripping.",
  objectives: [
    "Install TypeScript as a project dev dependency and run it with npx",
    "Create a tsconfig.json and understand its most important options",
    "Compile with tsc, watch for changes and type-check without emitting",
    "Choose between tsc, tsx, bundlers and Node.js native type stripping",
  ],
  keyConcepts: ["npm install -D typescript", "tsc", "tsconfig.json", "rootDir / outDir", "--noEmit", "--watch", "Type stripping", "erasableSyntaxOnly"],

  what: `Setting up TypeScript means three things: installing the **compiler** (\`typescript\` package, which provides the \`tsc\` command), describing the project in a **\`tsconfig.json\`** file, and choosing **how the code will run**: compiled to \`.js\` by \`tsc\`, bundled by a tool such as Vite or Next.js, or executed directly by a runtime that strips types (Node.js, Deno, Bun, \`tsx\`).

\`tsconfig.json\` marks the root of a TypeScript project. It lists which files belong to the project and which compiler options apply (target JavaScript version, module system, strictness, output folder and many more). Your editor reads the same file, so the errors you see while typing match what \`tsc\` reports.`,

  why: `Without a shared configuration, every developer and every tool would check the code differently: one editor might allow implicit \`any\`, CI might use a different TypeScript version, and the build might target a JavaScript version the production runtime does not support.

A pinned compiler version in \`package.json\` plus a committed \`tsconfig.json\` makes type checking **reproducible**: the same code produces the same errors on every machine and in CI. Choosing the right execution strategy also matters in production: type stripping gives fast startup during development, while \`tsc\` or a bundler gives you optimised, down-levelled output for deployment.`,

  how: `When you run \`npx tsc\` with no file arguments:

1. \`tsc\` searches the current directory (then parents) for \`tsconfig.json\`.
2. It collects the **root files** from \`include\` / \`files\` (minus \`exclude\`), then follows \`import\`s to find every file in the program, including type declarations from \`node_modules/@types\` and \`lib\` files such as \`lib.es2023.d.ts\` and \`lib.dom.d.ts\`.
3. It type-checks the whole program and prints diagnostics.
4. Unless \`noEmit\` is set, it writes \`.js\` files (and \`.d.ts\` / \`.map\` files if enabled) into \`outDir\`, mirroring the folder structure under \`rootDir\`.

Passing file names on the command line (\`tsc index.ts\`) **ignores tsconfig.json entirely** and uses defaults, a classic source of confusion.`,

  subtopics: [
    {
      title: "Installing the compiler",
      body: `Install TypeScript **per project** as a dev dependency so every contributor and CI use the same version:

\`\`\`bash
npm init -y
npm install --save-dev typescript @types/node
npx tsc --version      # e.g. Version 5.9.x
npx tsc --init         # creates tsconfig.json
\`\`\`

A global install (\`npm i -g typescript\`) is convenient for experiments but leads to version drift between machines. \`@types/node\` provides type declarations for Node.js APIs such as \`fs\` and \`process\`; browser APIs come from TypeScript's built-in \`lib.dom.d.ts\`.`,
    },
    {
      title: "The essential tsconfig.json options",
      body: `A modern Node.js project might start with:

| Option | Meaning |
|---|---|
| \`target\` | JavaScript version to emit (\`ES2022\`, \`ESNext\`). Newer syntax is down-levelled for older targets. |
| \`module\` / \`moduleResolution\` | Module system and how imports are resolved: \`NodeNext\` for Node.js, \`Preserve\` or \`Bundler\` for bundlers. |
| \`rootDir\` / \`outDir\` | Where sources live and where emitted JavaScript goes. |
| \`strict\` | Enables the whole family of strict checks. Always \`true\` for new code. |
| \`lib\` | Which built-in API declarations exist (\`ES2023\`, \`DOM\`). |
| \`noEmit\` | Only type-check; another tool produces the JavaScript. |
| \`skipLibCheck\` | Skip checking \`.d.ts\` files in dependencies (faster, widely used). |

Since TypeScript 5.9, \`tsc --init\` generates a short, modern config instead of a huge commented file. All options are covered in depth in the *tsconfig and strict mode* lesson.`,
      code: {
        language: "json",
        filename: "tsconfig.json",
        code: `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "rootDir": "src",
    "outDir": "dist",
    "strict": true,
    "skipLibCheck": true,
    "sourceMap": true
  },
  "include": ["src"]
}`,
      },
    },
    {
      title: "Ways to run TypeScript",
      body: `| Approach | Type checks? | Typical use |
|---|---|---|
| \`tsc\` then \`node dist/index.js\` | Yes | Libraries, Node services, anything needing \`.d.ts\` output |
| \`tsc --watch\` | Yes, incrementally | Long-running development builds |
| \`npx tsx src/index.ts\` | No (esbuild strips types) | Scripts and dev servers with fast restarts |
| \`node src/index.ts\` (Node.js 22.18+ / 23.6+, default in Node 24) | No (type stripping) | Scripts and services that use only erasable syntax |
| Vite, Next.js, esbuild, SWC | No | Frontend apps; run \`tsc --noEmit\` separately |

Node.js's built-in **type stripping** replaces type annotations with whitespace and runs the file. It supports only **erasable** syntax: \`enum\`, \`namespace\` with runtime code and constructor parameter properties need the \`--experimental-transform-types\` flag. TypeScript 5.8 added the \`erasableSyntaxOnly\` option, which reports those constructs so your code stays compatible with type stripping.`,
      code: {
        language: "bash",
        code: `# compile once and run the output
npx tsc && node dist/index.js

# type-check only (CI), no files written
npx tsc --noEmit

# run directly, types stripped (Node.js 24)
node src/index.ts`,
      },
    },
    {
      title: "Editor integration",
      body: `VS Code ships with TypeScript support built in. By default it uses its bundled TypeScript version; run **TypeScript: Select TypeScript Version → Use Workspace Version** so the editor uses the version in your \`node_modules\`, matching CI. Errors in the editor come from \`tsserver\` reading the nearest \`tsconfig.json\`: a file not included by any tsconfig is checked with default options, which explains "it errors in CI but not in my editor" puzzles.`,
    },
  ],

  syntax: {
    body: "The everyday `tsc` commands. All of them read `tsconfig.json` from the current directory unless you pass files or `-p <path>`.",
    code: {
      language: "bash",
      code: `npx tsc                 # type-check and emit using tsconfig.json
npx tsc --noEmit        # type-check only
npx tsc --watch         # recompile on change
npx tsc -p tsconfig.build.json   # use a specific config
npx tsc --showConfig    # print the fully resolved configuration
npx tsc --listFiles     # list every file included in the program`,
    },
  },

  examples: [
    {
      id: "first-program",
      title: "A first TypeScript program",
      level: "basic",
      language: "typescript",
      runnable: true,
      filename: "src/index.ts",
      code: `type Task = { title: string; done: boolean };

const tasks: Task[] = [
  { title: "Install TypeScript", done: true },
  { title: "Create tsconfig.json", done: true },
  { title: "Write code", done: false },
];

const remaining = tasks.filter((task) => !task.done);
console.log("Remaining tasks: " + remaining.length);
for (const task of remaining) {
  console.log("- " + task.title);
}`,
      expectedOutput: `Remaining tasks: 1
- Write code`,
      explanation: "Running `npx tsc` turns this into `dist/index.js` with the `type Task` line and the `: Task[]` annotation removed. Everything else is unchanged JavaScript, which is why the output is identical whether you compile with tsc, run it with `tsx`, or use Node's type stripping.",
    },
    {
      id: "emit-comparison",
      title: "What tsc emits for erasable vs non-erasable syntax",
      level: "intermediate",
      language: "typescript",
      code: `// ---------- src/shapes.ts ----------
export interface Size { width: number; height: number }   // erased
export type Unit = "px" | "rem";                           // erased

export function area(size: Size): number {                 // annotations erased
  return size.width * size.height;
}

export enum Direction { Up, Down }                         // NOT erasable: emits an object

export class Box {
  constructor(private size: Size) {}                       // NOT erasable: emits this.size = size
}

// ---------- dist/shapes.js (target ES2022, module NodeNext) ----------
export function area(size) {
  return size.width * size.height;
}
export var Direction;
(function (Direction) {
  Direction[Direction["Up"] = 0] = "Up";
  Direction[Direction["Down"] = 1] = "Down";
})(Direction || (Direction = {}));
export class Box {
  size;
  constructor(size) {
    this.size = size;
  }
}`,
      explanation: "Interfaces, type aliases and annotations vanish. `enum` and constructor parameter properties produce real JavaScript, so a pure type-stripper (Node.js without `--experimental-transform-types`) refuses them with `ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX`. With `\"erasableSyntaxOnly\": true` (TypeScript 5.8+), tsc reports these lines as errors (TS1294) so you catch them in the editor.",
    },
    {
      id: "enum-emit-runtime",
      title: "Seeing generated code at runtime",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `enum Direction {
  Up,
  Down,
}

class Box {
  constructor(private width: number, public height: number) {}
  area() {
    return this.width * this.height;
  }
}

// Enums and parameter properties are real JavaScript after compilation:
console.log(Direction);
console.log(new Box(2, 3));
console.log(new Box(2, 3).area());`,
      expectedOutput: `{ '0': 'Up', '1': 'Down', Up: 0, Down: 1 }
Box { width: 2, height: 3 }
6`,
      explanation: "Unlike interfaces, `enum Direction` compiles to an object with a reverse mapping (number to name). Parameter properties become assignments in the constructor; note that `private width` is still a normal, visible property at runtime: `private` is a compile-time check only.",
    },
    {
      id: "project-scripts",
      title: "Real-world: package.json scripts for a Node.js service",
      level: "real-world",
      language: "json",
      filename: "package.json",
      code: `{
  "name": "orders-service",
  "type": "module",
  "scripts": {
    "dev": "node --watch src/index.ts",
    "typecheck": "tsc --noEmit",
    "build": "tsc -p tsconfig.build.json",
    "start": "node dist/index.js",
    "test": "node --test"
  },
  "devDependencies": {
    "@types/node": "^24.0.0",
    "typescript": "~5.9.0"
  }
}`,
      explanation: "Development uses Node.js 24's built-in type stripping with `--watch` for instant restarts. Type errors are caught by `npm run typecheck` (in the editor and CI). Production runs compiled JavaScript from `dist`, which starts faster and does not depend on runtime type stripping. Pinning TypeScript with `~` accepts patch releases only, because minor TypeScript versions can introduce new type errors.",
    },
  ],

  internals: `### How tsc finds and checks files

- **Program construction.** Starting from the root files, the compiler resolves every \`import\` using the configured \`moduleResolution\` strategy, reading \`package.json\` \`exports\`/\`types\` fields and \`node_modules/@types\`. It also loads the default \`lib\` files chosen by \`target\` and \`lib\`.
- **Incremental builds.** With \`incremental: true\` (implied by \`composite\`), tsc writes a \`.tsbuildinfo\` file containing file hashes and the dependency graph, so the next run re-checks only files affected by a change. \`--watch\` keeps the program in memory and does the same continuously.
- **Project references.** Large repositories split code into multiple tsconfig projects (\`references\` + \`composite\`) and build them with \`tsc --build\`, so each package is checked once and consumed through its \`.d.ts\` output.

### How type stripping works

Node.js uses **Amaro** (a wrapper around SWC's WebAssembly build) to replace type syntax with whitespace. Keeping positions identical means stack traces and line numbers stay correct without source maps. Because each file is processed alone, the stripper cannot know whether an imported name is a type or a value, so type-only imports must be written \`import type { User } from "./user.ts"\` (enforced by \`verbatimModuleSyntax\`), and imports must use the real \`.ts\` extension (allowed by \`allowImportingTsExtensions\` / \`rewriteRelativeImportExtensions\`).`,

  mistakes: [
    {
      title: "Passing a file name to tsc and wondering why tsconfig is ignored",
      explanation: "`tsc src/index.ts` compiles just that file with default options and ignores `tsconfig.json`. Run `tsc` (or `tsc -p .`) without file arguments to use the config.",
      wrong: { language: "bash", code: `npx tsc src/index.ts   # strict: true and outDir are silently ignored` },
      right: { language: "bash", code: `npx tsc               # uses ./tsconfig.json\nnpx tsc -p tsconfig.build.json` },
    },
    {
      title: "Assuming a bundler or tsx type-checks your code",
      explanation: "Vite, esbuild, SWC, tsx, Bun and Node's type stripping all remove types without checking them. A project can build and run with hundreds of type errors. Add `tsc --noEmit` to CI and your pre-commit or pre-push routine.",
      wrong: { language: "json", code: `{ "scripts": { "build": "vite build" } }` },
      right: { language: "json", code: `{ "scripts": { "typecheck": "tsc --noEmit", "build": "npm run typecheck && vite build" } }` },
    },
    {
      title: "Installing TypeScript only globally",
      explanation: "Different machines end up with different compiler versions and therefore different errors. Install it as a dev dependency and call it through `npx` or npm scripts.",
    },
    {
      title: "Committing compiled output next to sources",
      explanation: "Emitting `.js` files beside `.ts` files (no `outDir`) clutters the repository and leads to stale JavaScript being imported. Set `outDir` and ignore it in `.gitignore`.",
    },
  ],

  bestPractices: [
    "Pin `typescript` as a dev dependency (`~5.9.0` style) and upgrade deliberately; read the release notes for new errors.",
    "Commit `tsconfig.json`, start from `strict: true`, and keep emitted output in an ignored `outDir`.",
    "Separate type checking from building: `tsc --noEmit` in CI, a fast stripper or bundler for running and bundling.",
    "If you run `.ts` files directly in Node.js, enable `erasableSyntaxOnly` and `verbatimModuleSyntax` so the compiler enforces what type stripping supports.",
    "Use `tsc --showConfig` and `--listFiles` to debug which options and files are actually in effect.",
  ],

  interview: [
    {
      question: "Why install TypeScript locally instead of globally?",
      answer: "So the compiler version is recorded in package.json and the lockfile. Every developer, editor (via workspace version) and CI run then produce identical diagnostics. New TypeScript versions regularly add stricter checks, so unpinned versions cause \"works on my machine\" type errors.",
      level: "beginner",
    },
    {
      question: "What is the difference between tsc and tools like esbuild, SWC or Node.js type stripping?",
      answer: "tsc performs whole-program type checking and emit. esbuild, SWC, Babel and Node's stripping transpile each file independently, removing types without checking them. They are much faster, so projects commonly use them for builds and dev servers and run `tsc --noEmit` separately for type safety. Per-file transpilers cannot handle features that need type information across files, which is why `isolatedModules` exists.",
      level: "intermediate",
    },
    {
      question: "What does `erasableSyntaxOnly` do and when would you enable it?",
      answer: "Added in TypeScript 5.8, it reports TypeScript-only constructs that generate runtime code: enums, namespaces with values, parameter properties and `import x = require()`. Enable it when code is executed by a pure type-stripper, such as Node.js native TypeScript support, so the code is guaranteed to run after types are removed.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "write-tsconfig",
      title: "Write a tsconfig for a Node.js 24 service",
      difficulty: "easy",
      language: "json",
      prompt: "Write a `tsconfig.json` for a Node.js 24 ESM service whose sources live in `src/` and whose compiled output must go to `dist/`. The code will also be run directly with `node src/index.ts` during development, so the compiler must flag syntax that type stripping cannot handle.",
      requirements: ["Strict type checking", "Node-style ESM resolution", "Output in dist with source maps", "Flag non-erasable syntax"],
      hints: ["Think about `module`, `moduleResolution`, `rootDir` and `outDir` first.", "TypeScript 5.8 added an option that rejects enums and parameter properties.", "Type-only imports must be explicit for per-file stripping: look at `verbatimModuleSyntax`."],
      checklist: [
        "`\"strict\": true` is set",
        "`module` and `moduleResolution` are both `NodeNext`",
        "`rootDir: \"src\"`, `outDir: \"dist\"` and `sourceMap: true`",
        "`erasableSyntaxOnly: true` and `verbatimModuleSyntax: true` are set",
        "`include` is limited to `src`",
      ],
      solution: `{
  "compilerOptions": {
    "target": "ES2024",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "rootDir": "src",
    "outDir": "dist",
    "sourceMap": true,
    "strict": true,
    "skipLibCheck": true,
    "erasableSyntaxOnly": true,
    "verbatimModuleSyntax": true,
    "rewriteRelativeImportExtensions": true
  },
  "include": ["src"]
}`,
      explanation: "`NodeNext` makes TypeScript resolve imports exactly like Node.js does (respecting `\"type\": \"module\"` and `exports`). `erasableSyntaxOnly` and `verbatimModuleSyntax` guarantee each file still runs after its types are stripped. `rewriteRelativeImportExtensions` (TypeScript 5.7+) lets you write `./db.ts` in imports and have tsc rewrite them to `./db.js` in `dist`.",
    },
    {
      kind: "code",
      id: "load-config",
      title: "Load typed configuration from environment variables",
      difficulty: "medium",
      language: "typescript",
      prompt: `Write \`loadConfig(env: Record<string, string | undefined>)\` returning an object of type \`{ port: number; dbUrl: string; debug: boolean }\`.

- \`PORT\` is optional and defaults to \`3000\`; if present it must be digits only, otherwise throw \`Error("Invalid PORT")\`.
- \`DATABASE_URL\` is required; if missing or empty throw \`Error("Missing DATABASE_URL")\`.
- \`DEBUG\` is \`true\` only when it equals \`"true"\` or \`"1"\`.`,
      requirements: ["Return a fully typed config object", "Apply the default port", "Throw the exact error messages"],
      input: `loadConfig({ DATABASE_URL: "postgres://localhost/app" })`,
      expectedOutput: "{ port: 3000, dbUrl: 'postgres://localhost/app', debug: false }",
      starter: `interface Config {
  port: number;
  dbUrl: string;
  debug: boolean;
}

function loadConfig(env: Record<string, string | undefined>): Config {
  // Validate and convert each variable.
  return { port: 0, dbUrl: "", debug: false };
}
`,
      hints: [
        "Read each variable once: `const rawPort = env.PORT;`.",
        "Use `/^\\d+$/` to validate the port before calling `Number`.",
        "`[\"true\", \"1\"].includes(env.DEBUG ?? \"\")` gives a boolean.",
      ],
      tests: [
        { description: "defaults", call: `loadConfig({ DATABASE_URL: "postgres://localhost/app" })`, expected: { port: 3000, dbUrl: "postgres://localhost/app", debug: false } },
        { description: "all values set", call: `loadConfig({ PORT: "8080", DATABASE_URL: "db", DEBUG: "1" })`, expected: { port: 8080, dbUrl: "db", debug: true } },
        { description: "missing database url throws", call: `(() => { try { loadConfig({}); return "no error"; } catch (e) { return e.message; } })()`, expected: "Missing DATABASE_URL" },
        { description: "invalid port throws", call: `(() => { try { loadConfig({ PORT: "abc", DATABASE_URL: "db" }); return "no error"; } catch (e) { return e.message; } })()`, expected: "Invalid PORT", hidden: true },
        { description: "DEBUG=false is false", call: `loadConfig({ DATABASE_URL: "db", DEBUG: "false" }).debug`, expected: false, hidden: true },
      ],
      solution: `interface Config {
  port: number;
  dbUrl: string;
  debug: boolean;
}

function loadConfig(env: Record<string, string | undefined>): Config {
  const rawPort = env.PORT;
  if (rawPort !== undefined && !/^\\d+$/.test(rawPort)) {
    throw new Error("Invalid PORT");
  }
  const dbUrl = env.DATABASE_URL;
  if (!dbUrl) {
    throw new Error("Missing DATABASE_URL");
  }
  return {
    port: rawPort === undefined ? 3000 : Number(rawPort),
    dbUrl,
    debug: ["true", "1"].includes(env.DEBUG ?? ""),
  };
}`,
      explanation: "`process.env` is typed as `Record<string, string | undefined>` in `@types/node`, which is honest: every variable may be missing and is always a string. Converting it once, at startup, into a precise `Config` means the rest of the application works with `number` and `boolean` values the compiler can trust. After `if (!dbUrl) throw`, TypeScript narrows `dbUrl` to `string`.",
    },
  ],

  quiz: [
    {
      id: "q-tsc-file-arg",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Your tsconfig.json has `strict: true` and `outDir: \"dist\"`. You run `npx tsc src/index.ts` and the JavaScript appears next to the source with no strict errors. Why?",
      options: ["strict mode only works with --watch", "Passing file names makes tsc ignore tsconfig.json", "outDir requires rootDir to be set", "npx uses a global TypeScript"],
      answer: 1,
      explanation: "When files are given on the command line, tsc uses default options and does not read tsconfig.json. Run `npx tsc` or `npx tsc -p .` instead.",
    },
    {
      id: "q-strip-checks",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Running `node src/index.ts` on Node.js 24 reports type errors before executing the file.",
      answer: false,
      explanation: "Node.js type stripping removes types without checking them. Use `tsc --noEmit` (or your editor) for type errors.",
    },
    {
      id: "q-non-erasable",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which constructs are **not** erasable and are rejected by `erasableSyntaxOnly`? (Select all that apply)",
      options: ["`enum Color { Red }`", "`constructor(private id: number) {}`", "`interface User { id: number }`", "`type Id = string | number`", "`namespace Utils { export const x = 1 }`"],
      answers: [0, 1, 4],
      explanation: "Enums, parameter properties and namespaces with runtime values produce JavaScript, so they cannot simply be deleted. Interfaces and type aliases are erased completely.",
    },
    {
      id: "q-noemit",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the CI command that type-checks a project without writing any files: `npx tsc --______`",
      accepted: ["noEmit", "noemit"],
      explanation: "`--noEmit` runs the full type check and skips output, perfect for CI when another tool builds the code.",
    },
    {
      id: "q-types-node",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "In a new project, `import { readFile } from \"node:fs/promises\"` is reported as `Cannot find module 'node:fs/promises'`. What is the most likely fix?",
      options: ["Install `@types/node` as a dev dependency", "Set `target` to ESNext", "Rename the file to .mts", "Add `allowJs: true`"],
      answer: 0,
      explanation: "Node.js API declarations are not built into TypeScript; they come from the `@types/node` package. Browser APIs come from the built-in DOM lib.",
    },
  ],

  recap: [
    "Install `typescript` (and `@types/node` for Node projects) as dev dependencies; run it with `npx tsc`.",
    "`tsconfig.json` defines the project: files, target, module system, strictness, output folders.",
    "`tsc` with file arguments ignores tsconfig.json.",
    "Most fast tools (tsx, esbuild, Vite, Node.js type stripping) remove types without checking: keep `tsc --noEmit` in CI.",
    "Node.js 24 runs `.ts` directly for erasable syntax; `erasableSyntaxOnly` keeps your code compatible.",
  ],

  flashcards: [
    { id: "fc-init", kind: "syntax", front: "Create a tsconfig.json", back: "`npx tsc --init`" },
    { id: "fc-noemit", kind: "syntax", front: "Type-check without writing files", back: "`npx tsc --noEmit`" },
    { id: "fc-strip", kind: "concept", front: "What is type stripping?", back: "Removing type syntax (often replacing it with whitespace) without type checking, so the file can run as JavaScript. Used by Node.js, tsx, esbuild, SWC." },
    { id: "fc-erasable", kind: "definition", front: "`erasableSyntaxOnly` (TS 5.8)", back: "Errors on enums, parameter properties, runtime namespaces and `import =`: syntax that type stripping cannot remove." },
    { id: "fc-file-arg", kind: "mistake", front: "Why did `tsc index.ts` ignore my config?", back: "File arguments make tsc skip tsconfig.json. Run `tsc` or `tsc -p <config>`." },
  ],

  references: [
    { label: "TypeScript: Download and install", url: "https://www.typescriptlang.org/download/" },
    { label: "TypeScript: What is a tsconfig.json", url: "https://www.typescriptlang.org/docs/handbook/tsconfig-json.html" },
    { label: "Node.js: Running TypeScript natively", url: "https://nodejs.org/api/typescript.html" },
    { label: "TypeScript 5.8 release notes: erasableSyntaxOnly", url: "https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-8.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const gettingStarted: Module = {
  slug: "getting-started",
  title: "Getting Started with TypeScript",
  level: "beginner",
  introduction: "This module explains what TypeScript is, how it differs from JavaScript, and why its types vanish before your code runs. You will then install the compiler, create a `tsconfig.json`, and learn the different ways TypeScript code is executed in real projects: compiled by `tsc`, bundled, or run directly with type stripping.",
  objectives: [
    "Explain what TypeScript adds to JavaScript and what stays the same",
    "Describe type checking, emit and type erasure",
    "Set up a TypeScript project with a committed tsconfig.json",
    "Choose an appropriate way to run and type-check TypeScript code",
  ],
  lessons: [introductionToTypeScript, installationAndConfiguration],
  quiz: [
    {
      id: "m1-runtime-types",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which statement about TypeScript types at runtime is correct?",
      options: ["They are converted to runtime checks", "They are erased; runtime behaviour is plain JavaScript", "They make the engine run faster", "They are stored as metadata on every object"],
      answer: 1,
      explanation: "TypeScript types exist only during compilation. The emitted JavaScript has no type information, and runtime semantics are exactly JavaScript's.",
    },
    {
      id: "m1-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print when executed?",
      code: { language: "typescript", code: `enum Level { Low, High }\ninterface Cfg { level: Level }\nconst cfg: Cfg = { level: Level.High };\nconsole.log(cfg.level, Level[cfg.level]);` },
      options: ["High High", "1 High", "1 undefined", "Nothing: interfaces cannot be used at runtime"],
      answer: 1,
      explanation: "Numeric enums start at 0, so `Level.High` is `1`. Enums compile to objects with a reverse mapping, so `Level[1]` is `\"High\"`. The interface is erased but only used as an annotation, so the code runs fine.",
    },
    {
      id: "m1-ci",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A Vite project builds successfully in CI, but colleagues see type errors in their editors. What should you add to the pipeline?",
      options: ["`vite build --strict`", "`tsc --noEmit`", "`node --check`", "Nothing: Vite already type-checks"],
      answer: 1,
      explanation: "Vite (esbuild) strips types without checking them. `tsc --noEmit` performs the full type check and fails the build on errors.",
    },
    {
      id: "m1-structural",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In TypeScript, an object can be passed where an interface is expected even if it was never declared with that interface, as long as it has the required properties.",
      answer: true,
      explanation: "TypeScript uses structural typing: compatibility depends on shape, not on declared names.",
    },
    {
      id: "m1-boundary",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`const order: Order = await res.json(); order.items.map(...)` crashes in production with \"Cannot read properties of undefined\". The code type-checks. What is the root cause?",
      options: ["A TypeScript compiler bug", "`res.json()` returns `any`, so the annotation was never verified against the real payload", "`map` is not typed for arrays", "Strict mode was enabled"],
      answer: 1,
      explanation: "Annotations do not validate data. The API returned a different shape, and nothing checked it. Validate external data (type as `unknown`, then check or use a schema validator).",
    },
  ],
  assignment: {
    title: "Convert a small JavaScript CLI to TypeScript",
    brief: "Take a small Node.js script (for example one that reads a JSON file of todos and prints the unfinished ones) and convert it into a TypeScript project that type-checks in strict mode, runs directly with Node.js during development, and compiles to `dist/` for production.",
    requirements: [
      "Install `typescript` and `@types/node` as dev dependencies and create a tsconfig.json with `strict: true`",
      "Rename the script to `src/index.ts` and add types for the todo data",
      "Parse the JSON file into `unknown` and validate it before use",
      "Add `typecheck`, `build`, `dev` and `start` npm scripts",
    ],
    acceptanceCriteria: [
      "`npm run typecheck` exits with code 0",
      "`npm run dev` runs the script with Node.js type stripping",
      "`npm run build && npm start` runs the compiled JavaScript from dist/",
      "A malformed JSON entry produces a clear error message instead of a crash deep inside the code",
    ],
    stretchGoals: ["Enable `erasableSyntaxOnly` and `verbatimModuleSyntax` and fix any reported issues", "Add a GitHub Actions step that runs the type check on every push"],
  },
  summary: [
    "TypeScript adds static types to JavaScript; types are checked at compile time and erased in the output.",
    "Typing is structural, and external data must still be validated at runtime.",
    "A local compiler version and a committed tsconfig.json make type checking reproducible.",
    "Type stripping (Node.js, tsx, bundlers) runs code fast but does not check types; `tsc --noEmit` does.",
  ],
};

export default gettingStarted;
