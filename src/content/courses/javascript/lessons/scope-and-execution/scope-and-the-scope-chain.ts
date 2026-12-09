import type { Lesson } from "@/types/content";

const scopeAndTheScopeChain: Lesson = {
  slug: "scope-and-the-scope-chain",
  title: "Scope and the Scope Chain: Global, Function, Block and Lexical Scope",
  level: "intermediate",
  minutes: 30,
  summary: "Learn where a variable is visible, how the engine resolves a name by walking the scope chain, and why JavaScript scope is decided by where code is written, not where it is called.",
  objectives: [
    "Distinguish global, module, function and block scope",
    "Explain lexical (static) scoping and contrast it with dynamic scoping",
    "Trace how the engine resolves an identifier through the scope chain",
    "Recognise shadowing, accidental globals and per-iteration loop bindings",
  ],
  keyConcepts: ["Scope", "Global object and globalThis", "Function scope", "Block scope", "Lexical scope", "Scope chain", "Shadowing", "Implicit globals"],

  what: `**Scope** is the region of a program in which a name (a variable, constant, function or class) can be referenced. Every identifier you write is looked up in a scope.

JavaScript has four kinds of scope you meet every day:

- **Global scope**: names declared at the top level of a classic script, visible everywhere.
- **Module scope**: the top level of an ES module, private to that file.
- **Function scope**: names declared inside a function, visible only inside it.
- **Block scope**: names declared with \`let\`, \`const\` or \`class\` inside \`{ ... }\`, visible only inside that block.

Scopes nest. When a name is not found in the current scope, the engine looks in the enclosing scope, then its enclosing scope, and so on up to the global scope. That ordered list of scopes is the **scope chain**.`,

  why: `Scope is how a program keeps names from colliding and data from leaking:

- Two functions can both use a local called \`count\` without interfering, because each has its own scope.
- Block scope lets a loop variable or a temporary value disappear when the block ends, so it cannot be misused later.
- Modules give every file a private top level, which is why large applications with thousands of files do not trip over each other's variable names.

Bugs caused by misunderstanding scope are common in production: an accidental global shared between requests in a Node.js server, a \`var\` in a loop captured by callbacks, or a variable shadowed by mistake so that an update never reaches the intended binding.`,

  how: `JavaScript uses **lexical scoping**: the scope of a name is determined by *where the declaration appears in the source code*, not by how or from where a function is called.

When the engine parses your code, it already knows the nesting of every function and block. At runtime, each scope is represented by an **environment record** that maps names to values, plus a link to the **outer** environment (the scope that physically surrounds it in the source).

Resolving an identifier works like this:

1. Look in the current environment record.
2. If the name is not there, follow the outer link and look again.
3. Repeat until the name is found or the global environment has been checked.
4. If it is never found, reading the name throws \`ReferenceError: x is not defined\`.

The first match wins, so an inner declaration **shadows** an outer one with the same name. The lookup only ever goes *outwards*: an outer scope can never see the names inside an inner one.`,

  subtopics: [
    {
      title: "Global scope, the global object and globalThis",
      body: `The global scope is the outermost scope of a **classic script** (a \`<script>\` without \`type="module"\`). It is backed by two records:

- An **object record** linked to the **global object** (\`window\` in browsers, \`global\` in Node.js, \`self\` in workers). Top-level \`var\` declarations and function declarations become *properties* of the global object.
- A **declarative record** for top-level \`let\`, \`const\` and \`class\`. These are global *bindings* but **not** properties of the global object.

\`globalThis\` (ES2020) is the standard, environment-independent way to reach the global object.

In an **ES module**, the top level is **module scope**: declarations are private to the file and are only shared through \`export\`. Node.js CommonJS files are also wrapped in a function, so their top-level \`var\` is local to the file.

> [!NOTE]
> The playground in this course runs your code inside a function, so top-level \`var\` there does not create a property on \`globalThis\`. Try the snippet below in a browser console to see the real global behaviour.`,
      code: {
        language: "javascript",
        code: `// In a classic <script> or the browser console:
var legacy = "var";
let modern = "let";
function helper() {}

console.log(globalThis.legacy);  // "var"       → property of window
console.log(globalThis.modern);  // undefined   → declarative record only
console.log(typeof globalThis.helper); // "function"`,
      },
    },
    {
      title: "Function scope",
      body: `Every function call creates a new scope for its parameters and for everything declared inside it with \`var\`, \`let\`, \`const\`, \`function\` or \`class\`. Code outside cannot see those names, and each call gets **fresh** bindings, which is why recursive calls do not overwrite each other's locals.

\`var\` is **function-scoped**: it ignores blocks such as \`if\` and \`for\` and belongs to the nearest enclosing function (or the global scope). Before ES2015 the only way to create a private scope was a function, which is why the IIFE pattern (\`(function () { ... })()\`) was so common.`,
      code: {
        language: "javascript",
        code: `function checkout() {
  if (true) {
    var total = 42; // function-scoped: visible in the whole function
  }
  return total;     // 42
}
// console.log(total); // ReferenceError: total is not defined`,
      },
    },
    {
      title: "Block scope and per-iteration loop bindings",
      body: `Since ES2015, \`let\`, \`const\` and \`class\` are **block-scoped**: they exist only inside the nearest \`{ ... }\` (an \`if\` body, a loop body, a bare block, a \`switch\`, a \`try/catch\`). The \`catch (err)\` parameter is also block-scoped.

\`for (let i = ...)\` is special: the specification creates a **new binding of \`i\` for every iteration** and copies the current value into it. Callbacks created in different iterations therefore capture different variables. With \`var\` there is only one binding for the whole function, so every callback sees its final value.`,
      code: {
        language: "javascript",
        code: `const fns = [];
for (let i = 0; i < 3; i++) fns.push(() => i);
console.log(fns.map((f) => f())); // [ 0, 1, 2 ]

const vfns = [];
for (var j = 0; j < 3; j++) vfns.push(() => j);
console.log(vfns.map((f) => f())); // [ 3, 3, 3 ]`,
      },
    },
    {
      title: "Lexical (static) scope vs dynamic scope",
      body: `In a **lexically scoped** language, a function's free variables (names it uses but does not declare) are resolved in the scope where the function was **defined**. In a **dynamically scoped** language (some Lisps, Bash functions, Perl's \`local\`) they would be resolved in the scope of the **caller**.

JavaScript is lexically scoped. This makes code predictable: you can tell what a name refers to just by reading the surrounding source. It is also what makes closures possible (covered in the Closures module): a function keeps a reference to the environment it was created in.

The one JavaScript feature that *feels* dynamic is \`this\`, which is decided by how a function is called. \`this\` is not a variable in the scope chain; it is a separate binding of each execution context.`,
    },
    {
      title: "The scope chain, shadowing and ReferenceError",
      body: `The scope chain is the linked list of environments from the current one outwards to the global environment. Lookup stops at the **first** environment that has the name, so a closer declaration **shadows** any outer declaration with the same name. Shadowing is legal and sometimes useful, but accidental shadowing (for example a parameter named like an outer variable) is a classic source of "my update did nothing" bugs.

If the name is found nowhere, *reading* it throws \`ReferenceError\`. Note the difference from a declared variable whose value is \`undefined\`: that lookup succeeds and returns \`undefined\`.`,
    },
    {
      title: "Implicit globals in sloppy mode",
      body: `In **sloppy (non-strict) mode**, *assigning* to an undeclared name does not throw: it silently creates a property on the global object. A typo such as \`totla = 5\` creates a global called \`totla\`. In **strict mode** (\`"use strict"\`, all ES modules and all class bodies) the same assignment throws \`ReferenceError\`.

In a Node.js server this is particularly dangerous: an implicit global is shared by **every request** handled by the process, so data from one user can leak into another user's response.`,
      code: {
        language: "javascript",
        code: `"use strict";
function save() {
  totla = 5; // ReferenceError: totla is not defined (sloppy mode would create a global)
}`,
      },
    },
  ],

  syntax: {
    body: "Each declaration keyword decides which scope a name belongs to.",
    code: {
      language: "javascript",
      code: `var a = 1;          // function scope (or global object property at script top level)
let b = 2;          // block scope
const c = 3;        // block scope, cannot be reassigned
function d() {}     // function scope (block scope in strict mode when inside a block)
class E {}          // block scope

{
  let inner = "only visible inside this block";
}

function outer() {
  const x = "outer";
  function inner() {
    return x;       // resolved via the scope chain: inner → outer → global
  }
  return inner();
}`,
    },
  },

  examples: [
    {
      id: "sc-chain-lookup",
      title: "Walking the scope chain",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const app = "shop";

function handleRequest(user) {
  const greeting = "Hi";

  function render() {
    const page = "home";
    // page: render scope, greeting and user: handleRequest scope, app: outer scope
    return \`\${greeting} \${user} on \${app}/\${page}\`;
  }

  return render();
}

console.log(handleRequest("Ada"));

try {
  console.log(page); // not visible out here
} catch (err) {
  console.log(err.name + ": " + err.message);
}`,
      expectedOutput: `Hi Ada on shop/home
ReferenceError: page is not defined`,
      explanation: "`render` finds `page` in its own scope, `greeting` and `user` one level out, and `app` two levels out. The lookup only goes outwards, so the outer code cannot see `page` and reading it throws a `ReferenceError`.",
    },
    {
      id: "sc-block-vs-function",
      title: "Block scope vs function scope",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function demo() {
  if (true) {
    var fnScoped = "var leaks out of the block";
    let blockScoped = "let stays in the block";
    console.log(blockScoped);
  }
  console.log(fnScoped);
  console.log(typeof blockScoped);
}
demo();`,
      expectedOutput: `let stays in the block
var leaks out of the block
undefined`,
      explanation: "`var` belongs to the whole function, so it is still visible after the `if` block. `let` only exists inside the block. `typeof` on an undeclared name returns `\"undefined\"` instead of throwing, which is why the last line prints `undefined` rather than an error.",
    },
    {
      id: "sc-shadowing",
      title: "Shadowing: the closest declaration wins",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `let count = 0;

function increment(count) {
  // The parameter shadows the outer \`count\`.
  count = count + 1;
  return count;
}

console.log(increment(count)); // updates the parameter only
console.log(count);            // outer binding is unchanged

function incrementOuter() {
  count = count + 1;           // no local \`count\`: resolves to the outer one
  return count;
}

console.log(incrementOuter());
console.log(count);`,
      expectedOutput: `1
0
1
1`,
      explanation: "Inside `increment`, the name `count` resolves to the parameter, so the outer variable is never touched. `incrementOuter` has no local `count`, so the lookup reaches the outer scope and updates it. Accidental shadowing is a frequent cause of \"my state did not change\" bugs.",
    },
    {
      id: "sc-lexical-not-dynamic",
      title: "Lexical scope: definition site, not call site",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const level = "module";

function report() {
  return level; // resolved where report is DEFINED
}

function caller() {
  const level = "caller";
  return report(); // the caller's \`level\` is irrelevant
}

console.log(caller());

function makeReporter() {
  const level = "factory";
  return function () {
    return level;  // defined inside makeReporter
  };
}

const factoryReport = makeReporter();
console.log(factoryReport());`,
      expectedOutput: `module
factory`,
      explanation: "`report` was written at the outer level, so its `level` always refers to the outer constant, regardless of who calls it. A dynamically scoped language would print `caller`. The function returned by `makeReporter` was written inside the factory, so it resolves `level` there, even after `makeReporter` has returned. That is a closure, the topic of a later module.",
    },
    {
      id: "sc-request-isolation",
      title: "Real-world: per-request state without globals",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Anti-pattern: module-level mutable state shared by every request.
let currentUser = null;
function handleBad(user) {
  currentUser = user;
  return () => \`rendered for \${currentUser}\`; // read later (e.g. after an await)
}
const renderA = handleBad("alice");
const renderB = handleBad("bob");   // overwrites the shared variable
console.log(renderA());              // wrong user!

// Fix: keep request data in function/block scope.
function handleGood(user) {
  const requestUser = user;          // new binding per call
  return () => \`rendered for \${requestUser}\`;
}
const goodA = handleGood("alice");
const goodB = handleGood("bob");
console.log(goodA());
console.log(goodB());`,
      expectedOutput: `rendered for bob
rendered for alice
rendered for bob`,
      explanation: "A Node.js server handles many requests in one process. Any variable at module scope is shared by all of them, so if work is deferred (an `await`, a callback), a later request can overwrite it before the earlier one reads it. Declaring request data inside the handler gives each call its own binding. In real servers, use parameters or `AsyncLocalStorage` for request context.",
    },
  ],

  visualization: {
    id: "js-scope-chain",
    caption: "Pick an identifier and watch the lookup start in the innermost scope and move outward link by link until it finds a binding. Notice that shadowed outer bindings are never reached and that a name missing from every scope ends in a ReferenceError.",
  },

  internals: `### Environment records

The specification models each scope as an **Environment Record** with an \`[[OuterEnv]]\` reference:

- **Declarative Environment Records** hold \`let\`, \`const\`, \`class\`, parameters and function-local declarations. Block scopes and function scopes use these.
- **Function Environment Records** are declarative records that also hold the \`this\` binding and \`super\`/\`new.target\` information for a call.
- **Module Environment Records** hold a module's top-level bindings, including live import bindings.
- The **Global Environment Record** combines an *object record* (backed by the global object, for \`var\` and function declarations) and a *declarative record* (for \`let\`, \`const\`, \`class\`).

### What engines actually do

Engines do not walk a linked list of hash maps for every variable access. Because scope is lexical, the parser resolves most names **at compile time**. In V8:

- Variables that are never captured by an inner function live in **registers** of the function's stack frame: very fast.
- Variables captured by inner functions are moved into a heap-allocated **Context** object; access compiles to "go up N context links, read slot M".
- Only truly dynamic lookups (global names, \`with\`, sloppy-mode direct \`eval\`) need a by-name search at runtime. This is one reason \`eval\` and \`with\` make code slower: they prevent static resolution.

### Block scope cost

A block only gets its own runtime context when it declares a binding that a closure captures. Otherwise its \`let\`/\`const\` variables are just registers, so using block scope has no runtime cost.`,

  mistakes: [
    {
      title: "Using var in loops with asynchronous callbacks",
      explanation: "`var` creates one binding for the whole function, so every callback sees the final value. Use `let`, which creates a fresh binding per iteration.",
      wrong: { language: "javascript", code: `for (var i = 0; i < 3; i++) {\n  setTimeout(() => console.log(i), 0); // 3, 3, 3\n}` },
      right: { language: "javascript", code: `for (let i = 0; i < 3; i++) {\n  setTimeout(() => console.log(i), 0); // 0, 1, 2\n}` },
    },
    {
      title: "Creating implicit globals with a missing declaration",
      explanation: "In sloppy mode, assigning to an undeclared name creates a global property instead of failing. Always declare variables and use strict mode (ES modules are strict automatically).",
      wrong: { language: "javascript", code: `function addItem(item) {\n  items = [];        // forgot const: creates window.items / global.items\n  items.push(item);\n}` },
      right: { language: "javascript", code: `"use strict";\nfunction addItem(item) {\n  const items = [];\n  items.push(item);\n  return items;\n}` },
    },
    {
      title: "Accidentally shadowing the variable you meant to update",
      explanation: "Re-declaring a name in an inner scope creates a new, separate binding. Assignments then update the inner one and the outer value never changes. Lint rules such as `no-shadow` catch this.",
      wrong: { language: "javascript", code: `let total = 0;\nfunction add(amount) {\n  let total = 0;      // shadows the outer total\n  total += amount;\n}` },
      right: { language: "javascript", code: `let total = 0;\nfunction add(amount) {\n  total += amount;    // updates the outer binding\n}` },
    },
    {
      title: "Expecting top-level let/const to appear on window",
      explanation: "Only top-level `var` and function declarations in a classic script become properties of the global object. Top-level `let`, `const` and `class` are global bindings but `window.name` will be `undefined`. In modules, nothing becomes global unless you assign to `globalThis` explicitly.",
    },
  ],

  bestPractices: [
    "Declare every variable with `const` by default, `let` when it must be reassigned, and avoid `var` in new code.",
    "Declare variables in the smallest scope that needs them; this shortens their lifetime and makes code easier to read.",
    "Use ES modules (or at least strict mode) so typos throw instead of silently creating globals.",
    "Never keep per-request or per-user data in module-level variables on a server; pass it through parameters or use `AsyncLocalStorage`.",
    "Enable lint rules such as `no-undef`, `no-shadow`, `no-var` and `prefer-const`.",
    "Use `globalThis` when you genuinely need the global object, instead of environment-specific `window` or `global`.",
  ],

  interview: [
    {
      question: "What is the difference between function scope and block scope?",
      answer: "Function-scoped declarations (`var`, and function declarations in sloppy mode) are visible throughout the enclosing function regardless of blocks. Block-scoped declarations (`let`, `const`, `class`) are visible only inside the nearest `{}` block. Loops with `let` additionally get a fresh binding per iteration.",
      level: "beginner",
    },
    {
      question: "What is lexical scope?",
      answer: "Lexical (static) scope means a name is resolved based on where the code is written in the source, not where it is called from. A function's free variables are looked up in the scope where the function was defined. This is what allows closures and lets engines resolve most variable accesses at compile time.",
      level: "intermediate",
    },
    {
      question: "Explain the scope chain and what happens when a variable is not found.",
      answer: "Each scope's environment has a reference to its outer environment. To resolve a name, the engine checks the current environment, then follows outer references up to the global environment. The first match wins (shadowing). If no environment has the binding, reading throws `ReferenceError`; in sloppy mode, *assigning* to it creates a global object property instead, while strict mode throws.",
      level: "intermediate",
    },
    {
      question: "Why does `var x` at the top level of a script become `window.x` but `let y` does not?",
      answer: "The global environment record has two parts: an object record backed by the global object, which holds `var` and function declarations for backward compatibility, and a declarative record for `let`, `const` and `class`. Only the object record's bindings are properties of `window`/`globalThis`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "sc-ex-counters",
      title: "Independent counters",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `createCounter()` that returns an object with `increment()` and `value()` methods. Each counter must keep its **own** count in function scope (no globals, no properties holding the count), so two counters never affect each other. `increment()` returns the new value.",
      requirements: ["Store the count in a local variable of `createCounter`", "Do not use globals or `this`", "Each call to `createCounter` creates an independent counter"],
      input: "const a = createCounter(); a.increment(); a.increment(); a.value()",
      expectedOutput: "2",
      starter: `let count = 0; // shared state: move it to the right scope

function createCounter() {
  return {
    increment() {
      count++;
      return count;
    },
    value() {
      return count;
    },
  };
}
`,
      hints: [
        "Each call to `createCounter` creates a new function scope. Where should `count` live?",
        "Move `let count = 0;` inside `createCounter` so every counter gets its own binding.",
      ],
      tests: [
        { description: "one counter counts up", call: "(() => { const a = createCounter(); a.increment(); return a.increment(); })()", expected: 2 },
        { description: "new counters start at 0", call: "createCounter().value()", expected: 0 },
        { description: "counters are independent", call: "(() => { const a = createCounter(); const b = createCounter(); a.increment(); a.increment(); b.increment(); return [a.value(), b.value()]; })()", expected: [2, 1] },
        { description: "fresh counter after others were used", call: "(() => { createCounter().increment(); createCounter().increment(); return createCounter().value(); })()", expected: 0, hidden: true },
      ],
      solution: `function createCounter() {
  let count = 0; // new binding for every call

  return {
    increment() {
      count++;
      return count;
    },
    value() {
      return count;
    },
  };
}`,
      explanation: "Every call to `createCounter` creates a new function environment containing its own `count`. The methods were defined inside that call, so lexical scoping resolves `count` to that environment. In the starter, all counters resolved `count` to the single outer binding.",
    },
    {
      kind: "code",
      id: "sc-ex-resolve",
      title: "Simulate scope-chain resolution",
      difficulty: "medium",
      language: "javascript",
      prompt: "Model scopes as plain objects: `{ vars: { name: value, ... }, outer: scope | null }`. Write `resolve(scope, name)` that walks the chain from `scope` outwards and returns the value of the **first** scope that declares `name`. If no scope declares it, throw a `ReferenceError` with the message `` `${name} is not defined` ``. A variable whose value is `undefined` still counts as declared.",
      requirements: ["Walk `outer` links until `null`", "The first scope containing the name wins (shadowing)", "Use `Object.hasOwn` (or `in`) so `undefined` values count as declared", "Throw `ReferenceError` with the exact message when not found"],
      input: "resolve({ vars: { a: 1 }, outer: { vars: { a: 2, b: 3 }, outer: null } }, 'b')",
      expectedOutput: "3",
      starter: `function resolve(scope, name) {
  // Walk from scope to scope.outer until null.
}
`,
      hints: [
        "Use a `while (scope !== null)` loop and move with `scope = scope.outer`.",
        "Check `Object.hasOwn(scope.vars, name)`, not `scope.vars[name] !== undefined`.",
        "After the loop, `throw new ReferenceError(name + \" is not defined\")`.",
      ],
      tests: [
        { description: "finds a name in the current scope", call: "resolve({ vars: { a: 1 }, outer: null }, 'a')", expected: 1 },
        { description: "finds a name in an outer scope", call: "resolve({ vars: { a: 1 }, outer: { vars: { a: 2, b: 3 }, outer: null } }, 'b')", expected: 3 },
        { description: "inner declaration shadows outer", call: "resolve({ vars: { a: 1 }, outer: { vars: { a: 2 }, outer: null } }, 'a')", expected: 1 },
        { description: "throws ReferenceError when missing", call: "(() => { try { resolve({ vars: {}, outer: null }, 'zzz'); return 'no error'; } catch (e) { return [e.name, e.message]; } })()", expected: ["ReferenceError", "zzz is not defined"] },
        { description: "undefined value still shadows", call: "resolve({ vars: { x: undefined }, outer: { vars: { x: 'outer' }, outer: null } }, 'x') === undefined", expected: true, hidden: true },
        { description: "walks three levels", call: "resolve({ vars: {}, outer: { vars: {}, outer: { vars: { g: 'global' }, outer: null } } }, 'g')", expected: "global", hidden: true },
      ],
      solution: `function resolve(scope, name) {
  let current = scope;
  while (current !== null) {
    if (Object.hasOwn(current.vars, name)) {
      return current.vars[name]; // first match wins
    }
    current = current.outer;     // follow the outer link
  }
  throw new ReferenceError(\`\${name} is not defined\`);
}`,
      explanation: "This is the specification's identifier resolution in miniature: check the current environment record, then follow `[[OuterEnv]]` until it is null. Checking for the *existence* of the binding rather than its value matters: `let x;` declares `x` with the value `undefined`, and that declaration still shadows any outer `x`.",
    },
    {
      kind: "code",
      id: "sc-ex-loop-handlers",
      title: "Fix the shared loop variable",
      difficulty: "easy",
      language: "javascript",
      prompt: "`makeHandlers(labels)` should return an array of functions where calling the function at index `i` returns `` `${i}:${labels[i]}` ``. The starter uses `var` and every handler reports the same (wrong) index. Fix it using block scope.",
      requirements: ["Return one function per label", "Each function must remember its own index", "Do not change the returned string format"],
      input: "makeHandlers(['a', 'b'])[0]()",
      expectedOutput: "'0:a'",
      starter: `function makeHandlers(labels) {
  const handlers = [];
  for (var i = 0; i < labels.length; i++) {
    handlers.push(() => \`\${i}:\${labels[i]}\`);
  }
  return handlers;
}
`,
      hints: [
        "How many bindings of `i` does a `var` loop create?",
        "Change `var` to `let`: the loop then creates a new `i` for every iteration.",
      ],
      tests: [
        { description: "first handler", call: "makeHandlers(['a', 'b'])[0]()", expected: "0:a" },
        { description: "second handler", call: "makeHandlers(['a', 'b'])[1]()", expected: "1:b" },
        { description: "all handlers", call: "makeHandlers(['x', 'y', 'z']).map((h) => h())", expected: ["0:x", "1:y", "2:z"], hidden: true },
      ],
      solution: `function makeHandlers(labels) {
  const handlers = [];
  for (let i = 0; i < labels.length; i++) {
    handlers.push(() => \`\${i}:\${labels[i]}\`);
  }
  return handlers;
}`,
      explanation: "With `var`, there is a single `i` in the function scope; by the time any handler runs, the loop has finished and `i === labels.length`, so every handler returns `\"2:undefined\"` for two labels. With `let`, the specification copies `i` into a fresh binding for each iteration, and each arrow function captures its own.",
    },
  ],

  quiz: [
    {
      id: "sc-q-block",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this code print?",
      code: { language: "javascript", code: `function f() {\n  if (true) {\n    var a = 1;\n    let b = 2;\n  }\n  console.log(typeof a, typeof b);\n}\nf();` },
      options: ["number number", "number undefined", "undefined undefined", "It throws a ReferenceError"],
      answer: 1,
      optionNotes: ["`b` is block-scoped and does not exist after the `if` block.", null, "`var a` is function-scoped, so it is visible after the block.", "`typeof` on an undeclared name returns \"undefined\" instead of throwing."],
      explanation: "`var a` belongs to the function, so `typeof a` is `\"number\"`. `let b` exists only inside the block; outside it the name is undeclared, and `typeof` returns `\"undefined\"` for undeclared names.",
    },
    {
      id: "sc-q-lexical",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "javascript", code: `const x = "global";\nfunction show() { console.log(x); }\nfunction run() {\n  const x = "local";\n  show();\n}\nrun();` },
      options: ["global", "local", "undefined", "ReferenceError"],
      answer: 0,
      optionNotes: [null, "That would be dynamic scoping. JavaScript resolves `x` where `show` is defined.", "`x` is declared and initialised in the outer scope.", "`x` is found in the outer scope."],
      explanation: "JavaScript is lexically scoped. `show` is defined at the top level, so its `x` resolves to the top-level constant. The caller's local `x` is irrelevant.",
    },
    {
      id: "sc-q-loop",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const out = [];\nfor (var i = 0; i < 3; i++) out.push(() => i);\nconsole.log(out.map((f) => f()).join(","));` },
      options: ["0,1,2", "3,3,3", "2,2,2", "undefined,undefined,undefined"],
      answer: 1,
      optionNotes: ["That is the output with `let`, which creates a binding per iteration.", null, "The loop increments `i` once more to 3 before the condition fails.", "`i` is declared; it holds 3 when the functions run."],
      explanation: "`var` creates one binding shared by all three arrow functions. They run after the loop, when `i` is 3.",
    },
    {
      id: "sc-q-globals",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "In a **classic browser script** (not a module), which top-level declarations create a property on `window`? (Select all that apply)",
      options: ["`var a = 1`", "`let b = 2`", "`function c() {}`", "`class D {}`", "`const e = 5`"],
      answers: [0, 2],
      explanation: "The global environment's object record (backed by `window`) holds `var` and function declarations. `let`, `const` and `class` go in the declarative record: they are global bindings but not properties of the global object.",
    },
    {
      id: "sc-q-strict",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In strict mode, assigning to an undeclared variable (`total = 5` with no declaration anywhere) creates a global variable.",
      answer: false,
      explanation: "Strict mode throws `ReferenceError: total is not defined`. Only sloppy mode silently creates a global object property. ES modules and class bodies are always strict.",
    },
    {
      id: "sc-q-term",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "When an inner scope declares a variable with the same name as an outer one, hiding the outer variable, this is called variable ______.",
      accepted: ["shadowing", "shadow", "variable shadowing"],
      explanation: "Shadowing: the lookup stops at the first (innermost) binding, so the outer one is unreachable by that name from the inner scope.",
    },
  ],

  recap: [
    "Scope decides where a name is visible: global, module, function or block.",
    "`var` is function-scoped; `let`, `const` and `class` are block-scoped; `for (let ...)` gets a new binding per iteration.",
    "JavaScript is lexically scoped: names resolve where the code is written, not where it is called.",
    "The scope chain is searched from the innermost environment outwards; the first match wins (shadowing).",
    "An unresolvable read throws ReferenceError; a sloppy-mode assignment creates an implicit global instead, strict mode throws.",
    "Top-level `var`/function declarations in classic scripts become global object properties; `let`/`const`/`class` do not.",
  ],

  flashcards: [
    { id: "sc-fc-lexical", kind: "definition", front: "What is lexical scope?", back: "Names are resolved by where the code is **written** (its position in the source), not by where a function is called." },
    { id: "sc-fc-chain", kind: "concept", front: "How does the engine resolve an identifier?", back: "Look in the current environment record, then follow outer references to the global environment. First match wins; none found → ReferenceError." },
    { id: "sc-fc-var-let", kind: "syntax", front: "Scope of `var` vs `let`/`const`?", back: "`var`: nearest function (or global). `let`/`const`/`class`: nearest block `{}`." },
    { id: "sc-fc-implicit", kind: "mistake", front: "What does `total = 5` do when `total` was never declared?", back: "Sloppy mode: creates a property on the global object. Strict mode: throws `ReferenceError`." },
    { id: "sc-fc-globalthis", kind: "definition", front: "What is `globalThis`?", back: "The standard (ES2020) way to access the global object in any environment: `window`, `global` or `self`." },
  ],

  references: [
    { label: "MDN: Scope", url: "https://developer.mozilla.org/en-US/docs/Glossary/Scope" },
    { label: "MDN: Grammar and types: declarations and variable scope", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Grammar_and_types#variable_scope" },
    { label: "MDN: let", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/let" },
    { label: "MDN: globalThis", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/globalThis" },
    { label: "ECMAScript spec: Environment Records", url: "https://tc39.es/ecma262/#sec-environment-records" },
  ],
};

export default scopeAndTheScopeChain;
