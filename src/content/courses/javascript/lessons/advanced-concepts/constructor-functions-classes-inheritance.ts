import type { Lesson } from "@/types/content";

const constructorFunctionsClassesInheritance: Lesson = {
  slug: "constructor-functions-classes-inheritance",
  title: "Constructor Functions, Classes and Inheritance",
  level: "advanced",
  minutes: 40,
  summary: "See what `new` actually does, how ES classes map onto constructor functions and prototypes, and how `extends` and `super` wire up inheritance, including subclassing built-ins like Error.",
  objectives: [
    "List the steps `new` performs and implement them by hand",
    "Write constructor functions with methods on the prototype",
    "Explain which parts of `class` are syntax over prototypes and which behave differently",
    "Build class hierarchies with `extends`, `super()` and method overriding",
    "Create a custom error hierarchy by extending `Error`",
  ],
  keyConcepts: ["Constructor function", "new operator", "new.target", "class declaration", "extends", "super", "Method overriding", "Derived constructor"],

  what: `A **constructor function** is an ordinary function intended to be called with \`new\`. \`new\` creates a fresh object, links it to the function's \`prototype\` object, runs the function with \`this\` set to the new object, and returns it.

**Classes** (ES2015) are the modern syntax for the same pattern. A \`class\` declaration creates a constructor function, puts its methods on \`ClassName.prototype\`, and adds stricter rules. **Inheritance** with \`extends\` links two prototype chains: instances of the subclass inherit the subclass's methods, then the parent's methods, and the subclass constructor itself inherits the parent's static members.`,

  why: `Applications create many objects with the same structure and behaviour: users, orders, HTTP errors, UI components. Constructors and classes give you **one place** to initialise state consistently (which also keeps object shapes stable for the JIT) and **one shared copy** of each method via the prototype.

Inheritance lets you express "is-a" relationships, most usefully for **error hierarchies** (\`NotFoundError extends HttpError extends Error\`) so a single \`catch\` can branch on \`instanceof\`, and for framework base classes (Web Components extend \`HTMLElement\`, NestJS exception filters extend \`HttpException\`). Knowing that classes are built on prototypes lets you debug them in DevTools, read older code written with constructor functions, and avoid traps like using \`this\` before \`super()\`.`,

  how: `\`new Fn(...args)\` performs four steps:

1. **Create** a new empty object.
2. **Link** its \`[[Prototype]]\` to \`Fn.prototype\`.
3. **Run** \`Fn\` with \`this\` bound to the new object and the given arguments.
4. **Return** the new object, *unless* \`Fn\` explicitly returns an object (or function), in which case that is returned instead. Returning a primitive is ignored.

A \`class\` body produces the same structure: the \`constructor\` becomes the function, methods are defined as **non-enumerable** properties of \`ClassName.prototype\`, and \`static\` members are put on the class itself.

With \`class Child extends Parent\`, two links are set: \`Child.prototype.[[Prototype]] = Parent.prototype\` (instance methods) and \`Child.[[Prototype]] = Parent\` (static methods). In a derived class, the object is **not** created when \`new Child()\` starts. It is created by the parent constructor when you call \`super(...)\`, which is why \`this\` is unavailable until \`super()\` returns.`,

  subtopics: [
    {
      title: "Constructor functions and methods on the prototype",
      body: `Before ES2015, "classes" were written as capitalised functions plus prototype assignments. Defining methods inside the constructor (\`this.deposit = function () {}\`) works but creates a new function per instance; putting them on \`Fn.prototype\` shares one copy.

\`new.target\` (ES2015) lets a function detect whether it was called with \`new\`. It is \`undefined\` for plain calls, which allows guards or self-instantiation.`,
      code: {
        language: "javascript",
        code: `function Account(owner) {
  if (!new.target) throw new TypeError("Account must be called with new");
  this.owner = owner;
  this.balance = 0;
}
Account.prototype.deposit = function (amount) {
  this.balance += amount;
};`,
      },
    },
    {
      title: "Classes: mostly syntax, with important differences",
      body: `A class is a function (\`typeof Account === "function"\`) and its methods live on the prototype, so most of your prototype knowledge applies directly. But classes are **not** pure sugar:

- **Must be called with \`new\`**: calling a class like a function throws a TypeError.
- **Strict mode** is always on inside the class body.
- **Methods are non-enumerable**, so \`for...in\` over an instance does not list them.
- **Temporal dead zone**: class declarations are hoisted but uninitialised, so using a class before its declaration throws a ReferenceError (function declarations are fully hoisted).
- **Methods are not constructors**: \`new instance.method()\` throws.
- **Extra features** with no ES5 equivalent: \`super\` in methods, true private \`#fields\`, static blocks, and correct subclassing of built-ins.`,
    },
    {
      title: "extends, super() and overriding",
      body: `- In a derived class constructor you **must** call \`super(...)\` before touching \`this\`, and before returning. If you omit the constructor entirely, a default one forwards all arguments: \`constructor(...args) { super(...args); }\`.
- A method with the same name in the subclass **overrides** (shadows) the parent's one, because it is found first on the chain.
- \`super.method(...)\` calls the parent's version with the current \`this\`, letting you extend rather than replace behaviour.
- \`extends\` accepts any expression that evaluates to a constructor (or \`null\`), which enables mixins: \`class Admin extends Timestamped(User) {}\`.`,
    },
    {
      title: "Extending built-ins such as Error",
      body: `Since ES2015, \`class X extends Error\` (or \`Array\`, \`Map\`) produces real instances with the built-in's internal slots, because the object is created by the built-in constructor through \`super()\`. With ES5 constructor functions, \`Error.call(this, msg)\` could not do this.

For errors, set \`this.name\` so stack traces and logs show the subclass name, and pass \`{ cause }\` (ES2022) to \`super\` to keep the original error when wrapping. Avoid subclassing \`Array\` for domain models; composition is usually clearer and avoids surprises such as \`map\` returning instances of your subclass (via \`Symbol.species\`).`,
    },
  ],

  syntax: {
    body: "The same type written both ways, plus a subclass.",
    code: {
      language: "javascript",
      code: `// Constructor function (ES5 style)
function Animal(name) {
  this.name = name;
}
Animal.prototype.speak = function () {
  return this.name + " makes a sound";
};

// Class (ES2015+): equivalent structure
class AnimalC {
  constructor(name) {
    this.name = name;
  }
  speak() {
    return this.name + " makes a sound";
  }
}

// Inheritance
class Dog extends AnimalC {
  constructor(name, breed) {
    super(name);          // must come before using this
    this.breed = breed;
  }
  speak() {
    return super.speak() + " (woof)"; // extend the parent's behaviour
  }
}`,
    },
  },

  examples: [
    {
      id: "cci-constructor-fn",
      title: "A constructor function with shared prototype methods",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function Account(owner, balance = 0) {
  this.owner = owner;
  this.balance = balance;
}

Account.prototype.deposit = function (amount) {
  this.balance += amount;
  return this.balance;
};

const a = new Account("ada");
const b = new Account("linus", 50);

console.log(a.deposit(20), b.deposit(5));
console.log(a.deposit === b.deposit);       // one shared function
console.log(Object.hasOwn(a, "deposit"));   // not copied onto instances
console.log(a);`,
      expectedOutput: `20 55
true
false
Account { owner: 'ada', balance: 20 }`,
      explanation: "Each `new Account(...)` creates an object with its own `owner` and `balance`, linked to `Account.prototype`. Both instances find `deposit` on that shared prototype. The console labels the object `Account` because it reads `constructor.name` through the chain.",
    },
    {
      id: "cci-new-steps",
      title: "The return rule and new.target",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function ReturnsObject() {
  this.a = 1;
  return { overridden: true }; // an object return replaces the new instance
}
console.log(new ReturnsObject());

function ReturnsPrimitive() {
  this.a = 1;
  return 42;                   // a primitive return is ignored
}
console.log(new ReturnsPrimitive());

function Point(x) {
  if (!new.target) return new Point(x); // tolerate calls without new
  this.x = x;
}
console.log(Point(3).x, new Point(4).x);

function Plain() {
  return new.target;
}
console.log(Plain(), new Plain() === undefined);`,
      expectedOutput: `{ overridden: true }
ReturnsPrimitive { a: 1 }
3 4
undefined false`,
      explanation: "Step 4 of `new` has a subtle rule: an explicit object return wins, a primitive return is ignored. `new.target` is the constructor that `new` was applied to, or `undefined` for a plain call. In `new Plain()`, the function returns `new.target`, which is a function (an object), so the expression evaluates to `Plain` itself rather than a new instance.",
    },
    {
      id: "cci-class-differences",
      title: "Classes are functions, with stricter rules",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class Account {
  constructor(owner) {
    this.owner = owner;
  }
  deposit() {}
}

function OldAccount(owner) {
  this.owner = owner;
}
OldAccount.prototype.deposit = function () {};

console.log(typeof Account);
console.log(Object.getOwnPropertyNames(Account.prototype));
console.log(Object.keys(Account.prototype), Object.keys(OldAccount.prototype));

try {
  Account("ada"); // classes cannot be called without new
} catch (err) {
  console.log("needs new:", err instanceof TypeError);
}

try {
  new Later(); // class declarations are in the TDZ until evaluated
} catch (err) {
  console.log("TDZ:", err instanceof ReferenceError);
}
class Later {}`,
      expectedOutput: `function
[ 'constructor', 'deposit' ]
[] [ 'deposit' ]
needs new: true
TDZ: true`,
      explanation: "A class compiles to a constructor function with methods on its prototype, but class methods are non-enumerable (assigned ES5 methods are enumerable), calling a class without `new` throws, and using it before its declaration hits the temporal dead zone, unlike a hoisted function declaration.",
    },
    {
      id: "cci-extends-super",
      title: "extends, super and overriding",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `class Shape {
  constructor(label) {
    this.label = label;
  }
  area() {
    return 0;
  }
  describe() {
    return \`\${this.label} with area \${this.area().toFixed(2)}\`;
  }
}

class Circle extends Shape {
  constructor(r) {
    super("circle");
    this.r = r;
  }
  area() {
    return Math.PI * this.r ** 2; // overrides Shape#area
  }
}

class Square extends Shape {
  constructor(side) {
    super("square");
    this.side = side;
  }
  area() {
    return this.side ** 2;
  }
  describe() {
    return super.describe() + " (all sides equal)"; // extends Shape#describe
  }
}

for (const s of [new Circle(1), new Square(2)]) console.log(s.describe());

console.log(Object.getPrototypeOf(Circle.prototype) === Shape.prototype);
console.log(Object.getPrototypeOf(Circle) === Shape);

class Broken extends Shape {
  constructor() {
    this.x = 1; // this is not initialised yet
    super("broken");
  }
}
try {
  new Broken();
} catch (err) {
  console.log("this before super:", err instanceof ReferenceError);
}`,
      expectedOutput: `circle with area 3.14
square with area 4.00 (all sides equal)
true
true
this before super: true`,
      explanation: "`Shape#describe` calls `this.area()`, and because lookup starts at the instance, each subclass's override is used (dynamic dispatch). `super.describe()` reaches the parent method while keeping `this`. `extends` links both the instance chain and the constructor chain. In a derived constructor, `this` only exists after `super()` returns, because the parent constructor allocates the object.",
    },
    {
      id: "cci-error-hierarchy",
      title: "Real-world: an HTTP error hierarchy",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `class AppError extends Error {
  constructor(message, { status = 500, cause } = {}) {
    super(message, { cause });
    this.name = new.target.name; // "NotFoundError" for subclasses
    this.status = status;
  }
}

class NotFoundError extends AppError {
  constructor(resource) {
    super(\`\${resource} not found\`, { status: 404 });
    this.resource = resource;
  }
}

// One error handler for the whole app
function toResponse(err) {
  if (err instanceof AppError) return { status: err.status, body: err.message };
  return { status: 500, body: "Internal error" }; // never leak unknown errors
}

try {
  throw new NotFoundError("user 42");
} catch (err) {
  console.log(err.name, err instanceof NotFoundError, err instanceof AppError, err instanceof Error);
  console.log(toResponse(err));
}

console.log(toResponse(new TypeError("boom")));

const wrapped = new AppError("db failed", { cause: new Error("ECONNRESET") });
console.log(wrapped.cause.message, wrapped.status);`,
      expectedOutput: `NotFoundError true true true
{ status: 404, body: 'user 42 not found' }
{ status: 500, body: 'Internal error' }
ECONNRESET 500`,
      explanation: "Because `super(message)` runs the real `Error` constructor, instances get a proper `message` and `stack`. `new.target.name` sets the name once in the base class for every subclass. A central handler can branch on `instanceof AppError` to map known errors to HTTP responses, while unknown errors become a generic 500. `cause` (ES2022) preserves the low-level error for logging. This is the pattern Express error middleware and NestJS exception filters build on.",
    },
  ],

  internals: `### What a class declaration creates

\`class Account { constructor(o) {...} deposit() {} static create() {} }\` creates, roughly:

1. A function object \`Account\` whose \`[[ConstructorKind]]\` is \`base\`, marked as a class constructor so \`[[Call]]\` throws.
2. \`Account.prototype\`, with \`constructor\` and \`deposit\` defined as **non-enumerable, writable, configurable** properties.
3. \`create\` as a non-enumerable property on \`Account\` itself.
4. Each method gets a \`[[HomeObject]]\` slot (\`Account.prototype\` or \`Account\`), which is how \`super.method()\` finds the parent: it looks up from \`[[HomeObject]].[[Prototype]]\`, not from \`this\`. That is why \`super\` keeps working even if the method is borrowed.

### Derived constructors

For \`class Child extends Parent\`, \`Child\` has \`[[ConstructorKind]] = derived\`. When \`new Child()\` runs, **no object is allocated** at first; \`this\` is in an uninitialised state. \`super(...args)\` calls \`Parent\`'s \`[[Construct]]\` with \`newTarget = Child\`, so the parent allocates an object whose prototype is \`Child.prototype\` (read from \`new.target.prototype\`). That object becomes \`this\`, and only then are \`Child\`'s instance fields initialised. This is also why extending \`Error\` or \`Array\` works with classes: the built-in constructor creates the exotic object with the right internal slots and the correct prototype.

### Engine view

Constructors that always assign the same properties in the same order give all instances one hidden class, which keeps property access monomorphic and fast. Class fields reinforce this, since they are defined in a fixed order before the constructor body runs.`,

  mistakes: [
    {
      title: "Using this before super() in a derived class",
      explanation: "In a subclass constructor, the object does not exist until the parent constructor creates it. Accessing `this` (including via class field initialisers that run after super) before `super()` throws a ReferenceError.",
      wrong: { language: "javascript", code: `class Admin extends User {\n  constructor(name) {\n    this.role = "admin"; // ReferenceError\n    super(name);\n  }\n}` },
      right: { language: "javascript", code: `class Admin extends User {\n  constructor(name) {\n    super(name);\n    this.role = "admin";\n  }\n}` },
    },
    {
      title: "Calling a constructor function without new",
      explanation: "In sloppy mode, `this` becomes the global object and the 'instance' properties leak onto it; the call returns `undefined`. In strict mode it throws. Classes prevent this by throwing on a plain call. For constructor functions, guard with `new.target`.",
      wrong: { language: "javascript", code: `function User(name) { this.name = name; }\nconst u = User("ada"); // u is undefined; globalThis.name was overwritten` },
      right: { language: "javascript", code: `class User { constructor(name) { this.name = name; } }\nconst u = new User("ada");` },
    },
    {
      title: "Defining methods inside the constructor",
      explanation: "`this.method = function () {}` (or an arrow) in the constructor creates a separate function per instance. That costs memory and prevents subclasses from overriding via the prototype. Keep methods on the prototype unless you specifically need a per-instance bound function.",
      wrong: { language: "javascript", code: `function Point(x) {\n  this.x = x;\n  this.toString = function () { return "P" + this.x; };\n}` },
      right: { language: "javascript", code: `function Point(x) { this.x = x; }\nPoint.prototype.toString = function () { return "P" + this.x; };` },
    },
    {
      title: "Replacing the prototype object and losing constructor",
      explanation: "`Fn.prototype = { method() {} }` replaces the default object, so `instance.constructor` now resolves to `Object`. Either add methods one by one or restore `constructor` as a non-enumerable property. Better still, use a class.",
    },
  ],

  bestPractices: [
    "Use `class` for new code: it prevents calls without `new`, enables `super` and private fields, and documents intent.",
    "Initialise every instance property in the constructor or as a class field, in a consistent order, so all instances share one shape.",
    "Keep inheritance hierarchies shallow (one or two levels); prefer composition when the relationship is 'has-a' or 'uses-a'.",
    "Call `super(...)` first in derived constructors, and use `super.method()` to extend rather than copy parent behaviour.",
    "Extend `Error` for domain errors, set `name`, and pass `{ cause }` when wrapping lower-level errors.",
    "Do not extend built-ins like `Array` or `Map` for domain models; wrap them instead.",
  ],

  interview: [
    {
      question: "What does the `new` operator do?",
      answer: "It (1) creates a new object, (2) sets its `[[Prototype]]` to `Constructor.prototype`, (3) calls the constructor with `this` bound to that object, and (4) returns the object unless the constructor returns another object. For derived classes, allocation happens inside `super()` instead.",
      level: "beginner",
    },
    {
      question: "Are ES6 classes just syntactic sugar?",
      answer: "Mostly, in that they create a constructor function and put methods on its prototype, so prototype-based inheritance is unchanged. But they differ: they must be called with `new`, their bodies are strict, methods are non-enumerable and not constructible, declarations are in the TDZ, `super` uses a `[[HomeObject]]`, derived constructors allocate via the parent (enabling proper built-in subclassing), and private `#fields` have no ES5 equivalent.",
      level: "intermediate",
    },
    {
      question: "Why must you call `super()` before using `this` in a subclass constructor?",
      answer: "In a derived class the instance is created by the parent constructor (with `new.target` so the prototype is the subclass's). Until `super()` returns, there is no object to bind `this` to, so accessing it throws a ReferenceError. This design is what lets subclasses of `Error`, `Array` or `HTMLElement` receive the correct internal slots.",
      level: "advanced",
    },
    {
      question: "How do you implement inheritance without classes?",
      answer: "```js\nfunction Animal(name) { this.name = name; }\nAnimal.prototype.speak = function () { return this.name; };\nfunction Dog(name) { Animal.call(this, name); }\nDog.prototype = Object.create(Animal.prototype);\nDog.prototype.constructor = Dog; // restore (ideally non-enumerable)\nObject.setPrototypeOf(Dog, Animal); // inherit statics\n```\n`Animal.call(this, ...)` initialises inherited state; `Object.create` links the prototypes.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "cci-ex-mynew",
      title: "Implement new by hand",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `myNew(Ctor, ...args)` that behaves like `new Ctor(...args)` for ordinary constructor functions: create an object linked to `Ctor.prototype`, call `Ctor` with it as `this`, and return it, unless `Ctor` returns an object or function, in which case return that value.",
      requirements: ["Link the new object to Ctor.prototype", "Pass all arguments through", "Respect the object-return rule", "Ignore primitive return values"],
      input: "function P(x) { this.x = x; } myNew(P, 5).x",
      expectedOutput: "5",
      starter: `function myNew(Ctor, ...args) {
  return {};
}
`,
      hints: [
        "`Object.create(Ctor.prototype)` performs steps 1 and 2.",
        "`const result = Ctor.apply(obj, args)` performs step 3.",
        "Return `result` if `(typeof result === \"object\" && result !== null) || typeof result === \"function\"`, otherwise `obj`.",
      ],
      tests: [
        { description: "sets instance properties", call: "(() => { function P(x, y) { this.x = x; this.y = y; } const p = myNew(P, 1, 2); return [p.x, p.y]; })()", expected: [1, 2] },
        { description: "links the prototype", call: "(() => { function P() {} P.prototype.hi = function () { return 'hi'; }; const p = myNew(P); return [p.hi(), p instanceof P]; })()", expected: ["hi", true] },
        { description: "object return wins", call: "(() => { function P() { this.a = 1; return { b: 2 }; } return myNew(P); })()", expected: { b: 2 } },
        { description: "primitive return is ignored", call: "(() => { function P() { this.a = 1; return 'nope'; } return myNew(P).a; })()", expected: 1, hidden: true },
        { description: "null return is ignored", call: "(() => { function P() { this.a = 3; return null; } return myNew(P).a; })()", expected: 3, hidden: true },
      ],
      solution: `function myNew(Ctor, ...args) {
  const obj = Object.create(Ctor.prototype);   // 1 + 2: create and link
  const result = Ctor.apply(obj, args);        // 3: run with this = obj
  const isObject = (typeof result === "object" && result !== null) || typeof result === "function";
  return isObject ? result : obj;              // 4: return rule
}`,
      explanation: "Each line maps to one step of `[[Construct]]` for a base constructor. `null` has `typeof \"object\"` but is treated as a primitive by the return rule, so it needs the explicit check. The real `new` also works for classes (which cannot be called with `apply`); `Reflect.construct(Ctor, args)` is the reflective equivalent.",
    },
    {
      kind: "code",
      id: "cci-ex-validation-error",
      title: "A custom error class",
      difficulty: "medium",
      language: "javascript",
      prompt: "Create `class ValidationError extends Error` whose constructor takes `(field, message)`, stores `field`, sets `name` to `\"ValidationError\"`, and passes `message` to `Error`. Then write `validateUser(user)` that throws `ValidationError(\"email\", \"email is required\")` when `user.email` is missing, `ValidationError(\"age\", \"age must be >= 18\")` when `user.age < 18`, and otherwise returns `true`.",
      requirements: ["ValidationError extends Error", "Instances expose field, name and message", "validateUser checks email before age", "Returns true for valid users"],
      input: "validateUser({ email: 'a@b.c', age: 30 })",
      expectedOutput: "true",
      starter: `class ValidationError {
  constructor(field, message) {}
}

function validateUser(user) {
  return true;
}
`,
      hints: [
        "Add `extends Error` and call `super(message)` first in the constructor.",
        "After `super`, assign `this.name` and `this.field`.",
        "Use `if (!user.email) throw new ValidationError(...)` before the age check.",
      ],
      tests: [
        { description: "valid user", call: "validateUser({ email: 'a@b.c', age: 30 })", expected: true },
        { description: "missing email", call: "(() => { try { validateUser({ age: 30 }); return 'no throw'; } catch (e) { return [e instanceof ValidationError, e instanceof Error, e.name, e.field, e.message]; } })()", expected: [true, true, "ValidationError", "email", "email is required"] },
        { description: "too young", call: "(() => { try { validateUser({ email: 'x@y.z', age: 12 }); return 'no throw'; } catch (e) { return [e.field, e.message]; } })()", expected: ["age", "age must be >= 18"] },
        { description: "email is checked first", call: "(() => { try { validateUser({ age: 1 }); } catch (e) { return e.field; } })()", expected: "email", hidden: true },
        { description: "has a stack trace like real errors", call: "typeof new ValidationError('f', 'm').stack", expected: "string", hidden: true },
      ],
      solution: `class ValidationError extends Error {
  constructor(field, message) {
    super(message);
    this.name = "ValidationError";
    this.field = field;
  }
}

function validateUser(user) {
  if (!user.email) throw new ValidationError("email", "email is required");
  if (user.age < 18) throw new ValidationError("age", "age must be >= 18");
  return true;
}`,
      explanation: "`super(message)` lets the built-in `Error` constructor create the object, so it has `message` and `stack` and passes `instanceof Error`. Setting `name` makes logs read `ValidationError: email is required`. Callers can now use `err instanceof ValidationError` and `err.field` to build per-field form errors.",
    },
    {
      kind: "code",
      id: "cci-ex-animals",
      title: "Class hierarchy with super calls",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `class Animal` with a constructor `(name)` and a method `speak()` returning `\"<name> makes a sound.\"`. Write `class Dog extends Animal` whose `speak()` returns the parent's sentence followed by `\" <name> barks.\"`. For example `new Dog(\"Rex\").speak()` returns `\"Rex makes a sound. Rex barks.\"`.",
      requirements: ["Dog extends Animal", "Dog#speak uses super.speak()", "No methods are defined inside constructors"],
      input: "new Dog('Rex').speak()",
      expectedOutput: "Rex makes a sound. Rex barks.",
      starter: `class Animal {}

class Dog {}
`,
      hints: ["Store the name in the Animal constructor; Dog does not need its own constructor.", "Inside `Dog#speak`, start with `super.speak()`."],
      tests: [
        { description: "Animal speaks", call: "new Animal('Cat').speak()", expected: "Cat makes a sound." },
        { description: "Dog extends the sentence", call: "new Dog('Rex').speak()", expected: "Rex makes a sound. Rex barks." },
        { description: "prototype chain is linked", call: "Object.getPrototypeOf(Dog.prototype) === Animal.prototype", expected: true, hidden: true },
        { description: "methods live on prototypes, not instances", call: "Object.keys(new Dog('a'))", expected: ["name"], hidden: true },
      ],
      solution: `class Animal {
  constructor(name) {
    this.name = name;
  }
  speak() {
    return \`\${this.name} makes a sound.\`;
  }
}

class Dog extends Animal {
  speak() {
    return \`\${super.speak()} \${this.name} barks.\`;
  }
}`,
      explanation: "`Dog` has no constructor, so the default derived constructor forwards `name` to `Animal`. `Dog#speak` overrides `Animal#speak` because it is found first on the chain, and `super.speak()` reaches the parent version while keeping `this` as the dog.",
    },
  ],

  quiz: [
    {
      id: "cci-q-return",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "javascript", code: `function F() {\n  this.a = 1;\n  return [2];\n}\nconsole.log(new F());` },
      options: ["F { a: 1 }", "[ 2 ]", "{ a: 1 }", "TypeError"],
      answer: 1,
      optionNotes: ["The constructor explicitly returned an object (an array).", null, "The new instance is discarded.", "Returning an object from a constructor is allowed."],
      explanation: "If a constructor returns an object (arrays and functions included), `new` returns that object instead of the newly created instance.",
    },
    {
      id: "cci-q-super-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "What is wrong with this subclass?",
      code: { language: "javascript", code: `class Admin extends User {\n  constructor(name) {\n    this.permissions = ["all"];\n    super(name);\n  }\n}` },
      options: [
        "Subclasses cannot have constructors",
        "`this` is used before `super()`, which throws a ReferenceError",
        "`super` must be called with no arguments",
        "Arrays cannot be assigned in constructors",
      ],
      answer: 1,
      explanation: "In a derived constructor the instance is created by the parent during `super()`. Move `super(name)` to the first line.",
    },
    {
      id: "cci-q-class-call",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A class can be invoked without `new`, like `User(\"ada\")`, as long as it has a constructor.",
      answer: false,
      explanation: "Class constructors throw a TypeError when called without `new`. Constructor functions do not, which is a common source of bugs.",
    },
    {
      id: "cci-q-enumerable",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "What is logged?",
      code: { language: "javascript", code: `class A { m() {} }\nfunction B() {}\nB.prototype.m = function () {};\nconst keys = [];\nfor (const k in new A()) keys.push("A." + k);\nfor (const k in new B()) keys.push("B." + k);\nconsole.log(keys);` },
      options: ["[]", "[ 'A.m' ]", "[ 'B.m' ]", "[ 'A.m', 'B.m' ]"],
      answer: 2,
      explanation: "Class methods are defined as non-enumerable, so `for...in` skips them. Methods assigned to a function's prototype are ordinary enumerable properties and are listed as inherited keys.",
    },
    {
      id: "cci-q-chains",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Given `class B extends A {}`, which statements are true? (Select all that apply)",
      options: [
        "`Object.getPrototypeOf(B.prototype) === A.prototype`",
        "`Object.getPrototypeOf(B) === A`",
        "`B.prototype === A.prototype`",
        "`new B() instanceof A` is true",
      ],
      answers: [0, 1, 3],
      optionNotes: [null, null, "B gets its own prototype object, linked to A.prototype.", null],
      explanation: "`extends` links instance prototypes (`B.prototype → A.prototype`) and constructors (`B → A`, for static inheritance). The two prototype objects are distinct.",
    },
    {
      id: "cci-q-new-steps",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Inside a function, which meta-property is `undefined` when the function is called without `new`? (Write it as code.)",
      accepted: ["new.target"],
      explanation: "`new.target` refers to the constructor `new` was applied to, or `undefined` for a plain call.",
    },
  ],

  recap: [
    "`new` creates an object, links it to `Ctor.prototype`, runs `Ctor` with that `this`, and returns it unless an object is returned explicitly.",
    "Put methods on the prototype (or in a class body) so instances share them.",
    "Classes create constructor functions, but must be called with `new`, are strict, have non-enumerable methods and a TDZ.",
    "`extends` links both `Child.prototype → Parent.prototype` and `Child → Parent`.",
    "In derived constructors, `super()` allocates the object; `this` is unavailable before it.",
    "Override methods by redefining them; use `super.method()` to extend parent behaviour.",
    "Extending `Error` with `name` and `cause` gives a clean, `instanceof`-friendly error hierarchy.",
  ],

  flashcards: [
    { id: "cci-fc-new", kind: "concept", front: "The four steps of `new Fn()`?", back: "Create object → link `[[Prototype]]` to `Fn.prototype` → call `Fn` with `this` = object → return it (unless an object is returned)." },
    { id: "cci-fc-sugar", kind: "interview", front: "Name three ways classes differ from constructor functions.", back: "Must use `new`; strict mode; non-enumerable methods; TDZ; `super`/`[[HomeObject]]`; private fields; derived constructors allocate via `super()`." },
    { id: "cci-fc-super", kind: "mistake", front: "Why does `this.x = 1` before `super()` throw?", back: "In a derived class, the parent constructor creates the instance during `super()`; before that `this` is uninitialised (ReferenceError)." },
    { id: "cci-fc-extends", kind: "syntax", front: "How do you call the parent's version of an overridden method?", back: "`super.methodName(...args)` inside the subclass method." },
    { id: "cci-fc-error", kind: "definition", front: "Minimum for a good custom error class?", back: "`class X extends Error { constructor(msg, opts) { super(msg, opts); this.name = \"X\"; } }`" },
  ],

  references: [
    { label: "MDN: Classes", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes" },
    { label: "MDN: new operator", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/new" },
    { label: "MDN: extends", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/extends" },
    { label: "MDN: super", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/super" },
    { label: "MDN: Error (custom error types)", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error#custom_error_types" },
  ],
};

export default constructorFunctionsClassesInheritance;
