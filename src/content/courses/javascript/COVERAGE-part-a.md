# JavaScript course coverage: Modules 1–5 (part A)

Curriculum source: `task.md`, Course 01, Modules 1–5. Lesson files live in
`lessons/<module-slug>/<lesson-slug>.ts` (except the reference lesson, which is in
`modules/01-introduction.ts`).

## Module 1: Introduction to JavaScript (`introduction`)

| Curriculum bullet | Lesson | Subtopic | Status |
|---|---|---|---|
| What is JavaScript? | what-is-javascript | (what/why/how) + Where JavaScript is used today | ✅ |
| History of JavaScript | what-is-javascript | A short history of JavaScript; "Don't break the web" | ✅ |
| ECMAScript | what-is-javascript | ECMAScript, ECMA-262 and what the spec does not include; TC39 and the stage process | ✅ |
| JavaScript engines | engines-and-runtimes | The major engines | ✅ |
| Browser vs Node.js runtime | engines-and-runtimes | The browser runtime; The Node.js runtime; Browser vs Node.js at a glance; Other runtimes | ✅ |
| How JavaScript executes | how-javascript-executes | The call stack and stack traces; Single-threaded execution | ✅ |
| JavaScript compilation and interpretation | how-javascript-executes | Interpreter vs JIT compiler; Parse errors vs runtime errors | ✅ |
| Setting up the environment | setting-up-and-running | Installing Node.js; A minimal project: package.json, npm scripts, lint and format | ✅ |
| Running JavaScript | setting-up-and-running | The browser DevTools console; Running JavaScript from an HTML page; Running scripts with Node.js; The Node.js REPL | ✅ |

## Module 2: JavaScript Fundamentals (`fundamentals`)

| Curriculum bullet | Lesson | Subtopic | Status |
|---|---|---|---|
| Variables | variables-and-declarations | Declaring and initialising variables; Naming rules and conventions | ✅ |
| var, let, const | variables-and-declarations | var, let and const compared; Reassignment vs mutation; Redeclaration and shadowing | ✅ |
| Data types | data-types | The seven primitive types; Objects: everything else | ✅ |
| Primitive vs reference types | data-types | Primitive vs reference: copying and passing; Immutability of primitives and autoboxing | ✅ |
| Type conversion | type-conversion-and-coercion | Explicit conversion to numbers; Explicit conversion to strings and booleans | ✅ |
| Type coercion | type-conversion-and-coercion | Implicit coercion and the + operator; ToPrimitive | ✅ |
| Operators | operators | (whole lesson) The ternary operator and precedence | ✅ |
| Arithmetic operators | operators | Arithmetic operators; Increment and decrement | ✅ |
| Comparison operators | operators | Comparison operators | ✅ |
| Logical operators | operators | Logical operators and short-circuit evaluation; Nullish coalescing and optional chaining | ✅ |
| Assignment operators | operators | Assignment and logical assignment | ✅ |
| Ternary operator | operators | The ternary operator and precedence | ✅ |
| typeof | data-types | The typeof operator | ✅ |
| Truthy and falsy values | type-conversion-and-coercion | Truthy and falsy values; NaN | ✅ |
| Equality: == vs === | equality | Strict equality; Loose equality step by step; null and undefined; NaN, -0 and Object.is; SameValueZero; Object identity | ✅ |

## Module 3: Control Flow (`control-flow`)

| Curriculum bullet | Lesson | Subtopic | Status |
|---|---|---|---|
| if/else | conditionals | if / else if / else and truthy conditions; Guard clauses and early return | ✅ |
| switch | conditionals | switch: strict matching, break and fall-through; Block scope inside case clauses and switch (true); Lookup tables | ✅ |
| for loop | loops | The for loop and per-iteration let bindings; for...of vs for...in | ✅ |
| while loop | loops | while: loop until a condition changes | ✅ |
| do/while | loops | do/while: run at least once | ✅ |
| break | loops | break, continue and labeled statements | ✅ |
| continue | loops | break, continue and labeled statements | ✅ |
| Nested loops | nested-loops-and-optimization | Nested loops over 2D grids; Pairs, combinations and Big-O; Breaking out of nested loops | ✅ |
| Loop optimization | nested-loops-and-optimization | Replace the inner loop with a Set or Map; Hoist invariants, exit early, and what does not matter | ✅ |

## Module 4: Functions (`functions`)

| Curriculum bullet | Lesson | Subtopic | Status |
|---|---|---|---|
| Function declaration | defining-functions | Function declarations | ✅ |
| Function expression | defining-functions | Function expressions and name inference | ✅ |
| Arrow functions | defining-functions | Arrow functions | ✅ |
| Parameters and arguments | parameters-and-arguments | Parameters vs arguments, missing and extra arguments; The arguments object; Pass-by-sharing and options objects | ✅ |
| Default parameters | parameters-and-arguments | Default parameters | ✅ |
| Rest parameters | parameters-and-arguments | Rest parameters | ✅ |
| Spread syntax | parameters-and-arguments | Spread syntax in calls, arrays and objects | ✅ |
| Return statements | defining-functions | Return statements | ✅ |
| Callback functions | callbacks-and-higher-order-functions | Functions as first-class values; Callbacks: synchronous and asynchronous | ✅ |
| Higher-order functions | callbacks-and-higher-order-functions | Built-in array HOFs; Writing your own higher-order functions | ✅ |
| Pure functions | pure-functions-and-composition | Pure functions and side effects; Referential transparency; Immutability | ✅ |
| IIFE | defining-functions | IIFE: Immediately Invoked Function Expressions | ✅ |
| Recursion | recursion | Base case and recursive case; Recursion and the call stack; Trees and nested data; Memoisation; Recursion vs iteration | ✅ |
| Function composition | pure-functions-and-composition | Function composition: compose and pipe; Currying and partial application (preview) | ✅ |

## Module 5: Scope and Execution Context (`scope-and-execution`)

| Curriculum bullet | Lesson | Subtopic | Status |
|---|---|---|---|
| Global scope | scope-and-the-scope-chain | Global scope, the global object and globalThis; Implicit globals in sloppy mode | ✅ |
| Function scope | scope-and-the-scope-chain | Function scope | ✅ |
| Block scope | scope-and-the-scope-chain | Block scope and per-iteration loop bindings | ✅ |
| Lexical scope | scope-and-the-scope-chain | Lexical (static) scope vs dynamic scope | ✅ |
| Scope chain | scope-and-the-scope-chain | The scope chain, shadowing and ReferenceError | ✅ |
| Hoisting | hoisting-and-the-tdz | var hoisting; Function declarations are fully hoisted; Function expressions and arrow functions; Function declarations inside blocks | ✅ |
| Temporal Dead Zone | hoisting-and-the-tdz | let, const and class: hoisted but uninitialised; The Temporal Dead Zone in detail | ✅ |
| Execution context | execution-contexts-and-the-call-stack | What an execution context contains; The global execution context; Function execution contexts: creation then execution; Environments can outlive their context; How the this binding is chosen | ✅ |
| Call stack | execution-contexts-and-the-call-stack | The execution context stack (the call stack) (basics in M1 how-javascript-executes) | ✅ |
| Memory allocation | memory-stack-heap-and-garbage-collection | Memory allocation: what allocates and when; Measuring memory | ✅ |
| Stack vs heap | memory-stack-heap-and-garbage-collection | Stack vs heap | ✅ |
| Garbage collection | memory-stack-heap-and-garbage-collection | Reachability and GC roots; Reference counting and cycles; Mark-and-sweep and mark-compact; Generational GC; Incremental/concurrent/parallel GC; Common memory leaks; Weak references | ✅ |

## Additions beyond the curriculum

- M1: TC39 stage process, WinterTC / Deno / Bun / edge runtimes, script loading (`defer`/`async`/`module`), REPL, npm scripts, lint/format.
- M2: logical assignment, `??` and `?.`, `Object.is`, SameValueZero, `Symbol.toPrimitive`.
- M3: guard clauses, lookup tables, labeled statements, `for...of` vs `for...in`, Big-O of nested loops.
- M4: the `arguments` object, options objects, memoisation, tail calls, currying preview.
- M5: `this` binding overview, weak references, leak patterns, measuring memory.
