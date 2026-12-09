import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Modules and declaration files                                    */
/* -------------------------------------------------------------------------- */

const modulesAndDeclarationFiles: Lesson = {
  slug: "modules-and-declaration-files",
  title: "Modules, Module Resolution and Declaration Files",
  level: "intermediate",
  minutes: 40,
  summary: "How TypeScript understands ES modules and CommonJS, how it finds imported files and their types, and how .d.ts files describe JavaScript to the compiler.",
  objectives: [
    "Use ES module syntax in TypeScript, including type-only imports and exports",
    "Explain CommonJS/ESM interop and what `esModuleInterop` emits",
    "Choose between `NodeNext` and `Bundler` module resolution and configure package `exports` with types",
    "Write `.d.ts` files, ambient module declarations, and global or module augmentations",
  ],
  keyConcepts: ["ES modules", "import type / export type", "verbatimModuleSyntax", "esModuleInterop", ".mts / .cts", "moduleResolution", "package.json exports", ".d.ts", "declare", "Ambient modules", "Module augmentation", "DefinitelyTyped"],

  what: `Every TypeScript file that contains a top-level \`import\` or \`export\` is a **module**: its declarations are private unless exported, exactly like an ES module in JavaScript. A file without them is a **script** whose top-level declarations live in the global scope.

Modules in TypeScript involve two separate questions:

1. **What JavaScript is emitted?** ES module syntax (\`import\`/\`export\`) or CommonJS (\`require\`/\`module.exports\`), controlled by the \`module\` option and, for Node.js, by \`package.json\` \`"type"\` and the \`.mts\`/\`.cts\` extensions.
2. **How are imports resolved to types?** \`moduleResolution\` decides how \`"./db"\` or \`"zod"\` is turned into a file the checker can read: a \`.ts\` source, or a **declaration file** (\`.d.ts\`).

A **declaration file** contains only types: signatures of functions, classes, variables and modules, with no implementations. It is how TypeScript describes JavaScript that it did not compile: npm packages, the DOM, Node.js APIs, or globals injected by a script tag.`,

  why: `Almost every real project mixes code from many sources: your own TypeScript, compiled packages shipping \`.d.ts\` files, untyped legacy JavaScript, CommonJS packages consumed from ESM, and globals defined by the environment. If the compiler resolves an import differently from the runtime, you get the worst failure mode: **code that type-checks but crashes on start** with \`ERR_MODULE_NOT_FOUND\` or \`x is not a function\`.

Understanding modules and declarations lets you:

- Configure resolution so that "compiles" really means "the import will work at runtime".
- Consume untyped libraries safely by writing a small \`.d.ts\` instead of falling back to \`any\`.
- Extend third-party types (add \`user\` to Express's \`Request\`, add a property to \`Window\`) without forking them.
- Publish libraries whose types work for both ESM and CommonJS consumers.`,

  how: `When the checker sees \`import { connect } from "./db.js"\`, it asks the **module resolver**:

1. **Relative imports** (\`./\`, \`../\`) are resolved against the importing file. Under \`NodeNext\`, ESM imports must include the extension of the *emitted* file (\`./db.js\`), and TypeScript maps it back to \`db.ts\` (or \`db.d.ts\`). Under \`Bundler\`, extensionless imports are allowed, as bundlers allow them.
2. **Bare specifiers** (\`"zod"\`, \`"@nestjs/core"\`) are looked up in \`node_modules\`. TypeScript reads the package's \`package.json\`: the \`exports\` map (with \`types\`, \`import\` and \`require\` conditions) under \`NodeNext\`/\`Bundler\`, falling back to \`types\`/\`typings\` and \`main\`. If the package has no types, TypeScript looks for \`node_modules/@types/<name>\`.
3. If nothing is found, you get **TS2307** (cannot find module) or, for a JavaScript package without types, **TS7016** (\`implicitly has an 'any' type\`) under \`noImplicitAny\`.

Declarations from \`.d.ts\` files are merged into the program like any other source, but they produce **no output**: they are compile-time facts the checker trusts without verification.`,

  subtopics: [
    {
      title: "ES modules in TypeScript and type-only imports",
      body: `TypeScript uses standard ES module syntax. Because types are erased, an import that only brings in types disappears from the output. Mark such imports explicitly with \`import type\` (or an inline \`type\` modifier) so every tool knows they can be removed without looking at the other file:

\`\`\`ts
import type { User } from "./user.js";          // erased completely
import { createUser, type Role } from "./user.js"; // createUser kept, Role erased
export type { Order } from "./order.js";          // re-export a type only
\`\`\`

With **\`verbatimModuleSyntax: true\`** (TypeScript 5.0+) the rule is simple and predictable: imports *without* \`type\` are always kept in the output, imports *with* \`type\` are always dropped. Importing a type without the modifier is an error: \`TS1484: 'User' is a type and must be imported using a type-only import when 'verbatimModuleSyntax' is enabled.\` This replaces the older \`importsNotUsedAsValues\` and \`preserveValueImports\` flags and is what per-file transpilers (esbuild, SWC, Node.js type stripping) need.`,
    },
    {
      title: "CommonJS vs ESM interop and esModuleInterop",
      body: `CommonJS modules export a single \`module.exports\` value; ES modules have named exports and an optional \`default\`. Importing CommonJS from ESM therefore needs a convention for what \`default\` means.

Historically TypeScript compiled \`import express from "express"\` to \`require("express").default\`, which is \`undefined\` for a CommonJS package. **\`esModuleInterop: true\`** fixes this by emitting helpers (\`__importDefault\`, \`__importStar\`) that wrap a CommonJS export as \`{ default: module.exports }\` unless the module is marked \`__esModule\` (i.e. was itself compiled from ESM). It also enables \`allowSyntheticDefaultImports\`, the type-level half of the same convention. Every modern config should enable it; \`module: "NodeNext"\` implies it.

In Node.js, the module format of each file is decided by the runtime: \`.mjs\`/\`.mts\` are always ESM, \`.cjs\`/\`.cts\` always CommonJS, and \`.js\`/\`.ts\` follow the nearest \`package.json\` \`"type"\` field. \`module: "NodeNext"\` makes TypeScript apply exactly the same rules per file. Since Node.js 22.12 (and in Node 24) CommonJS can \`require()\` synchronous ES modules, which TypeScript 5.8 models under \`module: "node20"\`/\`"nodenext"\`.`,
    },
    {
      title: "moduleResolution: NodeNext vs Bundler",
      body: `| | \`NodeNext\` (or \`Node16\`) | \`Bundler\` |
|---|---|---|
| Use when | Code runs in Node.js without a bundler (servers, CLIs, libraries) | Code is bundled (Vite, webpack, Next.js, esbuild) |
| Relative ESM imports | Must include the extension: \`./db.js\` | Extension optional: \`./db\` |
| Directory imports (\`./utils\` → \`utils/index.ts\`) | Not allowed in ESM | Allowed |
| \`package.json\` \`exports\` | Respected with \`import\`/\`require\` conditions | Respected with the \`import\` condition |
| Pairs with | \`module: "NodeNext"\` | \`module: "ESNext"\` or \`"Preserve"\` |

The old \`moduleResolution: "node"\` (now called \`node10\`) ignores \`exports\` and is deprecated for new projects: it can resolve files that Node.js itself refuses to load.`,
      code: {
        language: "text",
        code: `// with moduleResolution: NodeNext in an ESM package:
import { db } from "./db";
// error TS2835: Relative import paths need explicit file extensions in ECMAScript
// imports when '--moduleResolution' is 'node16' or 'nodenext'. Did you mean './db.js'?`,
      },
    },
    {
      title: "Publishing types: package.json exports with the types condition",
      body: `A library tells TypeScript where its declarations are through the \`types\` condition inside \`exports\`. The \`types\` condition must come **first**, because conditions are matched in order:

\`\`\`json
{
  "name": "@acme/money",
  "type": "module",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js",
      "require": "./dist/index.cjs"
    }
  },
  "files": ["dist"]
}
\`\`\`

The \`.d.ts\` files are produced by \`tsc\` with **\`declaration: true\`** (plus \`declarationMap: true\` so "Go to definition" jumps to the original \`.ts\` source). Tools such as \`@arethetypeswrong/cli\` check that a package's types resolve correctly under every resolution mode. For a dual ESM/CJS package, each format should have its own declaration file (\`index.d.ts\` and \`index.d.cts\`).`,
    },
    {
      title: "Declaration files, declare and ambient modules",
      body: `A \`.d.ts\` file uses the \`declare\` keyword to state that something exists at runtime without implementing it:

\`\`\`ts
// globals.d.ts: a value injected by the build tool or a <script> tag
declare const __APP_VERSION__: string;

// legacy-slugify.d.ts: types for an untyped JavaScript package
declare module "legacy-slugify" {
  export interface Options { separator?: string; lower?: boolean }
  export default function slugify(input: string, options?: Options): string;
}

// assets.d.ts: let the bundler handle non-JS imports
declare module "*.svg" {
  const url: string;
  export default url;
}
\`\`\`

\`declare module "name" { ... }\` is an **ambient module declaration**: it describes a module by name. A *shorthand* \`declare module "legacy-slugify";\` with no body types every import from it as \`any\`, a quick but unsafe escape hatch. Most popular untyped packages already have community types on **DefinitelyTyped**, installed as \`@types/<package>\` (scoped packages become \`@types/scope__name\`). TypeScript automatically includes every package in \`node_modules/@types\` unless you restrict them with the \`types\` compiler option.`,
    },
    {
      title: "Augmentation: extending global and third-party types",
      body: `Interfaces with the same name **merge** (declaration merging). This lets you add members to types you do not own:

- **Global augmentation**: inside a module, \`declare global { interface Window { analytics: Analytics } }\` adds to the global \`Window\` interface.
- **Module augmentation**: \`declare module "express-serve-static-core" { interface Request { user?: AuthUser } }\` adds a property to Express's \`Request\` type. The file must itself be a module (contain an \`import\` or \`export {}\`), otherwise \`declare module\` would *replace* the module declaration instead of augmenting it.

Augmentation only changes types. You must still put the value there at runtime (for example, in an authentication middleware), or the type is a lie.`,
      code: {
        language: "typescript",
        filename: "src/types/express.d.ts",
        code: `import type { AuthUser } from "../auth/user.js";

declare module "express-serve-static-core" {
  interface Request {
    user?: AuthUser; // set by authMiddleware
  }
}

export {}; // keep this file a module so the block augments instead of replacing`,
      },
    },
    {
      title: "Namespaces: legacy internal modules",
      body: `Before ES modules existed, TypeScript offered \`namespace\` (originally "internal modules") to group code under one global object. A namespace with values compiles to an IIFE that fills an object, so it is **not erasable** syntax and is flagged by \`erasableSyntaxOnly\`. Some per-file transpilers do not support it fully (this platform's sandbox silently drops namespaces, so they are shown here as non-runnable code).

Use ES modules for organising code. Namespaces still appear in two legitimate places: \`declare namespace\` in declaration files describing global libraries (\`declare namespace NodeJS { interface ProcessEnv { ... } }\`), and merging a namespace with a function or class to describe a value that has properties.`,
      code: {
        language: "typescript",
        code: `// Legacy style: avoid in new code
namespace Geometry {
  export const TAU = Math.PI * 2;
  export function circumference(r: number) { return TAU * r; }
}
Geometry.circumference(1);

// Emitted JavaScript:
// var Geometry;
// (function (Geometry) {
//   Geometry.TAU = Math.PI * 2;
//   function circumference(r) { return Geometry.TAU * r; }
//   Geometry.circumference = circumference;
// })(Geometry || (Geometry = {}));`,
      },
    },
  ],

  syntax: {
    body: "The module and declaration syntax you will use most often, gathered in one place.",
    code: {
      language: "typescript",
      code: `// ---- module syntax ----
export interface Money { amount: number; currency: string }  // exported type
export function add(a: Money, b: Money): Money { /* ... */ return a; }
export default class Wallet {}
import Wallet, { add, type Money } from "./money.js";    // mixed import
import type { Money as M } from "./money.js";            // type-only import
export type { Money } from "./money.js";                 // type-only re-export
import * as money from "./money.js";                     // namespace import

// ---- declaration syntax (.d.ts) ----
declare const API_URL: string;                     // ambient variable
declare function track(event: string): void;      // ambient function
declare module "untyped-lib" {                     // ambient module
  export function run(input: string): number;
}
declare global {                                   // global augmentation (inside a module)
  interface Window { dataLayer: unknown[] }
}`,
    },
  },

  examples: [
    {
      id: "type-only-erased",
      title: "Type-only exports disappear, values remain",
      level: "basic",
      language: "typescript",
      runnable: true,
      filename: "money.ts",
      code: `export type Currency = "EUR" | "USD";

export interface Money {
  amount: number; // minor units (cents)
  currency: Currency;
}

export function add(a: Money, b: Money): Money {
  if (a.currency !== b.currency) {
    throw new Error("Currency mismatch: " + a.currency + " vs " + b.currency);
  }
  return { amount: a.amount + b.amount, currency: a.currency };
}

export const ZERO_EUR: Money = { amount: 0, currency: "EUR" };

console.log(add(ZERO_EUR, { amount: 250, currency: "EUR" }));
try {
  add(ZERO_EUR, { amount: 1, currency: "USD" });
} catch (err) {
  console.log((err as Error).message);
}`,
      expectedOutput: `{ amount: 250, currency: 'EUR' }
Currency mismatch: EUR vs USD`,
      explanation: "After compilation only `add` and `ZERO_EUR` exist in `money.js`. `Currency` and `Money` are erased, so another file can import them with `import type { Money } from \"./money.js\"` and that import line vanishes entirely from its output. Note the runtime currency check: the `Currency` union prevents typos at compile time, but mixing two valid currencies is a business rule that must be checked at runtime.",
    },
    {
      id: "interop-helper",
      title: "What esModuleInterop's __importDefault actually does",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `// A CommonJS module exports a single value via module.exports:
const cjsExpress = function express() { return "app"; };

// A module compiled from ESM to CJS marks itself with __esModule:
const compiledEsm = { __esModule: true, default: function slugify() { return "slug"; } };

// Simplified version of the helper tsc emits with esModuleInterop: true
function importDefault<T>(mod: T): { default: unknown } {
  return mod && (mod as { __esModule?: boolean }).__esModule
    ? (mod as unknown as { default: unknown })
    : { default: mod };
}

// Without interop, "import express from 'express'" compiled to require("express").default:
console.log((cjsExpress as unknown as { default?: unknown }).default);

// With interop both shapes work:
const e = importDefault(cjsExpress).default as () => string;
const s = importDefault(compiledEsm).default as () => string;
console.log(e(), s());`,
      expectedOutput: `undefined
app slug`,
      explanation: "A plain CommonJS function has no `.default` property, so the pre-interop emit produced `undefined` and the call crashed at runtime even though it type-checked. The helper wraps genuine CommonJS exports as `{ default: module.exports }` and passes through modules flagged with `__esModule`. That is why `esModuleInterop` (implied by `module: NodeNext`) should always be on.",
    },
    {
      id: "global-augmentation-runtime",
      title: "Augmentation describes, runtime code provides",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `// In a real project this block lives in a .d.ts or module file:
declare global {
  interface Array<T> {
    last(): T | undefined;
  }
}

// The augmentation above is erased. Without this line, .last() would
// type-check and then crash with "last is not a function".
if (!Array.prototype.last) {
  Object.defineProperty(Array.prototype, "last", {
    value: function <T>(this: T[]): T | undefined {
      return this[this.length - 1];
    },
    enumerable: false,
    configurable: true,
  });
}

console.log([1, 2, 3].last());
console.log([].last());
console.log(Object.keys([10, 20])); // non-enumerable: does not leak into iteration`,
      expectedOutput: `3
undefined
[ '0', '1' ]`,
      explanation: "`declare global` merges a new method into the built-in `Array<T>` interface, so the checker accepts `.last()` everywhere. Declarations produce no code, so the polyfill must be installed at runtime, ideally once at startup. Patching built-in prototypes is risky in libraries (conflicts with future standard methods, like `Array.prototype.at`), so in application code prefer a helper function; the example exists to show the split between declaration and implementation.",
    },
    {
      id: "untyped-lib-dts",
      title: "Real-world: typing an untyped JavaScript package",
      level: "real-world",
      language: "typescript",
      filename: "src/types/legacy-pricing.d.ts",
      code: `// The package "legacy-pricing" is plain CommonJS without types:
//   module.exports = function price(items, opts) { ... };
//   module.exports.round = function (n, digits) { ... };
// Importing it gives: error TS7016: Could not find a declaration file for module
// 'legacy-pricing'. '.../index.js' implicitly has an 'any' type.

declare module "legacy-pricing" {
  interface LineItem {
    sku: string;
    unitPrice: number;
    quantity: number;
  }

  interface PriceOptions {
    taxRate?: number;
    currency?: "EUR" | "USD";
  }

  function price(items: LineItem[], options?: PriceOptions): number;

  namespace price {
    function round(value: number, digits?: number): number;
  }

  export = price; // CommonJS-style export: module.exports = price
}

// ---- usage in src/checkout.ts (esModuleInterop enabled) ----
// import price from "legacy-pricing";
// const total = price([{ sku: "A1", unitPrice: 9.99, quantity: 2 }], { taxRate: 0.2 });
// price.round(total, 2);`,
      explanation: "`export =` models `module.exports = price`, and merging a `namespace` with the function describes properties attached to it (`price.round`). Keep such files in a folder listed in `include` (for example `src/types`). Writing even a partial declaration for the functions you actually use is far safer than `declare module \"legacy-pricing\";`, which makes everything `any`. If the package is popular, check `@types/legacy-pricing` on DefinitelyTyped first, and consider contributing your declarations there.",
    },
  ],

  internals: `### How the compiler builds a module graph

- **Program creation.** Each root file is parsed; every \`import\`, \`export ... from\`, \`/// <reference>\` and dynamic \`import()\` with a literal specifier is resolved by the module resolver, whose results are cached per directory. \`tsc --traceResolution\` prints every lookup step, the fastest way to debug "Cannot find module".
- **Module format detection.** Under \`NodeNext\`, every file gets an *impliedNodeFormat* (ESM or CJS) computed from its extension and the nearest \`package.json\` \`"type"\`. This decides both the emitted syntax and which \`exports\` condition (\`import\` or \`require\`) is used for its imports.
- **Symbol merging.** The binder creates a symbol table per module plus one global table. Declarations with the same name in the same scope (interface + interface, namespace + function, \`declare global\` blocks across files) are **merged** into one symbol. Module augmentations are merged into the symbol of the target module after resolution.
- **Declaration emit.** With \`declaration: true\`, the emitter prints each file's public API as types only. Inferred return types are written out explicitly; that is why \`isolatedDeclarations\` (TypeScript 5.5) exists: it requires explicit annotations on exports so tools other than tsc can generate \`.d.ts\` files per file, in parallel.

### lib files are declaration files too

\`lib.es2024.d.ts\`, \`lib.dom.d.ts\` and friends are ordinary declaration files shipped with TypeScript (\`declare var document: Document;\`, \`interface Array<T> { ... }\`). The \`lib\` and \`target\` options select which ones are loaded, which is why \`Array.prototype.findLast\` is "missing" until you include \`ES2023\`.`,

  mistakes: [
    {
      title: "Omitting file extensions under NodeNext",
      explanation: "Node.js's ESM loader does not guess extensions. TypeScript under `NodeNext` reports this (TS2835); under the wrong resolution mode the code compiles and then fails at runtime with `ERR_MODULE_NOT_FOUND`. Write the extension of the emitted file, `.js`, even though the source is `.ts` (or use `.ts` with `rewriteRelativeImportExtensions`).",
      wrong: { language: "typescript", code: `import { db } from "./db";        // ERR_MODULE_NOT_FOUND at runtime in Node ESM` },
      right: { language: "typescript", code: `import { db } from "./db.js";     // TypeScript maps it to db.ts while checking` },
    },
    {
      title: "Using `moduleResolution: \"bundler\"` for code Node.js runs directly",
      explanation: "`Bundler` allows extensionless and directory imports that only a bundler understands. A Node.js server compiled this way type-checks but cannot start. Use `NodeNext` for anything Node.js loads without a bundler.",
    },
    {
      title: "Turning a module augmentation into a replacement",
      explanation: "A `.d.ts` file without any top-level `import`/`export` is a global script. In a script, `declare module \"express\" { ... }` *declares* the module from scratch, hiding the real types instead of extending them.",
      wrong: { language: "typescript", code: `// express.d.ts (no imports or exports)\ndeclare module "express-serve-static-core" {\n  interface Request { user?: { id: string } }\n}` },
      right: { language: "typescript", code: `// express.d.ts\nexport {};\ndeclare module "express-serve-static-core" {\n  interface Request { user?: { id: string } }\n}` },
    },
    {
      title: "Silencing a missing type with a shorthand ambient module",
      explanation: "`declare module \"some-lib\";` makes every import from the package `any`, disabling checking wherever it is used. Install `@types/some-lib` or write declarations for the parts you use.",
      wrong: { language: "typescript", code: `declare module "chart-kit"; // everything is any` },
      right: { language: "typescript", code: `declare module "chart-kit" {\n  export function render(el: HTMLElement, data: number[]): void;\n}` },
    },
  ],

  bestPractices: [
    "Match the runtime: `module`/`moduleResolution: NodeNext` for Node.js, `module: Preserve` or `ESNext` + `moduleResolution: Bundler` for bundled apps.",
    "Enable `verbatimModuleSyntax` and write `import type` for type-only imports; it keeps output predictable for every transpiler.",
    "Prefer `@types/*` packages or packages that ship their own types; write your own `.d.ts` only for what DefinitelyTyped lacks, and keep it in an included `src/types` folder.",
    "Put the `types` condition first in `exports` and verify published packages with `@arethetypeswrong/cli`.",
    "Use ES modules for structure; reserve `namespace` for declaration files describing globals.",
    "Pair every type augmentation with the runtime code that makes it true (middleware, polyfill, injected global).",
  ],

  interview: [
    {
      question: "What does `import type` do and why does `verbatimModuleSyntax` require it?",
      answer: "`import type` declares an import used only in type positions; it is always removed from emitted JavaScript. Per-file transpilers cannot know whether an imported name is a type or a value without reading the other file, so they need it spelled out. `verbatimModuleSyntax` makes emit literal: imports without `type` are kept, with `type` are dropped, and importing a type without the modifier is an error (TS1484).",
      level: "intermediate",
    },
    {
      question: "What problem does `esModuleInterop` solve?",
      answer: "CommonJS modules have no `default` export; ESM default-importing them used to compile to `require(x).default`, which is undefined. With `esModuleInterop`, tsc emits `__importDefault`/`__importStar` helpers that wrap a CommonJS export as `{ default: module.exports }` unless it is marked `__esModule`, matching how Node.js and bundlers interoperate. It also enables `allowSyntheticDefaultImports` for the type side.",
      level: "intermediate",
    },
    {
      question: "How would you add a `user` property to Express's Request type?",
      answer: "Use module augmentation in a module file: `declare module \"express-serve-static-core\" { interface Request { user?: AuthUser } }` with an `import` or `export {}` in the file so it augments instead of replacing. Interface declaration merging adds the property. Then set `req.user` in an authentication middleware so the type reflects runtime reality.",
      level: "advanced",
    },
    {
      question: "When would you choose NodeNext over Bundler module resolution?",
      answer: "NodeNext when Node.js itself loads the emitted files (servers, CLIs, libraries): it enforces Node's rules such as mandatory extensions in ESM and per-file ESM/CJS format. Bundler when a bundler processes the code (Vite, webpack, Next.js), which allows extensionless and directory imports. Using Bundler for Node-run code compiles imports that fail at runtime.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "interop-default",
      title: "Implement the interop helpers",
      difficulty: "medium",
      language: "typescript",
      prompt: `Implement simplified versions of the helpers emitted under \`esModuleInterop\`:

- \`importDefault(mod: unknown)\`: if \`mod\` is an object (or function) with \`__esModule === true\`, return it unchanged; otherwise return \`{ default: mod }\`.
- \`importStar(mod: unknown)\`: if \`mod\` has \`__esModule === true\`, return it unchanged. Otherwise return a **new** plain object containing every own enumerable property of \`mod\` (when \`mod\` is an object or function) plus \`default: mod\`.`,
      requirements: ["Handle `null`, primitives and functions", "Never mutate the input", "Return the input unchanged for `__esModule` modules"],
      input: `importDefault(42)`,
      expectedOutput: "{ default: 42 }",
      starter: `function importDefault(mod: unknown): { default?: unknown } {
  return { default: undefined };
}

function importStar(mod: unknown): Record<string, unknown> {
  return {};
}
`,
      hints: [
        "Write a small `isEsModule(mod)` check: `(typeof mod === \"object\" || typeof mod === \"function\") && mod !== null && (mod as any).__esModule === true`.",
        "For `importStar`, copy with `Object.keys(mod)` when `mod` is a non-null object or function.",
        "Assign `default: mod` after copying so it wins over a copied `default` key.",
      ],
      tests: [
        { description: "wraps a CommonJS value", call: `importDefault(42)`, expected: { default: 42 } },
        { description: "passes through ESM-compiled modules", call: `(() => { const m = { __esModule: true, default: 1 }; return importDefault(m) === m; })()`, expected: true },
        { description: "namespace import of CommonJS object", call: `(() => { const r = importStar({ a: 1, b: 2 }); return [r.a, r.b, r.default.a]; })()`, expected: [1, 2, 1] },
        { description: "namespace import of a function export", call: `(() => { const fn = Object.assign(() => 1, { helper: 2 }); const r = importStar(fn); return [r.helper, r.default === fn]; })()`, expected: [2, true], hidden: true },
        { description: "null is wrapped", call: `importStar(null)`, expected: { default: null }, hidden: true },
        { description: "does not mutate the input", call: `(() => { const m = { x: 1 }; importStar(m); return Object.keys(m); })()`, expected: ["x"], hidden: true },
      ],
      solution: `function isEsModule(mod: unknown): boolean {
  return (typeof mod === "object" || typeof mod === "function") &&
    mod !== null &&
    (mod as { __esModule?: unknown }).__esModule === true;
}

function importDefault(mod: unknown): { default?: unknown } {
  return isEsModule(mod) ? (mod as { default?: unknown }) : { default: mod };
}

function importStar(mod: unknown): Record<string, unknown> {
  if (isEsModule(mod)) return mod as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  if ((typeof mod === "object" || typeof mod === "function") && mod !== null) {
    for (const key of Object.keys(mod)) {
      result[key] = (mod as Record<string, unknown>)[key];
    }
  }
  result.default = mod;
  return result;
}`,
      explanation: "These mirror tslib's `__importDefault` and `__importStar`: genuine CommonJS exports become the `default` of a synthetic namespace, while modules compiled from ESM (marked with `__esModule`) are used as-is. Real tslib also uses getters to keep live bindings; the copy here is enough to understand why `import express from \"express\"` works only with interop enabled.",
    },
    {
      kind: "self-check",
      id: "write-dts",
      title: "Write a declaration file for an untyped package",
      difficulty: "medium",
      language: "typescript",
      prompt: `The CommonJS package \`tiny-cache\` has no types. Its README says:

\`\`\`js
const createCache = require("tiny-cache");
const cache = createCache({ ttlMs: 5000, max: 100 }); // both options optional
cache.set("key", value);   // returns the cache (chainable)
cache.get("key");          // value or undefined
cache.delete("key");       // boolean
createCache.version;       // "2.1.0"
\`\`\`

Write \`src/types/tiny-cache.d.ts\` so that \`import createCache from "tiny-cache"\` is fully typed, with values typed through a generic.`,
      requirements: ["Use an ambient module declaration", "Model the CommonJS `module.exports = fn` shape", "Make the cache generic in its value type", "Describe the `version` property"],
      hints: ["`declare module \"tiny-cache\" { ... }` with `export =`.", "Merge a `namespace` with the function to describe `createCache.version` and to hold the option and cache interfaces."],
      checklist: [
        "The file uses `declare module \"tiny-cache\"`",
        "`createCache` is generic (`<V>`) and returns a `Cache<V>` interface",
        "`set` returns the cache, `get` returns `V | undefined`, `delete` returns `boolean`",
        "Options `ttlMs` and `max` are optional numbers",
        "`version: string` is declared via a namespace merged with the function, and the module ends with `export = createCache`",
      ],
      solution: `declare module "tiny-cache" {
  function createCache<V = unknown>(options?: createCache.Options): createCache.Cache<V>;

  namespace createCache {
    interface Options {
      ttlMs?: number;
      max?: number;
    }
    interface Cache<V> {
      set(key: string, value: V): Cache<V>;
      get(key: string): V | undefined;
      delete(key: string): boolean;
    }
    const version: string;
  }

  export = createCache;
}`,
      explanation: "`export =` is how declaration files describe `module.exports = value`. Merging a namespace with the function both adds the runtime `version` property and provides a place for the related interfaces (`createCache.Options`). With `esModuleInterop`, consumers can write `import createCache from \"tiny-cache\"` and call `createCache<User>()`.",
    },
  ],

  quiz: [
    {
      id: "q-import-type-emit",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "With `verbatimModuleSyntax: true`, what does `import { type User, saveUser } from \"./user.js\";` compile to?",
      options: ["Nothing: the import is removed", "`import { saveUser } from \"./user.js\";`", "`import { User, saveUser } from \"./user.js\";`", "`const { saveUser } = require(\"./user.js\");` always"],
      answer: 1,
      explanation: "Inline `type` specifiers are dropped and value specifiers are kept verbatim. The output format (ESM here) follows the file's module format, not a fixed `require`.",
    },
    {
      id: "q-nodenext-ext",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A Node.js ESM service compiled with `moduleResolution: \"bundler\"` builds fine but crashes on startup with `ERR_MODULE_NOT_FOUND` for `./config`. What is the best fix?",
      options: ["Add `allowJs`", "Switch to `NodeNext` and import `./config.js`", "Set `esModuleInterop: false`", "Rename config.ts to config.d.ts"],
      answer: 1,
      explanation: "Node's ESM loader requires full file paths. `NodeNext` makes TypeScript enforce the same rule (TS2835), so the error appears at compile time instead of at startup.",
    },
    {
      id: "q-dts-emit",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Declarations inside a `.d.ts` file are compiled into JavaScript that provides the declared values.",
      answer: false,
      explanation: "Declaration files contain only types and produce no output. The described values must exist at runtime from some other source (a package, the environment, a script).",
    },
    {
      id: "q-augment-module",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "Why must a file containing a module augmentation (`declare module \"express-serve-static-core\" { ... }`) also contain an `import` or `export`?",
      options: ["Otherwise the file is not compiled", "In a non-module (script) file, the block declares the module from scratch instead of merging with the real one", "Augmentations only work in .ts files, not .d.ts", "It is required for esModuleInterop"],
      answer: 1,
      explanation: "In a module file, `declare module \"x\"` is an augmentation merged into the resolved module. In a global script it is an ambient module declaration that shadows the real package types.",
    },
    {
      id: "q-types-package",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Community-maintained type definitions for `lodash` are installed from which npm package?",
      accepted: ["@types/lodash"],
      explanation: "DefinitelyTyped publishes declarations under the `@types` scope; TypeScript loads `node_modules/@types/*` automatically.",
    },
    {
      id: "q-exports-types-order",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "You publish a library whose consumers report \"Could not find a declaration file\" under `moduleResolution: NodeNext`. Which changes help? (Select all that apply)",
      options: ["Add a `types` condition as the first entry of each `exports` subpath", "Generate declarations with `declaration: true` and include them in `files`", "Remove the `exports` field and rely only on `main`", "Check the package with `@arethetypeswrong/cli`"],
      answers: [0, 1, 3],
      explanation: "NodeNext resolves through `exports`, matching conditions in order, so `types` must come first and the `.d.ts` files must be published. Removing `exports` changes runtime resolution for every consumer and is not a types fix.",
    },
  ],

  recap: [
    "A file with top-level `import`/`export` is a module; without them it is a global script.",
    "`import type` / `export type` are erased; `verbatimModuleSyntax` makes emit literal and predictable.",
    "`esModuleInterop` wraps CommonJS exports so default imports work; NodeNext implies it.",
    "Use `NodeNext` for code Node.js loads, `Bundler` for bundled code; put `types` first in `exports`.",
    "`.d.ts` files describe existing JavaScript with `declare`; `@types/*` comes from DefinitelyTyped.",
    "Global and module augmentation extend types via declaration merging; the runtime must match.",
  ],

  flashcards: [
    { id: "fc-import-type", kind: "syntax", front: "Import a type so it is always erased", back: "`import type { User } from \"./user.js\"` or `import { type User } from \"./user.js\"`" },
    { id: "fc-esmodule-interop", kind: "concept", front: "What does `esModuleInterop` emit?", back: "`__importDefault` / `__importStar` helpers that treat a CommonJS `module.exports` as the default export unless marked `__esModule`." },
    { id: "fc-ambient", kind: "definition", front: "Ambient module declaration", back: "`declare module \"name\" { ... }`: describes the types of a module (usually untyped JavaScript) without implementing it." },
    { id: "fc-augment", kind: "mistake", front: "My Express Request augmentation replaced all Express types. Why?", back: "The .d.ts file had no import/export, so it was a script and `declare module` declared a new module instead of augmenting. Add `export {}`." },
    { id: "fc-nodenext", kind: "interview", front: "NodeNext vs Bundler resolution?", back: "NodeNext enforces Node's rules (extensions, per-file ESM/CJS, `exports` conditions); Bundler allows extensionless/directory imports for bundled code." },
    { id: "fc-export-equals", kind: "syntax", front: "Describe `module.exports = fn` in a .d.ts", back: "`declare function fn(...): ...; export = fn;` (optionally merge a `namespace fn` for properties)." },
  ],

  references: [
    { label: "TypeScript Handbook: Modules", url: "https://www.typescriptlang.org/docs/handbook/modules/introduction.html" },
    { label: "TypeScript: Modules reference (module and moduleResolution)", url: "https://www.typescriptlang.org/docs/handbook/modules/reference.html" },
    { label: "TypeScript Handbook: Declaration files", url: "https://www.typescriptlang.org/docs/handbook/declaration-files/introduction.html" },
    { label: "TypeScript Handbook: Declaration merging", url: "https://www.typescriptlang.org/docs/handbook/declaration-merging.html" },
    { label: "Node.js: Packages and exports", url: "https://nodejs.org/api/packages.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: tsconfig deep dive and strict mode                               */
/* -------------------------------------------------------------------------- */

const tsconfigAndStrictMode: Lesson = {
  slug: "tsconfig-and-strict-mode",
  title: "tsconfig in Depth: Strict Mode, Extra Safety Flags and Large Projects",
  level: "intermediate",
  minutes: 45,
  summary: "Every flag behind `strict`, the extra checks it does not include, shared base configs, project references and a safe migration strategy.",
  objectives: [
    "Explain each flag enabled by `strict` and the runtime bug it prevents",
    "Decide when to enable `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and other extra checks",
    "Compose configurations with `extends` and community bases (`@tsconfig/*`)",
    "Structure large repositories with project references and migrate a codebase to strict incrementally",
  ],
  keyConcepts: ["strict", "noImplicitAny", "strictNullChecks", "strictFunctionTypes", "strictPropertyInitialization", "useUnknownInCatchVariables", "noUncheckedIndexedAccess", "exactOptionalPropertyTypes", "noImplicitOverride", "extends", "Project references", "composite"],

  what: `\`strict: true\` is a single switch that turns on a **family** of type-checking flags. Each one closes a specific hole through which runtime errors slip past the compiler. Turning on \`strict\` also automatically enables any new strict flag added by future TypeScript versions, which is why minor upgrades can surface new errors.

| Flag enabled by \`strict\` | Closes the hole of… |
|---|---|
| \`noImplicitAny\` | values silently typed \`any\` when no type can be inferred |
| \`strictNullChecks\` | \`null\`/\`undefined\` being assignable to every type |
| \`strictFunctionTypes\` | unsafe (bivariant) function parameter types |
| \`strictBindCallApply\` | untyped arguments to \`.bind\`, \`.call\`, \`.apply\` |
| \`strictPropertyInitialization\` | class properties never assigned in the constructor |
| \`noImplicitThis\` | \`this\` silently typed \`any\` |
| \`useUnknownInCatchVariables\` | \`catch (err)\` typed as \`any\` |
| \`alwaysStrict\` | files not emitted/parsed in JavaScript strict mode |
| \`strictBuiltinIteratorReturn\` (5.6) | built-in iterator results typed with \`any\` |

Beyond \`strict\` there are **opt-in** checks such as \`noUncheckedIndexedAccess\`, \`exactOptionalPropertyTypes\`, \`noImplicitOverride\` and \`noFallthroughCasesInSwitch\`, which are not part of the family because they are noisier or change how existing code must be written.`,

  why: `Each strict flag corresponds to a class of production incidents: "Cannot read properties of undefined", handlers called with the wrong \`this\`, catch blocks that assume every thrown value is an \`Error\`, objects with fields that were never initialised. Without the flags, the compiler accepts this code and the bug ships.

In real organisations TypeScript configuration is also an architectural concern: dozens of packages must share consistent settings, builds must be fast, and legacy code must be migrated without stopping feature work. \`extends\`, project references and an incremental strategy are the tools that make strictness practical at scale.`,

  how: `The checker consults these flags at specific points:

- **Type construction.** With \`strictNullChecks\` off, \`null\` and \`undefined\` are erased from union types and are assignable to everything. With it on, they are ordinary types that must be handled, and narrowing (\`if (x)\`, \`x?.y\`, \`??\`) removes them.
- **Inference fallbacks.** When nothing determines a parameter's type, the checker falls back to \`any\`; \`noImplicitAny\` turns that fallback into error **TS7006**.
- **Assignability.** \`strictFunctionTypes\` makes function-type parameters compared **contravariantly** instead of bivariantly (method-syntax members stay bivariant for compatibility).
- **Element access.** \`noUncheckedIndexedAccess\` adds \`| undefined\` to the result of index signatures and array element access.
- **Definite assignment.** \`strictPropertyInitialization\` runs control-flow analysis over constructors to verify every non-optional property is assigned.

Flags are resolved by layering: the base config in \`extends\` is applied first, then the local \`compilerOptions\` override it, then command-line flags override both. \`tsc --showConfig\` prints the final result.`,

  subtopics: [
    {
      title: "noImplicitAny and strictNullChecks: the two essential flags",
      body: `\`noImplicitAny\` reports any place where TypeScript would silently use \`any\` (unannotated parameters, empty arrays that never get a type, untyped imports):

\`\`\`text
function total(items) { ... }
error TS7006: Parameter 'items' implicitly has an 'any' type.
\`\`\`

\`strictNullChecks\` is the single most valuable flag. Without it, \`string\` silently includes \`null\` and \`undefined\`, so the compiler cannot warn you before \`user.name.length\` crashes. With it:

\`\`\`text
const user = users.find((u) => u.id === id);
console.log(user.name);
error TS18048: 'user' is possibly 'undefined'.
\`\`\`

Return types of \`Array.prototype.find\`, \`Map.prototype.get\`, \`document.querySelector\` and similar APIs include \`undefined\`/\`null\` precisely so this flag can protect you.`,
    },
    {
      title: "strictFunctionTypes, strictBindCallApply and noImplicitThis",
      body: `**strictFunctionTypes** checks function parameters contravariantly. A handler that accepts only \`MouseEvent\` must not be stored where a handler for *any* \`Event\` is expected, because it could then be called with a \`KeyboardEvent\`:

\`\`\`ts
let onEvent: (e: Event) => void;
const onClick = (e: MouseEvent) => console.log(e.clientX);
onEvent = onClick; // error under strictFunctionTypes: Event is missing clientX, ...
\`\`\`

Parameters of members written with **method syntax** (\`handle(e: Event): void\` in an interface) remain bivariant for backwards compatibility; property syntax (\`handle: (e: Event) => void\`) is checked strictly.

**strictBindCallApply** types \`fn.call(thisArg, ...args)\`, \`fn.apply\` and \`fn.bind\` using the function's real signature instead of \`any[]\`. **noImplicitThis** reports \`this\` inside a plain function when its type cannot be determined (**TS2683**); fix it with a \`this\` parameter (\`function (this: Button) {}\`) or an arrow function.`,
    },
    {
      title: "strictPropertyInitialization and useUnknownInCatchVariables",
      body: `**strictPropertyInitialization** (requires \`strictNullChecks\`) checks that every declared class property is assigned, either with an initializer or in every path of the constructor:

\`\`\`text
class Session { token: string; }
error TS2564: Property 'token' has no initializer and is not definitely assigned in the constructor.
\`\`\`

Fix it by initialising, by making the property optional (\`token?: string\`) or, when a framework assigns it later (e.g. dependency injection, ORM hydration), with a **definite assignment assertion** \`token!: string\`, which is a promise the compiler cannot verify.

**useUnknownInCatchVariables** (TypeScript 4.4+) types \`catch (err)\` as \`unknown\` instead of \`any\`. JavaScript can throw *anything* (strings, objects, \`undefined\`), so reading \`err.message\` without checking is unsafe:

\`\`\`text
catch (err) { console.log(err.message); }
error TS18046: 'err' is of type 'unknown'.
\`\`\``,
    },
    {
      title: "Extra safety beyond strict",
      body: `| Flag | What it does | Trade-off |
|---|---|---|
| \`noUncheckedIndexedAccess\` | \`arr[i]\` and \`record[key]\` include \`| undefined\` | Requires checks or \`!\` after indexing; for-of loops are unaffected |
| \`exactOptionalPropertyTypes\` | \`name?: string\` means "absent or string", **not** "explicitly undefined" | Forces \`name?: string | undefined\` where undefined is truly allowed |
| \`noImplicitOverride\` | Overriding a base member requires the \`override\` keyword (TS4114) | Catches overrides that silently stop overriding after a rename |
| \`noFallthroughCasesInSwitch\` | Non-empty \`case\` clauses must \`break\`/\`return\` (TS7029) | Intentional fallthrough needs restructuring |
| \`noPropertyAccessFromIndexSignature\` | Index-signature keys must use \`obj["key"]\` | Makes dynamic keys visible |
| \`noUnusedLocals\` / \`noUnusedParameters\` | Reports unused code | Often left to the linter instead |

\`noUncheckedIndexedAccess\` is widely recommended for new projects; \`exactOptionalPropertyTypes\` is valuable for libraries and data models where "missing" and "undefined" behave differently (\`in\` checks, \`Object.keys\`, spreading over defaults).`,
    },
    {
      title: "Sharing configuration with extends and @tsconfig bases",
      body: `\`extends\` loads another config file first and overlays the local one. \`compilerOptions\` are merged key by key; \`files\`, \`include\` and \`exclude\` are **replaced**, not merged, and relative paths in a config are resolved relative to the file that declares them. Since TypeScript 5.0, \`extends\` accepts an array (later entries win).

The community maintains base configs per runtime, published as \`@tsconfig/*\` packages (\`@tsconfig/node24\`, \`@tsconfig/strictest\`, \`@tsconfig/vite-react\`…), so teams start from vetted target/module/lib settings:

\`\`\`json
{
  "extends": ["@tsconfig/node24/tsconfig.json", "@tsconfig/strictest/tsconfig.json"],
  "compilerOptions": { "outDir": "dist", "rootDir": "src" },
  "include": ["src"]
}
\`\`\`

In a monorepo, a root \`tsconfig.base.json\` usually holds shared options and each package extends it.`,
    },
    {
      title: "Project references and composite builds",
      body: `Large repositories split code into several TypeScript projects. A project declares \`composite: true\` (which requires \`declaration\` and implies \`incremental\`) and other projects list it under \`references\`. \`tsc --build\` (\`tsc -b\`) then builds projects in dependency order, skips projects whose inputs did not change (using \`.tsbuildinfo\` files), and makes dependants type-check against the referenced project's **\`.d.ts\` output** instead of re-checking its sources.

\`\`\`json
// packages/api/tsconfig.json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": { "composite": true, "rootDir": "src", "outDir": "dist" },
  "references": [{ "path": "../shared" }]
}
\`\`\`

Benefits: faster incremental builds, enforced boundaries (a project can only import what it references) and editor performance in huge codebases. A common pattern is a "solution" root \`tsconfig.json\` with \`"files": []\` and only \`references\`.`,
    },
    {
      title: "Migrating an existing codebase to strict",
      body: `Turning on \`strict\` in a large codebase can produce thousands of errors. A proven, incremental strategy:

1. Start with \`allowJs\` + \`checkJs: false\` and rename files gradually; get the build green with \`strict: false\`.
2. Enable flags **one at a time** in order of value: \`noImplicitAny\` → \`strictNullChecks\` → the rest. Fix or suppress errors per flag before moving on.
3. For a flag that produces too many errors, ratchet: enable it in a separate \`tsconfig.strict.json\` that only includes already-migrated folders, and run both configs in CI. Tools such as \`typescript-strict-plugin\` support per-file opt-in comments.
4. Prefer \`// @ts-expect-error\` over \`// @ts-ignore\` for temporary suppressions: it fails when the error disappears, so stale suppressions get removed.
5. Finish by switching to \`strict: true\` so future flags are picked up automatically, then consider \`noUncheckedIndexedAccess\`.`,
    },
  ],

  syntax: {
    body: "A strict, production-grade configuration for a Node.js service, with each group of options labelled.",
    code: {
      language: "json",
      filename: "tsconfig.json",
      code: `{
  "extends": "@tsconfig/node24/tsconfig.json",
  "compilerOptions": {
    // type-checking strictness
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,

    // modules and interop
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "verbatimModuleSyntax": true,

    // output
    "rootDir": "src",
    "outDir": "dist",
    "sourceMap": true,
    "declaration": true,

    // speed
    "incremental": true,
    "skipLibCheck": true
  },
  "include": ["src"]
}`,
    },
  },

  examples: [
    {
      id: "strict-null-runtime",
      title: "What strictNullChecks protects against",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `interface User { id: number; name: string }

const users: User[] = [{ id: 1, name: "Ada" }];

// find returns User | undefined. Without strictNullChecks, TypeScript
// would let you write users.find(...).name directly.
function nameOf(id: number): string {
  const user = users.find((u) => u.id === id);
  // With strictNullChecks, 'user.name' here is TS18048: 'user' is possibly 'undefined'.
  return user?.name ?? "unknown user";
}

function unsafeNameOf(id: number): string {
  const user = users.find((u) => u.id === id) as User; // the cast hides the problem
  return user.name;
}

console.log(nameOf(1));
console.log(nameOf(2));
try {
  console.log(unsafeNameOf(2));
} catch (err) {
  console.log(err instanceof TypeError ? "TypeError: " + err.message : "other");
}`,
      expectedOutput: `Ada
unknown user
TypeError: Cannot read properties of undefined (reading 'name')`,
      explanation: "The strict version is forced by the compiler to handle the `undefined` case, so it degrades gracefully. The cast in `unsafeNameOf` is exactly what code compiled without `strictNullChecks` behaves like: the type says `User`, the runtime value is `undefined`, and the property access throws.",
    },
    {
      id: "catch-unknown",
      title: "useUnknownInCatchVariables: anything can be thrown",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `function toMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  try {
    return JSON.stringify(err) ?? String(err);
  } catch {
    return String(err);
  }
}

const throwers: Array<() => never> = [
  () => { throw new RangeError("out of range"); },
  () => { throw "plain string"; },
  () => { throw { code: 42 }; },
  () => { throw undefined; },
];

for (const fn of throwers) {
  try {
    fn();
  } catch (err) {
    // err is unknown under strict: err.message would be TS18046.
    console.log(toMessage(err));
  }
}`,
      expectedOutput: `out of range
plain string
{"code":42}
undefined`,
      explanation: "JavaScript allows `throw` with any value, and third-party code sometimes throws strings or plain objects. Reading `err.message` blindly would print `undefined` or crash for `throw undefined`. Typing the catch variable as `unknown` forces a normalising helper like `toMessage`, which is a standard piece of every production codebase.",
    },
    {
      id: "unchecked-index",
      title: "noUncheckedIndexedAccess and dictionaries",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `const prices: Record<string, number> = { apple: 1.2, pear: 0.8 };
const queue: string[] = ["a", "b"];

// Without noUncheckedIndexedAccess, prices["kiwi"] has type number.
const kiwi = prices["kiwi"];
console.log(kiwi, (kiwi as number) * 2); // undefined, NaN: silently wrong maths

// With the flag, the type is number | undefined and must be handled:
function priceOf(item: string): number {
  const price = prices[item];
  if (price === undefined) throw new Error("No price for " + item);
  return price;
}

console.log(priceOf("apple"));
try {
  priceOf("kiwi");
} catch (err) {
  console.log((err as Error).message);
}

const third = queue[2]; // string | undefined with the flag
console.log(third?.toUpperCase() ?? "queue too short");`,
      expectedOutput: `undefined NaN
1.2
No price for kiwi
queue too short`,
      explanation: "Index signatures and arrays promise a value for *any* key or index, which is false at runtime. Missing keys produce `undefined`, which turns into `NaN` in arithmetic without any error. `noUncheckedIndexedAccess` adds `| undefined` to such reads, forcing an explicit decision. `for...of` loops and methods like `map` are unaffected because they only visit existing elements.",
    },
    {
      id: "exact-optional",
      title: "exactOptionalPropertyTypes: missing is not the same as undefined",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `interface Options {
  timeoutMs?: number;
  retries?: number;
}

const defaults: Required<Options> = { timeoutMs: 5000, retries: 3 };

function withDefaults(overrides: Options): Required<Options> {
  return { ...defaults, ...overrides };
}

// "Absent" keeps the default:
console.log(withDefaults({ retries: 5 }));

// "Present but undefined" overwrites it: spread copies undefined values!
// exactOptionalPropertyTypes rejects this call (TS2379), because
// timeoutMs?: number no longer accepts an explicit undefined.
const fromForm: Options = { timeoutMs: undefined, retries: 1 };
console.log(withDefaults(fromForm));
console.log("timeoutMs" in fromForm, Object.keys(fromForm));`,
      expectedOutput: `{ timeoutMs: 5000, retries: 5 }
{ timeoutMs: undefined, retries: 1 }
true [ 'timeoutMs', 'retries' ]`,
      explanation: "Object spread, `in`, `Object.keys`, `hasOwnProperty` and JSON serialisation all treat a present-but-undefined key differently from a missing key. By default `timeoutMs?: number` accepts both, so `Required<Options>` lies: the merged result has `timeoutMs: undefined`. With `exactOptionalPropertyTypes`, the compiler rejects explicit `undefined` unless the type says `number | undefined`, surfacing this bug at compile time.",
    },
    {
      id: "property-init",
      title: "strictPropertyInitialization and the definite assignment assertion",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `class Connection {
  host: string;          // assigned in the constructor: OK
  retries = 3;           // initializer: OK
  lastError?: string;    // optional: OK
  socketId!: number;     // "!" = trust me, assigned later (e.g. by connect())

  constructor(host: string) {
    this.host = host;
  }

  connect() {
    this.socketId = 7;
  }
}

const c = new Connection("db.local");
console.log(c);
console.log(c.socketId + 1); // the "!" promise was broken: NaN
c.connect();
console.log(c.socketId + 1);`,
      expectedOutput: `Connection { host: 'db.local', retries: 3, lastError: undefined, socketId: undefined }
NaN
8`,
      explanation: "Without `!`, `socketId: number` would be error TS2564. The assertion silences the check, but the field is still `undefined` until `connect()` runs, and the compiler can no longer warn about it. With `useDefineForClassFields` (default for modern targets) declared fields are created as own properties set to `undefined`, which is why they appear in the logged object. Prefer constructor assignment, optional properties or factory functions; reserve `!` for frameworks that assign fields for you.",
    },
    {
      id: "monorepo-config",
      title: "Real-world: monorepo with a shared base and project references",
      level: "real-world",
      language: "json",
      code: `// tsconfig.base.json (shared options, no files)
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "verbatimModuleSyntax": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "skipLibCheck": true
  }
}

// packages/shared/tsconfig.json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": { "composite": true, "rootDir": "src", "outDir": "dist" },
  "include": ["src"]
}

// packages/api/tsconfig.json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": { "composite": true, "rootDir": "src", "outDir": "dist" },
  "include": ["src"],
  "references": [{ "path": "../shared" }]
}

// tsconfig.json (solution file at the repository root)
{
  "files": [],
  "references": [{ "path": "packages/shared" }, { "path": "packages/api" }]
}

// build everything in dependency order, incrementally:
// npx tsc --build            (or: npx tsc -b --watch)`,
      explanation: "Strictness lives in one base file, so every package has identical rules. `composite` projects emit `.d.ts` plus `.tsbuildinfo`, and `tsc -b` rebuilds only what changed: editing `api` never re-checks `shared`. The empty `files` array in the solution file prevents the root config from compiling sources itself while still letting editors discover all projects.",
    },
  ],

  internals: `### How strict flags map to the checker

- \`strict\` is not a flag the checker reads directly. During option processing, each strict-family flag that is not set explicitly takes the value of \`strict\` (\`getStrictOptionValue\` in the compiler). You can therefore write \`"strict": true, "strictPropertyInitialization": false\` to opt out of one member.
- With \`strictNullChecks\` off, the checker literally widens \`null\` and \`undefined\` to \`any\`-like "nullable" types and removes them from unions when the union is constructed. That is why turning it on changes the *type* of many expressions, not just adds errors.
- \`strictFunctionTypes\` changes the **variance** used when relating function types: parameters are related contravariantly, except for method and constructor declarations, which TypeScript intentionally keeps bivariant so that types like \`Array<T>\` remain covariant.
- \`noUncheckedIndexedAccess\` is applied when the checker computes the type of an element access through an index signature or a numeric index on an array (not tuples with known length): it adds \`undefined\` to the result type.

### Build information files

\`incremental\` writes \`.tsbuildinfo\` with a hash of each file's content and signature (its exported declarations). If a change does not alter a file's *signature*, dependants are not re-checked, which is what makes incremental builds of large projects fast. \`tsc -b\` compares the build info of every referenced project to decide what to rebuild.`,

  mistakes: [
    {
      title: "Enabling individual strict flags instead of `strict`",
      explanation: "Listing flags one by one means new strict checks in future TypeScript versions are never enabled. Use `strict: true` and opt out of a specific flag only if necessary.",
      wrong: { language: "json", code: `{ "compilerOptions": { "noImplicitAny": true, "strictNullChecks": true } }` },
      right: { language: "json", code: `{ "compilerOptions": { "strict": true } }` },
    },
    {
      title: "Assuming catch variables are Errors",
      explanation: "Casting `err as Error` or annotating `catch (err: any)` reintroduces the crash `useUnknownInCatchVariables` prevents. Narrow with `instanceof Error` or normalise with a helper.",
      wrong: { language: "typescript", code: `catch (err) {\n  logger.error((err as Error).message); // undefined for throw "x"\n}` },
      right: { language: "typescript", code: `catch (err) {\n  logger.error(err instanceof Error ? err.message : String(err));\n}` },
    },
    {
      title: "Sprinkling `!` to satisfy strictness",
      explanation: "Non-null assertions (`user!.name`, `field!: T`) turn compile-time errors back into runtime errors. Each one should be justified; prefer narrowing, default values or restructuring.",
      wrong: { language: "typescript", code: `const port = config.ports[0]!; // crashes later if the array is empty` },
      right: { language: "typescript", code: `const port = config.ports[0];\nif (port === undefined) throw new Error("At least one port is required");` },
    },
    {
      title: "Expecting `extends` to merge `include` arrays",
      explanation: "`files`, `include` and `exclude` from the base are replaced entirely when the child declares them, and relative paths resolve against the config that declares them. Keep `include` in each leaf config.",
    },
    {
      title: "Using `@ts-ignore` for migration suppressions",
      explanation: "`@ts-ignore` stays silently forever. `@ts-expect-error` errors once the underlying problem is fixed, keeping suppressions honest.",
      wrong: { language: "typescript", code: `// @ts-ignore\nconst total = computeTotal(order);` },
      right: { language: "typescript", code: `// @ts-expect-error legacy order shape, remove after ORD-142\nconst total = computeTotal(order);` },
    },
  ],

  bestPractices: [
    "Use `strict: true` for all new code, plus `noUncheckedIndexedAccess`, `noImplicitOverride` and `noFallthroughCasesInSwitch`.",
    "Consider `exactOptionalPropertyTypes` for libraries and data models where absent and undefined differ.",
    "Centralise options in a base config (or `@tsconfig/*` bases) and keep leaf configs minimal: `rootDir`, `outDir`, `include`, `references`.",
    "Normalise caught values with a single `toError`/`toMessage` helper instead of casting.",
    "Migrate legacy code flag by flag, use `@ts-expect-error` with a ticket reference for temporary suppressions, and track the count in CI so it only goes down.",
    "Use project references and `tsc -b` once a repository has several packages or slow type checks.",
  ],

  interview: [
    {
      question: "Which flags does `strict` enable?",
      answer: "noImplicitAny, strictNullChecks, strictFunctionTypes, strictBindCallApply, strictPropertyInitialization, noImplicitThis, useUnknownInCatchVariables, alwaysStrict and, since TypeScript 5.6, strictBuiltinIteratorReturn. New strict-family flags added later are enabled automatically under `strict: true`. Flags like noUncheckedIndexedAccess and exactOptionalPropertyTypes are not included.",
      level: "intermediate",
    },
    {
      question: "What does noUncheckedIndexedAccess do and why is it not part of strict?",
      answer: "It adds `| undefined` to values read through index signatures and array indexes, because those reads can miss at runtime. It is not in `strict` because it makes common code like `arr[i]` inside a bounds-checked loop require extra checks or `!`, which the team judged too disruptive as a default. Many teams still enable it for new projects.",
      level: "advanced",
    },
    {
      question: "Explain strictFunctionTypes with an example.",
      answer: "It checks function parameter types contravariantly. A `(e: MouseEvent) => void` cannot be assigned to `(e: Event) => void`, because a caller holding the latter may pass a KeyboardEvent, which lacks `clientX`. Without the flag parameters are bivariant, so the assignment is allowed and fails at runtime. Method-syntax members remain bivariant for compatibility.",
      level: "advanced",
    },
    {
      question: "How would you migrate a 200k-line codebase to strict mode?",
      answer: "Enable flags one at a time (noImplicitAny first, then strictNullChecks), keep CI green using a second stricter config that covers already-migrated directories, use `@ts-expect-error` with ticket references for temporary suppressions, track the number of errors/suppressions so it only decreases, and finally switch to `strict: true`. Project references help by letting migrated packages be strict independently.",
      level: "expert",
    },
    {
      question: "What do project references and `composite` give you?",
      answer: "Each project is built separately in dependency order by `tsc --build`; dependants type-check against the referenced project's emitted .d.ts files instead of its sources; unchanged projects are skipped using .tsbuildinfo. This speeds up builds and editors and enforces architectural boundaries between packages.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "to-error",
      title: "Normalise anything thrown into an Error",
      difficulty: "easy",
      language: "typescript",
      prompt: "Under `useUnknownInCatchVariables`, caught values are `unknown`. Write `toError(value: unknown): Error` that returns `value` itself if it is an `Error`, `new Error(value)` for strings, and otherwise `new Error(\"Non-error thrown: \" + JSON.stringify(value))`. If `JSON.stringify` returns `undefined` (e.g. for `undefined`) or throws (e.g. for circular objects), use `String(value)` instead.",
      requirements: ["Return the same instance for Error values (including subclasses)", "Handle strings, objects, undefined and circular objects", "Never throw"],
      input: `toError("boom").message`,
      expectedOutput: "boom",
      starter: `function toError(value: unknown): Error {
  return new Error("unknown");
}
`,
      hints: [
        "Check `value instanceof Error` first and return it unchanged.",
        "Wrap `JSON.stringify` in try/catch and fall back when the result is `undefined`.",
        "Build the message as `\"Non-error thrown: \" + serialised`.",
      ],
      tests: [
        { description: "Error instances are returned unchanged", call: `(() => { const e = new TypeError("t"); return toError(e) === e; })()`, expected: true },
        { description: "strings become the message", call: `toError("boom").message`, expected: "boom" },
        { description: "objects are serialised", call: `toError({ code: 42 }).message`, expected: "Non-error thrown: {\"code\":42}" },
        { description: "undefined", call: `toError(undefined).message`, expected: "Non-error thrown: undefined", hidden: true },
        { description: "circular object does not throw", call: `(() => { const o = {}; o.self = o; return toError(o).message; })()`, expected: "Non-error thrown: [object Object]", hidden: true },
        { description: "result is always an Error", call: `toError(5) instanceof Error`, expected: true, hidden: true },
      ],
      solution: `function toError(value: unknown): Error {
  if (value instanceof Error) return value;
  if (typeof value === "string") return new Error(value);
  let serialised: string;
  try {
    serialised = JSON.stringify(value) ?? String(value);
  } catch {
    serialised = String(value);
  }
  return new Error("Non-error thrown: " + serialised);
}`,
      explanation: "Every branch narrows `unknown` with a real runtime check, so the function is safe for any thrown value. `JSON.stringify(undefined)` returns `undefined` (not a string) and circular structures throw a `TypeError`, hence the fallbacks. Using `toError(err)` in every `catch` block gives logging and error reporting a consistent `Error` with a message and stack.",
    },
    {
      kind: "code",
      id: "merge-defined",
      title: "Merge options without letting undefined overwrite defaults",
      difficulty: "medium",
      language: "typescript",
      prompt: "Write a generic `mergeDefined<T extends object>(defaults: T, overrides: Partial<T>): T` that returns a **new** object starting from `defaults` and copying only those own properties of `overrides` whose value is **not** `undefined`. `null` and other falsy values (`0`, `\"\"`, `false`) must still override.",
      requirements: ["Do not mutate `defaults` or `overrides`", "Skip keys whose value is `undefined`", "Keep `null`, `0`, `\"\"` and `false` overrides"],
      input: `mergeDefined({ a: 1, b: 2 }, { a: undefined, b: 0 })`,
      expectedOutput: "{ a: 1, b: 0 }",
      starter: `function mergeDefined<T extends object>(defaults: T, overrides: Partial<T>): T {
  return { ...defaults, ...overrides } as T;
}
`,
      hints: [
        "Start with `const result = { ...defaults };`.",
        "Loop over `Object.keys(overrides)` and read each value.",
        "Only assign when `value !== undefined`; cast keys with `as keyof T`.",
      ],
      tests: [
        { description: "undefined does not overwrite", call: `mergeDefined({ timeoutMs: 5000, retries: 3 }, { timeoutMs: undefined, retries: 1 })`, expected: { timeoutMs: 5000, retries: 1 } },
        { description: "falsy values still override", call: `mergeDefined({ a: 1, b: "x", c: true }, { a: 0, b: "", c: false })`, expected: { a: 0, b: "", c: false } },
        { description: "null overrides", call: `mergeDefined({ a: 1 }, { a: null })`, expected: { a: null } },
        { description: "defaults are not mutated", call: `(() => { const d = { a: 1 }; mergeDefined(d, { a: 2 }); return d.a; })()`, expected: 1, hidden: true },
        { description: "empty overrides return a copy", call: `(() => { const d = { a: 1 }; const r = mergeDefined(d, {}); return [r.a, r === d]; })()`, expected: [1, false], hidden: true },
      ],
      solution: `function mergeDefined<T extends object>(defaults: T, overrides: Partial<T>): T {
  const result = { ...defaults };
  for (const key of Object.keys(overrides) as (keyof T)[]) {
    const value = overrides[key];
    if (value !== undefined) {
      result[key] = value as T[keyof T];
    }
  }
  return result;
}`,
      explanation: "Plain spread copies present-but-undefined keys, overwriting defaults (exactly the bug `exactOptionalPropertyTypes` surfaces). Copying only defined values treats \"explicitly undefined\" as \"absent\". `Object.keys` returns `string[]`, so the cast to `(keyof T)[]` is a deliberate, local assertion: TypeScript cannot guarantee an object has no extra keys at runtime.",
    },
    {
      kind: "self-check",
      id: "strict-migration-plan",
      title: "Fix the errors from turning on strict",
      difficulty: "medium",
      language: "typescript",
      prompt: `A legacy file compiled without errors. After enabling \`strict\` and \`noUncheckedIndexedAccess\` it reports five errors. Rewrite it so it compiles **without** \`any\`, \`!\` or \`@ts-ignore\`.

\`\`\`ts
class Cart {
  items: { sku: string; qty: number }[];
  owner: string;
  constructor(items) { this.items = items; }
  firstSku() { return this.items[0].sku; }
  load(json: string) {
    try { this.items = JSON.parse(json); }
    catch (e) { console.error("load failed: " + e.message); }
  }
}
\`\`\``,
      requirements: ["Name each error and the flag that causes it", "Fix each one with a type-safe change"],
      hints: ["Look at the constructor parameter, the `owner` property, the index access, and the catch variable.", "For `JSON.parse`, think about which type it returns and what you should do with it."],
      checklist: [
        "`constructor(items)`: TS7006 (noImplicitAny); annotate the parameter",
        "`owner: string` never assigned: TS2564 (strictPropertyInitialization); assign it, give a default or make it optional",
        "`this.items[0].sku`: TS2532/TS18048 (noUncheckedIndexedAccess); handle the empty cart (e.g. return `string | undefined` with `?.`)",
        "`e.message`: TS18046 (useUnknownInCatchVariables); narrow with `instanceof Error`",
        "`JSON.parse` returns `any`: validated (or at least checked with `Array.isArray`) before assigning to `items`",
      ],
      solution: `type Item = { sku: string; qty: number };

function isItem(value: unknown): value is Item {
  return typeof value === "object" && value !== null &&
    typeof (value as Item).sku === "string" &&
    typeof (value as Item).qty === "number";
}

class Cart {
  items: Item[];
  owner: string;

  constructor(items: Item[], owner = "guest") {
    this.items = items;
    this.owner = owner;
  }

  firstSku(): string | undefined {
    return this.items[0]?.sku;
  }

  load(json: string): void {
    try {
      const data: unknown = JSON.parse(json);
      if (!Array.isArray(data) || !data.every(isItem)) throw new Error("Invalid cart payload");
      this.items = data;
    } catch (e) {
      console.error("load failed: " + (e instanceof Error ? e.message : String(e)));
    }
  }
}`,
      explanation: "Each strict error pointed at a genuine runtime risk: an untyped constructor argument, an uninitialised field, an empty-array access, a non-Error throw and an unvalidated `JSON.parse`. The rewrite fixes the risks rather than silencing the compiler, which is the point of a strict migration.",
    },
  ],

  quiz: [
    {
      id: "q-strict-includes",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which flags are enabled by `strict: true`? (Select all that apply)",
      options: ["strictNullChecks", "noUncheckedIndexedAccess", "useUnknownInCatchVariables", "exactOptionalPropertyTypes", "strictPropertyInitialization"],
      answers: [0, 2, 4],
      optionNotes: [null, "Opt-in only; it is not part of the strict family.", null, "Opt-in only; it is not part of the strict family.", null],
      explanation: "The strict family includes noImplicitAny, strictNullChecks, strictFunctionTypes, strictBindCallApply, strictPropertyInitialization, noImplicitThis, useUnknownInCatchVariables, alwaysStrict and strictBuiltinIteratorReturn.",
    },
    {
      id: "q-index-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged? (The file compiles without `noUncheckedIndexedAccess`.)",
      code: { language: "typescript", code: `const stock: Record<string, number> = { apples: 3 };\nconst total: number = stock["pears"] + 1;\nconsole.log(total);` },
      options: ["1", "NaN", "undefined", "A TypeError is thrown"],
      answer: 1,
      explanation: "`stock[\"pears\"]` is `undefined` at runtime even though its type is `number`; `undefined + 1` is `NaN`. With `noUncheckedIndexedAccess` the type would be `number | undefined` and the addition would be a compile error.",
    },
    {
      id: "q-catch-type",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Under `strict`, what is the type of `err` in `try { ... } catch (err) { ... }`?",
      accepted: ["unknown"],
      explanation: "`useUnknownInCatchVariables` (part of strict since TypeScript 4.4) types catch variables as `unknown` because any value can be thrown.",
    },
    {
      id: "q-function-variance",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "With `strictFunctionTypes` on, which assignment is reported as an error?",
      code: { language: "typescript", code: `type Handler = (e: Event) => void;\nconst a: (e: MouseEvent) => void = (e: Event) => {};   // (1)\nconst b: Handler = (e: MouseEvent) => {};             // (2)` },
      options: ["Only (1)", "Only (2)", "Both", "Neither"],
      answer: 1,
      explanation: "Parameters are contravariant: a function accepting any `Event` can safely be used where a `MouseEvent` handler is expected (1), but a function that needs a `MouseEvent` cannot be used where any `Event` may be passed (2).",
    },
    {
      id: "q-extends-include",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "When a config extends a base config and both declare `include`, the two `include` arrays are merged.",
      answer: false,
      explanation: "`files`, `include` and `exclude` are replaced by the inheriting config, not merged. Only `compilerOptions` are merged key by key.",
    },
    {
      id: "q-composite-scenario",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "In a monorepo, editing one line in `packages/web` makes `tsc` re-check all 12 packages and takes four minutes. What is the most appropriate structural fix?",
      options: ["Disable strict mode", "Use project references with `composite: true` and build with `tsc -b`", "Turn on `skipLibCheck` only", "Move all packages into one tsconfig"],
      answer: 1,
      explanation: "Project references make each package a separately built unit; `tsc -b` skips unchanged projects and dependants check against `.d.ts` outputs, so a change in `web` rebuilds only `web`.",
    },
  ],

  recap: [
    "`strict` enables a family of flags and picks up future strict flags automatically.",
    "`strictNullChecks` and `noImplicitAny` give the most value; catch variables are `unknown` under strict.",
    "`noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` close remaining gaps but are opt-in.",
    "`extends` merges `compilerOptions` but replaces `include`/`files`/`exclude`; `@tsconfig/*` bases provide vetted defaults.",
    "Project references (`composite` + `tsc -b`) make large repositories fast and enforce boundaries.",
    "Migrate flag by flag, prefer `@ts-expect-error`, and fix the underlying risk instead of adding `!`.",
  ],

  flashcards: [
    { id: "fc-strict-family", kind: "definition", front: "What is the strict family?", back: "noImplicitAny, strictNullChecks, strictFunctionTypes, strictBindCallApply, strictPropertyInitialization, noImplicitThis, useUnknownInCatchVariables, alwaysStrict, strictBuiltinIteratorReturn." },
    { id: "fc-unchecked", kind: "concept", front: "`noUncheckedIndexedAccess`", back: "Index-signature and array-index reads get `| undefined`, because a key or index may be missing at runtime." },
    { id: "fc-exact-optional", kind: "concept", front: "`exactOptionalPropertyTypes`", back: "`x?: T` means absent or T; explicit `undefined` requires `x?: T | undefined`. Matters for spread, `in` and `Object.keys`." },
    { id: "fc-ts2564", kind: "mistake", front: "TS2564: Property has no initializer", back: "strictPropertyInitialization: assign in the constructor, add an initializer, make it optional, or (framework-assigned) use `!`." },
    { id: "fc-expect-error", kind: "syntax", front: "Suppress one error but get warned when it is fixed", back: "`// @ts-expect-error <reason>` on the line above." },
    { id: "fc-tsc-b", kind: "interview", front: "What does `tsc -b` do?", back: "Builds project references in dependency order, skipping up-to-date projects using .tsbuildinfo." },
  ],

  references: [
    { label: "TSConfig reference: strict", url: "https://www.typescriptlang.org/tsconfig/#strict" },
    { label: "TSConfig reference: noUncheckedIndexedAccess", url: "https://www.typescriptlang.org/tsconfig/#noUncheckedIndexedAccess" },
    { label: "TSConfig reference: exactOptionalPropertyTypes", url: "https://www.typescriptlang.org/tsconfig/#exactOptionalPropertyTypes" },
    { label: "TypeScript Handbook: Project references", url: "https://www.typescriptlang.org/docs/handbook/project-references.html" },
    { label: "tsconfig/bases on GitHub", url: "https://github.com/tsconfig/bases" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const modulesAndConfiguration: Module = {
  slug: "modules-and-configuration",
  title: "Modules, Declaration Files and Project Configuration",
  level: "intermediate",
  introduction: "Real projects are made of many files, packages and runtimes. This module explains how TypeScript understands ES modules and CommonJS, how it resolves imports to types, how declaration files describe JavaScript you did not write, and how to extend third-party types. It then goes deep into `tsconfig.json`: every strict flag and the runtime bug it prevents, extra safety flags, shared base configs, project references and migrating a codebase to strict mode.",
  objectives: [
    "Write modules with correct type-only imports and interop settings",
    "Configure module resolution to match the runtime or bundler",
    "Author and augment declaration files",
    "Explain and configure strict mode and additional safety flags",
    "Structure large repositories with base configs and project references",
  ],
  lessons: [modulesAndDeclarationFiles, tsconfigAndStrictMode],
  quiz: [
    {
      id: "m9-erased-import",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Why do per-file transpilers (esbuild, SWC, Node.js type stripping) need `import type` for type-only imports?",
      options: ["They type-check imports", "They cannot tell whether an imported name is a type or a value without reading the other file", "`import type` makes imports faster at runtime", "It is required for CommonJS output only"],
      answer: 1,
      explanation: "Each file is processed in isolation. Marking type-only imports lets the tool erase them safely; otherwise it might keep an import of something that does not exist at runtime.",
    },
    {
      id: "m9-dts",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You import an untyped JavaScript package and get TS7016. There is no `@types` package. What is the best long-term fix?",
      options: ["Turn off `noImplicitAny`", "Write a `declare module \"pkg\" { ... }` declaration for the API you use", "Add `// @ts-ignore` above the import", "Write `declare module \"pkg\";`"],
      answer: 1,
      explanation: "A typed ambient module declaration keeps type checking for every call. The shorthand declaration or disabling flags makes everything `any`.",
    },
    {
      id: "m9-strict-null-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is printed?",
      code: { language: "typescript", code: `try {\n  throw "disk full";\n} catch (err) {\n  console.log(err instanceof Error ? err.message : "non-error: " + String(err));\n}` },
      options: ["disk full", "non-error: disk full", "undefined", "TypeError"],
      answer: 1,
      explanation: "A string was thrown, so `instanceof Error` is false and the fallback branch runs. This is why strict mode types catch variables as `unknown`.",
    },
    {
      id: "m9-augment",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Adding `user?: User` to Express's Request via module augmentation also makes Express set `req.user` at runtime.",
      answer: false,
      explanation: "Augmentation only changes types. Some middleware must actually assign `req.user`.",
    },
    {
      id: "m9-resolution",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which `moduleResolution` should a Vite + React application use?",
      options: ["node10", "NodeNext", "Bundler", "classic"],
      answer: 2,
      explanation: "`Bundler` models how bundlers resolve imports (extensionless and directory imports, `exports` with the import condition). `NodeNext` is for code Node.js loads directly.",
    },
    {
      id: "m9-flag-text",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which opt-in flag makes `arr[i]` have type `T | undefined`?",
      accepted: ["noUncheckedIndexedAccess", "nouncheckedindexedaccess"],
      explanation: "`noUncheckedIndexedAccess` adds `undefined` to index-signature and array element reads.",
    },
  ],
  assignment: {
    title: "Ship a strictly typed, dual-format utility package",
    brief: "Create a small utility library (for example money formatting helpers) inside a two-package monorepo: `packages/money` (the library) and `packages/cli` (a consumer). Configure strict TypeScript with a shared base config and project references, publish-ready `exports` with types, and a declaration for one untyped JavaScript dependency.",
    requirements: [
      "A `tsconfig.base.json` with `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride` and `verbatimModuleSyntax`, extended by both packages",
      "Both packages are `composite` projects and `cli` references `money`; a root solution config builds everything with `tsc -b`",
      "`packages/money/package.json` has an `exports` map with the `types` condition first and `declaration` output in `dist`",
      "One untyped dependency (or a local `.js` file) is described with a hand-written `declare module` declaration",
      "All `catch` blocks normalise errors through a shared `toError` helper",
    ],
    acceptanceCriteria: [
      "`npx tsc -b` succeeds from the repository root and a second run completes almost instantly",
      "Changing only `cli` does not rebuild `money`",
      "No `any`, `@ts-ignore` or non-null assertions remain in the source",
      "Importing the library from the CLI shows types and Go to Definition jumps to the `.ts` source (declaration maps)",
    ],
    stretchGoals: ["Validate the package with `@arethetypeswrong/cli`", "Enable `exactOptionalPropertyTypes` and fix the resulting errors", "Add `isolatedDeclarations` and annotate exported functions explicitly"],
  },
  summary: [
    "Type-only imports and `verbatimModuleSyntax` keep emit predictable for every tool.",
    "`esModuleInterop` and correct `moduleResolution` make compile-time imports match runtime behaviour.",
    "Declaration files and augmentations describe JavaScript to the compiler; runtime code must keep them honest.",
    "`strict` is a family of flags, each preventing a real class of runtime bugs; extra flags close remaining gaps.",
    "Base configs, project references and incremental migration make strict TypeScript practical at scale.",
  ],
};

export default modulesAndConfiguration;
