import type { Lesson } from "@/types/content";

const variablesAndDeclarations: Lesson = {
  slug: "variables-and-declarations",
  title: "Variables: var, let and const",
  level: "beginner",
  minutes: 25,
  summary: "Declare variables with let and const, understand what var does differently, and separate reassigning a binding from mutating a value.",
  objectives: [
    "Declare and initialise variables with let and const",
    "Explain how var differs from let and const in scope, redeclaration and hoisting",
    "Distinguish reassigning a variable from mutating the object it points to",
    "Choose names and declarations that make code easier to read and safer to change",
  ],
  keyConcepts: ["Binding", "Declaration vs initialisation", "Block scope", "Function scope", "Reassignment", "Mutation", "Object.freeze", "Naming conventions"],

  what: `A **variable** is a named reference to a value. In JavaScript the name is called a **binding** (or identifier) and the value can be anything: a number, a string, an object, a function.

You create bindings with one of three keywords:

- \`const\` creates a binding that **cannot be reassigned**. It must be initialised when declared.
- \`let\` creates a binding that **can be reassigned** later.
- \`var\` is the original (pre-2015) keyword. It still works but has looser, older rules for scope and redeclaration.

Modern code uses \`const\` by default, \`let\` when a value genuinely needs to change, and avoids \`var\`.`,

  why: `Programs need to remember things: a running total, the current user, the result of a request. Variables give those values a name so you can read and update them.

Choosing the right declaration is not cosmetic:

- \`const\` tells readers (and linters) "this name always refers to the same value", which removes a whole class of accidental-overwrite bugs.
- \`let\` and \`const\` are **block-scoped**, so a variable declared inside an \`if\` or a loop cannot leak out and collide with another one.
- \`var\` is function-scoped and can be redeclared silently. In large codebases this caused real bugs (the classic "every click handler logs the last index" problem), which is why ES2015 introduced \`let\` and \`const\`.`,

  how: `When the engine prepares to run a block of code, it scans it for declarations and creates an entry for each name in an **environment record** (think of it as a dictionary of names for that scope).

- A \`var\` binding is created at the **function** level and immediately initialised to \`undefined\`.
- A \`let\` or \`const\` binding is created at the **block** level (the nearest \`{ … }\`) but left **uninitialised** until the declaration line actually runs. Touching it earlier throws a \`ReferenceError\` (the *Temporal Dead Zone*).
- A \`const\` binding is marked immutable: any later assignment to that *name* throws a \`TypeError\`.

Crucially, \`const\` protects the **binding**, not the **value**. If the value is an object or array, its contents can still change. Hoisting and the TDZ are covered in depth in *Module 5: Scope and Execution Context*.`,

  subtopics: [
    {
      title: "Declaring and initialising variables",
      body: `**Declaration** introduces a name; **initialisation** gives it its first value. \`let\` and \`var\` allow declaring without a value (the variable holds \`undefined\`). \`const\` requires an initialiser because it can never be assigned later.

You can declare several variables in one statement separated by commas, but one declaration per line is easier to read and to change in code review.`,
      code: {
        language: "javascript",
        code: `let count;            // declared, value is undefined
count = 1;            // assigned later
const limit = 10;     // declared and initialised together
// const missing;     // SyntaxError: Missing initializer in const declaration
let a = 1, b = 2;     // legal, but prefer one per line`,
      },
    },
    {
      title: "var, let and const compared",
      body: `| | \`var\` | \`let\` | \`const\` |
|---|---|---|---|
| Scope | Function | Block | Block |
| Reassign | Yes | Yes | No |
| Redeclare in same scope | Yes (silently) | No (SyntaxError) | No (SyntaxError) |
| Access before declaration | \`undefined\` | ReferenceError (TDZ) | ReferenceError (TDZ) |
| Top-level in a classic script | Becomes a \`globalThis\` property | Global, but not a property | Global, but not a property |
| Fresh binding per loop iteration | No | Yes | Yes (in \`for…of\`/\`for…in\`) |

> [!TIP]
> Default to \`const\`. Switch to \`let\` only when the linter or your logic shows the variable must be reassigned (counters, accumulators, state machines).`,
    },
    {
      title: "Reassignment vs mutation",
      body: `**Reassignment** points a binding at a different value: \`x = 5\`. **Mutation** changes the inside of an object that a binding points to: \`user.name = "Ada"\`, \`list.push(3)\`.

\`const\` forbids reassignment only. To prevent mutation you need a different tool: \`Object.freeze()\` (shallow), immutable update patterns (\`{ ...obj, key: value }\`), or libraries designed for immutability. This distinction is the root of many "but I used const!" surprises.`,
      code: {
        language: "javascript",
        code: `const cart = [];
cart.push("apple");   // OK: mutation
// cart = ["pear"];   // TypeError: reassignment of a const binding`,
      },
    },
    {
      title: "Redeclaration and shadowing",
      body: `Declaring the same name twice in the **same scope** is a \`SyntaxError\` with \`let\`/\`const\`, which catches copy-paste mistakes early. \`var\` allows it silently, so the second declaration just reuses the first variable.

Declaring the same name in an **inner** scope is legal with every keyword and is called **shadowing**: inside the inner block the new binding hides the outer one. Shadowing is occasionally useful but often confusing, so many teams enable the \`no-shadow\` lint rule.`,
      code: {
        language: "javascript",
        code: `const status = "outer";
if (true) {
  const status = "inner";   // shadows the outer binding
  console.log(status);      // "inner"
}
console.log(status);        // "outer"`,
      },
    },
    {
      title: "Naming rules and conventions",
      body: `Identifiers may contain letters, digits, \`_\` and \`$\`, must not start with a digit, are case-sensitive, and cannot be reserved words (\`class\`, \`return\`, \`let\` in strict code…).

Conventions used across the ecosystem:

- \`camelCase\` for variables and functions: \`userCount\`, \`fetchOrders\`.
- \`PascalCase\` for classes and React components: \`OrderService\`.
- \`UPPER_SNAKE_CASE\` for true constants known before the program runs: \`MAX_RETRIES\`.
- Booleans read as questions: \`isLoading\`, \`hasAccess\`, \`canEdit\`.
- Avoid single letters except for tiny scopes such as loop indices.`,
    },
  ],

  syntax: {
    body: "The general form is `keyword name = initialValue;`. Destructuring lets you declare several bindings from an object or array at once.",
    code: {
      language: "javascript",
      code: `const PI = 3.14159;             // constant binding
let attempts = 0;               // reassignable binding
var legacy = "avoid in new code";

attempts += 1;                  // reassignment

const { name, age } = { name: "Ada", age: 36 }; // object destructuring
const [first, second] = [10, 20];               // array destructuring`,
    },
  },

  examples: [
    {
      id: "vd-basic",
      title: "let can be reassigned, const cannot",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `let score = 10;
score = score + 5; // allowed: let binding

const maxScore = 100;
console.log(score, maxScore);

try {
  maxScore = 200; // not allowed: const binding
} catch (error) {
  console.log(error.name + ": " + error.message);
}`,
      expectedOutput: `15 100
TypeError: Assignment to constant variable.`,
      explanation: "Reassigning a `let` works as expected. Assigning to a `const` throws a `TypeError` at runtime (V8's message is shown). Note that this is a *runtime* error, so the lines before it already ran.",
    },
    {
      id: "vd-block-scope",
      title: "Block scope vs function scope",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function demo() {
  if (true) {
    var functionScoped = "var";
    let blockScoped = "let";
    const alsoBlockScoped = "const";
  }
  console.log(functionScoped);          // visible: var ignores the block
  console.log(typeof blockScoped);      // not visible outside the block
  console.log(typeof alsoBlockScoped);
}

demo();`,
      expectedOutput: `var
undefined
undefined`,
      explanation: "`var` is scoped to the whole function, so it is still visible after the `if` block ends. `let` and `const` exist only inside the `{ }` where they were declared. `typeof` on a name that is not in scope returns `\"undefined\"` instead of throwing, which is why the example can print it safely.",
    },
    {
      id: "vd-mutation",
      title: "const does not make objects immutable",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const user = { name: "Ada", roles: ["admin"] };
user.name = "Grace";        // mutation: allowed
user.roles.push("editor");  // mutation: allowed
console.log(user);

const settings = Object.freeze({ theme: "dark", limits: { uploads: 5 } });

function tryToChange() {
  "use strict"; // in strict mode, writing to a frozen object throws
  try {
    settings.theme = "light";
  } catch (error) {
    console.log(error.name);
  }
  settings.limits.uploads = 50; // freeze is shallow: nested object is not frozen
}

tryToChange();
console.log(settings.theme, settings.limits.uploads);`,
      expectedOutput: `{ name: 'Grace', roles: [ 'admin', 'editor' ] }
TypeError
dark 50`,
      explanation: "`const` only locks the binding `user`; the object it points to can change freely. `Object.freeze` makes an object's own properties read-only (throwing in strict mode, silently ignoring the write in sloppy mode), but it is **shallow**: `settings.limits` is a separate object that remains mutable.",
    },
    {
      id: "vd-loop-bindings",
      title: "Per-iteration bindings: var vs let in loops",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const viaVar = [];
for (var i = 0; i < 3; i++) {
  viaVar.push(() => i); // every function sees the same single i
}

const viaLet = [];
for (let j = 0; j < 3; j++) {
  viaLet.push(() => j); // each iteration gets its own j
}

console.log(viaVar.map((read) => read()));
console.log(viaLet.map((read) => read()));`,
      expectedOutput: `[ 3, 3, 3 ]
[ 0, 1, 2 ]`,
      explanation: "With `var` there is one `i` for the whole function; by the time the functions run, the loop has finished and `i` is 3. A `for (let …)` loop creates a **new binding for every iteration** and copies the current value into it, so each arrow function captures a different `j`. This is the famous bug that motivated `let`; the capturing mechanism is explained in the Closures lesson.",
    },
    {
      id: "vd-real-world",
      title: "Real-world: choosing declarations in a function",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const TAX_RATE = 0.2; // known before the program runs, never reassigned

function summariseOrder(items) {
  let subtotal = 0; // accumulator: reassigned on purpose
  for (const item of items) { // fresh const binding per iteration
    subtotal += item.price * item.qty;
  }
  const tax = subtotal * TAX_RATE; // computed once, never changes
  const total = subtotal + tax;
  return { subtotal, tax, total };
}

console.log(summariseOrder([{ price: 10, qty: 2 }, { price: 5, qty: 1 }]));`,
      expectedOutput: `{ subtotal: 25, tax: 5, total: 30 }`,
      explanation: "Only `subtotal` needs `let`, because it accumulates. Everything else is `const`, including the loop variable in `for…of` (each iteration gets a new binding, so `const` is allowed). Reading this function, you immediately know that only one name changes over time, which makes it easier to review and debug.",
    },
  ],

  internals: `### Environment records

Every scope (global, function, block, module) has an **environment record** that maps names to values. The spec distinguishes:

- **Declarative records** for functions, blocks and modules, holding \`let\`, \`const\`, \`class\`, parameters and (in functions) \`var\` bindings.
- An **object record** for the global scope of classic scripts, backed by the global object. Top-level \`var\` and function declarations become properties of \`globalThis\` (\`window\` in browsers); top-level \`let\`/\`const\` live in a separate declarative record and do **not** become properties.

### Binding states

A \`let\`/\`const\` binding is created when its scope is entered but stays **uninitialised** until its declaration executes; reading it in that window throws a \`ReferenceError\`. \`var\` bindings are initialised to \`undefined\` immediately. \`const\` bindings are flagged immutable, so the engine throws on any \`SetMutableBinding\` call.

### Loops

For \`for (let i = …; …; …)\` the spec performs *CreatePerIterationEnvironment*: before each iteration it creates a new environment and copies the current values into it. Engines optimise this away when no closure captures the variable, so \`let\` in loops costs nothing in typical code.

> [!NOTE]
> ES modules (\`<script type="module">\`, \`.mjs\`, files using \`import\`) have their own module scope: even \`var\` at the top of a module does not create a global property.`,

  mistakes: [
    {
      title: "Believing const makes values immutable",
      explanation: "`const` prevents reassigning the variable, not changing the object. Use immutable update patterns or `Object.freeze` when you need to protect the contents.",
      wrong: { language: "javascript", code: `const DEFAULTS = { retries: 3 };\nfunction configure(options) {\n  const config = DEFAULTS;   // same object!\n  config.retries = options.retries;\n  return config;             // DEFAULTS has now been changed for everyone\n}` },
      right: { language: "javascript", code: `const DEFAULTS = Object.freeze({ retries: 3 });\nfunction configure(options) {\n  return { ...DEFAULTS, ...options }; // new object, DEFAULTS untouched\n}` },
    },
    {
      title: "Using var in loops with callbacks",
      explanation: "A single function-scoped `var` is shared by every iteration, so callbacks created in the loop all see its final value.",
      wrong: { language: "javascript", code: `for (var i = 0; i < buttons.length; i++) {\n  buttons[i].onclick = () => console.log("clicked", i); // always the last i\n}` },
      right: { language: "javascript", code: `for (let i = 0; i < buttons.length; i++) {\n  buttons[i].onclick = () => console.log("clicked", i); // correct i per button\n}` },
    },
    {
      title: "Assigning to an undeclared variable",
      explanation: "In sloppy (non-strict) mode, assigning to a name that was never declared silently creates a global variable. A typo such as `totl = 5` therefore creates a new global instead of failing. Strict mode (and every ES module and class body) throws a `ReferenceError` instead. Always declare variables and keep code in strict mode or modules.",
      wrong: { language: "javascript", code: `function addItem(price) {\n  totl = total + price; // typo creates a global 'totl' in sloppy mode\n}` },
      right: { language: "javascript", code: `"use strict";\nlet total = 0;\nfunction addItem(price) {\n  total = total + price;\n}` },
    },
  ],

  bestPractices: [
    "Use `const` by default and `let` only when reassignment is required; enable ESLint's `prefer-const` and `no-var` rules.",
    "Declare variables in the smallest scope that needs them, close to where they are first used.",
    "Prefer creating new objects (`{ ...obj, changed: value }`) to mutating shared ones, especially for configuration and state.",
    "Write code as ES modules or with `\"use strict\"` so accidental globals and writes to frozen objects throw instead of failing silently.",
    "Use descriptive, intention-revealing names (`retryDelayMs` rather than `d`) and include units where relevant.",
  ],

  interview: [
    {
      question: "What are the differences between var, let and const?",
      answer: "`var` is function-scoped, can be redeclared, is initialised to `undefined` when its scope is created, and at the top level of a script becomes a property of the global object. `let` and `const` are block-scoped, cannot be redeclared in the same scope, and are in the Temporal Dead Zone until their declaration runs. `const` additionally forbids reassignment and requires an initialiser. `let` and `const` also get a fresh binding per loop iteration.",
      level: "beginner",
    },
    {
      question: "If an object is declared with const, can you change its properties?",
      answer: "Yes. `const` makes the *binding* immutable, not the value. You can add, change and delete properties or push to an array. To prevent that you can use `Object.freeze` (shallow), a deep-freeze helper, or immutable update patterns.",
      level: "beginner",
    },
    {
      question: "Why does a for loop with var and setTimeout log the same number repeatedly?",
      answer: "There is only one function-scoped `var i`. The callbacks run after the loop finishes, so they all read the final value. With `let`, the loop creates a new binding per iteration, so each callback closes over its own value. Before ES2015 people fixed this with an IIFE that captured `i` as a parameter.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "vd-ex-greeters",
      title: "Fix the shared loop variable",
      difficulty: "easy",
      language: "javascript",
      prompt: "`makeGreeters(names)` should return an array of functions, where calling the function at index `k` returns `\"Hello, \" + names[k]`. The starter uses `var` and every greeter returns the wrong value. Fix it.",
      requirements: ["Return one function per name", "Each function returns the greeting for its own name", "Do not change the function signature"],
      input: `makeGreeters(["Ada", "Linus"])[0]()`,
      expectedOutput: `"Hello, Ada"`,
      starter: `function makeGreeters(names) {
  var greeters = [];
  for (var i = 0; i < names.length; i++) {
    greeters.push(function () {
      return "Hello, " + names[i];
    });
  }
  return greeters;
}
`,
      hints: [
        "Think about how many `i` variables exist with `var` and what value it has when the greeters are called.",
        "Changing the loop declaration from `var` to `let` gives each iteration its own binding.",
      ],
      tests: [
        { description: "first greeter greets Ada", call: `makeGreeters(["Ada", "Linus"])[0]()`, expected: "Hello, Ada" },
        { description: "second greeter greets Linus", call: `makeGreeters(["Ada", "Linus"])[1]()`, expected: "Hello, Linus" },
        { description: "returns one greeter per name", call: `makeGreeters(["a", "b", "c"]).length`, expected: 3 },
        { description: "empty input gives empty array", call: `makeGreeters([]).length`, expected: 0, hidden: true },
      ],
      solution: `function makeGreeters(names) {
  const greeters = [];
  for (let i = 0; i < names.length; i++) {
    greeters.push(() => "Hello, " + names[i]);
  }
  return greeters;
}`,
      explanation: "With `let`, each loop iteration creates a new `i` binding, so each greeter remembers its own index. The original code had a single `var i` that equalled `names.length` when the greeters ran, so `names[i]` was `undefined`.",
    },
    {
      kind: "code",
      id: "vd-ex-update",
      title: "Update settings without mutation",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `updateSettings(settings, changes)` that returns a **new** object containing all properties of `settings` overridden by `changes`. The original `settings` object must not be modified, even though callers hold it in a `const`.",
      requirements: ["Return a new object", "Properties in `changes` win", "Do not mutate `settings`"],
      input: `updateSettings({ theme: "light", lang: "en" }, { theme: "dark" })`,
      expectedOutput: `{ theme: "dark", lang: "en" }`,
      starter: `function updateSettings(settings, changes) {
  return Object.assign(settings, changes);
}
`,
      hints: [
        "`Object.assign(target, …)` writes into its first argument. Which object is the target in the starter?",
        "Use an empty object as the target, or the spread syntax `{ ...settings, ...changes }`.",
      ],
      tests: [
        { description: "merges changes", call: `updateSettings({ theme: "light", lang: "en" }, { theme: "dark" })`, expected: { theme: "dark", lang: "en" } },
        { description: "does not mutate the original", call: `(() => { const s = { theme: "light" }; updateSettings(s, { theme: "dark" }); return s.theme; })()`, expected: "light" },
        { description: "returns a different object", call: `(() => { const s = { a: 1 }; return updateSettings(s, {}) !== s; })()`, expected: true, hidden: true },
      ],
      solution: `function updateSettings(settings, changes) {
  return { ...settings, ...changes };
}`,
      explanation: "Spread syntax copies own enumerable properties into a brand-new object literal, so the caller's object is untouched. This is the standard immutable update pattern used by React state, Redux reducers and configuration merging.",
    },
    {
      kind: "code",
      id: "vd-ex-deep-freeze",
      title: "Deep freeze a configuration object",
      difficulty: "hard",
      language: "javascript",
      prompt: "`Object.freeze` is shallow. Write `deepFreeze(obj)` that freezes `obj` **and every nested object or array** it contains (recursively), then returns `obj`.",
      requirements: ["Freeze the object itself", "Recursively freeze nested objects and arrays", "Return the same object reference"],
      input: `deepFreeze({ db: { host: "localhost" } })`,
      expectedOutput: "The same object, with obj and obj.db frozen",
      starter: `function deepFreeze(obj) {
  return obj;
}
`,
      hints: [
        "Loop over `Object.values(obj)` and recurse into values that are objects (`typeof value === \"object\" && value !== null`).",
        "Call `Object.freeze(obj)` and return it. Freezing children before or after the parent both work.",
      ],
      tests: [
        { description: "top level is frozen", call: `Object.isFrozen(deepFreeze({ a: 1 }))`, expected: true },
        { description: "nested object is frozen", call: `Object.isFrozen(deepFreeze({ a: { b: { c: 1 } } }).a.b)`, expected: true },
        { description: "nested arrays are frozen", call: `Object.isFrozen(deepFreeze({ list: [1, 2] }).list)`, expected: true },
        { description: "returns the same reference", call: `(() => { const o = {}; return deepFreeze(o) === o; })()`, expected: true },
        { description: "writes to nested values are ignored", call: `(() => { const o = deepFreeze({ a: { b: 1 } }); try { o.a.b = 2; } catch {} return o.a.b; })()`, expected: 1, hidden: true },
      ],
      solution: `function deepFreeze(obj) {
  for (const value of Object.values(obj)) {
    if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
      deepFreeze(value);
    }
  }
  return Object.freeze(obj);
}`,
      explanation: "The function walks every own property value and recurses into objects and arrays before freezing the parent. Skipping already-frozen values avoids infinite recursion on circular structures that were frozen earlier. `Object.freeze` returns its argument, so the same reference is returned.",
    },
  ],

  quiz: [
    {
      id: "vd-q-const-push",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What happens when this code runs?",
      code: { language: "javascript", code: `const items = [1, 2];\nitems.push(3);\nconsole.log(items.length);` },
      options: ["Logs 3", "Logs 2", "TypeError: Assignment to constant variable", "SyntaxError"],
      answer: 0,
      optionNotes: [null, "`push` really adds an element; the array is mutable.", "`push` mutates the array; it does not reassign `items`.", "This is valid syntax."],
      explanation: "`const` prevents reassigning `items`, but `push` mutates the array the binding points to. The array now has three elements.",
    },
    {
      id: "vd-q-block",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this log?",
      code: { language: "javascript", code: `function f() {\n  if (true) { var a = 1; let b = 2; }\n  return [typeof a, typeof b];\n}\nconsole.log(f());` },
      options: ["[ 'number', 'number' ]", "[ 'number', 'undefined' ]", "[ 'undefined', 'undefined' ]", "ReferenceError"],
      answer: 1,
      optionNotes: ["`b` is block-scoped to the `if`.", null, "`var a` is function-scoped, so it is visible.", "`typeof` on an out-of-scope name returns \"undefined\" rather than throwing."],
      explanation: "`var a` belongs to the function, so it is still a number after the block. `let b` exists only inside the block, so outside it `typeof b` is `\"undefined\"`.",
    },
    {
      id: "vd-q-redeclare",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Declaring `let total` twice in the same scope is a SyntaxError, but declaring `var total` twice is allowed.",
      answer: true,
      explanation: "`let`/`const` redeclaration in the same scope is an early (parse-time) SyntaxError. `var` silently reuses the existing binding, which can hide mistakes.",
    },
    {
      id: "vd-q-which-let",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which of these variables **must** be declared with `let` rather than `const`? (Select all that apply)",
      options: ["A counter incremented inside a loop", "An array that you `push` items into", "A string reassigned in an `if/else` to pick a label", "An object whose properties you update"],
      answers: [0, 2],
      optionNotes: [null, "`push` mutates; the binding never changes, so `const` works.", null, "Updating properties is mutation, allowed with `const`."],
      explanation: "Only reassignment requires `let`. Incrementing a counter and assigning a new string both reassign the binding. Pushing to an array and setting object properties mutate the value and are fine with `const`.",
    },
    {
      id: "vd-q-loop",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "What does this log?",
      code: { language: "javascript", code: `const fns = [];\nfor (var i = 0; i < 2; i++) fns.push(() => i);\nconsole.log(fns[0]() + fns[1]());` },
      options: ["1", "4", "2", "NaN"],
      answer: 1,
      optionNotes: ["That would be 0 + 1, which requires per-iteration bindings (`let`).", null, "Both functions return the same final value, 2.", "`i` is a number, so the sum is a number."],
      explanation: "There is a single `var i`, which is 2 after the loop. Both functions return 2, so the sum is 4. With `let` the answer would be 0 + 1 = 1.",
    },
    {
      id: "vd-q-freeze",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which built-in method makes an object's own properties read-only (shallowly)? Answer in the form `Object.xxx`.",
      accepted: ["Object.freeze", "Object.freeze()", "freeze"],
      explanation: "`Object.freeze(obj)` prevents adding, removing or changing own properties. Nested objects are not affected, so a recursive helper is needed for deep immutability.",
    },
  ],

  recap: [
    "Use `const` by default, `let` when the binding must be reassigned, and avoid `var` in new code.",
    "`let` and `const` are block-scoped; `var` is function-scoped and can be redeclared silently.",
    "`const` protects the binding, not the value: objects and arrays declared with `const` can still be mutated.",
    "`for (let …)` creates a new binding per iteration, fixing the classic loop-callback bug.",
    "Undeclared assignments create globals in sloppy mode; strict mode and modules turn them into errors.",
  ],

  flashcards: [
    { id: "vd-fc-binding", kind: "definition", front: "What is a binding?", back: "The association between a name (identifier) and a value inside a scope's environment record." },
    { id: "vd-fc-const", kind: "concept", front: "Does `const` make an object immutable?", back: "No. It prevents reassigning the variable. The object's properties can still change unless you freeze it." },
    { id: "vd-fc-scope", kind: "concept", front: "Scope of `var` vs `let`/`const`?", back: "`var`: the enclosing function. `let`/`const`: the enclosing block `{ … }`." },
    { id: "vd-fc-loop", kind: "mistake", front: "Why do callbacks in a `for (var i…)` loop all see the same `i`?", back: "There is one shared function-scoped `i`; `let` creates a fresh binding per iteration." },
    { id: "vd-fc-naming", kind: "syntax", front: "Naming conventions for variables, classes and constants?", back: "`camelCase` variables/functions, `PascalCase` classes/components, `UPPER_SNAKE_CASE` for fixed constants." },
  ],

  references: [
    { label: "MDN: let", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/let" },
    { label: "MDN: const", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/const" },
    { label: "MDN: var", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/var" },
    { label: "MDN: Object.freeze()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze" },
  ],
};

export default variablesAndDeclarations;
