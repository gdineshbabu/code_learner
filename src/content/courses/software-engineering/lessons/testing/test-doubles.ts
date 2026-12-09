import type { Lesson } from "@/types/content";

const testDoubles: Lesson = {
  slug: "test-doubles",
  title: "Test Doubles: Stubs, Spies, Mocks and Fakes",
  level: "intermediate",
  minutes: 40,
  summary: "How to replace slow, non-deterministic or external dependencies in tests with dummies, stubs, spies, mocks and fakes, how dependency injection makes that possible, and how to avoid over-mocking.",
  objectives: [
    "Name the five kinds of test double and pick the right one for a test",
    "Use dependency injection to make code testable without patching globals",
    "Control time and randomness in tests by injecting a clock and a random source",
    "Recognise over-mocking and prefer fakes or real collaborators where they are cheap",
    "Read mock APIs in node:test and Vitest",
  ],
  keyConcepts: ["Test double", "Dummy", "Stub", "Spy", "Mock", "Fake", "Dependency injection", "Injected clock", "State vs interaction testing", "Over-mocking"],

  what: `A **test double** is any object that stands in for a real dependency during a test, the way a stunt double stands in for an actor. The term comes from Gerard Meszaros' *xUnit Test Patterns*, which defines five kinds:

- **Dummy**: passed only to satisfy a parameter list; never actually used.
- **Stub**: returns canned answers to calls (\`getRate()\` always returns \`0.2\`).
- **Spy**: a stub that also **records** how it was called, so the test can check afterwards.
- **Mock**: pre-programmed with **expectations** about the calls it should receive, and fails the test if they are not met.
- **Fake**: a working but simplified implementation, such as an in-memory repository instead of PostgreSQL.

In everyday speech people call all of these "mocks", and libraries name their helpers \`mock.fn\` or \`vi.fn\` even when they behave as spies. Knowing the precise kinds helps you choose the lightest tool for each test.`,

  why: `Real dependencies make unit tests slow, flaky or impossible: a payment API costs money and needs a network, an email service actually sends emails, a database needs a running server, \`Date.now()\` returns a different value every run and \`Math.random()\` is unpredictable. Some situations are hard to produce on demand at all: a timeout, a 503 from a partner API, the last day of a leap year.

Test doubles let you put the code under test into **any situation you want, instantly and repeatably**, and observe what it does. They are what makes fast, deterministic unit tests possible for code that talks to the outside world. Used carelessly, though, they produce tests that pass while production breaks, because the double does not behave like the real thing.`,

  how: `A double only works if the code under test lets you **substitute** its dependency. The cleanest way is **dependency injection (DI)**: instead of creating or importing a collaborator internally, the code receives it as a constructor or function parameter. Production passes the real implementation; tests pass a double with the same interface.

Then a test uses the double in one of two styles:

1. **State verification**: arrange stubs/fakes, act, then assert on the *result or resulting state* (the returned total, the row in the fake repository).
2. **Interaction (behaviour) verification**: act, then assert on *how the double was called* (the spy saw \`send("ada@example.com", ...)\` exactly once).

State verification is more robust to refactoring; interaction verification is the right choice when the call **is** the observable behaviour, such as sending an email or publishing an event.`,

  subtopics: [
    {
      title: "Dummy, stub, spy, mock and fake",
      body: `| Double | Returns data? | Records calls? | Verifies itself? | Typical use |
|---|---|---|---|---|
| Dummy | no | no | no | a required \`logger\` argument the tested path never uses |
| Stub | yes, canned | no | no | \`exchangeRates.get()\` returns a fixed rate |
| Spy | optional | **yes** | no, the test asserts on the record | check that \`mailer.send\` was called once |
| Mock | optional | yes | **yes**, against pre-set expectations | strict protocol checks (less common in modern JS) |
| Fake | yes, real logic | via its state | no | in-memory repository, fake clock, local SMTP server |

Modern JavaScript tools mostly give you **spies with optional stubbed behaviour** (\`vi.fn().mockReturnValue(x)\`, \`mock.fn(impl)\`) and you assert afterwards (\`expect(fn).toHaveBeenCalledWith(...)\`). Classic "set expectations first" mocks are rarer.`,
    },
    {
      title: "Dependency injection makes code testable",
      body: `Code that reaches out for its dependencies (\`new StripeClient()\` inside a function, \`import db from "./db"\` used directly, \`Date.now()\` deep in logic) can only be tested by **patching** modules or globals, which is fragile and leaks between tests.

Passing dependencies in is simpler:

- **Constructor injection** for classes: \`new OrderService({ repo, payments, clock })\`.
- **Parameter injection** for functions: \`isExpired(token, now)\`.
- **Default parameters** keep call sites short: \`function isExpired(token, now = Date.now())\`.

This is the **Dependency Inversion Principle** from Module 3 in action: high-level logic depends on an abstraction (\"something with \`charge(amount)\`\"), and both the real client and the test double satisfy it. Frameworks such as NestJS automate the wiring, but plain parameters are enough.`,
      code: {
        language: "javascript",
        code: `// Hard to test: hidden dependencies
function sendReminder(userId) {
  const user = db.users.find(userId);           // real database
  if (Date.now() > user.trialEndsAt) {           // real clock
    new SmtpMailer().send(user.email, "Trial ended"); // real email
  }
}

// Testable: dependencies are injected
function sendReminder(user, { mailer, now }) {
  if (now() > user.trialEndsAt) mailer.send(user.email, "Trial ended");
}`,
      },
    },
    {
      title: "Controlling time and randomness",
      body: `Time and randomness are the most common sources of non-deterministic tests. Treat them as dependencies:

- **Inject a clock**: pass \`now\` (a function returning milliseconds) or a \`clock\` object. Tests pass a fake clock they can advance: \`clock.t += 60_000\`.
- **Fake timers**: \`node:test\` provides \`mock.timers.enable({ apis: ["setTimeout", "Date"] })\` and Vitest provides \`vi.useFakeTimers()\` and \`vi.setSystemTime()\`. They replace the global timer functions so \`tick(ms)\`/\`vi.advanceTimersByTime(ms)\` runs due callbacks instantly, letting you test a 30-minute timeout in microseconds.
- **Inject randomness**: pass a \`random\` function (default \`Math.random\`) or a seeded generator, so tests can choose exact values.
- **IDs**: inject an ID generator instead of calling \`crypto.randomUUID()\` inside logic.`,
      code: {
        language: "javascript",
        code: `// Vitest
vi.useFakeTimers();
vi.setSystemTime(new Date("2026-01-31T23:59:00Z"));
scheduleRenewal(sub);
vi.advanceTimersByTime(60_000);   // runs timers due in the next minute
vi.useRealTimers();

// node:test
import { test } from "node:test";
test("expires", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  t.mock.timers.tick(30 * 60_000);
});`,
      },
    },
    {
      title: "Over-mocking and when to use the real thing",
      body: `Every double is an **assumption** about how the real dependency behaves. Too many doubles cause:

- **Tests that pass while production fails**: the mock returns \`{ id: 1 }\` but the real API returns \`{ data: { id: 1 } }\`.
- **Tests that mirror the implementation**: asserting every internal call means any refactor breaks the test, even when behaviour is unchanged.
- **Unreadable tests**: thirty lines of mock setup for three lines of logic.

Guidelines that work well in practice:

- **Mock what you do not own and what is slow or external** (payment providers, email, third-party HTTP), ideally behind your own small adapter interface.
- **Use real objects for in-process collaborators** (value objects, pure helpers, domain classes). Do not mock \`Array\` or your own pure functions.
- **Prefer fakes over call-by-call stubs** for stateful dependencies like repositories; one fake serves hundreds of tests.
- **Back doubles with integration or contract tests**, so the assumptions they encode are verified against the real thing somewhere.`,
    },
  ],

  syntax: {
    body: "Creating spies and stubs with the built-in `node:test` mock API and with Vitest.",
    code: {
      language: "javascript",
      code: `// node:test (Node 24)
import { test, mock } from "node:test";
import assert from "node:assert/strict";

test("notifies the customer", () => {
  const send = mock.fn(() => true);            // spy with stubbed return
  notify({ send }, "ada@example.com");
  assert.equal(send.mock.callCount(), 1);
  assert.deepEqual(send.mock.calls[0].arguments, ["ada@example.com", "Shipped"]);
});

// Vitest
import { it, expect, vi } from "vitest";

it("notifies the customer", () => {
  const send = vi.fn().mockReturnValue(true);
  notify({ send }, "ada@example.com");
  expect(send).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledWith("ada@example.com", "Shipped");
});

// Replace a method on an existing object, restore afterwards
const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
spy.mockRestore();`,
    },
  },

  examples: [
    {
      id: "stub-and-spy",
      title: "Hand-written stub and spy",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Code under test: depends on a rates service and a mailer
function sendInvoice(order, { rates, mailer }) {
  const rate = rates.taxRate(order.country);
  const total = Math.round(order.amount * (1 + rate));
  mailer.send(order.email, "Your invoice: " + total);
  return total;
}

// Stub: canned answer, no recording
const ratesStub = { taxRate: () => 0.2 };

// Spy: records every call so the test can inspect them
function createMailerSpy() {
  const calls = [];
  return { calls, send: (...args) => { calls.push(args); } };
}

const mailer = createMailerSpy();
const total = sendInvoice({ amount: 1000, country: "FR", email: "ada@example.com" }, { rates: ratesStub, mailer });

console.log(total);                 // state verification
console.log(mailer.calls.length);   // interaction verification
console.log(mailer.calls[0]);`,
      expectedOutput: `1200
1
[ 'ada@example.com', 'Your invoice: 1200' ]`,
      explanation: "The stub removes the real tax service so the result is predictable. The spy replaces the real mailer and records the arguments, because sending the email *is* the behaviour we care about and it has no return value to check. No library is needed: a double is just an object with the same methods.",
    },
    {
      id: "fake-clock",
      title: "Injecting a clock to test expiry",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class SessionStore {
  constructor({ clock, ttlMs }) {
    this.clock = clock;
    this.ttlMs = ttlMs;
    this.sessions = new Map();
  }
  create(id, user) {
    this.sessions.set(id, { user, expiresAt: this.clock.now() + this.ttlMs });
  }
  get(id) {
    const s = this.sessions.get(id);
    if (!s || this.clock.now() >= s.expiresAt) return null;
    return s.user;
  }
}

// Fake clock: real behaviour (it tells time), but we control it
function createFakeClock(start = 0) {
  return { t: start, now() { return this.t; }, advance(ms) { this.t += ms; } };
}

const clock = createFakeClock(1_000_000);
const store = new SessionStore({ clock, ttlMs: 30 * 60_000 }); // 30 minutes

store.create("s1", "ada");
clock.advance(29 * 60_000);
console.log(store.get("s1"));       // still valid
clock.advance(60_000);
console.log(store.get("s1"));       // exactly at expiry
// In production: new SessionStore({ clock: { now: Date.now }, ttlMs })`,
      expectedOutput: `ada
null`,
      explanation: "Testing a 30-minute expiry with the real clock would mean waiting 30 minutes or accepting a flaky `sleep`. The injected fake clock lets the test jump through time instantly and hit the exact boundary (`now === expiresAt`), which also documents that expiry is inclusive.",
    },
    {
      id: "fake-vs-mock",
      title: "Fake repository vs over-specified mock",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Version A of the service
class SignupA {
  constructor(repo) { this.repo = repo; }
  register(email) {
    if (this.repo.findByEmail(email)) throw new Error("taken");
    return this.repo.insert({ email });
  }
}
// Version B (refactor): one call that relies on a uniqueness check in the repo
class SignupB {
  constructor(repo) { this.repo = repo; }
  register(email) {
    const id = this.repo.insertIfAbsent({ email });
    if (id === null) throw new Error("taken");
    return id;
  }
}

// A fake: a small working repository
class FakeUserRepo {
  constructor() { this.rows = []; }
  findByEmail(email) { return this.rows.find((r) => r.email === email) ?? null; }
  insert(row) { this.rows.push(row); return this.rows.length; }
  insertIfAbsent(row) { return this.findByEmail(row.email) ? null : this.insert(row); }
}

function behaviourTest(Signup) {
  const s = new Signup(new FakeUserRepo());
  s.register("ada@example.com");
  try { s.register("ada@example.com"); return "FAIL: duplicate accepted"; }
  catch (e) { return e.message === "taken" ? "PASS" : "FAIL"; }
}

function overMockedTest(Signup) {
  const calls = [];
  const mockRepo = {
    findByEmail: (e) => { calls.push("findByEmail"); return null; },
    insert: (r) => { calls.push("insert"); return 1; },
    insertIfAbsent: (r) => { calls.push("insertIfAbsent"); return 1; },
  };
  new Signup(mockRepo).register("ada@example.com");
  return calls.join(",") === "findByEmail,insert" ? "PASS" : "FAIL: calls were " + calls.join(",");
}

for (const S of [SignupA, SignupB]) {
  console.log(S.name, "behaviour:", behaviourTest(S), "| over-mocked:", overMockedTest(S));
}`,
      expectedOutput: `SignupA behaviour: PASS | over-mocked: PASS
SignupB behaviour: PASS | over-mocked: FAIL: calls were insertIfAbsent`,
      explanation: "The over-mocked test encodes *which methods are called in which order*, so a refactor that keeps the behaviour (duplicates are rejected) still breaks it. The test using a fake only checks the outcome and survives. The fake is also reusable across every test that needs users, while each mock has to be rebuilt by hand.",
    },
    {
      id: "inject-random",
      title: "Deterministic randomness",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Production code takes a random source with a sensible default
function pickWinner(entries, random = Math.random) {
  if (entries.length === 0) return null;
  return entries[Math.floor(random() * entries.length)];
}

// Stubbed random sources make every branch reachable on demand
const entries = ["ada", "grace", "linus"];
console.log(pickWinner(entries, () => 0));        // lowest value
console.log(pickWinner(entries, () => 0.999999)); // just below 1
console.log(pickWinner(entries, () => 0.5));
console.log(pickWinner([], () => 0.5));`,
      expectedOutput: `ada
linus
grace
null`,
      explanation: "With `Math.random` hard-coded, a test could only check \"returns one of the entries\". Injecting the source lets the test pin both ends of the range (`0` and the largest value below `1`), which is exactly where off-by-one bugs live, such as using `Math.round` instead of `Math.floor`.",
    },
    {
      id: "vitest-real-world",
      title: "Real-world: payment adapter with Vitest",
      level: "real-world",
      language: "javascript",
      filename: "checkout.test.js",
      code: `import { describe, it, expect, vi, beforeEach } from "vitest";
import { Checkout } from "./checkout.js";
import { FakeOrderRepo } from "./testing/fake-order-repo.js";

describe("Checkout", () => {
  let payments, repo, checkout;

  beforeEach(() => {
    // Mock only the external boundary we do not own
    payments = { charge: vi.fn().mockResolvedValue({ status: "succeeded", id: "pi_1" }) };
    repo = new FakeOrderRepo();                  // fake for our own storage
    checkout = new Checkout({ payments, repo, now: () => 1_700_000_000_000 });
  });

  it("charges the customer and stores a paid order", async () => {
    const order = await checkout.pay({ cartId: "c1", amount: 4200 });

    expect(payments.charge).toHaveBeenCalledWith({ amount: 4200, currency: "eur" });
    expect(await repo.find(order.id)).toMatchObject({ status: "paid", paymentId: "pi_1" });
  });

  it("does not store an order when the card is declined", async () => {
    payments.charge.mockRejectedValueOnce(new Error("card_declined"));

    await expect(checkout.pay({ cartId: "c1", amount: 4200 })).rejects.toThrow("card_declined");
    expect(await repo.count()).toBe(0);
  });
});`,
      explanation: "The payment provider is replaced with a `vi.fn` spy whose stubbed behaviour can switch to a rejection for one test. Storage uses a fake, and time is injected. The real payment adapter is covered separately by a contract or sandbox test, so the assumption encoded in this mock is verified somewhere.",
    },
  ],

  internals: `### How mocking libraries work

- **Spies are wrapper functions.** \`vi.fn(impl)\` and \`mock.fn(impl)\` return a function that pushes \`{ arguments, result, this }\` into an internal array and then calls \`impl\` (or a queued \`mockReturnValueOnce\` value). Matchers such as \`toHaveBeenCalledWith\` just deep-compare that array.
- **\`spyOn\` replaces a property.** \`vi.spyOn(obj, "method")\` saves the original \`obj.method\`, assigns a spy in its place and restores it on \`mockRestore()\` (or automatically with \`restoreMocks\`). This only works on mutable properties, which is why spying on ESM named exports fails: their bindings are read-only.
- **Module mocking** (\`vi.mock("./mailer.js")\`) is hoisted to the top of the file and intercepts the module loader, returning a substitute module for every importer in that test file. Node 24's \`mock.module()\` (behind \`--experimental-test-module-mocks\`) does the same with loader hooks. It is powerful but couples tests to file paths; injection is usually simpler.
- **Fake timers** swap \`setTimeout\`, \`setInterval\`, \`Date\` (and optionally \`queueMicrotask\`, \`performance.now\`) for implementations driven by a virtual clock. \`advanceTimersByTime(ms)\` walks the virtual clock forward and runs callbacks synchronously in scheduled order.`,

  mistakes: [
    {
      title: "Mocking the thing you are testing",
      explanation: "If the logic under test is replaced by a mock, the test only checks the mock. Double the dependencies, never the unit itself.",
      wrong: { language: "javascript", code: `vi.spyOn(pricing, "total").mockReturnValue(100);\nexpect(pricing.total(cart)).toBe(100); // tests nothing` },
      right: { language: "javascript", code: `const rates = { taxRate: () => 0.2 }; // double the dependency\nexpect(pricing.total(cart, rates)).toBe(120);` },
    },
    {
      title: "Forgetting to restore globals",
      explanation: "Spies on globals or fake timers that are never restored leak into later tests, causing failures that depend on test order. Restore in `afterEach` or enable automatic restoration.",
      wrong: { language: "javascript", code: `it("warns", () => {\n  vi.spyOn(console, "warn").mockImplementation(() => {});\n  vi.useFakeTimers();\n  run();\n}); // later tests still have fake timers` },
      right: { language: "javascript", code: `afterEach(() => {\n  vi.restoreAllMocks();\n  vi.useRealTimers();\n});` },
    },
    {
      title: "Stubs that do not match reality",
      explanation: "A stub returning a shape the real API never returns makes tests pass and production fail. Build doubles from recorded real responses or shared types, and cover the real adapter with an integration or contract test.",
      wrong: { language: "javascript", code: `const api = { getUser: async () => ({ name: "Ada" }) };\n// real API returns { data: { name: "Ada" } }` },
      right: { language: "javascript", code: `import userFixture from "./fixtures/get-user.json"; // recorded real response\nconst api = { getUser: async () => userFixture };` },
    },
    {
      title: "Asserting every interaction",
      explanation: "Checking that every collaborator method was called with exact arguments in an exact order turns tests into a copy of the implementation. Assert on outcomes, and on interactions only when the interaction is the behaviour (an email sent, an event published).",
    },
  ],

  bestPractices: [
    "Inject dependencies (constructor or parameters, with production defaults) instead of patching modules and globals.",
    "Mock at the boundaries you do not own: HTTP clients, payment providers, email, clocks and randomness.",
    "Prefer real objects for in-process logic and fakes for stateful dependencies such as repositories.",
    "Assert on state and return values by default; use spies when the call itself is the observable behaviour.",
    "Restore spies and timers after each test (`restoreMocks: true` in Vitest config or `afterEach`).",
    "Verify every double's assumptions with at least one integration or contract test against the real dependency.",
  ],

  interview: [
    {
      question: "What is the difference between a stub, a mock and a fake?",
      answer: "A stub returns canned answers so the code under test can run; the test asserts on the result. A mock is set up with expectations about how it must be called and verifies them, so the test is about interactions. A fake is a simplified working implementation, such as an in-memory repository, that behaves like the real thing for test purposes. A spy sits between stub and mock: it records calls and the test asserts on them afterwards.",
      level: "intermediate",
    },
    {
      question: "How do you test code that depends on the current time?",
      answer: "Make time a dependency: inject a `now()` function or clock object (defaulting to `Date.now` in production) and pass a controllable fake clock in tests. Alternatively use fake timers (`vi.useFakeTimers`, `mock.timers` in node:test) to control `Date` and `setTimeout` globally for the test, and always restore real timers afterwards. Then test boundaries exactly, such as one millisecond before and at expiry.",
      level: "intermediate",
    },
    {
      question: "What are the dangers of over-mocking?",
      answer: "Tests become coupled to implementation details and break on harmless refactors; mocks can drift from real behaviour so tests pass while production fails; and setup grows so large that tests are hard to read. Mitigate by mocking only external boundaries, using real collaborators and fakes inside the process, and verifying doubles with integration or contract tests.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "create-spy",
      title: "Write a spy factory",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `createSpy(impl)` that returns a function `spy`. Calling `spy(...args)` must record the arguments array in `spy.calls` and return `impl(...args)`. If `impl` is omitted, return `undefined`. Also add `spy.callCount()` returning the number of calls.",
      requirements: ["`spy.calls` is an array of argument arrays", "Delegate to `impl` and return its result", "Work without `impl`"],
      input: `const s = createSpy((a, b) => a + b); s(1, 2); s(3, 4);`,
      expectedOutput: `s.calls → [ [ 1, 2 ], [ 3, 4 ] ], s.callCount() → 2`,
      starter: `function createSpy(impl) {
  const spy = (...args) => impl(...args);
  spy.calls = [];
  spy.callCount = () => 0;
  return spy;
}
`,
      hints: [
        "Inside the returned function, push `args` into `spy.calls` before delegating.",
        "Use `impl ? impl(...args) : undefined`, and make `callCount` return `spy.calls.length`.",
      ],
      tests: [
        { description: "records arguments", call: `(() => { const s = createSpy((a, b) => a + b); s(1, 2); s(3, 4); return s.calls; })()`, expected: [[1, 2], [3, 4]] },
        { description: "returns impl result", call: `(() => { const s = createSpy((a, b) => a + b); return s(5, 5); })()`, expected: 10 },
        { description: "counts calls", call: `(() => { const s = createSpy(); s(); s("x"); s(); return s.callCount(); })()`, expected: 3 },
        { description: "works without impl", call: `(() => { const s = createSpy(); return [s(1) === undefined, s.calls]; })()`, expected: [true, [[1]]], hidden: true },
      ],
      solution: `function createSpy(impl) {
  const spy = (...args) => {
    spy.calls.push(args);
    return impl ? impl(...args) : undefined;
  };
  spy.calls = [];
  spy.callCount = () => spy.calls.length;
  return spy;
}`,
      explanation: "This is essentially how `vi.fn` and `mock.fn` work: a wrapper that records calls in a shared array and delegates to an optional implementation. Functions are objects in JavaScript, so the records can live as properties on the spy itself.",
    },
    {
      kind: "code",
      id: "token-issuer-clock",
      title: "Make token expiry testable with an injected clock",
      difficulty: "medium",
      language: "javascript",
      prompt: "The starter uses `Date.now()` directly, so tests cannot control time. Rewrite `makeTokenIssuer(clock)` so it uses the injected `clock.now()`. `issue(user)` returns `{ user, expiresAt }` with a 60 000 ms lifetime; `isValid(token)` returns `true` while `clock.now()` is strictly less than `expiresAt`.",
      requirements: ["Never call `Date.now()` directly", "Tokens live exactly 60 000 ms", "Expiry is exclusive: at `expiresAt` the token is invalid"],
      input: `clock at 1000, issue("ada"), advance 59 000 ms, then 1 000 ms more`,
      expectedOutput: `[ true, false ]`,
      starter: `function makeTokenIssuer(clock) {
  return {
    issue(user) {
      return { user, expiresAt: Date.now() + 60000 };
    },
    isValid(token) {
      return Date.now() < token.expiresAt;
    },
  };
}
`,
      hints: [
        "Replace both `Date.now()` calls with `clock.now()`.",
        "Tests use a fake clock like `{ t: 1000, now() { return this.t; } }` and change `t` between calls.",
      ],
      tests: [
        { description: "expiresAt uses the clock", call: `makeTokenIssuer({ now: () => 1000 }).issue("ada")`, expected: { user: "ada", expiresAt: 61000 } },
        { description: "valid before, invalid at expiry", call: `(() => { const clock = { t: 1000, now() { return this.t; } }; const i = makeTokenIssuer(clock); const tok = i.issue("ada"); clock.t += 59999; const a = i.isValid(tok); clock.t += 1; return [a, i.isValid(tok)]; })()`, expected: [true, false] },
        { description: "long after expiry", call: `(() => { const clock = { t: 0, now() { return this.t; } }; const i = makeTokenIssuer(clock); const tok = i.issue("x"); clock.t = 10 ** 9; return i.isValid(tok); })()`, expected: false, hidden: true },
      ],
      solution: `function makeTokenIssuer(clock) {
  return {
    issue(user) {
      return { user, expiresAt: clock.now() + 60000 };
    },
    isValid(token) {
      return clock.now() < token.expiresAt;
    },
  };
}`,
      explanation: "Time is now a dependency. Production passes `{ now: Date.now }`, tests pass a fake clock and can check the exact boundary (59 999 ms valid, 60 000 ms invalid) without waiting or flakiness.",
    },
    {
      kind: "self-check",
      id: "classify-doubles",
      title: "Classify the doubles",
      difficulty: "medium",
      language: "javascript",
      prompt: `Name the kind of test double used for each of \`logger\`, \`rates\`, \`mailer\` and \`repo\` below, and say whether the test does state or interaction verification for each assertion.

\`\`\`js
it("bills the customer", async () => {
  const logger = {};                                   // never used on this path
  const rates = { taxRate: () => 0.2 };
  const mailer = { send: vi.fn() };
  const repo = new InMemoryInvoiceRepo();
  const billing = new Billing({ logger, rates, mailer, repo });

  const id = await billing.bill("ada", 1000);

  expect((await repo.find(id)).total).toBe(1200);
  expect(mailer.send).toHaveBeenCalledWith("ada", "Invoice 1200");
});
\`\`\``,
      requirements: ["Classify all four doubles", "Classify both assertions"],
      hints: ["Ask for each: is it used at all? does it return canned data? does it record calls? does it contain real logic?", "An in-memory implementation of an interface is a classic example of one specific kind."],
      checklist: [
        "`logger` is a dummy",
        "`rates` is a stub",
        "`mailer.send` is a spy (vi.fn records calls; the test asserts afterwards)",
        "`repo` is a fake",
        "The first assertion is state verification and the second is interaction verification",
      ],
      solution: `logger  -> dummy (only fills the constructor parameter)
rates   -> stub (canned tax rate, not inspected)
mailer  -> spy (vi.fn records calls; asserted afterwards)
repo    -> fake (working in-memory implementation)

expect(repo.find(id).total)            -> state verification
expect(mailer.send).toHaveBeenCalled.. -> interaction verification`,
      explanation: "Each double is the lightest tool that does the job: the logger needs no behaviour, the rate only needs a value, the email has no return value so its call is the behaviour, and the repository has state, which a fake models better than per-call stubs.",
    },
  ],

  quiz: [
    {
      id: "q-which-double",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "An in-memory `Map`-based implementation of your `UserRepository` interface, used in tests, is a…",
      options: ["Dummy", "Stub", "Fake", "Mock"],
      answer: 2,
      optionNotes: ["A dummy is never used.", "A stub returns fixed answers without real logic.", null, "A mock verifies expected calls."],
      explanation: "A fake is a working but simplified implementation. It has real logic (store, find) and state, unlike a stub.",
    },
    {
      id: "q-spy-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const calls = [];\nconst send = (to) => { calls.push(to); };\nfunction notifyAll(users, send) {\n  users.filter((u) => u.optIn).forEach((u) => send(u.email));\n}\nnotifyAll([{ email: "a", optIn: true }, { email: "b", optIn: false }, { email: "c", optIn: true }], send);\nconsole.log(calls);` },
      options: ["[ 'a', 'c' ]", "[ 'a', 'b', 'c' ]", "[]", "[ 'b' ]"],
      answer: 0,
      explanation: "The spy records only the emails passed to `send`, which are the opted-in users `a` and `c`. This is interaction verification: the call is the behaviour.",
    },
    {
      id: "q-flaky-time",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`expect(isWeekend(new Date())).toBe(false)` passes Monday to Friday and fails on weekends. What is the best fix?",
      options: ["Skip the test on weekends", "Pass a fixed date (or use fake timers with a set system time)", "Retry the test three times", "Assert `toBeDefined()` instead"],
      answer: 1,
      explanation: "The test depends on the real clock. Controlling the input date makes it deterministic and lets you test both a weekday and a weekend explicitly.",
    },
    {
      id: "q-mock-boundary",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "In a unit test of an `OrderService`, which dependencies are good candidates for test doubles? (Select all that apply)",
      options: ["The Stripe payment client", "The `Money` value object used for arithmetic", "The current time", "The email provider", "`Array.prototype.map`"],
      answers: [0, 2, 3],
      explanation: "Doubles belong at slow, external or non-deterministic boundaries. Pure in-process code like a value object or built-ins should be used for real.",
    },
    {
      id: "q-di-bool",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Dependency injection means a function receives its collaborators from outside instead of creating or importing them itself, which lets tests substitute doubles.",
      answer: true,
      explanation: "Injection (constructor or parameter) is the simplest way to make dependencies replaceable. Production passes real implementations, tests pass doubles.",
    },
  ],

  recap: [
    "Test doubles replace dependencies: dummy (unused), stub (canned answers), spy (records calls), mock (verifies expectations), fake (simplified working implementation).",
    "Dependency injection with production defaults makes doubles possible without patching globals.",
    "Inject clocks and random sources, or use fake timers, to make time-based code deterministic.",
    "Mock external boundaries, use real objects in-process, prefer fakes for stateful dependencies.",
    "Over-mocking couples tests to implementation; verify doubles' assumptions with integration or contract tests.",
  ],

  flashcards: [
    { id: "fc-stub-vs-spy", kind: "concept", front: "Stub vs spy", back: "A stub returns canned answers. A spy also records its calls so the test can assert on them afterwards." },
    { id: "fc-fake", kind: "definition", front: "Fake", back: "A working but simplified implementation of a dependency, such as an in-memory repository or a controllable clock." },
    { id: "fc-time", kind: "syntax", front: "Freeze time in Vitest", back: "`vi.useFakeTimers(); vi.setSystemTime(new Date(\"2026-01-01\"));` and `vi.useRealTimers()` afterwards." },
    { id: "fc-overmock", kind: "mistake", front: "Asserting the exact order of every repository call", back: "Over-mocking: the test mirrors the implementation and breaks on harmless refactors. Assert on outcomes instead." },
    { id: "fc-di", kind: "interview", front: "How do you make `Date.now()`-dependent code testable?", back: "Inject a clock or `now` function (default `Date.now`) and pass a fake in tests, or use fake timers." },
  ],

  references: [
    { label: "Node.js: Test runner mocking (mock.fn, mock.timers)", url: "https://nodejs.org/api/test.html#mocking" },
    { label: "Vitest: Mocking guide", url: "https://vitest.dev/guide/mocking" },
    { label: "Martin Fowler: Mocks Aren't Stubs", url: "https://martinfowler.com/articles/mocksArentStubs.html" },
    { label: "Martin Fowler: Test Double", url: "https://martinfowler.com/bliki/TestDouble.html" },
  ],
};

export default testDoubles;
