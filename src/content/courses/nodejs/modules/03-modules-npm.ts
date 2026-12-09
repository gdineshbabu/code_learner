import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: CommonJS and ES Modules                                           */
/* -------------------------------------------------------------------------- */

const commonjsAndEsm: Lesson = {
  slug: "commonjs-and-es-modules",
  title: "Modules in Node.js: CommonJS, ES Modules and Interop",
  level: "intermediate",
  minutes: 40,
  summary: "How Node loads code: the CommonJS wrapper, cache and resolution algorithm; ES modules with static imports and live bindings; and how the two systems interoperate in Node 24.",
  objectives: [
    "Explain how `require` wraps, executes and caches a CommonJS module",
    "Describe the three phases of ES module loading and what live bindings are",
    "Decide whether a file is treated as CommonJS or ESM",
    "Use interop correctly: importing CommonJS from ESM and `require(esm)` in Node 24",
  ],
  keyConcepts: ["Module scope", "Module wrapper", "require cache", "Circular dependencies", "Resolution algorithm", "Static imports", "Live bindings", "Top-level await", "\"type\": \"module\"", "require(esm)"],

  what: `A **module** is a file with its own scope that explicitly **exports** values and **imports** what it needs from other modules. Node.js supports two module systems:

- **CommonJS (CJS)**: Node's original system (2009). Uses \`require()\` and \`module.exports\`. Loading is **synchronous** and happens at runtime, so \`require\` can be called anywhere, even conditionally.
- **ECMAScript modules (ESM)**: the language standard (ES2015), stable in Node since v12/v14. Uses \`import\`/\`export\`. Imports are **static** declarations resolved before any code runs, loading is asynchronous, and top-level \`await\` is allowed.

ESM is the recommended format for new code; CJS remains everywhere in the npm ecosystem, so you must understand both and how they interoperate.`,

  why: `Modules solve the problems of a single global scope: name collisions, hidden dependencies and code that cannot be reused or tested in isolation.

Understanding the *mechanics* matters in production:

- The module **cache** makes modules singletons. A database pool created in \`db.js\` is shared by every file that requires it, which is useful, but also a source of hidden global state in tests.
- **Circular dependencies** silently give you half-initialised exports (\`undefined\` functions) in CJS, or \`ReferenceError\` in ESM.
- Mixing formats causes errors like \`ERR_REQUIRE_ESM\`, \`require is not defined in ES module scope\` or the **dual-package hazard** (two copies of a library's state).
- ESM's static structure enables **tree shaking** in bundlers and faster startup via parallel loading.`,

  how: `**CommonJS \`require(id)\`** does the following synchronously:

1. **Resolve** \`id\` to an absolute filename: built-in (\`node:fs\`), relative path (\`./x\` → tries \`x\`, \`x.js\`, \`x.json\`, \`x.node\`, \`x/package.json\` "main", \`x/index.js\`), or bare specifier (\`lodash\`), searched in \`node_modules\` folders walking up the directory tree and honouring the package's \`"exports"\` field.
2. **Check the cache** (\`require.cache\`, keyed by filename). If present, return its \`module.exports\` immediately.
3. **Create** a \`Module\` object, put it in the cache *before* executing (this is what makes cycles possible), then **wrap** the source in a function and call it:

\`\`\`js
(function (exports, require, module, __filename, __dirname) {
  // your file's code
});
\`\`\`

4. **Return** \`module.exports\`.

**ES modules** load in three phases for the whole graph:

1. **Construction**: resolve and fetch every file, parse it, and discover its \`import\` statements (no code runs yet).
2. **Linking (instantiation)**: create module environment records and connect each import to the exporting module's binding. Imports are **live bindings**, not copies.
3. **Evaluation**: run each module's top-level code once, dependencies first (post-order). Top-level \`await\` pauses evaluation of that module and its dependants.

**Which system applies?** \`.mjs\` is always ESM, \`.cjs\` is always CJS, and \`.js\` follows the nearest \`package.json\` \`"type"\` field (\`"module"\` → ESM, otherwise CJS). Since Node 22.7, files with ambiguous \`.js\` and ESM syntax are detected automatically (*syntax detection*), but being explicit is faster and clearer.`,

  subtopics: [
    {
      title: "CommonJS: module.exports vs exports",
      body: `\`exports\` is just a local variable that initially points to the same object as \`module.exports\`. Adding properties to either works; **reassigning** \`exports\` breaks the link, and only \`module.exports\` is returned by \`require\`.`,
      code: {
        language: "javascript",
        filename: "math.cjs",
        code: `exports.add = (a, b) => a + b;          // OK: mutates the shared object
module.exports.sub = (a, b) => a - b;   // OK

module.exports = { mul: (a, b) => a * b }; // replaces the export entirely
exports = { div: (a, b) => a / b };        // has no effect on what require returns`,
      },
    },
    {
      title: "ES modules: syntax, live bindings, import.meta",
      body: `ESM uses \`export\` (named or default) and \`import\`. Relative imports **must include the file extension** (\`./util.js\`), because ESM resolution does not guess. \`__dirname\`, \`__filename\` and \`require\` do not exist; use \`import.meta.dirname\`, \`import.meta.filename\` (Node 20.11+) and \`import.meta.url\`, or \`createRequire(import.meta.url)\` when you really need \`require\`.

Imported names are **live, read-only views** of the exporter's variables: if the exporter changes \`count\`, importers see the new value, but they cannot assign to it.`,
      code: {
        language: "javascript",
        code: `// counter.mjs
export let count = 0;
export function increment() { count++; }

// main.mjs
import { count, increment } from "./counter.mjs";
increment();
console.log(count); // 1  (live binding; CommonJS destructuring would give 0)
// count = 5;       // TypeError: Assignment to constant variable.

const config = await import("./config.mjs");            // dynamic import, returns a promise
import pkg from "./package.json" with { type: "json" }; // import attributes for JSON`,
      },
    },
    {
      title: "Circular dependencies",
      body: `In CommonJS, if \`a.js\` requires \`b.js\` and \`b.js\` requires \`a.js\` while \`a\` is still executing, \`b\` receives \`a\`'s **partially filled** \`module.exports\` (whatever was assigned before the \`require\` call). Functions defined later appear as \`undefined\`.

In ESM, bindings are linked before evaluation, so a cycle does not give stale copies, but accessing a \`let\`/\`const\`/\`class\` export before its module has evaluated throws \`ReferenceError\` (temporal dead zone). Function declarations are hoisted and work. The best fix in both systems is to remove the cycle, e.g. by extracting shared code into a third module.`,
    },
    {
      title: "Interop in Node 24",
      body: `- **ESM importing CJS**: \`import pkg from "./legacy.cjs"\` gives \`module.exports\` as the default export. Named imports (\`import { a } from\`) work when Node's *cjs-module-lexer* can statically detect \`exports.a = …\` patterns.
- **CJS requiring ESM**: \`require("./esm.mjs")\` works without flags since **Node 22.12 and 20.19** (and in Node 24), returning the module namespace object, *as long as the ESM graph has no top-level \`await\`*; otherwise it throws \`ERR_REQUIRE_ASYNC_MODULE\` and you must use \`await import()\`.
- **Dual packages** ship both formats via \`"exports"\` conditions (\`"import"\` / \`"require"\`). If both copies get loaded, state such as a singleton or an \`instanceof\` check is duplicated: the *dual-package hazard*. Shipping ESM only and relying on \`require(esm)\` avoids it.`,
    },
  ],

  syntax: {
    body: "Side-by-side syntax for the two module systems:",
    code: {
      language: "javascript",
      code: `// ---------- CommonJS (.cjs, or .js without "type": "module") ----------
const fs = require("node:fs");
const { join } = require("node:path");
module.exports = { readConfig };            // or exports.readConfig = …
console.log(__dirname, __filename);

// ---------- ES modules (.mjs, or .js with "type": "module") ----------
import fs from "node:fs";
import { join } from "node:path";
export function readConfig() {}             // named export
export default class Store {}               // default export
console.log(import.meta.dirname, import.meta.filename);
const { heavy } = await import("./heavy.js"); // lazy / conditional loading`,
    },
  },

  examples: [
    {
      id: "module-wrapper",
      title: "What the CommonJS wrapper does",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// The source of a file "greet.js":
const source = \`
  const greeting = "Hello";              // private to the module
  exports.greet = (name) => greeting + ", " + name;
  exports = { lost: true };              // reassigning exports does nothing
\`;

// Roughly what Node does in Module.prototype._compile:
const wrapper = new Function("exports", "require", "module", "__filename", "__dirname", source);
const module = { exports: {} };
wrapper(module.exports, () => {}, module, "/app/greet.js", "/app");

console.log(Object.keys(module.exports));
console.log(module.exports.greet("Ada"));
console.log(typeof greeting); // module-level variables did not leak`,
      expectedOutput: `[ 'greet' ]
Hello, Ada
undefined`,
      explanation: "Wrapping the file in a function gives every module its own scope (so `greeting` is private) and injects `exports`, `require`, `module`, `__filename` and `__dirname` as parameters, which is why they look like globals but are not. Reassigning the `exports` parameter only changes the local variable; `require` returns `module.exports`.",
    },
    {
      id: "live-vs-copy",
      title: "Live bindings (ESM) vs copied values (CommonJS destructuring)",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A module with mutable state.
let count = 0;
const increment = () => { count++; };

// CommonJS: module.exports = { count, increment } copies the current value.
const cjsExports = { count, increment };
const { count: cjsCount } = cjsExports;

// ESM: an import is a live view of the binding (modelled here with a getter).
const esmNamespace = Object.freeze({
  get count() { return count; },
  increment,
});

increment();
increment();
console.log("CommonJS copy:", cjsCount);
console.log("CommonJS exports object:", cjsExports.count);
console.log("ESM live binding:", esmNamespace.count);`,
      expectedOutput: `CommonJS copy: 0
CommonJS exports object: 0
ESM live binding: 2`,
      explanation: "In CommonJS, `module.exports = { count }` snapshots the number at export time; later changes inside the module are invisible unless the module mutates the exports object. ESM namespace objects expose bindings, so importers always read the current value. The sandbox cannot use real `import` statements, so the getter models what the engine does internally.",
    },
    {
      id: "circular-partial",
      title: "Advanced: a circular dependency returns partial exports",
      level: "advanced",
      language: "javascript",
      code: `// a.js
exports.loaded = false;
const b = require("./b.js");
console.log("in a, b.loaded =", b.loaded);
exports.loaded = true;

// b.js
const a = require("./a.js");          // a is still executing: partial exports
console.log("in b, a.loaded =", a.loaded);
exports.loaded = true;

// main.js
require("./a.js");

// $ node main.js
// in b, a.loaded = false
// in a, b.loaded = true`,
      explanation: "When `main` requires `a`, `a` is cached immediately and starts running. It requires `b`, which requires `a` again: the cache returns `a`'s current, incomplete `module.exports` (`loaded: false`). Nothing throws, which is why CommonJS cycles cause subtle `undefined is not a function` bugs. This is the example from the Node.js documentation.",
    },
    {
      id: "esm-cjs-interop",
      title: "Real-world: a CommonJS service adopting an ESM-only dependency",
      level: "real-world",
      language: "javascript",
      filename: "server.cjs",
      code: `// Many popular packages are now ESM-only.
// Node 24: require(esm) works for ESM graphs without top-level await.
const { nanoid } = require("nanoid");
console.log(nanoid().length); // 21

// For ESM that uses top-level await, require throws ERR_REQUIRE_ASYNC_MODULE.
// Fall back to dynamic import, which works in CommonJS too:
async function loadPlugin() {
  const { default: plugin } = await import("./plugin-with-tla.mjs");
  return plugin;
}`,
      explanation: "Before Node 22.12/20.19, `require()` of an ES module always threw `ERR_REQUIRE_ESM`, forcing CommonJS apps to use async `import()` or stay on old package versions. In Node 24 synchronous `require(esm)` is enabled by default, which makes gradual migration much easier. Dynamic `import()` remains the universal escape hatch.",
    },
  ],

  internals: `### CommonJS internals (\`lib/internal/modules/cjs/loader.js\`)

- \`Module._load(request, parent)\` checks built-ins, then \`Module._resolveFilename\`, then \`Module._cache[filename]\`.
- \`Module._resolveFilename\` builds the lookup paths with \`Module._nodeModulePaths\`: for \`/app/src/lib\` they are \`/app/src/lib/node_modules\`, \`/app/src/node_modules\`, \`/app/node_modules\`, \`/node_modules\` (plus legacy global folders). It applies the package \`"exports"\` map with the \`require\` condition.
- \`Module.prototype._compile\` compiles the wrapped source with V8 (\`vm.compileFunction\`) and calls it with \`this === module.exports\`.
- Extension handlers in \`Module._extensions\`: \`.js\` (compile), \`.json\` (\`JSON.parse\`), \`.node\` (\`process.dlopen\` for native addons).

### ESM internals (\`lib/internal/modules/esm/\`)

The ESM loader builds a module graph of V8 \`ModuleWrap\` objects. Linking connects import entries to export entries in V8's module records, giving the live bindings. Evaluation runs V8's \`Module::Evaluate\`, which returns a promise; modules with top-level await are evaluated asynchronously in dependency order. The loader caches by URL (\`file:///…\`), so the same file imported with different query strings (\`?v=2\`) is loaded twice. Customisation hooks (\`module.register()\` and the synchronous \`module.registerHooks()\` added in Node 23.5/22.15) let tools intercept resolution and loading, which is how test frameworks mock modules and how TypeScript loaders work.

### CommonJS named exports from ESM

When ESM imports a CJS file, Node runs \`cjs-module-lexer\` over its source to detect export names statically (\`exports.x =\`, \`module.exports = { x }\`, re-exports). Names that are computed dynamically are only reachable via the default export.`,

  mistakes: [
    {
      title: "Omitting file extensions in ESM imports",
      explanation: "ESM resolution in Node does not add extensions or look for `index.js`. `import \"./utils\"` fails with `ERR_MODULE_NOT_FOUND`. (TypeScript projects using `\"module\": \"nodenext\"` also require the `.js`/`.ts` extension in source.)",
      wrong: { language: "javascript", code: `import { slugify } from "./utils";` },
      right: { language: "javascript", code: `import { slugify } from "./utils.js";` },
    },
    {
      title: "Using __dirname in an ES module",
      explanation: "ES modules have no module wrapper, so `__dirname`, `__filename`, `require`, `module` and `exports` are not defined. Use `import.meta.dirname`/`filename` or build paths from `import.meta.url`.",
      wrong: { language: "javascript", code: `const file = path.join(__dirname, "data.json"); // ReferenceError in ESM` },
      right: { language: "javascript", code: `const file = path.join(import.meta.dirname, "data.json");` },
    },
    {
      title: "Reassigning `exports` in CommonJS",
      explanation: "Reassigning the `exports` variable disconnects it from `module.exports`, so the module appears to export nothing.",
      wrong: { language: "javascript", code: `exports = function handler() {};` },
      right: { language: "javascript", code: `module.exports = function handler() {};` },
    },
    {
      title: "Relying on the module cache for test isolation",
      explanation: "Because modules are singletons, state from one test (a cached config, an in-memory store) leaks into the next. Export factory functions (`createApp(deps)`) instead of module-level instances, or use dependency injection.",
    },
  ],

  bestPractices: [
    "Use ES modules for new code: set `\"type\": \"module\"` in package.json and import built-ins with the `node:` prefix.",
    "Always write explicit file extensions in relative ESM imports.",
    "Export factory functions rather than module-level singletons when state must be isolated (tests, multi-tenant code).",
    "Break circular dependencies by extracting shared code into a separate module.",
    "Use dynamic `import()` for optional or heavy dependencies to speed up startup.",
    "Library authors: prefer shipping ESM only (consumers can `require(esm)` on Node 20.19+/22.12+); if you must dual-publish, keep shared state in one format to avoid the dual-package hazard.",
  ],

  interview: [
    {
      question: "What are the main differences between CommonJS and ES modules?",
      answer: "CommonJS uses require/module.exports, loads synchronously at runtime, allows conditional requires, and exports a value (a copy of primitives at export time). ESM uses static import/export declarations parsed before execution, loads asynchronously in phases (construct, link, evaluate), provides live read-only bindings, supports top-level await, requires explicit file extensions, and lacks __dirname/require. ESM is the language standard and enables static analysis such as tree shaking.",
      level: "intermediate",
    },
    {
      question: "How does Node decide whether a .js file is CommonJS or ESM?",
      answer: "It looks at the nearest parent package.json: \"type\": \"module\" means ESM, \"commonjs\" or absent means CommonJS. .mjs is always ESM and .cjs always CommonJS. Since Node 22.7, if a .js file without an explicit type contains ESM-only syntax, Node detects it and loads it as ESM. --input-type controls string input (-e / stdin).",
      level: "intermediate",
    },
    {
      question: "What happens with circular dependencies in CommonJS?",
      answer: "A module is cached before it executes. When a cycle re-requires a module that is still executing, require returns its current, partially populated module.exports. Values assigned later are missing at that moment, which can make functions undefined when called during load. ESM links bindings before evaluation, so values update later, but accessing let/const/class exports before evaluation throws a TDZ ReferenceError.",
      level: "advanced",
    },
    {
      question: "Can CommonJS code use an ES module in Node 24?",
      answer: "Yes. require(esm) is enabled by default since Node 22.12 and 20.19, returning the module namespace object, provided the ES module graph has no top-level await (otherwise ERR_REQUIRE_ASYNC_MODULE). Dynamic import() always works and returns a promise.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "mini-require",
      title: "Implement a CommonJS-style loader with a cache",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`createRequire(registry)\` that returns a \`require(name)\` function. \`registry\` maps module names to factory functions \`(exports, require, module) => void\` (the "file contents").

Behaviour must match CommonJS:
- The first \`require(name)\` creates \`module = { exports: {}, loaded: false }\`, **stores it in the cache before running the factory**, runs the factory, sets \`loaded = true\` and returns \`module.exports\`.
- Later calls return the cached \`module.exports\` without re-running the factory.
- Circular requires receive the partially filled \`module.exports\`.
- Unknown names throw an \`Error\` with message \`Cannot find module '<name>'\` and \`code\` \`"MODULE_NOT_FOUND"\`.`,
      requirements: ["Cache modules by name", "Insert into the cache before executing", "Support `module.exports` replacement", "Throw MODULE_NOT_FOUND for unknown names"],
      starter: `function createRequire(registry) {
  return function require(name) {
    const module = { exports: {}, loaded: false };
    registry[name](module.exports, require, module);
    return module.exports;
  };
}
`,
      hints: [
        "Keep a `cache` object (or Map) in the closure of `createRequire`.",
        "Check the cache first; if the name is missing from both cache and registry, create the error, set `err.code`, and throw it.",
        "Assign `cache[name] = module` *before* calling the factory so that cycles find it.",
      ],
      tests: [
        {
          description: "returns exports",
          call: `createRequire({ math: (exports) => { exports.add = (a, b) => a + b; } })("math").add(2, 3)`,
          expected: 5,
        },
        {
          description: "factory runs once (cache)",
          call: `(() => { let runs = 0; const req = createRequire({ db: (exports) => { runs++; exports.id = runs; } }); req("db"); req("db"); return [runs, req("db") === req("db")]; })()`,
          expected: [1, true],
        },
        {
          description: "module.exports replacement",
          call: `createRequire({ greet: (exports, require, module) => { module.exports = (n) => "hi " + n; } })("greet")("Ada")`,
          expected: "hi Ada",
        },
        {
          description: "circular dependency sees partial exports",
          call: `(() => { const seen = []; const req = createRequire({ a: (exports, require) => { exports.ready = false; seen.push(require("b").ready); exports.ready = true; }, b: (exports, require) => { seen.push(require("a").ready); exports.ready = true; } }); req("a"); return seen; })()`,
          expected: [false, true],
        },
        {
          description: "missing module error",
          call: `(() => { try { createRequire({})("nope"); return "no error"; } catch (e) { return [e.message, e.code]; } })()`,
          expected: ["Cannot find module 'nope'", "MODULE_NOT_FOUND"],
          hidden: true,
        },
        {
          description: "loaded flag set after execution",
          call: `(() => { let during; const req = createRequire({ m: (exports, require, module) => { during = module.loaded; } }); req("m"); return during; })()`,
          expected: false,
          hidden: true,
        },
      ],
      solution: `function createRequire(registry) {
  const cache = {};

  function require(name) {
    if (cache[name]) return cache[name].exports;

    const factory = registry[name];
    if (!factory) {
      const err = new Error("Cannot find module '" + name + "'");
      err.code = "MODULE_NOT_FOUND";
      throw err;
    }

    const module = { exports: {}, loaded: false };
    cache[name] = module;                    // cache first: enables cycles
    factory(module.exports, require, module);
    module.loaded = true;
    return module.exports;                   // may have been replaced
  }

  return require;
}`,
      explanation: "This mirrors `Module._load`: cache lookup, creation, caching *before* execution, then returning `module.exports`, which the factory may have replaced. Caching first is what makes circular requires terminate; it is also why they see partial exports. Real Node also deletes the cache entry if the module throws during loading, so a later `require` can retry.",
    },
    {
      kind: "self-check",
      id: "convert-to-esm",
      title: "Convert a CommonJS module to ESM",
      difficulty: "medium",
      language: "javascript",
      prompt: `Convert this file to an ES module named \`config.js\` in a package with \`"type": "module"\`. Keep the same behaviour.

\`\`\`js
const fs = require("fs");
const path = require("path");
const defaults = require("./defaults.json");

function load(name) {
  const file = path.join(__dirname, "env", name + ".json");
  return { ...defaults, ...JSON.parse(fs.readFileSync(file, "utf8")) };
}

module.exports = { load };
module.exports.version = require("./package.json").version;
\`\`\``,
      requirements: ["Use `import`/`export` with `node:` prefixes", "Replace `__dirname`", "Import JSON correctly"],
      hints: ["JSON needs an import attribute: `with { type: \"json\" }`.", "`import.meta.dirname` replaces `__dirname`."],
      checklist: [
        "Uses `import fs from \"node:fs\"` and `import path from \"node:path\"`",
        "Imports JSON with `with { type: \"json\" }` (or reads it with `fs`)",
        "Uses `import.meta.dirname` instead of `__dirname`",
        "Exports `load` and `version` as named exports",
        "Callers change from `require(\"./config\")` to `import { load } from \"./config.js\"` (with the extension)",
      ],
      solution: `import fs from "node:fs";
import path from "node:path";
import defaults from "./defaults.json" with { type: "json" };
import pkg from "./package.json" with { type: "json" };

export function load(name) {
  const file = path.join(import.meta.dirname, "env", name + ".json");
  return { ...defaults, ...JSON.parse(fs.readFileSync(file, "utf8")) };
}

export const version = pkg.version;`,
      explanation: "ESM has no `require`, `__dirname` or `module.exports`. JSON modules need the `type: \"json\"` import attribute (a security measure so a server cannot swap JSON for executable JavaScript). Named exports replace properties on `module.exports`.",
    },
  ],

  quiz: [
    {
      id: "q-exports-reassign",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `require(\"./m.cjs\")` return?",
      code: { language: "javascript", code: `// m.cjs\nexports.a = 1;\nexports = { b: 2 };` },
      options: ["{ a: 1 }", "{ b: 2 }", "{ a: 1, b: 2 }", "{}"],
      answer: 0,
      explanation: "`exports.a = 1` mutates the object shared with `module.exports`; reassigning `exports` only changes the local variable.",
    },
    {
      id: "q-type-module",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "A package.json contains `\"type\": \"module\"`. How is `utils.cjs` in that package loaded?",
      options: ["As an ES module", "As CommonJS", "It fails to load", "Based on its syntax"],
      answer: 1,
      explanation: "`.cjs` is always CommonJS and `.mjs` always ESM, regardless of the `type` field, which only affects `.js` (and `.ts`) files.",
    },
    {
      id: "q-live",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In ESM, if a module exports `let count` and later increments it, importers see the updated value.",
      answer: true,
      explanation: "ESM imports are live bindings to the exporter's variables (read-only for the importer).",
    },
    {
      id: "q-dirname-esm",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "In an ES module on Node 24, what expression replaces CommonJS `__dirname`?",
      accepted: ["import.meta.dirname"],
      explanation: "`import.meta.dirname` and `import.meta.filename` were added in Node 20.11/21.2.",
    },
    {
      id: "q-require-esm",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "In Node 24, CommonJS code calls `require(\"./plugin.mjs\")` and gets `ERR_REQUIRE_ASYNC_MODULE`. What is the most likely cause?",
      options: ["require can never load ESM", "plugin.mjs (or one of its imports) uses top-level await", "The file extension should be .js", "The --experimental-require-module flag is missing"],
      answer: 1,
      optionNotes: ["require(esm) is enabled by default since 22.12 / 20.19.", null, "The extension is fine.", "The flag is no longer needed."],
      explanation: "Synchronous require cannot wait for top-level await. Use `await import(\"./plugin.mjs\")` instead.",
    },
  ],

  recap: [
    "CommonJS: `require`/`module.exports`, synchronous, wrapped in a function, cached by filename.",
    "ESM: static `import`/`export`, construct → link → evaluate, live bindings, top-level await, explicit extensions.",
    "`.mjs` = ESM, `.cjs` = CJS, `.js` follows package.json `\"type\"`.",
    "Modules are singletons via the cache; cycles give partial exports (CJS) or TDZ errors (ESM).",
    "Node 24 supports `require(esm)` for graphs without top-level await; `import()` works everywhere.",
  ],

  flashcards: [
    { id: "fc-wrapper", kind: "definition", front: "What is the CommonJS module wrapper?", back: "`(function (exports, require, module, __filename, __dirname) { … })`: gives each file its own scope and injects those five variables." },
    { id: "fc-cache", kind: "concept", front: "Why is a module evaluated only once?", back: "Both loaders cache modules (CJS by filename, ESM by URL); later imports return the cached exports." },
    { id: "fc-esm-phases", kind: "interview", front: "Three phases of ESM loading?", back: "Construction (resolve, fetch, parse), linking (connect live bindings), evaluation (run top-level code, dependencies first)." },
    { id: "fc-ext", kind: "mistake", front: "`import x from \"./utils\"` fails in Node ESM. Why?", back: "ESM requires the full file extension: `./utils.js`." },
  ],

  references: [
    { label: "Node.js: Modules (CommonJS)", url: "https://nodejs.org/api/modules.html" },
    { label: "Node.js: ECMAScript modules", url: "https://nodejs.org/api/esm.html" },
    { label: "Node.js: Packages (type, exports)", url: "https://nodejs.org/api/packages.html" },
    { label: "MDN: JavaScript modules", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: npm and package.json                                              */
/* -------------------------------------------------------------------------- */

const npmAndPackageJson: Lesson = {
  slug: "npm-and-package-json",
  title: "npm and package.json: Dependencies, Semver, Scripts and Exports",
  level: "intermediate",
  minutes: 35,
  summary: "Manage dependencies with npm: package.json fields, semantic versioning ranges, lockfiles, npm ci, scripts, the exports map and supply-chain safety.",
  objectives: [
    "Read and write the important package.json fields (type, exports, scripts, engines, dependencies)",
    "Interpret semver ranges such as ^1.4.2 and ~1.4.2, including 0.x caret rules",
    "Explain the roles of package-lock.json and `npm ci` in reproducible builds",
    "Apply supply-chain hygiene: audit, lifecycle scripts, overrides, provenance",
  ],
  keyConcepts: ["Registry", "package.json", "Semantic versioning", "Caret and tilde ranges", "package-lock.json", "npm ci", "devDependencies vs peerDependencies", "npm scripts", "exports map", "Supply-chain security"],

  what: `**npm** is Node's default package manager (npm 11 ships with Node 24). It consists of:

- the **registry** (registry.npmjs.org), which hosts millions of packages;
- the **CLI**, which installs packages into \`node_modules\`, runs scripts and publishes packages.

Every Node project (and every package) is described by a **\`package.json\`** file: its name, version, module type, entry points, scripts, and the dependencies it needs with allowed version ranges. A generated **\`package-lock.json\`** records the exact resolved version and integrity hash of every package in the tree.

Alternatives such as **pnpm** (content-addressed store, strict isolation) and **Yarn** use the same registry and \`package.json\` format.`,

  why: `Without a package manager you would copy library code by hand and never get security fixes. With one, you inherit new problems that production teams must manage:

- **Reproducibility**: "works on my machine" when two installs resolve \`^4.18.0\` to different versions. Lockfiles plus \`npm ci\` solve this.
- **Supply-chain attacks**: malicious versions of popular packages, typosquatting (\`expresss\`), and \`postinstall\` scripts that steal tokens. These are real and recurring incidents.
- **Bloat and conflicts**: duplicate versions, peer dependency mismatches, huge Docker images from \`devDependencies\`.
- **Library publishing**: the \`exports\` field decides what consumers can import and which file each runtime/format gets.`,

  how: `\`npm install\`:

1. Reads \`package.json\` (and the lockfile, if present).
2. Builds the **ideal dependency tree**: for each dependency, picks the highest version satisfying its range, recursively. Since npm 3, packages are **hoisted** into a mostly flat \`node_modules\`; conflicting versions are nested under the package that needs them.
3. Fetches tarballs (from cache or registry), verifies their **integrity** (SHA-512) and extracts them.
4. Runs lifecycle scripts (\`preinstall\`, \`install\`, \`postinstall\`) of dependencies, unless disabled.
5. Writes \`package-lock.json\` with exact versions, resolved URLs and integrity hashes.

\`npm ci\` is the CI/production variant: it **deletes \`node_modules\`**, installs exactly what the lockfile says, and **fails** if the lockfile and \`package.json\` disagree. It never modifies the lockfile.

**Semantic versioning** (\`MAJOR.MINOR.PATCH\`): breaking changes bump MAJOR, new backwards-compatible features bump MINOR, fixes bump PATCH. Ranges in \`package.json\` express which future versions you accept:

| Range | Means | Example matches |
|---|---|---|
| \`1.4.2\` | exactly | 1.4.2 |
| \`~1.4.2\` | patch updates | ≥1.4.2 <1.5.0 |
| \`^1.4.2\` | minor + patch (default for \`npm install x\`) | ≥1.4.2 <2.0.0 |
| \`^0.4.2\` | 0.x: caret locks the minor | ≥0.4.2 <0.5.0 |
| \`^0.0.3\` | 0.0.x: caret locks the patch | ≥0.0.3 <0.0.4 |
| \`>=2.1.0 <3\` | explicit comparator set | 2.1.0 … 2.x |`,

  subtopics: [
    {
      title: "Essential package.json fields",
      body: `- \`name\`, \`version\`: identity (required to publish).
- \`type\`: \`"module"\` makes \`.js\` files ESM.
- \`exports\`: the public entry points and conditional resolution (replaces \`main\` for modern packages; also **blocks** deep imports of files not listed).
- \`main\`: legacy entry point used when \`exports\` is absent.
- \`bin\`: executables installed into \`node_modules/.bin\`.
- \`scripts\`: commands for \`npm run <name>\` / \`node --run <name>\`.
- \`dependencies\`: needed at runtime. \`devDependencies\`: build/test tools only. \`peerDependencies\`: the *host* must provide it (plugins for React, ESLint, …); npm 7+ installs peers automatically. \`optionalDependencies\`: install failures are tolerated.
- \`engines\`: supported Node versions (\`"node": ">=24"\`); with \`engine-strict\` npm refuses to install on others.
- \`files\`: whitelist of files to publish. \`private: true\`: prevents accidental publishing.
- \`overrides\`: force a transitive dependency version (e.g. to patch a vulnerability).
- \`workspaces\`: monorepo packages linked together.`,
      code: {
        language: "json",
        filename: "package.json",
        code: `{
  "name": "orders-api",
  "version": "1.3.0",
  "private": true,
  "type": "module",
  "engines": { "node": ">=24" },
  "scripts": {
    "dev": "node --watch --env-file=.env src/server.ts",
    "test": "node --test",
    "lint": "eslint .",
    "pretest": "npm run lint"
  },
  "dependencies": { "fastify": "^5.2.0", "pg": "^8.13.0" },
  "devDependencies": { "eslint": "^9.20.0", "typescript": "^5.7.0" },
  "overrides": { "cross-spawn": "^7.0.6" }
}`,
      },
    },
    {
      title: "Lockfiles and npm ci",
      body: `Commit \`package-lock.json\`. It pins the entire tree (including transitive dependencies you never listed), so every developer, CI run and Docker build installs the same bytes, verified by integrity hashes.

Use \`npm install <pkg>\` to add or change dependencies (updates both files) and \`npm ci\` in CI and Dockerfiles. For production images, \`npm ci --omit=dev\` skips \`devDependencies\`. \`npm outdated\` shows available updates; \`npm update\` moves versions within your ranges; tools such as Renovate or Dependabot open PRs for updates.`,
    },
    {
      title: "npm scripts and lifecycle hooks",
      body: `\`npm run <script>\` runs a shell command with \`node_modules/.bin\` on the \`PATH\`, so locally installed CLIs work without \`npx\`. For script \`x\`, npm also runs \`prex\` before and \`postx\` after it. \`npm test\`, \`npm start\` are shortcuts. Arguments after \`--\` are forwarded: \`npm test -- --test-only\`.

\`node --run <script>\` (Node 22+) runs a script with much lower overhead, but **does not run pre/post hooks**. \`npx <pkg>\` runs a package's binary, downloading it temporarily if needed.`,
    },
    {
      title: "The exports map and conditional exports",
      body: `\`exports\` defines the package's public interface. Keys are **subpaths** (\`"."\`, \`"./utils"\`) and values may be **condition objects** resolved in key order. Node supports the conditions \`"node"\`, \`"import"\`, \`"require"\`, \`"module-sync"\`, \`"default"\` (always last), and tools add others (\`"types"\`, \`"browser"\`, \`"development"\`). Subpath patterns with \`*\` map many files at once. Anything not listed cannot be imported: \`ERR_PACKAGE_PATH_NOT_EXPORTED\`.`,
      code: {
        language: "json",
        code: `{
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js",
      "require": "./dist/index.cjs"
    },
    "./utils/*": "./dist/utils/*.js",
    "./package.json": "./package.json"
  }
}`,
      },
    },
    {
      title: "Supply-chain safety",
      body: `- Review new dependencies: maintenance, download counts, size, install scripts. Fewer dependencies is better.
- \`npm audit\` reports known vulnerabilities; \`npm audit signatures\` verifies registry signatures and provenance attestations.
- Consider \`npm ci --ignore-scripts\` (or \`ignore-scripts=true\` in \`.npmrc\`) and allow-list packages that truly need install scripts; pnpm blocks dependency build scripts by default.
- Publish with \`npm publish --provenance\` from CI so consumers can verify where a package was built.
- Never commit \`.npmrc\` files containing auth tokens; use short-lived, scoped tokens or trusted publishing (OIDC).`,
    },
  ],

  syntax: {
    body: "Everyday npm commands:",
    code: {
      language: "bash",
      code: `npm init -y                     # create package.json
npm install fastify             # add a runtime dependency (^ range)
npm install -D typescript       # add a devDependency
npm install pg@8.13.1 -E        # exact version (no range)
npm uninstall left-pad
npm ci                          # clean, lockfile-exact install (CI, Docker)
npm ci --omit=dev               # production install
npm run build                   # run a script (with pre/post hooks)
node --run build                # faster, no pre/post hooks
npx eslint .                    # run a package binary
npm outdated && npm update      # see / apply updates within ranges
npm audit                       # known vulnerabilities
npm ls express                  # why is this package installed?
npm pkg set type=module         # edit package.json from the CLI`,
    },
  },

  examples: [
    {
      id: "semver-ranges",
      title: "Which versions does a range accept?",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const parse = (v) => v.split(".").map(Number);
const cmp = (a, b) => {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
};

function caretUpperBound([major, minor, patch]) {
  if (major > 0) return [major + 1, 0, 0];
  if (minor > 0) return [0, minor + 1, 0];
  return [0, 0, patch + 1];
}

const available = ["1.4.1", "1.4.2", "1.4.9", "1.5.0", "1.9.3", "2.0.0"];
const base = parse("1.4.2");

const caret = available.filter((v) => cmp(parse(v), base) >= 0 && cmp(parse(v), caretUpperBound(base)) < 0);
const tilde = available.filter((v) => cmp(parse(v), base) >= 0 && cmp(parse(v), [base[0], base[1] + 1, 0]) < 0);

console.log("^1.4.2 accepts:", caret.join(", "));
console.log("~1.4.2 accepts:", tilde.join(", "));
console.log("^0.4.2 upper bound:", caretUpperBound(parse("0.4.2")).join("."));`,
      expectedOutput: `^1.4.2 accepts: 1.4.2, 1.4.9, 1.5.0, 1.9.3
~1.4.2 accepts: 1.4.2, 1.4.9
^0.4.2 upper bound: 0.5.0`,
      explanation: "Caret allows changes that do not modify the left-most non-zero component; tilde allows patch-level changes only. For 0.x versions the minor component acts like the major (pre-1.0 APIs are considered unstable), so `^0.4.2` stops before `0.5.0`. npm picks the **highest** accepted version when installing.",
    },
    {
      id: "script-lifecycle",
      title: "How npm orders pre/post scripts",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const scripts = {
  pretest: "npm run lint",
  lint: "eslint .",
  test: "node --test",
  posttest: "echo done",
};

function npmRun(name, depth = 0) {
  const order = [];
  const visit = (script) => {
    if (!(script in scripts)) return;
    order.push(script + ": " + scripts[script]);
    const nested = scripts[script].match(/^npm run (\\S+)$/);
    if (nested) visit(nested[1]);
  };
  visit("pre" + name);
  visit(name);
  visit("post" + name);
  return order;
}

console.log(npmRun("test").join("\\n"));`,
      expectedOutput: `pretest: npm run lint
lint: eslint .
test: node --test
posttest: echo done`,
      explanation: "`npm run test` runs `pretest`, which itself runs `lint`, then `test`, then `posttest`. If any step exits non-zero the chain stops, which is why `pretest` is a common place for linting. `node --run test` would run only `node --test`, skipping the hooks.",
    },
    {
      id: "dependency-tree",
      title: "Advanced: reading `npm ls` and fixing a vulnerable transitive dependency",
      level: "advanced",
      language: "bash",
      code: `$ npm ls cross-spawn
orders-api@1.3.0
├─┬ eslint@9.20.0
│ └── cross-spawn@7.0.3
└─┬ some-cli@2.1.0
  └── cross-spawn@6.0.5

$ npm audit
cross-spawn  <7.0.5  Severity: high  Regular Expression Denial of Service
fix available via \`npm audit fix\`

# some-cli pins ^6, so audit fix cannot help. Force a patched version:
$ npm pkg set overrides.cross-spawn=^7.0.6
$ npm install && npm ls cross-spawn
orders-api@1.3.0
├─┬ eslint@9.20.0
│ └── cross-spawn@7.0.6 overridden
└─┬ some-cli@2.1.0
  └── cross-spawn@7.0.6 overridden`,
      explanation: "Two packages depend on different major versions of `cross-spawn`, so npm nests them. When a transitive dependency is vulnerable and the parent has not updated, `overrides` forces a version across the tree. Test carefully: overriding across a major version can break the parent package.",
    },
  ],

  internals: `### How npm lays out node_modules

npm (since v3) computes an "ideal tree" with **Arborist** and hoists each package as high as possible without conflicts. If \`a\` needs \`lodash@4\` and \`b\` needs \`lodash@3\`, one version is hoisted to \`node_modules/lodash\` and the other is nested at \`node_modules/b/node_modules/lodash\`. Hoisting creates **phantom dependencies**: your code can \`require\` packages you never declared because they happen to be hoisted. pnpm prevents this with a symlinked, non-flat layout backed by a global content-addressable store.

### The lockfile (lockfileVersion 3)

\`package-lock.json\` lists every installed path under \`"packages"\` with \`version\`, \`resolved\` (tarball URL) and \`integrity\` (Subresource Integrity SHA-512). \`npm ci\` verifies tarball hashes against \`integrity\`, so a tampered registry response fails the install.

### How Node uses package.json at runtime

Node itself reads only a few fields: \`type\`, \`exports\`, \`imports\` (private \`#internal\` specifiers), \`main\` and \`name\` (self-referencing). It walks up from a file to the nearest \`package.json\` to decide \`type\`, and caches parsed package.json files. \`dependencies\` and \`scripts\` are npm concepts that Node ignores (except \`node --run\`).`,

  mistakes: [
    {
      title: "Not committing the lockfile, or using npm install in CI",
      explanation: "Without a lockfile (or with `npm install` in CI, which may update it) builds can pull new transitive versions between runs, including a compromised one. Commit `package-lock.json` and use `npm ci`.",
      wrong: { language: "dockerfile", code: `COPY package.json .\nRUN npm install` },
      right: { language: "dockerfile", code: `COPY package.json package-lock.json ./\nRUN npm ci --omit=dev` },
    },
    {
      title: "Putting build tools in dependencies (or runtime libraries in devDependencies)",
      explanation: "`npm ci --omit=dev` removes devDependencies in production. A runtime library in devDependencies crashes at startup with `Cannot find module`; build tools in dependencies bloat images and attack surface.",
    },
    {
      title: "Assuming ^0.x behaves like ^1.x",
      explanation: "`^0.3.1` does not accept `0.4.0`. Pre-1.0 packages can break on minor bumps, so npm's caret treats the minor as breaking.",
    },
    {
      title: "Importing undocumented deep paths",
      explanation: "If a package defines `exports`, deep imports like `pkg/lib/internal.js` throw `ERR_PACKAGE_PATH_NOT_EXPORTED`. Only use documented entry points.",
      wrong: { language: "javascript", code: `import helper from "some-lib/dist/internal/helper.js";` },
      right: { language: "javascript", code: `import { helper } from "some-lib";` },
    },
  ],

  bestPractices: [
    "Commit `package-lock.json`; use `npm ci` in CI and Docker builds, `npm ci --omit=dev` for production images.",
    "Set `engines.node` and `private: true` for applications.",
    "Keep dependencies minimal; prefer built-ins (`fetch`, `node:test`, `parseArgs`, `--env-file`) over packages.",
    "Run `npm audit` in CI and automate updates with Renovate or Dependabot.",
    "Disable or allow-list install scripts for untrusted dependencies.",
    "Library authors: define `exports` (with `types` first), publish with provenance, and list only built files in `files`.",
  ],

  interview: [
    {
      question: "What is the difference between `npm install` and `npm ci`?",
      answer: "`npm install` resolves ranges from package.json, may update package-lock.json and keeps the existing node_modules. `npm ci` requires a lockfile, deletes node_modules, installs exactly the locked versions (verifying integrity), never writes the lockfile and fails if package.json and the lockfile are out of sync. Use `npm ci` for reproducible CI and production builds.",
      level: "beginner",
    },
    {
      question: "Explain ^ and ~ in semver ranges.",
      answer: "`~1.4.2` allows patch updates (>=1.4.2 <1.5.0). `^1.4.2` allows minor and patch updates (>=1.4.2 <2.0.0), i.e. anything that does not change the left-most non-zero component. So `^0.4.2` means >=0.4.2 <0.5.0 and `^0.0.3` means exactly 0.0.3 up to <0.0.4.",
      level: "beginner",
    },
    {
      question: "When would you use peerDependencies?",
      answer: "For plugins or libraries that must share a single instance of a host package with the application, e.g. a React component library (react), an ESLint plugin (eslint) or a Fastify plugin. Declaring the host as a peer prevents a second copy being installed, which would break singletons, context or instanceof checks. npm 7+ installs peers automatically and reports conflicts.",
      level: "intermediate",
    },
    {
      question: "What does the `exports` field in package.json do?",
      answer: "It declares the package's public entry points and maps each subpath to a file, optionally by condition (import, require, node, types, default). Node resolves conditions in object key order. It also encapsulates the package: subpaths that are not listed cannot be imported (ERR_PACKAGE_PATH_NOT_EXPORTED). It takes precedence over `main`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "semver-satisfies",
      title: "Implement semver `satisfies` for exact, ~ and ^ ranges",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`satisfies(version, range)\` for plain \`MAJOR.MINOR.PATCH\` versions (no pre-release tags). Support:
- exact: \`"1.2.3"\`
- tilde: \`"~1.2.3"\` → \`>=1.2.3 <1.3.0\`
- caret: \`"^1.2.3"\` → \`>=1.2.3 <2.0.0\`; \`"^0.2.3"\` → \`>=0.2.3 <0.3.0\`; \`"^0.0.3"\` → \`>=0.0.3 <0.0.4\``,
      requirements: ["Compare numerically, not as strings", "Implement npm's 0.x caret rules", "Return a boolean"],
      input: `satisfies("1.9.0", "^1.4.2")`,
      expectedOutput: "true",
      starter: `function satisfies(version, range) {
  // String comparison is wrong: "1.10.0" < "1.9.0" as strings.
  return version >= range.replace(/[\\^~]/, "");
}
`,
      hints: [
        "Parse with `v.split(\".\").map(Number)` and write a `compare(a, b)` that returns negative/zero/positive.",
        "Compute a lower bound (the range's version) and an exclusive upper bound depending on the operator.",
        "Caret upper bound: bump the first non-zero component (or the patch if all are zero) and zero the rest.",
      ],
      tests: [
        { description: "caret accepts minor bump", call: `satisfies("1.9.0", "^1.4.2")`, expected: true },
        { description: "caret rejects major bump", call: `satisfies("2.0.0", "^1.4.2")`, expected: false },
        { description: "numeric comparison: 1.10.0 is newer than 1.4.2", call: `satisfies("1.10.0", "^1.4.2")`, expected: true },
        { description: "tilde rejects minor bump", call: `satisfies("1.5.0", "~1.4.2")`, expected: false },
        { description: "below lower bound", call: `satisfies("1.4.1", "~1.4.2")`, expected: false },
        { description: "^0.x locks the minor", call: `[satisfies("0.2.9", "^0.2.3"), satisfies("0.3.0", "^0.2.3")]`, expected: [true, false], hidden: true },
        { description: "^0.0.x locks the patch; exact match", call: `[satisfies("0.0.4", "^0.0.3"), satisfies("1.2.3", "1.2.3"), satisfies("1.2.4", "1.2.3")]`, expected: [false, true, false], hidden: true },
      ],
      solution: `function satisfies(version, range) {
  const parse = (v) => v.split(".").map(Number);
  const compare = (a, b) => {
    for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i];
    return 0;
  };

  const v = parse(version);
  const op = range[0] === "^" || range[0] === "~" ? range[0] : "";
  const base = parse(op ? range.slice(1) : range);
  const [major, minor, patch] = base;

  if (op === "") return compare(v, base) === 0;

  let upper;
  if (op === "~") upper = [major, minor + 1, 0];
  else if (major > 0) upper = [major + 1, 0, 0];
  else if (minor > 0) upper = [0, minor + 1, 0];
  else upper = [0, 0, patch + 1];

  return compare(v, base) >= 0 && compare(v, upper) < 0;
}`,
      explanation: "Every range desugars to a half-open interval `[lower, upper)`. Numeric comparison of each component is essential: string comparison would rank `1.10.0` below `1.9.0`. The caret rule bumps the left-most non-zero component, which is how npm treats 0.x minors and 0.0.x patches as potentially breaking. The real `semver` package adds pre-release tags, `x` ranges, hyphen ranges and `||` unions.",
    },
    {
      kind: "code",
      id: "resolve-exports",
      title: "Resolve a package `exports` map",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`resolveExports(exportsField, subpath, conditions)\` returning the target file path, or \`null\` if the subpath is not exported.

- \`exportsField\` may be a **string** (equivalent to \`{ ".": thatString }\`) or an object whose keys are subpaths (\`"."\`, \`"./utils"\`, \`"./features/*"\`).
- A value is either a string target or a **conditions object**; walk its keys **in order** and pick the first key that is \`"default"\` or included in the \`conditions\` array. Condition objects may be nested.
- A subpath pattern with a single \`*\` matches any string in that position; substitute the matched text into the \`*\` of the target.`,
      requirements: ["Support string shorthand", "Exact subpaths before patterns", "Conditions resolved in key order, nested allowed", "Return null when nothing matches"],
      input: `resolveExports({ ".": { import: "./index.js", require: "./index.cjs" } }, ".", ["node", "require"])`,
      expectedOutput: `"./index.cjs"`,
      starter: `function resolveExports(exportsField, subpath, conditions) {
  return exportsField[subpath] ?? null;
}
`,
      hints: [
        "Normalise: `const map = typeof exportsField === \"string\" ? { \".\": exportsField } : exportsField;`",
        "Write `pick(target)`: if string return it; if object, loop `Object.entries` and return `pick(value)` for the first matching key whose result is not null.",
        "For patterns, split the key at `*` into prefix and suffix; if the subpath starts with the prefix and ends with the suffix, the middle is the match.",
      ],
      tests: [
        { description: "conditions in key order (require)", call: `resolveExports({ ".": { import: "./index.js", require: "./index.cjs" } }, ".", ["node", "require"])`, expected: "./index.cjs" },
        { description: "string shorthand", call: `resolveExports("./main.js", ".", ["import"])`, expected: "./main.js" },
        { description: "unexported subpath", call: `resolveExports({ ".": "./index.js" }, "./internal", ["import"])`, expected: null },
        { description: "pattern substitution", call: `resolveExports({ "./features/*": "./dist/features/*.js" }, "./features/auth", ["import"])`, expected: "./dist/features/auth.js" },
        { description: "default fallback and nesting", call: `resolveExports({ ".": { node: { import: "./node.mjs", default: "./node.cjs" }, default: "./browser.js" } }, ".", ["node", "require"])`, expected: "./node.cjs", hidden: true },
        { description: "no matching condition", call: `resolveExports({ ".": { import: "./index.js" } }, ".", ["require"])`, expected: null, hidden: true },
      ],
      solution: `function resolveExports(exportsField, subpath, conditions) {
  const map = typeof exportsField === "string" ? { ".": exportsField } : exportsField;

  function pick(target) {
    if (typeof target === "string") return target;
    if (target && typeof target === "object") {
      for (const [key, value] of Object.entries(target)) {
        if (key === "default" || conditions.includes(key)) {
          const result = pick(value);
          if (result !== null) return result;
        }
      }
    }
    return null;
  }

  if (subpath in map) return pick(map[subpath]);

  for (const [key, value] of Object.entries(map)) {
    const star = key.indexOf("*");
    if (star === -1) continue;
    const prefix = key.slice(0, star);
    const suffix = key.slice(star + 1);
    if (subpath.startsWith(prefix) && subpath.endsWith(suffix) && subpath.length >= prefix.length + suffix.length) {
      const match = subpath.slice(prefix.length, subpath.length - suffix.length);
      const target = pick(value);
      return target === null ? null : target.replace("*", match);
    }
  }
  return null;
}`,
      explanation: "This is a simplified version of Node's `PACKAGE_EXPORTS_RESOLVE` algorithm. Key order in condition objects is significant (that is why `\"types\"` must come first for TypeScript and `\"default\"` last). Returning `null` for unlisted subpaths models encapsulation: Node throws `ERR_PACKAGE_PATH_NOT_EXPORTED`. Real Node also picks the longest matching pattern when several match and validates that targets start with `./`.",
    },
  ],

  quiz: [
    {
      id: "q-caret-zero",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which version satisfies `^0.3.1`?",
      options: ["0.4.0", "0.3.9", "1.0.0", "0.3.0"],
      answer: 1,
      explanation: "For 0.x versions the caret locks the minor: `^0.3.1` means >=0.3.1 <0.4.0.",
    },
    {
      id: "q-npm-ci",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about `npm ci` are true? (Select all that apply)",
      options: ["It deletes node_modules before installing", "It updates package-lock.json to the newest versions", "It fails if package.json and the lockfile disagree", "It verifies package integrity hashes"],
      answers: [0, 2, 3],
      explanation: "`npm ci` is a clean, lockfile-exact install. It never writes the lockfile.",
    },
    {
      id: "q-prod-crash",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "After switching the Dockerfile to `npm ci --omit=dev`, the container crashes with `Cannot find module 'zod'`. What is wrong?",
      options: ["zod does not support Node 24", "zod is listed in devDependencies but is used at runtime", "--omit=dev also removes dependencies", "The lockfile is missing"],
      answer: 1,
      explanation: "Runtime libraries must be in `dependencies`; `--omit=dev` skips devDependencies.",
    },
    {
      id: "q-node-run",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`node --run test` runs the `pretest` and `posttest` scripts just like `npm run test`.",
      answer: false,
      explanation: "`node --run` is a fast script runner that intentionally skips pre/post lifecycle hooks.",
    },
    {
      id: "q-exports-error",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Importing a subpath that a package's `exports` map does not list throws which error code?",
      accepted: ["ERR_PACKAGE_PATH_NOT_EXPORTED"],
      explanation: "`exports` encapsulates the package; only listed subpaths are importable.",
    },
  ],

  recap: [
    "package.json describes the project; package-lock.json pins every installed version with integrity hashes.",
    "Semver ranges: `~` patch updates, `^` minor + patch (0.x: caret locks the minor).",
    "Use `npm ci` (and `--omit=dev` for production) for reproducible installs.",
    "dependencies = runtime, devDependencies = tooling, peerDependencies = provided by the host.",
    "`exports` defines public entry points with ordered conditions and blocks deep imports.",
    "Treat dependencies as supply-chain risk: audit, minimise, control install scripts.",
  ],

  flashcards: [
    { id: "fc-semver", kind: "definition", front: "What do MAJOR.MINOR.PATCH bumps mean?", back: "MAJOR: breaking change. MINOR: backwards-compatible feature. PATCH: backwards-compatible fix." },
    { id: "fc-ci", kind: "syntax", front: "Production install command for a Docker image?", back: "`npm ci --omit=dev` (with package-lock.json copied first)." },
    { id: "fc-peer", kind: "concept", front: "Why do plugins declare peerDependencies?", back: "So the host application provides a single shared instance of the host library (React, ESLint…) instead of a duplicate copy." },
    { id: "fc-phantom", kind: "mistake", front: "What is a phantom dependency?", back: "A package your code imports without declaring it, working only because npm hoisted it into node_modules." },
  ],

  references: [
    { label: "npm Docs: package.json", url: "https://docs.npmjs.com/cli/v11/configuring-npm/package-json" },
    { label: "npm Docs: npm ci", url: "https://docs.npmjs.com/cli/v11/commands/npm-ci" },
    { label: "Semantic Versioning 2.0.0", url: "https://semver.org/" },
    { label: "Node.js: Packages (exports, conditions)", url: "https://nodejs.org/api/packages.html" },
  ],
};

const modulesAndNpm: Module = {
  slug: "modules-and-npm",
  title: "Modules and npm",
  level: "intermediate",
  introduction: `Real applications are made of many files and hundreds of packages. This module covers how Node loads code (CommonJS and ES modules, resolution, caching, cycles and interop, including Node 24's \`require(esm)\`) and how npm manages dependencies (package.json fields, semver ranges, lockfiles, scripts, the \`exports\` map and supply-chain hygiene).`,
  objectives: [
    "Explain how CommonJS and ES modules are resolved, loaded, cached and linked",
    "Choose and configure the right module format for a project",
    "Manage dependencies reproducibly with semver ranges, lockfiles and npm ci",
    "Define package entry points with the exports map and reduce supply-chain risk",
  ],
  lessons: [commonjsAndEsm, npmAndPackageJson],
  quiz: [
    {
      id: "m-mod-singleton",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Two route files both `import { pool } from \"./db.js\"`. How many database pools are created?",
      options: ["Two, one per import", "One: the module is evaluated once and cached", "Zero until `pool.connect()` is called", "It depends on the import order"],
      answer: 1,
      explanation: "Modules are evaluated once per resolved URL/filename and cached; every importer shares the same instance.",
    },
    {
      id: "m-mod-tla",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Top-level `await` can be used in CommonJS files.",
      answer: false,
      explanation: "Top-level await is an ES module feature. In CommonJS, wrap code in an async function.",
    },
    {
      id: "m-mod-tilde",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which versions does `~2.3.0` allow?",
      options: [">=2.3.0 <2.4.0", ">=2.3.0 <3.0.0", "Only 2.3.0", ">=2.0.0 <3.0.0"],
      answer: 0,
      explanation: "Tilde allows patch-level updates within the given minor.",
    },
    {
      id: "m-mod-ext",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A project with `\"type\": \"module\"` fails with `ERR_MODULE_NOT_FOUND` on `import { db } from \"./db\"`, although `db.js` exists. Fix?",
      options: ["Rename db.js to db.cjs", "Use `import { db } from \"./db.js\"`", "Use require instead", "Add db to dependencies"],
      answer: 1,
      explanation: "ESM resolution requires explicit file extensions for relative imports.",
    },
  ],
  assignment: {
    title: "Publish-ready utility package",
    brief: "Create a small utility package (e.g. `slugify` and `formatBytes`) that is consumable from both ESM and CommonJS, has tests, and follows npm best practices.",
    requirements: [
      "Write the package as ESM with `\"type\": \"module\"` and an `exports` map exposing `.` and `./format`",
      "Add `engines`, `files`, `scripts.test` (using `node --test`) and a committed lockfile",
      "Demonstrate consumption from a CommonJS app via `require()` (Node 24 require(esm)) and from an ESM app via `import`",
      "Show that importing an unexported deep path fails with ERR_PACKAGE_PATH_NOT_EXPORTED",
    ],
    acceptanceCriteria: [
      "`npm pack --dry-run` lists only the intended files",
      "Both consumer apps print the same results",
      "`npm ci && npm test` passes on a clean checkout",
      "The README documents the semver policy for the package",
    ],
    stretchGoals: ["Publish to a local registry (Verdaccio) with `--provenance` disabled and install it from a third project"],
  },
  summary: [
    "CommonJS wraps files in a function, loads synchronously and caches by filename; ESM loads in construct/link/evaluate phases with live bindings.",
    "File type is decided by extension and package.json `type`; Node 24 supports `require(esm)` without top-level await.",
    "npm resolves semver ranges into a lockfile; `npm ci` reproduces it exactly.",
    "The `exports` map defines a package's public API with ordered conditions.",
    "Dependencies are a supply-chain risk: minimise, audit and control install scripts.",
  ],
};

export default modulesAndNpm;
