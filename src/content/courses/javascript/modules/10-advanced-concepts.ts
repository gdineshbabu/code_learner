import type { Module } from "@/types/content";
import thisCallApplyBind from "../lessons/advanced-concepts/this-call-apply-bind";
import prototypesAndTheChain from "../lessons/advanced-concepts/prototypes-and-the-chain";
import constructorFunctionsClassesInheritance from "../lessons/advanced-concepts/constructor-functions-classes-inheritance";
import encapsulationPolymorphismStatics from "../lessons/advanced-concepts/encapsulation-polymorphism-statics";
import symbolsIteratorsGenerators from "../lessons/advanced-concepts/symbols-iterators-generators";
import mapSetWeakMapWeakSet from "../lessons/advanced-concepts/map-set-weakmap-weakset";
import proxyAndReflect from "../lessons/advanced-concepts/proxy-and-reflect";

const advancedConcepts: Module = {
  slug: "advanced-concepts",
  title: "Advanced JavaScript Concepts",
  level: "advanced",
  introduction: `This module covers the parts of the language that frameworks and libraries are built on. You will learn how \`this\` is decided at call time and how \`call\`, \`apply\` and \`bind\` control it; how objects inherit through the prototype chain and what classes really compile down to; how to model encapsulation, polymorphism, static members and private fields; and the metaprogramming toolkit of symbols, iterators, generators, keyed collections (Map, Set, WeakMap, WeakSet), Proxy and Reflect.

Every lesson explains the specification-level mechanism and the production trade-offs, so you can read library source code (Vue's reactivity, Immer, ORMs, Node streams) and design your own APIs confidently.`,
  objectives: [
    "Determine the value of `this` in any call using the binding rules and their precedence",
    "Explain the prototype chain and how constructor functions and classes build on it",
    "Design classes with inheritance, private fields, accessors and static members, and know when to prefer composition",
    "Use symbols, the iteration protocols and generators to build lazy, iterable APIs",
    "Choose between objects, Map, Set, WeakMap and WeakSet based on keys, ordering and memory behaviour",
    "Intercept object operations with Proxy and forward them correctly with Reflect",
  ],
  lessons: [
    thisCallApplyBind,
    prototypesAndTheChain,
    constructorFunctionsClassesInheritance,
    encapsulationPolymorphismStatics,
    symbolsIteratorsGenerators,
    mapSetWeakMapWeakSet,
    proxyAndReflect,
  ],
  quiz: [
    {
      id: "m10-this-precedence",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "What is logged?",
      code: { language: "javascript", code: `function P(x) { this.x = x; }\nconst Bound = P.bind({ x: "bound" });\nconst p = new Bound("constructed");\nconsole.log(p.x);` },
      options: ["bound", "constructed", "undefined", "TypeError"],
      answer: 1,
      optionNotes: ["`new` overrides a bound `this`.", null, "The constructor assigns x on the new object.", "Bound functions of constructors can be used with new."],
      explanation: "`new` has the highest binding precedence: constructing a bound function constructs the target with a fresh object, ignoring the bound `this` (the bound arguments would still be prepended).",
    },
    {
      id: "m10-class-chain",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Given `class Admin extends User {}` and `const a = new Admin()`, which are true? (Select all that apply)",
      options: [
        "`Object.getPrototypeOf(a) === Admin.prototype`",
        "`Object.getPrototypeOf(Admin.prototype) === User.prototype`",
        "`a.prototype === Admin.prototype`",
        "Static methods of `User` can be called as `Admin.method()`",
      ],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Instances have no `prototype` property; use Object.getPrototypeOf.", null],
      explanation: "`extends` links the instance chain (Admin.prototype → User.prototype) and the constructor chain (Admin → User), so statics are inherited too. `.prototype` exists only on constructors.",
    },
    {
      id: "m10-lost-this",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Inside a class, `setTimeout(this.tick, 1000)` runs `tick`, but `this.count` is not the instance's count (it becomes `NaN` after `this.count++`). What is the most idiomatic fix?",
      options: [
        "Pass `() => this.tick()` or `this.tick.bind(this)`",
        "Declare `tick` with `var`",
        "Call `setTimeout(tick, 1000)` without `this`",
        "Make `count` a static field",
      ],
      answer: 0,
      explanation: "Passing `this.tick` detaches the method from its object, so the timer calls it with a different receiver (the global object in browsers, a `Timeout` object in Node.js; a plain detached call in strict class code would get `undefined`). An arrow wrapper or a bound function preserves the instance as `this`.",
    },
    {
      id: "m10-generator-lazy",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Calling a generator function immediately runs its body up to the first `yield`.",
      answer: false,
      explanation: "Calling a generator function only creates a suspended generator object. The body starts running on the first `next()` call and pauses at each `yield`.",
    },
    {
      id: "m10-weakmap-cache",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You cache computed layout data per DOM element. Elements are often removed from the page. Which structure avoids a memory leak without manual cleanup?",
      options: ["A `Map` keyed by element", "A `WeakMap` keyed by element", "A plain object keyed by element id", "A `Set` of `[element, data]` pairs"],
      answer: 1,
      explanation: "A WeakMap holds its keys weakly. Once an element is unreachable elsewhere, its entry can be garbage-collected. A Map or Set keeps every element alive.",
    },
    {
      id: "m10-proxy-reflect-receiver",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "Why should a Proxy `get` trap forward with `Reflect.get(target, key, receiver)` instead of `target[key]`?",
      options: [
        "`target[key]` does not work for symbol keys",
        "`Reflect.get` runs getters with the correct `this` (the receiver), which matters when the proxy is in a prototype chain",
        "`Reflect.get` is required to avoid infinite recursion",
        "`target[key]` bypasses proxy invariants and throws",
      ],
      answer: 1,
      explanation: "`target[key]` runs getters with `this === target`. `Reflect.get` passes the receiver (the proxy or an object inheriting from it), so getters see the right object and trapped properties.",
    },
    {
      id: "m10-private-text",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the brand check that tests whether `obj` has the private field `#balance` of the enclosing class: `____ in obj`.",
      accepted: ["#balance"],
      explanation: "Since ES2022, `#field in obj` returns true only for objects created by (or initialised through) the class that declares `#field`, without throwing.",
    },
  ],
  assignment: {
    title: "Build a typed event-sourced inventory library",
    brief: "Design a small inventory library that exercises every concept in this module: classes with private state and inheritance, iterable collections, keyed collections, and a Proxy-based change tracker.",
    requirements: [
      "Create a base `Item` class with `#private` fields, validated getters/setters and a static `fromJSON` factory; extend it with `PerishableItem` that overrides `describe()` (polymorphism) and calls `super`",
      "Create an `Inventory` class backed by a `Map` (SKU → item) that is iterable via a generator `*[Symbol.iterator]()` and exposes a lazy `*lowStock(threshold)` generator",
      "Store per-item audit metadata in a `WeakMap` so it disappears with the item",
      "Wrap inventory items in a `Proxy` that records every property write (using `Reflect.set`) into a change log, and reject writes to unknown properties",
      "Provide an `onChange(listener)` API whose listeners are invoked with the correct `this` regardless of how they are passed (use `bind` or arrow functions deliberately)",
    ],
    acceptanceCriteria: [
      "`for (const item of inventory)` and `[...inventory.lowStock(5)]` work and are lazy",
      "Private fields cannot be read or written from outside the class, and `#field in obj` brand checks guard static helpers",
      "Every write through the proxy is logged, invalid writes throw `TypeError`, and getters still see the proxy as `this`",
      "Unit tests cover inheritance (`instanceof`, `super` calls), the iterator protocol and the change log",
    ],
    stretchGoals: [
      "Add an async generator that streams items in pages with `for await...of`",
      "Use `Symbol.toPrimitive` and `Symbol.toStringTag` to customise how items print and convert",
    ],
  },
  summary: [
    "`this` is determined by the call site: new > explicit (call/apply/bind) > implicit (method call) > default; arrows inherit `this` lexically.",
    "Objects inherit through the [[Prototype]] chain; property lookup walks it until it finds the key or reaches null.",
    "Classes are mostly syntax over constructor functions and prototypes, with stricter semantics (strict mode, TDZ, must use new).",
    "Use #private fields, accessors and static members for encapsulation; prefer composition when inheritance hierarchies get deep.",
    "Symbols create collision-free keys and hook into language protocols; generators implement lazy iterators with little code.",
    "Map/Set offer any-type keys and insertion order; WeakMap/WeakSet attach data to objects without preventing garbage collection.",
    "Proxy intercepts fundamental operations; Reflect forwards them with correct semantics, including the receiver.",
  ],
};

export default advancedConcepts;
