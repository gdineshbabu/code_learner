import type { Lesson } from "@/types/content";

const namingAndFunctions: Lesson = {
  slug: "naming-and-functions",
  title: "Readable Code: Names, Functions and Comments",
  level: "beginner",
  minutes: 40,
  summary: "How to write code that explains itself: intention-revealing names, small single-purpose functions, guard clauses instead of deep nesting, comments that explain why, and automated formatting.",
  objectives: [
    "Choose names that reveal intent, units and type of value without needing a comment",
    "Split a long function into small functions that each do one thing at one level of abstraction",
    "Replace flag arguments and long parameter lists with clearer function signatures",
    "Flatten deeply nested conditionals with guard clauses and early returns",
    "Decide when a comment adds value and when it should be replaced by better code",
  ],
  keyConcepts: ["Intention-revealing names", "Single responsibility of a function", "Level of abstraction", "Flag arguments", "Guard clauses", "Why-comments", "Automated formatting"],

  what: `**Clean code** is code that another developer (including you in six months) can read, understand and change safely with little effort. It is not about clever tricks or the fewest lines: it is about making the *intent* of the code obvious.

This lesson covers the smallest building blocks of readability:

- **Names** for variables, functions, classes and files that say what something is or does.
- **Functions** that are small, do one thing, and read like a sequence of well-named steps.
- **Control flow** that stays flat thanks to guard clauses and early returns.
- **Comments** that explain *why* a decision was made, not *what* the code obviously does.
- **Formatting** that is consistent because a tool (Prettier, ESLint) enforces it, not because people argue about it.`,

  why: `Code is read far more often than it is written: every bug fix, code review, feature and on-call incident starts with someone reading existing code. When names are vague (\`data\`, \`tmp\`, \`handle\`) and functions are 200 lines long, every reader has to re-derive the meaning, and misunderstandings turn into bugs.

In production teams this has a direct cost: slow onboarding, slow reviews, and fear of changing code nobody understands. Readable code reduces the time to fix incidents, makes reviews focus on behaviour instead of deciphering, and lets the codebase keep growing without slowing the team down.`,

  how: `Readability works by **reducing how much a reader must hold in their head** at once. Human working memory holds only a handful of items, so code that forces you to track many variables, nested conditions and hidden side effects quickly overloads it.

Each practice removes load:

1. A good **name** packs a concept into one word, so the reader does not need to inspect the implementation.
2. A **small function** hides details behind a name; the caller reads *what* happens, and only dives into *how* when needed.
3. One **level of abstraction** per function means you never mix "process the order" with "trim whitespace from a string" in the same block.
4. **Guard clauses** handle invalid cases first and exit, so the main logic is not buried inside nested \`if\` blocks.
5. **Comments** capture the knowledge the code cannot express: business rules, trade-offs, links to incidents or specifications.`,

  subtopics: [
    {
      title: "Intention-revealing names",
      body: `A name should answer three questions: *why does it exist, what does it do, how is it used?* If you need a comment to explain a variable, rename the variable instead.

| Weak name | Better name | Why |
|---|---|---|
| \`d\` | \`elapsedDays\` | says what and the unit |
| \`list\` | \`activeUsers\` | says what the items are and which ones |
| \`flag\` | \`isEmailVerified\` | booleans read as a yes/no question |
| \`getData()\` | \`fetchInvoicesForCustomer()\` | verb + specific noun |
| \`timeout = 30\` | \`timeoutMs = 30_000\` | the unit removes a class of bugs |

Conventions in JavaScript: \`camelCase\` for variables and functions, \`PascalCase\` for classes and React components, \`UPPER_SNAKE_CASE\` for module-level constants. Functions are verbs (\`calculateTotal\`), values are nouns (\`total\`), booleans start with \`is\`, \`has\`, \`can\` or \`should\`. Name length should grow with scope: \`i\` is fine for a three-line loop, a module-level export needs a full descriptive name.`,
      code: {
        language: "javascript",
        code: `// Before: what is 86400000? what is d?
const d = (Date.now() - u.c) / 86400000;
if (d > 30 && !u.v) del(u);

// After: the code reads like the business rule
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const accountAgeDays = (Date.now() - user.createdAt) / MS_PER_DAY;
if (accountAgeDays > 30 && !user.isEmailVerified) deleteUnverifiedAccount(user);`,
      },
    },
    {
      title: "Small functions that do one thing",
      body: `A function should do **one thing**, and its name should describe that thing completely. A good test: if you can extract a meaningful sub-function from it with a name that is not just a restatement of the code, it was doing more than one thing.

"Small" is not a line count rule, but functions that fit on one screen (roughly 5–30 lines) are much easier to understand and to test. Small functions also give you **natural seams**: places where you can test, reuse or replace behaviour.

**Command–query separation** helps too: a function either *does* something (changes state, a command) or *answers* something (returns a value, a query), but not both. \`getUser()\` that silently creates a user when it is missing surprises every caller.`,
    },
    {
      title: "One level of abstraction per function",
      body: `Read a well-written top-level function like a table of contents: every line is a step at the same level of detail. When high-level steps (\`chargeCustomer\`) are mixed with low-level details (\`str.trim().toLowerCase()\`, array index arithmetic), the reader keeps switching gears.

This is sometimes called the **stepdown rule**: each function calls functions one level of detail below it, so you can read the file top-down, stopping at the depth you care about.`,
      code: {
        language: "javascript",
        code: `// Mixed levels: business steps and string fiddling together
function registerUser(input) {
  const email = input.email.trim().toLowerCase();
  if (!email.includes("@")) throw new Error("Invalid email");
  const user = { email, name: input.name.trim(), createdAt: Date.now() };
  users.push(user);
  mailer.send(email, "Welcome!");
  return user;
}

// One level: read the steps, dive in only when needed
function registerUser(input) {
  const user = buildUser(input);
  saveUser(user);
  sendWelcomeEmail(user);
  return user;
}`,
      },
    },
    {
      title: "Parameters, flag arguments and options objects",
      body: `Fewer parameters are easier to understand and call correctly. Three positional arguments of the same type (\`createRect(10, 20, 5)\`) are an invitation to swap them.

- A **boolean flag argument** (\`render(page, true)\`) means the function does two things. The call site is unreadable: true *what*? Split it into two functions (\`renderForPrint\`, \`renderForScreen\`) or pass a named option.
- More than about three parameters usually means some of them belong together: pass an **options object** and destructure it, so call sites name every value (\`createUser({ name, email, role })\`).
- Avoid **output parameters** (mutating an argument to return a result): return a new value instead.`,
      code: {
        language: "javascript",
        code: `// Unclear call site
formatPrice(1999, "EUR", true, false);

// Named options: every value is labelled, order does not matter
formatPrice(1999, { currency: "EUR", includeSymbol: true, compact: false });

function formatPrice(cents, { currency = "USD", includeSymbol = true, compact = false } = {}) {
  /* ... */
}`,
      },
    },
    {
      title: "Guard clauses instead of deep nesting",
      body: `Deeply nested \`if/else\` blocks (the "arrow" shape) force the reader to remember every condition on the way in. A **guard clause** checks an exceptional or invalid case at the top of a function and returns (or throws) immediately. What remains is the happy path, at the lowest indentation level.

Guard clauses work best for preconditions: missing input, unauthorised user, empty collections. They make each rule a single readable line and make it easy to add or remove a rule.`,
      code: {
        language: "javascript",
        code: `// Arrow-shaped
function shippingCost(order) {
  if (order) {
    if (order.items.length > 0) {
      if (order.country === "US") {
        return order.total > 50 ? 0 : 5;
      } else {
        return 15;
      }
    } else {
      return 0;
    }
  } else {
    throw new Error("No order");
  }
}

// Guard clauses: flat and scannable
function shippingCost(order) {
  if (!order) throw new Error("No order");
  if (order.items.length === 0) return 0;
  if (order.country !== "US") return 15;
  return order.total > 50 ? 0 : 5;
}`,
      },
    },
    {
      title: "Comments: explain why, not what",
      body: `Good code explains **what** and **how** by itself. Comments are for the things code cannot say:

- **Why** a non-obvious decision was taken ("We retry 3 times because the payment provider returns 503 during deploys").
- **Warnings** about consequences ("Changing this order breaks invoice numbering").
- **References** to specifications, tickets or RFCs.
- **Public API documentation** with JSDoc (\`/** @param ... @returns ... */\`), which editors show on hover.

Bad comments repeat the code (\`i++ // increment i\`), go stale when the code changes (a lying comment is worse than none), or comment out dead code (version control already remembers it). When you feel the urge to write a comment explaining *what* a block does, extract the block into a function named after the comment.`,
      code: {
        language: "javascript",
        code: `// Noise: restates the code
// loop over users
for (const user of users) { /* ... */ }

// Valuable: explains a constraint you could not guess
// The tax authority requires rounding each line item, not the total
// (see VAT directive art. 91), so totals may differ by a cent.
const lineTotals = items.map((item) => roundToCents(item.price * item.qty * VAT_RATE));`,
      },
    },
    {
      title: "Formatting and linters",
      body: `Consistent formatting (indentation, quotes, line length, trailing commas) should never be a code-review topic. Teams delegate it to tools:

- **Prettier** reformats code deterministically on save or in a pre-commit hook, ending style debates.
- **ESLint** (flat config \`eslint.config.js\` since ESLint 9) catches likely bugs and enforces conventions: unused variables, \`no-shadow\`, \`eqeqeq\`, complexity limits (\`complexity\`, \`max-depth\`, \`max-params\`).
- **EditorConfig** keeps basics like indentation and line endings consistent across editors.

Run these in CI (Module 6) so the main branch always passes. Vertical formatting matters too: keep related lines together, separate concepts with a blank line, and place a function's helpers just below it.`,
    },
  ],

  syntax: {
    body: "A compact reference of naming conventions and function shapes in JavaScript.",
    code: {
      language: "javascript",
      code: `const MAX_LOGIN_ATTEMPTS = 5;            // module constant: UPPER_SNAKE_CASE
class InvoiceRepository {}               // class: PascalCase, noun
const activeUsers = [];                  // collection: plural noun
const isExpired = true;                  // boolean: is/has/can/should

function calculateOrderTotal(order) {    // function: verb + noun, camelCase
  if (order.items.length === 0) return 0; // guard clause first
  return sumLineItems(order.items) - order.discount;
}

function createUser({ name, email, role = "member" }) { // options object
  return { name, email, role };
}`,
    },
  },

  examples: [
    {
      id: "rename-for-intent",
      title: "Renaming turns a puzzle into a rule",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Version 1: correct but cryptic
function f(a) {
  const r = [];
  for (const x of a) if (x.s === 1 && x.p > 100) r.push(x.n);
  return r;
}

// Version 2: identical behaviour, names carry the meaning
const STATUS_ACTIVE = 1;
const PREMIUM_THRESHOLD = 100;

function premiumActiveCustomerNames(customers) {
  return customers
    .filter((c) => c.status === STATUS_ACTIVE && c.purchases > PREMIUM_THRESHOLD)
    .map((c) => c.name);
}

const data = [
  { n: "Ada", s: 1, p: 250 },
  { n: "Linus", s: 0, p: 500 },
  { n: "Grace", s: 1, p: 90 },
];
const customers = data.map((d) => ({ name: d.n, status: d.s, purchases: d.p }));

console.log(f(data));
console.log(premiumActiveCustomerNames(customers));`,
      expectedOutput: `[ 'Ada' ]
[ 'Ada' ]`,
      explanation: "Both functions return the same result, but only the second can be understood without running it. The magic values `1` and `100` became named constants, the function name states the business question, and `filter`/`map` express the intent (select, then project) instead of a manual loop.",
    },
    {
      id: "guard-clauses",
      title: "Flattening nested conditions with guard clauses",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function canWithdraw(account, amount) {
  if (!account) return "no account";
  if (account.frozen) return "account frozen";
  if (amount <= 0) return "invalid amount";
  if (amount > account.balance) return "insufficient funds";
  return "ok";
}

const account = { balance: 100, frozen: false };
console.log(canWithdraw(null, 10));
console.log(canWithdraw({ ...account, frozen: true }, 10));
console.log(canWithdraw(account, -5));
console.log(canWithdraw(account, 500));
console.log(canWithdraw(account, 40));`,
      expectedOutput: `no account
account frozen
invalid amount
insufficient funds
ok`,
      explanation: "Each rule is one line, checked in order, and exits immediately. The equivalent nested version would need four levels of indentation and an `else` for every branch. Adding a new rule (for example a daily limit) is a one-line change in an obvious place.",
    },
    {
      id: "extract-steps",
      title: "One level of abstraction: a report built from named steps",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const orders = [
  { id: 1, customer: "ada", items: [{ price: 20, qty: 2 }], status: "paid" },
  { id: 2, customer: "bob", items: [{ price: 5, qty: 1 }], status: "cancelled" },
  { id: 3, customer: "ada", items: [{ price: 10, qty: 3 }], status: "paid" },
];

// Top level reads like a summary of the algorithm
function revenueReport(orders) {
  const paid = onlyPaid(orders);
  const totals = totalsByCustomer(paid);
  return formatReport(totals);
}

// Each helper sits one level of detail lower
function onlyPaid(orders) {
  return orders.filter((o) => o.status === "paid");
}

function orderTotal(order) {
  return order.items.reduce((sum, item) => sum + item.price * item.qty, 0);
}

function totalsByCustomer(orders) {
  const totals = {};
  for (const order of orders) {
    totals[order.customer] = (totals[order.customer] ?? 0) + orderTotal(order);
  }
  return totals;
}

function formatReport(totals) {
  return Object.entries(totals).map(([customer, total]) => customer + ": " + total.toFixed(2));
}

console.log(revenueReport(orders));`,
      expectedOutput: `[ 'ada: 70.00' ]`,
      explanation: "`revenueReport` contains no loops, arithmetic or formatting: just three named steps. Each helper is small enough to test on its own, and a change to formatting (say, adding a currency) touches only `formatReport`. This is the stepdown rule in action.",
    },
    {
      id: "flag-argument",
      title: "Replacing a boolean flag with explicit functions",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Before: what does true mean at the call site?
function formatName(user, formal) {
  return formal ? user.title + " " + user.last : user.first;
}
console.log(formatName({ first: "Ada", last: "Lovelace", title: "Countess" }, true));

// After: two intention-revealing functions
function formalName(user) {
  return user.title + " " + user.last;
}
function casualName(user) {
  return user.first;
}

const ada = { first: "Ada", last: "Lovelace", title: "Countess" };
console.log(formalName(ada));
console.log(casualName(ada));`,
      expectedOutput: `Countess Lovelace
Countess Lovelace
Ada`,
      explanation: "A boolean parameter signals that a function has two behaviours. Splitting it makes each call site self-describing and lets each function evolve independently. When the flag is genuinely a configuration value, use a named option (`{ formal: true }`) instead of a bare `true`.",
    },
    {
      id: "jsdoc-why",
      title: "Real-world: documenting a public function with JSDoc and a why-comment",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `/**
 * Splits an amount in cents into equal instalments.
 * The remainder is added to the first instalments, so the parts always sum to the total.
 * @param {number} totalCents - Integer amount in cents.
 * @param {number} count - Number of instalments (>= 1).
 * @returns {number[]} Instalment amounts in cents.
 */
function splitIntoInstalments(totalCents, count) {
  if (!Number.isInteger(totalCents)) throw new Error("totalCents must be an integer");
  if (count < 1) throw new Error("count must be >= 1");

  // Money is handled in integer cents: floating point (0.1 + 0.2) would lose a cent.
  const base = Math.floor(totalCents / count);
  const remainder = totalCents % count;
  return Array.from({ length: count }, (_, i) => base + (i < remainder ? 1 : 0));
}

console.log(splitIntoInstalments(1000, 3));
console.log(splitIntoInstalments(999, 4).reduce((a, b) => a + b, 0));
try {
  splitIntoInstalments(10.5, 2);
} catch (err) {
  console.log(err.message);
}`,
      expectedOutput: `[ 334, 333, 333 ]
999
totalCents must be an integer`,
      explanation: "The JSDoc block documents the contract (units, ranges, return value) and shows up in editor tooltips; TypeScript can even type-check JavaScript using it. The inline comment explains *why* integers are used, which the code alone cannot say. Guard clauses enforce the documented preconditions.",
    },
  ],

  internals: `### Why these rules work: cognitive load

- **Working memory** is small (often quoted as about 4 "chunks"). Every unnamed concept, open condition or mutable variable in scope occupies a slot. Names and functions let a reader replace many details with a single chunk.
- **Engines do not care, humans do.** Modern JavaScript engines (V8 in Chrome and Node.js 24) inline small functions during JIT compilation, so splitting code into small functions almost never costs runtime performance. Minifiers rename everything to one letter for production bundles anyway, so long names cost nothing for users.
- **Tools build on names.** Editors, "find all references", stack traces and logs show function names. A stack trace of \`validateCoupon → applyDiscount → checkout\` tells you what failed; \`anonymous → handle → process\` does not.
- **Linters measure complexity.** ESLint's \`complexity\` rule counts *cyclomatic complexity*: the number of independent paths through a function (each \`if\`, \`&&\`, \`||\`, \`case\`, loop adds one). High values correlate with defects and require more tests to cover every path.`,

  mistakes: [
    {
      title: "Encoding types or noise words in names",
      explanation: "Hungarian prefixes (`strName`, `arrUsers`) and noise words (`userData`, `theInfo`, `manager`, `doStuff`) add length without meaning. Say what the value represents.",
      wrong: { language: "javascript", code: `const arrUserData = getUserInfoData();\nfunction doProcess(obj) { /* ... */ }` },
      right: { language: "javascript", code: `const subscribers = fetchSubscribers();\nfunction sendRenewalReminder(subscriber) { /* ... */ }` },
    },
    {
      title: "Functions with hidden side effects",
      explanation: "A function named like a query that also changes state surprises callers and causes bugs that only appear when the call order changes.",
      wrong: { language: "javascript", code: `function checkPassword(user, password) {\n  const ok = hash(password) === user.passwordHash;\n  if (ok) session.start(user); // hidden side effect!\n  return ok;\n}` },
      right: { language: "javascript", code: `function isPasswordCorrect(user, password) {\n  return hash(password) === user.passwordHash;\n}\n// caller decides: if (isPasswordCorrect(user, pw)) session.start(user);` },
    },
    {
      title: "Comments that lie",
      explanation: "Code changes, comments often do not. A stale comment misleads the next reader. Prefer self-explanatory code, and update or delete comments in the same change that alters the behaviour.",
      wrong: { language: "javascript", code: `// Returns users sorted by name\nfunction listUsers() {\n  return users.sort((a, b) => a.createdAt - b.createdAt);\n}` },
      right: { language: "javascript", code: `function listUsersByCreationDate() {\n  return [...users].sort((a, b) => a.createdAt - b.createdAt);\n}` },
    },
    {
      title: "Splitting so aggressively that the flow is lost",
      explanation: "Extracting every line into a one-line function with a name that just repeats the code (`addOne(x)`) adds indirection without abstraction. Extract when the name says more than the code, or when it hides a detail the caller does not need.",
    },
  ],

  bestPractices: [
    "Name things for what they mean in the domain (`invoice`, `overdueDays`), include units in names (`timeoutMs`), and phrase booleans as questions (`isActive`).",
    "Keep functions small and focused; the top-level function should read like a list of steps at one level of abstraction.",
    "Prefer guard clauses for preconditions and keep the happy path at the lowest indentation level.",
    "Avoid boolean flag parameters; use separate functions or a named options object.",
    "Write comments for *why*, warnings and public API docs (JSDoc); delete commented-out code, Git keeps history.",
    "Automate formatting with Prettier and catch problems with ESLint in the editor, in a pre-commit hook and in CI.",
  ],

  interview: [
    {
      question: "What makes a good variable or function name?",
      answer: "It reveals intent: it says what the value represents or what the function does, in domain language, with units where relevant (`timeoutMs`). Functions are verbs, values are nouns, booleans read as questions (`isValid`). Length scales with scope: short names for tiny scopes, descriptive names for exported or long-lived things. If a name needs a comment to be understood, it is the wrong name.",
      level: "beginner",
    },
    {
      question: "When are comments appropriate, and when are they a code smell?",
      answer: "Appropriate: explaining *why* (business rules, trade-offs, workarounds with ticket links), warning about consequences, and documenting public APIs with JSDoc. A smell: comments that restate what the code does, commented-out code, or long comments explaining a confusing block. In those cases, rename or extract a well-named function so the code explains itself.",
      level: "beginner",
    },
    {
      question: "What is a guard clause and why use it?",
      answer: "A check at the start of a function that handles an invalid or special case and returns or throws immediately. It removes nesting, keeps each rule on one line, and leaves the main logic (the happy path) unindented and easy to follow. It also makes preconditions explicit and easy to test.",
      level: "beginner",
    },
    {
      question: "Does splitting code into many small functions hurt performance?",
      answer: "Rarely in practice. JIT compilers such as V8's TurboFan and Maglev inline small, hot functions, removing the call overhead. Readability and correctness gains far outweigh a few nanoseconds; optimise only after profiling shows a real hotspot.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "guard-clause-discount",
      title: "Rewrite nested conditions with guard clauses",
      difficulty: "easy",
      language: "javascript",
      prompt: `The starter \`discountPercent(customer)\` is deeply nested and has a bug: customers with **exactly** 10 orders should get 10%. Rewrite it with guard clauses so these rules apply in order:

1. No customer (\`null\`/\`undefined\`) → \`0\`
2. Blocked customer (\`blocked: true\`) → \`0\`
3. Employee (\`isEmployee: true\`) → \`30\`
4. \`orders >= 10\` → \`10\`
5. Otherwise → \`0\``,
      requirements: ["Use guard clauses (no nested if/else)", "Rules are checked in the listed order", "Exactly 10 orders gets 10%"],
      input: "discountPercent({ orders: 10 })",
      expectedOutput: "10",
      starter: `function discountPercent(customer) {
  if (customer) {
    if (!customer.blocked) {
      if (customer.isEmployee) {
        return 30;
      } else {
        if (customer.orders > 10) {
          return 10;
        } else {
          return 0;
        }
      }
    } else {
      return 0;
    }
  } else {
    return 0;
  }
}
`,
      hints: [
        "Start with the cases that return 0 early: missing customer, then blocked.",
        "After the guards, each remaining rule is one `if (...) return ...;` line.",
        "Check the comparison: 'at least 10' is `>= 10`.",
      ],
      tests: [
        { description: "no customer", call: "discountPercent(null)", expected: 0 },
        { description: "exactly 10 orders", call: "discountPercent({ orders: 10 })", expected: 10 },
        { description: "employee", call: "discountPercent({ isEmployee: true, orders: 0 })", expected: 30 },
        { description: "blocked employee", call: "discountPercent({ blocked: true, isEmployee: true, orders: 50 })", expected: 0 },
        { description: "few orders", call: "discountPercent({ orders: 3 })", expected: 0, hidden: true },
      ],
      solution: `function discountPercent(customer) {
  if (!customer) return 0;
  if (customer.blocked) return 0;
  if (customer.isEmployee) return 30;
  if (customer.orders >= 10) return 10;
  return 0;
}`,
      explanation: "Each business rule is now one line in priority order, which also made the off-by-one bug (`> 10` vs `>= 10`) easy to spot. Readable code makes bugs visible.",
    },
    {
      kind: "code",
      id: "extract-functions-receipt",
      title: "Extract well-named functions from a long one",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`receipt(items)\` where each item is \`{ name, priceCents, qty }\`. Return an array of lines:

- one line per item: \`"<name> x<qty>: <amount>"\` where amount is \`priceCents * qty\` formatted as dollars with 2 decimals (e.g. \`"12.50"\`)
- a final line \`"TOTAL: <amount>"\`

Structure the code as small functions: at least \`formatCents(cents)\`, \`lineTotal(item)\` and \`receipt(items)\`. Tests also call \`formatCents\` directly.`,
      requirements: ["`formatCents(1250)` returns `\"12.50\"`", "`receipt` returns an array of strings", "Total line is last", "Use integer cents for arithmetic"],
      input: `receipt([{ name: "Tea", priceCents: 250, qty: 2 }])`,
      expectedOutput: `[ 'Tea x2: 5.00', 'TOTAL: 5.00' ]`,
      starter: `function formatCents(cents) {
  return String(cents);
}

function receipt(items) {
  return [];
}
`,
      hints: [
        "`(cents / 100).toFixed(2)` turns 1250 into \"12.50\".",
        "`lineTotal(item)` is just `item.priceCents * item.qty`.",
        "Map items to lines, sum the line totals with `reduce`, then push the TOTAL line.",
      ],
      tests: [
        { description: "formatCents", call: "formatCents(1250)", expected: "12.50" },
        { description: "single item", call: `receipt([{ name: "Tea", priceCents: 250, qty: 2 }])`, expected: ["Tea x2: 5.00", "TOTAL: 5.00"] },
        { description: "two items", call: `receipt([{ name: "Pen", priceCents: 199, qty: 3 }, { name: "Pad", priceCents: 450, qty: 1 }])`, expected: ["Pen x3: 5.97", "Pad x1: 4.50", "TOTAL: 10.47"] },
        { description: "empty", call: "receipt([])", expected: ["TOTAL: 0.00"], hidden: true },
      ],
      solution: `function formatCents(cents) {
  return (cents / 100).toFixed(2);
}

function lineTotal(item) {
  return item.priceCents * item.qty;
}

function formatLine(item) {
  return item.name + " x" + item.qty + ": " + formatCents(lineTotal(item));
}

function receipt(items) {
  const total = items.reduce((sum, item) => sum + lineTotal(item), 0);
  return [...items.map(formatLine), "TOTAL: " + formatCents(total)];
}`,
      explanation: "`receipt` now reads as two steps (lines, then total) and each helper has one job. Because arithmetic stays in integer cents and conversion to dollars happens only in `formatCents`, there are no floating-point rounding surprises.",
    },
    {
      kind: "self-check",
      id: "review-names-comments",
      title: "Review names and comments",
      difficulty: "medium",
      language: "javascript",
      prompt: `Rewrite this snippet so it needs no comments, keeping one comment only if it explains *why*.

\`\`\`js
// check if user can post
function chk(u, t) {
  // u.r is role, 2 = admin
  if (u.r == 2) return true;
  // 86400000 = 1 day
  if (Date.now() - u.c < 86400000) return false; // new accounts cannot post to stop spam
  return t.length < 500;
}
\`\`\``,
      requirements: ["Rename the function and parameters", "Replace magic numbers with named constants", "Keep only comments that explain why"],
      hints: ["What question does the function answer? Name it like a boolean question.", "Roles, one day in ms, and 500 are all constants worth naming."],
      checklist: [
        "Function is named like `canPublishPost(user, text)`",
        "`2`, `86400000` and `500` are named constants (`ROLE_ADMIN`, `MS_PER_DAY`, `MAX_POST_LENGTH`)",
        "`==` replaced with `===`",
        "Only the anti-spam reason survives as a comment",
        "Behaviour is unchanged",
      ],
      solution: `const ROLE_ADMIN = 2;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MAX_POST_LENGTH = 500;

function canPublishPost(user, text) {
  if (user.role === ROLE_ADMIN) return true;
  // Accounts younger than a day cannot post: most spam comes from fresh sign-ups.
  if (accountAgeMs(user) < MS_PER_DAY) return false;
  return text.length < MAX_POST_LENGTH;
}

function accountAgeMs(user) {
  return Date.now() - user.createdAt;
}`,
      explanation: "The *what* comments disappeared because names now carry that information. The *why* comment (anti-spam) survives because no name could express the business reason.",
    },
  ],

  quiz: [
    {
      id: "q-best-name",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "A variable holds the number of milliseconds to wait before retrying a request. Which name is best?",
      options: ["`t`", "`retryDelayMs`", "`retryData`", "`intRetry`"],
      answer: 1,
      optionNotes: ["Single letters are only fine in tiny scopes.", null, "\"Data\" is a noise word and hides the unit.", "Type prefixes add noise and still omit the unit."],
      explanation: "`retryDelayMs` says what the value is for and its unit, preventing seconds-vs-milliseconds bugs.",
    },
    {
      id: "q-flag-arg",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You see `exportReport(report, true, false)` in a code review. What is the most useful suggestion?",
      options: ["Add a comment above the call", "Replace the booleans with separate functions or a named options object", "Convert the booleans to 1 and 0", "Make the booleans global variables"],
      answer: 1,
      explanation: "Bare booleans make call sites unreadable and indicate a function that does several things. Separate functions or `{ includeCharts: true, compress: false }` name each choice.",
    },
    {
      id: "q-comment-why",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Commented-out code should be kept in the file in case it is needed later.",
      answer: false,
      explanation: "Version control already keeps the history. Commented-out code goes stale, confuses readers and gets copied by mistake. Delete it.",
    },
    {
      id: "q-guard-output",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this print?",
      code: { language: "javascript", code: `function label(n) {\n  if (n < 0) return "negative";\n  if (n === 0) return "zero";\n  return "positive";\n}\nconsole.log(label(0), label(-3));` },
      options: ["zero negative", "positive negative", "zero zero", "negative zero"],
      answer: 0,
      explanation: "Guard clauses are checked top to bottom: `0` is not negative, then matches `n === 0`. `-3` returns at the first guard.",
    },
    {
      id: "q-side-effect-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Users report their cart is emptied when they just open the cart page. Which function is the likely culprit?",
      code: { language: "javascript", code: `function getCartTotal(cart) {\n  const total = cart.items.reduce((s, i) => s + i.price, 0);\n  cart.items = [];\n  return total;\n}` },
      options: ["The reduce callback", "`getCartTotal` has a hidden side effect: it clears the cart", "`return total` should be first", "Nothing, the code is correct"],
      answer: 1,
      explanation: "A query named `get...` must not change state. Command-query separation says a function either returns information or changes state, not both.",
    },
    {
      id: "q-practices-multi",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these improve readability? (Select all that apply)",
      options: ["Keeping one level of abstraction per function", "Letting Prettier format code automatically", "Adding `// add one` above `count++`", "Naming booleans like `hasAccess`"],
      answers: [0, 1, 3],
      explanation: "Restating the code in a comment adds noise. The other three reduce what the reader has to decode.",
    },
  ],

  recap: [
    "Readable code minimises what a reader must keep in mind: names and functions compress details into concepts.",
    "Names reveal intent and units; functions are verbs, values are nouns, booleans are questions.",
    "Functions should do one thing at one level of abstraction; avoid flag arguments and hidden side effects.",
    "Guard clauses handle special cases first and keep the happy path flat.",
    "Comments explain why; formatting is automated with Prettier and ESLint.",
  ],

  flashcards: [
    { id: "fc-guard", kind: "definition", front: "Guard clause", back: "An early `return`/`throw` at the top of a function that handles an invalid or special case, so the main logic is not nested." },
    { id: "fc-cqs", kind: "concept", front: "Command-query separation", back: "A function either changes state (command) or returns information (query), never both." },
    { id: "fc-flag", kind: "mistake", front: "`render(page, true)`: what is wrong?", back: "A boolean flag argument: the call site is unreadable and the function does two things. Split it or use a named option." },
    { id: "fc-comment", kind: "concept", front: "What should comments explain?", back: "*Why*: business rules, trade-offs, warnings, references. The code itself should say *what* and *how*." },
    { id: "fc-abstraction", kind: "interview", front: "Stepdown rule", back: "Each function reads as steps at one level of abstraction and calls helpers one level lower, so a file reads top-down like a narrative." },
  ],

  references: [
    { label: "MDN: JavaScript guide, functions", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Functions" },
    { label: "ESLint: rules reference (complexity, max-depth, max-params)", url: "https://eslint.org/docs/latest/rules/" },
    { label: "Prettier: rationale", url: "https://prettier.io/docs/rationale" },
    { label: "JSDoc: getting started", url: "https://jsdoc.app/about-getting-started" },
    { label: "Martin Fowler: FunctionLength", url: "https://martinfowler.com/bliki/FunctionLength.html" },
  ],
};

export default namingAndFunctions;
