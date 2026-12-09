import type { Lesson } from "@/types/content";

const testingFundamentals: Lesson = {
  slug: "testing-fundamentals",
  title: "Testing Fundamentals: Levels, the Pyramid and Good Tests",
  level: "intermediate",
  minutes: 40,
  summary: "Why automated tests exist, the difference between unit, integration, contract and end-to-end tests, how to balance them, how to structure a test with Arrange-Act-Assert, and what code coverage does and does not tell you.",
  objectives: [
    "Explain what an automated test is and the risks it reduces in production software",
    "Distinguish unit, integration, contract and end-to-end tests by scope, speed and confidence",
    "Compare the test pyramid and the testing trophy and choose a balance for a given system",
    "Write readable tests with the Arrange-Act-Assert structure",
    "Recognise the properties of a good test and the limits of code coverage",
  ],
  keyConcepts: ["Automated test", "Unit test", "Integration test", "End-to-end test", "Contract test", "Test pyramid", "Testing trophy", "Arrange-Act-Assert", "Code coverage", "Regression"],

  what: `An **automated test** is a small program that runs your code with known inputs and checks that the result matches an expectation. If the expectation holds the test **passes**; if it does not, the test **fails** and tells you exactly which behaviour broke.

Tests are grouped by **how much of the system they exercise**:

- **Unit tests** check one small piece (a function, a class, a module) in isolation, in milliseconds.
- **Integration tests** check that several pieces work together: your service with a real database, your HTTP handler with its router and validation.
- **End-to-end (E2E) tests** drive the whole running application the way a user would, for example through a browser.
- **Contract tests** check that two independently deployed services still agree on the shape of the messages they exchange.

A **test suite** is the collection of all these tests, run by a **test runner** such as Node's built-in \`node:test\`, Vitest, Jest or Playwright.`,

  why: `Every change to a codebase risks breaking something that used to work: a **regression**. Without tests the only way to find regressions is manual checking, which is slow, boring, and skipped under deadline pressure, so bugs reach users. Production incidents caused by a one-line change to a function "nobody uses" are among the most common in the industry.

A good test suite gives a team three things: **confidence to change code** (refactoring, upgrading dependencies, adding features), **fast feedback** (a failing test in seconds on a laptop or in CI is far cheaper than a bug report from a customer), and **executable documentation** (tests show how code is meant to be used and which edge cases matter). Teams that deploy many times a day can only do so because automated tests run on every commit.`,

  how: `Every test, whatever the tool, follows the same mechanism:

1. **Set up** a known state: create inputs, objects, fake dependencies or seed a database.
2. **Exercise** the code under test: call the function, send the HTTP request, click the button.
3. **Verify** the outcome with an **assertion**: a check that throws (or records a failure) when actual and expected differ.
4. **Tear down** anything the test created so the next test starts clean.

A **test runner** discovers test files, runs each test (often in parallel processes or workers), catches assertion errors, and reports passes and failures with an exit code. A non-zero exit code is what makes a CI pipeline go red and block a merge (Module 6). Assertion libraries such as \`node:assert\` or Vitest's \`expect\` simply throw an \`Error\` with a helpful message when a check fails; the runner catches it and marks that test as failed without stopping the others.`,

  subtopics: [
    {
      title: "Unit, integration, end-to-end and contract tests",
      body: `| Level | Scope | Typical speed | What it catches | What it misses |
|---|---|---|---|---|
| Unit | one function/class, dependencies replaced | 1-10 ms | logic errors, edge cases | wiring, configuration, real I/O |
| Integration | several modules + real infrastructure (DB, queue, HTTP layer) | 50 ms - seconds | wrong SQL, serialization, framework config | UI flows, cross-service issues |
| End-to-end | whole deployed app through its real interface | seconds - minutes | broken user journeys, deployment problems | precise cause of a failure |
| Contract | the agreed request/response shape between two services | fast | a provider changing an API a consumer depends on | business logic |

The levels are a spectrum, not strict boxes. What matters is the trade-off: **wider scope gives more confidence that the real system works, but costs speed, determinism and precise failure messages.** A failing unit test points at a function; a failing E2E test says "checkout is broken somewhere".`,
    },
    {
      title: "The test pyramid and the testing trophy",
      body: `The **test pyramid** (Mike Cohn, popularised by Martin Fowler) recommends *many* fast unit tests, *fewer* integration tests and *very few* E2E tests, because higher tests are slower and more brittle.

The **testing trophy** (Kent C. Dodds) argues that for typical web applications most value comes from **integration tests**, with a base of **static analysis** (TypeScript, ESLint) catching typos and type errors for free, unit tests for complex pure logic, and a thin layer of E2E tests on top.

Both agree on the important part: **do not build an "ice-cream cone"** where most testing is manual or E2E. Choose the balance by asking where bugs actually come from in *your* system. A pricing engine full of rules deserves many unit tests; a CRUD API whose bugs live in SQL and validation deserves integration tests against a real PostgreSQL.`,
      code: {
        language: "text",
        code: `   Test pyramid                Testing trophy
                                  ___
      /\\    E2E (few)            (E2E)
     /  \\                     [ Integration ]   <- most tests
    /----\\  Integration        (   Unit    )
   /      \\                  ___Static_____
  /--------\\ Unit (many)      (types, lint)`,
      },
    },
    {
      title: "Arrange-Act-Assert",
      body: `**Arrange-Act-Assert (AAA)**, also called *Given-When-Then*, is the standard layout of a single test:

- **Arrange**: build the inputs and the system under test.
- **Act**: perform exactly one action, the behaviour being tested.
- **Assert**: check the observable result.

Keeping the three parts visually separate (a blank line or comment between them) makes a test readable at a glance. If the *Act* section has several unrelated actions, the test checks more than one behaviour: split it. If the *Arrange* section is huge, the code under test probably has too many dependencies, which is a design signal (see SOLID in Module 3).`,
      code: {
        language: "javascript",
        code: `import { test } from "node:test";
import assert from "node:assert/strict";
import { applyCoupon } from "./cart.js";

test("applyCoupon takes 10% off with SAVE10", () => {
  // Arrange
  const cart = { items: [{ price: 2000, qty: 2 }] };

  // Act
  const total = applyCoupon(cart, "SAVE10");

  // Assert
  assert.equal(total, 3600);
});`,
      },
    },
    {
      title: "What makes a good test",
      body: `Good tests share a few properties (sometimes summarised as **FIRST**: Fast, Isolated, Repeatable, Self-validating, Timely):

- **Fast**: developers only run tests that finish quickly. A unit suite should run in seconds.
- **Isolated**: a test does not depend on another test running first or on shared mutable state. Tests can run in any order and in parallel.
- **Deterministic (repeatable)**: same code, same result, every time. No real clocks, random numbers or network calls without control (Lesson 2 shows how).
- **Self-validating**: the test decides pass/fail itself; nobody reads logs to check.
- **Tests behaviour, not implementation**: assert on outputs and observable effects, not on private fields or the order of internal calls. A refactor that keeps behaviour identical should not break any test.
- **One reason to fail**: a clear name and focused assertions so a failure explains itself.`,
    },
    {
      title: "Code coverage and its limits",
      body: `**Code coverage** measures which lines, branches or functions ran during the tests. Node 24 can report it with \`node --test --experimental-test-coverage\`; Vitest uses V8's built-in coverage (\`vitest run --coverage\`).

Coverage is useful for finding **untested code**: a 0% file is a clear gap. But high coverage does **not** prove the tests are good. A test that calls every function and asserts nothing has 100% coverage and catches nothing. Coverage only says code *ran*, not that its *results were checked* or that the important input combinations were tried.

Treat coverage as a flashlight, not a target. Many teams set a modest floor (for example 70-80% on business logic) to prevent large untested areas, and use **mutation testing** (Lesson 3) when they want to measure how well tests actually detect bugs.`,
    },
    {
      title: "Test runners in the JavaScript ecosystem",
      body: `- **\`node:test\`** (stable since Node 20, built into Node 24 LTS): zero dependencies, \`node --test\` discovers \`*.test.js\` files, supports subtests, mocking (\`mock.fn\`, \`mock.timers\`), watch mode and coverage. Great for libraries and backends.
- **Vitest**: Vite-powered, Jest-compatible API (\`describe\`, \`it\`, \`expect\`, \`vi.fn\`), native TypeScript and ESM, very fast watch mode. The default choice for Vite/React projects.
- **Jest**: the long-time standard, still common in existing codebases and React Native.
- **Playwright**: drives real Chromium, Firefox and WebKit for E2E tests, with auto-waiting locators, traces and parallel workers.

The concepts in this module (AAA, test doubles, TDD) are identical across all of them; only the function names differ.`,
      code: {
        language: "javascript",
        filename: "checkout.spec.js",
        code: `// Playwright end-to-end test (runs against a real browser)
import { test, expect } from "@playwright/test";

test("guest can buy a book", async ({ page }) => {
  await page.goto("http://localhost:3000/books/1");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.getByRole("link", { name: "Checkout" }).click();
  await page.getByLabel("Email").fill("ada@example.com");
  await page.getByRole("button", { name: "Pay" }).click();
  await expect(page.getByText("Order confirmed")).toBeVisible();
});`,
      },
    },
  ],

  syntax: {
    body: "The same unit test written for the three most common JavaScript runners. Only the imports and assertion style differ.",
    code: {
      language: "javascript",
      code: `// node:test (Node 24, no install):  node --test
import { describe, it } from "node:test";
import assert from "node:assert/strict";

describe("sum", () => {
  it("adds two numbers", () => {
    assert.equal(sum(2, 3), 5);
  });
});

// Vitest (npm i -D vitest):  npx vitest
import { describe, it, expect } from "vitest";

describe("sum", () => {
  it("adds two numbers", () => {
    expect(sum(2, 3)).toBe(5);
  });
});

// Jest uses the same describe/it/expect API as Vitest, as globals.`,
    },
  },

  examples: [
    {
      id: "mini-harness-aaa",
      title: "A tiny test harness and Arrange-Act-Assert",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A test runner is just: run a function, catch errors, report.
const results = [];
function test(name, fn) {
  try {
    fn();
    results.push("PASS " + name);
  } catch (err) {
    results.push("FAIL " + name + ": " + err.message);
  }
}
function assertEqual(actual, expected) {
  if (actual !== expected) {
    throw new Error("expected " + JSON.stringify(expected) + " but got " + JSON.stringify(actual));
  }
}

// Code under test
function formatPrice(cents) {
  return "$" + (cents / 100).toFixed(2);
}

test("formats whole dollars", () => {
  // Arrange
  const cents = 500;
  // Act
  const result = formatPrice(cents);
  // Assert
  assertEqual(result, "$5.00");
});
test("formats cents", () => assertEqual(formatPrice(1999), "$19.99"));
test("formats refunds", () => assertEqual(formatPrice(-250), "-$2.50"));

results.forEach((line) => console.log(line));`,
      expectedOutput: `PASS formats whole dollars
PASS formats cents
FAIL formats refunds: expected "-$2.50" but got "$-2.50"`,
      explanation: "Real runners such as `node:test` and Vitest do the same thing at their core: call each test function, catch the error thrown by a failed assertion, and keep going. The third test found a real bug (negative amounts are formatted as `$-2.50`) and its message says exactly what was expected and what happened, which is what makes a test useful.",
    },
    {
      id: "unit-vs-integration",
      title: "Unit test vs integration test of the same feature",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const results = [];
function test(name, fn) {
  try { fn(); results.push("PASS " + name); }
  catch (err) { results.push("FAIL " + name + ": " + err.message); }
}
function assertEqual(a, b) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(JSON.stringify(a) + " !== " + JSON.stringify(b));
}

// Pure business rule: easy to unit test
function orderTotal(items, taxRate) {
  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  return Math.round(subtotal * (1 + taxRate));
}

// Service that wires the rule to storage
class InMemoryOrderRepo {
  constructor() { this.rows = new Map(); this.nextId = 1; }
  save(order) { const id = this.nextId++; this.rows.set(id, { id, ...order }); return id; }
  find(id) { return this.rows.get(id) ?? null; }
}
class OrderService {
  constructor(repo, taxRate) { this.repo = repo; this.taxRate = taxRate; }
  place(customer, items) {
    if (items.length === 0) throw new Error("empty order");
    return this.repo.save({ customer, total: orderTotal(items, this.taxRate) });
  }
}

// Unit: one function, no collaborators
test("unit: total includes tax", () => {
  assertEqual(orderTotal([{ price: 1000, qty: 2 }], 0.2), 2400);
});

// Integration: service + repository together, checked through the public API
test("integration: placed order can be read back", () => {
  const repo = new InMemoryOrderRepo();
  const service = new OrderService(repo, 0.2);
  const id = service.place("ada", [{ price: 500, qty: 1 }]);
  assertEqual(repo.find(id), { id: 1, customer: "ada", total: 600 });
});

test("integration: empty orders are rejected", () => {
  const service = new OrderService(new InMemoryOrderRepo(), 0.2);
  let message = "no error";
  try { service.place("ada", []); } catch (e) { message = e.message; }
  assertEqual(message, "empty order");
});

results.forEach((r) => console.log(r));`,
      expectedOutput: `PASS unit: total includes tax
PASS integration: placed order can be read back
PASS integration: empty orders are rejected`,
      explanation: "The unit test pins down the pricing rule with no setup at all. The integration tests exercise the service and repository together and check the result through the same API production code uses. In a real project the integration test would use a real PostgreSQL (for example in a Docker container) instead of the in-memory map, because that is where SQL and mapping bugs hide.",
    },
    {
      id: "behaviour-not-implementation",
      title: "Brittle test vs behaviour test across a refactor",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function check(name, fn) {
  try { fn(); console.log("PASS", name); }
  catch (err) { console.log("FAIL", name, "-", err.message); }
}

// Version 1: caches results in a public-looking field
class PriceListV1 {
  constructor(prices) { this.prices = prices; this._cache = {}; }
  priceOf(sku) {
    if (!(sku in this._cache)) this._cache[sku] = this.prices[sku] ?? 0;
    return this._cache[sku];
  }
}

// Version 2 after a refactor: same behaviour, no cache field
class PriceListV2 {
  constructor(prices) { this.lookup = new Map(Object.entries(prices)); }
  priceOf(sku) { return this.lookup.get(sku) ?? 0; }
}

for (const PriceList of [PriceListV1, PriceListV2]) {
  console.log("--", PriceList.name);
  const list = new PriceList({ apple: 50, pear: 70 });

  check("brittle: caches the lookup", () => {
    list.priceOf("apple");
    if (!list._cache || list._cache.apple !== 50) throw new Error("cache not filled");
  });

  check("behaviour: known and unknown skus", () => {
    if (list.priceOf("pear") !== 70) throw new Error("wrong pear price");
    if (list.priceOf("kiwi") !== 0) throw new Error("unknown sku should cost 0");
  });
}`,
      expectedOutput: `-- PriceListV1
PASS brittle: caches the lookup
PASS behaviour: known and unknown skus
-- PriceListV2
FAIL brittle: caches the lookup - cache not filled
PASS behaviour: known and unknown skus`,
      explanation: "Both versions behave identically for every caller, yet the brittle test fails after the refactor because it inspected a private detail. Tests coupled to implementation punish refactoring, so teams stop refactoring. The behaviour test survived because it only used the public `priceOf` method, which is the contract callers rely on.",
    },
    {
      id: "coverage-lies",
      title: "100% line coverage with a bug still inside",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Spec: members get 10% off, orders over 100 get 20% off,
// and the two discounts stack (a member over 100 gets 30%).
function discountedTotal(total, isMember) {
  let rate = 0;
  if (isMember) rate = 0.1;
  if (total > 100) rate = 0.2; // bug: overwrites instead of adding
  return Math.round(total * (1 - rate));
}

// These two tests execute every line (100% line coverage)...
console.log(discountedTotal(50, true) === 45);
console.log(discountedTotal(200, false) === 160);

// ...but the combination nobody tested is wrong:
console.log(discountedTotal(200, true), "expected", 140);`,
      expectedOutput: `true
true
160 expected 140`,
      explanation: "Coverage tools mark every line as executed, so the report shows 100%. The bug lives in a *combination* of conditions that no test exercised. Branch coverage would not help here either, because both `if` branches were taken. This is why coverage is a signal for missing tests, never proof of correct ones; thinking about input partitions (Lesson 3) finds this case.",
    },
    {
      id: "node-test-real",
      title: "Real-world: the same tests with node:test",
      level: "real-world",
      language: "javascript",
      filename: "order.test.js",
      code: `// Run with: node --test   (Node 24 discovers *.test.js files)
// Coverage:  node --test --experimental-test-coverage
import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { OrderService, InMemoryOrderRepo } from "./orders.js";

describe("OrderService", () => {
  let repo;
  let service;

  beforeEach(() => {
    // fresh state for every test: tests stay isolated
    repo = new InMemoryOrderRepo();
    service = new OrderService(repo, 0.2);
  });

  it("stores the total including tax", () => {
    const id = service.place("ada", [{ price: 500, qty: 1 }]);
    assert.deepEqual(repo.find(id), { id: 1, customer: "ada", total: 600 });
  });

  it("rejects empty orders", () => {
    assert.throws(() => service.place("ada", []), { message: "empty order" });
  });
});`,
      explanation: "`describe`/`it` group tests, `beforeEach` gives each test a clean arrange step, and `assert.deepEqual`/`assert.throws` replace the hand-written helpers from the runnable examples. The runner prints a TAP-like report (or `spec` in a terminal) and exits with code 1 if any test fails, which is what CI checks.",
    },
  ],

  internals: `### What a test runner does behind the scenes

- **Discovery.** \`node --test\` with no arguments searches for files matching patterns like \`**/*.test.{js,mjs,cjs}\`, \`**/*-test.js\` and \`**/test/**/*.js\`. Vitest uses \`include\` globs from its config.
- **Isolation.** Node's runner executes each test *file* in a separate child process by default (\`--test-isolation=process\`), so one file cannot pollute another's globals. Vitest runs files in worker threads or forked processes and resets module state between files.
- **Assertions are just exceptions.** \`assert.equal\` and \`expect(x).toBe(y)\` throw an \`AssertionError\` carrying \`actual\`, \`expected\` and a diff. The runner wraps each test in \`try/catch\` (and awaits returned promises), records the outcome and continues.
- **Async and timeouts.** A test that returns a promise is awaited; runners enforce a timeout so a never-resolving promise fails instead of hanging CI.
- **Coverage.** V8 can count executed blocks natively. Runners enable it, map counts back to source lines (through source maps for TypeScript) and produce reports such as lcov.
- **Exit code.** After all tests finish, the process exits non-zero if anything failed. CI systems only look at this exit code.`,

  mistakes: [
    {
      title: "Testing private implementation details",
      explanation: "Asserting on private fields, internal helper calls or exact SQL strings makes tests fail on every refactor even when behaviour is unchanged. Test through the public interface.",
      wrong: { language: "javascript", code: `it("caches", () => {\n  list.priceOf("apple");\n  expect(list._cache.apple).toBe(50); // private detail\n});` },
      right: { language: "javascript", code: `it("returns the price of a known sku", () => {\n  expect(list.priceOf("apple")).toBe(50);\n});` },
    },
    {
      title: "Tests that depend on each other",
      explanation: "When test B relies on data created by test A, running B alone or in a different order fails. Each test must arrange its own state, typically in `beforeEach`.",
      wrong: { language: "javascript", code: `let userId;\nit("creates a user", () => { userId = repo.create("ada"); });\nit("finds the user", () => { expect(repo.find(userId).name).toBe("ada"); });` },
      right: { language: "javascript", code: `it("finds a created user", () => {\n  const id = repo.create("ada");\n  expect(repo.find(id).name).toBe("ada");\n});` },
    },
    {
      title: "Tests without real assertions",
      explanation: "A test that only calls code (or only checks that something is `defined`) passes even when the result is wrong, inflating coverage without protecting anything.",
      wrong: { language: "javascript", code: `it("calculates the invoice", () => {\n  const invoice = calculateInvoice(order);\n  expect(invoice).toBeDefined();\n});` },
      right: { language: "javascript", code: `it("calculates the invoice total with tax", () => {\n  const invoice = calculateInvoice(order);\n  expect(invoice.total).toBe(2400);\n});` },
    },
    {
      title: "Relying mostly on end-to-end tests",
      explanation: "An \"ice-cream cone\" suite of mostly E2E tests is slow, flaky and gives vague failures. Push each check down to the lowest level that can catch the bug, and keep E2E for a handful of critical user journeys.",
    },
  ],

  bestPractices: [
    "Choose the lowest test level that can catch a given bug; reserve E2E tests for critical user journeys such as sign-up and checkout.",
    "Structure every test as Arrange-Act-Assert with one behaviour per test and a name that states the expected behaviour.",
    "Test through public interfaces so refactors do not break tests.",
    "Keep tests deterministic and isolated: fresh state per test, no shared mutable globals, no real clock or network without control.",
    "Run the fast suite on every save (watch mode) and the full suite on every push in CI.",
    "Use coverage to find untested areas, not as a goal in itself.",
  ],

  interview: [
    {
      question: "What is the difference between unit, integration and end-to-end tests?",
      answer: "They differ in scope. A unit test checks one small unit in isolation, usually with dependencies replaced, and runs in milliseconds. An integration test checks several components together, often with real infrastructure such as a database. An end-to-end test drives the whole deployed system through its real interface, like a browser. Wider scope gives more realistic confidence but is slower, more brittle and gives less precise failures.",
      level: "beginner",
    },
    {
      question: "Explain the test pyramid. Is it still the right model?",
      answer: "The pyramid recommends many unit tests, fewer integration tests and very few E2E tests, because cost and flakiness grow with scope. The testing trophy argues that for typical web apps, integration tests give the best confidence per cost, on top of static analysis. Both reject suites dominated by manual or E2E tests. The right shape depends on where bugs come from: logic-heavy domains favour unit tests; glue-heavy CRUD apps favour integration tests.",
      level: "intermediate",
    },
    {
      question: "Your project has 95% coverage but bugs still reach production. Why might that be?",
      answer: "Coverage only proves code executed, not that results were asserted or that important input combinations were tried. Tests may have weak assertions, test only happy paths, mock away the parts where bugs live (SQL, serialization, configuration), or miss integration between services. Mutation testing, partition-based test design and more integration/contract tests address these gaps.",
      level: "advanced",
    },
    {
      question: "What is a contract test and when do you need one?",
      answer: "A contract test verifies that a provider service still satisfies the requests and responses its consumers rely on. In consumer-driven contract testing (for example Pact), consumers publish their expectations and the provider's CI verifies them. You need them when services are deployed independently by different teams, because each service's own tests cannot detect that a field a consumer reads was renamed.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "build-runner",
      title: "Build a minimal test runner",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `runTests(cases)`. `cases` is an array of `{ name, fn }`. Call each `fn`; if it throws, the test failed, otherwise it passed. A failing test must not stop the others. Return `{ passed, failed }` where `passed` is the number of passing tests and `failed` is an array of the names of failing tests in order.",
      requirements: ["Run every case even after a failure", "Count passes", "Collect failing names in order"],
      input: `runTests([{ name: "ok", fn: () => {} }, { name: "boom", fn: () => { throw new Error("x"); } }])`,
      expectedOutput: `{ passed: 1, failed: [ 'boom' ] }`,
      starter: `function runTests(cases) {
  return { passed: 0, failed: [] };
}
`,
      hints: [
        "Loop over the cases and wrap each call in `try/catch`.",
        "Increment `passed` after `fn()` returns; push `name` into `failed` inside `catch`.",
      ],
      tests: [
        { description: "one pass one fail", call: `runTests([{ name: "ok", fn: () => {} }, { name: "boom", fn: () => { throw new Error("x"); } }])`, expected: { passed: 1, failed: ["boom"] } },
        { description: "all pass", call: `runTests([{ name: "a", fn: () => {} }, { name: "b", fn: () => {} }])`, expected: { passed: 2, failed: [] } },
        { description: "failure does not stop later tests", call: `runTests([{ name: "a", fn: () => { throw 1; } }, { name: "b", fn: () => {} }, { name: "c", fn: () => { throw new Error(); } }])`, expected: { passed: 1, failed: ["a", "c"] } },
        { description: "empty suite", call: `runTests([])`, expected: { passed: 0, failed: [] }, hidden: true },
      ],
      solution: `function runTests(cases) {
  let passed = 0;
  const failed = [];
  for (const { name, fn } of cases) {
    try {
      fn();
      passed++;
    } catch {
      failed.push(name);
    }
  }
  return { passed, failed };
}`,
      explanation: "This is the core loop of every test runner: isolate each test with `try/catch` so one failure is recorded and the run continues. Real runners add async support (awaiting returned promises), timeouts, hooks such as `beforeEach`, and reporting.",
    },
    {
      kind: "code",
      id: "assert-deep-equal",
      title: "Write a deep equality assertion",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `deepEqual(a, b)` returning `true` when two values are structurally equal: primitives compared with `Object.is`, arrays equal when they have the same length and equal elements in order, plain objects equal when they have the same set of keys with equal values. This is what `assert.deepStrictEqual` and `expect().toEqual()` do for plain data.",
      requirements: ["Handle primitives, arrays and plain objects recursively", "An array is never equal to an object", "Key order in objects does not matter"],
      input: `deepEqual({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })`,
      expectedOutput: "true",
      starter: `function deepEqual(a, b) {
  return a === b;
}
`,
      hints: [
        "If either value is not an object (or is null), return `Object.is(a, b)`.",
        "If `Array.isArray(a) !== Array.isArray(b)` they differ. Compare `Object.keys` lengths, then recurse on every key.",
      ],
      tests: [
        { description: "nested structures", call: `deepEqual({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })`, expected: true },
        { description: "different values", call: `deepEqual({ a: 1 }, { a: 2 })`, expected: false },
        { description: "key order ignored", call: `deepEqual({ x: 1, y: 2 }, { y: 2, x: 1 })`, expected: true },
        { description: "array vs object", call: `deepEqual([1], { 0: 1 })`, expected: false },
        { description: "extra key", call: `deepEqual({ a: 1 }, { a: 1, b: undefined })`, expected: false, hidden: true },
        { description: "NaN equals NaN", call: `deepEqual([NaN], [NaN])`, expected: true, hidden: true },
      ],
      solution: `function deepEqual(a, b) {
  if (typeof a !== "object" || a === null || typeof b !== "object" || b === null) {
    return Object.is(a, b);
  }
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  return keysA.every((k) => Object.prototype.hasOwnProperty.call(b, k) && deepEqual(a[k], b[k]));
}`,
      explanation: "Assertion libraries need structural equality because `===` compares object identity. `Object.is` treats `NaN` as equal to itself, matching `deepStrictEqual`. Real implementations also handle `Map`, `Set`, `Date`, prototypes and circular references.",
    },
    {
      kind: "self-check",
      id: "test-plan",
      title: "Design a test plan for a checkout feature",
      difficulty: "medium",
      language: "text",
      prompt: "An online shop adds discount codes. The feature has: a pure `applyDiscount(cart, code)` pricing function with 12 rules, a `POST /checkout` endpoint that validates input, stores the order in PostgreSQL and calls a payment provider's API, and a React checkout page. Write a test plan: which tests at which level, roughly how many, and what you would deliberately *not* test at each level.",
      requirements: ["Assign tests to unit, integration, contract and E2E levels", "Justify the balance", "Name what is out of scope per level"],
      hints: [
        "Where does the complex logic live? That is where many cheap unit tests pay off.",
        "The endpoint's risks are SQL, validation and wiring; the payment provider is an external contract.",
      ],
      checklist: [
        "Many unit tests (roughly one per pricing rule plus edge cases) for `applyDiscount`",
        "Integration tests for `POST /checkout` against a real PostgreSQL, with the payment provider replaced by a fake or stub",
        "A contract test or provider sandbox check for the payment API shape",
        "One or two E2E tests for the happy-path purchase with a discount code, not one per rule",
        "States explicitly that pricing rules are not re-tested through the UI",
      ],
      solution: `Unit (about 30 tests): applyDiscount, one test per rule plus boundaries
(expired code, minimum order, stacking, rounding). No I/O.

Integration (about 8 tests): POST /checkout with a real PostgreSQL (Docker),
payment client replaced by a fake: valid order stored, invalid body -> 400,
unknown code -> 422, payment declined -> order not stored, transaction rolled back.
Not re-testing every pricing rule here; one representative discount is enough.

Contract (2-3 tests): payment client request/response shapes verified against
the provider's sandbox or a Pact contract.

E2E (2 tests, Playwright): guest applies a valid code and completes payment;
invalid code shows an error. No pricing-rule matrix in the browser.

Static: TypeScript + ESLint on everything.`,
      explanation: "The plan pushes each risk to the cheapest level that can catch it: rule logic in unit tests, wiring and SQL in integration tests, cross-team API drift in contract tests, and a thin E2E layer to prove the journey works end to end.",
    },
  ],

  quiz: [
    {
      id: "q-level-sql",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "A bug was caused by a wrong column name in a SQL query inside a repository class. Which test level is best placed to catch this class of bug?",
      options: ["Unit test with the database mocked", "Integration test against a real database", "End-to-end browser test", "Code coverage report"],
      answer: 1,
      optionNotes: ["With the database mocked, the SQL never runs, so a wrong column passes.", null, "It might catch it, but slowly and with a vague failure.", "Coverage does not check correctness."],
      explanation: "Only a test that actually runs the SQL against a real (or realistic) database can detect a wrong column name. That is the core job of integration tests.",
    },
    {
      id: "q-coverage-proof",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "100% line coverage proves that the code has no bugs in the covered lines.",
      answer: false,
      explanation: "Coverage shows that lines ran, not that their results were asserted or that all input combinations were tried. A test without assertions still produces coverage.",
    },
    {
      id: "q-harness-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const log = [];\nfunction test(name, fn) {\n  try { fn(); log.push(name + ":ok"); }\n  catch { log.push(name + ":fail"); }\n}\ntest("a", () => { if (1 + 1 !== 2) throw new Error(); });\ntest("b", () => { throw new Error("x"); });\ntest("c", () => {});\nconsole.log(log.join(" "));` },
      options: ["a:ok b:fail c:ok", "a:ok b:fail", "a:ok", "Uncaught Error: x"],
      answer: 0,
      explanation: "Each test is wrapped in its own `try/catch`, so test `b` failing is recorded and `c` still runs. This isolation is fundamental to every test runner.",
    },
    {
      id: "q-good-test-props",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are properties of a good automated test? (Select all that apply)",
      options: ["Deterministic: same result on every run", "Asserts on private fields to be thorough", "Can run in isolation and in any order", "Fails for one clear reason", "Depends on data created by the previous test"],
      answers: [0, 2, 3],
      explanation: "Good tests are deterministic, isolated and focused. Asserting on private details makes tests brittle, and order dependence makes them fail when run alone or in parallel.",
    },
    {
      id: "q-aaa-name",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "The three-part test structure Arrange, Act, ____ .",
      accepted: ["Assert"],
      explanation: "Arrange-Act-Assert: set up state, perform one action, check the outcome. Given-When-Then is the BDD name for the same idea.",
    },
    {
      id: "q-ice-cream",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A team's 40-minute CI run is 80% Selenium browser tests that fail randomly about once a day. What is the most effective long-term fix?",
      options: ["Add automatic retries to every browser test", "Move most checks down to unit and integration tests, keeping a few E2E journeys", "Run the suite only before releases", "Delete all tests"],
      answer: 1,
      optionNotes: ["Retries hide flakiness and keep the suite slow.", null, "Feedback becomes even later and bugs pile up.", "Removes the safety net entirely."],
      explanation: "This is the ice-cream-cone anti-pattern. Most of those checks can be done faster and more reliably at lower levels; E2E should cover only critical journeys.",
    },
  ],

  recap: [
    "Automated tests catch regressions, enable refactoring and document intended behaviour.",
    "Unit, integration, contract and E2E tests trade speed and precision for realism.",
    "The pyramid and the trophy differ on emphasis but both reject E2E-heavy suites; fit the balance to where your bugs come from.",
    "Write tests as Arrange-Act-Assert, one behaviour per test, through public interfaces.",
    "Coverage finds untested code but does not prove tests are effective.",
  ],

  flashcards: [
    { id: "fc-regression", kind: "definition", front: "Regression", back: "A bug where behaviour that used to work breaks after a change. Automated tests exist mainly to catch these." },
    { id: "fc-pyramid", kind: "concept", front: "Test pyramid", back: "Many fast unit tests, fewer integration tests, very few E2E tests, because cost and flakiness grow with scope." },
    { id: "fc-aaa", kind: "syntax", front: "Arrange-Act-Assert", back: "Set up inputs and the system, perform one action, check the observable outcome." },
    { id: "fc-coverage", kind: "mistake", front: "\"We have 100% coverage, so we are safe.\"", back: "Coverage only proves lines ran. Weak assertions and untested input combinations still let bugs through." },
    { id: "fc-contract", kind: "interview", front: "When do you need contract tests?", back: "When independently deployed services exchange messages: they verify a provider still satisfies what consumers rely on." },
  ],

  references: [
    { label: "Node.js: Test runner (node:test)", url: "https://nodejs.org/api/test.html" },
    { label: "Vitest: Getting started", url: "https://vitest.dev/guide/" },
    { label: "Playwright: Writing tests", url: "https://playwright.dev/docs/writing-tests" },
    { label: "Martin Fowler: The Practical Test Pyramid", url: "https://martinfowler.com/articles/practical-test-pyramid.html" },
    { label: "Martin Fowler: Test Coverage", url: "https://martinfowler.com/bliki/TestCoverage.html" },
  ],
};

export default testingFundamentals;
