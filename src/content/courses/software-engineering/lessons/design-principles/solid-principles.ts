import type { Lesson } from "@/types/content";

const solidPrinciples: Lesson = {
  slug: "solid-principles",
  title: "SOLID Principles, Coupling and Cohesion",
  level: "intermediate",
  minutes: 50,
  summary: "The five SOLID principles applied to JavaScript classes, plain objects and functions, plus the coupling and cohesion ideas underneath them and when applying them is overkill.",
  objectives: [
    "Explain each SOLID principle in one sentence and recognise violations in real code",
    "Apply SRP, OCP, LSP, ISP and DIP in JavaScript using classes, objects and functions",
    "Reason about coupling and cohesion and use them to judge a design",
    "Prefer composition over inheritance and explain why",
    "Decide when the principles add value and when they add needless indirection",
  ],
  keyConcepts: ["Single Responsibility", "Open/Closed", "Liskov Substitution", "Interface Segregation", "Dependency Inversion", "Coupling", "Cohesion", "Composition over inheritance", "Dependency injection"],

  what: `**SOLID** is an acronym coined by Michael Feathers for five object-oriented design principles collected by Robert C. Martin in the early 2000s:

- **S**ingle Responsibility Principle (SRP): a module should have one reason to change.
- **O**pen/Closed Principle (OCP): code should be open for extension but closed for modification.
- **L**iskov Substitution Principle (LSP): a subtype must be usable anywhere its base type is expected without surprising the caller.
- **I**nterface Segregation Principle (ISP): clients should not be forced to depend on methods they do not use.
- **D**ependency Inversion Principle (DIP): high-level policy should depend on abstractions, not on low-level details.

They were phrased for classes, but they apply equally to JavaScript modules, plain objects and functions. Underneath all five are two older ideas: **coupling** (how much one piece of code knows about another) and **cohesion** (how strongly the parts of one piece of code belong together).`,

  why: `Most of the cost of software is not writing it but **changing** it. A codebase where one feature change ripples through ten files, where a new payment provider means editing a 400-line \`switch\`, or where a unit test requires a real database is expensive and risky to change.

SOLID gives a shared vocabulary for spotting those problems in review ("this class has two reasons to change", "this function depends on the concrete Stripe client") and a set of moves to fix them. It is also a staple of interviews for mid-level and senior roles, because it shows whether a candidate thinks about maintainability rather than only about making code work today.`,

  how: `Each principle attacks a specific kind of change pain:

1. **SRP** splits code along **axes of change**: formatting a report and fetching its data change for different reasons (designers vs. database schema), so they live in different units.
2. **OCP** identifies a **variation point** (a payment method, a discount rule) and makes new variants pluggable (a lookup table, a strategy object, a plugin list) so adding one does not edit tested code.
3. **LSP** is a **behavioural contract**: a subtype may accept more and promise more, never less. It is checked by asking "would any caller of the base type be surprised?".
4. **ISP** keeps the **surface** each client depends on small, so a change to an unrelated method cannot break it.
5. **DIP** turns the dependency arrow around: business logic declares what it needs (a \`save(order)\` function), and the outer layer **injects** a concrete implementation (Postgres, in-memory, HTTP). This is what makes code testable with fakes (Module 4).

In JavaScript, "abstractions" are usually not \`interface\` declarations but **duck-typed shapes**: any object with a \`send(message)\` method is a notifier.`,

  subtopics: [
    {
      title: "Single Responsibility Principle (SRP)",
      body: `SRP is often misquoted as "a function should do one thing". Martin's actual phrasing is that a module should be **responsible to one actor**, i.e. have **one reason to change**. An \`Invoice\` class that calculates totals, renders HTML and writes to the database will be edited by the finance rules owner, the front-end team and the DBA, and every edit risks breaking the other two concerns.

The fix is to separate the reasons: a pure \`calculateTotals(invoice)\`, a \`renderInvoice(totals)\` and an \`invoiceRepository.save(invoice)\`. Each can be tested and changed alone. Signs of an SRP violation: a name with "And" or "Manager", unrelated imports at the top of the file, and tests that need lots of setup unrelated to what they check.`,
      code: {
        language: "javascript",
        code: `// Before: three reasons to change in one class
class Invoice {
  total() { /* tax rules */ }
  toHtml() { /* layout */ }
  save(db) { /* SQL */ }
}

// After: one reason to change each
const calculateTotal = (lines, taxRate) => { /* tax rules */ };
const renderInvoice = (invoice, total) => { /* layout */ };
const invoiceRepository = { save(invoice) { /* SQL */ } };`,
      },
    },
    {
      title: "Open/Closed Principle (OCP)",
      body: `"Open for extension, closed for modification" means that **adding a new variant should not require editing existing, tested code**. The classic violation is a growing \`switch\` or \`if/else\` chain over a type tag that appears in several places: every new case edits all of them.

In JavaScript, the cheapest OCP tool is a **lookup table of functions** (or strategy objects). New behaviour is added by registering a new entry. OCP is about the *likely* axes of change: you do not make everything pluggable, only the variation points you actually observe (a second payment provider arriving is a good signal).`,
      code: {
        language: "javascript",
        code: `const shippingRules = {
  standard: (kg) => 5 + kg * 1,
  express: (kg) => 15 + kg * 2,
};
// Extension without modifying shippingCost:
shippingRules.drone = (kg) => (kg <= 2 ? 25 : Infinity);

function shippingCost(method, kg) {
  const rule = shippingRules[method];
  if (!rule) throw new Error("Unknown method: " + method);
  return rule(kg);
}`,
      },
    },
    {
      title: "Liskov Substitution Principle (LSP)",
      body: `Barbara Liskov's principle (1987): if code works with a base type, it must keep working with any subtype. In practice a subtype must not:

- **strengthen preconditions** (reject inputs the base accepts),
- **weaken postconditions** (return less than the base promises),
- **throw new kinds of errors** callers do not expect, or break invariants.

The famous example is \`Square extends Rectangle\`: setting the width of a square also changes its height, so code that sets width 5 and height 4 and expects area 20 breaks. In JavaScript, LSP also applies to duck typing: if a function expects "something with \`read()\` returning a string", a \`ReadOnlyCache\` whose \`read()\` sometimes returns \`undefined\` is a substitution bug even though there is no \`extends\` anywhere.`,
    },
    {
      title: "Interface Segregation Principle (ISP)",
      body: `Clients should depend only on what they use. In statically typed languages this means many small interfaces instead of one fat one. In JavaScript it shows up as:

- functions that take a whole \`user\` object but only read \`user.email\` (pass the email, or destructure just what you need),
- "god" service objects passed everywhere so every module can reach every method,
- base classes that force subclasses to implement methods that throw \`"not supported"\` (a sign of both ISP and LSP violations).

Small surfaces mean fewer reasons for a client to break and much simpler test doubles: a fake with one method instead of twenty.`,
      code: {
        language: "javascript",
        code: `// Fat dependency: needs a full user service just to send one email
function sendWelcome(userService, id) { /* userService.find, .update, .delete ... */ }

// Segregated: depends only on what it uses
function sendWelcomeTo({ email, name }, mailer) {
  return mailer.send(email, "Welcome, " + name);
}`,
      },
    },
    {
      title: "Dependency Inversion Principle (DIP) and dependency injection",
      body: `DIP has two parts: high-level modules should not depend on low-level modules, both should depend on **abstractions**; and abstractions should not depend on details. Concretely, \`placeOrder\` (business policy) should not \`import\` the Postgres client; it should receive "something that can save an order".

**Dependency injection (DI)** is the technique that realises DIP: pass dependencies in (as constructor parameters, function arguments or a factory's options) instead of creating them inside. DI frameworks such as NestJS automate the wiring, but plain parameters are enough in most JavaScript code. The **composition root** (usually \`main.js\` or the server bootstrap) is the one place that knows every concrete implementation.`,
      code: {
        language: "javascript",
        code: `// High-level policy depends on an abstraction: { save(order) }
function createOrderService({ orderStore, clock }) {
  return {
    place(items) {
      const order = { items, placedAt: clock.now() };
      orderStore.save(order);
      return order;
    },
  };
}

// Composition root wires the details
// const service = createOrderService({ orderStore: postgresStore, clock: systemClock });`,
      },
    },
    {
      title: "Coupling, cohesion and composition over inheritance",
      body: `**Coupling** measures how much one module depends on another's internals. Kinds from worst to best: content coupling (reaching into private state), shared global state, control coupling (passing flags that change behaviour), data coupling (passing only the data needed). **Cohesion** measures how related the responsibilities inside a module are. The goal is **low coupling, high cohesion**: SRP raises cohesion, ISP and DIP lower coupling.

**Composition over inheritance** (from the 1994 *Design Patterns* book): inheritance couples a subclass to its parent's implementation, and deep hierarchies make LSP violations likely (the "fragile base class" problem). Composing small objects or functions (\`{ ...canFly, ...canSwim }\`, or passing collaborators in) gives reuse without that coupling. Use \`extends\` for genuine "is-a" relationships with stable base behaviour, such as custom \`Error\` subclasses.`,
    },
    {
      title: "When SOLID is overkill",
      body: `Every principle adds **indirection**: more files, more names, more jumping around. That cost is worth paying only where change actually happens. Warning signs of over-application:

- an interface or factory with exactly one implementation and no test that needs a second,
- a 20-line script split into eight classes,
- "speculative generality": plug-in points for variants nobody has asked for (violates YAGNI from Module 2).

A pragmatic rule: write the simple version first; apply OCP or DIP when the **second** variant appears or when a test needs a seam. Refactoring (Module 2) makes that late introduction cheap.`,
    },
  ],

  syntax: {
    body: "A compact template showing the principles together in idiomatic JavaScript: small focused units, a pluggable variation point and injected dependencies.",
    code: {
      language: "javascript",
      code: `// SRP: each function has one reason to change
const priceOf = (item) => item.unitPrice * item.qty;

// OCP: variation point as a registry
const discounts = { none: (t) => t, vip: (t) => t * 0.9 };

// DIP + ISP: the service receives only the small abstractions it needs
function createCheckout({ payments, receipts }) {
  return {
    async checkout(cart, discount = "none") {
      const subtotal = cart.reduce((sum, item) => sum + priceOf(item), 0);
      const total = discounts[discount](subtotal);
      await payments.charge(total);
      receipts.send(total);
      return total;
    },
  };
}`,
    },
  },

  examples: [
    {
      id: "srp-split",
      title: "SRP: separating calculation from presentation",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// One reason to change: tax and total rules
function calculateInvoice(lines, taxRate) {
  const subtotal = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
  const tax = Math.round(subtotal * taxRate * 100) / 100;
  return { subtotal, tax, total: subtotal + tax };
}

// One reason to change: how the invoice looks
function formatInvoice({ subtotal, tax, total }) {
  return [
    "Subtotal: " + subtotal.toFixed(2),
    "Tax:      " + tax.toFixed(2),
    "Total:    " + total.toFixed(2),
  ].join("\\n");
}

const totals = calculateInvoice(
  [{ price: 10, qty: 2 }, { price: 5.5, qty: 1 }],
  0.2
);
console.log(totals);
console.log(formatInvoice(totals));`,
      expectedOutput: `{ subtotal: 25.5, tax: 5.1, total: 30.6 }
Subtotal: 25.50
Tax:      5.10
Total:    30.60`,
      explanation: "The calculation is a pure function that returns data, so it can be unit tested without parsing strings, and the formatting can be swapped for HTML or JSON without touching the tax rules. When finance changes the rounding rule, only `calculateInvoice` changes.",
    },
    {
      id: "ocp-registry",
      title: "OCP: adding a notification channel without editing the sender",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const channels = new Map();

function registerChannel(name, sender) {
  channels.set(name, sender);
}

function notify(user, message) {
  return user.channels.map((name) => {
    const send = channels.get(name);
    return send ? send(user, message) : "skipped " + name;
  });
}

registerChannel("email", (u, m) => "email to " + u.email + ": " + m);
registerChannel("sms", (u, m) => "sms to " + u.phone + ": " + m);

const ada = { email: "ada@example.com", phone: "555-0100", channels: ["email", "push"] };
console.log(notify(ada, "Hi"));

// Extension: a new channel, notify() is untouched
registerChannel("push", (u, m) => "push: " + m);
console.log(notify(ada, "Hi"));`,
      expectedOutput: `[ 'email to ada@example.com: Hi', 'skipped push' ]
[ 'email to ada@example.com: Hi', 'push: Hi' ]`,
      explanation: "`notify` is closed for modification: it only knows the shape \"a function taking (user, message)\". New channels are added by registration, which can happen in a separate module or plugin. The cost is indirection: to find what `sms` does you must find where it was registered.",
    },
    {
      id: "lsp-violation",
      title: "LSP: a subclass that surprises its callers",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class Rectangle {
  constructor(w, h) { this.w = w; this.h = h; }
  setWidth(w) { this.w = w; }
  setHeight(h) { this.h = h; }
  area() { return this.w * this.h; }
}

class Square extends Rectangle {
  constructor(size) { super(size, size); }
  setWidth(w) { this.w = w; this.h = w; }   // keeps the square invariant...
  setHeight(h) { this.w = h; this.h = h; }  // ...but breaks Rectangle's contract
}

// Written against Rectangle: "setting width must not change height"
function stretch(rect) {
  rect.setWidth(5);
  rect.setHeight(4);
  return rect.area();
}

console.log(stretch(new Rectangle(1, 1)));
console.log(stretch(new Square(1)));

// A substitutable design: immutable shapes with a common area() contract
const rect = (w, h) => ({ kind: "rect", area: () => w * h });
const square = (s) => ({ kind: "square", area: () => s * s });
console.log([rect(5, 4), square(4)].map((s) => s.area()));`,
      expectedOutput: `20
16
[ 20, 16 ]`,
      explanation: "Mathematically a square *is* a rectangle, but behaviourally a mutable `Square` is not substitutable: `stretch` gets 16 instead of 20. LSP is about **behaviour**, not taxonomy. The fix is to drop the mutable setters from the shared contract: both shapes promise only `area()`, which each honours.",
    },
    {
      id: "dip-injection",
      title: "DIP: injecting storage and clock to make logic testable",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// High-level policy: knows nothing about databases or real time
function createSignupService({ users, clock, mailer }) {
  return {
    signup(email) {
      if (users.findByEmail(email)) return { ok: false, error: "taken" };
      const user = { email, createdAt: clock.now() };
      users.insert(user);
      mailer.send(email, "Welcome!");
      return { ok: true, user };
    },
  };
}

// Low-level details, swappable: here, in-memory versions
function createMemoryUsers() {
  const rows = [];
  return {
    findByEmail: (e) => rows.find((r) => r.email === e),
    insert: (u) => rows.push(u),
  };
}
const fixedClock = { now: () => "2026-01-01T00:00:00Z" };
const sent = [];
const fakeMailer = { send: (to, body) => sent.push(to + " <- " + body) };

// Composition root
const service = createSignupService({ users: createMemoryUsers(), clock: fixedClock, mailer: fakeMailer });

console.log(service.signup("ada@example.com"));
console.log(service.signup("ada@example.com"));
console.log(sent);`,
      expectedOutput: `{ ok: true, user: { email: 'ada@example.com', createdAt: '2026-01-01T00:00:00Z' } }
{ ok: false, error: 'taken' }
[ 'ada@example.com <- Welcome!' ]`,
      explanation: "`createSignupService` depends on three tiny abstractions (ISP) passed in from outside (DIP). In production the composition root passes a Postgres repository, the system clock and an SMTP mailer; in tests it passes these in-memory fakes, so the test is fast and deterministic. Module 4 builds on exactly this seam.",
    },
    {
      id: "composition-over-inheritance",
      title: "Real-world: composing capabilities instead of a class hierarchy",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Behaviours as small factories (high cohesion each)
const withLogging = (log) => ({
  logAction(action) { log.push(this.name + ": " + action); },
});
const withRetry = (attempts) => ({
  async withRetries(fn) {
    let lastError;
    for (let i = 1; i <= attempts; i++) {
      try { return await fn(i); } catch (e) { lastError = e; }
    }
    throw lastError;
  },
});

function createWorker(name, log) {
  return { name, ...withLogging(log), ...withRetry(3) };
}

const log = [];
const worker = createWorker("emailWorker", log);
const result = await worker.withRetries(async (attempt) => {
  worker.logAction("attempt " + attempt);
  if (attempt < 3) throw new Error("SMTP timeout");
  return "sent";
});
console.log(result);
console.log(log);`,
      expectedOutput: `sent
[ 'emailWorker: attempt 1', 'emailWorker: attempt 2', 'emailWorker: attempt 3' ]`,
      explanation: "With inheritance you would need `LoggingWorker extends Worker` and `RetryingLoggingWorker extends LoggingWorker`, and every combination creates a new class. Composition mixes capabilities as needed. Note that spread copies methods; `this` still works because they are called as `worker.logAction(...)`.",
    },
  ],

  internals: `### What the principles change in the dependency graph

Think of a program as a directed graph of "knows about" edges (imports, \`new\`, direct calls). The principles reshape that graph:

- **SRP** splits nodes that have edges to unrelated parts of the system, so each node has fewer, more related edges (higher cohesion).
- **DIP** reverses edges at a boundary: instead of \`orderService → postgresClient\`, both point to a shape (\`{ save }\`) owned by the high-level side. Source-code dependencies now point *inwards* toward business policy, while runtime calls still flow outwards. This is the foundation of the layered and hexagonal architectures in Module 6.
- **OCP** replaces a node that must be edited for every variant with a node that iterates over a registry; the edges to variants are created at registration time, not in the source of the dispatcher.

### How JavaScript resolves "abstractions"

JavaScript has no \`interface\` at runtime. Calling \`mailer.send()\` performs a property lookup on the object and its prototype chain; any object with a callable \`send\` works (structural or **duck typing**). TypeScript's \`interface\` adds compile-time checking of the same idea and is erased from the output. Injected dependencies are ordinary closure variables or instance fields, so DI costs one property lookup per call, which modern engines optimise with inline caches as long as the shape of the injected objects is stable.`,

  mistakes: [
    {
      title: "Reading SRP as \"one function, one line\"",
      explanation: "SRP is about reasons to change, not size. Splitting a cohesive 30-line function into ten 3-line functions that always change together scatters one responsibility across many places and lowers cohesion.",
    },
    {
      title: "Subclasses that throw \"not supported\"",
      explanation: "A subclass that overrides a method to throw breaks every caller that relied on the base contract (LSP) and signals the base type is too fat (ISP). Split the capability into a separate, smaller abstraction.",
      wrong: {
        language: "javascript",
        code: `class Bird { fly() { return "flying"; } }
class Penguin extends Bird {
  fly() { throw new Error("Penguins cannot fly"); }
}
[new Bird(), new Penguin()].forEach((b) => b.fly()); // throws`,
      },
      right: {
        language: "javascript",
        code: `const bird = (name) => ({ name });
const canFly = { fly() { return this.name + " flying"; } };
const sparrow = { ...bird("sparrow"), ...canFly };
const penguin = bird("penguin");
const flyers = [sparrow]; // penguin is never asked to fly`,
      },
    },
    {
      title: "Creating dependencies inside business logic",
      explanation: "`new PostgresClient()` or a direct `fetch` inside a service hard-wires the detail, so tests need a real database or network and a provider change means editing policy code. Inject the dependency instead.",
      wrong: {
        language: "javascript",
        code: `function placeOrder(items) {
  const db = new PostgresClient(process.env.DATABASE_URL);
  return db.insert("orders", { items, at: Date.now() });
}`,
      },
      right: {
        language: "javascript",
        code: `function createPlaceOrder({ orders, clock }) {
  return (items) => orders.insert({ items, at: clock.now() });
}`,
      },
    },
    {
      title: "Speculative abstractions",
      explanation: "An `IUserRepositoryFactoryProvider` with one implementation adds files and indirection for no benefit. Introduce an abstraction when a second implementation or a test seam actually needs it.",
    },
  ],

  bestPractices: [
    "Split code by reasons to change (actors, layers), not by line count.",
    "Introduce a variation point (registry, strategy) when the second variant appears, not before.",
    "Keep injected dependencies small and named for what the caller needs (`orderStore.save`), not for the technology (`postgres`).",
    "Wire concrete implementations in one composition root at the edge of the application.",
    "Prefer composition and plain functions; reserve `extends` for stable is-a relationships such as custom `Error` classes.",
    "When reviewing, ask: \"what would I have to edit to add another X?\" If the answer is many files, look for an OCP or SRP problem.",
  ],

  interview: [
    {
      question: "Explain the Liskov Substitution Principle with an example.",
      answer: "If code works with a base type, it must work with any subtype without knowing the difference. A subtype may not demand more from callers or promise less. The `Square extends Rectangle` example breaks it: setting a square's width also sets its height, so code that sets width 5 and height 4 expecting area 20 gets 16. The fix is a design where shapes share only operations every shape can honour, such as `area()`.",
      level: "intermediate",
    },
    {
      question: "What is the difference between dependency inversion and dependency injection?",
      answer: "Dependency inversion is a design *principle*: high-level policy and low-level details should both depend on abstractions, so source dependencies point toward the policy. Dependency injection is a *technique* for achieving it: dependencies are passed in (constructor, parameters, a DI container like NestJS) instead of being created inside. You can inject without inverting (injecting a concrete class) and the principle is what gives injection its value.",
      level: "intermediate",
    },
    {
      question: "How do coupling and cohesion relate to SOLID?",
      answer: "They are the underlying goals. SRP increases cohesion by grouping code that changes together. ISP and DIP reduce coupling by shrinking and abstracting what modules know about each other. OCP reduces the coupling between a dispatcher and its variants. Low coupling plus high cohesion means a change stays local.",
      level: "advanced",
    },
    {
      question: "When would you not apply SOLID?",
      answer: "In short-lived scripts, prototypes, or code with a single stable implementation where indirection costs more than it saves. Abstractions should be introduced when a real second variant or a testing seam appears; refactoring makes adding them later cheap. Over-application leads to speculative generality and hard-to-navigate code.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "ocp-discounts",
      title: "Make discounts open for extension",
      difficulty: "easy",
      language: "javascript",
      prompt: `The starter's \`applyDiscount(total, code)\` uses an \`if/else\` chain. Rewrite it around a \`discounts\` registry object so new codes can be added without editing \`applyDiscount\`.

- \`"NONE"\` returns the total unchanged.
- \`"TEN"\` takes 10% off.
- \`"FLAT5"\` takes 5 off but never goes below 0.
- Unknown codes throw \`Error("Unknown discount: <code>")\`.
- Export a \`registerDiscount(code, fn)\` that adds a new rule.

Round results to 2 decimals (\`Math.round(x * 100) / 100\`).`,
      requirements: ["Use an object or Map as the registry", "applyDiscount must not mention specific codes", "registerDiscount adds rules at runtime"],
      input: `registerDiscount("HALF", (t) => t / 2); applyDiscount(30, "HALF")`,
      expectedOutput: "15",
      starter: `function applyDiscount(total, code) {
  if (code === "NONE") return total;
  else if (code === "TEN") return total * 0.9;
  else throw new Error("Unknown discount: " + code);
}

function registerDiscount(code, fn) {}
`,
      hints: [
        "Create `const discounts = { NONE: ..., TEN: ..., FLAT5: ... }` with one function per code.",
        "`applyDiscount` looks up `discounts[code]`, throws if missing, otherwise calls it and rounds.",
        "`registerDiscount` is a one-liner: `discounts[code] = fn`.",
      ],
      tests: [
        { description: "NONE", call: `applyDiscount(50, "NONE")`, expected: 50 },
        { description: "TEN", call: `applyDiscount(19.99, "TEN")`, expected: 17.99 },
        { description: "FLAT5 floors at 0", call: `[applyDiscount(12, "FLAT5"), applyDiscount(3, "FLAT5")]`, expected: [7, 0] },
        { description: "unknown throws", call: `(() => { try { applyDiscount(1, "X"); return "no error"; } catch (e) { return e.message; } })()`, expected: "Unknown discount: X" },
        { description: "registered rule works", call: `(registerDiscount("HALF", (t) => t / 2), applyDiscount(30, "HALF"))`, expected: 15, hidden: true },
      ],
      solution: `const discounts = {
  NONE: (t) => t,
  TEN: (t) => t * 0.9,
  FLAT5: (t) => Math.max(0, t - 5),
};

function registerDiscount(code, fn) {
  discounts[code] = fn;
}

function applyDiscount(total, code) {
  const rule = discounts[code];
  if (!rule) throw new Error("Unknown discount: " + code);
  return Math.round(rule(total) * 100) / 100;
}`,
      explanation: "The variation point (which discount) is now data. `applyDiscount` is closed for modification: its only job is lookup, validation and rounding. In a real app you might use a `Map` or `Object.hasOwn` to avoid accidentally matching inherited keys such as `toString`.",
    },
    {
      kind: "code",
      id: "dip-report",
      title: "Invert the dependencies of a report generator",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`createReportService({ source, formatter })\` returning an object with \`build(minAmount)\`.

- \`source.loadSales()\` returns an array of \`{ region, amount }\`.
- \`build\` keeps sales with \`amount >= minAmount\`, sums the amount per region, sorts regions alphabetically, and returns \`formatter.format(rows)\` where \`rows\` is an array of \`{ region, total }\`.
- The service must not know how data is loaded or formatted.`,
      requirements: ["No hard-coded data or formatting inside the service", "Group and sum per region", "Sort regions alphabetically"],
      input: `createReportService({ source: { loadSales: () => [{ region: "EU", amount: 5 }, { region: "EU", amount: 7 }] }, formatter: { format: (r) => r } }).build(0)`,
      expectedOutput: `[ { region: 'EU', total: 12 } ]`,
      starter: `function createReportService({ source, formatter }) {
  return {
    build(minAmount) {
      return [];
    },
  };
}
`,
      hints: [
        "Filter first, then accumulate totals in an object or Map keyed by region.",
        "Turn the totals into `[{ region, total }]` with `Object.entries(...).map(...)` and sort with `localeCompare`.",
        "Finally `return formatter.format(rows)`.",
      ],
      tests: [
        {
          description: "groups and sorts",
          call: `createReportService({ source: { loadSales: () => [{ region: "US", amount: 10 }, { region: "EU", amount: 5 }, { region: "US", amount: 1 }] }, formatter: { format: (r) => r } }).build(0)`,
          expected: [{ region: "EU", total: 5 }, { region: "US", total: 11 }],
        },
        {
          description: "applies minAmount",
          call: `createReportService({ source: { loadSales: () => [{ region: "US", amount: 10 }, { region: "EU", amount: 5 }, { region: "US", amount: 1 }] }, formatter: { format: (r) => r } }).build(5)`,
          expected: [{ region: "EU", total: 5 }, { region: "US", total: 10 }],
        },
        {
          description: "uses the injected formatter",
          call: `createReportService({ source: { loadSales: () => [{ region: "APAC", amount: 3 }] }, formatter: { format: (rows) => rows.map((r) => r.region + "=" + r.total).join(";") } }).build(0)`,
          expected: "APAC=3",
        },
        {
          description: "empty source",
          call: `createReportService({ source: { loadSales: () => [] }, formatter: { format: (r) => r.length } }).build(0)`,
          expected: 0,
          hidden: true,
        },
      ],
      solution: `function createReportService({ source, formatter }) {
  return {
    build(minAmount) {
      const totals = {};
      for (const sale of source.loadSales()) {
        if (sale.amount < minAmount) continue;
        totals[sale.region] = (totals[sale.region] ?? 0) + sale.amount;
      }
      const rows = Object.entries(totals)
        .map(([region, total]) => ({ region, total }))
        .sort((a, b) => a.region.localeCompare(b.region));
      return formatter.format(rows);
    },
  };
}`,
      explanation: "The service owns the policy (filter, group, sort) and depends only on two tiny abstractions. Production wiring could pass a SQL-backed source and a CSV formatter; tests pass inline objects. That is DIP with constructor-style injection through a factory function.",
    },
    {
      kind: "self-check",
      id: "identify-violations",
      title: "Name the violated principles",
      difficulty: "medium",
      language: "javascript",
      prompt: `Review this code. For each numbered comment, name the SOLID principle that is violated and describe a fix in one or two sentences.

\`\`\`js
class UserManager {                         // (1)
  createUser(data) { /* validate, insert SQL, send email, write audit log */ }
  exportCsv() { /* ... */ }
}

function notify(user, type) {              // (2)
  if (type === "email") { /* ... */ }
  else if (type === "sms") { /* ... */ }
}

class ReadOnlyFile extends File {          // (3)
  write() { throw new Error("read only"); }
}

function sendReceipt(orderService, id) {   // (4) only calls orderService.getTotal(id)
  /* ... */
}

function chargeCard(amount) {             // (5)
  const stripe = new StripeClient(SECRET_KEY);
  return stripe.charge(amount);
}
\`\`\``,
      requirements: ["Name one principle per numbered item", "Give a concrete fix for each"],
      hints: ["Look for multiple reasons to change, growing conditionals, overridden methods that throw, fat parameters and `new` inside logic.", "Each item maps to a different principle."],
      checklist: [
        "(1) SRP: split validation, persistence, email, audit and export into separate units",
        "(2) OCP: replace the if/else chain with a registry of channel senders",
        "(3) LSP (and ISP): a File subtype that cannot write breaks callers; separate readable and writable abstractions",
        "(4) ISP: pass only what is needed, e.g. a `getTotal` function or the total itself",
        "(5) DIP: inject a payment gateway abstraction instead of constructing StripeClient inside",
      ],
      solution: `(1) SRP – UserManager changes for validation rules, schema, email copy, audit and CSV layout. Split into validateUser, userRepository.insert, welcomeMailer.send, auditLog.record and a separate exporter.
(2) OCP – every new channel edits notify(). Use const senders = { email, sms } and senders[type](user).
(3) LSP – code that writes to any File breaks with ReadOnlyFile. Model ReadableFile and WritableFile separately (also ISP).
(4) ISP – sendReceipt depends on the whole orderService. Pass getTotal or the total value.
(5) DIP – chargeCard hard-codes Stripe and a secret. Accept a gateway: createChargeCard({ gateway }) => (amount) => gateway.charge(amount).`,
      explanation: "Being able to name the principle quickly is useful in code review because it points to the fix. Notice how several violations co-occur: fat base types (ISP) tend to produce subtypes that cannot honour them (LSP).",
    },
  ],

  quiz: [
    {
      id: "q-srp-meaning",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "According to Robert C. Martin, what does the Single Responsibility Principle mean?",
      options: ["A function should have at most one line", "A module should have one reason to change", "A class should have exactly one method", "Each file should export one thing"],
      answer: 1,
      optionNotes: ["Size is not the criterion.", null, "Method count is not the criterion; cohesive classes have many methods.", "A file-level convention, unrelated to SRP."],
      explanation: "SRP is about axes of change: one actor or concern driving changes to the module.",
    },
    {
      id: "q-lsp-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: {
        language: "javascript",
        code: `class Stack { constructor() { this.items = []; } push(x) { this.items.push(x); return this.items.length; } }
class CappedStack extends Stack { push(x) { if (this.items.length >= 1) return -1; return super.push(x); } }
const fill = (s) => [s.push("a"), s.push("b")];
console.log(fill(new Stack()), fill(new CappedStack()));`,
      },
      options: ["[ 1, 2 ] [ 1, 2 ]", "[ 1, 2 ] [ 1, -1 ]", "[ 1, 2 ] [ -1, -1 ]", "It throws"],
      answer: 1,
      explanation: "`CappedStack` silently refuses the second push and returns `-1`, a value no `Stack` caller expects: a postcondition was weakened, which is an LSP violation.",
    },
    {
      id: "q-dip-scenario",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Unit tests for `OrderService` are slow because each one connects to PostgreSQL. Which principle, applied, fixes this most directly?",
      options: ["Open/Closed", "Liskov Substitution", "Dependency Inversion", "Interface Segregation"],
      answer: 2,
      explanation: "Depend on an abstraction (`orderStore`) injected from outside; tests pass an in-memory fake while production passes the Postgres implementation.",
    },
    {
      id: "q-ocp-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Every time a new file format is supported, developers edit `export()`, `preview()` and `validate()`, each containing `switch (format)`. What is the design problem?",
      options: ["An LSP violation", "An OCP violation: the variation point is spread across switches", "Too much cohesion", "A missing singleton"],
      answer: 1,
      explanation: "Adding a variant modifies existing code in several places. Gathering each format's behaviour into one object per format (registered in a map) makes adding a format a single addition.",
    },
    {
      id: "q-composition",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "\"Composition over inheritance\" means inheritance should never be used.",
      answer: false,
      explanation: "It is a default preference. Inheritance remains appropriate for genuine, stable is-a relationships such as `class ValidationError extends Error`.",
    },
    {
      id: "q-coupling-multi",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which changes reduce coupling between modules? (Select all that apply)",
      options: ["Passing only `user.email` instead of the whole `user` object", "Reading another module's private `_cache` field directly", "Injecting a `{ save }` abstraction instead of importing a database client", "Sharing a mutable global config object that both modules write to"],
      answers: [0, 2],
      explanation: "Passing less data (data coupling) and depending on small abstractions reduce coupling. Reaching into internals (content coupling) and shared mutable globals increase it.",
    },
  ],

  recap: [
    "SRP: one reason to change per module; split along actors and concerns, not line counts.",
    "OCP: make observed variation points pluggable (registries, strategies) so new variants do not edit tested code.",
    "LSP: subtypes must honour the base contract; it is about behaviour, not taxonomy.",
    "ISP: depend on small surfaces; fat dependencies cause needless breakage and heavy test doubles.",
    "DIP: business policy depends on abstractions; concrete details are injected at the composition root.",
    "The goal behind all five is low coupling and high cohesion; apply them where change actually happens.",
  ],

  flashcards: [
    { id: "fc-solid", kind: "definition", front: "SOLID stands for?", back: "Single Responsibility, Open/Closed, Liskov Substitution, Interface Segregation, Dependency Inversion." },
    { id: "fc-lsp", kind: "concept", front: "LSP in one sentence", back: "Any subtype must be usable wherever its base type is expected without surprising the caller: no stronger preconditions, no weaker postconditions." },
    { id: "fc-dip-di", kind: "interview", front: "Dependency inversion vs dependency injection", back: "Inversion is the principle (policy depends on abstractions); injection is the technique (pass dependencies in) that implements it." },
    { id: "fc-coupling-cohesion", kind: "concept", front: "Target for coupling and cohesion", back: "Low coupling between modules, high cohesion within each module." },
    { id: "fc-throw-override", kind: "mistake", front: "Subclass overrides a method to throw \"not supported\". Which principles are broken?", back: "LSP (callers of the base break) and usually ISP (the base type is too fat)." },
  ],

  references: [
    { label: "Robert C. Martin: The Single Responsibility Principle", url: "https://blog.cleancoder.com/uncle-bob/2014/05/08/SingleReponsibilityPrinciple.html" },
    { label: "Martin Fowler: Inversion of Control Containers and the Dependency Injection pattern", url: "https://martinfowler.com/articles/injection.html" },
    { label: "MDN: Inheritance and the prototype chain", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Inheritance_and_the_prototype_chain" },
    { label: "patterns.dev: Design patterns in JavaScript", url: "https://www.patterns.dev/" },
  ],
};

export default solidPrinciples;
