import type { Lesson } from "@/types/content";

const codeSmells: Lesson = {
  slug: "code-smells",
  title: "Code Smells, DRY, KISS and YAGNI",
  level: "beginner",
  minutes: 45,
  summary: "Recognise the common symptoms of hard-to-change code (duplication, long functions, magic numbers, primitive obsession, feature envy, shotgun surgery, shared mutable state) and the principles that prevent them.",
  objectives: [
    "Identify the most common code smells and explain the risk each one creates",
    "Apply DRY correctly, including the rule of three and the danger of the wrong abstraction",
    "Use KISS and YAGNI to avoid speculative complexity",
    "Replace magic numbers and primitive obsession with named constants and small value objects",
    "Explain why shared mutable state causes bugs and how to avoid it",
  ],
  keyConcepts: ["Code smell", "DRY", "Rule of three", "Wrong abstraction", "KISS", "YAGNI", "Magic numbers", "Primitive obsession", "Feature envy", "Shotgun surgery", "Dead code", "Shared mutable state"],

  what: `A **code smell** is a surface symptom in the code that *usually* indicates a deeper design problem. The term was popularised by Kent Beck and Martin Fowler in the book *Refactoring*. A smell is not a bug: the code may work perfectly today. It is a hint that the code will be **hard to understand or change** tomorrow.

Alongside the smells, three short principles guide everyday decisions:

- **DRY** (Don't Repeat Yourself): every piece of *knowledge* should have one authoritative representation.
- **KISS** (Keep It Simple): prefer the simplest solution that works and that others can understand.
- **YAGNI** (You Aren't Gonna Need It): do not build features or flexibility until there is a real need.`,

  why: `Most software cost is in maintenance, not in the first version. Smells are the places where that cost accumulates: a business rule copied into five files must be fixed five times (and someone will miss one), a magic number \`0.2\` can mean a tax rate in one place and a discount in another, and a global mutable object can be changed by any module at any time.

Learning to *name* smells gives teams a shared vocabulary for code reviews ("this is feature envy, the method belongs on \`Order\`") and tells you which refactoring to apply (next lesson). Learning DRY, KISS and YAGNI keeps you from overreacting: removing every bit of duplication or adding layers "for flexibility" creates smells of its own.`,

  how: `Each smell points at a specific kind of **change friction**:

1. **Duplication**: one change must be made in many places.
2. **Long function / long parameter list**: too many things to understand at once.
3. **Magic numbers and primitive obsession**: meaning and validation rules are scattered instead of living in one named place.
4. **Feature envy**: a function uses another object's data more than its own, so behaviour lives far from the data it depends on.
5. **Shotgun surgery**: one conceptual change touches many unrelated files.
6. **Dead code**: code nobody calls still has to be read, compiled and maintained.
7. **Shared mutable state**: any code can change data that other code depends on, so behaviour depends on call order.

The usual cure is to move knowledge to **one place** that has a **name**: a constant, a function, a small object, or a module.`,

  subtopics: [
    {
      title: "Duplication, DRY and the rule of three",
      body: `DRY is about **knowledge**, not text. Two lines that look the same but represent different rules (a 30-day refund window and a 30-day trial) are *not* duplication: merging them couples unrelated rules, and changing one would break the other. Two lines that look different but encode the same rule (\`price * 1.2\` here, \`price + price * 0.2\` there) *are* duplication.

The **rule of three** is a practical heuristic: the first time, just write it; the second time, notice the duplication; the third time, extract an abstraction. By then you know what actually varies.

Sandi Metz's warning: **"duplication is far cheaper than the wrong abstraction."** A premature shared helper that grows boolean parameters for every new caller (\`formatUser(user, true, false, "short")\`) is worse than three simple copies. If an abstraction no longer fits, inline it back and re-extract.`,
      code: {
        language: "javascript",
        code: `// Same knowledge repeated: the VAT rate lives in three places
const cartTotal = subtotal * 1.2;
const invoiceTotal = net + net * 0.2;
const quote = amount * 1.20;

// One authoritative representation
const VAT_RATE = 0.2;
const withVat = (amount) => amount * (1 + VAT_RATE);`,
      },
    },
    {
      title: "KISS and YAGNI",
      body: `**KISS**: the simplest design that meets today's requirements is easier to read, test and change. Clever one-liners, deep inheritance trees and generic frameworks for a single use case all add cost.

**YAGNI** (from Extreme Programming): do not add a plugin system, configuration options or a database abstraction "because we might need it". Speculative generality has real costs: it must be written, tested, documented and understood by every reader, and the future need usually turns out different from what was guessed.

YAGNI does *not* mean ignoring obvious needs or skipping quality: tests, input validation, security and clean structure are not speculative features. It means not building **capabilities** before they are needed, while keeping the code easy to extend when they are.`,
    },
    {
      title: "Long function and long parameter list",
      body: `A function that scrolls off the screen usually mixes several responsibilities, has many local variables and several levels of nesting. Symptoms: comments separating "sections", variables reused for different purposes, and difficulty naming the function.

A long parameter list (\`createInvoice(customerId, name, street, city, zip, country, currency, dueDays)\`) is hard to call correctly. Usually some parameters travel together (a "data clump": street, city, zip, country) and want to become an object (\`address\`). Cures: **Extract Function**, **Introduce Parameter Object**, **Preserve Whole Object** (pass \`customer\` instead of five of its fields).`,
    },
    {
      title: "Magic numbers and primitive obsession",
      body: `A **magic number** (or magic string) is a literal whose meaning is not obvious: \`if (status === 3)\`, \`setTimeout(fn, 900000)\`, \`role === "adm"\`. Replace it with a named constant or an enum-like frozen object.

**Primitive obsession** is representing domain concepts with raw strings and numbers: money as a float, an email as any string, a date range as two loose numbers. Validation and formatting rules then get repeated wherever the primitive is used. A small **value object** (or at least a factory function that validates) puts those rules in one place.`,
      code: {
        language: "javascript",
        code: `// Magic values
if (order.status === 3 && Date.now() - order.paidAt > 1209600000) refund(order);

// Named
const OrderStatus = Object.freeze({ PENDING: 1, PAID: 2, SHIPPED: 3 });
const REFUND_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;
if (order.status === OrderStatus.SHIPPED && Date.now() - order.paidAt > REFUND_WINDOW_MS) refund(order);`,
      },
    },
    {
      title: "Feature envy and shotgun surgery",
      body: `**Feature envy**: a function that reaches into another object for most of its data (\`order.items\`, \`order.discount\`, \`order.customer.tier\`) "envies" that object. The logic probably belongs *with the data*, for example as a method or module function next to \`Order\`. Keeping behaviour close to data means changes to the data shape stay local.

**Shotgun surgery** is the opposite symptom at system scale: one conceptual change (add a new currency, rename a field, add a user role) requires small edits in many files. It means one piece of knowledge has been scattered. Gather it into one module.

Its sibling **divergent change** is one module that changes for many unrelated reasons (formatting, database access and pricing rules in one file). That violates the Single Responsibility Principle, covered in Module 3.`,
    },
    {
      title: "Dead code and speculative generality",
      body: `**Dead code** includes unused functions, unreachable branches, unused parameters, feature flags that have been at 100% for a year, and commented-out blocks. It costs reading time, shows up in searches, and can be accidentally revived. Delete it: Git keeps the history. Tools help: ESLint \`no-unused-vars\` and \`no-unreachable\`, TypeScript \`noUnusedLocals\`, bundlers' tree shaking, and tools like *knip* that find unused exports and dependencies.

**Speculative generality** is the YAGNI smell: abstract base classes with one subclass, parameters that are always passed the same value, hooks nobody uses.`,
    },
    {
      title: "Shared mutable state",
      body: `When several parts of a program read and write the same object (a global \`config\`, a module-level cache, an array passed around and mutated), the result of any function depends on *who touched the data before*. Bugs appear only in certain call orders and are hard to reproduce.

Remedies:

- Prefer **pure functions** that take inputs and return new values.
- Create **copies** instead of mutating arguments (\`[...arr].sort()\` or \`arr.toSorted()\` since ES2023, spread for objects, \`structuredClone\` for deep copies).
- Freeze shared constants with \`Object.freeze\` (shallow).
- Encapsulate necessary state behind a small API (a module or class with methods), so all changes go through one place.`,
      code: {
        language: "javascript",
        code: `const scores = [30, 10, 20];

// Mutates the caller's array: anyone else holding scores sees it reordered
const top = scores.sort((a, b) => b - a)[0];

// Non-mutating alternatives
const sortedCopy = scores.toSorted((a, b) => b - a); // ES2023
const best = Math.max(...scores);`,
      },
    },
  ],

  syntax: {
    body: "Smell-free building blocks you will use constantly: named constants, frozen lookup objects, parameter objects and non-mutating updates.",
    code: {
      language: "javascript",
      code: `const MAX_RETRIES = 3;                                  // named constant
const Role = Object.freeze({ ADMIN: "admin", MEMBER: "member" }); // closed set

function createInvoice({ customer, address, currency = "USD", dueDays = 30 }) { // parameter object
  return { customer, address, currency, dueDays };
}

const updated = { ...user, email: "new@example.com" };  // copy, do not mutate
const sorted = prices.toSorted((a, b) => a - b);       // ES2023 non-mutating sort`,
    },
  },

  examples: [
    {
      id: "dry-knowledge",
      title: "Removing duplicated knowledge",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Before: the free-shipping rule is copied in two places (and has drifted!)
function cartBanner(total) {
  return total >= 50 ? "Free shipping!" : "Add more for free shipping";
}
function checkoutShipping(total) {
  return total > 50 ? 0 : 4.99; // > vs >= : the copies disagree at exactly 50
}
console.log(cartBanner(50), "/", checkoutShipping(50));

// After: one authoritative rule
const FREE_SHIPPING_THRESHOLD = 50;
const qualifiesForFreeShipping = (total) => total >= FREE_SHIPPING_THRESHOLD;

const banner = (total) => (qualifiesForFreeShipping(total) ? "Free shipping!" : "Add more for free shipping");
const shipping = (total) => (qualifiesForFreeShipping(total) ? 0 : 4.99);
console.log(banner(50), "/", shipping(50));`,
      expectedOutput: `Free shipping! / 4.99
Free shipping! / 0`,
      explanation: "Duplicated knowledge drifts: the two copies disagreed for a total of exactly 50, so customers were promised free shipping and then charged. With a single named rule, the banner and checkout cannot disagree.",
    },
    {
      id: "primitive-obsession-money",
      title: "Primitive obsession: money as a float vs a small value object",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Primitive: floats accumulate binary rounding errors
let floatTotal = 0;
for (let i = 0; i < 3; i++) floatTotal += 0.1;
console.log(floatTotal);

// Value object: integer cents + currency, rules in one place
function money(cents, currency) {
  if (!Number.isInteger(cents)) throw new Error("cents must be an integer");
  return Object.freeze({ cents, currency });
}
function add(a, b) {
  if (a.currency !== b.currency) throw new Error("currency mismatch");
  return money(a.cents + b.cents, a.currency);
}
function format(m) {
  return (m.cents / 100).toFixed(2) + " " + m.currency;
}

const tenCents = money(10, "EUR");
console.log(format(add(add(tenCents, tenCents), tenCents)));
try {
  add(money(100, "EUR"), money(100, "USD"));
} catch (err) {
  console.log(err.message);
}`,
      expectedOutput: `0.30000000000000004
0.30 EUR
currency mismatch`,
      explanation: "Representing money as a bare number loses both precision (binary floating point cannot represent 0.1 exactly) and meaning (which currency?). A tiny value object validates once, prevents adding EUR to USD, and centralises formatting. Every caller benefits from rules written once.",
    },
    {
      id: "feature-envy",
      title: "Feature envy: moving behaviour next to its data",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Envious: this function only talks about the order's internals
function invoiceLine(order) {
  const subtotal = order.items.reduce((s, i) => s + i.price * i.qty, 0);
  const discount = order.customer.tier === "gold" ? subtotal * 0.1 : 0;
  return "Total: " + (subtotal - discount);
}

// Behaviour lives with the order data
function createOrder(items, customer) {
  const subtotal = () => items.reduce((s, i) => s + i.price * i.qty, 0);
  const discount = () => (customer.tier === "gold" ? subtotal() * 0.1 : 0);
  return { items, customer, total: () => subtotal() - discount() };
}
const invoiceLine2 = (order) => "Total: " + order.total();

const items = [{ price: 50, qty: 2 }];
const gold = { tier: "gold" };
console.log(invoiceLine({ items, customer: gold }));
console.log(invoiceLine2(createOrder(items, gold)));`,
      expectedOutput: `Total: 90
Total: 90`,
      explanation: "In the first version, the invoice code knows how orders compute subtotals and how customer tiers work. Any change to discounts would require finding every such function. In the second, the order owns its `total()` and the invoice only asks for it (the \"tell, don't ask\" idea).",
    },
    {
      id: "shared-mutable-state",
      title: "Shared mutable state causes order-dependent bugs",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const defaults = { theme: "light", fontSize: 14 };

// Bug: mutates the shared defaults object
function userSettingsBuggy(overrides) {
  return Object.assign(defaults, overrides);
}
const alice = userSettingsBuggy({ theme: "dark" });
const bob = userSettingsBuggy({ fontSize: 18 });
console.log(alice.theme, bob.theme, alice === bob);

// Fix: build a new object every time
const DEFAULTS = Object.freeze({ theme: "light", fontSize: 14 });
function userSettings(overrides) {
  return { ...DEFAULTS, ...overrides };
}
const carol = userSettings({ theme: "dark" });
const dave = userSettings({ fontSize: 18 });
console.log(carol.theme, dave.theme, carol === dave);`,
      expectedOutput: `dark dark true
dark light false`,
      explanation: "`Object.assign(target, ...)` writes into its first argument, so both users received the *same* shared object and Bob inherited Alice's dark theme. Spreading into a new object and freezing the defaults removes the shared mutable state; each call is now independent of call order.",
    },
    {
      id: "yagni-config",
      title: "Real-world: YAGNI vs a speculative exporter framework",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Speculative: a pluggable framework for one format nobody else needs yet
class ExporterRegistry {
  constructor() { this.exporters = new Map(); }
  register(format, exporter) { this.exporters.set(format, exporter); }
  export(format, rows) { return this.exporters.get(format).serialize(rows); }
}
class CsvExporter {
  serialize(rows) { return rows.map((r) => r.join(",")).join("\\n"); }
}
const registry = new ExporterRegistry();
registry.register("csv", new CsvExporter());

// What the requirement actually asked for: export to CSV
function toCsv(rows) {
  return rows.map((row) => row.join(",")).join("\\n");
}

const rows = [["id", "name"], [1, "Ada"]];
console.log(registry.export("csv", rows) === toCsv(rows));
console.log(toCsv(rows));`,
      expectedOutput: `true
id,name
1,Ada`,
      explanation: "Both produce the same output, but the registry adds two classes, a lookup that can fail at runtime with an unknown format, and concepts every reader must learn. When a second format really arrives, extracting an interface from a working `toCsv` is a quick refactoring. (Real CSV also needs quoting of commas and quotes, which is a real requirement, not speculation.)",
    },
  ],

  internals: `### Why smells cost so much over time

- **Change amplification**: the number of places that must change for one conceptual change. Duplication and shotgun surgery raise it; a single source of truth lowers it to one.
- **Cognitive load**: long functions, many parameters and magic numbers increase how much a reader must hold in mind. This is the main driver of slow reviews and mistakes.
- **Unknown unknowns**: with shared mutable state, it is not obvious *which* code must be checked before a change, because any module could depend on the mutated data. This is the most dangerous form of complexity (John Ousterhout, *A Philosophy of Software Design*).
- **Engine view of mutation**: \`Object.freeze\` makes an object's own properties non-writable and non-configurable and prevents extensions. It is shallow: nested objects stay mutable unless frozen too. In strict mode (all ES modules and classes), writing to a frozen property throws a \`TypeError\`; in sloppy scripts it fails silently.
- **Tooling** detects many smells mechanically: ESLint (\`no-magic-numbers\`, \`max-params\`, \`max-lines-per-function\`, \`complexity\`), copy-paste detectors such as *jscpd*, and platforms like SonarQube that report duplication percentage and "cognitive complexity" per function.`,

  mistakes: [
    {
      title: "DRYing up code that only looks similar",
      explanation: "Merging two pieces of code that represent different rules couples them. When one rule changes, the shared helper grows a flag, then another. Deduplicate *knowledge*, not text.",
      wrong: { language: "javascript", code: `// Trial length and refund window happen to both be 30 days today\nconst THIRTY_DAYS = 30;\nconst trialEnds = addDays(signup, THIRTY_DAYS);\nconst refundUntil = addDays(purchase, THIRTY_DAYS);` },
      right: { language: "javascript", code: `const TRIAL_LENGTH_DAYS = 30;\nconst REFUND_WINDOW_DAYS = 30;\nconst trialEnds = addDays(signup, TRIAL_LENGTH_DAYS);\nconst refundUntil = addDays(purchase, REFUND_WINDOW_DAYS);` },
    },
    {
      title: "Naming the value instead of the meaning",
      explanation: "`const TWENTY = 20` or `const FIVE_MINUTES = 300000` is barely better than the literal: it says the value, not why it matters. Name the role: `MAX_ITEMS_PER_PAGE`, `SESSION_IDLE_TIMEOUT_MS`.",
      wrong: { language: "javascript", code: `const SIXTY = 60;\nif (age > SIXTY) applySeniorDiscount();` },
      right: { language: "javascript", code: `const SENIOR_DISCOUNT_MIN_AGE = 60;\nif (age > SENIOR_DISCOUNT_MIN_AGE) applySeniorDiscount();` },
    },
    {
      title: "Mutating arguments",
      explanation: "`Array.prototype.sort`, `reverse`, `splice` and `Object.assign(target, ...)` change data the caller still holds. Use `toSorted`, `toReversed`, `toSpliced` (ES2023) or copies.",
      wrong: { language: "javascript", code: `function cheapestFirst(products) {\n  return products.sort((a, b) => a.price - b.price); // reorders caller's array\n}` },
      right: { language: "javascript", code: `function cheapestFirst(products) {\n  return products.toSorted((a, b) => a.price - b.price);\n}` },
    },
    {
      title: "Building for imagined requirements",
      explanation: "Adding configuration, plugin hooks or generic layers for needs that do not exist yet makes code harder to change when the real need arrives, because it rarely matches the guess. Build the simplest thing, keep it clean, and extend when required.",
    },
  ],

  bestPractices: [
    "Treat smells as prompts to investigate, not automatic rules; decide based on how often the code changes.",
    "Deduplicate knowledge, not text; wait for the third occurrence before extracting a shared abstraction.",
    "Replace magic numbers and strings with constants named after their meaning, and use frozen objects for closed sets.",
    "Wrap important domain primitives (money, email, date ranges) in small validated value objects or factory functions.",
    "Prefer pure functions and non-mutating operations (`toSorted`, spread, `structuredClone`); encapsulate state that must change.",
    "Delete dead code and unused flags; enable lint rules and dead-code tools in CI so smells are caught early.",
  ],

  interview: [
    {
      question: "What is a code smell? Give three examples.",
      answer: "A surface symptom that usually indicates a deeper design problem making code hard to change, though the code may work. Examples: duplicated code (a fix must be applied in several places), long functions (too much to understand at once), feature envy (logic far from the data it uses), magic numbers, primitive obsession, shotgun surgery and shared mutable state.",
      level: "beginner",
    },
    {
      question: "Explain DRY. Can applying it be harmful?",
      answer: "DRY means every piece of knowledge has one authoritative representation, so a rule changes in one place. It is harmful when applied to code that merely *looks* similar but represents different concepts: the shared abstraction couples them and grows parameters and conditionals for each caller. Use the rule of three and remember that duplication is cheaper than the wrong abstraction.",
      level: "intermediate",
    },
    {
      question: "How do you balance YAGNI with designing for change?",
      answer: "YAGNI forbids building *capabilities* that are not needed yet (extra features, configuration, plugin systems). Designing for change is achieved through *quality*, not features: small functions, clear boundaries, tests and low coupling make it cheap to add the capability later when the real requirement is known.",
      level: "intermediate",
    },
    {
      question: "Why is shared mutable state a problem, and how do you avoid it?",
      answer: "Results depend on the order in which different parts of the program modify the data, leading to bugs that are hard to reproduce and reason about (and data races in multithreaded languages). Avoid it with pure functions, immutable updates (spread, `toSorted`), freezing shared constants, and encapsulating necessary state behind one module's API.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "named-constants-fee",
      title: "Replace magic numbers in a late-fee calculator",
      difficulty: "easy",
      language: "javascript",
      prompt: `A library charges late fees. The rules (currently hidden in magic numbers in the starter) are:

- Up to 3 days late: no fee (grace period)
- After that: 25 cents per day late, counting **all** days late, not just those after the grace period
- The fee is capped at 500 cents

Implement \`lateFeeCents(daysLate)\` using named constants \`GRACE_PERIOD_DAYS\`, \`FEE_PER_DAY_CENTS\` and \`MAX_FEE_CENTS\`. The starter has a bug: the cap is not applied.`,
      requirements: ["Declare the three named constants", "No literal numbers other than 0 inside the function", "Apply the cap"],
      input: "lateFeeCents(30)",
      expectedOutput: "500",
      starter: `function lateFeeCents(daysLate) {
  if (daysLate <= 3) return 0;
  return daysLate * 25;
}
`,
      hints: [
        "Declare the constants at the top of the file with `const`.",
        "`Math.min(value, MAX_FEE_CENTS)` applies the cap.",
      ],
      tests: [
        { description: "within grace period", call: "lateFeeCents(3)", expected: 0 },
        { description: "four days late", call: "lateFeeCents(4)", expected: 100 },
        { description: "capped", call: "lateFeeCents(30)", expected: 500 },
        { description: "constants exist", call: "[GRACE_PERIOD_DAYS, FEE_PER_DAY_CENTS, MAX_FEE_CENTS]", expected: [3, 25, 500] },
        { description: "exactly at cap", call: "lateFeeCents(20)", expected: 500, hidden: true },
      ],
      solution: `const GRACE_PERIOD_DAYS = 3;
const FEE_PER_DAY_CENTS = 25;
const MAX_FEE_CENTS = 500;

function lateFeeCents(daysLate) {
  if (daysLate <= GRACE_PERIOD_DAYS) return 0;
  return Math.min(daysLate * FEE_PER_DAY_CENTS, MAX_FEE_CENTS);
}`,
      explanation: "Named constants document the policy and make it changeable in one place. With every number named, the missing cap became obvious: there was no `MAX_FEE` anywhere in the function.",
    },
    {
      kind: "code",
      id: "no-mutation-leaderboard",
      title: "Fix shared mutable state in a leaderboard",
      difficulty: "medium",
      language: "javascript",
      prompt: `\`topPlayers(players, n)\` should return the names of the \`n\` players with the highest scores (highest first; ties keep their original order) **without modifying the input array**. The starter sorts in place, so callers' arrays get reordered. Also implement \`addScore(player, points)\` that returns a **new** player object with the score increased, leaving the original untouched.`,
      requirements: ["Do not mutate `players` or any player object", "Highest scores first, stable for ties", "Return names only"],
      input: `topPlayers([{ name: "a", score: 5 }, { name: "b", score: 9 }], 1)`,
      expectedOutput: `[ 'b' ]`,
      starter: `function topPlayers(players, n) {
  return players.sort((a, b) => b.score - a.score).slice(0, n).map((p) => p.name);
}

function addScore(player, points) {
  player.score += points;
  return player;
}
`,
      hints: [
        "`toSorted` (or `[...players].sort`) sorts a copy. JavaScript's sort is stable since ES2019.",
        "Return `{ ...player, score: player.score + points }` from `addScore`.",
      ],
      tests: [
        { description: "top 2", call: `topPlayers([{ name: "a", score: 5 }, { name: "b", score: 9 }, { name: "c", score: 7 }], 2)`, expected: ["b", "c"] },
        { description: "input not mutated", call: `(() => { const p = [{ name: "a", score: 1 }, { name: "b", score: 2 }]; topPlayers(p, 1); return p.map((x) => x.name); })()`, expected: ["a", "b"] },
        { description: "addScore returns new object", call: `(() => { const p = { name: "a", score: 1 }; const q = addScore(p, 4); return [p.score, q.score, p === q]; })()`, expected: [1, 5, false] },
        { description: "ties keep order", call: `topPlayers([{ name: "x", score: 3 }, { name: "y", score: 3 }], 2)`, expected: ["x", "y"], hidden: true },
      ],
      solution: `function topPlayers(players, n) {
  return players
    .toSorted((a, b) => b.score - a.score)
    .slice(0, n)
    .map((p) => p.name);
}

function addScore(player, points) {
  return { ...player, score: player.score + points };
}`,
      explanation: "`toSorted` returns a new array and leaves the original order intact, so other code holding `players` is unaffected. `addScore` builds a new object with spread syntax; callers that need the update use the return value, and nothing changes behind anyone's back.",
    },
    {
      kind: "self-check",
      id: "spot-the-smells",
      title: "Name the smells",
      difficulty: "medium",
      language: "javascript",
      prompt: `List every smell you can find in this function and the refactoring you would apply to each.

\`\`\`js
let lastError = null;
function process(u, a, b, c, d, e, sendEmail) {
  // validate
  if (u.email.indexOf("@") < 0) { lastError = "bad email"; return; }
  // compute price
  let p = u.cart.items.reduce((s, i) => s + i.p * i.q, 0);
  if (u.cart.customer.type == 2) p = p * 0.85;
  if (p > 100) p = p - 7.5;
  // old discount logic
  // if (u.vip) p = p * 0.9;
  if (sendEmail) mailer.send(u.email, "Your total is " + p);
  return p;
}
\`\`\``,
      requirements: ["Identify at least five distinct smells", "Name a concrete refactoring for each"],
      hints: ["Look at the parameters, the numbers, the comments and the module-level variable.", "Which data does the price calculation really belong to?"],
      checklist: [
        "Long parameter list with unused parameters (`a`–`e`) → remove them / introduce parameter object",
        "Flag argument `sendEmail` → separate functions, caller decides to send",
        "Magic numbers `2`, `0.85`, `100`, `7.5` → named constants",
        "Feature envy on `u.cart` → move price calculation to the cart/order module",
        "Shared mutable state `lastError` → throw an error or return a result object",
        "Commented-out code → delete it",
        "Section comments (`// validate`, `// compute price`) → extract functions with those names; vague names `process`, `u`, `p` → rename",
      ],
      solution: `const CUSTOMER_TYPE_WHOLESALE = 2;
const WHOLESALE_RATE = 0.85;
const BULK_THRESHOLD = 100;
const BULK_REBATE = 7.5;

function validateEmail(email) {
  if (!email.includes("@")) throw new Error("Invalid email: " + email);
}

function cartTotal(cart) {
  const subtotal = cart.items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const afterWholesale = cart.customer.type === CUSTOMER_TYPE_WHOLESALE ? subtotal * WHOLESALE_RATE : subtotal;
  return afterWholesale > BULK_THRESHOLD ? afterWholesale - BULK_REBATE : afterWholesale;
}

function checkout(user) {
  validateEmail(user.email);
  return cartTotal(user.cart);
}

// Caller decides about side effects:
// const total = checkout(user); mailer.send(user.email, "Your total is " + total);`,
      explanation: "Each smell maps to a named refactoring: Remove Parameter, Remove Flag Argument, Replace Magic Literal, Move Function, Replace Error Code with Exception, Remove Dead Code and Extract Function. The next lesson shows how to apply these safely, in small steps protected by tests.",
    },
  ],

  quiz: [
    {
      id: "q-smell-def",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A code smell means the code contains a bug.",
      answer: false,
      explanation: "A smell is a hint of a design problem that makes code hard to change. The code may work correctly today.",
    },
    {
      id: "q-dry-scenario",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Two functions both use the number 30: one for the free-trial length, one for the password-expiry period. A teammate suggests one shared constant `THIRTY`. What do you answer?",
      options: [
        "Good idea, it removes duplication",
        "Keep two constants named after their meaning; they are different rules that happen to share a value",
        "Inline the number 30 in both places",
        "Make it a configuration file entry shared by both",
      ],
      answer: 1,
      optionNotes: ["This couples unrelated rules: changing the trial would change password expiry.", null, "Magic numbers lose the meaning entirely.", "Still couples them through a single setting."],
      explanation: "DRY is about knowledge. Coincidentally equal values are not duplication.",
    },
    {
      id: "q-mutation-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const nums = [3, 1, 2];\nconst sorted = nums.sort();\nconsole.log(nums[0], sorted === nums);` },
      options: ["3 false", "1 true", "1 false", "3 true"],
      answer: 1,
      explanation: "`sort` sorts the array in place and returns the same array, so `nums` is now `[1, 2, 3]` and `sorted === nums`. `toSorted` would leave `nums` unchanged.",
    },
    {
      id: "q-shotgun",
      format: "text",
      category: "concept",
      difficulty: "medium",
      prompt: "Which smell is it when adding one new user role requires small edits in twelve different files? (two words)",
      accepted: ["shotgun surgery"],
      explanation: "Shotgun surgery: one conceptual change scattered over many places. Gather the role knowledge into one module.",
    },
    {
      id: "q-feature-envy-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`function shippingLabel(order) { return order.customer.address.street + \", \" + order.customer.address.city; }` appears in four modules. Which smells apply?",
      options: ["Dead code only", "Feature envy and duplication: formatting belongs with the address data, in one place", "Magic numbers", "Shared mutable state"],
      answer: 1,
      explanation: "The function only uses another object's data (feature envy) and is copied (duplication). An `formatAddress(address)` function next to the address model fixes both.",
    },
    {
      id: "q-yagni-multi",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which of these are YAGNI violations in a new app that only needs to store users in PostgreSQL? (Select all that apply)",
      options: [
        "A database-agnostic repository layer supporting MongoDB and DynamoDB \"in case we switch\"",
        "Validating email input before saving",
        "A plugin system for user-defined hooks nobody has asked for",
        "Writing tests for the user service",
      ],
      answers: [0, 2],
      explanation: "Speculative capabilities (multi-database support, plugins) are YAGNI. Validation and tests are quality practices, not speculative features.",
    },
  ],

  recap: [
    "A code smell is a symptom of a design problem that will make change expensive, not necessarily a bug.",
    "DRY applies to knowledge; use the rule of three and prefer duplication over the wrong abstraction.",
    "KISS and YAGNI: build the simplest thing for today's real needs, keep it clean so tomorrow's change is cheap.",
    "Name magic numbers by meaning; wrap important primitives such as money in small validated objects.",
    "Feature envy and shotgun surgery mean knowledge is in the wrong place or scattered; move it next to its data.",
    "Avoid shared mutable state: pure functions, copies and encapsulation make behaviour independent of call order.",
  ],

  flashcards: [
    { id: "fc-smell", kind: "definition", front: "Code smell", back: "A surface indication of a deeper design problem that makes code harder to understand or change." },
    { id: "fc-rule-of-three", kind: "concept", front: "Rule of three", back: "Write it once, tolerate a second copy, extract an abstraction on the third occurrence, when you know what really varies." },
    { id: "fc-wrong-abstraction", kind: "interview", front: "\"Duplication is far cheaper than the wrong abstraction.\" Meaning?", back: "A premature shared helper that grows flags for every caller is worse than copies. Inline it back and re-extract when the right shape is clear." },
    { id: "fc-primitive", kind: "definition", front: "Primitive obsession", back: "Using raw strings/numbers for domain concepts (money, email, ranges), scattering their validation and formatting rules." },
    { id: "fc-feature-envy", kind: "definition", front: "Feature envy", back: "A function that uses another object's data more than its own; move it next to that data." },
    { id: "fc-tosorted", kind: "syntax", front: "Sort without mutating the original array", back: "`arr.toSorted(compareFn)` (ES2023) or `[...arr].sort(compareFn)`." },
  ],

  references: [
    { label: "Refactoring.com: catalog of refactorings", url: "https://refactoring.com/catalog/" },
    { label: "Martin Fowler: CodeSmell", url: "https://martinfowler.com/bliki/CodeSmell.html" },
    { label: "Martin Fowler: Yagni", url: "https://martinfowler.com/bliki/Yagni.html" },
    { label: "Sandi Metz: The Wrong Abstraction", url: "https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction" },
    { label: "MDN: Array.prototype.toSorted()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted" },
    { label: "MDN: Object.freeze()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze" },
  ],
};

export default codeSmells;
