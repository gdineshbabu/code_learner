import type { Lesson } from "@/types/content";

const esModulesAndCommonJs: Lesson = {
  slug: "es-modules-and-commonjs",
  title: "ES Modules, CommonJS, import/export and Dynamic Imports",
  level: "intermediate",
  minutes: 40,
  summary: "Understand the two JavaScript module systems: how ES modules and CommonJS load, link and share values, how import/export and dynamic import() work, and how they interoperate in Node.js.",
  objectives: [
    "Write named and default exports and the matching import forms",
    "Explain how ES modules are parsed, linked and evaluated, and what live bindings are",
    "Explain how CommonJS require works, including the module wrapper and cache",
    "Use dynamic import() for lazy loading and conditional loading",
    "Choose and configure ESM or CommonJS in Node.js and handle interop",
  ],
  keyConcepts: ["Module scope", "Named vs default exports", "Live bindings", "Static structure", "Module graph (parse, link, evaluate)", "CommonJS wrapper", "require cache", "Dynamic import()", "Circular dependencies", "Node.js type: module"],

  what: `A **module** is a file with its own top-level scope that explicitly declares what it **exports** and what it **imports**. Modules let you split code into reusable pieces without leaking variables into a global scope.

JavaScript has two module systems in common use:

- **ES Modules (ESM)**: the language standard since ES2015. Syntax: \`import\` / \`export\`. Supported natively by all browsers (\`<script type="module">\`), Node.js, Deno and Bun.
- **CommonJS (CJS)**: Node.js's original system. Syntax: \`require()\` / \`module.exports\`. Still common in older packages and tooling configs.

**Dynamic import**, \`import(specifier)\`, loads a module at runtime and returns a promise of its namespace object. It works in both ESM and CommonJS code.`,

  why: `Before modules, scripts shared one global scope: name collisions, implicit ordering of \`<script>\` tags and no way to tell what depended on what. Modules give you:

- **Encapsulation:** only exported names are visible to other files.
- **Explicit dependencies:** tools can build a dependency graph, which enables bundling, **tree shaking** (removing unused exports) and **code splitting**.
- **Lazy loading:** \`import()\` defers loading rarely used code (an admin panel, a PDF exporter) until it is needed, which shrinks the initial bundle.

In Node.js you must know both systems: new projects use ESM, but you will still read CommonJS in config files, older libraries and existing codebases, and interop errors such as \`ERR_REQUIRE_ESM\` or "Cannot use import statement outside a module" are common.`,

  how: `**ES modules** are loaded in three phases for the whole dependency graph:

1. **Construction (parse):** the loader fetches the entry file, parses it, finds its static \`import\` declarations, and recursively fetches and parses dependencies. Because imports are static, this happens *before any code runs*.
2. **Linking (instantiation):** for every module the engine creates an environment and connects each import to the exporting module's binding. Imports become **live bindings**: read-only views of the exporter's variables, not copies.
3. **Evaluation:** modules run top-level code once, dependencies first (depth-first, post-order). Each module is evaluated at most once and cached by its resolved URL.

**CommonJS** is dynamic and synchronous. \`require(id)\` resolves a path, checks \`require.cache\`, and if missing wraps the file's code in a function \`(exports, require, module, __filename, __dirname) => { ... }\`, runs it, caches \`module\` and returns \`module.exports\`. What you get is whatever value \`module.exports\` holds at that moment: a **copy of the reference**, not a live binding.`,

  subtopics: [
    {
      title: "ES Modules: named and default exports",
      body: `A module can have any number of **named exports** and at most one **default export**.

- Named exports are imported with braces and the **same name** (optionally renamed with \`as\`). They work well with tree shaking and editor auto-imports.
- A default export is imported **without braces** under any name you choose. Many style guides prefer named exports because renaming at every import site makes refactoring and searching harder.
- \`import * as ns\` gives a frozen **module namespace object**. \`export * from\` and \`export { x } from\` re-export ("barrel" files).

ES modules are always in **strict mode**, have their own top-level scope (top-level \`var\` does not create a global), \`this\` is \`undefined\` at the top level, and \`import.meta\` provides module metadata (\`import.meta.url\`, \`import.meta.dirname\` in Node.js 20.11+).`,
      code: {
        language: "javascript",
        filename: "math.js",
        code: `export const PI = 3.14159;
export function area(r) { return PI * r * r; }
export default class Calculator { /* ... */ }

// main.js
import Calculator, { area, PI as pi } from "./math.js";
import * as math from "./math.js";
console.log(area(2), pi, math.PI);`,
      },
    },
    {
      title: "Live bindings and static structure",
      body: `An imported name is a live, read-only view of the exporter's variable. If the exporting module later reassigns it, importers see the new value; importers cannot assign to it (\`TypeError: Assignment to constant variable\`).

Because \`import\`/\`export\` must appear at the top level with string-literal specifiers, the module graph is **known without running code**. This is what makes tree shaking, early errors for missing exports (\`SyntaxError: The requested module does not provide an export named …\`) and parallel fetching possible.`,
      code: {
        language: "javascript",
        code: `// counter.js
export let count = 0;
export function increment() { count++; }

// app.js
import { count, increment } from "./counter.js";
increment();
console.log(count); // 1: live binding (CommonJS would print 0 for a destructured copy)`,
      },
    },
    {
      title: "CommonJS: require, module.exports and the cache",
      body: `In CommonJS a file's code runs inside the module wrapper function, so \`exports\`, \`require\`, \`module\`, \`__filename\` and \`__dirname\` are function parameters, not globals.

- \`module.exports = value\` replaces the export; \`exports.name = value\` adds a property. Reassigning \`exports = …\` does nothing useful (it only rebinds the local parameter).
- \`require\` is **synchronous** and can be called anywhere (inside \`if\`, inside functions), with computed paths.
- Modules are **cached** after the first load: requiring the same file again returns the same object, so top-level code runs once. This is how simple singletons (a shared DB pool) work.
- **Circular dependencies** return the *partially filled* \`module.exports\` of the module that is still loading, which often shows up as \`undefined\` functions.`,
    },
    {
      title: "Dynamic import()",
      body: `\`import(specifier)\` returns a promise for the module namespace. Use it to:

- **lazy load** heavy features on demand (bundlers turn each dynamic import into a separate chunk),
- load modules **conditionally** (\`if (locale === "de") await import("./de.js")\`),
- load an ES module **from CommonJS** in Node.js.

The specifier can be computed, but bundlers can only split code they can analyse, so keep a static string or a template with a fixed prefix (\`\\\`./locales/\\\${lang}.js\\\`\`). Like static imports, each module is evaluated once; later \`import()\` calls resolve with the cached namespace.`,
      code: {
        language: "javascript",
        code: `button.addEventListener("click", async () => {
  const { exportToPdf } = await import("./pdf-export.js"); // fetched on first click
  exportToPdf(document.querySelector("#report"));
});`,
      },
    },
    {
      title: "ESM vs CommonJS in Node.js",
      body: `Node.js decides the module system per file:

| File | Treated as |
|---|---|
| \`.mjs\` | ESM |
| \`.cjs\` | CommonJS |
| \`.js\` with nearest package.json \`"type": "module"\` | ESM |
| \`.js\` otherwise | CommonJS (Node 22.7+/24 can also detect ESM syntax automatically) |

Interop rules: ESM can \`import\` CommonJS (the default import is \`module.exports\`; named imports work when Node can statically detect them). CommonJS can load ESM with \`await import()\`, and since Node.js 22.12 / 20.19 also with \`require()\` for ESM graphs without top-level await. In ESM, use \`import.meta.url\` / \`import.meta.dirname\` instead of \`__dirname\`, and include file extensions in relative imports.`,
    },
  ],

  syntax: {
    body: "The complete set of forms you will meet:",
    code: {
      language: "javascript",
      code: `// ---- ES modules ----
export const a = 1;                    // named export
export function f() {}                 // named export
export default value;                  // default export
export { a as alpha, f };              // export list with rename
export * from "./other.js";            // re-export all named exports
export { default as Button } from "./Button.js";

import def, { a, f as fn } from "./mod.js";
import * as ns from "./mod.js";
import "./polyfills.js";               // side effects only
const mod = await import("./lazy.js"); // dynamic import (returns a promise)

// ---- CommonJS ----
const fs = require("node:fs");
const { join } = require("node:path");
module.exports = { a, f };             // replace exports
exports.extra = 2;                     // add to exports`,
    },
  },

  examples: [
    {
      id: "cjs-wrapper",
      title: "What require actually does (simulated)",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Each "file" is the body Node would wrap in a function:
// (exports, require, module, __filename, __dirname) => { ...file source... }
const files = {
  "/greet.js": (exports, require, module) => {
    console.log("evaluating greet.js");
    const prefix = "Hello, ";              // private to this module
    module.exports = (name) => prefix + name;
  },
  "/main.js": (exports, require, module) => {
    const greet = require("/greet.js");
    const again = require("/greet.js");    // served from the cache
    console.log(greet("Ada"));
    console.log("same object:", greet === again);
  },
};

const cache = {};
function require(path) {
  if (cache[path]) return cache[path].exports;
  const module = { exports: {} };
  cache[path] = module;                    // cached BEFORE running (handles cycles)
  files[path](module.exports, require, module);
  return module.exports;
}

require("/main.js");`,
      expectedOutput: `evaluating greet.js
Hello, Ada
same object: true`,
      explanation: "Node wraps each file's source in a function (modelled here by writing the files as functions), so `module`, `exports` and `require` are parameters and `prefix` stays private. The module object is cached before its code runs, so the second `require` returns the same exports without re-evaluating, which is why top-level code in a CommonJS module runs once.",
    },
    {
      id: "live-vs-copy",
      title: "Live bindings (ESM) vs copied values (CommonJS)",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// CommonJS-style: destructuring copies the current value.
const counterCjs = (() => {
  const mod = { count: 0, increment() { mod.count++; } };
  return mod;
})();
const { count: cjsCount, increment: cjsIncrement } = counterCjs;
cjsIncrement();
console.log("CommonJS destructured copy:", cjsCount, "| via object:", counterCjs.count);

// ESM-style: an import behaves like a read-only getter onto the exporter's variable.
let count = 0;
const esmNamespace = Object.freeze({
  get count() { return count; },
  increment() { count++; },
});
esmNamespace.increment();
console.log("ESM live binding:", esmNamespace.count);

try {
  (() => {
    "use strict";            // module code is always strict
    esmNamespace.count = 99; // importers cannot assign
  })();
} catch (err) {
  console.log(err.constructor.name);
}`,
      expectedOutput: `CommonJS destructured copy: 0 | via object: 1
ESM live binding: 1
TypeError`,
      explanation: "This sandbox cannot run real `import` statements, so the example models the semantics. With CommonJS, `const { count } = require(...)` copies the number at require time. With ESM, `import { count }` is a binding that always reads the exporter's current value and cannot be assigned by the importer (the module namespace object is frozen).",
    },
    {
      id: "circular-cjs",
      title: "Circular dependencies in CommonJS",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const files = {
  "/a.js": (exports, require) => {
    exports.loaded = false;
    const b = require("/b.js");
    console.log("in a.js, b.loaded =", b.loaded);
    exports.loaded = true;
  },
  "/b.js": (exports, require) => {
    const a = require("/a.js");            // a.js is still loading!
    console.log("in b.js, a.loaded =", a.loaded);
    exports.loaded = true;
  },
};

const cache = {};
function require(path) {
  if (cache[path]) return cache[path].exports;
  const module = { exports: {} };
  cache[path] = module;
  files[path](module.exports, require, module);
  return module.exports;
}

require("/a.js");`,
      expectedOutput: `in b.js, a.loaded = false
in a.js, b.loaded = true`,
      explanation: "a.js starts, requires b.js, which requires a.js. Because a.js is already in the cache, b.js receives its *unfinished* exports object (`loaded` is still false). This is Node's documented behaviour; ESM handles cycles through live bindings, but accessing a `let`/`const` binding before its module has evaluated throws a ReferenceError (TDZ). The real fix is to break the cycle by extracting shared code.",
    },
    {
      id: "lazy-loader",
      title: "Real-world: lazy loading with cached dynamic imports",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Stand-in for import("./charts.js"): an async loader that takes time.
const loaders = {
  charts: () => new Promise((r) => setTimeout(r, 20, { render: (d) => "chart of " + d.length + " points" })),
  pdf: () => new Promise((r) => setTimeout(r, 30, { exportPdf: () => "report.pdf" })),
};

let loads = 0;
const cache = new Map();
function lazy(name) {
  if (!cache.has(name)) {
    loads++;
    cache.set(name, loaders[name]()); // cache the PROMISE: concurrent callers share one load
  }
  return cache.get(name);
}

// Two components ask for the charts module at the same time.
const [a, b] = await Promise.all([lazy("charts"), lazy("charts")]);
console.log(a.render([1, 2, 3]));
console.log("same module instance:", a === b, "| loads:", loads);

const { exportPdf } = await lazy("pdf");
console.log(exportPdf(), "| loads:", loads);`,
      expectedOutput: `chart of 3 points
same module instance: true | loads: 1
report.pdf | loads: 2`,
      explanation: "Real `import()` already caches modules by URL, so calling it twice loads once. The same pattern (cache the promise, not the result) is what you should use for any lazy resource: it deduplicates concurrent requests. In a bundler, `import(\"./charts.js\")` creates a separate chunk downloaded on first use.",
    },
    {
      id: "node-esm-setup",
      title: "Configuring a Node.js package as ESM",
      level: "real-world",
      language: "json",
      filename: "package.json",
      code: `{
  "name": "@acme/report-service",
  "version": "1.0.0",
  "type": "module",
  "exports": {
    ".": {
      "import": "./dist/index.js",
      "require": "./dist/index.cjs"
    },
    "./utils": "./dist/utils.js"
  },
  "engines": { "node": ">=20.19" }
}`,
      explanation: "`\"type\": \"module\"` makes `.js` files ESM. The `exports` field defines the package's public entry points: consumers can import `@acme/report-service` and `@acme/report-service/utils` but not internal files, and conditional exports serve an ESM build to `import` and a CommonJS build to `require`.",
    },
  ],

  internals: `### Module records

The spec represents each ES module as a **Source Text Module Record** holding its parsed code, its import entries, its local/indirect/star export entries, and its environment. The host (browser or Node) implements \`HostLoadImportedModule\` to fetch and parse dependencies.

- **Link()** walks the graph depth-first, creating each module environment and resolving every import to a binding in the exporter's environment. Missing exports fail here as a \`SyntaxError\`, before any code runs.
- **Evaluate()** runs modules in post-order. Cycles are handled using the Tarjan-style strongly connected component algorithm in the spec. Modules with **top-level await** are evaluated asynchronously: their dependants wait, but siblings can continue.

### The browser loader

\`<script type="module">\` is **deferred** by default (runs after parsing the HTML), fetched with CORS, and evaluated once per URL. Import maps (\`<script type="importmap">\`) map bare specifiers like \`"lodash"\` to URLs. \`<link rel="modulepreload">\` lets the browser fetch deep dependencies early to avoid request waterfalls.

### Node's loaders

Node has separate ESM and CommonJS loaders sharing a resolution algorithm (\`node_modules\` lookup, \`package.json\` \`exports\`/\`imports\`). CommonJS caches in \`require.cache\` keyed by absolute filename; ESM caches by URL (\`file:///…\`), so the same file loaded with a different query string is a different module instance. Since Node.js 22.12, \`require(esm)\` is supported for synchronous ESM graphs, which removes most \`ERR_REQUIRE_ESM\` pain.`,

  mistakes: [
    {
      title: "Mixing syntaxes in one file",
      explanation: "Using `import` in a file Node treats as CommonJS throws \"Cannot use import statement outside a module\"; using `require` in ESM throws \"require is not defined\". Pick one per file and set `\"type\"` or use `.mjs`/`.cjs`.",
      wrong: { language: "javascript", code: `// index.js with no "type": "module"\nimport express from "express"; // SyntaxError in CommonJS` },
      right: { language: "json", code: `{ "type": "module" }` },
    },
    {
      title: "Omitting file extensions in ESM relative imports",
      explanation: "Node's ESM resolver and browsers do not guess extensions or `index.js`. Bundlers often do, which hides the problem until the code runs natively.",
      wrong: { language: "javascript", code: `import { sum } from "./utils"; // ERR_MODULE_NOT_FOUND in Node ESM` },
      right: { language: "javascript", code: `import { sum } from "./utils.js";` },
    },
    {
      title: "Reassigning exports instead of module.exports",
      explanation: "`exports` is just a local parameter pointing at `module.exports`. Reassigning it breaks the link, so the module exports an empty object.",
      wrong: { language: "javascript", code: `exports = { connect }; // require() returns {}` },
      right: { language: "javascript", code: `module.exports = { connect };\n// or: exports.connect = connect;` },
    },
    {
      title: "Fully dynamic import specifiers",
      explanation: "`import(userInput)` cannot be analysed by bundlers (no chunk is created) and can be a security risk. Keep a static prefix or a whitelist map of loaders.",
    },
  ],

  bestPractices: [
    "Use ES modules for new code; set `\"type\": \"module\"` in Node.js projects.",
    "Prefer named exports for better tree shaking, refactoring and auto-imports.",
    "Avoid circular dependencies; extract shared code into a third module.",
    "Use dynamic `import()` for heavy, rarely used features and cache the resulting promise.",
    "Define a package's public API with the `exports` field instead of letting consumers import internal paths.",
  ],

  interview: [
    {
      question: "What are the main differences between ES modules and CommonJS?",
      answer: "ESM uses static import/export known before execution, loads asynchronously in parse → link → evaluate phases, exposes live read-only bindings, is always strict, and supports top-level await. CommonJS uses a synchronous, dynamic require() that can be called anywhere, returns a cached module.exports value (copies for destructured primitives), and wraps code in a function providing __dirname etc. Static structure is what makes ESM tree-shakable.",
      level: "intermediate",
    },
    {
      question: "What is a live binding?",
      answer: "An ESM import is a reference to the exporting module's variable, not a copy. If the exporter reassigns it, importers see the new value. Importers cannot assign to it. This also lets circular imports work once both modules have evaluated.",
      level: "intermediate",
    },
    {
      question: "How does dynamic import() help performance?",
      answer: "It loads a module only when needed and returns a promise. Bundlers emit dynamically imported modules as separate chunks, so the initial bundle is smaller and parses faster; the chunk is downloaded on first use (e.g. opening a modal or route).",
      level: "beginner",
    },
    {
      question: "Why might a function imported via require be undefined at runtime?",
      answer: "Usually a circular dependency: module A requires B, B requires A while A is still executing, so B receives A's partially populated exports. Another cause is `exports = {...}` instead of `module.exports = {...}`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "mini-require",
      title: "Implement a CommonJS-style require with a cache",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `createRequire(modules)` where `modules` maps a path to a **factory** `(exports, require, module) => { ... }`. Return a `require(path)` function that runs each factory at most once, caches the module **before** running the factory (so cycles see partial exports), returns `module.exports`, and throws `new Error(\"Cannot find module '<path>'\")` for unknown paths.",
      requirements: ["Each factory runs at most once", "Cache before evaluating", "Pass (module.exports, require, module)", "Throw for unknown modules"],
      input: `const req = createRequire({ "/a": (e, r, m) => { m.exports = 42; } }); req("/a")`,
      expectedOutput: "42",
      starter: `function createRequire(modules) {
  return function require(path) {
    const module = { exports: {} };
    modules[path](module.exports, require, module);
    return module.exports;
  };
}
`,
      hints: [
        "Keep a `cache` object in the closure; return `cache[path].exports` when present.",
        "Create `module`, store it in the cache, then call the factory.",
        "Check `path in modules` (or `Object.hasOwn`) before evaluating.",
      ],
      tests: [
        { description: "returns module.exports", call: `createRequire({ "/a": (e, r, m) => { m.exports = 42; } })("/a")`, expected: 42 },
        { description: "evaluates once and caches", call: `(() => { let runs = 0; const req = createRequire({ "/x": (e) => { runs++; e.value = 1; } }); return [req("/x") === req("/x"), runs]; })()`, expected: [true, 1] },
        { description: "supports exports.name style and nested require", call: `(() => { const req = createRequire({ "/math": (e) => { e.double = (n) => n * 2; }, "/main": (e, r, m) => { m.exports = r("/math").double(21); } }); return req("/main"); })()`, expected: 42 },
        { description: "cycles see partial exports", call: `(() => { const req = createRequire({ "/a": (e, r) => { e.ready = false; e.seenByB = r("/b").sawA; e.ready = true; }, "/b": (e, r) => { e.sawA = r("/a").ready; } }); return req("/a"); })()`, expected: { ready: true, seenByB: false } },
        { description: "unknown module throws", call: `(() => { try { createRequire({})("/nope"); } catch (e) { return e.message; } })()`, expected: "Cannot find module '/nope'", hidden: true },
      ],
      solution: `function createRequire(modules) {
  const cache = {};
  return function require(path) {
    if (cache[path]) return cache[path].exports;
    if (!Object.hasOwn(modules, path)) {
      throw new Error("Cannot find module '" + path + "'");
    }
    const module = { exports: {} };
    cache[path] = module; // cache first so circular requires get partial exports
    modules[path](module.exports, require, module);
    return module.exports;
  };
}`,
      explanation: "This is Node's algorithm in miniature: resolve, check the cache, create the module object, cache it, evaluate, return `module.exports`. Caching before evaluation is what prevents infinite recursion on cycles, at the cost of exposing unfinished exports. The starter re-evaluates on every call and recurses forever on cycles.",
    },
    {
      kind: "code",
      id: "evaluation-order",
      title: "ES module evaluation order",
      difficulty: "hard",
      language: "javascript",
      prompt: "ES modules evaluate dependencies first, depth-first, in the order their `import` declarations appear, and each module only once (even with cycles). Write `evaluationOrder(graph, entry)` where `graph` maps a module name to its array of imports (in source order). Return the order in which modules are evaluated.",
      requirements: ["Post-order depth-first traversal", "Respect import order", "Each module evaluated once", "Cycles must terminate"],
      input: `evaluationOrder({ main: ["a", "b"], a: ["c"], b: ["c"], c: [] }, "main")`,
      expectedOutput: `["c", "a", "b", "main"]`,
      starter: `function evaluationOrder(graph, entry) {
  return [entry, ...graph[entry]];
}
`,
      hints: [
        "Use a `visited` Set and a recursive `visit(name)` function.",
        "In `visit`: return if visited; mark visited; visit each import; then push `name` (post-order).",
        "Marking before visiting children is what stops cycles.",
      ],
      tests: [
        { description: "diamond graph", call: `evaluationOrder({ main: ["a", "b"], a: ["c"], b: ["c"], c: [] }, "main")`, expected: ["c", "a", "b", "main"] },
        { description: "import order matters", call: `evaluationOrder({ main: ["b", "a"], a: [], b: [] }, "main")`, expected: ["b", "a", "main"] },
        { description: "single module", call: `evaluationOrder({ main: [] }, "main")`, expected: ["main"] },
        { description: "cycle a ↔ b", call: `evaluationOrder({ main: ["a"], a: ["b"], b: ["a"] }, "main")`, expected: ["b", "a", "main"], hidden: true },
      ],
      solution: `function evaluationOrder(graph, entry) {
  const order = [];
  const visited = new Set();
  function visit(name) {
    if (visited.has(name)) return;
    visited.add(name);
    for (const dep of graph[name] ?? []) visit(dep);
    order.push(name);
  }
  visit(entry);
  return order;
}`,
      explanation: "A post-order DFS evaluates every dependency before the module that imports it, which is why a module's top-level code can safely use its imports. In the cycle case, `b` is evaluated before `a` even though `b` imports `a`: if `b`'s top-level code read one of `a`'s `let`/`const` exports it would hit the TDZ and throw a ReferenceError.",
    },
  ],

  quiz: [
    {
      id: "q-default-import",
      format: "single",
      category: "completion",
      difficulty: "easy",
      prompt: "`utils.js` has `export default function format() {}` and `export const VERSION = 2`. Which import is correct?",
      options: [
        `import { format, VERSION } from "./utils.js";`,
        `import format, { VERSION } from "./utils.js";`,
        `import { default, VERSION } from "./utils.js";`,
        `const format = import("./utils.js").default;`,
      ],
      answer: 1,
      explanation: "The default export is imported without braces (any local name), named exports with braces. `import()` returns a promise, so `.default` on it is undefined.",
    },
    {
      id: "q-live-binding",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "With ES modules, what does `app.js` log?",
      code: { language: "javascript", code: `// state.js\nexport let user = null;\nexport function login(name) { user = name; }\n\n// app.js\nimport { user, login } from "./state.js";\nlogin("Ada");\nconsole.log(user);` },
      options: ["null", "Ada", "undefined", "TypeError"],
      answer: 1,
      explanation: "Imports are live bindings to the exporter's variable, so the reassignment inside `login` is visible to importers.",
    },
    {
      id: "q-cjs-sync",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`require()` is synchronous and can be called inside an `if` block.",
      answer: true,
      explanation: "CommonJS is dynamic: require is a normal function call that loads, evaluates and returns exports synchronously, anywhere in the code.",
    },
    {
      id: "q-node-type",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Node.js reports \"Cannot use import statement outside a module\" for `src/index.js`. What is the most direct fix?",
      options: ["Rename the file to index.ts", "Add `\"type\": \"module\"` to package.json (or rename to .mjs)", "Install Babel", "Use `node --harmony`"],
      answer: 1,
      explanation: "Without `\"type\": \"module\"`, Node treats `.js` as CommonJS. Setting the type or using the `.mjs` extension makes it an ES module.",
    },
    {
      id: "q-tree-shaking",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which properties of ES modules enable reliable tree shaking? (Select all that apply)",
      options: ["Imports and exports are static and top-level", "Specifiers are string literals", "Modules are always strict mode", "require() can be called conditionally"],
      answers: [0, 1],
      explanation: "Static, literal import/export declarations let tools know exactly which exports are used without running code. Strict mode is unrelated, and conditional require is exactly what prevents analysis in CommonJS.",
    },
    {
      id: "q-dynamic-import-returns",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "What does `import(\"./mod.js\")` return? (One word.)",
      accepted: ["promise", "a promise", "Promise"],
      explanation: "A promise that fulfils with the module namespace object (or rejects if loading or evaluation fails).",
    },
  ],

  recap: [
    "Modules give each file its own scope with explicit imports and exports.",
    "ESM: static import/export, parse → link → evaluate, live read-only bindings, strict, top-level await.",
    "CommonJS: synchronous require, module wrapper, cached module.exports, partial exports in cycles.",
    "import() loads modules lazily and returns a promise; bundlers split it into chunks.",
    "Node picks the system by extension and package.json `type`; include extensions in ESM imports.",
  ],

  flashcards: [
    { id: "fc-esm-phases", kind: "concept", front: "Three phases of ES module loading", back: "Construction (fetch + parse), linking (connect bindings), evaluation (run top-level code, dependencies first)." },
    { id: "fc-live", kind: "definition", front: "Live binding", back: "An ESM import that reads the exporter's current variable value; read-only for importers." },
    { id: "fc-wrapper", kind: "interview", front: "CommonJS module wrapper parameters", back: "`(exports, require, module, __filename, __dirname)`" },
    { id: "fc-exports-reassign", kind: "mistake", front: "`exports = { fn }` exports nothing. Why?", back: "It rebinds the local parameter; require returns `module.exports`. Use `module.exports = { fn }`." },
    { id: "fc-dynamic", kind: "syntax", front: "Lazy-load a named export", back: "`const { fn } = await import(\"./mod.js\");`" },
  ],

  references: [
    { label: "MDN: JavaScript modules", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules" },
    { label: "MDN: import()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/import" },
    { label: "Node.js: Modules: ECMAScript modules", url: "https://nodejs.org/api/esm.html" },
    { label: "Node.js: Modules: CommonJS modules", url: "https://nodejs.org/api/modules.html" },
    { label: "Node.js: Packages (type, exports)", url: "https://nodejs.org/api/packages.html" },
  ],
};

export default esModulesAndCommonJs;
