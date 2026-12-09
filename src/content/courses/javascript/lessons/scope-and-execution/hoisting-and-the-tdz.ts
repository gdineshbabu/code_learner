import type { Lesson } from "@/types/content";

const hoistingAndTheTdz: Lesson = {
  slug: "hoisting-and-the-tdz",
  title: "Hoisting and the Temporal Dead Zone",
  level: "intermediate",
  minutes: 30,
  summary: "Understand why some names can be used before their declaration line and others throw: hoisting of var, functions, let, const and class, and the Temporal Dead Zone.",
  objectives: [
    "Predict what reading a name before its declaration does for var, let, const, class and function declarations",
    "Explain hoisting as a consequence of the creation phase, not as code being moved",
    "Explain the Temporal Dead Zone and why it is temporal rather than positional",
    "Avoid ordering bugs with function expressions, classes and default parameters",
  ],
  keyConcepts: ["Hoisting", "Creation phase", "var initialised to undefined", "Function declaration hoisting", "Uninitialised bindings", "Temporal Dead Zone", "Function expressions"],

  what: `**Hoisting** is the name for a behaviour you can observe in JavaScript: a variable or function can be referenced *in code that appears before its declaration* within the same scope.

Nothing is physically moved. Before any code in a scope runs, the engine scans that scope and **creates a binding for every declaration in it**. What differs between declaration kinds is the *initial state* of that binding:

| Declaration | Binding created early? | Initial value before the declaration line runs |
|---|---|---|
| \`var\` | Yes | \`undefined\` |
| \`function\` declaration | Yes | The complete function |
| \`let\`, \`const\`, \`class\` | Yes | **Uninitialised**: any access throws \`ReferenceError\` |

The period between entering a scope and executing the \`let\`/\`const\`/\`class\` declaration is the **Temporal Dead Zone (TDZ)**.`,

  why: `Hoisting explains a set of real bugs and design choices:

- Code that logs \`undefined\` instead of crashing because a \`var\` was read too early, hiding an ordering bug until it reaches production.
- \`TypeError: x is not a function\` when a function *expression* stored in a \`var\` is called before its assignment.
- \`ReferenceError: Cannot access 'config' before initialization\` at startup when modules or top-level code run in the wrong order, including circular imports.
- Why you can organise a file with the high-level function at the top and helper function declarations further down.

The TDZ exists precisely to turn the silent \`undefined\` bugs of \`var\` into loud errors.`,

  how: `When the engine enters a scope (the global code, a function call, a block), it performs **declaration instantiation** before running the first statement:

1. For every \`var\` in the function (from any nested block), create a binding initialised to \`undefined\`, unless it already exists.
2. For every function declaration, create the binding and initialise it with a **function object** right away.
3. For every \`let\`, \`const\` and \`class\`, create the binding but leave it **uninitialised**.

Then statements run top to bottom. When execution reaches \`let x = 1;\` the binding is initialised (to \`1\`, or to \`undefined\` for a bare \`let x;\`). Reading or writing an uninitialised binding throws a \`ReferenceError\`.

Because the check happens **at the moment of access**, the TDZ is about *time*, not position in the file. A function that mentions a \`let\` variable declared below it is fine, as long as the function is *called* after the declaration has run.`,

  subtopics: [
    {
      title: "var hoisting: declared early, initialised to undefined",
      body: `A \`var\` declaration is split in two: the **declaration** is processed when the scope is created, and the **assignment** happens when its line runs. Reading the variable in between gives \`undefined\`.

\`var\` is also hoisted out of blocks to the enclosing function, so a \`var\` inside an \`if\` that never runs still creates a binding with the value \`undefined\`.`,
      code: {
        language: "javascript",
        code: `console.log(port); // undefined, not an error
var port = 3000;
console.log(port); // 3000

// What the engine effectively does:
// var port;          (creation phase)
// console.log(port);
// port = 3000;`,
      },
    },
    {
      title: "Function declarations are fully hoisted",
      body: `A function **declaration** (\`function name() {}\` as a statement) is created and initialised during declaration instantiation, so it can be called anywhere in its scope, including above its definition. This is the one kind of hoisting that is often used deliberately: put the main logic first and helpers below.

If two function declarations share a name in the same scope, the last one wins. If a \`var\` and a function declaration share a name, the function is the initial value until the \`var\`'s assignment runs.`,
    },
    {
      title: "Function expressions and arrow functions follow their variable",
      body: `\`const fn = function () {}\` and \`const fn = () => {}\` are **variable declarations** whose value happens to be a function. They hoist exactly like the keyword they use:

- With \`var\`, calling before the assignment gives \`TypeError: fn is not a function\` because the value is \`undefined\`.
- With \`let\`/\`const\`, calling before the declaration gives \`ReferenceError: Cannot access 'fn' before initialization\`.

Class declarations behave like \`let\`: \`new User()\` above \`class User {}\` throws a \`ReferenceError\`.`,
    },
    {
      title: "let, const and class: hoisted but uninitialised",
      body: `A common myth is that \`let\` and \`const\` are "not hoisted". They are: the binding exists from the start of the block, which is why it **shadows** outer variables of the same name even before its declaration line. It simply cannot be accessed until initialised.

\`\`\`js
const role = "admin";
{
  console.log(role); // ReferenceError, not "admin"
  const role = "guest";
}
\`\`\`

If \`let\`/\`const\` were not hoisted, the inner \`console.log\` would find the outer \`role\`. Instead it finds the inner, uninitialised binding.`,
    },
    {
      title: "The Temporal Dead Zone in detail",
      body: `The TDZ starts when the scope is entered and ends when the declaration is evaluated. Inside it:

- Reading the name throws \`ReferenceError\`.
- Assigning to it throws \`ReferenceError\`.
- Even \`typeof name\` throws, unlike \`typeof\` on a truly undeclared name, which safely returns \`"undefined"\`.

Some TDZ traps:

- **Self-reference:** \`let x = x + 1;\` throws, because the inner \`x\` is in its own TDZ while its initialiser runs.
- **Default parameters:** parameters are initialised left to right, so \`function f(a = b, b = 1) {}\` throws when \`a\`'s default is used. \`function f(a, b = a) {}\` is fine.
- **Time, not position:** a function defined above a \`let\` may use it, if it is only called after the \`let\` has run.`,
    },
    {
      title: "Function declarations inside blocks",
      body: `In **strict mode** (modules, classes, \`"use strict"\`), a function declared inside a block is **block-scoped**, like \`let\`, but still initialised at the top of that block.

In **sloppy mode**, web-compatibility rules (Annex B of the specification) also create a function-scoped \`var\`-like binding that is assigned when the block executes. The resulting behaviour is confusing and has varied between engines historically. Avoid declaring functions in blocks in sloppy code; use \`const fn = () => {}\` inside the block instead.`,
    },
  ],

  syntax: {
    body: "The same \"read before declaration\" pattern behaves differently for each kind of declaration.",
    code: {
      language: "javascript",
      code: `console.log(a);      // undefined         (var: initialised to undefined)
console.log(greet()); // "hi"              (function declaration: fully initialised)
console.log(b);      // ReferenceError     (let: in the TDZ)
console.log(c);      // ReferenceError     (const: in the TDZ)
new D();             // ReferenceError     (class: in the TDZ)

var a = 1;
function greet() { return "hi"; }
let b = 2;
const c = 3;
class D {}`,
    },
  },

  examples: [
    {
      id: "ht-var-vs-let",
      title: "Reading var and let before their declarations",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `console.log("var:", early);
var early = "set";

try {
  console.log("let:", late);
} catch (err) {
  console.log("let:", err.name);
}
let late = "set";

console.log("function:", helper());
function helper() {
  return "already callable";
}`,
      expectedOutput: `var: undefined
let: ReferenceError
function: already callable`,
      explanation: "All three names were created before the first statement ran. `early` started as `undefined`, `late` started uninitialised (TDZ, so access throws), and `helper` was initialised with its function object, so it can be called above its definition.",
    },
    {
      id: "ht-expression-vs-declaration",
      title: "Function expressions are not callable early",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `try {
  viaVar();
} catch (err) {
  console.log("var expression:", err.name);
}

try {
  viaConst();
} catch (err) {
  console.log("const arrow:", err.name);
}

try {
  new Account();
} catch (err) {
  console.log("class:", err.name);
}

var viaVar = function () {};
const viaConst = () => {};
class Account {}

console.log(typeof viaVar, typeof viaConst, typeof Account);`,
      expectedOutput: `var expression: TypeError
const arrow: ReferenceError
class: ReferenceError
function function function`,
      explanation: "`viaVar` exists but holds `undefined`, so calling it is a `TypeError` (\"is not a function\"). `viaConst` and `Account` are in their TDZ, so merely reading them is a `ReferenceError`. After the declarations have run, all three are functions (a class is a special kind of function).",
    },
    {
      id: "ht-temporal",
      title: "The TDZ is about time, not position",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function describeLimit() {
  // \`limit\` is declared BELOW this function in the source.
  return "limit is " + limit;
}

try {
  describeLimit(); // called while limit is still in its TDZ
} catch (err) {
  console.log("too early:", err.message);
}

const limit = 10;
console.log(describeLimit()); // called after initialisation: fine`,
      expectedOutput: `too early: Cannot access 'limit' before initialization
limit is 10`,
      explanation: "Referring to `limit` inside a function body written above the declaration is legal. What matters is when the access actually happens. The first call runs while `limit` is uninitialised; the second runs after `const limit = 10` has executed. (The error message shown is V8's; other engines word it differently, but the error type is always `ReferenceError`.)",
    },
    {
      id: "ht-tdz-traps",
      title: "TDZ traps: typeof, shadowing and default parameters",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// 1. typeof is NOT safe in the TDZ
console.log(typeof neverDeclared); // safe for undeclared names
try {
  typeof soon;
  let soon = 1;
} catch (err) {
  console.log("typeof in TDZ:", err.name);
}

// 2. An inner let shadows from the very start of its block
const theme = "dark";
{
  try {
    console.log(theme);
  } catch (err) {
    console.log("shadowed theme:", err.name);
  }
  const theme = "light";
}

// 3. Default parameters are initialised left to right
function range(start = end - 10, end = 100) {
  return [start, end];
}
try {
  range();
} catch (err) {
  console.log("default params:", err.name);
}
console.log(range(0));`,
      expectedOutput: `undefined
typeof in TDZ: ReferenceError
shadowed theme: ReferenceError
default params: ReferenceError
[ 0, 100 ]`,
      explanation: "`typeof` only protects truly undeclared names. The block's `theme` binding exists from the start of the block, so it shadows the outer `theme` while still uninitialised. In `range()`, `start`'s default runs while `end` is in its TDZ; passing `start` explicitly skips that default, so `range(0)` works.",
    },
    {
      id: "ht-startup-order",
      title: "Real-world: initialisation order at startup",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// A config module that computes a value at load time.
function loadConfig() {
  try {
    // BUG: DEFAULTS is declared further down and is still in its TDZ.
    return { ...DEFAULTS, env: "production" };
  } catch (err) {
    return { error: err.message };
  }
}

const config = loadConfig(); // runs during module evaluation
console.log(config);

const DEFAULTS = { retries: 3, timeoutMs: 5000 };

// Fix: declare data before the code that uses it at load time,
// or compute lazily on first use.
let cached;
function getConfig() {
  cached ??= { ...DEFAULTS, env: "production" };
  return cached;
}
console.log(getConfig());`,
      expectedOutput: `{ error: "Cannot access 'DEFAULTS' before initialization" }
{ retries: 3, timeoutMs: 5000, env: 'production' }`,
      explanation: "Top-level code runs in order. Calling `loadConfig()` while `DEFAULTS` is still in its TDZ throws. The same failure appears in real projects with **circular ES module imports**: module A runs code that reads an export of module B before B has finished evaluating. Declaring data first, or initialising lazily on first use, fixes the ordering. With `var`, the bug would have silently produced a config missing its defaults.",
    },
  ],

  visualization: {
    id: "js-hoisting",
    caption: "Step through the creation phase and watch bindings appear before any line runs: `var` starts as `undefined`, function declarations start as complete functions, and `let`/`const` start uninitialised (TDZ) until execution reaches their declaration.",
  },

  internals: `### Declaration instantiation

The specification describes hoisting through algorithms such as **GlobalDeclarationInstantiation**, **FunctionDeclarationInstantiation** and **BlockDeclarationInstantiation**. They run when a scope is entered and:

- call \`CreateMutableBinding\` / \`CreateImmutableBinding\` for every declared name;
- call \`InitializeBinding(name, undefined)\` for \`var\` names;
- instantiate function objects for function declarations and initialise their bindings immediately;
- leave \`let\`/\`const\`/\`class\` bindings **uninitialised**. Any \`GetBindingValue\` or \`SetMutableBinding\` on an uninitialised binding throws \`ReferenceError\`.

When the \`let\`/\`const\` declaration is evaluated, \`InitializeBinding\` is called and the TDZ ends.

### What engines do

Engines know all declarations after parsing, so hoisting costs nothing extra at runtime. To implement the TDZ, V8 stores a special **"the hole"** sentinel value in an uninitialised slot and emits a check (\`ThrowReferenceErrorIfHole\`) before accesses that might happen during the TDZ. When the compiler can prove that an access always happens after initialisation (the common case: straight-line code in the same scope), it **elides the check**, so \`let\` and \`const\` are not slower than \`var\` in practice.

### Why the TDZ exists

TC39 introduced the TDZ for \`const\`: a constant must never be observed with two different values (\`undefined\` and then its real value). Applying the same rule to \`let\` and \`class\` made the language consistent and turned silent \`undefined\` bugs into immediate errors.`,

  mistakes: [
    {
      title: "Calling a function expression before it is assigned",
      explanation: "Only function *declarations* are initialised early. A function stored in a variable is unavailable until the assignment line has run.",
      wrong: { language: "javascript", code: `start(); // TypeError (var) or ReferenceError (let/const)\nconst start = () => console.log("starting");` },
      right: { language: "javascript", code: `const start = () => console.log("starting");\nstart();\n\n// or use a declaration, which is fully hoisted\nfunction boot() { console.log("booting"); }` },
    },
    {
      title: "Relying on typeof to guard a let/const variable",
      explanation: "`typeof x === \"undefined\"` is safe for undeclared globals, but if `x` is a `let`/`const` in its TDZ, `typeof` itself throws.",
      wrong: { language: "javascript", code: `if (typeof cache === "undefined") {\n  console.log("no cache");  // ReferenceError: cache is in the TDZ\n}\nlet cache = new Map();` },
      right: { language: "javascript", code: `let cache = new Map();\nif (cache.size === 0) {\n  console.log("cache empty");\n}` },
    },
    {
      title: "Reading a var too early and getting undefined silently",
      explanation: "`var` hides ordering mistakes because reading it early yields `undefined` instead of throwing. The bug surfaces later as `NaN` or a missing value. Prefer `const`/`let` so the mistake throws immediately.",
      wrong: { language: "javascript", code: `var total = price * 2; // price is undefined → NaN\nvar price = 10;` },
      right: { language: "javascript", code: `const price = 10;\nconst total = price * 2; // 20` },
    },
  ],

  bestPractices: [
    "Declare variables at the top of the scope that uses them, before the code that reads them; this makes hoisting irrelevant.",
    "Prefer `const`/`let` over `var` so ordering mistakes throw a ReferenceError instead of producing `undefined`.",
    "Use function declarations for top-level helpers when you want \"main logic first, helpers below\" files; use `const` arrow functions for values passed around.",
    "Avoid code with side effects at module top level that depends on declarations further down; initialise lazily when order is hard to guarantee.",
    "Break circular imports between modules; they are the most common source of TDZ errors in large codebases.",
    "Do not declare functions inside blocks in sloppy-mode code.",
  ],

  interview: [
    {
      question: "What is hoisting?",
      answer: "Hoisting is the observable effect of declaration instantiation: before a scope's code runs, the engine creates bindings for all declarations in it. `var` bindings are initialised to `undefined`, function declarations to their function object, and `let`/`const`/`class` are left uninitialised. Code is not moved; the bindings simply exist before their declaration line executes.",
      level: "beginner",
    },
    {
      question: "Are let and const hoisted?",
      answer: "Yes. Their bindings are created when the scope is entered, which is why they shadow outer variables from the start of the block. But they are uninitialised until the declaration runs, and accessing them in that Temporal Dead Zone throws a ReferenceError.",
      level: "intermediate",
    },
    {
      question: "What is the Temporal Dead Zone and why is it called temporal?",
      answer: "The TDZ is the time between entering a scope and evaluating a `let`/`const`/`class` declaration, during which accessing the binding throws. It is temporal because it depends on execution order, not source position: a function written above the declaration can safely read the variable if it is called after the declaration has executed.",
      level: "intermediate",
    },
    {
      question: "Why does `typeof undeclaredVar` return \"undefined\" but `typeof x` throws when x is a let in its TDZ?",
      answer: "For an unresolvable reference, `typeof` is specified to return \"undefined\" instead of throwing. A `let` in its TDZ is resolvable (the binding exists), so `typeof` performs a normal read of the binding, which throws because it is uninitialised.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "ht-ex-predict",
      title: "Encode the hoisting rules",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `readBeforeDeclaration(kind)` that returns what happens when code **reads** a name before its declaration line runs (in the same scope). `kind` is one of `\"var\"`, `\"let\"`, `\"const\"`, `\"class\"`, `\"function\"`. Return `\"undefined\"` if the read yields `undefined`, `\"ReferenceError\"` if it throws, and `\"function\"` if the read yields the function itself.",
      requirements: ["Handle all five kinds", "Return exactly one of the three strings"],
      input: "readBeforeDeclaration(\"let\")",
      expectedOutput: "\"ReferenceError\"",
      starter: `function readBeforeDeclaration(kind) {
  // Return "undefined", "ReferenceError" or "function"
  return "undefined";
}
`,
      hints: [
        "Only one kind is initialised to `undefined` during the creation phase.",
        "Only function declarations are initialised with their value; `let`, `const` and `class` are left uninitialised.",
      ],
      tests: [
        { description: "var", call: "readBeforeDeclaration('var')", expected: "undefined" },
        { description: "let", call: "readBeforeDeclaration('let')", expected: "ReferenceError" },
        { description: "function", call: "readBeforeDeclaration('function')", expected: "function" },
        { description: "const and class", call: "[readBeforeDeclaration('const'), readBeforeDeclaration('class')]", expected: ["ReferenceError", "ReferenceError"], hidden: true },
      ],
      solution: `function readBeforeDeclaration(kind) {
  switch (kind) {
    case "var":
      return "undefined";       // initialised to undefined
    case "function":
      return "function";        // initialised with the function object
    case "let":
    case "const":
    case "class":
      return "ReferenceError";  // uninitialised: Temporal Dead Zone
    default:
      throw new Error("Unknown declaration kind: " + kind);
  }
}`,
      explanation: "During declaration instantiation every binding is created, but only `var` (to `undefined`) and function declarations (to their function object) are initialised. `let`, `const` and `class` stay uninitialised until their declaration is evaluated, so reading them throws a ReferenceError.",
    },
    {
      kind: "code",
      id: "ht-ex-fix-order",
      title: "Fix a startup TDZ crash",
      difficulty: "medium",
      language: "javascript",
      prompt: "This tax module crashes as soon as it loads with `ReferenceError: Cannot access 'RATES' before initialization`. Reorder (or restructure) the code so that it loads, and `priceWithTax(100)` returns `120` using the standard rate. Keep `RATES` as a `const` and keep `DEFAULT_RATE` computed by calling `getRate(\"standard\")`.",
      requirements: ["Keep `const RATES`", "Keep `DEFAULT_RATE = getRate(\"standard\")`", "`priceWithTax(net, kind?)` uses `kind`'s rate when given, otherwise the default", "Round to 2 decimals"],
      input: "priceWithTax(100)",
      expectedOutput: "120",
      starter: `const DEFAULT_RATE = getRate("standard"); // runs at load time

const RATES = { standard: 0.2, reduced: 0.05, zero: 0 };

function getRate(kind) {
  if (!(kind in RATES)) throw new Error("Unknown rate: " + kind);
  return RATES[kind];
}

function priceWithTax(net, kind) {
  const rate = kind === undefined ? DEFAULT_RATE : getRate(kind);
  return Math.round(net * (1 + rate) * 100) / 100;
}
`,
      hints: [
        "`getRate` is a function declaration, so it can be called early. What does it read?",
        "`RATES` is in its TDZ when the first line runs. Move the `RATES` declaration above `DEFAULT_RATE`.",
      ],
      tests: [
        { description: "default (standard) rate", call: "priceWithTax(100)", expected: 120 },
        { description: "reduced rate", call: "priceWithTax(100, 'reduced')", expected: 105 },
        { description: "zero rate", call: "priceWithTax(19.99, 'zero')", expected: 19.99 },
        { description: "rounds to 2 decimals", call: "priceWithTax(9.99)", expected: 11.99, hidden: true },
      ],
      solution: `const RATES = { standard: 0.2, reduced: 0.05, zero: 0 };

function getRate(kind) {
  if (!(kind in RATES)) throw new Error("Unknown rate: " + kind);
  return RATES[kind];
}

const DEFAULT_RATE = getRate("standard"); // RATES is initialised now

function priceWithTax(net, kind) {
  const rate = kind === undefined ? DEFAULT_RATE : getRate(kind);
  return Math.round(net * (1 + rate) * 100) / 100;
}`,
      explanation: "Calling `getRate` early is fine because function declarations are fully hoisted, but `getRate` reads `RATES`, which is still in its Temporal Dead Zone when line 1 runs. Moving the `RATES` declaration first ends its TDZ before anything reads it. The rule: data that top-level code reads must be initialised before that code runs.",
    },
    {
      kind: "code",
      id: "ht-ex-classify-error",
      title: "Tell TDZ errors from undeclared names",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `classifyAccess(fn)`: call `fn()` and return `{ ok: true, value }` if it succeeds. If it throws a `ReferenceError` whose message contains `\"before initialization\"`, return `{ ok: false, reason: \"tdz\" }`. For any other `ReferenceError`, return `{ ok: false, reason: \"undeclared\" }`. Re-throw any other error type.",
      requirements: ["Use try/catch", "Check `instanceof ReferenceError`", "Re-throw errors that are not ReferenceErrors"],
      input: "classifyAccess(() => { const v = x; let x = 1; return v; })",
      expectedOutput: "{ ok: false, reason: 'tdz' }",
      starter: `function classifyAccess(fn) {
  return { ok: true, value: fn() };
}
`,
      hints: [
        "Wrap the call: `try { return { ok: true, value: fn() }; } catch (err) { ... }`.",
        "Inside `catch`, check `err instanceof ReferenceError` first, then `err.message.includes(\"before initialization\")`.",
        "End the catch block with `throw err;` for anything else.",
      ],
      tests: [
        { description: "successful call", call: "classifyAccess(() => 42)", expected: { ok: true, value: 42 } },
        { description: "TDZ access", call: "classifyAccess(() => { const v = x; let x = 1; return v; })", expected: { ok: false, reason: "tdz" } },
        { description: "undeclared name", call: "classifyAccess(() => someNameThatDoesNotExist)", expected: { ok: false, reason: "undeclared" } },
        { description: "other errors are re-thrown", call: "(() => { try { classifyAccess(() => null.x); return 'swallowed'; } catch (e) { return e.name; } })()", expected: "TypeError", hidden: true },
        { description: "typeof in TDZ is also TDZ", call: "classifyAccess(() => { const t = typeof y; let y; return t; })", expected: { ok: false, reason: "tdz" }, hidden: true },
      ],
      solution: `function classifyAccess(fn) {
  try {
    return { ok: true, value: fn() };
  } catch (err) {
    if (err instanceof ReferenceError) {
      return err.message.includes("before initialization")
        ? { ok: false, reason: "tdz" }
        : { ok: false, reason: "undeclared" };
    }
    throw err; // not our concern: let the caller handle it
  }
}`,
      explanation: "Both mistakes produce a `ReferenceError`, but for different reasons: a TDZ error means the binding exists and is not initialised yet (an ordering bug), while \"is not defined\" means no binding exists anywhere in the scope chain (a typo or missing declaration). Note that the message text is engine-specific (V8 and SpiderMonkey both mention \"before initialization\"); production code should not depend on error messages, but this distinction is useful when reading logs.",
    },
  ],

  quiz: [
    {
      id: "ht-q-var",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this print?",
      code: { language: "javascript", code: `console.log(total);\nvar total = 5;` },
      options: ["5", "undefined", "ReferenceError", "null"],
      answer: 1,
      optionNotes: ["The assignment has not run yet.", null, "`var` bindings are initialised to `undefined`, so there is no TDZ.", "Uninitialised `var` is `undefined`, not `null`."],
      explanation: "The `var` binding is created and set to `undefined` during the creation phase; the assignment `= 5` happens only when its line executes.",
    },
    {
      id: "ht-q-shadow",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What happens when this runs?",
      code: { language: "javascript", code: `let name = "outer";\nfunction show() {\n  console.log(name);\n  let name = "inner";\n}\nshow();` },
      options: ["Logs \"outer\"", "Logs \"inner\"", "Logs undefined", "Throws ReferenceError"],
      answer: 3,
      optionNotes: ["The inner `let name` binding exists from the start of the function and shadows the outer one.", "The assignment has not happened when `console.log` runs.", "That would be the `var` behaviour.", null],
      explanation: "The inner `name` is hoisted to the top of `show`'s scope, shadowing the outer `name`, but it is uninitialised (TDZ) when `console.log` runs, so the read throws.",
    },
    {
      id: "ht-q-expression",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why does this throw `TypeError: init is not a function`?",
      code: { language: "javascript", code: `init();\nvar init = function () { console.log("ready"); };` },
      options: [
        "Function expressions are not hoisted at all",
        "`init` is hoisted as a var with value undefined; the function is assigned later",
        "`init` is in the Temporal Dead Zone",
        "Anonymous functions cannot be called",
      ],
      answer: 1,
      optionNotes: ["The *variable* is hoisted; only the assignment of the function happens later.", null, "A TDZ access would be a ReferenceError, and `var` has no TDZ.", "Anonymous functions can be called normally."],
      explanation: "Only the `var init` declaration is processed early (value `undefined`). Calling `undefined()` is a TypeError. A function declaration, or moving the call below the assignment, fixes it.",
    },
    {
      id: "ht-q-typeof",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`typeof x` never throws, even if `x` is a `let` variable in its Temporal Dead Zone.",
      answer: false,
      explanation: "`typeof` only returns \"undefined\" for *unresolvable* names. A `let` in its TDZ is resolvable but uninitialised, so `typeof x` throws a ReferenceError.",
    },
    {
      id: "ht-q-which",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which of these can be **called** successfully on a line above their definition, in the same scope? (Select all that apply)",
      options: ["`function a() {}`", "`var b = function () {}`", "`const c = () => {}`", "`async function d() {}`", "`function* e() {}`"],
      answers: [0, 3, 4],
      optionNotes: [null, "`b` is `undefined` before the assignment.", "`c` is in its TDZ.", null, null],
      explanation: "All function *declarations* (plain, async, generator) are initialised during the creation phase. Function expressions and arrows follow the hoisting rules of the variable they are assigned to.",
    },
    {
      id: "ht-q-default-params",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "What does `f()` do?",
      code: { language: "javascript", code: `function f(a = b, b = 2) {\n  return a + b;\n}\nconsole.log(f());` },
      options: ["Logs 4", "Logs NaN", "Throws ReferenceError", "Logs undefined"],
      answer: 2,
      optionNotes: ["`a`'s default cannot see the value of `b` yet.", "That would require `b` to be `undefined`, but it is uninitialised.", null, "The function never reaches `return`."],
      explanation: "Parameters are initialised left to right. When `a`'s default `b` is evaluated, `b` is still in its TDZ, so a ReferenceError is thrown. `f(1)` would return 3.",
    },
  ],

  recap: [
    "Hoisting = bindings are created when a scope is entered, before any of its code runs; nothing is moved.",
    "`var` starts as `undefined`; function declarations start as the full function; `let`/`const`/`class` start uninitialised.",
    "Accessing an uninitialised binding (even with `typeof`) throws ReferenceError: the Temporal Dead Zone.",
    "The TDZ is temporal: what matters is when the access executes, not where it is written.",
    "Function expressions and arrows hoist like their variable: TypeError with `var`, ReferenceError with `let`/`const`.",
    "Declare before use and avoid load-time code that depends on later declarations or circular imports.",
  ],

  flashcards: [
    { id: "ht-fc-hoisting", kind: "definition", front: "What is hoisting?", back: "Bindings for all declarations in a scope are created when the scope is entered, before its code runs. Their initial state depends on the declaration kind." },
    { id: "ht-fc-tdz", kind: "definition", front: "What is the Temporal Dead Zone?", back: "The time from entering a scope until a `let`/`const`/`class` declaration is evaluated. Any access to the binding during it throws ReferenceError." },
    { id: "ht-fc-initial", kind: "concept", front: "Initial values: var / function / let / const / class?", back: "`undefined` / the function object / uninitialised / uninitialised / uninitialised." },
    { id: "ht-fc-fnexpr", kind: "mistake", front: "Why does `run(); var run = () => {};` throw a TypeError?", back: "`run` is hoisted as a `var` with value `undefined`. Calling `undefined` is a TypeError." },
    { id: "ht-fc-typeof", kind: "interview", front: "Is `typeof x` always safe?", back: "Only for undeclared names. If `x` is a `let`/`const`/`class` in its TDZ, `typeof x` throws." },
  ],

  references: [
    { label: "MDN: Hoisting", url: "https://developer.mozilla.org/en-US/docs/Glossary/Hoisting" },
    { label: "MDN: let and the Temporal Dead Zone", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/let#temporal_dead_zone_tdz" },
    { label: "MDN: Function declarations", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/function" },
    { label: "ECMAScript spec: FunctionDeclarationInstantiation", url: "https://tc39.es/ecma262/#sec-functiondeclarationinstantiation" },
  ],
};

export default hoistingAndTheTdz;
