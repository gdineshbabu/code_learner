import type { Lesson } from "@/types/content";

const creationalAndStructuralPatterns: Lesson = {
  slug: "creational-and-structural-patterns",
  title: "Creational and Structural Patterns in JavaScript",
  level: "intermediate",
  minutes: 55,
  summary: "Factory, builder and singleton for creating objects; adapter, decorator, facade and proxy for composing them, written the idiomatic JavaScript way with functions, closures, modules and Proxy.",
  objectives: [
    "Explain what a design pattern is and how the Gang of Four categories are organised",
    "Implement factories, builders and module-level singletons, and know the testing downsides of singletons",
    "Wrap incompatible APIs with adapters and simplify subsystems with facades",
    "Add behaviour without modifying code using decorators (higher-order functions) and proxies",
    "Recognise which patterns JavaScript makes unnecessary or trivial",
  ],
  keyConcepts: ["Design pattern", "Factory function", "Builder", "Singleton", "ES module caching", "Adapter", "Decorator", "Higher-order function", "Facade", "Proxy"],

  what: `A **design pattern** is a named, reusable solution to a problem that keeps recurring in software design. The term was popularised by the 1994 book *Design Patterns* by Gamma, Helm, Johnson and Vlissides (the "Gang of Four", GoF), which catalogued 23 patterns in three groups:

- **Creational** patterns control *how objects are created*: Factory Method, Abstract Factory, Builder, Prototype, Singleton.
- **Structural** patterns control *how objects are composed*: Adapter, Bridge, Composite, Decorator, Facade, Flyweight, Proxy.
- **Behavioral** patterns control *how objects collaborate*: Strategy, Observer, Command, State, Iterator, Chain of Responsibility and others (next lesson).

A pattern is not a library you import; it is a **shape of code** plus a **name** that lets a team say "wrap it in an adapter" and be understood instantly.`,

  why: `Real systems constantly hit the same problems: an object needs ten optional settings, a third-party SDK has a different shape from the rest of your code, you want caching or logging around a function without editing it, or a subsystem with six classes should be usable through one call. Without shared solutions, each developer invents a slightly different one, and the codebase becomes inconsistent.

Patterns also matter because many of them are **already built into the tools you use**: ES modules behave as singletons, Express and Koa middleware are chains of responsibility, React higher-order components were decorators, Vue 3 reactivity and MobX are built on \`Proxy\`, and Prisma's client is a facade over a query engine. Knowing the patterns makes those tools far less magical.`,

  how: `The GoF book targeted C++ and Smalltalk, where functions were not first-class values. In JavaScript several patterns collapse into simpler forms:

- **Factory** → a plain function that returns an object (closures give private state).
- **Singleton** → an ES module: the module is evaluated **once** and every \`import\` gets the same exported instance.
- **Decorator** → a **higher-order function** that takes a function and returns a wrapped one.
- **Proxy** → the built-in \`Proxy\` object, which intercepts property access, assignment, calls and more via *traps*.
- **Builder** → often replaced by an options object with defaults (\`{ timeout = 5000, ...rest }\`), but still useful for step-by-step construction with validation.

The intent of each pattern (why you would use it) stays the same; only the mechanics get lighter.`,

  subtopics: [
    {
      title: "Factory and factory functions",
      body: `A **factory** centralises object creation so callers do not use \`new\` with a concrete class. The GoF *Factory Method* lets subclasses decide which class to instantiate; in JavaScript a **factory function** (\`createUser(data)\`) is the everyday form. Benefits:

- **Choosing the implementation** at runtime (\`createStorage("memory" | "s3")\`), keeping callers ignorant of concrete types (DIP from the previous lesson).
- **Encapsulation** via closures: variables inside the factory are truly private without \`#private\` fields.
- **Validation and defaults** in one place.

Factories do not need \`this\` or \`new\`, so methods can be passed as callbacks safely. The trade-off: each object gets its own copies of methods (higher memory use than prototype methods for millions of instances), and \`instanceof\` does not work.`,
      code: {
        language: "javascript",
        code: `function createCounter(start = 0) {
  let count = start;               // private: only the closures can see it
  return {
    increment: () => ++count,
    value: () => count,
  };
}

function createStorage(kind) {
  if (kind === "memory") return createMemoryStorage();
  if (kind === "s3") return createS3Storage();
  throw new Error("Unknown storage: " + kind);
}`,
      },
    },
    {
      title: "Builder",
      body: `A **builder** constructs a complex object step by step and validates it once at the end with \`build()\`. It fits when an object has many optional parts, parts that depend on each other, or must be immutable after construction (an HTTP request, an SQL query, an email). Fluent builders return \`this\` from each step so calls chain.

Query builders such as Knex and Drizzle, and test-data builders (\`aUser().withRole("admin").build()\`) are the most common real-world uses. For a simple object with a few optional fields, an **options object with defaults** is simpler and should be preferred.`,
      code: {
        language: "javascript",
        code: `const request = new RequestBuilder("https://api.example.com")
  .path("/users")
  .query({ page: 2 })
  .header("Accept", "application/json")
  .timeout(3000)
  .build(); // validates and returns a frozen object`,
      },
    },
    {
      title: "Singleton and why ES modules already are one",
      body: `A **singleton** guarantees one instance of something and global access to it (a config object, a connection pool, a logger). In class-based languages it requires a private constructor and a static \`getInstance()\`.

In JavaScript, an **ES module is evaluated once per module graph**: the loader caches the module record by its resolved URL/path, so every \`import { db } from "./db.js"\` receives the same \`db\`. That makes \`export const pool = createPool(config)\` the idiomatic singleton.

The downsides are real: a singleton is **hidden global state**. Tests that import it share state between cases, it cannot easily be replaced with a fake, and initialisation order becomes implicit. Prefer creating the instance once at the composition root and **injecting** it; if you keep a module singleton, export a factory too so tests can create isolated instances. Note that duplicated package versions in \`node_modules\` or different resolved paths produce **two** "singletons".`,
      code: {
        language: "javascript",
        code: `// logger.js – evaluated once, shared by every importer
export function createLogger(prefix) {
  return { info: (msg) => console.log(prefix + " " + msg) };
}
export const logger = createLogger("[app]");

// a.js and b.js both do: import { logger } from "./logger.js";
// → the same object. Tests can call createLogger() for an isolated instance.`,
      },
    },
    {
      title: "Adapter",
      body: `An **adapter** converts the interface of one object into the interface the rest of your code expects. You meet it whenever you integrate a third-party SDK, migrate between libraries, or normalise several providers (Stripe vs. PayPal, S3 vs. local disk) behind one shape.

Adapters are the concrete implementations behind the abstractions of DIP: your domain defines \`{ charge(amountCents) }\`, and \`createStripeAdapter(stripeClient)\` translates that into Stripe's call and error format. This isolates vendor-specific code in one file, so swapping vendors or upgrading an SDK touches only the adapter. In hexagonal architecture (Module 6) these are literally called *adapters*.`,
    },
    {
      title: "Decorator and higher-order functions",
      body: `A **decorator** wraps an object or function to add behaviour (logging, caching, retries, timing, authorisation) while keeping the same interface, so callers cannot tell the difference. Decorators stack: \`withRetry(withLogging(fetchUser))\`.

In JavaScript the natural decorator is a **higher-order function**: \`const memoized = memoize(fn)\`. Object decorators wrap each method and delegate. This follows OCP (new behaviour without editing \`fn\`) and SRP (caching logic lives in one reusable place).

Do not confuse this with the **TC39 decorators** syntax (\`@logged\` on class members), which reached Stage 3 and is supported by TypeScript 5.0+ and Babel. It is a language feature for applying the same idea declaratively; NestJS uses the older TypeScript *experimental* decorators for metadata.`,
      code: {
        language: "javascript",
        code: `function withTiming(fn, report) {
  return function (...args) {
    const start = performance.now();
    try {
      return fn.apply(this, args);
    } finally {
      report(fn.name, performance.now() - start);
    }
  };
}`,
      },
    },
    {
      title: "Facade",
      body: `A **facade** provides a simple, high-level interface to a complex subsystem. Instead of every caller coordinating inventory, payment, shipping and email services in the right order, a \`checkout(cart)\` facade does it. Callers depend on one small surface (ISP) and the orchestration logic lives in one place.

A facade does not hide the subsystem completely; advanced callers can still use the parts. The risk is that a facade grows into a **god object** that does everything; keep it thin (coordination only, no business rules of its own) and split it when it serves unrelated clients.`,
    },
    {
      title: "Proxy (the pattern and the JavaScript built-in)",
      body: `A **proxy** stands in for another object and controls access to it: lazy loading (virtual proxy), access control (protection proxy), remote calls (remote proxy), or change tracking. Unlike a decorator, the intent is to *control access*, not to add features, though the code looks similar.

ES2015 added a built-in \`Proxy\`: \`new Proxy(target, handler)\` where the handler defines **traps** such as \`get\`, \`set\`, \`has\`, \`deleteProperty\` and \`apply\`. Each operation on the proxy calls the trap, which may forward to the target with the matching \`Reflect\` method. Vue 3's reactivity, Immer's drafts and MobX observables use it. Proxies add overhead to every property access, so avoid them on hot paths.`,
      code: {
        language: "javascript",
        code: `const readonly = (obj) =>
  new Proxy(obj, {
    set(target, key) {
      throw new TypeError("Cannot set " + String(key) + ": object is read-only");
    },
    get: (target, key, receiver) => Reflect.get(target, key, receiver),
  });`,
      },
    },
  ],

  syntax: {
    body: "The idiomatic JavaScript shape of each pattern from this lesson.",
    code: {
      language: "javascript",
      code: `// Factory function
const createUser = ({ name, role = "member" }) => ({ name, role });

// Module singleton
export const config = Object.freeze({ port: 3000 });

// Adapter: translate a foreign API into ours
const createPaymentAdapter = (vendor) => ({
  charge: (cents) => vendor.createCharge({ amount: cents, currency: "usd" }),
});

// Decorator: same signature, extra behaviour
const withLogging = (fn) => (...args) => {
  console.log("calling", fn.name);
  return fn(...args);
};

// Facade: one call over a subsystem
const placeOrder = async (cart) => {
  await inventory.reserve(cart);
  await payments.charge(cart.total);
  await mailer.sendConfirmation(cart);
};

// Proxy: intercept operations
const tracked = new Proxy({}, { set: (t, k, v) => Reflect.set(t, k, v) });`,
    },
  },

  examples: [
    {
      id: "factory-closures",
      title: "Factory function with private state",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function createBankAccount(owner, initial = 0) {
  let balance = initial;              // private, not a property
  const history = [];

  function record(type, amount) {
    history.push(type + " " + amount);
  }

  return {
    owner,
    deposit(amount) {
      if (amount <= 0) throw new Error("Deposit must be positive");
      balance += amount;
      record("deposit", amount);
      return balance;
    },
    withdraw(amount) {
      if (amount > balance) throw new Error("Insufficient funds");
      balance -= amount;
      record("withdraw", amount);
      return balance;
    },
    statement: () => [...history],
    get balance() { return balance; },
  };
}

const acct = createBankAccount("Ada", 100);
acct.deposit(50);
acct.withdraw(30);
try { acct.withdraw(500); } catch (e) { console.log(e.message); }
console.log(acct.balance, acct.statement());
console.log("balance" in acct, Object.keys(acct));`,
      expectedOutput: `Insufficient funds
120 [ 'deposit 50', 'withdraw 30' ]
true [ 'owner', 'deposit', 'withdraw', 'statement', 'balance' ]`,
      explanation: "`balance` and `history` live in the factory's closure, so the only way to change them is through the methods, which enforce the rules. The getter exposes the balance read-only: there is no setter, so assigning `acct.balance = 1e6` is ignored in sloppy mode and throws a TypeError in strict mode (ES modules and classes are always strict). `statement()` returns a copy so callers cannot mutate the history.",
    },
    {
      id: "builder-email",
      title: "Builder with validation at build time",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class EmailBuilder {
  #to = [];
  #subject = "";
  #body = "";
  #attachments = [];

  to(address) { this.#to.push(address); return this; }
  subject(text) { this.#subject = text; return this; }
  body(text) { this.#body = text; return this; }
  attach(name) { this.#attachments.push(name); return this; }

  build() {
    if (this.#to.length === 0) throw new Error("At least one recipient required");
    if (!this.#subject) throw new Error("Subject required");
    return Object.freeze({
      to: [...this.#to],
      subject: this.#subject,
      body: this.#body,
      attachments: [...this.#attachments],
    });
  }
}

const email = new EmailBuilder()
  .to("ada@example.com")
  .to("grace@example.com")
  .subject("Release notes")
  .attach("notes.pdf")
  .build();
console.log(email);
console.log(Object.isFrozen(email));

try {
  new EmailBuilder().subject("No recipients").build();
} catch (e) {
  console.log(e.message);
}`,
      expectedOutput: `{ to: [ 'ada@example.com', 'grace@example.com' ], subject: 'Release notes', body: '', attachments: [ 'notes.pdf' ] }
true
At least one recipient required`,
      explanation: "Each step returns `this`, enabling chaining. Invariants (\"needs a recipient\") are checked once in `build()`, and the result is frozen, so no half-built or later-mutated email can exist. Private `#fields` keep the builder's state out of reach.",
    },
    {
      id: "adapter-payments",
      title: "Adapter: two payment vendors behind one interface",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Two "SDKs" with different shapes (simulated)
const vendorA = {
  createCharge: ({ amount, currency }) => ({ id: "a_1", status: "succeeded", amount, currency }),
};
const vendorB = {
  pay: (amountInDollars) => ({ ok: true, ref: "B-77", total: amountInDollars }),
};

// Our domain interface: charge(cents) -> { id, cents }
const adaptA = (sdk) => ({
  charge(cents) {
    const r = sdk.createCharge({ amount: cents, currency: "usd" });
    if (r.status !== "succeeded") throw new Error("Payment failed");
    return { id: r.id, cents: r.amount };
  },
});
const adaptB = (sdk) => ({
  charge(cents) {
    const r = sdk.pay(cents / 100);
    if (!r.ok) throw new Error("Payment failed");
    return { id: r.ref, cents: Math.round(r.total * 100) };
  },
});

function checkout(gateway, cents) {
  const receipt = gateway.charge(cents);
  return "paid " + receipt.cents + " via " + receipt.id;
}

console.log(checkout(adaptA(vendorA), 1999));
console.log(checkout(adaptB(vendorB), 1999));`,
      expectedOutput: `paid 1999 via a_1
paid 1999 via B-77`,
      explanation: "`checkout` speaks only the domain interface. Each adapter translates units (cents vs dollars), field names and error conventions. Switching vendors means writing one new adapter; the rest of the code never changes. Note the `Math.round` when converting back: floating-point dollars must not leak into the domain.",
    },
    {
      id: "decorator-memoize-retry",
      title: "Stacking decorators: memoize and retry",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function memoize(fn) {
  const cache = new Map();
  return async function memoized(key) {
    if (cache.has(key)) return cache.get(key);
    const promise = fn(key);
    cache.set(key, promise);                 // cache the promise: concurrent calls share it
    promise.catch(() => cache.delete(key));  // do not cache failures
    return promise;
  };
}

function withRetry(fn, attempts) {
  return async function retried(...args) {
    for (let i = 1; ; i++) {
      try { return await fn(...args); }
      catch (e) { if (i >= attempts) throw e; }
    }
  };
}

let calls = 0;
async function fetchPrice(sku) {
  calls++;
  if (calls === 1) throw new Error("network blip");
  return { sku, price: 42 };
}

const getPrice = memoize(withRetry(fetchPrice, 3));

const [a, b] = await Promise.all([getPrice("X1"), getPrice("X1")]);
const c = await getPrice("X1");
console.log(a, a === b, b === c);
console.log("underlying calls:", calls);`,
      expectedOutput: `{ sku: 'X1', price: 42 } true true
underlying calls: 2`,
      explanation: "`fetchPrice` knows nothing about caching or retries. `withRetry` turns the first failure into a second attempt (2 calls total), and `memoize` caches the **promise**, so the two concurrent calls and the later call all share one result instead of triggering duplicate requests. Each decorator keeps the same call signature, so they compose in any order, though the order matters: memoizing outside the retry caches only the final outcome.",
    },
    {
      id: "proxy-validation",
      title: "Real-world: a validating, change-tracking Proxy",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function createModel(initial, schema) {
  const dirty = new Set();
  const proxy = new Proxy({ ...initial }, {
    set(target, key, value, receiver) {
      const check = schema[key];
      if (!check) throw new TypeError("Unknown field: " + String(key));
      if (!check(value)) throw new TypeError("Invalid value for " + String(key));
      if (target[key] !== value) dirty.add(key);
      return Reflect.set(target, key, value, receiver);
    },
    deleteProperty(target, key) {
      throw new TypeError("Cannot delete " + String(key));
    },
  });
  return { data: proxy, changes: () => [...dirty] };
}

const user = createModel(
  { name: "Ada", age: 36 },
  { name: (v) => typeof v === "string" && v.length > 0, age: Number.isInteger }
);

user.data.age = 37;
user.data.name = "Ada";            // same value: not dirty
for (const attempt of [() => (user.data.age = "old"), () => (user.data.email = "x")]) {
  try { attempt(); } catch (e) { console.log(e.message); }
}
console.log(user.data, user.changes());`,
      expectedOutput: `Invalid value for age
Unknown field: email
{ name: 'Ada', age: 37 } [ 'age' ]`,
      explanation: "Every assignment goes through the `set` trap, which validates against a schema and records which fields changed, so an ORM could issue `UPDATE ... SET age = 37` only. `Reflect.set` performs the default behaviour after the checks. Logging the proxy shows the target's data. This is the same mechanism that powers Vue 3 reactivity and Immer drafts.",
    },
  ],

  internals: `### Why ES modules are singletons

When the runtime loads \`import { logger } from "./logger.js"\`, it resolves the specifier to an absolute URL or path and looks it up in the **module map**. The first time, it fetches, parses, links and **evaluates** the module once, storing the resulting module record. Every later import of the same resolved specifier gets the same record and therefore the same live bindings. CommonJS (\`require\`) does the same with \`require.cache\` keyed by filename. Two different resolved paths (for example two copies of a package in \`node_modules\`) create two instances, which is a classic source of "singleton" bugs such as two React copies.

### How Proxy traps work

Every object operation in the spec is defined by an internal method: \`[[Get]]\`, \`[[Set]]\`, \`[[HasProperty]]\`, \`[[Delete]]\`, \`[[Call]]\` and so on. A \`Proxy\` is an exotic object whose internal methods look up the matching trap on its handler (\`get\`, \`set\`, \`has\`, \`deleteProperty\`, \`apply\`) and call it; if no trap exists, the operation is forwarded to the target. The engine also enforces **invariants**: for example a \`get\` trap cannot report a different value for a non-configurable, non-writable property of the target. \`Reflect\` exposes the default internal methods as functions, which is why traps typically end with \`Reflect.set(...)\`. Because traps defeat many engine optimisations (inline caches assume ordinary objects), proxies are slower than plain property access.

### Closures as private state

A factory's local variables live in a function **environment record** that stays alive as long as any returned method references it. This is why factory objects have truly private state, and also why each instance carries its own method closures in memory.`,

  mistakes: [
    {
      title: "Using a module singleton for mutable state in tests",
      explanation: "Tests that import a module-level instance share it across cases, so one test's data leaks into the next and order starts to matter. Export a factory and create fresh instances per test, or inject the instance.",
      wrong: {
        language: "javascript",
        code: `// cart.js
export const cart = { items: [] };
// test A adds an item; test B expects an empty cart and fails`,
      },
      right: {
        language: "javascript",
        code: `// cart.js
export const createCart = () => ({ items: [] });
// each test: const cart = createCart();`,
      },
    },
    {
      title: "A decorator that changes the interface",
      explanation: "A decorator must keep the wrapped function's contract. Forgetting to `return` the result, dropping `this`, or turning a sync function into an async one breaks callers.",
      wrong: {
        language: "javascript",
        code: `const withLog = (fn) => (...args) => {
  console.log("call", args);
  fn(...args); // result lost: callers now get undefined
};`,
      },
      right: {
        language: "javascript",
        code: `const withLog = (fn) => function (...args) {
  console.log("call", args);
  return fn.apply(this, args); // keep result and this
};`,
      },
    },
    {
      title: "Builders for trivial objects",
      explanation: "A builder for an object with three optional fields is ceremony. Use a function with a destructured options object and defaults: `createClient({ timeout = 5000, retries = 2 } = {})`.",
    },
    {
      title: "Leaking vendor types through an adapter",
      explanation: "An adapter that returns the vendor's raw response (or throws the vendor's error classes) defeats its purpose: callers start depending on vendor details again. Map results and errors to your own types inside the adapter.",
    },
  ],

  bestPractices: [
    "Reach for the simplest JavaScript form first: functions, closures, modules and options objects.",
    "Create shared instances (pools, clients) once at the composition root and inject them; if you export a module singleton, also export its factory for tests.",
    "Keep all vendor-specific code inside adapters and translate errors into your own error types.",
    "Write decorators that preserve the signature, return value and `this` of the wrapped function.",
    "Keep facades thin: coordination only, no business rules of their own.",
    "Use `Proxy` for cross-cutting framework-level behaviour, not for ordinary validation in hot paths.",
  ],

  interview: [
    {
      question: "How do you implement a singleton in JavaScript, and what are its drawbacks?",
      answer: "Export the instance from an ES module: modules are evaluated once and cached in the module map, so every importer gets the same object. Drawbacks: it is hidden global state, it makes tests share state and hard to fake, it hides dependencies from function signatures, and duplicated module copies (different resolved paths) silently create two instances. Prefer creating it once at the composition root and injecting it.",
      level: "intermediate",
    },
    {
      question: "What is the difference between the adapter, decorator, facade and proxy patterns?",
      answer: "All wrap something, but with different intent. An adapter **changes the interface** to match what clients expect. A decorator **keeps the interface** and adds behaviour. A facade **provides a simpler interface** over several objects. A proxy **keeps the interface** and controls access (lazy loading, permissions, remote calls, tracking).",
      level: "intermediate",
    },
    {
      question: "Why are factory functions popular in JavaScript compared to classes?",
      answer: "They give true privacy through closures, need no `new` or `this` (so methods can be passed as callbacks safely), can return different implementations, and compose easily by spreading capabilities. Classes are better when you create very many instances (methods are shared on the prototype), need `instanceof`, or want `#private` fields with prototype methods.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "memoize-decorator",
      title: "Write a memoize decorator",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`memoize(fn)\` that returns a function with the same behaviour as \`fn\` (one argument) but caches results by argument, so repeated calls with the same argument do not call \`fn\` again.

The returned function must also expose \`.cacheSize()\` returning the number of cached entries.`,
      requirements: ["Same return value as fn", "fn is called at most once per distinct argument", "Cache `undefined` results too", "Expose cacheSize()"],
      input: `const sq = memoize((n) => n * n); sq(3); sq(3); sq.cacheSize()`,
      expectedOutput: "1",
      starter: `function memoize(fn) {
  const wrapped = (arg) => fn(arg);
  wrapped.cacheSize = () => 0;
  return wrapped;
}
`,
      hints: [
        "Use a `Map` so any value (objects, numbers, strings) can be a key.",
        "Check with `cache.has(arg)` rather than `cache.get(arg) !== undefined`, so cached `undefined` results count.",
      ],
      tests: [
        { description: "returns correct values", call: `(() => { const sq = memoize((n) => n * n); return [sq(3), sq(4), sq(3)]; })()`, expected: [9, 16, 9] },
        { description: "calls fn once per argument", call: `(() => { let calls = 0; const f = memoize((n) => { calls++; return n + 1; }); f(1); f(1); f(2); f(1); return calls; })()`, expected: 2 },
        { description: "cacheSize", call: `(() => { const f = memoize((s) => s.length); f("a"); f("bb"); f("a"); return f.cacheSize(); })()`, expected: 2 },
        { description: "caches undefined", call: `(() => { let calls = 0; const f = memoize(() => { calls++; return undefined; }); f("x"); f("x"); return calls; })()`, expected: 1, hidden: true },
      ],
      solution: `function memoize(fn) {
  const cache = new Map();
  const wrapped = (arg) => {
    if (cache.has(arg)) return cache.get(arg);
    const result = fn(arg);
    cache.set(arg, result);
    return result;
  };
  wrapped.cacheSize = () => cache.size;
  return wrapped;
}`,
      explanation: "This is the decorator pattern as a higher-order function: same signature, added behaviour, wrapped function untouched. In production add a size limit (LRU) or TTL, otherwise the cache grows forever, and only memoize pure functions.",
    },
    {
      kind: "code",
      id: "query-builder",
      title: "Build a small SQL query builder",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`select(...columns)\` returning a builder with chainable \`from(table)\`, \`where(condition)\` (may be called several times, combined with \`AND\`), \`orderBy(column, dir = "ASC")\`, \`limit(n)\` and a final \`build()\` returning the SQL string.

Rules:
- No columns means \`*\`.
- \`build()\` throws \`Error("from() is required")\` if no table was set.
- Clause order is always SELECT, FROM, WHERE, ORDER BY, LIMIT regardless of call order.`,
      requirements: ["Chainable methods return the builder", "Multiple where() calls joined with AND", "Validate in build()", "Fixed clause order"],
      input: `select("id", "name").from("users").where("age > 18").where("active").orderBy("name").limit(10).build()`,
      expectedOutput: "SELECT id, name FROM users WHERE age > 18 AND active ORDER BY name ASC LIMIT 10",
      starter: `function select(...columns) {
  return {
    from(table) { return this; },
    where(condition) { return this; },
    orderBy(column, dir = "ASC") { return this; },
    limit(n) { return this; },
    build() { return ""; },
  };
}
`,
      hints: [
        "Store state in closure variables: `let table; const conditions = []; let order; let max;`.",
        "Each method updates its variable and returns the builder object (`return this` works because they are called as methods).",
        "In `build()`, push the parts into an array in the fixed order and `join(\" \")`.",
      ],
      tests: [
        { description: "select all", call: `select().from("orders").build()`, expected: "SELECT * FROM orders" },
        { description: "full query", call: `select("id", "name").from("users").where("age > 18").where("active").orderBy("name").limit(10).build()`, expected: "SELECT id, name FROM users WHERE age > 18 AND active ORDER BY name ASC LIMIT 10" },
        { description: "order independent", call: `select("id").limit(5).orderBy("id", "DESC").from("t").build()`, expected: "SELECT id FROM t ORDER BY id DESC LIMIT 5" },
        { description: "missing from", call: `(() => { try { select("id").build(); return "no error"; } catch (e) { return e.message; } })()`, expected: "from() is required" },
      ],
      solution: `function select(...columns) {
  let table;
  const conditions = [];
  let order;
  let max;
  return {
    from(t) { table = t; return this; },
    where(condition) { conditions.push(condition); return this; },
    orderBy(column, dir = "ASC") { order = column + " " + dir; return this; },
    limit(n) { max = n; return this; },
    build() {
      if (!table) throw new Error("from() is required");
      const parts = ["SELECT " + (columns.length ? columns.join(", ") : "*"), "FROM " + table];
      if (conditions.length) parts.push("WHERE " + conditions.join(" AND "));
      if (order) parts.push("ORDER BY " + order);
      if (max !== undefined) parts.push("LIMIT " + max);
      return parts.join(" ");
    },
  };
}`,
      explanation: "The builder separates *collecting* parts (in any order) from *assembling and validating* them in `build()`. Real query builders (Knex, Drizzle) also collect parameter values separately and emit placeholders (`$1`) so user input is never concatenated into SQL; never pass raw user input into a string-building builder like this one.",
    },
    {
      kind: "self-check",
      id: "choose-pattern",
      title: "Pick the pattern",
      difficulty: "medium",
      language: "text",
      prompt: `For each scenario, name the most fitting pattern (factory, builder, singleton, adapter, decorator, facade or proxy) and justify it in one sentence.

1. Your app must send SMS through Twilio today and maybe Vonage next quarter; both SDKs have different method names and error formats.
2. You want to log the duration of 30 existing service functions without editing them.
3. A video-processing subsystem has 7 classes that must be called in a strict order; most callers just want "convert this file to MP4".
4. Test files need users with sensible defaults but sometimes override one or two fields, including nested address data.
5. Large report objects should only be loaded from the database when a property is first read.
6. You need to create either a \`MemoryCache\` or a \`RedisCache\` depending on an environment variable.`,
      requirements: ["One pattern per scenario", "A one-sentence justification each"],
      hints: ["Ask whether the interface changes (adapter), stays the same with extra behaviour (decorator) or stays the same with controlled access (proxy).", "Construction problems map to factory or builder."],
      checklist: [
        "1 → Adapter (normalise each SDK behind one `sendSms` interface)",
        "2 → Decorator (higher-order `withTiming(fn)` wrapper)",
        "3 → Facade (`convertToMp4(file)` coordinates the subsystem)",
        "4 → Builder (test-data builder with defaults and overrides)",
        "5 → Proxy (virtual/lazy-loading proxy, e.g. a `get` trap)",
        "6 → Factory (choose the implementation at creation time)",
      ],
      solution: `1. Adapter – each vendor adapter implements { send(to, text) } and maps errors.
2. Decorator – const timed = withTiming(fn) keeps the signature and adds timing.
3. Facade – one convertToMp4(file) hides the ordering of the 7 classes.
4. Builder – aUser().withEmail("x@y.z").inCity("Oslo").build() with defaults.
5. Proxy – a lazy proxy loads the data on first property access.
6. Factory – createCache(process.env.CACHE_KIND) returns the right implementation.`,
      explanation: "Choosing a pattern is mostly about **intent**: is the problem creation, interface mismatch, added behaviour, simplification or access control? Several solutions can work; the point is picking the one whose name communicates the intent to your team.",
    },
  ],

  quiz: [
    {
      id: "q-gof-categories",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which of these are **structural** patterns in the GoF catalogue? (Select all that apply)",
      options: ["Adapter", "Builder", "Decorator", "Observer", "Facade"],
      answers: [0, 2, 4],
      explanation: "Adapter, Decorator and Facade (plus Bridge, Composite, Flyweight, Proxy) are structural. Builder is creational; Observer is behavioral.",
    },
    {
      id: "q-module-singleton",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Two files that both `import { pool } from \"./db.js\"` (same resolved path) receive the same `pool` object.",
      answer: true,
      explanation: "ES modules are evaluated once per module graph and cached by resolved specifier, so all importers share the same exported bindings.",
    },
    {
      id: "q-decorator-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: {
        language: "javascript",
        code: `const twice = (fn) => (x) => fn(fn(x));
const inc = (x) => x + 1;
const plusFour = twice(twice(inc));
console.log(plusFour(0));`,
      },
      options: ["2", "3", "4", "8"],
      answer: 2,
      explanation: "`twice(inc)` adds 2; wrapping that again with `twice` applies it twice, adding 4. Decorators compose.",
    },
    {
      id: "q-adapter-vs-facade",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You wrap a single third-party geocoding SDK so it returns `{ lat, lng }` instead of the vendor's `{ coordinates: [lng, lat] }`. Which pattern is this?",
      options: ["Facade", "Adapter", "Proxy", "Builder"],
      answer: 1,
      optionNotes: ["A facade simplifies several collaborating parts; here you convert one interface.", null, "A proxy keeps the same interface.", "Builder is about constructing objects."],
      explanation: "Converting one interface into the shape your code expects is the adapter pattern.",
    },
    {
      id: "q-proxy-bug",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "This proxy is meant to log writes, but afterwards `obj.count` is still `undefined`. Why?",
      code: {
        language: "javascript",
        code: `const obj = new Proxy({}, {
  set(target, key, value) {
    console.log("set", key, value);
  },
});
obj.count = 1;`,
      },
      options: ["Proxies cannot intercept assignment", "The trap never forwards the write to the target (it should call Reflect.set)", "`key` must be converted to a string", "Logging inside a trap is not allowed"],
      answer: 1,
      explanation: "A trap replaces the default behaviour. Without `return Reflect.set(target, key, value)` the property is never stored, and returning a falsy value also makes the assignment throw in strict mode.",
    },
  ],

  recap: [
    "Patterns are named solutions grouped into creational, structural and behavioral families.",
    "Factory functions centralise creation and give closure-based privacy; builders construct complex objects step by step and validate once.",
    "ES modules are the idiomatic singleton, but singletons are hidden global state: prefer injecting a single instance.",
    "Adapter changes an interface, decorator adds behaviour behind the same interface, facade simplifies a subsystem, proxy controls access.",
    "JavaScript's first-class functions, closures and `Proxy` make most of these patterns small.",
  ],

  flashcards: [
    { id: "fc-gof", kind: "definition", front: "The three GoF pattern categories", back: "Creational (how objects are created), structural (how they are composed), behavioral (how they collaborate)." },
    { id: "fc-singleton-js", kind: "concept", front: "Idiomatic singleton in JavaScript", back: "Export an instance from an ES module; it is evaluated once and cached in the module map." },
    { id: "fc-wrappers", kind: "interview", front: "Adapter vs decorator vs proxy", back: "Adapter changes the interface; decorator keeps it and adds behaviour; proxy keeps it and controls access." },
    { id: "fc-proxy-syntax", kind: "syntax", front: "Intercept property writes", back: "`new Proxy(target, { set(t, k, v, r) { /* ... */ return Reflect.set(t, k, v, r); } })`" },
    { id: "fc-decorator-mistake", kind: "mistake", front: "Decorator returns `undefined` for every call", back: "The wrapper forgot to `return fn.apply(this, args)`." },
  ],

  references: [
    { label: "MDN: Proxy", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy" },
    { label: "MDN: JavaScript modules", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules" },
    { label: "Refactoring.Guru: Design patterns catalogue", url: "https://refactoring.guru/design-patterns/catalog" },
    { label: "patterns.dev: Singleton, Factory and Proxy patterns", url: "https://www.patterns.dev/vanilla/singleton-pattern" },
  ],
};

export default creationalAndStructuralPatterns;
