# JavaScript course: curriculum coverage, Modules 6–10

Every curriculum bullet from `task.md` (Modules 6–10) mapped to the module, lesson and subtopic that teaches it.
Lesson files live in `lessons/<module-slug>/<lesson-slug>.ts`; module files in `modules/06–10-*.ts`.

## Module 6: Closures (`modules/06-closures.ts`, 4 lessons)

| Curriculum bullet | Module | Lesson | Subtopic | Status |
|---|---|---|---|---|
| What is a closure? | Closures | What Is a Closure? Lexical Environments and How Closures Work Internally | what / how; "The [[Environment]] slot: closures are created at function creation time" | ✅ |
| Lexical environment | Closures | What Is a Closure? Lexical Environments and How Closures Work Internally | Lexical environment and environment records; Lexical (static) vs dynamic scope | ✅ |
| How closures work internally | Closures | What Is a Closure? Lexical Environments and How Closures Work Internally | Closures capture variables, not values; Memory: what a closure keeps alive; internals (spec + V8 context allocation) | ✅ |
| Closure examples | Closures | Closure Patterns: Data Privacy, Function Factories and Memoization | Closure examples you already use (+ examples in every closures lesson) | ✅ |
| Data privacy | Closures | Closure Patterns: Data Privacy, Function Factories and Memoization | Data privacy and the module pattern | ✅ |
| Function factories | Closures | Closure Patterns: Data Privacy, Function Factories and Memoization | Function factories; Partial application and currying | ✅ |
| Memoization | Closures | Closure Patterns: Data Privacy, Function Factories and Memoization | Memoization (+ LRU example, memoize exercise) | ✅ |
| Closures in asynchronous programming | Closures | Closures in Asynchronous Programming: Timers, Callbacks and Stale State | Timers and event handlers; Per-iteration bindings; Stale closures; Debounce and throttle; Ordering, races and cancellation | ✅ |
| Common closure interview questions | Closures | Common Closure Interview Questions, Explained Step by Step | Q1 var loop + setTimeout (5 fixes); Q2 let does not always save you; Q3 IIFEs; Q4 sum(1)(2)(3)(); Q5 closures and memory | ✅ |

## Module 7: Objects (`modules/07-objects.ts`, 4 lessons)

| Curriculum bullet | Module | Lesson | Subtopic | Status |
|---|---|---|---|---|
| Object creation | Objects | Object Fundamentals: Creation, Properties and Methods | Object literals, shorthand and computed keys; Factory functions, constructors and Object.create | ✅ |
| Properties and methods | Objects | Object Fundamentals: Creation, Properties and Methods | Dot vs bracket notation; Adding, updating and deleting properties; Checking whether a property exists | ✅ |
| Object references | Objects | Object References, Equality, Shallow Copy and Deep Copy | Object references and identity; Mutation through shared references | ✅ |
| Object destructuring | Objects | Destructuring, Object.keys/values/entries, Object.assign and Optional Chaining | Object destructuring: rename, defaults, nesting, rest; Destructuring function parameters | ✅ |
| Object.keys | Objects | Destructuring, Object.keys/values/entries, Object.assign and Optional Chaining | Object.keys, Object.values and Object.entries (ordering rules) | ✅ |
| Object.values | Objects | Destructuring, Object.keys/values/entries, Object.assign and Optional Chaining | Object.keys, Object.values and Object.entries | ✅ |
| Object.entries | Objects | Destructuring, Object.keys/values/entries, Object.assign and Optional Chaining | Object.keys, Object.values and Object.entries; Transforming objects with entries and fromEntries | ✅ |
| Object.assign | Objects | Destructuring, Object.keys/values/entries, Object.assign and Optional Chaining | Object.assign vs spread | ✅ |
| Optional chaining | Objects | Destructuring, Object.keys/values/entries, Object.assign and Optional Chaining | Optional chaining and nullish coalescing | ✅ |
| Property descriptors | Objects | Property Descriptors, Getters and Setters, Object.freeze and Object.seal | Property descriptors and their defaults | ✅ |
| Getters and setters | Objects | Property Descriptors, Getters and Setters, Object.freeze and Object.seal | Getters and setters | ✅ |
| Shallow copy | Objects | Object References, Equality, Shallow Copy and Deep Copy | Shallow copies: spread, Object.assign, Array methods; Structural sharing for immutable updates | ✅ |
| Deep copy | Objects | Object References, Equality, Shallow Copy and Deep Copy | Deep copies: structuredClone vs JSON | ✅ |
| Object.freeze | Objects | Property Descriptors, Getters and Setters, Object.freeze and Object.seal | preventExtensions, seal and freeze; Silent failure vs TypeError (strict mode) | ✅ |
| Object.seal | Objects | Property Descriptors, Getters and Setters, Object.freeze and Object.seal | preventExtensions, seal and freeze | ✅ |

## Module 8: Arrays (`modules/08-arrays.ts`, 5 lessons)

| Curriculum bullet | Module | Lesson | Subtopic | Status |
|---|---|---|---|---|
| Array creation | Arrays | Array Fundamentals: Creation, Indexing, Iteration and Destructuring | Creating arrays | ✅ |
| Indexing | Arrays | Array Fundamentals: Creation, Indexing, Iteration and Destructuring | Indexing, at() and length; Sparse arrays and holes | ✅ |
| Iteration | Arrays | Array Fundamentals: Creation, Indexing, Iteration and Destructuring | Iteration: for, for...of, entries() and forEach | ✅ |
| map | Arrays | map, filter, reduce and forEach: How Higher-Order Array Methods Work | map: one output per input | ✅ |
| filter | Arrays | map, filter, reduce and forEach: How Higher-Order Array Methods Work | filter: keep what matches | ✅ |
| reduce | Arrays | map, filter, reduce and forEach: How Higher-Order Array Methods Work | reduce: fold a list into one value | ✅ |
| forEach | Arrays | map, filter, reduce and forEach: How Higher-Order Array Methods Work | forEach vs map | ✅ |
| find | Arrays | Searching and Testing: find, findIndex, some, every and includes | find and findIndex | ✅ |
| findIndex | Arrays | Searching and Testing: find, findIndex, some, every and includes | find and findIndex | ✅ |
| some | Arrays | Searching and Testing: find, findIndex, some, every and includes | some and every | ✅ |
| every | Arrays | Searching and Testing: find, findIndex, some, every and includes | some and every | ✅ |
| includes | Arrays | Searching and Testing: find, findIndex, some, every and includes | includes vs indexOf | ✅ |
| slice | Arrays | Reshaping Arrays: slice, splice, sort, flat and flatMap | slice: copy a range | ✅ |
| splice | Arrays | Reshaping Arrays: slice, splice, sort, flat and flatMap | splice: edit in place | ✅ |
| sort | Arrays | Reshaping Arrays: slice, splice, sort, flat and flatMap | sort and comparators; Locale-aware string sorting | ✅ |
| flat | Arrays | Reshaping Arrays: slice, splice, sort, flat and flatMap | flat and flatMap | ✅ |
| flatMap | Arrays | Reshaping Arrays: slice, splice, sort, flat and flatMap | flat and flatMap | ✅ |
| Array destructuring | Arrays | Array Fundamentals: Creation, Indexing, Iteration and Destructuring | Array destructuring | ✅ |
| Array mutation vs immutability | Arrays | Array Mutation vs Immutability, and Performance Considerations | Mutating vs non-mutating methods; ES2023 copy methods; Immutable update patterns for state | ✅ |
| Performance considerations | Arrays | Array Mutation vs Immutability, and Performance Considerations | Elements kinds, holes and memory layout; Avoiding accidental O(n²) | ✅ |

## Module 9: Strings and Numbers (`modules/09-strings-and-numbers.ts`, 4 lessons)

| Curriculum bullet | Module | Lesson | Subtopic | Status |
|---|---|---|---|---|
| String methods | Strings and Numbers | Strings: Methods, Template Literals, Immutability and Unicode | Extracting, searching and transforming subtopics | ✅ |
| Template literals | Strings and Numbers | Strings: Methods, Template Literals, Immutability and Unicode | Template literals, tagged templates and String.raw | ✅ |
| String immutability | Strings and Numbers | Strings: Methods, Template Literals, Immutability and Unicode | String immutability (+ internals: ropes and sliced strings) | ✅ |
| Regular expressions | Strings and Numbers | Regular Expressions: Patterns, Flags, Groups and Safe Matching | Whole lesson: flags, classes, quantifiers, groups, lookarounds, APIs, lastIndex, ReDoS | ✅ |
| Number methods | Strings and Numbers | Numbers, Parsing, the Math Object, NaN and Infinity | Number literals and formatting methods; Checking values; Converting strings | ✅ |
| Math object | Strings and Numbers | Numbers, Parsing, the Math Object, NaN and Infinity | The Math object: rounding, min/max, random and more | ✅ |
| BigInt | Strings and Numbers | Floating-Point Precision (IEEE-754) and BigInt | BigInt: syntax, operations and restrictions | ✅ |
| Floating-point precision | Strings and Numbers | Floating-Point Precision (IEEE-754) and BigInt | Why 0.1 + 0.2 !== 0.3; Comparing floats; Safe integers; Money | ✅ |
| NaN | Strings and Numbers | Numbers, Parsing, the Math Object, NaN and Infinity | NaN: the value that is not equal to itself | ✅ |
| Infinity | Strings and Numbers | Numbers, Parsing, the Math Object, NaN and Infinity | Infinity, -Infinity and negative zero | ✅ |

## Module 10: Advanced JavaScript Concepts (`modules/10-advanced-concepts.ts`, 7 lessons)

| Curriculum bullet | Module | Lesson | Subtopic | Status |
|---|---|---|---|---|
| this keyword | Advanced JavaScript Concepts | The this Keyword: Binding Rules, call, apply and bind | Default and implicit binding; Arrow functions and lexical this | ✅ |
| call | Advanced JavaScript Concepts | The this Keyword: Binding Rules, call, apply and bind | Explicit binding: call, apply and bind | ✅ |
| apply | Advanced JavaScript Concepts | The this Keyword: Binding Rules, call, apply and bind | Explicit binding: call, apply and bind | ✅ |
| bind | Advanced JavaScript Concepts | The this Keyword: Binding Rules, call, apply and bind | Explicit binding: call, apply and bind (+ myBind exercise) | ✅ |
| Prototypes | Advanced JavaScript Concepts | Prototypes and the Prototype Chain | [[Prototype]] vs .prototype; Reading and changing the link | ✅ |
| Prototype chain | Advanced JavaScript Concepts | Prototypes and the Prototype Chain | Own vs inherited properties; How instanceof works | ✅ |
| Constructor functions | Advanced JavaScript Concepts | Constructor Functions, Classes and Inheritance | Constructor functions and methods on the prototype | ✅ |
| Classes | Advanced JavaScript Concepts | Constructor Functions, Classes and Inheritance | Classes: mostly syntax, with important differences | ✅ |
| Inheritance | Advanced JavaScript Concepts | Constructor Functions, Classes and Inheritance | extends, super() and overriding; Extending built-ins such as Error | ✅ |
| Encapsulation | Advanced JavaScript Concepts | Encapsulation, Polymorphism, Static Members and Private Fields | Encapsulation with closures | ✅ |
| Polymorphism | Advanced JavaScript Concepts | Encapsulation, Polymorphism, Static Members and Private Fields | Polymorphism, duck typing and composition | ✅ |
| Static methods | Advanced JavaScript Concepts | Encapsulation, Polymorphism, Static Members and Private Fields | Static methods, static fields and static blocks | ✅ |
| Private fields | Advanced JavaScript Concepts | Encapsulation, Polymorphism, Static Members and Private Fields | #private fields, private methods and brand checks | ✅ |
| Getters and setters | Advanced JavaScript Concepts | Encapsulation, Polymorphism, Static Members and Private Fields | Getters and setters in classes (object-literal accessors: Module 7) | ✅ |
| Symbols | Advanced JavaScript Concepts | Symbols, Iterators and Generators | Symbols: unique keys and the global registry; Well-known symbols | ✅ |
| Iterators | Advanced JavaScript Concepts | Symbols, Iterators and Generators | Iterables vs iterators | ✅ |
| Generators | Advanced JavaScript Concepts | Symbols, Iterators and Generators | Generator functions and yield; Delegation with yield*; Async generators, for await...of and iterator helpers | ✅ |
| Map | Advanced JavaScript Concepts | Map, Set, WeakMap and WeakSet | Map vs plain object; SameValueZero and object identity | ✅ |
| Set | Advanced JavaScript Concepts | Map, Set, WeakMap and WeakSet | Set: uniqueness, membership and set algebra | ✅ |
| WeakMap | Advanced JavaScript Concepts | Map, Set, WeakMap and WeakSet | WeakMap and WeakSet: data that lives only as long as its key | ✅ |
| WeakSet | Advanced JavaScript Concepts | Map, Set, WeakMap and WeakSet | WeakMap and WeakSet: data that lives only as long as its key | ✅ |
| Proxy | Advanced JavaScript Concepts | Proxy and Reflect: Metaprogramming | Targets, handlers and the common traps; Invariants; Limits: private fields, internal slots and identity; Revocable proxies and function traps | ✅ |
| Reflect | Advanced JavaScript Concepts | Proxy and Reflect: Metaprogramming | Reflect and the receiver | ✅ |
