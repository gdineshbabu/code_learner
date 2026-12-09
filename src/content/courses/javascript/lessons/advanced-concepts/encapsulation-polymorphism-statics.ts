import type { Lesson } from "@/types/content";

const encapsulationPolymorphismStatics: Lesson = {
  slug: "encapsulation-polymorphism-statics",
  title: "Encapsulation, Polymorphism, Static Members and Private Fields",
  level: "advanced",
  minutes: 40,
  summary: "Design robust classes: hide state with closures or #private fields, validate through getters and setters, share behaviour with static members, and swap implementations through polymorphism and composition.",
  objectives: [
    "Hide internal state using closures and `#private` fields and methods",
    "Use getters and setters to expose computed or validated properties",
    "Define static methods, static fields and static initialisation blocks, and know when to use them",
    "Apply polymorphism through method overriding and duck typing",
    "Choose composition over inheritance when behaviours vary independently",
  ],
  keyConcepts: ["Encapsulation", "#private fields", "Private methods", "Brand checks (#x in obj)", "Accessor properties", "Static members", "Static blocks", "Polymorphism", "Duck typing", "Composition"],

  what: `These are the core object-oriented techniques, expressed in JavaScript:

- **Encapsulation** hides an object's internal state so it can only change through a controlled interface. JavaScript offers two real mechanisms: **closures** (variables captured by functions) and **\`#private\` class members** (ES2022).
- **Getters and setters** are accessor properties: code that runs when a property is read or assigned, ideal for computed values and validation.
- **Static members** belong to the class itself rather than to instances: factories, helpers, constants and shared caches.
- **Polymorphism** means code can call the same method on different kinds of objects and each responds in its own way, through overriding in subclasses or simply by having the same method name (duck typing).`,

  why: `Without encapsulation, any code can put an object into an invalid state (\`account.balance = -500\`), and every consumer becomes coupled to internal field names, so refactoring breaks callers. Private fields and accessors let you enforce **invariants** (balance never negative, temperature above absolute zero) at a single point and change internals freely.

Static members keep related utilities namespaced with the type (\`Money.of(19.99)\`, \`Date.now()\`, \`Array.from\`). Polymorphism lets you add new behaviour (a new payment provider, a new notification channel) **without editing** the code that uses it, which is the open/closed principle in practice. Composition keeps that flexibility without deep, brittle inheritance trees. These ideas underpin real frameworks: NestJS providers, Angular services, Web Components and most domain models.`,

  how: `- **Closure privacy**: variables declared in a factory function are reachable only by the functions created inside it. Nothing outside can name them.
- **\`#private\` members** are not properties at all. Each class has a hidden *private name*, and each instance stores private elements in an internal list keyed by that name. Only code lexically inside the class body can write \`this.#x\`, and the check is enforced by the parser: \`obj.#x\` outside the class is a **SyntaxError**, not \`undefined\`. Reflection (\`Object.keys\`, \`JSON.stringify\`, \`Reflect.ownKeys\`, proxies) cannot see them.
- **Accessors** (\`get x()\` / \`set x(v)\`) are defined on the prototype; a property read or assignment that finds them calls the function with \`this\` set to the instance.
- **\`static\`** members are properties of the constructor function. With \`extends\`, the subclass constructor's \`[[Prototype]]\` is the parent constructor, so statics are inherited too.
- **Polymorphism** falls out of prototype lookup: \`shape.area()\` finds the nearest \`area\` on the chain of *that particular object*, so each subclass's override runs (dynamic dispatch).`,

  subtopics: [
    {
      title: "Encapsulation with closures",
      body: `A factory function that returns an object of methods keeps its local variables private for as long as those methods exist. This was the standard technique before private fields (the *module pattern*) and is still idiomatic for functional code and small objects.

Trade-offs: each object gets its own copies of the methods (more memory than prototype methods), and there is no \`instanceof\` type. In exchange, privacy is absolute and there is no \`this\` to lose: the methods can be passed around freely.`,
    },
    {
      title: "#private fields, private methods and brand checks",
      body: `Private fields must be **declared** in the class body (\`#balance;\` or \`#balance = 0;\`) and are initialised for each instance. You can also declare \`#private\` methods, getters and \`static #private\` members.

Key behaviours:

- Accessing a private member on an object that does not have it throws a **TypeError**, which happens when a method is called with the wrong \`this\`.
- \`#field in obj\` (ES2022) is an *ergonomic brand check*: it returns \`true\` only for objects constructed by this class, without throwing. It is more reliable than \`instanceof\`, which can be fooled by prototype changes.
- Private names are lexically scoped to the class body; subclasses **cannot** access the parent's \`#fields\`. Expose a protected-style API via methods if subclasses need it.
- TypeScript's \`private\` keyword is compile-time only; the property is public at runtime. \`#private\` is enforced by the engine.`,
      code: {
        language: "javascript",
        code: `class Token {
  #secret;
  constructor(secret) { this.#secret = secret; }
  static isToken(value) { return #secret in value; } // brand check
  equals(other) { return other.#secret === this.#secret; } // other instances OK
}
// token.#secret outside the class body → SyntaxError when the file is parsed`,
      },
    },
    {
      title: "Getters and setters in classes",
      body: `Accessors let you keep a **property-style API** while running code:

- **Computed properties**: \`get fullName()\`, \`get fahrenheit()\`; no stored duplicate that can go out of sync.
- **Validation**: a setter can reject bad values with a \`TypeError\`/\`RangeError\`, enforcing invariants at the boundary.
- **Read-only views**: a getter without a setter makes assignment fail (silently in sloppy mode, TypeError in strict mode).

Keep accessors cheap and side-effect free on read; callers expect \`obj.x\` to behave like a field. If an operation is expensive or asynchronous, make it a method (\`loadProfile()\`), not a getter.`,
    },
    {
      title: "Static methods, static fields and static blocks",
      body: `\`static\` members live on the class: \`Money.of(...)\`, \`User.fromJSON(json)\`, \`Config.DEFAULTS\`. Typical uses are **factory methods** (named alternatives to the constructor), **validation helpers**, **constants**, and **registries or caches** shared by all instances.

- Inside a static method, \`this\` is the class it was called on, so \`return new this(...)\` in a parent factory creates instances of the subclass when called as \`Child.create()\`.
- Statics are **not** available on instances: \`money.of\` is \`undefined\`.
- \`static { ... }\` blocks (ES2022) run once when the class is evaluated and can perform multi-step initialisation with access to \`static #private\` members.`,
    },
    {
      title: "Polymorphism, duck typing and composition",
      body: `**Subtype polymorphism**: a base class defines the interface (\`send(message)\`) and a template method that calls it; subclasses override \`send\`. Code that depends on the base works with every subclass.

**Duck typing**: JavaScript does not require a shared base class. Any object with a compatible \`send\` method works ("if it quacks like a duck"). This is how iterables, thenables (\`then\`) and Node.js streams interoperate.

**Composition over inheritance**: instead of \`RetryingLoggingCachedHttpClient extends ...\`, give one class collaborators (\`transport\`, \`retryPolicy\`, \`logger\`) and delegate to them. Each behaviour can then be swapped or tested in isolation, and you avoid the fragile base class problem where a change in a parent breaks distant subclasses.`,
    },
  ],

  syntax: {
    body: "All the class features from this lesson in one declaration.",
    code: {
      language: "javascript",
      code: `class Counter {
  static instances = 0;               // static field
  static #registry = new Set();       // static private field
  static {                            // static initialisation block (runs once)
    this.createdAt = "module load";
  }

  #count = 0;                         // private instance field

  constructor() {
    Counter.instances++;
    Counter.#registry.add(this);
  }

  get value() { return this.#count; } // getter
  set value(n) {                      // setter with validation
    if (!Number.isInteger(n) || n < 0) throw new RangeError("value must be a non-negative integer");
    this.#count = n;
  }

  increment() { this.#log(); this.#count++; return this; }
  #log() { /* private method */ }

  static isCounter(x) { return #count in x; } // brand check
}`,
    },
  },

  examples: [
    {
      id: "eps-closure-vs-private",
      title: "Two ways to hide state: closures and #private fields",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// 1. Closure-based encapsulation (factory function)
function createWallet(initial) {
  let balance = initial; // only the functions below can reach this
  return {
    spend(amount) {
      if (amount > balance) throw new RangeError("insufficient funds");
      balance -= amount;
      return balance;
    },
    get balance() {
      return balance;
    },
  };
}

const w = createWallet(100);
console.log(w.spend(30), w.balance);
w.balance = 1_000_000;        // getter only: the assignment is ignored (TypeError in strict mode)
console.log(w.balance, w);

// 2. Class with a #private field
class Wallet {
  #balance;
  constructor(initial) {
    this.#balance = initial;
  }
  spend(amount) {
    if (amount > this.#balance) throw new RangeError("insufficient funds");
    this.#balance -= amount;
    return this.#balance;
  }
  get balance() {
    return this.#balance;
  }
}

const cw = new Wallet(100);
console.log(cw.spend(30), cw.balance, cw);
console.log(Object.keys(cw), JSON.stringify(cw));`,
      expectedOutput: `70 70
70 { spend: [Function: spend], balance: [Getter] }
70 70 Wallet {}
[] {}`,
      explanation: "Both versions make `balance` impossible to change except through `spend`. The closure version stores it in a captured variable; the class version stores it in a private element that reflection cannot see: `Object.keys` and `JSON.stringify` ignore it and the console shows an empty `Wallet {}`. Writing `cw.#balance` outside the class body would be a SyntaxError before the script even ran.",
    },
    {
      id: "eps-accessors",
      title: "Getters and setters for computed and validated properties",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class Temperature {
  #celsius = 0;

  get celsius() {
    return this.#celsius;
  }
  set celsius(value) {
    if (typeof value !== "number" || Number.isNaN(value)) {
      throw new TypeError("celsius must be a number");
    }
    if (value < -273.15) throw new RangeError("below absolute zero");
    this.#celsius = value;
  }

  // Computed: stored once, derived on read, so it can never go out of sync
  get fahrenheit() {
    return (this.#celsius * 9) / 5 + 32;
  }
  set fahrenheit(f) {
    this.celsius = ((f - 32) * 5) / 9; // reuse the validating setter
  }
}

const t = new Temperature();
t.celsius = 25;
console.log(t.fahrenheit);
t.fahrenheit = 212;
console.log(t.celsius);

for (const bad of [-300, "hot"]) {
  try {
    t.celsius = bad;
  } catch (err) {
    console.log(\`\${err.name}: \${err.message}\`);
  }
}
console.log(t.celsius, Object.keys(t));`,
      expectedOutput: `77
100
RangeError: below absolute zero
TypeError: celsius must be a number
100 []`,
      explanation: "Callers use plain property syntax, but every write goes through validation, so the object can never hold an invalid temperature. `fahrenheit` is derived from the single source of truth, and its setter delegates to the `celsius` setter rather than duplicating checks. Accessors live on the prototype, so `Object.keys(t)` is empty.",
    },
    {
      id: "eps-statics-private-methods",
      title: "Static factories, static blocks, private methods and brand checks",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class Money {
  static #rates = new Map();
  static currencies;

  static {
    // Runs once, when the class is defined
    this.#rates.set("EUR", 1).set("USD", 1.1);
    this.currencies = [...this.#rates.keys()];
  }

  #cents;
  #currency;

  constructor(cents, currency) {
    this.#cents = cents;
    this.#currency = currency;
  }

  static of(amount, currency = "EUR") {
    return new Money(Math.round(amount * 100), currency); // avoid float cents
  }

  static isMoney(value) {
    return #cents in value; // true only for objects built by this class
  }

  #assertSameCurrency(other) {
    if (other.#currency !== this.#currency) throw new TypeError("currency mismatch");
  }

  add(other) {
    this.#assertSameCurrency(other);
    return new Money(this.#cents + other.#cents, this.#currency);
  }

  toString() {
    return \`\${(this.#cents / 100).toFixed(2)} \${this.#currency}\`;
  }
}

const total = Money.of(19.99).add(Money.of(0.01));
console.log(String(total));
console.log(Money.currencies);
console.log(Money.isMoney(total), Money.isMoney({ cents: 2000 }));
console.log(typeof total.of, typeof Money.of);
try {
  total.add(Money.of(1, "USD"));
} catch (err) {
  console.log(err.message);
}`,
      expectedOutput: `20.00 EUR
[ 'EUR', 'USD' ]
true false
undefined function
currency mismatch`,
      explanation: "`Money.of` is a named static factory that converts to integer cents. The static block initialises the private rate table once. A method can read `other.#cents` because privacy is per *class*, not per instance. `#cents in value` is a brand check that a look-alike object cannot fake. Static members are not inherited by instances, so `total.of` is `undefined`.",
    },
    {
      id: "eps-polymorphism",
      title: "Polymorphism: overriding and duck typing",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `class Notifier {
  send(message) {
    throw new Error(\`\${this.constructor.name} must implement send()\`);
  }
  // Template method: works for every subclass
  notifyAll(users, message) {
    return users.map((user) => this.send(\`\${user}: \${message}\`));
  }
}

class EmailNotifier extends Notifier {
  send(message) {
    return \`email -> \${message}\`;
  }
}

class SmsNotifier extends Notifier {
  send(message) {
    return message.length > 10 ? \`sms -> \${message.slice(0, 9)}…\` : \`sms -> \${message}\`;
  }
}

// Duck typing: no base class needed, just a compatible send()
const slackLike = { send: (message) => \`slack -> \${message}\` };

for (const channel of [new EmailNotifier(), new SmsNotifier(), slackLike]) {
  console.log(channel.send("deploy finished"));
}

console.log(new SmsNotifier().notifyAll(["ann", "bob"], "hi"));

class Forgetful extends Notifier {}
try {
  new Forgetful().send("x");
} catch (err) {
  console.log(err.message);
}`,
      expectedOutput: `email -> deploy finished
sms -> deploy fi…
slack -> deploy finished
[ 'sms -> ann: hi', 'sms -> bob: hi' ]
Forgetful must implement send()`,
      explanation: "The loop calls `send` without knowing what kind of object it has; each object answers with its own implementation (dynamic dispatch through the prototype chain, or an own property for the duck-typed object). `notifyAll` is written once in the base class and automatically uses the subclass's `send`. The base `send` acts as an abstract method, failing loudly with the subclass name when it is not overridden.",
    },
    {
      id: "eps-composition",
      title: "Real-world: composition instead of an inheritance tower",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `class MemoryLogger {
  lines = [];
  log(message) {
    this.lines.push(message);
  }
}

class RetryPolicy {
  constructor(maxAttempts) {
    this.maxAttempts = maxAttempts;
  }
  shouldRetry(attempt) {
    return attempt < this.maxAttempts;
  }
}

class HttpClient {
  #transport;
  #retry;
  #logger;

  constructor({ transport, retry, logger }) {
    this.#transport = transport; // injected collaborators: easy to swap and test
    this.#retry = retry;
    this.#logger = logger;
  }

  async get(url) {
    for (let attempt = 1; ; attempt++) {
      try {
        const response = await this.#transport(url);
        this.#logger.log(\`GET \${url} ok on attempt \${attempt}\`);
        return response;
      } catch (err) {
        this.#logger.log(\`GET \${url} failed: \${err.message}\`);
        if (!this.#retry.shouldRetry(attempt)) throw err;
      }
    }
  }
}

// A fake transport that fails twice, like a flaky network
let calls = 0;
const flakyTransport = async (url) => {
  calls++;
  if (calls < 3) throw new Error("timeout");
  return { status: 200, url };
};

const logger = new MemoryLogger();
const client = new HttpClient({ transport: flakyTransport, retry: new RetryPolicy(3), logger });
console.log(await client.get("/users"));
console.log(logger.lines);`,
      expectedOutput: `{ status: 200, url: '/users' }
[ 'GET /users failed: timeout', 'GET /users failed: timeout', 'GET /users ok on attempt 3' ]`,
      explanation: "Instead of `LoggingRetryingHttpClient extends RetryingHttpClient extends HttpClient`, the client *has* a transport, a retry policy and a logger, each kept private. Any object with the right method works (duck typing), so tests inject a fake transport and an in-memory logger, and production injects `fetch` and a real logger. This is dependency injection, the pattern NestJS and Angular build their entire architecture on.",
    },
  ],

  internals: `### How private names work

Each evaluation of a class body creates fresh **Private Name** values for every \`#member\`. Every object has an internal \`[[PrivateElements]]\` list. When a constructor runs, field initialisers add entries (\`#balance → 100\`) to the new object's list; private methods and accessors are added as a *brand* shared by all instances.

\`this.#balance\` compiles to "look up the private name \`#balance\` that is in scope, then find it in \`this.[[PrivateElements]]\`". If it is missing, a **TypeError** is thrown; there is no prototype walk and no fallback to \`undefined\`. That is why private fields are invisible to proxies (a proxy object does not have the target's private elements: calling a private-using method through a \`Proxy\` throws) and to every reflection API. In V8, private fields are stored like regular in-object properties keyed by a private symbol, so access is as fast as a normal field.

### Accessors and statics are just properties

\`get x()\` in a class creates an accessor property \`{ get, set, enumerable: false, configurable: true }\` on the prototype; \`static m()\` creates a non-enumerable method on the constructor. With \`class B extends A\`, \`Object.getPrototypeOf(B) === A\`, so \`B.m()\` resolves to \`A.m\` with \`this === B\`.

### Dynamic dispatch

A call \`shape.area()\` is a property lookup followed by a call. Engines speed this up with inline caches keyed on the hidden class: if a call site only ever sees \`Circle\` instances it is *monomorphic* and very fast; a few classes make it *polymorphic*; many make it *megamorphic* and slower. In very hot loops, processing objects of one shape at a time can help, but readable polymorphic design is the right default.`,

  mistakes: [
    {
      title: "Relying on naming conventions for privacy",
      explanation: "An underscore (`this._balance`) or TypeScript `private` signals intent but is still a public property at runtime. Any code can read or corrupt it, and it appears in `JSON.stringify` and `Object.keys`. Use `#private` when the invariant matters.",
      wrong: { language: "javascript", code: `class Account {\n  constructor() { this._balance = 0; }\n}\nnew Account()._balance = -1e9; // nothing stops this` },
      right: { language: "javascript", code: `class Account {\n  #balance = 0;\n  get balance() { return this.#balance; }\n}` },
    },
    {
      title: "Setter that assigns to itself",
      explanation: "Inside `set value(v)`, writing `this.value = v` calls the same setter again, recursing until the stack overflows. Store the data in a differently named (ideally private) field.",
      wrong: { language: "javascript", code: `class Box {\n  set value(v) { this.value = v; } // RangeError: Maximum call stack size exceeded\n}` },
      right: { language: "javascript", code: `class Box {\n  #value;\n  get value() { return this.#value; }\n  set value(v) { this.#value = v; }\n}` },
    },
    {
      title: "Calling a static method on an instance (or an instance method on the class)",
      explanation: "Statics are properties of the constructor. `instance.create()` is `undefined` and throws 'is not a function'. Call `ClassName.create()`, or `this.constructor.create()` from inside an instance method when subclasses should be respected.",
      wrong: { language: "javascript", code: `const m = Money.of(5);\nm.of(10); // TypeError: m.of is not a function` },
      right: { language: "javascript", code: `Money.of(10);\n// inside an instance method: this.constructor.of(10)` },
    },
    {
      title: "Using inheritance to share unrelated behaviour",
      explanation: "Extending a class just to reuse a helper method (`class UserService extends Logger`) couples unrelated concepts and makes hierarchies deep and fragile. Inject or compose the helper instead; reserve `extends` for true is-a relationships.",
    },
    {
      title: "Expecting subclasses to access parent #private fields",
      explanation: "Private names are scoped to the class body that declares them. `this.#balance` inside a subclass is a SyntaxError (or refers to the subclass's own, different `#balance`). Expose what subclasses need through methods or accessors.",
    },
  ],

  bestPractices: [
    "Make fields `#private` by default; expose behaviour through methods and read-only getters, and add setters only where outside code genuinely needs to write.",
    "Validate in setters and constructors so invalid objects cannot exist; throw `TypeError` for wrong types and `RangeError` for out-of-range values.",
    "Keep getters fast and side-effect free; use methods for expensive or async work.",
    "Use static factory methods (`fromJSON`, `of`, `create`) for alternative construction paths, and `#field in obj` for reliable brand checks.",
    "Program against behaviour (a `send` method) rather than concrete classes; this enables both subclass polymorphism and duck typing.",
    "Prefer composition and dependency injection over deep inheritance; keep hierarchies to one or two levels.",
  ],

  interview: [
    {
      question: "How do you create private state in JavaScript?",
      answer: "Two ways. Closures: variables in a factory function are only reachable by the functions it returns. Private class members: `#field`, `#method()` and `static #x`, enforced by the engine (accessing them outside the class body is a SyntaxError, on the wrong object a TypeError) and invisible to reflection. Underscore prefixes and TypeScript's `private` are conventions only.",
      level: "intermediate",
    },
    {
      question: "What is polymorphism and how does JavaScript implement it?",
      answer: "Polymorphism lets one piece of code work with different kinds of objects through a common interface, each object providing its own behaviour. JavaScript implements it through dynamic property lookup: subclasses override methods found earlier on the prototype chain, and duck typing lets unrelated objects participate simply by having a compatible method (iterables, thenables, streams).",
      level: "intermediate",
    },
    {
      question: "When would you use a static method?",
      answer: "When the behaviour belongs to the type rather than to one instance: alternative constructors (`User.fromJSON`), validation or parsing helpers, constants, and shared caches/registries. Inside a static method `this` is the class it was called on, so `new this()` supports subclass factories. Statics are not available on instances.",
      level: "beginner",
    },
    {
      question: "Why is composition often preferred over inheritance?",
      answer: "Inheritance couples a subclass to its parent's implementation (fragile base class problem) and forces a single hierarchy, which breaks down when behaviours vary independently (logging × retrying × caching leads to class explosion). Composition gives an object collaborators it delegates to, so each behaviour can be swapped, combined or mocked independently. Use inheritance for genuine is-a relationships with a stable base, like error types.",
      level: "advanced",
    },
    {
      question: "What is the difference between `#x in obj` and `obj instanceof C`?",
      answer: "`instanceof` checks whether `C.prototype` is on `obj`'s prototype chain, which can be changed with `Object.setPrototypeOf` and fails across realms. `#x in obj` checks whether `obj` actually has the private element installed by `C`'s constructor, which cannot be forged, and it does not throw for objects without it. It must be written inside the class body.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "eps-ex-bank-account",
      title: "An encapsulated bank account",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`class BankAccount\` with:

- a constructor \`(initial)\` storing the balance in a **\`#private\`** field,
- \`deposit(amount)\` and \`withdraw(amount)\` that throw a \`RangeError\` if \`amount <= 0\`, and \`withdraw\` also throws a \`RangeError\` if \`amount\` exceeds the balance,
- a read-only \`balance\` getter (no setter),
- \`static isAccount(value)\` returning \`true\` only for real \`BankAccount\` instances (use a brand check).`,
      requirements: ["Balance must be stored in a #private field", "Throw RangeError for invalid amounts and overdrafts", "balance is read-only", "isAccount uses #field in value"],
      input: "const a = new BankAccount(100); a.deposit(50); a.withdraw(30); a.balance",
      expectedOutput: "120",
      starter: `class BankAccount {
  constructor(initial) {
    this.balance = initial;
  }
  deposit(amount) {}
  withdraw(amount) {}
}
`,
      hints: [
        "Declare `#balance;` at the top of the class body and assign it in the constructor.",
        "A `get balance()` without a `set balance()` makes the property read-only.",
        "`static isAccount(value) { return typeof value === \"object\" && value !== null && #balance in value; }`",
      ],
      tests: [
        { description: "deposit and withdraw", call: "(() => { const a = new BankAccount(100); a.deposit(50); a.withdraw(30); return a.balance; })()", expected: 120 },
        { description: "overdraft throws RangeError", call: "(() => { const a = new BankAccount(10); try { a.withdraw(11); return 'no throw'; } catch (e) { return [e instanceof RangeError, a.balance]; } })()", expected: [true, 10] },
        { description: "non-positive deposit throws RangeError", call: "(() => { try { new BankAccount(0).deposit(0); return 'no throw'; } catch (e) { return e instanceof RangeError; } })()", expected: true },
        { description: "balance is not an own enumerable property", call: "Object.keys(new BankAccount(10))", expected: [] },
        { description: "balance cannot be assigned", call: "(() => { const a = new BankAccount(10); try { a.balance = 999; } catch {} return a.balance; })()", expected: 10, hidden: true },
        { description: "brand check rejects look-alikes", call: "[BankAccount.isAccount(new BankAccount(1)), BankAccount.isAccount({ balance: 1 })]", expected: [true, false], hidden: true },
      ],
      solution: `class BankAccount {
  #balance;

  constructor(initial) {
    this.#balance = initial;
  }

  deposit(amount) {
    if (amount <= 0) throw new RangeError("deposit must be positive");
    this.#balance += amount;
  }

  withdraw(amount) {
    if (amount <= 0) throw new RangeError("withdrawal must be positive");
    if (amount > this.#balance) throw new RangeError("insufficient funds");
    this.#balance -= amount;
  }

  get balance() {
    return this.#balance;
  }

  static isAccount(value) {
    return typeof value === "object" && value !== null && #balance in value;
  }
}`,
      explanation: "The only way to change `#balance` is through `deposit` and `withdraw`, which enforce the invariants, so no `BankAccount` can ever be overdrawn. The getter exposes the value read-only and lives on the prototype, so `Object.keys` is empty. The brand check works even for objects that happen to have a public `balance` property, which `instanceof`-free duck typing could not distinguish.",
    },
    {
      kind: "code",
      id: "eps-ex-shapes",
      title: "Polymorphic shapes",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write a base \`class Shape\` with a constructor \`(label)\` and an \`area()\` method that throws an \`Error\` (an "abstract" method). Write \`class Rect extends Shape\` (\`new Rect(w, h)\`, label \`"rect"\`) and \`class Circle extends Shape\` (\`new Circle(r)\`, label \`"circle"\`), each overriding \`area()\`. Finally write \`largest(shapes)\` that returns the \`label\` of the shape with the biggest area. \`largest\` must also accept plain objects that have \`label\` and \`area()\` (duck typing). Return \`null\` for an empty array.`,
      requirements: ["Shape#area throws", "Rect and Circle extend Shape and override area", "largest works with any object that has label and area()", "largest([]) returns null"],
      input: "largest([new Rect(2, 3), new Circle(2)])",
      expectedOutput: "'circle'",
      starter: `class Shape {}
class Rect {}
class Circle {}

function largest(shapes) {
  return null;
}
`,
      hints: [
        "Call `super(\"rect\")` / `super(\"circle\")` in the subclass constructors.",
        "Circle area is `Math.PI * r ** 2`.",
        "In `largest`, loop and keep the best shape so far, calling `shape.area()` on each.",
      ],
      tests: [
        { description: "rect area", call: "new Rect(2, 3).area()", expected: 6 },
        { description: "largest picks the circle", call: "largest([new Rect(2, 3), new Circle(2)])", expected: "circle" },
        { description: "base area throws", call: "(() => { try { new Shape('x').area(); return 'no throw'; } catch (e) { return e instanceof Error; } })()", expected: true },
        { description: "duck-typed objects are accepted", call: "largest([new Rect(1, 1), { label: 'custom', area: () => 50 }])", expected: "custom", hidden: true },
        { description: "empty input", call: "largest([])", expected: null, hidden: true },
        { description: "subclasses are Shapes", call: "[new Rect(1, 2) instanceof Shape, new Circle(1) instanceof Shape]", expected: [true, true], hidden: true },
      ],
      solution: `class Shape {
  constructor(label) {
    this.label = label;
  }
  area() {
    throw new Error(\`\${this.constructor.name} must implement area()\`);
  }
}

class Rect extends Shape {
  constructor(w, h) {
    super("rect");
    this.w = w;
    this.h = h;
  }
  area() {
    return this.w * this.h;
  }
}

class Circle extends Shape {
  constructor(r) {
    super("circle");
    this.r = r;
  }
  area() {
    return Math.PI * this.r ** 2;
  }
}

function largest(shapes) {
  let best = null;
  for (const shape of shapes) {
    if (best === null || shape.area() > best.area()) best = shape;
  }
  return best === null ? null : best.label;
}`,
      explanation: "`largest` only relies on the *interface* (`label` and `area()`), so it works with every subclass and with any duck-typed object. Each call to `shape.area()` is dispatched to the right implementation via the prototype chain. The throwing base method documents the contract and fails loudly if a subclass forgets to override it.",
    },
    {
      kind: "self-check",
      id: "eps-ex-composition",
      title: "Refactor an inheritance tower to composition",
      difficulty: "hard",
      language: "javascript",
      prompt: `A codebase has \`class Report\`, \`class PdfReport extends Report\`, \`class EmailedPdfReport extends PdfReport\`, \`class CsvReport extends Report\`, and now product wants emailed CSV reports and Slack-delivered PDFs. Redesign it using composition: describe (or write) a \`Report\` class that receives a **formatter** and a **delivery** collaborator, and show how the four combinations are created without new subclasses.`,
      requirements: ["No subclass per combination", "Formatters and deliveries are interchangeable", "Collaborators are injected through the constructor"],
      hints: ["What varies independently? Format and delivery channel.", "Each collaborator only needs one method, e.g. `format(data)` and `deliver(file)`."],
      checklist: [
        "Report receives `{ formatter, delivery }` in its constructor and stores them (ideally as #private fields)",
        "A `send(data)` method calls `formatter.format(data)` then `delivery.deliver(result)`",
        "Formatters (PdfFormatter, CsvFormatter) and deliveries (EmailDelivery, SlackDelivery) share only a method name, not a base class",
        "All four combinations are created with `new Report({ ... })`, no new subclasses",
        "You can explain how this makes unit testing easier (inject fakes)",
      ],
      solution: `class Report {
  #formatter;
  #delivery;
  constructor({ formatter, delivery }) {
    this.#formatter = formatter;
    this.#delivery = delivery;
  }
  async send(data) {
    const file = this.#formatter.format(data);
    return this.#delivery.deliver(file);
  }
}

const pdf = { format: (rows) => ({ type: "pdf", rows }) };
const csv = { format: (rows) => ({ type: "csv", body: rows.map((r) => r.join(",")).join("\\n") }) };
const email = (to) => ({ deliver: (file) => \`emailed \${file.type} to \${to}\` });
const slack = (channel) => ({ deliver: (file) => \`posted \${file.type} to \${channel}\` });

new Report({ formatter: pdf, delivery: email("cfo@example.com") });
new Report({ formatter: csv, delivery: email("ops@example.com") });
new Report({ formatter: pdf, delivery: slack("#finance") });
new Report({ formatter: csv, delivery: slack("#data") });`,
      explanation: "Format and delivery vary independently, so modelling them with inheritance needs one subclass per combination (N × M classes). Composition needs N formatters + M deliveries, and new channels are added without touching `Report`. Tests can pass a fake delivery that records calls instead of sending emails.",
    },
  ],

  quiz: [
    {
      id: "eps-q-private-syntax",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Reading `account.#balance` from code outside the `Account` class body returns `undefined`.",
      answer: false,
      explanation: "It is a SyntaxError: private names are resolved lexically when the code is parsed, so the whole script fails to run. Inside the class, accessing `#balance` on an object that lacks it throws a TypeError.",
    },
    {
      id: "eps-q-static-instance",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is logged?",
      code: { language: "javascript", code: `class User {\n  static create(name) { return new User(name); }\n  constructor(name) { this.name = name; }\n}\nconst u = User.create("ada");\nconsole.log(typeof User.create, typeof u.create);` },
      options: ["function function", "function undefined", "undefined function", "TypeError"],
      answer: 1,
      explanation: "Static methods are properties of the class (constructor function), not of `User.prototype`, so instances do not inherit them.",
    },
    {
      id: "eps-q-setter-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "What happens when `p.age = 30` runs?",
      code: { language: "javascript", code: `class Person {\n  get age() { return this.age; }\n  set age(v) {\n    if (v < 0) throw new RangeError("negative");\n    this.age = v;\n  }\n}\nconst p = new Person();\np.age = 30;` },
      options: [
        "The age is stored and can be read back",
        "RangeError: negative",
        "RangeError: Maximum call stack size exceeded",
        "Nothing: setters cannot store data",
      ],
      answer: 2,
      explanation: "`this.age = v` inside the setter invokes the same setter again, infinitely. Store the value in a separate field such as `#age`.",
    },
    {
      id: "eps-q-polymorphism",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "javascript", code: `class A {\n  hello() { return "A:" + this.who(); }\n  who() { return "a"; }\n}\nclass B extends A {\n  who() { return "b"; }\n}\nconsole.log(new B().hello());` },
      options: ["A:a", "A:b", "B:b", "TypeError"],
      answer: 1,
      optionNotes: ["`this` is the B instance, so `this.who` resolves to B's override.", null, "`hello` is inherited unchanged from A.", "Both methods exist."],
      explanation: "`hello` is found on `A.prototype`, but `this.who()` is looked up starting from the instance, so `B#who` wins. This dynamic dispatch is what makes template methods work.",
    },
    {
      id: "eps-q-brand",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements about `#private` class members are true? (Select all that apply)",
      options: [
        "They do not appear in `Object.keys`, `JSON.stringify` or `Reflect.ownKeys`",
        "A subclass can read its parent's `#fields` with `this.#field`",
        "A method can read `other.#field` on another instance of the same class",
        "`#field in obj` returns false instead of throwing when `obj` lacks the field",
        "TypeScript's `private` keyword compiles to `#private`",
      ],
      answers: [0, 2, 3],
      optionNotes: [null, "Private names are scoped to the declaring class body.", null, null, "TypeScript `private` is compile-time only and stays a public property at runtime."],
      explanation: "Private elements are invisible to reflection, accessible from anywhere inside the declaring class body (including on other instances), and checkable with `#x in obj`. They are not shared with subclasses.",
    },
    {
      id: "eps-q-composition",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A `Cache` class needs to log misses. A teammate proposes `class Cache extends Logger`. What is the better design?",
      options: [
        "Keep the inheritance; it is the simplest way to reuse `log`",
        "Pass a logger into `Cache`'s constructor and call `this.#logger.log(...)` (composition)",
        "Copy the `log` method into `Cache`",
        "Make `log` a static method of `Cache`",
      ],
      answer: 1,
      explanation: "A cache is not a logger. Injecting a logger keeps the classes independent, lets tests pass a fake logger, and allows swapping the logging implementation without touching `Cache`.",
    },
  ],

  recap: [
    "Encapsulation protects invariants: hide state with closures or `#private` members and expose a small API.",
    "`#private` members are engine-enforced: SyntaxError outside the class, TypeError on the wrong object, invisible to reflection; `#x in obj` is a safe brand check.",
    "Getters/setters give property syntax with computed values and validation; keep getters cheap and never assign to the accessor itself.",
    "Static members belong to the class (factories, helpers, constants, registries); static blocks run once at class definition.",
    "Polymorphism works through dynamic lookup: overrides on subclasses and duck typing on any object with the right method.",
    "Prefer composition and dependency injection over deep inheritance; use `extends` for true is-a relationships.",
  ],

  flashcards: [
    { id: "eps-fc-private", kind: "definition", front: "How are `#private` fields different from `_underscore` fields?", back: "`#private` is enforced by the engine (SyntaxError/TypeError) and invisible to reflection; `_name` is just a public property with a naming convention." },
    { id: "eps-fc-brand", kind: "syntax", front: "How do you check that an object was created by your class, without throwing?", back: "Inside the class: `#someField in obj` (ES2022 ergonomic brand check)." },
    { id: "eps-fc-static", kind: "concept", front: "Where do static members live, and what is `this` in a static method?", back: "On the constructor function itself. `this` is the class the method was called on (a subclass when called as `Sub.method()`)." },
    { id: "eps-fc-setter", kind: "mistake", front: "Why does `set x(v) { this.x = v; }` crash?", back: "The assignment calls the setter again: infinite recursion → RangeError. Store data in a separate field like `#x`." },
    { id: "eps-fc-poly", kind: "interview", front: "Two forms of polymorphism in JavaScript?", back: "Subtype polymorphism (subclass overrides found first on the prototype chain) and duck typing (any object with a compatible method)." },
  ],

  references: [
    { label: "MDN: Private elements", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_elements" },
    { label: "MDN: static", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/static" },
    { label: "MDN: Static initialization blocks", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Static_initialization_blocks" },
    { label: "MDN: get", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/get" },
    { label: "MDN: set", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/set" },
  ],
};

export default encapsulationPolymorphismStatics;
