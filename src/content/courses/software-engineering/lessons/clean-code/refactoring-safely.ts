import type { Lesson } from "@/types/content";

const refactoringSafely: Lesson = {
  slug: "refactoring-safely",
  title: "Refactoring Safely and Managing Technical Debt",
  level: "intermediate",
  minutes: 50,
  summary: "Change the structure of code without changing its behaviour: protect it with characterization tests, move in small verified steps, apply catalogue refactorings, and manage technical debt deliberately.",
  objectives: [
    "Define refactoring precisely and distinguish it from rewriting or adding features",
    "Pin down existing behaviour with characterization tests before changing legacy code",
    "Apply core refactorings: Extract/Inline Function, Rename, Introduce Parameter Object, Replace Conditional with Polymorphism or a lookup table, Replace Loop with Pipeline",
    "Work in small, behaviour-preserving steps that keep tests green and commits reviewable",
    "Explain technical debt, the boy-scout rule, and when not to refactor",
  ],
  keyConcepts: ["Refactoring", "Behaviour preservation", "Characterization test", "Small steps", "Extract Function", "Introduce Parameter Object", "Replace Conditional with Polymorphism", "Replace Loop with Pipeline", "Technical debt", "Boy-scout rule"],

  what: `**Refactoring** (noun) is *a change made to the internal structure of software to make it easier to understand and cheaper to modify without changing its observable behaviour* (Martin Fowler). Refactoring (verb) is applying a series of such small changes.

Two words in that definition matter:

- **Structure**: names, function boundaries, module layout, data shapes. Not features.
- **Without changing behaviour**: for the same inputs, the program produces the same outputs and side effects. If behaviour changes, it is not a refactoring, it is a modification, and it should be a separate step.

Kent Beck's "two hats" idea: at any moment you are either *adding functionality* or *refactoring*, never both at once. Switching hats frequently is fine; wearing both is how regressions slip in.`,

  why: `Code that is never restructured decays: every feature is squeezed into the existing shape, smells accumulate (previous lesson) and changes become slower and riskier. Teams then face the temptation of a **big rewrite**, which is notoriously risky: the old system keeps changing while the new one is built, and undocumented behaviour is lost.

Continuous, small refactoring is the alternative. It keeps code changeable, makes the next feature easy ("make the change easy, then make the easy change", Kent Beck), and reduces bugs because the code becomes understandable. In production it also enables **safe** change: each step is small enough to review and to revert.`,

  how: `Safe refactoring is a loop:

1. **Make sure behaviour is pinned down.** Run the existing tests. If there are none, write **characterization tests** that record what the code does today.
2. **Take one small step** from the refactoring catalogue (rename, extract a function, move a function...). Each step has a known recipe.
3. **Run the tests.** If they fail, undo (\`git restore\` or editor undo) instead of debugging: the step was too big.
4. **Commit** (often), so you can always return to a green state.
5. Repeat until the code has the shape you need, then switch hats and add the feature.

IDEs (VS Code, WebStorm) automate many steps (Rename Symbol, Extract Function, Move to File) using the TypeScript language service, which updates all references correctly; prefer automated refactorings to manual search-and-replace.`,

  subtopics: [
    {
      title: "Characterization tests for legacy code",
      body: `Michael Feathers defines legacy code as **code without tests**. Before refactoring it, you need a safety net, but you may not even know what the "correct" behaviour is. A **characterization test** records what the code *actually does* today, including quirks:

1. Call the code with a representative input.
2. Assert something you know is wrong (or log the result).
3. Copy the real output into the assertion.
4. Repeat for edge cases (empty input, nulls, boundaries).

These tests are not a statement that the behaviour is correct; they detect *changes*. If you discover a bug while writing them, note it and fix it later as a separate, deliberate behaviour change.

**Approval/snapshot testing** (for example Vitest or Jest \`toMatchSnapshot\`) is a fast way to characterise large outputs such as generated reports.`,
      code: {
        language: "javascript",
        code: `// node:test (built into Node.js 24) characterization test
import { test } from "node:test";
import assert from "node:assert/strict";
import { legacyPrice } from "./pricing.js";

test("characterizes legacyPrice for current inputs", () => {
  assert.equal(legacyPrice({ qty: 1, type: "std" }), 10);
  assert.equal(legacyPrice({ qty: 10, type: "std" }), 90);   // bulk discount kicks in at 10
  assert.equal(legacyPrice({ qty: 0, type: "std" }), 0);
  assert.equal(legacyPrice({ qty: 1, type: "???" }), 10);    // quirk: unknown types priced as std
});`,
      },
    },
    {
      title: "Small steps and the refactoring workflow",
      body: `Each refactoring is a sequence of tiny transformations, each of which keeps the program working. For **Extract Function**:

1. Create a new function and name it after *what* the code does.
2. Copy the code fragment into it.
3. Pass any local variables it reads as parameters; return any variable it changes.
4. Replace the original fragment with a call.
5. Run the tests, commit.

Small steps feel slow, but they are faster overall: when a test fails you know exactly which change caused it. Keep refactoring commits **separate from behaviour changes** in pull requests (or at least separate commits) so reviewers can verify "no behaviour change" quickly. A **preparatory refactoring** (reshape code so the new feature fits) is the most valuable kind.`,
    },
    {
      title: "Catalogue: Extract, Inline, Rename",
      body: `- **Extract Function**: turn a fragment into a named function. The most common refactoring.
- **Inline Function**: the reverse; when a function's body is as clear as its name, or when you need to re-split badly extracted code (the cure for the "wrong abstraction").
- **Extract Variable**: name a complex expression (\`const isEligibleForRefund = ...\`).
- **Rename Variable / Function**: the cheapest, highest-value refactoring. Use the IDE's Rename Symbol (F2 in VS Code) so every reference and import is updated. For exported/public APIs, keep the old name as a deprecated alias during a transition period.
- **Change Function Declaration**: add, remove or reorder parameters, usually via a temporary wrapper so callers can migrate gradually.`,
    },
    {
      title: "Catalogue: Introduce Parameter Object",
      body: `When several parameters always travel together (\`startDate, endDate\`, \`street, city, zip\`), group them into one object. Benefits: shorter signatures, named fields at every call site, and a natural home for behaviour that belongs to the group (\`range.contains(date)\`).

Steps: create the object shape, add it as a new parameter, migrate callers to pass it, switch the body to read from it, then remove the old parameters.`,
      code: {
        language: "javascript",
        code: `// Before
function readingsInRange(readings, min, max) {
  return readings.filter((r) => r.value >= min && r.value <= max);
}

// After: the range is a concept with its own behaviour
const numberRange = (min, max) => ({ min, max, contains: (v) => v >= min && v <= max });

function readingsInRange(readings, range) {
  return readings.filter((r) => range.contains(r.value));
}`,
      },
    },
    {
      title: "Catalogue: Replace Conditional with Polymorphism or a lookup table",
      body: `A \`switch\` on a type code that appears in several functions (\`area(shape)\`, \`perimeter(shape)\`, \`draw(shape)\`) means every new type requires editing every switch (shotgun surgery). Two cures:

- **Lookup table**: when each branch just picks a value or a small function, a frozen object or \`Map\` from key to value/function replaces the switch. Adding a type is one new entry.
- **Polymorphism**: when each type has several behaviours, give each type its own object or class with the same methods (\`shape.area()\`), and let the call dispatch. This is the Open/Closed Principle and Strategy pattern in Module 3.

Keep a single \`switch\` if it lives in one place and rarely changes; refactor when the same switch is duplicated.`,
    },
    {
      title: "Catalogue: Replace Loop with Pipeline",
      body: `A \`for\` loop that filters, transforms and accumulates in one body hides its intent. Array methods (\`filter\`, \`map\`, \`reduce\`, \`flatMap\`, \`some\`, \`every\`, \`find\`) name each step. Since ES2025, **iterator helpers** (\`iterator.map\`, \`.filter\`, \`.take\`) bring the same style to lazy iterators.

Each pipeline stage creates an intermediate array; for hot paths over very large arrays a loop can be faster, but measure before choosing the loop over clarity.`,
      code: {
        language: "javascript",
        code: `// Loop: several responsibilities in one body
const names = [];
for (const user of users) {
  if (user.active) {
    names.push(user.name.toUpperCase());
  }
}

// Pipeline: each step is named
const activeNames = users.filter((u) => u.active).map((u) => u.name.toUpperCase());`,
      },
    },
    {
      title: "Technical debt and the boy-scout rule",
      body: `**Technical debt** (Ward Cunningham's metaphor) is the extra future cost caused by choosing an expedient solution now. Like financial debt it can be **useful** (ship before a deadline, learn from users) if it is *deliberate* and repaid; it becomes dangerous when it is *reckless* or *inadvertent* and the "interest" (slower changes, more bugs) grows silently. Martin Fowler's **technical debt quadrant** classifies debt as reckless/prudent × deliberate/inadvertent.

Managing it in practice:

- Make it **visible**: track debt items in the backlog with their cost ("every new payment method takes 3 extra days because of X").
- Repay it **continuously**: the **boy-scout rule**, "leave the code cleaner than you found it", applied to the code you touch for each task. Small, opportunistic refactorings in the area you are changing are the cheapest repayment.
- Prioritise debt in **hot spots**: files that change often *and* are complex (Git history + complexity metrics show them). Debt in code nobody touches costs little interest.`,
    },
    {
      title: "When not to refactor",
      body: `Refactoring is a means, not a goal. Skip or postpone it when:

- The code **works and nobody needs to change it**: no interest is being paid.
- There are **no tests** and you cannot add them cheaply: first add characterization tests, or keep the change minimal.
- It is **easier to rewrite** a small, well-understood component from scratch (true for small units, rarely for whole systems; prefer the *strangler fig* approach of replacing a system piece by piece).
- You are in the middle of a **production incident** or a release freeze: fix the issue minimally, refactor afterwards.
- The refactoring would mix with a feature in one huge pull request: split it.`,
    },
  ],

  syntax: {
    body: "The shape of the core refactorings, before → after.",
    code: {
      language: "javascript",
      code: `// Extract Variable
if (user.age >= 18 && user.country === "DE" && !user.banned) {}
const canBuyAlcohol = user.age >= 18 && user.country === "DE" && !user.banned;
if (canBuyAlcohol) {}

// Replace Conditional with Lookup Table
function fee(plan) { switch (plan) { case "free": return 0; case "pro": return 12; case "team": return 30; } }
const PLAN_FEES = Object.freeze({ free: 0, pro: 12, team: 30 });
const fee2 = (plan) => PLAN_FEES[plan];

// Replace Loop with Pipeline
let total = 0; for (const o of orders) if (o.paid) total += o.amount;
const total2 = orders.filter((o) => o.paid).reduce((sum, o) => sum + o.amount, 0);`,
    },
  },

  examples: [
    {
      id: "characterize-then-refactor",
      title: "Characterize, refactor, verify",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Legacy function nobody fully understands
function legacyPrice(o) {
  var p = 10;
  if (o.type == "premium") p = 25;
  var t = p * o.qty;
  if (o.qty >= 10) t = t * 0.9;
  return t;
}

// Refactored version: same behaviour, clear structure
const UNIT_PRICES = Object.freeze({ premium: 25 });
const DEFAULT_UNIT_PRICE = 10;
const BULK_MIN_QTY = 10;
const BULK_RATE = 0.9;

function price(order) {
  const unitPrice = UNIT_PRICES[order.type] ?? DEFAULT_UNIT_PRICE;
  const subtotal = unitPrice * order.qty;
  return order.qty >= BULK_MIN_QTY ? subtotal * BULK_RATE : subtotal;
}

// Characterization cases recorded from the legacy behaviour (including the quirk
// that unknown types are priced at 10)
const cases = [
  { type: "std", qty: 1 },
  { type: "premium", qty: 2 },
  { type: "std", qty: 10 },
  { type: "unknown", qty: 3 },
  { type: "premium", qty: 0 },
];
const results = cases.map((c) => [legacyPrice(c), price(c)]);
console.log(results);
console.log("behaviour preserved:", results.every(([a, b]) => a === b));`,
      expectedOutput: `[ [ 10, 10 ], [ 50, 50 ], [ 90, 90 ], [ 30, 30 ], [ 0, 0 ] ]
behaviour preserved: true`,
      explanation: "Running old and new implementations side by side on recorded inputs is the essence of a characterization test. The refactored version names the pricing rules and keeps the quirk (unknown types get the default price), because changing that would be a behaviour change and belongs in a separate, deliberate commit.",
    },
    {
      id: "replace-switch-lookup",
      title: "Replace Conditional with a lookup table of functions",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Before: a switch that grows with every new notification channel
function sendBefore(channel, user, text) {
  switch (channel) {
    case "email": return "EMAIL to " + user.email + ": " + text;
    case "sms": return "SMS to " + user.phone + ": " + text.slice(0, 20);
    default: throw new Error("Unknown channel " + channel);
  }
}

// After: a table maps each channel to its behaviour
const SENDERS = Object.freeze({
  email: (user, text) => "EMAIL to " + user.email + ": " + text,
  sms: (user, text) => "SMS to " + user.phone + ": " + text.slice(0, 20),
  push: (user, text) => "PUSH to device " + user.deviceId + ": " + text,
});

function send(channel, user, text) {
  const sender = SENDERS[channel];
  if (!sender) throw new Error("Unknown channel " + channel);
  return sender(user, text);
}

const user = { email: "ada@example.com", phone: "+100", deviceId: "d-1" };
console.log(send("email", user, "Hi") === sendBefore("email", user, "Hi"));
console.log(send("sms", user, "Your code is 123456, valid 10 minutes"));
console.log(send("push", user, "New message"));
try { send("fax", user, "x"); } catch (err) { console.log(err.message); }`,
      expectedOutput: `true
SMS to +100: Your code is 123456,
PUSH to device d-1: New message
Unknown channel fax`,
      explanation: "Adding the `push` channel required one new entry instead of editing a switch (and every other switch on `channel` elsewhere). The guard clause keeps the error behaviour of the old `default` branch, so existing callers see no difference: the refactoring preserved behaviour before the feature was added.",
    },
    {
      id: "loop-to-pipeline",
      title: "Replace Loop with Pipeline",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const orders = [
  { id: 1, status: "paid", lines: [{ sku: "A", qty: 2 }, { sku: "B", qty: 1 }] },
  { id: 2, status: "cancelled", lines: [{ sku: "A", qty: 5 }] },
  { id: 3, status: "paid", lines: [{ sku: "A", qty: 1 }] },
];

// Before
function unitsSoldLoop(orders, sku) {
  let total = 0;
  for (let i = 0; i < orders.length; i++) {
    if (orders[i].status !== "paid") continue;
    for (let j = 0; j < orders[i].lines.length; j++) {
      if (orders[i].lines[j].sku === sku) total += orders[i].lines[j].qty;
    }
  }
  return total;
}

// After
function unitsSold(orders, sku) {
  return orders
    .filter((order) => order.status === "paid")
    .flatMap((order) => order.lines)
    .filter((line) => line.sku === sku)
    .reduce((total, line) => total + line.qty, 0);
}

console.log(unitsSoldLoop(orders, "A"), unitsSold(orders, "A"));
console.log(unitsSoldLoop(orders, "B"), unitsSold(orders, "B"));`,
      expectedOutput: `3 3
1 1`,
      explanation: "The pipeline states each step: keep paid orders, flatten their lines, keep the SKU, sum quantities. Index variables and `continue` disappear. Comparing both implementations on the same data verifies the refactoring.",
    },
    {
      id: "polymorphism",
      title: "Replace Conditional with Polymorphism",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Before: every function switches on kind
function areaBefore(s) {
  if (s.kind === "circle") return Math.PI * s.r ** 2;
  if (s.kind === "rect") return s.w * s.h;
}
function describeBefore(s) {
  if (s.kind === "circle") return "circle r=" + s.r;
  if (s.kind === "rect") return "rect " + s.w + "x" + s.h;
}

// After: each kind carries its own behaviour
class Circle {
  constructor(r) { this.r = r; }
  area() { return Math.PI * this.r ** 2; }
  describe() { return "circle r=" + this.r; }
}
class Rect {
  constructor(w, h) { this.w = w; this.h = h; }
  area() { return this.w * this.h; }
  describe() { return "rect " + this.w + "x" + this.h; }
}
class Square extends Rect {           // new kind: no existing function edited
  constructor(side) { super(side, side); }
  describe() { return "square " + this.w; }
}

const shapes = [new Circle(1), new Rect(2, 3), new Square(4)];
for (const s of shapes) console.log(s.describe(), s.area().toFixed(2));
console.log(areaBefore({ kind: "rect", w: 2, h: 3 }) === new Rect(2, 3).area());`,
      expectedOutput: `circle r=1 3.14
rect 2x3 6.00
square 4 16.00
true`,
      explanation: "With the conditional version, adding `square` would mean editing `areaBefore`, `describeBefore` and every other switch on `kind`. With polymorphism, the new kind is one new class and callers simply call `s.area()`. Module 3 generalises this into the Open/Closed Principle and the Strategy pattern.",
    },
    {
      id: "parallel-change",
      title: "Real-world: renaming a public function with parallel change",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Step 1 (expand): introduce the new, better-named function
function calculateShippingCost(order) {
  return order.weightKg <= 1 ? 4 : 4 + Math.ceil(order.weightKg - 1) * 2;
}

// Keep the old name as a thin deprecated wrapper, so existing callers keep working
const warned = new Set();
/** @deprecated Use calculateShippingCost instead. */
function calcShip(order) {
  if (!warned.has("calcShip")) {
    warned.add("calcShip");
    console.log("DeprecationWarning: calcShip() is deprecated, use calculateShippingCost()");
  }
  return calculateShippingCost(order);
}

// Step 2 (migrate): callers move over one pull request at a time
console.log(calcShip({ weightKg: 0.5 }));
console.log(calcShip({ weightKg: 2.2 }));
console.log(calculateShippingCost({ weightKg: 3 }));

// Step 3 (contract): once no callers remain (search + logs), delete calcShip.`,
      expectedOutput: `DeprecationWarning: calcShip() is deprecated, use calculateShippingCost()
4
8
8`,
      explanation: "Renaming inside one codebase is a single IDE operation, but when other teams or packages call your function you need **parallel change** (expand → migrate → contract). The old name delegates to the new one, logs a deprecation once, and is removed only after every caller migrated. The same pattern applies to database columns and API fields.",
    },
  ],

  visualization: {
    id: "git-graph",
    caption: "Refactoring relies on version control as a safety net: commit after every green step so you can always reset to a known-good state, and keep refactoring commits separate from feature commits on the branch.",
  },

  internals: `### What tools do behind an automated refactoring

- **Rename Symbol** in VS Code asks the TypeScript language service (which also powers JavaScript files) to resolve the *symbol* under the cursor through scopes, imports and exports, then edits every reference. Text search-and-replace would also rename unrelated identifiers that merely share the name, and miss dynamic accesses such as \`obj["name"]\`, which the language service cannot see either: dynamic code is why tests remain necessary.
- **Extract Function** analyses which local variables the selected code reads (they become parameters) and which it assigns and are used afterwards (they become return values). If the fragment contains \`return\`, \`break\` or \`await\`, the tool adjusts control flow or refuses.
- **Codemods** apply refactorings across thousands of files by transforming the AST (abstract syntax tree) rather than text, with tools like *jscodeshift* or *ts-morph*. Frameworks ship codemods for major upgrades (for example React 19 and Next.js upgrades).
- **Behaviour preservation** is defined relative to what is *observable*: return values, thrown errors, side effects, output, timing guarantees the callers rely on. Hyrum's Law warns that with enough users, every observable behaviour (even error message wording or iteration order) is depended on by somebody, which is why public APIs need parallel change and deprecation periods.`,

  mistakes: [
    {
      title: "Refactoring and changing behaviour in the same step",
      explanation: "When tests fail after a mixed change you cannot tell whether the restructuring or the new behaviour broke them, and reviewers cannot verify either. Wear one hat at a time and commit separately.",
    },
    {
      title: "Refactoring without a safety net",
      explanation: "Restructuring untested code relies on hope. Write characterization tests first, or use only automated IDE refactorings and keep changes tiny.",
      wrong: { language: "bash", code: `# one giant commit after a weekend of manual edits
git commit -am "cleanup"` },
      right: { language: "bash", code: `git commit -m "test: characterize invoice totals"
git commit -m "refactor: extract calculateTax from buildInvoice"
git commit -m "refactor: replace status switch with lookup table"
git commit -m "feat: add reduced VAT rate for books"` },
    },
    {
      title: "The big-bang rewrite",
      explanation: "Rewriting a whole system from scratch loses years of embedded bug fixes and edge cases, and the old system keeps changing during the rewrite. Prefer incremental refactoring, or the strangler fig pattern: route features one by one to new code until the old code can be removed.",
    },
    {
      title: "Changing a public name without a transition",
      explanation: "Renaming an exported function, API field or database column breaks every caller you cannot see. Use parallel change: add the new name, keep the old as a deprecated alias, migrate callers, then remove.",
      wrong: { language: "javascript", code: `// v2.0.0: calcShip renamed, all downstream apps crash
export function calculateShippingCost(order) { /* ... */ }` },
      right: { language: "javascript", code: `export function calculateShippingCost(order) { /* ... */ }\n/** @deprecated use calculateShippingCost */\nexport const calcShip = calculateShippingCost;` },
    },
  ],

  bestPractices: [
    "Make sure tests pass before you start; add characterization tests for untested code you need to change.",
    "Take small steps from the catalogue, run tests after each, and undo instead of debugging when a step breaks something.",
    "Prefer IDE-automated refactorings (Rename Symbol, Extract Function, Move to file) over manual edits.",
    "Keep refactoring commits/PRs separate from behaviour changes; label them (`refactor:` in Conventional Commits).",
    "Do preparatory refactoring: reshape the code so the feature is easy, then add the feature.",
    "Track technical debt visibly, repay it continuously with the boy-scout rule, and prioritise frequently changed, complex hot spots.",
  ],

  interview: [
    {
      question: "What is refactoring, and how is it different from rewriting?",
      answer: "Refactoring is changing the internal structure of code in small steps without changing its observable behaviour, verified by tests after each step. A rewrite replaces the code wholesale, usually also changing behaviour, and is much riskier: undocumented behaviour and bug fixes are lost and the system cannot ship during the rewrite.",
      level: "beginner",
    },
    {
      question: "How would you refactor a large legacy function with no tests?",
      answer: "First build a safety net: write characterization tests that record its current outputs for representative and edge-case inputs (snapshot tests help for big outputs). Then refactor in small steps, preferably with automated IDE refactorings: extract functions with good names, introduce constants, simplify conditionals. Run tests after each step and commit often. Note any bugs found and fix them later as separate, deliberate behaviour changes.",
      level: "intermediate",
    },
    {
      question: "What is technical debt and how do you manage it?",
      answer: "The future cost of expedient design choices: changes in that area take longer and cause more bugs (the interest). Some debt is a deliberate, prudent trade-off. Manage it by making it visible in the backlog with its business cost, repaying continuously (boy-scout rule, preparatory refactoring), prioritising hot spots that change often, and agreeing with product on capacity for larger paydowns.",
      level: "intermediate",
    },
    {
      question: "How do you safely rename a function used by other teams?",
      answer: "Parallel change (expand-migrate-contract): add the new function, make the old one a deprecated wrapper that delegates (optionally logging usage), migrate callers gradually, monitor until nothing uses the old name, then remove it in a major version. The same approach works for API fields and database columns.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "refactor-loop-pipeline",
      title: "Refactor a loop into a pipeline without changing behaviour",
      difficulty: "easy",
      language: "javascript",
      prompt: `\`legacyEmails\` (shown in the starter) returns the lowercase emails of verified users older than 17, without duplicates, in first-seen order. Implement \`verifiedAdultEmails(users)\` with the same behaviour using array methods (\`filter\`, \`map\`) and a \`Set\` for de-duplication. Keep \`legacyEmails\` unchanged: the tests compare both.`,
      requirements: ["Same output as `legacyEmails` for every input", "No `for` loop in the new function", "Preserve first-seen order"],
      input: `verifiedAdultEmails([{ email: "A@x.io", age: 20, verified: true }])`,
      expectedOutput: `[ 'a@x.io' ]`,
      starter: `function legacyEmails(users) {
  const out = [];
  for (let i = 0; i < users.length; i++) {
    const u = users[i];
    if (u.verified && u.age > 17) {
      const e = u.email.toLowerCase();
      if (out.indexOf(e) === -1) out.push(e);
    }
  }
  return out;
}

function verifiedAdultEmails(users) {
  return [];
}
`,
      hints: [
        "Filter first (`verified && age > 17`), then map to `email.toLowerCase()`.",
        "`[...new Set(array)]` removes duplicates and keeps first-seen order.",
      ],
      tests: [
        { description: "basic", call: `verifiedAdultEmails([{ email: "A@x.io", age: 20, verified: true }])`, expected: ["a@x.io"] },
        { description: "filters minors and unverified", call: `verifiedAdultEmails([{ email: "a@x.io", age: 17, verified: true }, { email: "b@x.io", age: 30, verified: false }, { email: "c@x.io", age: 18, verified: true }])`, expected: ["c@x.io"] },
        { description: "matches legacy with duplicates", call: `(() => { const u = [{ email: "Z@x.io", age: 40, verified: true }, { email: "y@x.io", age: 22, verified: true }, { email: "z@X.io", age: 50, verified: true }]; return JSON.stringify(verifiedAdultEmails(u)) === JSON.stringify(legacyEmails(u)) && verifiedAdultEmails(u).length === 2; })()`, expected: true },
        { description: "empty", call: "verifiedAdultEmails([])", expected: [], hidden: true },
      ],
      solution: `function legacyEmails(users) {
  const out = [];
  for (let i = 0; i < users.length; i++) {
    const u = users[i];
    if (u.verified && u.age > 17) {
      const e = u.email.toLowerCase();
      if (out.indexOf(e) === -1) out.push(e);
    }
  }
  return out;
}

function verifiedAdultEmails(users) {
  const emails = users
    .filter((user) => user.verified && user.age > 17)
    .map((user) => user.email.toLowerCase());
  return [...new Set(emails)];
}`,
      explanation: "The pipeline names each step and the `Set` replaces the O(n²) `indexOf` check with O(1) lookups while keeping insertion order. The test comparing both functions on the same input is a miniature characterization test.",
    },
    {
      kind: "code",
      id: "refactor-switch-table",
      title: "Replace a conditional with a lookup table and add a plan",
      difficulty: "medium",
      language: "javascript",
      prompt: `\`monthlyPrice(plan, seats)\` currently uses an if/else chain:

- \`"free"\`: 0
- \`"pro"\`: 12 per seat
- \`"team"\`: 10 per seat, minimum 5 seats billed
- unknown plan: throw \`Error("Unknown plan: <plan>")\`

First refactor it to use a frozen \`PLANS\` lookup table mapping each plan name to a function \`(seats) => price\` (behaviour unchanged), then add a new plan \`"enterprise"\`: 8 per seat with a minimum of 50 seats. The tests check \`PLANS\` is frozen and contains all four plans.`,
      requirements: ["`PLANS` is an `Object.freeze`d object of functions", "`monthlyPrice` has no if/else chain on plan names", "Unknown plans still throw the same message", "Add the enterprise plan"],
      input: `monthlyPrice("team", 2)`,
      expectedOutput: "50",
      starter: `function monthlyPrice(plan, seats) {
  if (plan === "free") return 0;
  else if (plan === "pro") return 12 * seats;
  else if (plan === "team") return 10 * Math.max(seats, 5);
  else throw new Error("Unknown plan: " + plan);
}
`,
      hints: [
        "Create `const PLANS = Object.freeze({ free: () => 0, pro: (seats) => 12 * seats, ... })`.",
        "In `monthlyPrice`, look up `PLANS[plan]`; if it is missing, throw; otherwise call it with `seats`.",
        "Beware of keys inherited from `Object.prototype` such as `\"toString\"`: `Object.hasOwn(PLANS, plan)` is a safer check.",
      ],
      tests: [
        { description: "pro", call: `monthlyPrice("pro", 3)`, expected: 36 },
        { description: "team minimum", call: `monthlyPrice("team", 2)`, expected: 50 },
        { description: "enterprise minimum", call: `monthlyPrice("enterprise", 10)`, expected: 400 },
        { description: "unknown plan", call: `(() => { try { monthlyPrice("gold", 1); return "no error"; } catch (e) { return e.message; } })()`, expected: "Unknown plan: gold" },
        { description: "PLANS frozen with 4 plans", call: `Object.isFrozen(PLANS) && Object.keys(PLANS).sort().join(",")`, expected: "enterprise,free,pro,team" },
        { description: "prototype keys rejected", call: `(() => { try { monthlyPrice("toString", 1); return "no error"; } catch (e) { return e.message; } })()`, expected: "Unknown plan: toString", hidden: true },
      ],
      solution: `const PLANS = Object.freeze({
  free: () => 0,
  pro: (seats) => 12 * seats,
  team: (seats) => 10 * Math.max(seats, 5),
  enterprise: (seats) => 8 * Math.max(seats, 50),
});

function monthlyPrice(plan, seats) {
  if (!Object.hasOwn(PLANS, plan)) throw new Error("Unknown plan: " + plan);
  return PLANS[plan](seats);
}`,
      explanation: "The refactoring step (switch → table) preserved behaviour, and then the feature (enterprise) was a single new entry. `Object.hasOwn` matters: `PLANS[\"toString\"]` would otherwise find `Object.prototype.toString` and return a string instead of throwing. An alternative is a `Map` or an object created with `Object.create(null)`.",
    },
    {
      kind: "self-check",
      id: "plan-refactoring",
      title: "Plan a refactoring as a sequence of safe steps",
      difficulty: "hard",
      language: "text",
      prompt: `You must add a new discount type to \`checkout(cart, user, coupon, isBlackFriday, currency, sendReceipt)\`, a 300-line function with no tests that computes subtotals, applies three kinds of discounts via nested if/else, converts currency with hard-coded rates, saves the order and emails a receipt. Write a step-by-step plan (8–12 steps) that gets you to a state where adding the discount is a one-line change, with each step small, safe and committable.`,
      requirements: ["Start with a safety net", "Each step is a named refactoring or test step", "Behaviour changes are separated from refactoring"],
      hints: ["What must exist before you touch the code?", "Which responsibilities can be extracted first with the least risk? Think: pure calculations before side effects."],
      checklist: [
        "Step 1 writes characterization tests (with the database and email replaced by fakes or captured calls)",
        "Magic exchange rates and discount numbers become named constants",
        "Pure calculations (subtotal, discount, currency conversion) are extracted into functions before touching side effects",
        "The flag argument `sendReceipt` is removed: the caller sends the receipt",
        "Discount branches are replaced by a lookup table or strategy objects",
        "Tests run and a commit happens after every step",
        "Adding the new discount is the final, separate behaviour-changing commit with its own test",
      ],
      solution: `1. Write characterization tests: inject/fake the repository and mailer, record outputs for ~10 representative carts (each discount type, Black Friday, each currency, empty cart). Commit.
2. Rename cryptic locals with the IDE (Rename Symbol). Commit.
3. Replace magic numbers with named constants (EXCHANGE_RATES, BLACK_FRIDAY_RATE...). Commit.
4. Extract Function: calculateSubtotal(cart). Run tests, commit.
5. Extract Function: convertCurrency(amount, currency). Commit.
6. Extract Function: applyDiscounts(subtotal, { user, coupon, isBlackFriday }) (Introduce Parameter Object). Commit.
7. Inside applyDiscounts, replace the nested if/else with guard clauses, then with a DISCOUNT_RULES table of { applies(ctx), apply(amount) }. Commit.
8. Extract saveOrder(order) and remove the sendReceipt flag: checkout returns the order; the caller calls sendReceipt(order). Update callers. Commit.
9. checkout now reads: subtotal -> discounts -> currency -> save. Review the diff as a whole.
10. Switch hats: add a failing test for the new discount, add one entry to DISCOUNT_RULES, make it pass. Commit as feat:.`,
      explanation: "The plan builds a safety net, moves from the lowest-risk changes (renames, constants, pure extractions) to structural changes, and isolates the only behaviour change at the end. Every step can be reviewed and reverted on its own.",
    },
  ],

  quiz: [
    {
      id: "q-refactor-def",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which change is a refactoring?",
      options: [
        "Fixing an off-by-one bug in a loop",
        "Extracting a block into a well-named function with identical behaviour",
        "Adding a new payment method",
        "Changing an error message shown to users",
      ],
      answer: 1,
      optionNotes: ["Fixing a bug changes behaviour (deliberately).", null, "A new feature changes behaviour.", "Visible output changed, so behaviour changed."],
      explanation: "Refactoring changes structure while preserving observable behaviour.",
    },
    {
      id: "q-characterization",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A characterization test asserts what the code *should* do according to the specification.",
      answer: false,
      explanation: "It records what the code *actually* does today, including quirks, so that unintended changes are detected during refactoring.",
    },
    {
      id: "q-failing-step",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You extracted a function and three tests now fail. What is the recommended move?",
      options: ["Update the tests to match the new output", "Undo the step and redo it in smaller steps", "Keep going and fix all failures at the end", "Delete the failing tests"],
      answer: 1,
      explanation: "In refactoring, failing tests mean behaviour changed. Reverting to the last green state and taking smaller steps is faster than debugging a broken refactoring.",
    },
    {
      id: "q-lookup-bug",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "What does `rate(\"constructor\")` return?",
      code: { language: "javascript", code: `const RATES = { std: 1, express: 2 };\nfunction rate(kind) {\n  const r = RATES[kind];\n  if (r === undefined) throw new Error("unknown");\n  return r;\n}` },
      options: ["It throws \"unknown\"", "It returns the `Object` constructor function", "It returns `undefined`", "It returns 0"],
      answer: 1,
      explanation: "Plain objects inherit `constructor`, `toString` and others from `Object.prototype`, so the lookup finds a function. Use `Object.hasOwn(RATES, kind)`, a `Map`, or `Object.create(null)`.",
    },
    {
      id: "q-debt-multi",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are good ways to manage technical debt? (Select all that apply)",
      options: [
        "Track debt items in the backlog with their business cost",
        "Apply the boy-scout rule in code you touch",
        "Schedule a full rewrite every two years",
        "Prioritise complex files that change frequently",
      ],
      answers: [0, 1, 3],
      explanation: "Visibility, continuous repayment and focusing on hot spots work. Periodic rewrites are risky and lose embedded knowledge.",
    },
    {
      id: "q-pipeline-output",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const xs = [1, 2, 3, 4];\nconsole.log(xs.filter((x) => x % 2 === 0).map((x) => x * 10).reduce((a, b) => a + b, 0));` },
      options: ["60", "100", "40", "[ 20, 40 ]"],
      answer: 0,
      explanation: "Keep 2 and 4, multiply to 20 and 40, sum to 60.",
    },
  ],

  recap: [
    "Refactoring changes structure without changing observable behaviour; never mix it with feature work in one step.",
    "Characterization tests record current behaviour so legacy code can be changed safely.",
    "Work in small catalogue steps (extract, inline, rename, parameter object, lookup table, polymorphism, pipeline), testing and committing after each.",
    "Use parallel change (expand, migrate, contract) for public names, APIs and schemas.",
    "Technical debt is the interest on expedient choices: make it visible, repay continuously, focus on hot spots, and avoid big-bang rewrites.",
  ],

  flashcards: [
    { id: "fc-refactoring", kind: "definition", front: "Refactoring", back: "A change to internal structure that makes code easier to understand and modify without changing its observable behaviour." },
    { id: "fc-characterization", kind: "definition", front: "Characterization test", back: "A test that records what existing code currently does (not what it should do), used as a safety net before changing it." },
    { id: "fc-two-hats", kind: "concept", front: "The two hats", back: "At any moment you either add functionality or refactor, never both. Switch hats often, but keep the changes separate." },
    { id: "fc-parallel-change", kind: "interview", front: "Parallel change", back: "Expand (add new form), migrate (move callers), contract (remove old form). Used for renaming public APIs, fields and columns safely." },
    { id: "fc-boy-scout", kind: "concept", front: "Boy-scout rule", back: "Leave the code a little cleaner than you found it: small refactorings in the area you are already changing." },
    { id: "fc-hasown", kind: "mistake", front: "`TABLE[key]` lookup with user input: hidden risk?", back: "Inherited keys like `toString`/`constructor` resolve to functions. Check with `Object.hasOwn(TABLE, key)` or use a `Map`." },
  ],

  references: [
    { label: "Refactoring.com: catalog", url: "https://refactoring.com/catalog/" },
    { label: "Martin Fowler: Definition of refactoring", url: "https://martinfowler.com/bliki/DefinitionOfRefactoring.html" },
    { label: "Martin Fowler: Technical Debt Quadrant", url: "https://martinfowler.com/bliki/TechnicalDebtQuadrant.html" },
    { label: "Martin Fowler: Parallel Change", url: "https://martinfowler.com/bliki/ParallelChange.html" },
    { label: "VS Code: Refactoring", url: "https://code.visualstudio.com/docs/editing/refactoring" },
    { label: "Node.js: Test runner (node:test)", url: "https://nodejs.org/api/test.html" },
    { label: "MDN: Object.hasOwn()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/hasOwn" },
  ],
};

export default refactoringSafely;
