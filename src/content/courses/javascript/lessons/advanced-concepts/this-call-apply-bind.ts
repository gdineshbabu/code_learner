import type { Lesson } from "@/types/content";

const thisCallApplyBind: Lesson = {
  slug: "this-call-apply-bind",
  title: "The this Keyword: Binding Rules, call, apply and bind",
  level: "advanced",
  minutes: 35,
  summary: "Learn how JavaScript decides the value of `this` at call time, why methods lose it, and how call, apply, bind and arrow functions control it.",
  objectives: [
    "Determine the value of `this` for any call using the four binding rules and their precedence",
    "Explain why extracted methods and callbacks lose `this`, and fix it in several ways",
    "Choose between call, apply and bind, including partial application",
    "Explain why arrow functions ignore call/apply/bind and when that is useful",
    "Implement a simplified `bind` by hand",
  ],
  keyConcepts: ["Call-site binding", "Default binding", "Implicit binding", "Explicit binding", "new binding", "Lexical this", "Bound function", "Partial application"],

  what: `\`this\` is a special, implicit parameter that every ordinary function receives when it is **called**. Unlike variables, which are resolved lexically (by where code is *written*), the value of \`this\` is decided by **how the function is invoked**: as a method (\`obj.fn()\`), as a plain function (\`fn()\`), with \`new\`, or through \`call\`, \`apply\` or \`bind\`.

\`call\`, \`apply\` and \`bind\` are methods on \`Function.prototype\` that let you choose \`this\` explicitly. Arrow functions are the exception to all of this: they do not have their own \`this\` and instead capture it from the surrounding scope.`,

  why: `\`this\` is how one function can operate on many different objects: a single \`increment\` method on a prototype serves every instance. That sharing is what makes prototypes and classes memory-efficient.

The flip side is one of the most common production bugs in JavaScript: passing \`obj.method\` as a callback (to \`setTimeout\`, an event listener, \`Array.prototype.map\`, a promise \`.then\`) silently detaches it from \`obj\`, and the code fails with \`TypeError: Cannot read properties of undefined\` or, worse in sloppy mode, quietly writes to the global object. Knowing the rules lets you predict \`this\` instead of guessing, and pick the right fix: an arrow function, \`bind\`, or a \`thisArg\` parameter.`,

  how: `When a function is called, the engine creates an execution context and sets its \`this\` binding according to the **call expression**, checked in this order of precedence:

1. **\`new\` binding.** \`new Fn()\` creates a fresh object whose prototype is \`Fn.prototype\` and uses it as \`this\`.
2. **Explicit binding.** \`fn.call(obj)\`, \`fn.apply(obj)\` or a function produced by \`fn.bind(obj)\` use \`obj\`.
3. **Implicit binding.** \`obj.fn()\` or \`obj["fn"]()\`: the object *before the dot at the call site* becomes \`this\`.
4. **Default binding.** A plain call \`fn()\` gets \`undefined\` in strict mode (modules and class bodies are always strict) or the global object in sloppy mode.

Arrow functions skip the whole mechanism: their \`this\` is resolved like a normal variable, by looking it up in the enclosing function or module scope at the time the arrow was *created*.`,

  subtopics: [
    {
      title: "Default and implicit binding",
      body: `Implicit binding only applies when the call expression itself is a member access. \`obj.fn()\` binds \`this\` to \`obj\`; \`const f = obj.fn; f()\` is a plain call, so default binding applies. What matters is the **call site**, not where the function was defined or which object it was first attached to.

In strict mode, the default is \`undefined\`, so accessing \`this.x\` throws immediately, which is a good thing. In sloppy scripts, \`this\` becomes \`globalThis\` and assignments like \`this.count++\` create accidental globals.`,
      code: {
        language: "javascript",
        code: `"use strict";
const user = {
  handle: "ada",
  greet() { return "hi " + this.handle; },
};
user.greet();          // "hi ada"  (implicit: this === user)
const greet = user.greet;
greet();               // TypeError: this is undefined (default binding, strict)`,
      },
    },
    {
      title: "Explicit binding: call, apply and bind",
      body: `- \`fn.call(thisArg, a, b)\` invokes \`fn\` immediately with arguments listed individually.
- \`fn.apply(thisArg, [a, b])\` invokes immediately with arguments as an array (or array-like). Since ES2015, spread (\`fn.call(thisArg, ...args)\`) covers most uses of \`apply\`.
- \`fn.bind(thisArg, a)\` does **not** call \`fn\`. It returns a new **bound function** with \`this\` permanently fixed and optional leading arguments pre-filled (partial application).

A bound function's \`this\` cannot be changed again by \`call\`, \`apply\` or another \`bind\`. Only \`new\` overrides it.`,
    },
    {
      title: "Arrow functions and lexical this",
      body: `Arrow functions do not have their own \`this\`, \`arguments\`, \`super\` or \`new.target\`. They read \`this\` from the enclosing scope, exactly like a closure reads a variable. Consequences:

- Arrows are ideal for callbacks *inside* methods (\`this.items.map((x) => this.format(x))\`).
- Arrows are a poor choice for object-literal methods: \`{ total: () => this.price }\` captures the module's \`this\` (undefined), not the object.
- \`call\`, \`apply\` and \`bind\` cannot change an arrow's \`this\`; the \`thisArg\` is silently ignored.`,
    },
    {
      title: "Borrowing methods and thisArg parameters",
      body: `Because \`this\` is decided at call time, any function can be run against any compatible object. Classic examples: \`Array.prototype.slice.call(arguments)\` to convert array-likes (today: \`Array.from\`), \`Object.prototype.hasOwnProperty.call(obj, key)\` (today: \`Object.hasOwn\`), and \`Object.prototype.toString.call(value)\` for reliable type tags.

Many built-ins accept a \`thisArg\` so you do not need \`bind\`: \`arr.forEach(fn, thisArg)\`, \`map\`, \`filter\`, \`some\`, \`every\`, \`find\` and \`Array.from(iter, mapFn, thisArg)\`.`,
      code: {
        language: "javascript",
        code: `Object.prototype.toString.call([]);          // "[object Array]"
Object.prototype.toString.call(null);        // "[object Null]"
Array.prototype.map.call("abc", (c) => c.toUpperCase()); // [ 'A', 'B', 'C' ]`,
      },
    },
  ],

  syntax: {
    body: "The three explicit-binding methods side by side, plus the lexical alternative.",
    code: {
      language: "javascript",
      code: `fn.call(thisArg, arg1, arg2);        // call now, args listed
fn.apply(thisArg, [arg1, arg2]);     // call now, args as array
const bound = fn.bind(thisArg, arg1); // returns a new function; nothing runs yet
bound(arg2);                          // same as fn.call(thisArg, arg1, arg2)

class View {
  onClick = () => this.render();      // arrow class field: this is the instance
  render() { /* ... */ }
}`,
    },
  },

  examples: [
    {
      id: "tb-four-rules",
      title: "The four binding rules side by side",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function whoAmI() {
  "use strict";
  return this;
}

const box = { tag: "box", whoAmI };

// 1. Default binding (strict): undefined
console.log(whoAmI());

// 2. Implicit binding: the object before the dot
console.log(box.whoAmI().tag);

// 3. Explicit binding: call/apply/bind
console.log(whoAmI.call({ tag: "explicit" }).tag);

// 4. new binding: a brand-new object
function Widget() {
  this.tag = "constructed";
}
console.log(new Widget().tag);`,
      expectedOutput: `undefined
box
explicit
constructed`,
      explanation: "The same function `whoAmI` returns different values depending only on how it is invoked. Its body never changes; the call expression decides `this`. The `\"use strict\"` directive makes default binding produce `undefined` instead of the global object, which is how all modules and classes behave.",
    },
    {
      id: "tb-lost-this",
      title: "Losing this when a method becomes a callback, and three fixes",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class Ticker {
  constructor() {
    this.ticks = 0;
  }
  tick() {
    this.ticks++;
  }
}

const t = new Ticker();
const detached = t.tick;
try {
  detached(); // plain call; class bodies are strict, so this is undefined
} catch (err) {
  console.log("lost this:", err instanceof TypeError);
}

// Fix 1: pass a thisArg to built-ins that accept one
[1, 2, 3].forEach(t.tick, t);
console.log(t.ticks);

// Fix 2: bind once, reuse the bound function
const bound = t.tick.bind(t);
bound();
bound();
console.log(t.ticks);

// Fix 3: wrap in an arrow that calls it as a method
[1, 2].forEach(() => t.tick());
console.log(t.ticks);`,
      expectedOutput: `lost this: true
3
5
7`,
      explanation: "`t.tick` is just a reference to the function stored on `Ticker.prototype`; reading it does not remember `t`. Calling the detached reference uses default binding. All three fixes restore the receiver: `forEach`'s second argument, a bound function, or an arrow wrapper whose body is a proper method call `t.tick()`.",
    },
    {
      id: "tb-call-apply-bind",
      title: "call vs apply vs bind, partial application and borrowing",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function introduce(greeting, punctuation) {
  return \`\${greeting}, I am \${this.handle}\${punctuation}\`;
}
const ada = { handle: "Ada" };

console.log(introduce.call(ada, "Hello", "!"));
console.log(introduce.apply(ada, ["Hi", "."]));

const heyAda = introduce.bind(ada, "Hey"); // partially applied
console.log(heyAda("?"));

// Borrowing an array method for an array-like object
function sumArgs() {
  return Array.prototype.reduce.call(arguments, (a, b) => a + b, 0);
}
console.log(sumArgs(1, 2, 3));

// apply was the pre-ES2015 way to spread an array into arguments
console.log(Math.max.apply(null, [4, 9, 2]), Math.max(...[4, 9, 2]));`,
      expectedOutput: `Hello, I am Ada!
Hi, I am Ada.
Hey, I am Ada?
6
9 9`,
      explanation: "`call` and `apply` invoke immediately and differ only in how arguments are passed. `bind` returns a new function with `this` and the leading argument fixed. `arguments` is array-like but has no `reduce`, so we borrow `Array.prototype.reduce` and run it with `this` set to `arguments`.",
    },
    {
      id: "tb-precedence",
      title: "Precedence: bound functions, new, and arrows",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function show() {
  return this.id;
}
const bound = show.bind({ id: "first" });

// A bound function's this cannot be overridden by call or a second bind
console.log(bound.call({ id: "second" }));
console.log(bound.bind({ id: "third" })());
console.log(bound.name);

// ...but new beats bind
function Point(x) {
  this.x = x;
}
const BoundPoint = Point.bind({ x: "ignored" });
const p = new BoundPoint(7);
console.log(p.x, p instanceof Point);

// Arrows ignore explicit binding entirely
const factory = {
  id: "outer",
  make() {
    return () => this.id;
  },
};
const arrow = factory.make();
console.log(arrow.call({ id: "other" }));`,
      expectedOutput: `first
first
bound show
7 true
outer`,
      explanation: "A bound function is an exotic object that stores the target function, the bound `this` and bound arguments. Calling it always forwards to the target with the stored `this`, so later `call`/`bind` attempts are ignored. `new` is the one exception: constructing a bound function constructs the target with a fresh object. The arrow captured `this` when `make()` ran with `this === factory`, and nothing can change that afterwards.",
    },
    {
      id: "tb-real-world-handlers",
      title: "Real-world: event handlers as arrow class fields vs prototype methods",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `class Emitter {
  #handlers = [];
  on(fn) {
    this.#handlers.push(fn);
  }
  emit(payload) {
    for (const fn of this.#handlers) fn(payload); // plain call: no receiver
  }
}

class SearchBox {
  query = "";
  history = [];

  // Arrow class field: created per instance, this is always the instance
  handleInput = (text) => {
    this.query = text;
    this.history.push(text.toUpperCase());
  };

  // Prototype method: shared by all instances, needs a receiver
  describe() {
    return \`searching for \${this.query}\`;
  }
}

const input = new Emitter();
const box = new SearchBox();
input.on(box.handleInput); // safe to pass directly
input.emit("js");
input.emit("this");
console.log(box.query, box.history);

const submit = new Emitter();
submit.on(() => console.log(box.describe()));
submit.emit();

console.log(Object.hasOwn(box, "handleInput"), Object.hasOwn(box, "describe"));`,
      expectedOutput: `this [ 'JS', 'THIS' ]
searching for this
true false`,
      explanation: "UI frameworks and event emitters call handlers as plain functions. An arrow class field is an own property of each instance with `this` captured at construction, so it can be passed around freely. The trade-off is memory: every instance gets its own function, while `describe` lives once on the prototype. Use arrow fields for callbacks you pass around, prototype methods for everything else.",
    },
  ],

  internals: `### How the engine resolves this

In the specification, a member call like \`obj.fn()\` first evaluates \`obj.fn\` to a **Reference Record** (base: \`obj\`, name: \`"fn"\`). The call operation takes the base of that reference as the \`thisValue\`. Assigning \`const f = obj.fn\` performs **GetValue**, which throws the base away and keeps only the function, which is why the receiver is lost. Even \`(0, obj.fn)()\` loses it, because the comma operator calls GetValue.

Each ordinary function has a \`[[ThisMode]]\` internal slot:

- \`lexical\` for arrow functions: no \`this\` binding is created; lookups walk the environment chain like any variable.
- \`strict\`: \`this\` is exactly what the caller provided (\`undefined\`, a primitive, anything).
- \`global\` (sloppy): \`undefined\`/\`null\` are replaced by \`globalThis\`, and primitives are **boxed** (\`this\` becomes a \`Number\` or \`String\` object).

### Bound function exotic objects

\`fn.bind(t, a)\` creates an object with \`[[BoundTargetFunction]]\`, \`[[BoundThis]]\` and \`[[BoundArguments]]\`. Its \`[[Call]]\` ignores the incoming \`this\` and calls the target with \`[[BoundThis]]\`. Its \`[[Construct]]\` (present only if the target is a constructor) ignores \`[[BoundThis]]\` and constructs the target, which is why \`new\` wins. Its \`name\` is \`"bound " + target.name\` and its \`length\` is reduced by the number of bound arguments.

> [!NOTE]
> Each \`bind\` call allocates a new function. Binding inside a render function or a hot loop creates garbage and breaks identity checks (\`removeEventListener\` needs the *same* function reference you added).`,

  mistakes: [
    {
      title: "Passing a method as a callback",
      explanation: "`setTimeout(obj.method, 100)` or `promise.then(service.handle)` passes the bare function. When it is later invoked as a plain function, `this` is `undefined` (strict) or the global object (sloppy).",
      wrong: { language: "javascript", code: `class Poller {\n  count = 0;\n  poll() { this.count++; }\n  start() { setInterval(this.poll, 1000); } // this is lost on every tick\n}` },
      right: { language: "javascript", code: `class Poller {\n  count = 0;\n  poll() { this.count++; }\n  start() { setInterval(() => this.poll(), 1000); } // arrow keeps the instance\n}` },
    },
    {
      title: "Using an arrow function as an object-literal method",
      explanation: "Object literals do not create a scope for `this`. An arrow defined as a property captures `this` from the code surrounding the literal (in a module: `undefined`), not the object.",
      wrong: { language: "javascript", code: `const cart = {\n  items: [1, 2],\n  count: () => this.items.length, // TypeError: this is undefined in a module\n};` },
      right: { language: "javascript", code: `const cart = {\n  items: [1, 2],\n  count() { return this.items.length; }, // method shorthand: dynamic this\n};` },
    },
    {
      title: "Binding inline when you need a stable reference",
      explanation: "`bind` returns a new function each time, so `removeEventListener(\"click\", this.onClick.bind(this))` removes nothing: it is a different function from the one that was added. Bind once and store it, or use an arrow class field.",
      wrong: { language: "javascript", code: `el.addEventListener("click", this.onClick.bind(this));\nel.removeEventListener("click", this.onClick.bind(this)); // no-op` },
      right: { language: "javascript", code: `this.onClick = this.onClick.bind(this); // once, in the constructor\nel.addEventListener("click", this.onClick);\nel.removeEventListener("click", this.onClick);` },
    },
    {
      title: "Expecting call/bind to change an arrow's this",
      explanation: "Arrow functions have no `this` binding, so the `thisArg` passed to `call`, `apply` or `bind` is ignored without any error. If a library documents that it calls your callback with a specific `this` (some test runners and older jQuery-style APIs do), pass a regular `function`.",
    },
  ],

  bestPractices: [
    "Write modules and classes (always strict) so a lost `this` fails loudly with a TypeError instead of touching `globalThis`.",
    "Use arrow functions for callbacks created *inside* methods; use method shorthand (not arrows) for methods on object literals and classes.",
    "When a method must be passed around as a callback (event handlers, React class components), bind it once in the constructor or define it as an arrow class field.",
    "Prefer the `thisArg` parameter of array methods, or an arrow wrapper, over `bind` in one-off calls.",
    "Prefer spread (`fn(...args)`) over `apply` for spreading arrays, and `Object.hasOwn`/`Array.from` over borrowed prototype methods in modern code.",
    "Avoid relying on `this` in standalone utility functions; pass the data as an explicit parameter instead.",
  ],

  interview: [
    {
      question: "How is the value of `this` determined in JavaScript?",
      answer: "By the call site, not the definition. In order of precedence: `new` binds a fresh object; `call`/`apply`/`bind` bind an explicit object; a member call `obj.fn()` binds `obj`; otherwise default binding gives `undefined` in strict mode or the global object in sloppy mode. Arrow functions are the exception: they have no own `this` and use the enclosing scope's.",
      level: "intermediate",
    },
    {
      question: "What is the difference between call, apply and bind?",
      answer: "`call` and `apply` invoke the function immediately with a given `this`; `call` takes arguments individually, `apply` as an array. `bind` does not invoke; it returns a new bound function with `this` (and optionally leading arguments) fixed permanently. A bound function's `this` cannot be changed by later `call`/`bind`, only overridden by `new`.",
      level: "beginner",
    },
    {
      question: "Why does `setTimeout(obj.method, 0)` lose `this`, and how would you fix it?",
      answer: "`obj.method` evaluates to the function value only; the receiver is discarded. The timer later calls it as a plain function, so default binding applies. Fixes: `setTimeout(() => obj.method(), 0)`, `setTimeout(obj.method.bind(obj), 0)`, or define `method` as an arrow class field.",
      level: "intermediate",
    },
    {
      question: "Implement `Function.prototype.bind` (simplified).",
      answer: "```js\nFunction.prototype.myBind = function (thisArg, ...preset) {\n  const target = this;\n  return function bound(...args) {\n    if (new.target) return new target(...preset, ...args); // new wins\n    return target.apply(thisArg, [...preset, ...args]);\n  };\n};\n```\nThe key points are capturing the target function (`this` inside `myBind`), concatenating preset and call-time arguments, and handling `new` by constructing the target instead of using `thisArg`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "tb-ex-mybind",
      title: "Implement myBind",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `myBind(fn, thisArg, ...preset)` that returns a new function. When called, it must invoke `fn` with `this` set to `thisArg`, passing the `preset` arguments followed by the call-time arguments, and return `fn`'s result. Like the real `bind`, calling the result with `.call(other)` must **not** change `this`. Do not use the built-in `bind`.",
      requirements: ["Do not use Function.prototype.bind", "Preset arguments come before call-time arguments", "Return the target function's return value", "The bound this cannot be overridden with call/apply"],
      input: "myBind(function (a, b, c) { return [this.v, a, b, c]; }, { v: 1 }, 2)(3, 4)",
      expectedOutput: "[ 1, 2, 3, 4 ]",
      starter: `function myBind(fn, thisArg, ...preset) {
  // Return a function that calls fn with this = thisArg
  return fn;
}
`,
      hints: [
        "The returned function should collect its own arguments with a rest parameter.",
        "Use `fn.apply(thisArg, allArgs)` or `fn.call(thisArg, ...allArgs)` inside it.",
        "Combine arguments as `[...preset, ...args]`. Because the inner function ignores its own `this`, `.call(other)` on it has no effect.",
      ],
      tests: [
        { description: "binds this", call: "myBind(function () { return this.v; }, { v: 42 })()", expected: 42 },
        { description: "partial application", call: "myBind(function (a, b, c) { return [this.v, a, b, c]; }, { v: 1 }, 2)(3, 4)", expected: [1, 2, 3, 4] },
        { description: "call() cannot override the bound this", call: "myBind(function () { return this.v; }, { v: 'kept' }).call({ v: 'other' })", expected: "kept" },
        { description: "works with built-ins that ignore this", call: "myBind(Math.max, null, 5)(1, 9)", expected: 9, hidden: true },
        { description: "fresh arguments on every call", call: "(() => { const add = myBind(function (a, b) { return this.base + a + b; }, { base: 100 }, 1); return [add(2), add(3)]; })()", expected: [103, 104], hidden: true },
      ],
      solution: `function myBind(fn, thisArg, ...preset) {
  return function bound(...args) {
    // Ignore this function's own this; always use the captured thisArg.
    return fn.apply(thisArg, [...preset, ...args]);
  };
}`,
      explanation: "The returned function closes over `fn`, `thisArg` and `preset`. Whatever `this` it is called with (including via `.call(other)`) is ignored, because it always forwards to `fn.apply(thisArg, ...)`. This is exactly the behaviour of a bound function's `[[Call]]`. The real `bind` additionally supports `new` (constructing `fn` instead), sets `name` to `bound fn` and adjusts `length`.",
    },
    {
      kind: "code",
      id: "tb-ex-bindall",
      title: "bindAll: make methods safe to pass around",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `bindAll(obj, ...methodNames)` that replaces each named method on `obj` with a version permanently bound to `obj`, and returns `obj`. If a name does not refer to a function, throw a `TypeError`. This is the pattern used by libraries such as Lodash (`_.bindAll`) to make handlers safe to pass as callbacks.",
      requirements: ["Mutate obj in place and return it", "Bound methods must keep this === obj even when detached or called with call()", "Throw a TypeError for names that are not functions"],
      input: "const o = bindAll({ n: 2, double() { return this.n * 2; } }, 'double'); const f = o.double; f()",
      expectedOutput: "4",
      starter: `function bindAll(obj, ...methodNames) {
  return obj;
}
`,
      hints: [
        "Loop over `methodNames` and read `obj[name]`.",
        "Check `typeof obj[name] !== \"function\"` and throw `new TypeError(...)`.",
        "Assign `obj[name] = obj[name].bind(obj)`.",
      ],
      tests: [
        { description: "detached method keeps this", call: "(() => { const o = bindAll({ n: 2, double() { return this.n * 2; } }, 'double'); const f = o.double; return f(); })()", expected: 4 },
        { description: "binds several methods; call() cannot rebind", call: "(() => { const o = bindAll({ n: 1, a() { return this.n; }, b() { return this.n + 1; } }, 'a', 'b'); return [o.a.call({ n: 99 }), (0, o.b)()]; })()", expected: [1, 2] },
        { description: "returns the same object", call: "(() => { const o = { f() {} }; return bindAll(o, 'f') === o; })()", expected: true },
        { description: "throws TypeError for non-functions", call: "(() => { try { bindAll({ x: 1 }, 'x'); return 'no error'; } catch (e) { return e instanceof TypeError; } })()", expected: true, hidden: true },
        { description: "bound methods see later mutations of obj", call: "(() => { const o = bindAll({ n: 1, get() { return this.n; } }, 'get'); const g = o.get; o.n = 5; return g(); })()", expected: 5, hidden: true },
      ],
      solution: `function bindAll(obj, ...methodNames) {
  for (const name of methodNames) {
    const method = obj[name];
    if (typeof method !== "function") {
      throw new TypeError(\`bindAll: "\${name}" is not a function\`);
    }
    obj[name] = method.bind(obj);
  }
  return obj;
}`,
      explanation: "`method.bind(obj)` creates a bound function whose `this` is fixed to `obj`, and storing it back as an own property shadows any prototype method of the same name. Binding fixes the *object reference*, not a snapshot of its data, so later mutations (`o.n = 5`) are visible.",
    },
    {
      kind: "self-check",
      id: "tb-ex-predict",
      title: "Predict this in a mixed snippet",
      difficulty: "hard",
      language: "javascript",
      prompt: `Assume this code runs as an ES module (strict mode). For each numbered line, write what \`this\` refers to *inside* \`report\` or the arrow, and what is logged.

\`\`\`js
const api = {
  label: "api",
  report() { return this?.label; },
  later() { return () => this?.label; },
};
const { report } = api;
console.log(api.report());                 // 1
console.log(report());                     // 2
console.log(report.call({ label: "x" }));  // 3
console.log(api.later()());                // 4
console.log(api.later().call({ label: "y" })); // 5
console.log(new (function () { this.label = "n"; })().label); // 6
\`\`\``,
      requirements: ["Name the binding rule used on each line", "Give the logged value for each line"],
      hints: ["Destructuring `report` out of `api` is the same as `const report = api.report`.", "Line 4 and 5: when was the arrow created, and what was `this` at that moment?"],
      checklist: [
        "1: implicit binding, this === api → logs `api`",
        "2: default binding in strict mode, this === undefined → `this?.label` logs `undefined`",
        "3: explicit binding → logs `x`",
        "4: arrow captured this from `later()`, which was called as `api.later()` → logs `api`",
        "5: call cannot change an arrow's this → still logs `api`",
        "6: new binding → logs `n`",
      ],
      solution: "1 api (implicit), 2 undefined (default, strict), 3 x (explicit), 4 api (lexical from later), 5 api (arrows ignore call), 6 n (new).",
      explanation: "Only the call expression matters for regular functions. Arrows resolve `this` lexically when they are created, so lines 4 and 5 both use the `this` that `later` had, which was `api`. Optional chaining (`this?.label`) prevents the strict-mode TypeError on line 2.",
    },
  ],

  quiz: [
    {
      id: "tb-q-detached",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "This code runs in a module (strict mode). What happens?",
      code: { language: "javascript", code: `const user = {\n  id: 7,\n  getId() { return this.id; },\n};\nconst getId = user.getId;\nconsole.log(getId());` },
      options: ["Logs 7", "Logs undefined", "Throws a TypeError", "Logs the global object"],
      answer: 2,
      optionNotes: ["`getId()` is a plain call; the receiver was lost when the method was assigned to a variable.", "That is what happens in sloppy mode if `globalThis.id` is undefined; in strict mode `this` is undefined so reading `.id` throws.", null, "Default binding in strict mode is `undefined`, not the global object."],
      explanation: "Assigning `user.getId` to a variable keeps only the function. A plain call uses default binding, which is `undefined` in strict mode, and `undefined.id` throws a TypeError.",
    },
    {
      id: "tb-q-bind-twice",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "javascript", code: `function f() { return this.v; }\nconst g = f.bind({ v: 1 }).bind({ v: 2 });\nconsole.log(g.call({ v: 3 }));` },
      options: ["1", "2", "3", "undefined"],
      answer: 0,
      optionNotes: [null, "The second bind wraps an already-bound function; its this is ignored.", "call cannot override a bound this.", "this is fixed to { v: 1 }, which has v."],
      explanation: "The first `bind` fixes `this` permanently. Further `bind` and `call` calls only change the `this` passed to the outer wrapper, which ignores it.",
    },
    {
      id: "tb-q-precedence",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "Which binding rule has the **highest** precedence for a regular (non-arrow) function?",
      options: ["Implicit (obj.fn())", "Explicit via bind", "new", "Default"],
      answer: 2,
      explanation: "`new` overrides even a bound `this`: constructing a bound function constructs the target with a fresh object. Then explicit, then implicit, then default.",
    },
    {
      id: "tb-q-arrow-literal",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why does `counter.inc()` fail in this ES module?",
      code: { language: "javascript", code: `const counter = {\n  n: 0,\n  inc: () => { this.n++; },\n};\ncounter.inc();` },
      options: [
        "Object literals cannot contain arrow functions",
        "The arrow captures `this` from the module scope (undefined), not the object",
        "`n` must be declared with let",
        "Arrow functions cannot modify properties",
      ],
      answer: 1,
      explanation: "An object literal is not a scope for `this`. The arrow looks up `this` lexically, finds the module's top-level `this` (undefined) and throws. Use method shorthand `inc() { this.n++; }`.",
    },
    {
      id: "tb-q-apply",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Fill the gap so the call passes the array elements as separate arguments with `this` set to `ctx`: `fn.____(ctx, [1, 2, 3])`",
      accepted: ["apply"],
      explanation: "`apply` takes `this` and an array (or array-like) of arguments. `fn.call(ctx, ...arr)` is the modern equivalent.",
    },
    {
      id: "tb-q-callbacks",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "`class Store { save() { this.db.write(); } }`. Which ways of scheduling `store.save` keep `this` correct? (Select all that apply)",
      options: [
        "`setTimeout(store.save, 0)`",
        "`setTimeout(() => store.save(), 0)`",
        "`setTimeout(store.save.bind(store), 0)`",
        "`setTimeout(store.save.call(store), 0)`",
      ],
      answers: [1, 2],
      optionNotes: ["Passes a detached function.", null, null, "`call` runs `save` immediately and passes its return value (undefined) to setTimeout."],
      explanation: "An arrow wrapper calls `save` as a method; `bind` returns a function with `this` fixed. `call` invokes right away instead of deferring.",
    },
  ],

  recap: [
    "`this` is decided at call time by the call expression, not where the function is defined.",
    "Precedence: `new` > explicit (`call`/`apply`/`bind`) > implicit (`obj.fn()`) > default (`undefined` in strict, `globalThis` in sloppy).",
    "Extracting a method (`const f = obj.fn`, passing it as a callback) discards the receiver.",
    "`call`/`apply` invoke immediately; `bind` returns a permanently bound function, and supports partial application.",
    "Arrow functions have lexical `this` and ignore `call`/`apply`/`bind`; use them for callbacks inside methods, not as object-literal methods.",
    "Arrow class fields give per-instance bound handlers at the cost of one function per instance.",
  ],

  flashcards: [
    { id: "tb-fc-rules", kind: "concept", front: "List the `this` binding rules in precedence order.", back: "`new` → explicit (`call`/`apply`/`bind`) → implicit (`obj.fn()`) → default (`undefined` strict / `globalThis` sloppy). Arrows: lexical." },
    { id: "tb-fc-call-apply", kind: "syntax", front: "`call` vs `apply`?", back: "Both invoke immediately. `fn.call(t, a, b)` lists args; `fn.apply(t, [a, b])` takes an array." },
    { id: "tb-fc-bind", kind: "definition", front: "What does `fn.bind(t, x)` return?", back: "A new bound function that always calls `fn` with `this === t` and `x` as the first argument. Its `this` cannot be rebound; only `new` overrides it." },
    { id: "tb-fc-lost", kind: "mistake", front: "Why does `setTimeout(obj.m, 0)` break `this`?", back: "Reading `obj.m` yields only the function; the timer calls it as a plain function, so default binding applies." },
    { id: "tb-fc-arrow", kind: "interview", front: "Can you change an arrow function's `this` with `call`?", back: "No. Arrows have no own `this`; the `thisArg` is silently ignored." },
  ],

  references: [
    { label: "MDN: this", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/this" },
    { label: "MDN: Function.prototype.call", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/call" },
    { label: "MDN: Function.prototype.apply", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/apply" },
    { label: "MDN: Function.prototype.bind", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/bind" },
    { label: "MDN: Arrow function expressions", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/Arrow_functions" },
  ],
};

export default thisCallApplyBind;
