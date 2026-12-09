import type { Lesson } from "@/types/content";

const testingWithSupertest: Lesson = {
  slug: "testing-with-supertest",
  title: "Testing Express Apps: node:test, Supertest and Test Doubles",
  level: "advanced",
  minutes: 45,
  summary: "Test services, middleware and full HTTP routes with Node's built-in test runner and Supertest, using an app factory and injected fakes so tests are fast, isolated and trustworthy.",
  objectives: [
    "Choose the right test level (unit, HTTP, integration) for each part of an Express app",
    "Write tests with node:test and node:assert/strict, including hooks and mocks",
    "Exercise routes in-process with Supertest without binding a fixed port",
    "Replace dependencies with fakes, stubs and spies through the app factory instead of module mocking",
    "Run integration tests against a real PostgreSQL database with isolated state",
  ],
  keyConcepts: ["Testing pyramid", "node:test", "node:assert/strict", "Supertest", "request.agent", "App factory", "Fakes, stubs, spies and mocks", "Test isolation", "Integration tests"],

  what: `Testing an Express app means checking three kinds of behaviour, each at the cheapest level that can prove it:

- **Unit tests** call services and pure functions directly (business rules, mappers, validation schemas). No HTTP, no database.
- **HTTP tests** send real HTTP requests to the app *in-process* with **Supertest** and assert on status codes, headers and JSON bodies. Dependencies are usually fakes, so these tests cover routing, middleware order, validation and error mapping.
- **Integration tests** run the same HTTP requests against real infrastructure (a PostgreSQL 17 container, a Redis instance) to prove the SQL, migrations and transactions work.

Node.js ships a stable test runner, **\`node:test\`**, plus **\`node:assert/strict\`**, so a modern Express project can test without installing Jest or Vitest. Supertest is the one library almost every Express project adds.`,

  why: `Express apps fail in ways the type checker cannot see: middleware registered in the wrong order, a validation schema that accepts too much, an error handler that leaks a SQL message, an async rejection that turns into a 500 instead of a 404. These bugs only show up when a request travels through the real pipeline.

Automated tests let you refactor routes, upgrade from Express 4 to 5, or bump a dependency and know within seconds whether any endpoint contract changed. They are also the only practical way to prove security rules ("a user cannot read another user's note") keep holding as the code grows.`,

  how: `The key enabler is the **app factory** from *Structuring larger apps*: \`createApp(deps)\` builds and returns the Express app **without calling \`listen\`**. An Express app is just a request listener function \`(req, res)\`, so a test can hand it to Supertest, which:

1. Wraps it in \`http.createServer(app)\` and listens on **port 0**, so the operating system picks a free ephemeral port.
2. Sends a real HTTP request over the loopback interface and buffers the response.
3. Parses the body (JSON into \`res.body\`, text into \`res.text\`), runs any \`.expect()\` assertions, and closes the server.

\`node:test\` discovers test files (\`node --test\` finds \`**/*.test.{js,mjs,cjs}\` and similar patterns), runs **each file in its own child process** by default, awaits the promise returned by each test, and reports results with the \`spec\` reporter in a terminal or TAP when piped. Because the app receives its dependencies as arguments, each test builds a fresh app with exactly the fakes it needs: no shared state and no module mocking.`,

  subtopics: [
    {
      title: "The testing pyramid for an Express service",
      body: `Most of your tests should be fast unit tests of services; a solid middle layer of HTTP tests should cover every route's contract; a smaller number of integration tests should cover each repository and transaction against a real database; and only a handful of end-to-end tests should hit a deployed environment.

| Level | Tool | Covers | Speed |
|---|---|---|---|
| Unit | \`node:test\` | Services, schemas, pure helpers | Microseconds |
| HTTP | \`node:test\` + Supertest + fakes | Routing, middleware order, validation, status codes, error mapping, auth guards | Milliseconds |
| Integration | Supertest + real PostgreSQL/Redis | SQL, migrations, transactions, constraints | Tens of milliseconds |
| End-to-end | HTTP client against staging | Deployment wiring, proxies, TLS | Seconds |

A useful rule: **assert on the HTTP contract** (status, headers, body shape), not on which internal function was called. Contract tests survive refactoring; implementation-detail tests break on every rename.`,
    },
    {
      title: "node:test and node:assert/strict",
      body: `\`node:test\` has been stable since Node 20 and is fully featured in Node 24 LTS:

- \`test()\`, or \`describe()\`/\`it()\` for grouping, with \`before\`, \`after\`, \`beforeEach\`, \`afterEach\` hooks.
- Async tests: return a promise or use an \`async\` function. The runner awaits it.
- \`t.mock.fn()\` and \`t.mock.method(obj, "name", impl)\` create spies and stubs that are restored automatically when the test ends; \`mock.timers\` fakes \`setTimeout\` and \`Date\`.
- \`it.only\` and \`it.skip\` to focus or skip tests; \`--test-name-pattern\` to filter; \`--watch\` to rerun on change.
- Coverage with \`--experimental-test-coverage\`, and reporters such as \`--test-reporter=spec\`, \`tap\`, \`junit\`.

Always import \`assert\` from \`node:assert/strict\`: \`deepEqual\` and \`equal\` then use strict (\`Object.is\`-style) comparison, so \`"1"\` is not equal to \`1\`.

\`\`\`bash
node --test                               # discover and run all test files
node --test --watch                       # rerun on change
node --test --experimental-test-coverage  # with a coverage report
node --env-file=.env.test --test test/    # load test configuration
\`\`\`

Jest and Vitest remain popular alternatives with richer watch modes and snapshot tooling; the Supertest patterns in this lesson are identical with either.`,
    },
    {
      title: "Supertest: requests, assertions and agents",
      body: `\`request(app)\` starts a fluent request: \`.get/.post/.put/.patch/.delete(path)\`, then \`.set(header, value)\`, \`.query({...})\`, \`.send(body)\` (objects are sent as JSON). Chain \`.expect(status)\`, \`.expect("Content-Type", /json/)\` or \`.expect((res) => {...})\`, and **\`await\`** the whole chain. The resolved response has \`status\`, \`headers\`, \`body\` (parsed JSON) and \`text\`.

For cookie-based sessions (module 4), use **\`request.agent(app)\`**: the agent stores \`Set-Cookie\` headers and sends them on later requests, so you can log in once and then call protected routes. For bearer tokens, generate a token with your test signing key and \`.set("Authorization", "Bearer " + token)\`.

\`\`\`js
const agent = request.agent(app);
await agent.post("/auth/login").send({ email: "ada@example.com", password: "correct horse" }).expect(204);
await agent.get("/api/notes").expect(200);                 // session cookie sent automatically
await request(app).get("/api/notes").expect(401);           // a fresh client has no cookie
\`\`\``,
    },
    {
      title: "Test doubles: fakes, stubs, spies and mocks",
      body: `- **Fake**: a working, simplified implementation, such as an in-memory repository backed by a \`Map\`. Best default for HTTP tests.
- **Stub**: returns canned answers or throws on demand (\`create\` rejects with a timeout) to drive error paths.
- **Spy**: records calls so you can assert an email was sent once with the right address.
- **Mock**: a spy with pre-programmed expectations; verifies interactions.

Prefer passing doubles into \`createApp(deps)\` over **module mocking** (\`mock.module()\` in \`node:test\` still requires \`--experimental-test-module-mocks\`; \`vi.mock\`/\`jest.mock\` rewrite imports). Injection keeps tests explicit, works with plain ES modules and does not depend on import order. Fake only what you own or what is slow/non-deterministic: the database, the clock, random IDs, outbound HTTP, email.`,
    },
    {
      title: "Integration tests with a real database",
      body: `Fakes cannot prove that your SQL is valid, that a unique constraint maps to 409, or that a transaction rolls back. For repositories, run against **real PostgreSQL 17**, typically started by Docker Compose in CI or by **Testcontainers** from the test itself.

Keep tests isolated and repeatable:

1. Run migrations once before the suite (\`before\` hook), never hand-written \`CREATE TABLE\` in tests.
2. Isolate each test: wrap it in a transaction that is rolled back, or \`TRUNCATE ... RESTART IDENTITY CASCADE\` the touched tables in \`beforeEach\`.
3. If test files share one database, run them serially (\`--test-concurrency=1\`) or give each worker its own schema or database.
4. Close the pool in \`after\`, or the test process will not exit.

Never point tests at a shared development or production database; read the connection string from a dedicated \`.env.test\`.`,
    },
  ],

  syntax: {
    body: "A minimal HTTP test with `node:test`, `node:assert/strict` and Supertest. The app is created by a factory and never listens on a fixed port.",
    code: {
      language: "javascript",
      filename: "test/health.test.js",
      code: `import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../src/app.js";

test("GET /healthz returns 200 and JSON", async () => {
  const app = createApp({ services: {}, logger: console });
  const res = await request(app)
    .get("/healthz")
    .expect("Content-Type", /json/)
    .expect(200);

  assert.deepEqual(res.body, { status: "ok" });
});`,
    },
  },

  examples: [
    {
      id: "mini-test-runner",
      title: "What a test runner does: run, await, report",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A tiny model of node:test: register tests, await each one, report ok / not ok.
const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assertEqual(actual, expected) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a !== e) throw new Error("expected " + e + " but got " + a);
}

// Unit under test: a pure service function, no Express involved
function applyDiscount(totalCents, code) {
  if (code === "WELCOME10") return Math.round(totalCents * 0.9);
  if (code === "FREESHIP") return totalCents;
  throw new Error("Unknown code: " + code);
}

test("WELCOME10 takes 10% off", () => assertEqual(applyDiscount(2000, "WELCOME10"), 1800));
test("rounds to whole cents", () => assertEqual(applyDiscount(999, "WELCOME10"), 899));
test("unknown codes throw", () => {
  try { applyDiscount(100, "NOPE"); } catch (e) { return assertEqual(e.message, "Unknown code: NOPE"); }
  throw new Error("expected an error");
});
test("deliberately failing test", async () => {
  await Promise.resolve();
  assertEqual(applyDiscount(1000, "FREESHIP"), 900);
});

for (const t of tests) {
  try { await t.fn(); console.log("ok -", t.name); }
  catch (e) { console.log("not ok -", t.name, "->", e.message); }
}`,
      expectedOutput: `ok - WELCOME10 takes 10% off
ok - rounds to whole cents
ok - unknown codes throw
not ok - deliberately failing test -> expected 900 but got 1000`,
      explanation: "A test is a function that throws (or rejects) on failure. The runner awaits each one, so async tests are first-class. Note the \"unknown codes throw\" test: it fails explicitly if no error is thrown, which is what `assert.throws` / `assert.rejects` do for you in `node:assert`. Business rules like this belong in services precisely so they can be tested this cheaply.",
    },
    {
      id: "in-process-http",
      title: "Testing routes in-process with a fake repository",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// createApp receives its dependencies, so tests decide what "todos" is.
function createApp({ todos }) {
  const routes = {
    "GET /todos": async (req, res) => res.status(200).json(await todos.list()),
    "POST /todos": async (req, res) => {
      if (typeof req.body?.title !== "string" || req.body.title.trim() === "") {
        return res.status(400).json({ error: "title is required" });
      }
      res.status(201).json(await todos.create(req.body.title.trim()));
    },
  };
  return async (req, res) => {
    const handler = routes[req.method + " " + req.url];
    if (!handler) return res.status(404).json({ error: "Not found" });
    try { await handler(req, res); } catch { res.status(500).json({ error: "Internal Server Error" }); }
  };
}

// What Supertest gives you: send a request, get { status, headers, body } back.
function inject(app, { method = "GET", url, body }) {
  return new Promise((resolve) => {
    const res = {
      statusCode: 200, headers: {},
      status(code) { this.statusCode = code; return this; },
      json(payload) {
        this.headers["content-type"] = "application/json";
        resolve({ status: this.statusCode, headers: this.headers, body: JSON.parse(JSON.stringify(payload)) });
      },
    };
    app({ method, url, body }, res);
  });
}

// A fake: a real, in-memory implementation with deterministic ids
function fakeTodos() {
  const rows = [];
  return {
    async list() { return rows; },
    async create(title) { const row = { id: rows.length + 1, title, done: false }; rows.push(row); return row; },
  };
}

const app = createApp({ todos: fakeTodos() });
let r = await inject(app, { method: "POST", url: "/todos", body: { title: "  Write tests " } });
console.log(r.status, r.body);
r = await inject(app, { method: "POST", url: "/todos", body: {} });
console.log(r.status, r.body);
r = await inject(app, { url: "/todos" });
console.log(r.status, r.body);
r = await inject(app, { url: "/nope" });
console.log(r.status, r.headers["content-type"]);`,
      expectedOutput: `201 { id: 1, title: 'Write tests', done: false }
400 { error: 'title is required' }
200 [ { id: 1, title: 'Write tests', done: false } ]
404 application/json`,
      explanation: "This is the shape of every HTTP test: build the app with fakes, send a request, assert on status and body. Supertest does the same thing over a real loopback socket, so it also exercises Express's header handling, body parsing and content negotiation. Because the fake is injected, each test can start from an empty store, so there is no cross-test leakage.",
    },
    {
      id: "middleware-unit",
      title: "Unit-testing a middleware with a fake res and a spy for next",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function requireApiKey(validKeys) {
  return (req, res, next) => {
    const key = req.headers["x-api-key"];
    if (!key) return res.status(401).json({ error: "Missing API key" });
    if (!validKeys.has(key)) return res.status(403).json({ error: "Invalid API key" });
    res.locals.client = validKeys.get(key);
    next();
  };
}

// Test doubles: a spy records calls, a fake res records what was sent
function spy() {
  const fn = (...args) => { fn.calls.push(args); };
  fn.calls = [];
  return fn;
}
function fakeRes() {
  return {
    locals: {}, statusCode: 200, body: undefined,
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; },
  };
}

const mw = requireApiKey(new Map([["k-123", "billing-service"]]));
for (const headers of [{}, { "x-api-key": "wrong" }, { "x-api-key": "k-123" }]) {
  const res = fakeRes();
  const next = spy();
  mw({ headers }, res, next);
  console.log(res.statusCode, res.body ?? null, "next calls:", next.calls.length, res.locals.client ?? "-");
}`,
      expectedOutput: `401 { error: 'Missing API key' } next calls: 0 -
403 { error: 'Invalid API key' } next calls: 0 -
200 null next calls: 1 billing-service`,
      explanation: "Middleware is a plain function, so it can be unit-tested without a server. The important assertions are the *exclusive* outcomes: either a response was sent and `next` was **not** called, or `next` was called exactly once and nothing was sent. In `node:test` you would use `t.mock.fn()` as the spy and check `next.mock.callCount()`. Keep a Supertest test as well, to prove the middleware is actually mounted in front of the right routes.",
    },
    {
      id: "supertest-suite",
      title: "Real-world: a node:test + Supertest suite with fakes and a stubbed failure",
      level: "real-world",
      language: "javascript",
      filename: "test/todos.test.js",
      code: `import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../src/app.js";
import { createFakeTodoService } from "./fakes.js";

const silentLogger = { info() {}, warn() {}, error() {}, child() { return silentLogger; } };

describe("POST /api/todos", () => {
  let app;
  beforeEach(() => {
    app = createApp({ services: { todos: createFakeTodoService() }, logger: silentLogger });
  });

  it("creates a todo and returns 201 with a Location header", async () => {
    const res = await request(app)
      .post("/api/todos")
      .send({ title: "Write tests" })
      .expect("Content-Type", /json/)
      .expect(201);

    assert.equal(res.body.title, "Write tests");
    assert.match(res.headers.location, /^\\/api\\/todos\\/\\d+$/);
  });

  it("rejects an empty title with 400 and a field-level issue", async () => {
    const res = await request(app).post("/api/todos").send({ title: "" }).expect(400);
    assert.deepEqual(res.body.issues.map((i) => i.path), ["title"]);
  });

  it("returns a safe 500 when the service fails", async (t) => {
    const todos = createFakeTodoService();
    t.mock.method(todos, "create", async () => { throw new Error("connection refused"); });

    const res = await request(createApp({ services: { todos }, logger: silentLogger }))
      .post("/api/todos")
      .send({ title: "x" })
      .expect(500);

    assert.equal(res.body.error, "Internal Server Error");
    assert.doesNotMatch(JSON.stringify(res.body), /connection refused/);
    assert.equal(todos.create.mock.callCount(), 1);
  });
});`,
      explanation: "Each test builds a fresh app in `beforeEach`, so tests can run in any order. The third test stubs one method with `t.mock.method`, which is restored automatically when the test ends, to drive the error path and prove the error handler from module 2 never leaks internal messages. Run with `node --test`; in CI add `--test-reporter=junit --test-reporter-destination=report.xml` for the CI dashboard.",
    },
  ],

  internals: `### How Supertest reaches your app

When you pass an Express app (a function), Supertest calls \`http.createServer(app)\` and, if the server is not already listening, \`server.listen(0)\`. Port 0 asks the kernel for a free ephemeral port, which \`server.address().port\` then reveals, so many test files can run in parallel without \`EADDRINUSE\`. The request goes through Node's real HTTP parser, Express's router, body parsers and your error handler, exactly as in production (minus the reverse proxy). When the response ends, Supertest closes the server it created. If you pass an already-listening \`http.Server\` instead, it is reused and **you** must close it.

### How node:test isolates and schedules

\`node --test\` spawns **one child process per test file** (\`--test-isolation=process\`, the default), so module-level state, open handles and global mocks in one file cannot affect another. Files run concurrently (up to the number of CPUs; tune with \`--test-concurrency\`), while tests **within** a file run sequentially unless you opt into \`{ concurrency: true }\`. Each child streams events back to the parent, which aggregates them into the chosen reporter. A file that leaves a handle open (an unclosed pool, a server, an un-\`unref\`ed interval) keeps its child process alive, which is why tests sometimes "hang" after all assertions pass.

### Why assertions must be awaited

A test passes when its function returns (or its promise resolves) without throwing. If you forget \`await\` before a Supertest chain, the test function returns immediately and passes; the request's failure arrives later as an unrelated error or not at all. Always \`await\` the request (or \`return\` it).`,

  mistakes: [
    {
      title: "Calling app.listen() inside app.js",
      explanation: "If the module that defines the app also listens on a fixed port, importing it in tests opens that port: two test files collide with `EADDRINUSE`, and the open server keeps the test process from exiting. Export the app (or a factory) from `app.js` and call `listen` only in `server.js`.",
      wrong: { language: "javascript", code: `// app.js\nconst app = express();\napp.use("/api", api);\napp.listen(3000);           // side effect on import\nexport default app;` },
      right: { language: "javascript", code: `// app.js\nexport function createApp(deps) {\n  const app = express();\n  app.use("/api", apiRouter(deps));\n  return app;\n}\n\n// server.js\ncreateApp(deps).listen(config.PORT);` },
    },
    {
      title: "Not awaiting the Supertest chain",
      explanation: "Without `await` (or `return`), the test finishes before the request does, so a failing `.expect(201)` never fails the test.",
      wrong: { language: "javascript", code: `it("creates a todo", () => {\n  request(app).post("/api/todos").send({ title: "x" }).expect(201);\n});` },
      right: { language: "javascript", code: `it("creates a todo", async () => {\n  await request(app).post("/api/todos").send({ title: "x" }).expect(201);\n});` },
    },
    {
      title: "Sharing mutable state between tests",
      explanation: "A single app and in-memory store created at the top of the file make test results depend on execution order: the \"list is empty\" test passes alone and fails after the \"create\" test. Build a fresh app and fresh fakes in `beforeEach`, and reset database tables per test.",
    },
    {
      title: "Asserting on implementation details instead of the HTTP contract",
      explanation: "Tests that check `orderService.place` was called with specific internal arguments break on every refactor while missing real regressions (a wrong status code). Assert on status, headers and body first; use spies only for side effects that have no HTTP-visible result, such as sending an email.",
    },
    {
      title: "Running tests against a shared or production database",
      explanation: "Tests truncate tables. A misconfigured `DATABASE_URL` can wipe real data. Load a dedicated `.env.test`, and make the test setup refuse to run unless the database name ends in `_test` or `NODE_ENV === \"test\"`.",
    },
  ],

  bestPractices: [
    "Export a `createApp(deps)` factory that never listens; only `server.js` calls `listen`.",
    "Cover every route's contract (success, validation failure, auth failure, not found, unexpected error) with Supertest.",
    "Inject fakes for the database, clock, IDs and outbound HTTP; reserve real infrastructure for repository integration tests.",
    "Build a fresh app and state per test so tests are order-independent and can run in parallel across files.",
    "Use `node:assert/strict` and assert on status, headers and body shape rather than internal calls.",
    "Silence or capture logs in tests by injecting a no-op logger, so failures are readable.",
    "Run tests in CI on every pull request, with coverage, against the same Node major version as production.",
  ],

  interview: [
    {
      question: "How do you test an Express route without starting the server on a real port?",
      answer: "Export the app (ideally from a `createApp(deps)` factory) without calling `listen`, then pass it to Supertest: `await request(app).get('/x').expect(200)`. Supertest wraps the app in `http.createServer`, listens on port 0 so the OS assigns a free port, sends a real HTTP request and closes the server afterwards.",
      level: "intermediate",
    },
    {
      question: "What is the difference between a fake, a stub, a spy and a mock?",
      answer: "A fake is a working lightweight implementation (in-memory repository). A stub returns canned values or errors to drive a code path. A spy records calls for later assertions. A mock is a spy with built-in expectations about how it must be called. In HTTP tests, fakes injected through the app factory are usually the best default; stubs drive error paths; spies verify side effects like emails.",
      level: "intermediate",
    },
    {
      question: "Your test suite passes but the process never exits. What do you check?",
      answer: "Open handles: a database pool not closed in `after`, an HTTP server started with `listen` (often from importing a module that listens), a `setInterval` without `unref()`, or a Redis client left connected. `node:test` keeps the file's child process alive while any handle remains. Close resources in `after` hooks and keep side effects out of import time.",
      level: "advanced",
    },
    {
      question: "How do you keep database-backed integration tests isolated?",
      answer: "Use a dedicated test database, apply migrations once before the suite, and reset state per test, either by running each test inside a transaction that is rolled back or by truncating touched tables with `RESTART IDENTITY CASCADE` in `beforeEach`. If several files share one database, run them serially or give each worker its own schema or database (Testcontainers makes per-suite databases easy).",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "create-spy",
      title: "Build a spy",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`createSpy(impl)\` that returns a function which, when called:

- calls \`impl\` (default: a function returning \`undefined\`) with the same arguments and returns its result,
- records the arguments in \`spy.calls\` (an array of argument arrays),
- records the return value in \`spy.results\`; if \`impl\` throws, record \`{ threw: error.message }\` instead and **rethrow** the error.

Also expose \`spy.callCount\`, which always equals the number of calls so far.`,
      requirements: ["Delegate to impl and return its result", "Record arguments and results", "Record and rethrow errors", "callCount stays up to date"],
      input: `const add = createSpy((a, b) => a + b); add(1, 2); add(3, 4); add.results`,
      expectedOutput: `[3, 7]`,
      starter: `function createSpy(impl = () => undefined) {
  function spy(...args) {
    // call impl, record args and result
  }
  return spy;
}
`,
      hints: [
        "Attach arrays to the function object itself: `spy.calls = []`, `spy.results = []`.",
        "Wrap the `impl` call in try/catch so you can record `{ threw: err.message }` and then `throw err`.",
        "Use a getter for callCount: `Object.defineProperty(spy, \"callCount\", { get: () => spy.calls.length })`, or update a number on every call.",
      ],
      tests: [
        { description: "returns and records results", call: `(() => { const s = createSpy((a, b) => a + b); s(1, 2); s(3, 4); return s.results; })()`, expected: [3, 7] },
        { description: "records arguments per call", call: `(() => { const s = createSpy(); s("a"); s("b", 1); return s.calls; })()`, expected: [["a"], ["b", 1]] },
        { description: "callCount tracks calls", call: `(() => { const s = createSpy(); const before = s.callCount; s(); s(); return [before, s.callCount]; })()`, expected: [0, 2] },
        { description: "passes the return value through", call: `createSpy((x) => x * 2)(21)`, expected: 42 },
        { description: "records and rethrows errors", call: `(() => { const s = createSpy(() => { throw new Error("db down"); }); let caught = null; try { s(1); } catch (e) { caught = e.message; } return [caught, s.results, s.calls]; })()`, expected: ["db down", [{ threw: "db down" }], [[1]]], hidden: true },
      ],
      solution: `function createSpy(impl = () => undefined) {
  function spy(...args) {
    spy.calls.push(args);
    try {
      const result = impl(...args);
      spy.results.push(result);
      return result;
    } catch (err) {
      spy.results.push({ threw: err.message });
      throw err;
    }
  }
  spy.calls = [];
  spy.results = [];
  Object.defineProperty(spy, "callCount", { get: () => spy.calls.length });
  return spy;
}`,
      explanation: "This is what `t.mock.fn(impl)` in `node:test` (and `vi.fn`/`jest.fn`) does: a wrapper that delegates to an implementation and records every call. Recording before calling means the arguments are captured even when the implementation throws, and rethrowing keeps the spied code's behaviour unchanged, which is essential: a spy must observe, never alter, the system under test.",
    },
    {
      kind: "code",
      id: "inject-client",
      title: "Write an in-process test client",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`inject(app, { method = "GET", url, headers = {}, body })\` that calls \`app(req, res)\` with a fake response and returns a **promise** of \`{ status, headers, body }\`.

The fake \`res\` must support (all chainable):

- \`status(code)\`; the default status is 200.
- \`set(name, value)\`: store under the **lower-cased** header name.
- \`json(data)\`: sets \`content-type\` to \`application/json\` (unless already set) and resolves with \`body = data\`.
- \`send(text)\`: sets \`content-type\` to \`text/html; charset=utf-8\` (unless already set) and resolves with \`body\` as a string.
- \`end()\`: resolves with \`body = ""\`.

If \`app\` throws or returns a rejected promise, resolve with status 500, headers \`{ "content-type": "application/json" }\` and body \`{ error: "Internal Server Error" }\`. Only the first response counts.`,
      requirements: ["Default status 200 and lower-cased header names", "json, send and end resolve the promise once", "Sync throws and async rejections become a 500 JSON response"],
      input: `inject((req, res) => res.status(201).json({ id: 1 }), { method: "POST", url: "/x" })`,
      expectedOutput: `{ status: 201, headers: { "content-type": "application/json" }, body: { id: 1 } }`,
      starter: `function inject(app, { method = "GET", url, headers = {}, body } = {}) {
  return new Promise((resolve) => {
    const res = {
      statusCode: 200,
      headers: {},
      // status, set, json, send, end
    };
    resolve({ status: 0, headers: {}, body: null });
  });
}
`,
      hints: [
        "Give `res` a private `finish(payload)` helper guarded by a `done` flag that resolves `{ status: this.statusCode, headers: this.headers, body: payload }`.",
        "Every method returns `this` so `res.status(201).json(...)` and `res.set(...).send(...)` chain.",
        "Call the app inside `Promise.resolve().then(() => app(req, res))` and attach `.catch(...)`: that single chain handles both synchronous throws and rejected promises.",
      ],
      tests: [
        { description: "status and json", call: `inject((req, res) => res.status(201).json({ id: 1 }), { method: "POST", url: "/x" })`, expected: { status: 201, headers: { "content-type": "application/json" }, body: { id: 1 } } },
        { description: "set lower-cases headers, send defaults to text/html", call: `inject((req, res) => res.set("X-Request-Id", "abc").send("hi"), { url: "/" })`, expected: { status: 200, headers: { "x-request-id": "abc", "content-type": "text/html; charset=utf-8" }, body: "hi" } },
        { description: "app sees method, url and body", call: `inject((req, res) => res.json({ m: req.method, u: req.url, b: req.body }), { method: "PUT", url: "/a", body: { x: 1 } }).then((r) => r.body)`, expected: { m: "PUT", u: "/a", b: { x: 1 } } },
        { description: "async rejection becomes 500", call: `inject(async () => { throw new Error("boom"); }, { url: "/" }).then((r) => [r.status, r.headers, r.body])`, expected: [500, { "content-type": "application/json" }, { error: "Internal Server Error" }] },
        { description: "sync throw becomes 500", call: `inject(() => { throw new Error("sync"); }, { url: "/" }).then((r) => r.status)`, expected: 500 },
        { description: "end() with 204", call: `inject((req, res) => res.status(204).end(), { method: "DELETE", url: "/a/1" })`, expected: { status: 204, headers: {}, body: "" }, hidden: true },
      ],
      solution: `function inject(app, { method = "GET", url, headers = {}, body } = {}) {
  return new Promise((resolve) => {
    let done = false;
    const res = {
      statusCode: 200,
      headers: {},
      status(code) { this.statusCode = code; return this; },
      set(name, value) { this.headers[name.toLowerCase()] = String(value); return this; },
      finish(payload) {
        if (done) return;
        done = true;
        resolve({ status: this.statusCode, headers: this.headers, body: payload });
      },
      json(data) {
        if (!this.headers["content-type"]) this.headers["content-type"] = "application/json";
        this.finish(data);
        return this;
      },
      send(text) {
        if (!this.headers["content-type"]) this.headers["content-type"] = "text/html; charset=utf-8";
        this.finish(String(text));
        return this;
      },
      end() { this.finish(""); return this; },
    };
    const req = { method, url, headers, body };
    Promise.resolve()
      .then(() => app(req, res))
      .catch(() => {
        res.statusCode = 500;
        res.headers = { "content-type": "application/json" };
        res.finish({ error: "Internal Server Error" });
      });
  });
}`,
      explanation: "Wrapping the call in `Promise.resolve().then(...)` turns a synchronous throw into a rejection, so one `.catch` handles both, which mirrors how Express 5 forwards both kinds of failure to the error handler. The `done` flag models the rule that a response can only be sent once. Supertest and Fastify's `inject()` are production-grade versions of this idea: drive the app as a function and observe its response.",
    },
    {
      kind: "self-check",
      id: "notes-api-suite",
      title: "Write the HTTP test suite for a protected notes route",
      difficulty: "hard",
      language: "javascript",
      prompt: `Your app exposes \`GET /api/notes/:id\` behind a \`requireAuth\` middleware that reads \`Authorization: Bearer <token>\`. \`createApp({ services, auth, logger })\` receives \`auth.verify(token)\` (returns \`{ id, role }\` or throws) and \`services.notes.get(id)\` (returns a note \`{ id, ownerId, body }\` or \`null\`).

Write \`test/notes.test.js\` with \`node:test\` and Supertest that covers: missing token, invalid token, note not found, another user's note, the owner's note and an admin reading any note. Use injected fakes, not module mocks.`,
      requirements: ["Uses node:test and node:assert/strict", "Builds a fresh app per test with fakes", "Covers 401, 404, 403 (or 404), and 200 for owner and admin"],
      starter: `import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../src/app.js";

describe("GET /api/notes/:id", () => {
  // build fakes and the app here
});
`,
      hints: [
        "A fake `auth.verify` can map fixed strings to users: `{ \"token-ada\": { id: \"u1\", role: \"user\" }, \"token-admin\": { id: \"u9\", role: \"admin\" } }` and throw for anything else.",
        "A fake notes service can be a `Map` seeded in `beforeEach` with one note owned by u1 and one owned by u2.",
        "Assert on the body as well as the status, e.g. that the 403/404 body does not include the other user's note text.",
      ],
      checklist: [
        "No test calls `app.listen`; every request goes through `request(app)` and is awaited",
        "The app and its fakes are created in `beforeEach`, so tests pass in any order",
        "Missing and invalid tokens both return 401 with a JSON error",
        "Requesting a non-existent note returns 404",
        "Requesting another user's note returns 403 (or 404 if the API hides existence) without leaking its body",
        "The owner and an admin both receive 200 with the expected note",
      ],
      solution: `import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../src/app.js";

const users = { "token-ada": { id: "u1", role: "user" }, "token-bob": { id: "u2", role: "user" }, "token-admin": { id: "u9", role: "admin" } };
const silentLogger = { info() {}, warn() {}, error() {}, child() { return silentLogger; } };

describe("GET /api/notes/:id", () => {
  let app;

  beforeEach(() => {
    const notes = new Map([
      ["n1", { id: "n1", ownerId: "u1", body: "Ada's secret" }],
      ["n2", { id: "n2", ownerId: "u2", body: "Bob's note" }],
    ]);
    const auth = {
      verify(token) {
        const user = users[token];
        if (!user) throw new Error("invalid token");
        return user;
      },
    };
    const services = { notes: { get: async (id) => notes.get(id) ?? null } };
    app = createApp({ services, auth, logger: silentLogger });
  });

  const get = (id, token) => {
    const req = request(app).get("/api/notes/" + id);
    return token ? req.set("Authorization", "Bearer " + token) : req;
  };

  it("401 without a token", async () => {
    const res = await get("n1").expect(401);
    assert.equal(typeof res.body.error, "string");
  });

  it("401 with an invalid token", async () => {
    await get("n1", "forged").expect(401);
  });

  it("404 for a missing note", async () => {
    await get("nope", "token-ada").expect(404);
  });

  it("403 for another user's note, without leaking it", async () => {
    const res = await get("n1", "token-bob").expect(403);
    assert.doesNotMatch(res.text, /Ada's secret/);
  });

  it("200 for the owner", async () => {
    const res = await get("n1", "token-ada").expect("Content-Type", /json/).expect(200);
    assert.deepEqual(res.body, { id: "n1", ownerId: "u1", body: "Ada's secret" });
  });

  it("200 for an admin", async () => {
    const res = await get("n2", "token-admin").expect(200);
    assert.equal(res.body.id, "n2");
  });
});`,
      explanation: "The suite treats the route as a black box and checks every branch of its contract: authentication, existence and ownership. Fakes injected through `createApp` make each case a one-liner to set up and keep the tests deterministic; the real token verification and SQL are covered separately by unit and integration tests.",
    },
  ],

  quiz: [
    {
      id: "q-listen-port",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "When you pass an Express app to `request(app)` in Supertest, which port does the test server use?",
      options: ["Always 3000", "The value of `process.env.PORT`", "An ephemeral port chosen by the OS because it listens on port 0", "No port: Supertest calls the router directly without HTTP"],
      answer: 2,
      explanation: "Supertest wraps the app in `http.createServer` and listens on port 0, so the kernel assigns a free port. Requests still travel over real HTTP on loopback.",
      optionNotes: [null, null, null, "That is how `inject()`-style clients work (e.g. Fastify's), not Supertest; Supertest uses a real socket."],
    },
    {
      id: "q-missing-await",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "This test always passes, even when the endpoint returns 500. Why?",
      code: { language: "javascript", code: `it("creates a user", () => {\n  request(app).post("/users").send({ email: "a@b.c" }).expect(201);\n});` },
      options: ["`.expect` only works with Jest", "The request is not awaited or returned, so the test finishes before the assertion runs", "Supertest ignores status codes for POST", "`send` must be called after `expect`"],
      answer: 1,
      explanation: "A test passes if its function returns without throwing. Without `await`/`return`, the assertion's failure happens after the test has already been marked as passed.",
    },
    {
      id: "q-agent",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which Supertest function creates a client that keeps cookies between requests, for testing session login flows? (`request.____(app)`)",
      accepted: ["agent", "request.agent", "request.agent(app)"],
      explanation: "`request.agent(app)` persists `Set-Cookie` values and sends them on subsequent requests.",
    },
    {
      id: "q-doubles",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "For HTTP tests of an order API, which dependencies are good candidates to replace with injected doubles? (Select all that apply)",
      options: ["The payment provider's HTTP client", "The clock (`Date.now`)", "Express's router", "The order repository (for route-level tests)", "Your Zod validation schemas"],
      answers: [0, 1, 3],
      explanation: "Replace things that are slow, external or non-deterministic. Express and your own validation schemas are part of what the HTTP test is supposed to verify.",
      optionNotes: [null, null, "Mocking the framework means you are no longer testing the real pipeline.", null, "Validation is part of the route contract; test it, don't fake it."],
    },
    {
      id: "q-isolation",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "By default, `node --test` runs each test file in its own child process, so module-level state in one file cannot leak into another file.",
      answer: true,
      explanation: "Process isolation is the default (`--test-isolation=process`). Tests inside the same file still share module state, so reset it in hooks.",
    },
    {
      id: "q-strict",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What happens when this assertion runs?",
      code: { language: "javascript", code: `import assert from "node:assert/strict";\nassert.deepEqual({ id: "1" }, { id: 1 });` },
      options: ["It passes", "It throws an AssertionError", "It logs a warning", "It passes only in Node 24"],
      answer: 1,
      explanation: "In strict mode `deepEqual` behaves like `deepStrictEqual`: `\"1\"` and `1` are different, so it throws.",
    },
  ],

  recap: [
    "Test services as units, routes with Supertest plus injected fakes, and repositories against a real database.",
    "`createApp(deps)` must not listen; Supertest binds it to port 0 per request chain.",
    "`node:test` + `node:assert/strict` cover runner, hooks, mocks, timers and coverage without extra dependencies.",
    "Always `await` Supertest chains; assert on status, headers and body.",
    "Fresh app and state per test; close pools and servers in `after` so the process exits.",
  ],

  flashcards: [
    { id: "fc-supertest", kind: "definition", front: "What does `request(app)` in Supertest do?", back: "Wraps the app in `http.createServer`, listens on port 0, sends a real HTTP request, and lets you assert on status, headers and body." },
    { id: "fc-node-test", kind: "syntax", front: "Run all tests with Node's built-in runner, with coverage?", back: "`node --test --experimental-test-coverage`" },
    { id: "fc-agent", kind: "concept", front: "How do you test a cookie-session login flow with Supertest?", back: "Use `request.agent(app)`: it stores `Set-Cookie` and sends cookies on later requests." },
    { id: "fc-hang", kind: "mistake", front: "Tests pass but the process never exits. Likely cause?", back: "An open handle: an unclosed DB pool, a server from `app.listen` at import time, or an interval without `unref()`." },
    { id: "fc-fake", kind: "interview", front: "Fake vs stub?", back: "A fake is a working simplified implementation (in-memory repo); a stub returns canned values or errors to drive a path." },
  ],

  references: [
    { label: "Node.js: Test runner (node:test)", url: "https://nodejs.org/api/test.html" },
    { label: "Node.js: Assert (strict mode)", url: "https://nodejs.org/api/assert.html#strict-assertion-mode" },
    { label: "Supertest on GitHub", url: "https://github.com/ladjs/supertest" },
    { label: "Testcontainers for Node.js", url: "https://node.testcontainers.org/" },
  ],
};

export default testingWithSupertest;
