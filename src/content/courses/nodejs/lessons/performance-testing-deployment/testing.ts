import type { Lesson } from "@/types/content";

const testing: Lesson = {
  slug: "testing",
  title: "Testing Node.js Applications with node:test",
  level: "intermediate",
  minutes: 45,
  summary: "Write fast, reliable tests with the built-in node:test runner and node:assert: structure and hooks, mocks and fake timers, coverage, snapshot tests, and an API test strategy from unit to integration.",
  objectives: [
    "Write and run tests with node:test (`test`, `describe`, `it`, hooks) and `node --test`",
    "Use strict assertions, including deep equality and async rejections",
    "Mock functions, methods and timers with the built-in `mock` API",
    "Design services for testability with dependency injection",
    "Integration-test an HTTP API against a real server on an ephemeral port",
  ],
  keyConcepts: ["node:test", "node:assert/strict", "describe / it / test", "before / after / beforeEach / afterEach", "mock.fn / mock.method / mock.timers", "Test coverage", "Snapshot tests", "Test pyramid", "Dependency injection", "Ephemeral port (listen(0))", "Test containers"],

  what: `Node.js ships a complete test toolchain, no dependencies required:

- **\`node:test\`**: a test runner with \`test()\`, \`describe()\`/\`it()\`, lifecycle hooks, subtests, skip and only modifiers, mocking (\`mock.fn\`, \`mock.method\`, \`mock.timers\`, \`mock.module\`), snapshot assertions and reporters (spec, tap, dot, junit, lcov).
- **\`node:assert/strict\`**: assertion functions such as \`equal\`, \`deepEqual\`, \`throws\`, \`rejects\` and \`match\`.
- **\`node --test\`**: finds and runs test files (by default names like \`*.test.js\`, \`*-test.mjs\`, \`*_test.ts\` and files in \`test/\` directories), each in its own subprocess, with \`--watch\` and \`--experimental-test-coverage\`.

Third-party runners remain popular: **Vitest** (fast, Vite-powered, Jest-compatible API, great for TypeScript and front-end code) and **Jest**. The concepts in this lesson apply to all of them.`,

  why: `Backend code changes constantly: new endpoints, refactors, dependency upgrades, Node version bumps. Without automated tests every change is a gamble and every deploy needs manual checking. Good tests let you upgrade from Node 22 to 24 or Express 4 to 5 with confidence, catch regressions in CI before production, and document behaviour (what a 404 looks like, how validation errors are shaped).

Tests that are slow, flaky or coupled to implementation details are almost as harmful as none: people stop running them. The built-in runner removes tooling overhead, and patterns like dependency injection, fake timers and ephemeral ports keep tests fast and deterministic.`,

  how: `\`node --test\` discovers test files and runs **each file in a separate child process** (configurable with \`--test-isolation\`), in parallel up to the number of CPUs (\`--test-concurrency\`). Inside a file, \`test()\` registers a test; an async test passes when its promise resolves and fails when it rejects or an assertion throws. \`describe\` groups tests; hooks run around them. Results stream to a **reporter** that prints a summary and sets the exit code (non-zero if anything failed), which is what CI checks.

The mock API replaces functions and timers in a controlled way: \`mock.fn()\` records calls (\`fn.mock.calls\`, \`fn.mock.callCount()\`), \`mock.method(obj, "name")\` swaps a method and restores it afterwards, and \`mock.timers.enable()\` takes over \`setTimeout\`/\`setInterval\`/\`Date\` so \`mock.timers.tick(ms)\` advances time instantly.

For HTTP APIs, integration tests start the real app on **port 0** (the OS picks a free port), send requests with the built-in \`fetch\`, and close the server in an \`after\` hook.`,

  subtopics: [
    {
      title: "node:test basics: test, describe/it, hooks and modifiers",
      body: `\`test(name, fn)\` and \`it\` are aliases; \`describe\`/\`suite\` group. Hooks: \`before\`/\`after\` run once per suite, \`beforeEach\`/\`afterEach\` around each test. Modifiers: \`test.skip\`, \`test.only\` (honoured with \`--test-only\`), and options like \`{ timeout: 5000 }\`. The context argument \`t\` provides subtests (\`await t.test(...)\`), \`t.mock\` (auto-restored mocks) and \`t.diagnostic()\`. Filter with \`--test-name-pattern="orders"\`. Use \`--watch\` for a fast feedback loop.`,
      code: {
        language: "javascript",
        code: `// test/cart.test.js
import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { Cart } from "../src/cart.js";

describe("Cart", () => {
  let cart;
  beforeEach(() => { cart = new Cart(); });

  it("starts empty", () => {
    assert.equal(cart.total(), 0);
  });

  it("sums line items", () => {
    cart.add({ sku: "A", price: 250, qty: 2 });
    assert.equal(cart.total(), 500);
  });
});`,
      },
    },
    {
      title: "Assertions with node:assert/strict",
      body: `Always import the **strict** variant: \`equal\` uses \`Object.is\`-style strict equality and \`deepEqual\` compares prototypes and types (in legacy mode \`assert.equal(1, "1")\` passes). Key functions:

- \`assert.equal(actual, expected)\` / \`notEqual\`
- \`assert.deepEqual(obj, expected)\` for objects, arrays, Maps, Sets
- \`assert.ok(value)\` truthiness
- \`assert.throws(fn, /message/)\` and \`await assert.rejects(promise, { code: "ENOENT" })\`
- \`assert.match(string, /regex/)\`
- \`assert.partialDeepStrictEqual(actual, expected)\` (Node 24) checks only the listed properties.

Failure messages include a diff of actual vs expected.`,
    },
    {
      title: "Mocking functions, methods and timers",
      body: `- \`mock.fn(impl?)\` creates a spy; inspect \`fn.mock.calls[0].arguments\` and \`fn.mock.callCount()\`; change behaviour with \`fn.mock.mockImplementation()\` or \`mockImplementationOnce()\`.
- \`mock.method(object, "name", impl?)\` replaces a method (e.g. \`globalThis.fetch\`) and \`mock.restoreAll()\` (or using \`t.mock\`, restored automatically) puts it back.
- \`mock.timers.enable({ apis: ["setTimeout", "Date"] })\` then \`mock.timers.tick(1000)\` runs due timers instantly, making retry/backoff/TTL code testable in milliseconds.
- \`mock.module()\` (behind \`--experimental-test-module-mocks\`) replaces whole modules; prefer dependency injection where possible because it needs no loader tricks.

Mock at **boundaries** you do not own (HTTP to third parties, clock, randomness, email), not your own internal functions.`,
      code: {
        language: "javascript",
        code: `import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { retry } from "../src/retry.js";

test("retries with backoff", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const op = t.mock.fn(async () => "ok");
  op.mock.mockImplementationOnce(async () => { throw new Error("busy"); }); // 1st call fails

  const p = retry(op, { delays: [100, 200] });
  await Promise.resolve();          // let the first attempt fail
  t.mock.timers.tick(100);          // fire the backoff timer instantly
  assert.equal(await p, "ok");
  assert.equal(op.mock.callCount(), 2);
});`,
      },
    },
    {
      title: "Coverage, snapshots and reporters",
      body: `- \`node --test --experimental-test-coverage\` prints line, branch and function coverage per file; add \`--test-reporter=lcov --test-reporter-destination=lcov.info\` for CI tools. Thresholds: \`--test-coverage-lines=80\` (and \`-branches\`, \`-functions\`) fail the run if not met.
- **Snapshot tests**: \`t.assert.snapshot(value)\` serialises the value to a \`.snapshot\` file on first run (\`--test-update-snapshots\` to regenerate) and compares on later runs. Use for large stable outputs (rendered emails, OpenAPI documents), not as a substitute for precise assertions.
- **Reporters**: \`spec\` (default in a terminal), \`tap\`, \`dot\`, \`junit\` (CI test tabs), \`lcov\`. Multiple reporters can run at once.`,
    },
    {
      title: "Testing an API: the pyramid, DI, real servers and databases",
      body: `A practical **test pyramid** for a Node API:

1. **Unit tests** (many, ms each): pure business logic, validators, mappers. Inject dependencies (repositories, clock, HTTP clients) as parameters so you can pass fakes.
2. **Integration tests** (some): the real HTTP app on \`listen(0)\` + \`fetch\`, or **supertest** (\`request(app).get("/orders").expect(200)\`), against a real database. Run PostgreSQL in Docker (**Testcontainers** for Node starts a throwaway container per suite) and wrap each test in a transaction you roll back, or truncate tables in \`beforeEach\`.
3. **End-to-end tests** (few): the deployed system through its public interface.

Design for testability: export a \`createApp(deps)\` function separate from the code that calls \`listen()\` and reads env vars; then tests build the app with test dependencies.`,
    },
  ],

  syntax: {
    body: "Running tests from the command line and package.json:",
    code: {
      language: "json",
      code: `{
  "scripts": {
    "test": "node --test",
    "test:watch": "node --test --watch",
    "test:coverage": "node --test --experimental-test-coverage --test-coverage-lines=80",
    "test:ci": "node --test --test-reporter=spec --test-reporter=junit --test-reporter-destination=stdout --test-reporter-destination=junit.xml"
  }
}`,
    },
  },

  examples: [
    {
      id: "mini-runner",
      title: "How a test runner works: a tiny runner in plain JS",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const tests = [];
const test = (name, fn) => tests.push({ name, fn });

function equal(actual, expected) {
  if (!Object.is(actual, expected)) {
    throw new Error(\`Expected \${JSON.stringify(expected)}, got \${JSON.stringify(actual)}\`);
  }
}

// Code under test
const slugify = (s) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");

test("lowercases", () => equal(slugify("Hello"), "hello"));
test("replaces spaces", () => equal(slugify("Node Rocks"), "node-rocks"));
test("trims dashes", () => equal(slugify(" Hi! "), "hi"));

let failed = 0;
for (const t of tests) {
  try {
    await t.fn();
    console.log("ok", t.name);
  } catch (err) {
    failed++;
    console.log("not ok", t.name, "-", err.message);
  }
}
console.log(\`# pass \${tests.length - failed} fail \${failed}\`);`,
      expectedOutput: `ok lowercases
ok replaces spaces
not ok trims dashes - Expected "hi", got "hi-"
# pass 2 fail 1
`,
      explanation: "A runner is just: register tests, run each in try/catch, report, exit non-zero on failure. The third test found a real bug: trailing punctuation becomes a trailing dash. node:test adds isolation per file, hooks, timeouts, concurrency and reporters on top of this idea. Fix: `.replace(/^-+|-+$/g, \"\")` after the replacement.",
    },
    {
      id: "mock-fn",
      title: "A mock function that records calls",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function fn(impl = () => undefined) {
  const calls = [];
  const mock = (...args) => {
    const result = impl(...args);
    calls.push({ arguments: args, result });
    return result;
  };
  mock.mock = { calls, callCount: () => calls.length };
  return mock;
}

// Code under test receives its dependency (dependency injection)
async function registerUser(email, { saveUser, sendEmail }) {
  const user = await saveUser({ email });
  await sendEmail(email, "Welcome!");
  return user.id;
}

const saveUser = fn(async (u) => ({ id: 42, ...u }));
const sendEmail = fn(async () => {});

const id = await registerUser("ada@example.com", { saveUser, sendEmail });
console.log(id);
console.log(sendEmail.mock.callCount());
console.log(sendEmail.mock.calls[0].arguments);`,
      expectedOutput: `42
1
[ 'ada@example.com', 'Welcome!' ]`,
      explanation: "This is what `mock.fn()` from node:test does: wrap an implementation and record arguments and results. Because `registerUser` takes its dependencies as a parameter, the test needs no database and no email server, and can assert exactly what would have been sent.",
    },
    {
      id: "integration-test",
      title: "Advanced: integration-testing an HTTP API on an ephemeral port (Node only)",
      level: "advanced",
      language: "javascript",
      filename: "test/orders.test.js",
      code: `import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";          // returns an http.Server / Express app
import { createInMemoryOrders } from "./fakes.js";

describe("Orders API", () => {
  let server, baseUrl;

  before(async () => {
    const app = createApp({ orders: createInMemoryOrders([{ id: 1, total: 990 }]) });
    server = app.listen(0);                         // OS picks a free port
    await once(server, "listening");
    baseUrl = \`http://127.0.0.1:\${server.address().port}\`;
  });

  after(() => server.close());

  it("GET /orders/1 returns the order", async () => {
    const res = await fetch(\`\${baseUrl}/orders/1\`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { id: 1, total: 990 });
  });

  it("GET /orders/999 returns 404 problem details", async () => {
    const res = await fetch(\`\${baseUrl}/orders/999\`);
    assert.equal(res.status, 404);
    assert.equal(res.headers.get("content-type"), "application/problem+json");
  });
});

// $ node --test
// ▶ Orders API
//   ✔ GET /orders/1 returns the order (12.3ms)
//   ✔ GET /orders/999 returns 404 problem details (2.1ms)
// ✔ Orders API (18.9ms)
// ℹ tests 2
// ℹ pass 2
// ℹ fail 0
// (durations vary)`,
      explanation: "Port 0 avoids collisions when test files run in parallel. The test exercises routing, middleware, serialisation and error handling exactly as production does, while the data layer is swapped through `createApp(deps)`. For database-backed integration tests, replace the fake with a real repository connected to a Testcontainers PostgreSQL instance.",
    },
    {
      id: "ci-pipeline",
      title: "Real-world: tests in CI with a real PostgreSQL service",
      level: "real-world",
      language: "yaml",
      filename: ".github/workflows/test.yml",
      code: `name: test
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:17
        env:
          POSTGRES_PASSWORD: test
        ports: ["5432:5432"]
        options: >-
          --health-cmd "pg_isready -U postgres"
          --health-interval 5s --health-retries 10
    env:
      DATABASE_URL: postgres://postgres:test@localhost:5432/postgres
      NODE_ENV: test
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 24, cache: npm }
      - run: npm ci
      - run: npm run migrate
      - run: node --test --experimental-test-coverage --test-coverage-lines=80`,
      explanation: "CI runs the same commands developers run locally, against a real PostgreSQL 17 service container, and fails the build if tests fail or line coverage drops below 80 %. Pinning `node-version: 24` matches the production runtime.",
    },
  ],

  internals: `### Process isolation and concurrency

By default \`node --test\` spawns one child process per test file (\`--test-isolation=process\`), and the parent aggregates results over a structured stream. Module caches, globals and mocks therefore cannot leak between files, and files run in parallel. Inside one file, tests run sequentially unless you pass \`{ concurrency: true }\`. \`--test-isolation=none\` runs all files in one process: faster startup but shared state.

### How async tests finish

A test function's returned promise is awaited; synchronous throws and rejections are failures. Work that continues after the test resolves (an un-awaited promise, a timer) is reported as a warning ("asynchronous activity after the test ended") because it can cause flaky failures in later tests. Open handles (a server not closed) keep the child process alive; the runner reports it, and \`--test-force-exit\` exists as a last resort.

### Mock timers

\`mock.timers\` replaces the global timer functions with versions backed by a fake clock. \`tick(ms)\` advances the clock and synchronously runs callbacks that became due, in order. Promises scheduled by those callbacks still resolve as microtasks, so you often \`await\` between ticks.

### Coverage

Coverage uses V8's built-in precise coverage (the same data as \`NODE_V8_COVERAGE\`), collected without instrumenting source, then mapped back through source maps for TypeScript.`,

  mistakes: [
    {
      title: "Using legacy (non-strict) assert",
      explanation: "`import assert from \"node:assert\"` with `assert.equal` uses `==`, so `assert.equal(1, \"1\")` passes and type bugs slip through.",
      wrong: { language: "javascript", code: `import assert from "node:assert";\nassert.equal(res.status, "200"); // passes even though status is a number` },
      right: { language: "javascript", code: `import assert from "node:assert/strict";\nassert.equal(res.status, 200);` },
    },
    {
      title: "Forgetting to await async assertions",
      explanation: "`assert.rejects` returns a promise. Without `await` the test finishes before the check runs and passes even if the code does not reject.",
      wrong: { language: "javascript", code: `test("rejects bad id", () => {\n  assert.rejects(getOrder("x"), /invalid/); // not awaited\n});` },
      right: { language: "javascript", code: `test("rejects bad id", async () => {\n  await assert.rejects(getOrder("x"), /invalid/);\n});` },
    },
    {
      title: "Hard-coding ports and sleeping in tests",
      explanation: "`listen(3000)` collides when files run in parallel; `await sleep(2000)` makes tests slow and still flaky. Use `listen(0)` and fake timers or events (`await once(server, \"listening\")`).",
    },
    {
      title: "Tests that share mutable state",
      explanation: "A module-level array or database rows created by one test and relied on by another make tests order-dependent. Reset state in `beforeEach` (or roll back a transaction per test).",
    },
    {
      title: "Mocking your own internals",
      explanation: "Mocking every internal function couples tests to implementation details, so refactors break tests without changing behaviour. Mock at boundaries (network, clock, email, randomness) and test behaviour through public interfaces.",
    },
  ],

  bestPractices: [
    "Use `node:assert/strict` and `node --test` unless you need Vitest/Jest-specific features.",
    "Separate `createApp(deps)` from `listen()` and configuration loading so tests can inject fakes.",
    "Mock at boundaries (HTTP clients, clock, randomness, email), not internal functions.",
    "Use `listen(0)`, fake timers and events instead of fixed ports and sleeps.",
    "Run integration tests against real infrastructure (PostgreSQL in Docker/Testcontainers) with per-test isolation.",
    "Enforce coverage thresholds in CI as a floor, not a goal; prefer meaningful assertions over coverage padding.",
    "Keep the suite fast enough to run on every commit; use `--watch` locally.",
  ],

  interview: [
    {
      question: "How would you structure tests for a REST API in Node?",
      answer: "Follow a test pyramid. Many unit tests for business logic with injected dependencies (fake repositories, fake clock). A solid set of integration tests that start the real app on an ephemeral port (or use supertest) and hit it over HTTP, against a real database in a container with per-test cleanup or transaction rollback, covering status codes, validation errors and auth. A few end-to-end smoke tests against a deployed environment. All run in CI on every push with coverage thresholds.",
      level: "intermediate",
    },
    {
      question: "How do you test code that uses setTimeout, e.g. retry with exponential backoff?",
      answer: "Use fake timers: `mock.timers.enable({ apis: ['setTimeout'] })` in node:test (or `vi.useFakeTimers()` in Vitest), then advance time with `tick(ms)` and assert attempts. Alternatively inject a `sleep`/clock dependency. Never wait real time in unit tests: it is slow and flaky.",
      level: "intermediate",
    },
    {
      question: "What is the difference between a mock, a stub and a fake?",
      answer: "A stub returns canned answers. A mock (or spy) also records how it was called so you can assert interactions. A fake is a working lightweight implementation (an in-memory repository) that behaves like the real thing. Fakes usually make tests less brittle than interaction-heavy mocks.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "build-mock-fn",
      title: "Build mock.fn()",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`mockFn(impl)\` returning a function that calls \`impl\` (default: returns \`undefined\`) with the same arguments and returns its result. The returned function must have a \`mock\` property with:

- \`calls\`: an array of \`{ arguments, result }\` (in call order)
- \`callCount()\`: the number of calls
- \`mockImplementationOnce(fn)\`: use \`fn\` for the **next** call only, then go back to \`impl\` (several queued once-implementations are used in order).`,
      requirements: ["Record arguments and results", "callCount()", "Queue of once-implementations"],
      starter: `function mockFn(impl = () => undefined) {
  const f = (...args) => impl(...args);
  f.mock = { calls: [], callCount: () => 0, mockImplementationOnce() {} };
  return f;
}
`,
      hints: [
        "Keep a `calls` array and a `once` queue in the closure.",
        "On each call: `const use = once.length ? once.shift() : impl;` then record `{ arguments: args, result }`.",
      ],
      tests: [
        { description: "records calls", call: `(() => { const f = mockFn((a, b) => a + b); f(1, 2); f(3, 4); return [f.mock.callCount(), f.mock.calls[1]]; })()`, expected: [2, { arguments: [3, 4], result: 7 }] },
        { description: "once implementations are queued", call: `(() => { const f = mockFn(() => "default"); f.mock.mockImplementationOnce(() => "first"); f.mock.mockImplementationOnce(() => "second"); return [f(), f(), f()]; })()`, expected: ["first", "second", "default"] },
        { description: "default implementation returns undefined", call: `(() => { const f = mockFn(); return [f("x") === undefined, f.mock.calls[0].arguments]; })()`, expected: [true, ["x"]], hidden: true },
      ],
      solution: `function mockFn(impl = () => undefined) {
  const calls = [];
  const once = [];
  const f = (...args) => {
    const use = once.length ? once.shift() : impl;
    const result = use(...args);
    calls.push({ arguments: args, result });
    return result;
  };
  f.mock = {
    calls,
    callCount: () => calls.length,
    mockImplementationOnce(fn) { once.push(fn); },
  };
  return f;
}`,
      explanation: "This mirrors node:test's `mock.fn()` shape (`fn.mock.calls[i].arguments`, `callCount()`, `mockImplementationOnce`). A queue of one-shot implementations lets a test script scenarios such as 'fail twice, then succeed' for retry logic.",
    },
    {
      kind: "code",
      id: "testable-service",
      title: "Make a service testable with injected dependencies",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`createSubscriptionService({ repo, clock, mailer })\` returning \`{ renew(userId) }\`:

- \`repo.get(userId)\` (async) returns \`{ id, plan, expiresAt }\` or \`null\`.
- If the user is missing, resolve to \`{ ok: false, error: "NOT_FOUND" }\`.
- If \`expiresAt > clock()\` (still active), extend from \`expiresAt\`; otherwise extend from \`clock()\`. A renewal adds \`30 * 86_400_000\` ms.
- Save with \`await repo.save({ ...sub, expiresAt: newExpiry })\`, then \`await mailer.send(userId, "renewed")\`.
- Resolve to \`{ ok: true, expiresAt: newExpiry }\`.`,
      requirements: ["No global Date.now(): use clock()", "No direct imports of a DB or mailer", "Handle missing users"],
      starter: `function createSubscriptionService({ repo, clock, mailer }) {
  return {
    async renew(userId) {
      const sub = await repo.get(userId);
      const newExpiry = Date.now() + 30 * 86_400_000;
      await repo.save({ ...sub, expiresAt: newExpiry });
      return { ok: true, expiresAt: newExpiry };
    },
  };
}
`,
      hints: [
        "Return early with the NOT_FOUND result when `sub` is null.",
        "`const base = sub.expiresAt > clock() ? sub.expiresAt : clock();` and remember to call `mailer.send`.",
      ],
      tests: [
        {
          description: "active subscription extends from expiresAt",
          call: `(async () => { const saved = []; const sent = []; const svc = createSubscriptionService({ repo: { get: async () => ({ id: "u1", plan: "pro", expiresAt: 5_000 }), save: async (s) => saved.push(s) }, clock: () => 1_000, mailer: { send: async (u, t) => sent.push(u + ":" + t) } }); const r = await svc.renew("u1"); return [r, saved[0].expiresAt, sent]; })()`,
          expected: [{ ok: true, expiresAt: 2592005000 }, 2592005000, ["u1:renewed"]],
        },
        {
          description: "expired subscription extends from now",
          call: `(async () => { const svc = createSubscriptionService({ repo: { get: async () => ({ id: "u2", plan: "pro", expiresAt: 100 }), save: async () => {} }, clock: () => 10_000, mailer: { send: async () => {} } }); return svc.renew("u2"); })()`,
          expected: { ok: true, expiresAt: 2592010000 },
        },
        {
          description: "missing user",
          call: `(async () => { let saves = 0; const svc = createSubscriptionService({ repo: { get: async () => null, save: async () => { saves++; } }, clock: () => 0, mailer: { send: async () => {} } }); return [await svc.renew("nope"), saves]; })()`,
          expected: [{ ok: false, error: "NOT_FOUND" }, 0],
          hidden: true,
        },
      ],
      solution: `function createSubscriptionService({ repo, clock, mailer }) {
  const PERIOD = 30 * 86_400_000;
  return {
    async renew(userId) {
      const sub = await repo.get(userId);
      if (!sub) return { ok: false, error: "NOT_FOUND" };
      const now = clock();
      const base = sub.expiresAt > now ? sub.expiresAt : now;
      const newExpiry = base + PERIOD;
      await repo.save({ ...sub, expiresAt: newExpiry });
      await mailer.send(userId, "renewed");
      return { ok: true, expiresAt: newExpiry };
    },
  };
}`,
      explanation: "Because time, storage and email are injected, every branch is tested in microseconds with plain objects: no database, no SMTP server, no waiting for real dates. In production `createSubscriptionService({ repo: pgRepo, clock: Date.now, mailer: sesMailer })` wires the real implementations at the composition root.",
    },
  ],

  quiz: [
    {
      id: "q-test-strict",
      format: "single",
      category: "output",
      difficulty: "medium",
      code: {
        language: "javascript",
        code: `import assert from "node:assert";
assert.equal(1, "1");
console.log("passed");`,
      },
      prompt: "What happens when this runs?",
      options: ["Prints `passed`", "Throws AssertionError", "SyntaxError", "Prints nothing"],
      answer: 0,
      explanation: "Legacy `assert.equal` uses loose `==`. With `node:assert/strict` it would throw. Always import the strict variant.",
    },
    {
      id: "q-test-isolation",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "By default, `node --test` runs each test file in its own child process.",
      answer: true,
      explanation: "Process isolation is the default (`--test-isolation=process`), so module caches and globals do not leak between files and files can run in parallel.",
    },
    {
      id: "q-test-port",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Integration tests pass locally but randomly fail in CI with `EADDRINUSE`. Test files start the app with `app.listen(3000)`. Best fix?",
      options: ["Run CI on a bigger machine", "Use `listen(0)` and read the assigned port from `server.address().port`", "Add `await sleep(1000)` before listening", "Retry failed tests three times"],
      answer: 1,
      explanation: "Test files run in parallel processes; a fixed port collides. Port 0 lets the OS assign a free port.",
    },
    {
      id: "q-test-timers",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "In node:test, after `mock.timers.enable()`, which method advances fake time by a number of milliseconds? (`mock.timers.____(1000)`)",
      accepted: ["tick", "tick()"],
      explanation: "`mock.timers.tick(ms)` advances the fake clock and runs timers that became due. `runAll()` runs every pending timer.",
    },
    {
      id: "q-test-rejects",
      format: "single",
      category: "bug",
      difficulty: "medium",
      code: {
        language: "javascript",
        code: `test("rejects unknown ids", () => {
  assert.rejects(findOrder("missing"), { code: "NOT_FOUND" });
});`,
      },
      prompt: "This test always passes, even when `findOrder` resolves. Why?",
      options: ["`rejects` only works with callbacks", "The returned promise from `assert.rejects` is not awaited/returned, so the test ends before it settles", "`code` cannot be matched", "Tests cannot call async functions"],
      answer: 1,
      explanation: "Make the test async and `await assert.rejects(...)` (or return it).",
    },
  ],

  recap: [
    "Node ships `node:test`, `node:assert/strict` and `node --test` with watch mode, coverage, snapshots and reporters.",
    "Use strict assertions and always await async assertions.",
    "`mock.fn`, `mock.method` and `mock.timers` replace boundaries and time deterministically.",
    "Separate `createApp(deps)` from startup to inject fakes and test over real HTTP on port 0.",
    "Pyramid: many unit, some integration (real DB in containers), few end-to-end.",
  ],

  flashcards: [
    { id: "fc-test-run", kind: "syntax", front: "Run all tests with the built-in runner in watch mode?", back: "`node --test --watch`" },
    { id: "fc-test-strict", kind: "mistake", front: "Why import `node:assert/strict`?", back: "Legacy `assert.equal` uses `==`; the strict variant uses strict equality and strict deep equality." },
    { id: "fc-test-port0", kind: "concept", front: "Why `listen(0)` in tests?", back: "The OS assigns a free port, so parallel test files never collide (EADDRINUSE)." },
    { id: "fc-test-fake", kind: "definition", front: "Fake vs mock?", back: "Fake: lightweight working implementation (in-memory repo). Mock/spy: records calls so you can assert interactions." },
    { id: "fc-test-cov", kind: "syntax", front: "Coverage with node:test?", back: "`node --test --experimental-test-coverage` (thresholds: `--test-coverage-lines=80`)." },
  ],

  references: [
    { label: "Node.js API: Test runner (node:test)", url: "https://nodejs.org/api/test.html" },
    { label: "Node.js API: Assert", url: "https://nodejs.org/api/assert.html" },
    { label: "Node.js Learn: Test runner", url: "https://nodejs.org/en/learn/test-runner/introduction" },
    { label: "Vitest", url: "https://vitest.dev/" },
    { label: "Testcontainers for Node.js", url: "https://node.testcontainers.org/" },
  ],
};

export default testing;
