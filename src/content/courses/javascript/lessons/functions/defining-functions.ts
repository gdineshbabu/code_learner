import type { Lesson } from "@/types/content";

const definingFunctions: Lesson = {
  slug: "defining-functions",
  title: "Defining Functions: Declarations, Expressions, Arrows, return and IIFE",
  level: "beginner",
  minutes: 30,
  summary: "Learn the three ways to create a function in JavaScript, how they differ in hoisting, naming and `this`, how `return` works, and why IIFEs exist.",
  objectives: [
    "Write function declarations, function expressions and arrow functions",
    "Explain how the three forms differ in hoisting, naming, `this`, `arguments` and constructibility",
    "Use `return` correctly, including early returns, and avoid the automatic-semicolon trap",
    "Recognise the IIFE pattern and explain why modules and block scope replaced most uses of it",
  ],
  keyConcepts: ["Function declaration", "Function expression", "Arrow function", "Name inference", "return / implicit undefined", "ASI", "IIFE", "First-class function object"],

  what: `A **function** is a reusable block of code that takes inputs (parameters), does some work and optionally produces an output (its **return value**). In JavaScript, functions are **objects**: you can store them in variables, pass them to other functions and return them from functions.

There are three everyday ways to create one:

- a **function declaration**: \`function add(a, b) { return a + b; }\`
- a **function expression**: \`const add = function (a, b) { return a + b; };\`
- an **arrow function**: \`const add = (a, b) => a + b;\`

They all produce a callable function object, but they differ in *when* the function becomes available, how it is named, and how \`this\` and \`arguments\` behave inside it.`,

  why: `Functions are the main unit of organisation in JavaScript programs. They let you name an idea ("calculate the cart total"), reuse it, test it in isolation and hide the details from callers.

Choosing the right form matters in real code:

- Declarations can be called before the line they appear on, which is convenient for top-down readable files.
- Expressions and arrows are values, so they are the natural choice for callbacks, event handlers and configuration objects.
- Arrow functions do not have their own \`this\`, which removes a whole class of bugs in callbacks inside methods but makes them the *wrong* choice for object methods and constructors.

Misunderstanding \`return\` (for example a line break right after it) silently returns \`undefined\`, one of the most common beginner bugs in production code.`,

  how: `When the engine sets up a scope (see *Execution Context* in the Scope module), it scans it for declarations:

1. **Function declarations** are created in full during this setup phase, so the name is bound to a ready-to-call function *before* any line of that scope runs. This is function **hoisting**.
2. **Function expressions and arrow functions** are ordinary values. The variable that holds them (\`const add\`) is hoisted only as a binding; the function object is created when execution reaches that line.

Every function object carries internal slots: its code, a reference to the scope it was created in (its **[[Environment]]**, the basis of closures), and flags such as whether it can be called with \`new\`. Calling a function creates a new execution context, binds parameters to the arguments, runs the body, and returns either the value after \`return\` or \`undefined\` if the body finishes without one.`,

  subtopics: [
    {
      title: "Function declarations",
      body: `A declaration starts with the \`function\` keyword as a **statement** and must have a name. It is hoisted together with its body, so it can be called earlier in the same scope.

Declarations are block-scoped in strict mode and modules. In sloppy-mode scripts, declarations inside blocks have legacy, browser-specific semantics, so avoid declaring functions inside \`if\` blocks; assign an expression to a \`const\` instead.`,
      code: {
        language: "javascript",
        code: `console.log(square(4)); // 16: works before the declaration line

function square(n) {
  return n * n;
}`,
      },
    },
    {
      title: "Function expressions and name inference",
      body: `When \`function\` appears where a **value** is expected (right side of \`=\`, an argument, an array element), it is an expression. It can be **anonymous** or **named**.

A *named* function expression's name is only visible **inside** the function itself, which is useful for recursion and makes stack traces readable. For anonymous functions assigned to a variable, the engine **infers** the \`name\` property from the variable (\`const save = function () {}\` → \`save.name === "save"\`). Inference also works for object properties and default values, but not for functions passed directly as arguments.`,
      code: {
        language: "javascript",
        code: `const factorial = function fact(n) {
  return n <= 1 ? 1 : n * fact(n - 1); // "fact" is visible inside only
};
console.log(factorial(5)); // 120
// console.log(fact);      // ReferenceError: fact is not defined`,
      },
    },
    {
      title: "Arrow functions",
      body: `Arrow functions (ES2015) are a compact expression syntax: \`(params) => body\`. With a **concise body** (no braces) the expression's value is returned automatically. With a **block body** (\`{ ... }\`) you must write \`return\`.

Arrows are deliberately *lighter* than regular functions:

- no own \`this\`: they use the \`this\` of the surrounding scope (lexical \`this\`, covered in depth in the *this* module);
- no own \`arguments\` object: use rest parameters instead;
- no \`prototype\` property and they **cannot be called with \`new\`**;
- cannot be used as generators.

To return an object literal from a concise body, wrap it in parentheses: \`() => ({ ok: true })\`. Without them, the braces are parsed as a block.`,
    },
    {
      title: "Return statements",
      body: `\`return\` ends the function immediately and hands a value back to the caller. A function without \`return\` (or with a bare \`return;\`) returns \`undefined\`.

**Early returns** (guard clauses) handle edge cases at the top and keep the main logic un-nested.

> [!WARNING]
> Automatic Semicolon Insertion (ASI) inserts a semicolon after \`return\` if a **line break** follows it. \`return\` on its own line followed by an object on the next line returns \`undefined\`. Always start the returned expression on the same line as \`return\`.`,
    },
    {
      title: "IIFE: Immediately Invoked Function Expressions",
      body: `An IIFE is a function expression that is called as soon as it is defined: \`(function () { ... })();\`. The surrounding parentheses turn the \`function\` keyword into an expression so it can be invoked.

Before ES2015 there was no block scope (\`let\`/\`const\`) and no module system in browsers, so every top-level \`var\` became a global. IIFEs created a private function scope to avoid polluting the global object and to build the **module pattern** (return a public API, keep the rest private). Today ES modules and block scope cover most of this, but IIFEs are still seen in bundler output, in legacy code and as **async IIFEs** to use \`await\` where top-level await is unavailable (e.g. CommonJS files).`,
      code: {
        language: "javascript",
        code: `const counter = (function () {
  let count = 0;               // private: not reachable from outside
  return {
    increment() { return ++count; },
    current() { return count; },
  };
})();

counter.increment();
console.log(counter.current()); // 1`,
      },
    },
  ],

  syntax: {
    body: "The five shapes you will write daily. All of them create a function object; only the declaration is a statement.",
    code: {
      language: "javascript",
      code: `// 1. Declaration (hoisted with its body)
function add(a, b) {
  return a + b;
}

// 2. Function expression (anonymous; name inferred as "subtract")
const subtract = function (a, b) {
  return a - b;
};

// 3. Named function expression (name visible inside only)
const fib = function fibonacci(n) {
  return n < 2 ? n : fibonacci(n - 1) + fibonacci(n - 2);
};

// 4. Arrow functions
const double = (n) => n * 2;              // concise body: implicit return
const toPoint = (x, y) => ({ x, y });     // object literal needs parentheses
const log = (msg) => {                    // block body: explicit return
  console.log(msg);
};

// 5. IIFE (classic and async)
(function () { /* private scope */ })();
(async () => { /* await allowed here */ })();`,
    },
  },

  examples: [
    {
      id: "df-hoisting-forms",
      title: "Declarations are hoisted, expressions are not",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `console.log(typeof declared);   // already a function

try {
  expressed();                    // the const binding exists but is uninitialised
} catch (error) {
  console.log(error.name);
}

function declared() {
  return "declared";
}

const expressed = function () {
  return "expressed";
};

console.log(declared(), expressed());`,
      expectedOutput: `function
ReferenceError
declared expressed`,
      explanation: "The declaration is fully created before the scope starts running. The function expression is only assigned when execution reaches its line; before that, `expressed` is in the Temporal Dead Zone, so calling it throws a `ReferenceError`. Had it been declared with `var`, the error would be `TypeError: expressed is not a function`, because the variable would exist with value `undefined`.",
    },
    {
      id: "df-names",
      title: "Function names: declared, inferred and anonymous",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function declared() {}
const inferred = function () {};
const arrow = () => {};
const named = function realName() {};
const obj = { method() {}, prop: () => {} };

console.log(declared.name);
console.log(inferred.name);
console.log(arrow.name);
console.log(named.name);
console.log(obj.method.name, obj.prop.name);
console.log([() => {}][0].name === "");`,
      expectedOutput: `declared
inferred
arrow
realName
method prop
true`,
      explanation: "Every function has a `name` property used in stack traces and debugging tools. Anonymous functions assigned to a variable or property get an inferred name; a named expression keeps its own name. A function created inside an array literal has no binding to infer from, so its name is the empty string, which shows up as `(anonymous)` in stack traces.",
    },
    {
      id: "df-arrow-differences",
      title: "What arrow functions do not have",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function Regular() {}
const Arrow = () => {};

console.log(typeof Regular.prototype); // object
console.log(Arrow.prototype);          // undefined

try {
  new Arrow();
} catch (error) {
  console.log(error.name + ": arrows are not constructors");
}

function outer() {
  const inner = () => arguments.length; // uses outer's arguments
  return inner(99);
}
console.log(outer("a", "b", "c"));

const makeUser = (name) => ({ name, createdBy: "factory" });
console.log(makeUser("Ada"));`,
      expectedOutput: `object
undefined
TypeError: arrows are not constructors
3
{ name: 'Ada', createdBy: 'factory' }`,
      explanation: "Arrow functions have no `prototype` and no [[Construct]] behaviour, so `new` throws a `TypeError`. They also have no own `arguments`: inside `inner`, `arguments` refers to `outer`'s arguments (3 of them), not the `99` passed to `inner`. The same lexical lookup applies to `this`. Finally, wrapping the object literal in parentheses makes the concise body return it.",
    },
    {
      id: "df-asi-return",
      title: "The return-on-its-own-line trap",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function broken() {
  return
  {
    status: "ok"
  };
}

function fixed() {
  return {
    status: "ok",
  };
}

function noReturn() {
  const x = 1 + 1;
}

console.log(broken());
console.log(fixed());
console.log(noReturn());`,
      expectedOutput: `undefined
{ status: 'ok' }
undefined`,
      explanation: "A line break after `return` triggers Automatic Semicolon Insertion: `broken` is parsed as `return;` followed by an unreachable block containing a label `status:` and a string. `fixed` starts the object on the same line. `noReturn` falls off the end of its body and so returns `undefined`. Linters (ESLint `no-unreachable`) and formatters like Prettier catch the first case.",
    },
    {
      id: "df-module-pattern",
      title: "Real-world: a configuration module with an IIFE and guard clauses",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const rateLimiter = (function () {
  const limits = new Map(); // private state, invisible to callers
  const MAX_PER_WINDOW = 3;

  function check(userId) {
    if (!userId) return { allowed: false, reason: "missing user" }; // guard clause
    const used = limits.get(userId) ?? 0;
    if (used >= MAX_PER_WINDOW) return { allowed: false, reason: "limit reached" };
    limits.set(userId, used + 1);
    return { allowed: true, remaining: MAX_PER_WINDOW - used - 1 };
  }

  const reset = () => limits.clear();

  return { check, reset }; // public API
})();

console.log(rateLimiter.check("u1"));
rateLimiter.check("u1");
rateLimiter.check("u1");
console.log(rateLimiter.check("u1"));
console.log(rateLimiter.check(""));
console.log(typeof limits);`,
      expectedOutput: `{ allowed: true, remaining: 2 }
{ allowed: false, reason: 'limit reached' }
{ allowed: false, reason: 'missing user' }
undefined`,
      explanation: "This is the classic *module pattern*: the IIFE runs once, keeps `limits` private in its function scope, and returns only the functions callers should use. `check` uses early returns so each failure case exits immediately and the happy path stays flat. In a modern codebase you would write this as an ES module file with unexported `limits`, and the behaviour would be identical: the private state lives in a scope the caller cannot reach.",
    },
  ],

  internals: `### Function objects

Creating a function (OrdinaryFunctionCreate in the spec) allocates a heap object with internal slots:

- **[[ECMAScriptCode]]**: the parsed body. In V8 the body may only be *pre-parsed* until the first call (lazy parsing), then compiled to bytecode.
- **[[Environment]]**: the lexical environment the function was created in. This is what makes closures work.
- **[[ThisMode]]**: \`lexical\` for arrows (they never bind \`this\`), \`strict\` or \`global\` for regular functions.
- **[[Construct]]**: present for declarations, expressions and classes, absent for arrows and methods, which is why \`new arrow()\` throws.

### Declaration instantiation

When a function or script is entered, the engine runs *FunctionDeclarationInstantiation* / *GlobalDeclarationInstantiation*: it creates bindings for parameters, \`var\`s and \`let\`/\`const\` (uninitialised), and **instantiates every function declaration immediately**. That is the precise mechanism behind function hoisting (explored in the Scope module's *Hoisting and the TDZ* lesson).

### Why the parentheses in an IIFE

A statement that starts with \`function\` is parsed as a declaration, and a declaration cannot be called with \`()\` directly. Wrapping it in parentheses (or prefixing \`!\`, \`void\`, \`+\`) forces the parser into *expression* context. V8 also uses the leading parenthesis as a hint that the function will run immediately and parses it eagerly instead of lazily.`,

  mistakes: [
    {
      title: "Returning an object literal from a concise arrow without parentheses",
      explanation: "The braces are parsed as a block body, `name:` becomes a label, and the function returns `undefined`.",
      wrong: { language: "javascript", code: `const toUser = (name) => { name: name };\ntoUser("Ada"); // undefined` },
      right: { language: "javascript", code: `const toUser = (name) => ({ name });\ntoUser("Ada"); // { name: 'Ada' }` },
    },
    {
      title: "Using an arrow function as an object method",
      explanation: "Arrows take `this` from the surrounding scope, not from the object they are called on. Use method shorthand for methods.",
      wrong: { language: "javascript", code: `const account = {\n  balance: 100,\n  show: () => console.log(this.balance), // this is not account\n};` },
      right: { language: "javascript", code: `const account = {\n  balance: 100,\n  show() { console.log(this.balance); }, // 100\n};` },
    },
    {
      title: "Line break after return",
      explanation: "ASI turns `return` followed by a newline into `return;`. Start the value on the same line.",
      wrong: { language: "javascript", code: `function getConfig() {\n  return\n    { debug: true };\n}` },
      right: { language: "javascript", code: `function getConfig() {\n  return { debug: true };\n}` },
    },
    {
      title: "Calling a function expression before it is defined",
      explanation: "Only declarations are hoisted with their body. A `const`/`let` function is in the TDZ until its line runs; a `var` function is `undefined`.",
      wrong: { language: "javascript", code: `init();\nconst init = () => console.log("ready"); // ReferenceError` },
      right: { language: "javascript", code: `const init = () => console.log("ready");\ninit();` },
    },
  ],

  bestPractices: [
    "Use declarations for top-level named helpers and arrow functions for short callbacks; be consistent within a codebase (ESLint `func-style` can enforce it).",
    "Use method shorthand (`save() {}`) for object methods and `class` for constructors; never arrows for either.",
    "Prefer guard clauses with early `return` over deeply nested `if/else` blocks.",
    "Give non-trivial callbacks names (named expressions or named constants) so stack traces show meaningful frames instead of `(anonymous)`.",
    "Prefer ES modules over IIFEs for privacy in new code; reach for an async IIFE only where top-level `await` is not available.",
  ],

  interview: [
    {
      question: "What are the differences between a function declaration and a function expression?",
      answer: "A declaration is a statement with a mandatory name and is hoisted together with its body, so it can be called before its position in the scope. An expression is a value created when execution reaches it; the variable that holds it follows normal `var`/`let`/`const` hoisting rules. Expressions can be anonymous and can be passed inline as arguments. A named function expression's name is only in scope inside the function.",
      level: "beginner",
    },
    {
      question: "How do arrow functions differ from regular functions?",
      answer: "Arrows have lexical `this`, `arguments`, `super` and `new.target` (they inherit them from the enclosing scope), have no `prototype` property, cannot be used with `new`, and cannot be generators. They also offer a concise body with implicit return. They are ideal for callbacks and wrong for object methods, constructors and functions that need dynamic `this` (e.g. some event handlers).",
      level: "beginner",
    },
    {
      question: "What is an IIFE and is it still useful?",
      answer: "An Immediately Invoked Function Expression runs once at definition, creating a private scope. It was the standard way to avoid global variables and build the module pattern before `let`/`const` and ES modules. Today it is mostly found in bundler output and legacy code; the main modern use is an async IIFE to use `await` in environments without top-level await, such as CommonJS scripts.",
      level: "intermediate",
    },
    {
      question: "Why does `function () {}()` throw a SyntaxError but `(function () {})()` work?",
      answer: "At the start of a statement, the `function` keyword is parsed as a declaration, which needs a name and cannot be immediately called. Wrapping it in parentheses puts the parser in expression context, producing a function value that the following `()` invokes.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "df-ex-converters",
      title: "Three ways to write a converter",
      difficulty: "easy",
      language: "javascript",
      prompt: "Implement temperature helpers in three styles: `celsiusToFahrenheit` as a **function declaration**, `fahrenheitToCelsius` as a **function expression** assigned to a `const`, and `round1` as an **arrow function** that rounds a number to one decimal place. Both converters must return results rounded with `round1`. Formulas: F = C × 9/5 + 32 and C = (F − 32) × 5/9.",
      requirements: ["`celsiusToFahrenheit` is a declaration", "`fahrenheitToCelsius` is a `const` function expression", "`round1` is an arrow function", "Results are rounded to one decimal"],
      input: "celsiusToFahrenheit(37)",
      expectedOutput: "98.6",
      starter: `// function declaration
function celsiusToFahrenheit(c) {
  // return the converted value, rounded with round1
}

// function expression
const fahrenheitToCelsius = function (f) {
  // return the converted value, rounded with round1
};

// arrow function: round to one decimal place
const round1 = (n) => n;
`,
      hints: [
        "Rounding to one decimal: multiply by 10, round, divide by 10.",
        "`const round1 = (n) => Math.round(n * 10) / 10;`",
        "Declarations are hoisted, so `celsiusToFahrenheit` can use `round1` as long as it is *called* after `round1` is defined.",
      ],
      tests: [
        { description: "37°C → 98.6°F", call: "celsiusToFahrenheit(37)", expected: 98.6 },
        { description: "212°F → 100°C", call: "fahrenheitToCelsius(212)", expected: 100 },
        { description: "round1(2.345) is 2.3", call: "round1(2.345)", expected: 2.3 },
        { description: "-40 is the same in both scales", call: "[celsiusToFahrenheit(-40), fahrenheitToCelsius(-40)]", expected: [-40, -40], hidden: true },
        { description: "100°F → 37.8°C", call: "fahrenheitToCelsius(100)", expected: 37.8, hidden: true },
      ],
      solution: `function celsiusToFahrenheit(c) {
  return round1((c * 9) / 5 + 32);
}

const fahrenheitToCelsius = function (f) {
  return round1(((f - 32) * 5) / 9);
};

const round1 = (n) => Math.round(n * 10) / 10;`,
      explanation: "All three forms produce ordinary function objects. The declaration can reference `round1` even though `round1` is defined later in the file, because the reference is only resolved when the function is **called**, and by then every line has run. Rounding with `Math.round(n * 10) / 10` avoids floating-point noise such as `98.60000000000001`.",
    },
    {
      kind: "code",
      id: "df-ex-guard",
      title: "Refactor to guard clauses",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `shippingCost(order)` using **early returns**. Rules, checked in this order: if `order` is missing or `order.items` is empty, return `null`; if `order.country` is not `\"US\"`, return `25`; if `order.total` is at least `100`, return `0`; otherwise return `7.5`.",
      requirements: ["Use early `return` statements rather than nested if/else", "Return `null` for missing or empty orders", "Follow the rule order exactly"],
      input: `shippingCost({ items: [1], country: "US", total: 120 })`,
      expectedOutput: "0",
      starter: `function shippingCost(order) {
  let cost;
  // nested logic goes here
  return cost;
}
`,
      hints: [
        "Start with `if (!order || !order.items || order.items.length === 0) return null;`.",
        "Each following rule is one `if` with a `return`; the last line handles the default case.",
      ],
      tests: [
        { description: "free shipping in the US over 100", call: `shippingCost({ items: [1], country: "US", total: 120 })`, expected: 0 },
        { description: "flat US rate below 100", call: `shippingCost({ items: [1], country: "US", total: 40 })`, expected: 7.5 },
        { description: "international rate", call: `shippingCost({ items: [1], country: "DE", total: 500 })`, expected: 25 },
        { description: "empty order", call: `shippingCost({ items: [], country: "US", total: 0 })`, expected: null },
        { description: "missing order", call: "shippingCost(undefined)", expected: null, hidden: true },
        { description: "exactly 100 is free", call: `shippingCost({ items: [1, 2], country: "US", total: 100 })`, expected: 0, hidden: true },
      ],
      solution: `function shippingCost(order) {
  if (!order || !order.items || order.items.length === 0) return null;
  if (order.country !== "US") return 25;
  if (order.total >= 100) return 0;
  return 7.5;
}`,
      explanation: "Each guard handles one case and exits, so the reader never has to track which `else` they are in. Order matters: the international check must come before the free-shipping check, otherwise a large German order would ship free.",
    },
    {
      kind: "code",
      id: "df-ex-once",
      title: "An IIFE-built ID generator",
      difficulty: "medium",
      language: "javascript",
      prompt: "Using an **IIFE**, create a `const ids` object with two methods: `next(prefix)` returns strings like `\"user-1\"`, `\"user-2\"` with a **separate counter per prefix**, and `count()` returns the total number of ids generated so far across all prefixes. The counters must not be accessible from outside.",
      requirements: ["Build `ids` with an IIFE", "Keep counters private inside the IIFE", "Counters are independent per prefix"],
      input: `ids.next("user"); ids.next("user"); ids.next("order")`,
      expectedOutput: `"user-1", "user-2", "order-1"`,
      starter: `const ids = {
  next(prefix) {
    return prefix + "-1";
  },
  count() {
    return 0;
  },
};
`,
      hints: [
        "Inside `(function () { ... })()` declare a `Map` for per-prefix counters and a `total` number.",
        "`next` reads the current count for the prefix (default 0), increments it, stores it, increments `total`, and returns `prefix + \"-\" + n`.",
      ],
      tests: [
        { description: "sequential ids per prefix", call: `[ids.next("user"), ids.next("user"), ids.next("order")]`, expected: ["user-1", "user-2", "order-1"] },
        { description: "count grows by one per generated id", call: `(() => { const before = ids.count(); ids.next("a"); ids.next("b"); return ids.count() - before; })()`, expected: 2 },
        { description: "state is private", call: `Object.keys(ids).sort()`, expected: ["count", "next"], hidden: true },
      ],
      solution: `const ids = (function () {
  const counters = new Map();
  let total = 0;

  return {
    next(prefix) {
      const n = (counters.get(prefix) ?? 0) + 1;
      counters.set(prefix, n);
      total++;
      return prefix + "-" + n;
    },
    count() {
      return total;
    },
  };
})();`,
      explanation: "The IIFE runs once and returns an object whose methods close over `counters` and `total`. Nothing outside can modify them, so the only way to change state is through the public API. Because `count()` is a running total, the second test measures how much it grows rather than assuming it starts at zero.",
    },
  ],

  quiz: [
    {
      id: "df-q-hoist",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What happens when this code runs?",
      code: { language: "javascript", code: `console.log(greet());\nvar greet = function () { return "hi"; };` },
      options: ["Logs `hi`", "Logs `undefined`", "TypeError: greet is not a function", "ReferenceError: greet is not defined"],
      answer: 2,
      optionNotes: ["Only function *declarations* are hoisted with their body.", "`greet` is `undefined`, but we call it, we do not log it.", null, "With `var` the binding exists (value `undefined`); with `const` it would be a ReferenceError."],
      explanation: "`var greet` is hoisted and initialised to `undefined`. Calling `undefined` throws `TypeError: greet is not a function`.",
    },
    {
      id: "df-q-arrow-obj",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "Why does `wrap(1)` return `undefined`?",
      code: { language: "javascript", code: `const wrap = (value) => { value: value };` },
      options: ["Arrow functions cannot return objects", "The braces are parsed as a block body, not an object literal", "Shorthand properties are required", "Arrows need the `return` keyword always"],
      answer: 1,
      explanation: "After `=>`, `{` starts a block body. Inside it, `value:` is parsed as a statement label followed by the expression `value`, and the block has no `return`, so the call returns `undefined`. Wrap the literal in parentheses: `(value) => ({ value })`.",
    },
    {
      id: "df-q-new-arrow",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Arrow functions can be used as constructors with `new`.",
      answer: false,
      explanation: "Arrows have no [[Construct]] internal method and no `prototype` property, so `new` throws a TypeError.",
    },
    {
      id: "df-q-asi",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `total()` return?",
      code: { language: "javascript", code: `function total() {\n  return\n    1 + 2;\n}` },
      options: ["3", "undefined", "SyntaxError", "null"],
      answer: 1,
      explanation: "ASI inserts a semicolon after `return` because a line break follows it. The `1 + 2` line is unreachable.",
    },
    {
      id: "df-q-named-expr",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Given `const run = function task() {}`, which statements are true? (Select all that apply)",
      options: ["`run.name` is `\"task\"`", "`task` can be referenced inside the function body", "`task` can be referenced after the assignment in the outer scope", "`run` and the inner `task` refer to the same function object"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "The name of a named function expression is only bound inside the function itself.", null],
      explanation: "A named function expression keeps its own name in `.name` and binds it only in its own scope, which makes self-reference safe even if the outer variable is reassigned.",
    },
    {
      id: "df-q-iife",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the acronym: a function expression that runs immediately after it is defined is called an ____.",
      accepted: ["IIFE", "immediately invoked function expression"],
      explanation: "IIFE stands for Immediately Invoked Function Expression, e.g. `(function () { /* ... */ })();`.",
    },
  ],

  recap: [
    "Declarations are hoisted with their body; expressions and arrows exist only after their line runs.",
    "Anonymous functions get an inferred `name` from the variable or property they are assigned to.",
    "Arrows have lexical `this` and `arguments`, no `prototype`, and cannot be called with `new`.",
    "A concise arrow returns its expression; wrap object literals in parentheses.",
    "Functions without `return` return `undefined`; never put a line break right after `return`.",
    "IIFEs create a private scope; ES modules and block scope have replaced most of their uses.",
  ],

  flashcards: [
    { id: "df-fc-hoist", kind: "concept", front: "Which function form is hoisted together with its body?", back: "Function **declarations**. Expressions and arrows follow the hoisting rules of the variable that holds them." },
    { id: "df-fc-arrow", kind: "definition", front: "Four things arrow functions do not have", back: "Own `this`, own `arguments`, a `prototype` property, and the ability to be called with `new`." },
    { id: "df-fc-obj", kind: "syntax", front: "Return an object from a concise arrow", back: "`const f = () => ({ ok: true });`: parentheses around the literal." },
    { id: "df-fc-asi", kind: "mistake", front: "`return` then a newline then an object: what is returned?", back: "`undefined`. ASI inserts a semicolon after `return`." },
    { id: "df-fc-iife", kind: "interview", front: "Why were IIFEs popular before ES2015?", back: "They created a private function scope, avoiding global `var` pollution and enabling the module pattern before block scope and ES modules existed." },
  ],

  references: [
    { label: "MDN: Functions guide", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Functions" },
    { label: "MDN: Arrow function expressions", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/Arrow_functions" },
    { label: "MDN: return", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/return" },
    { label: "MDN: IIFE", url: "https://developer.mozilla.org/en-US/docs/Glossary/IIFE" },
  ],
};

export default definingFunctions;
