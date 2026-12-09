import type { Lesson } from "@/types/content";

const errorHandlingAndDefensiveProgramming: Lesson = {
  slug: "error-handling-and-defensive-programming",
  title: "Error Handling, Defensive Programming and Observability",
  level: "advanced",
  minutes: 45,
  summary: "Classify failures, validate untrusted input at the boundary, wrap errors with `cause`, retry only what is safe to retry, and emit structured logs, metrics and traces so production problems can be diagnosed.",
  objectives: [
    "Distinguish programmer errors (bugs) from operational errors and expected domain failures",
    "Validate and parse untrusted input once at the system boundary and fail fast on broken invariants",
    "Choose between throwing exceptions and returning result objects",
    "Create custom Error classes and preserve the original error with the `cause` option",
    "Retry transient failures safely with exponential backoff, jitter and idempotency",
    "Emit structured logs and explain how logs, metrics and traces complement each other",
  ],
  keyConcepts: ["Programmer vs operational errors", "Fail fast", "Parse, don't validate", "Result objects", "Error cause chain", "Exponential backoff and jitter", "Idempotency", "Structured logging", "Logs, metrics, traces", "Invariants and assertions"],

  what: `**Error handling** is everything a program does when reality does not match the happy path: invalid input, a database that times out, a file that is missing, or a bug in our own code. **Defensive programming** is the habit of writing code that detects those situations early and reacts predictably instead of silently corrupting data.

Not all failures are the same:

- **Programmer errors** are bugs: calling a function with \`undefined\`, reading a property of \`null\`, breaking an invariant. The right response is to *fail fast* and fix the code.
- **Operational errors** are things that go wrong in a correct program: network timeouts, a full disk, a 503 from a dependency. They must be anticipated and handled (retry, fallback, clear error to the user).
- **Expected domain outcomes** such as "card declined" or "username taken" are not really errors at all; they are normal results that the caller must handle.

**Observability** is the other half: the logs, metrics and traces that let you understand what the system did after the fact, without attaching a debugger to production.`,

  why: `Most production incidents are not caused by the happy path. They come from the timeout nobody handled, the retry loop that hammered a struggling service, the \`catch {}\` that swallowed the real error, or the log line that said "something went wrong" with no context.

Good error handling turns a 3 a.m. mystery into a log entry that says *which* request failed, *why*, and *what the underlying cause was*. Validating at the boundary means the rest of the code can trust its data instead of re-checking everywhere. Safe retries make systems resilient to the transient failures that are guaranteed to happen in any networked application, and idempotency makes those retries safe for operations like payments.`,

  how: `A robust strategy has a few layers:

1. **At the boundary** (HTTP handler, message consumer, CLI, file reader) untrusted data is *parsed* into well-typed domain values. Invalid input is rejected with a precise message right there.
2. **Inside the core**, functions assume valid data and check *invariants* with assertions. A broken invariant throws immediately: it means there is a bug.
3. **Expected failures** are returned as values (\`{ ok: false, error }\`) or as specific error types so callers are forced to deal with them.
4. **Operational errors** from I/O are caught close to the I/O, wrapped with context (\`new Error("Failed to load user 42", { cause: err })\`), retried if transient and idempotent, and rethrown otherwise.
5. **At the top level** (request handler, job runner) one central handler logs the full error chain as structured data, records a metric, maps the error to a response (400, 404, 503) and never leaks internals to the client.`,

  subtopics: [
    {
      title: "Programmer errors, operational errors and expected outcomes",
      body: `Classify every failure before deciding how to handle it:

| Kind | Examples | Handling |
|---|---|---|
| Programmer error (bug) | \`TypeError: Cannot read properties of undefined\`, wrong argument type, broken invariant | Fail fast, crash the request (or the process), alert, fix the code. Do not retry. |
| Operational error | Timeout, connection reset, HTTP 503, disk full, rate limited (429) | Handle: retry if transient, fall back, or return a clear "try again" error. |
| Expected domain outcome | Card declined, out of stock, email already registered | Return as a normal value or specific error type; show the user a helpful message. |

Trying to "recover" from a programmer error is dangerous: the program is in a state its author never imagined, and continuing may corrupt data. Node.js's own guidance is that after an uncaught exception the process should log and exit, letting a supervisor (systemd, Kubernetes, PM2) restart it.`,
    },
    {
      title: "Fail fast and validate at the boundary (parse, don't validate)",
      body: `**Fail fast** means detecting a problem as close as possible to where it originates. A missing config variable should stop the app at startup, not cause a confusing error two hours later when the first email is sent.

**Parse, don't validate** (a phrase popularised by Alexis King) means the boundary does not just *check* raw input and pass it along unchanged; it *converts* it into a trusted value: strings trimmed and normalised, numbers converted, unknown fields dropped. Code inside the core then receives only parsed values and never has to ask "is this really a number?" again. Libraries such as Zod or Valibot implement this pattern with schemas; the idea works with plain functions too.`,
      code: {
        language: "javascript",
        code: `// Startup: fail fast on missing configuration
function requireEnv(env, name) {
  const value = env[name];
  if (value === undefined || value === "") {
    throw new Error("Missing required environment variable " + name);
  }
  return value;
}

// Boundary: turn raw input into a trusted value (or reject it)
function parsePagination(query) {
  const page = Number(query.page ?? 1);
  const size = Number(query.size ?? 20);
  if (!Number.isInteger(page) || page < 1) throw new RangeError("page must be a positive integer");
  if (!Number.isInteger(size) || size < 1 || size > 100) throw new RangeError("size must be 1-100");
  return { page, size, offset: (page - 1) * size };
}`,
      },
    },
    {
      title: "Throwing vs returning result objects",
      body: `JavaScript has exceptions, but an exception is invisible in a function's signature: the caller does not know which errors to expect. Two styles coexist:

- **Throw** for programmer errors and for operational errors that most callers cannot handle locally (they bubble up to the central handler).
- **Return a result** (\`{ ok: true, value }\` or \`{ ok: false, error }\`) for *expected* outcomes that the immediate caller must handle, such as validation failures. In TypeScript a discriminated union makes forgetting the error branch a compile error.

Avoid mixing them randomly: a function that sometimes throws and sometimes returns \`null\` for the same kind of failure is the hardest to use correctly.`,
      code: {
        language: "javascript",
        code: `// Expected outcome: return it
function reserveSeat(seats, seatId) {
  if (!seats.has(seatId)) return { ok: false, error: "unknown_seat" };
  if (seats.get(seatId) !== null) return { ok: false, error: "already_taken" };
  return { ok: true, value: seatId };
}

// Caller is forced to look at ok
const result = reserveSeat(new Map([["A1", null]]), "A1");
if (!result.ok) console.log("Cannot reserve:", result.error);
else console.log("Reserved", result.value);`,
      },
    },
    {
      title: "Custom error classes and the cause chain",
      body: `Throw instances of \`Error\` (or subclasses), never strings or plain objects: only \`Error\` objects capture a stack trace. Subclasses let the central handler map errors to responses with \`instanceof\` or a \`code\` property instead of fragile message matching.

Since ES2022 the \`Error\` constructor accepts \`{ cause }\` as a second argument. Use it when you catch a low-level error and rethrow a higher-level one: you add context ("Failed to load user 42") without losing the original ("ECONNREFUSED"). Node.js prints the whole chain for uncaught errors, and loggers can walk \`err.cause\` recursively. \`AggregateError\` (used by \`Promise.any\`) groups several errors in its \`errors\` array.`,
      code: {
        language: "javascript",
        code: `class AppError extends Error {
  constructor(message, { code, status = 500, cause } = {}) {
    super(message, { cause });
    this.name = this.constructor.name; // "NotFoundError", "ConflictError", ...
    this.code = code;
    this.status = status;
  }
}
class NotFoundError extends AppError {
  constructor(what, options = {}) {
    super(what + " not found", { ...options, code: "NOT_FOUND", status: 404 });
  }
}`,
      },
    },
    {
      title: "Retries, exponential backoff, jitter and idempotency",
      body: `Transient failures (timeouts, 503, 429, connection resets) often succeed on a second attempt. A good retry policy:

- **Retries only retryable errors**: never retry a 400 Bad Request or a bug; it will fail the same way.
- **Backs off exponentially**: wait 100 ms, 200 ms, 400 ms... so a struggling dependency gets breathing room. Respect a \`Retry-After\` header when present.
- **Adds jitter** (randomness in the delay) so thousands of clients that failed at the same moment do not retry in synchronized waves (the "thundering herd").
- **Caps attempts and total time** and then gives up with an error that carries the last cause.
- **Is only applied to idempotent operations.** An operation is *idempotent* if doing it twice has the same effect as doing it once (GET, PUT, DELETE by id). For non-idempotent operations such as "charge card", clients send an **idempotency key** and the server stores the result per key, so a retried request returns the original result instead of charging twice. Payment APIs such as Stripe work this way.

Retries multiply load: three layers each retrying three times turn one failure into 27 calls. Retry at one layer only, and combine with timeouts and circuit breakers (see the System Design course).`,
    },
    {
      title: "Structured logging and observability: logs, metrics, traces",
      body: `**Structured logs** are machine-parseable records (usually one JSON object per line) with consistent fields: \`time\`, \`level\`, \`msg\`, \`service\`, \`requestId\`, plus event-specific fields. Unlike free-text logs they can be filtered and aggregated ("all errors for requestId X", "count of payment_failed by code"). Popular Node.js loggers such as Pino emit JSON by default.

Observability rests on three complementary signals:

| Signal | Answers | Example |
|---|---|---|
| **Logs** | What exactly happened in this event? | \`{"level":"error","msg":"payment failed","requestId":"r-7"}\` |
| **Metrics** | How much / how often, over time? Cheap to store, good for alerts | \`http_requests_total{status="500"}\`, p99 latency |
| **Traces** | Where did the time go across services for one request? | A trace with spans: api → orders → payments → db |

**OpenTelemetry** is the vendor-neutral standard for producing all three; a shared trace id lets you jump from a metric spike to the slow traces to the matching logs. Never log secrets, passwords, tokens or full card numbers, and avoid logging personal data you do not need.`,
    },
    {
      title: "Assertions and invariants",
      body: `An **invariant** is a condition that must always hold if the code is correct: an order total is never negative, a balance equals the sum of its transactions, a sorted array stays sorted. An **assertion** checks an invariant and throws immediately when it is violated, turning silent data corruption into a loud, early, debuggable failure.

Assertions are for *bugs*, not for user input: user input is validated at the boundary with proper error messages. Node.js ships \`node:assert\`; in browser code a tiny \`invariant(condition, message)\` helper does the same. Keep assertions cheap enough to leave enabled in production.`,
      code: {
        language: "javascript",
        code: `function invariant(condition, message) {
  if (!condition) throw new Error("Invariant violated: " + message);
}

function applyDiscount(totalCents, percent) {
  invariant(Number.isInteger(totalCents) && totalCents >= 0, "total must be a non-negative integer");
  invariant(percent >= 0 && percent <= 100, "percent must be 0-100");
  const result = Math.round(totalCents * (1 - percent / 100));
  invariant(result <= totalCents, "discount cannot increase the total");
  return result;
}`,
      },
    },
  ],

  syntax: {
    body: "The core JavaScript building blocks for error handling.",
    code: {
      language: "javascript",
      code: `try {
  riskyOperation();
} catch (err) {
  // err can be anything that was thrown; check before using it
  if (err instanceof RangeError) handleRange(err);
  else throw new Error("riskyOperation failed", { cause: err }); // add context, keep the original
} finally {
  releaseResources(); // runs on success, error, or return
}

// Promises / async functions
try {
  const data = await fetchData();
} catch (err) {
  console.error(err.message, err.cause);
}

// Custom error class
class ValidationError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "ValidationError";
  }
}`,
    },
  },

  examples: [
    {
      id: "cause-chain",
      title: "Wrapping a low-level error with context and cause",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `class DataAccessError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "DataAccessError";
  }
}

function queryDatabase() {
  throw new Error("connection refused");
}

function loadUser(id) {
  try {
    return queryDatabase("SELECT * FROM users WHERE id = $1", [id]);
  } catch (err) {
    // Add context for humans, keep the original for debugging
    throw new DataAccessError("Failed to load user " + id, { cause: err });
  }
}

try {
  loadUser(42);
} catch (err) {
  console.log(err.name);
  console.log(err.message);
  console.log(err instanceof DataAccessError, err instanceof Error);
  console.log(err.cause.message);
}`,
      expectedOutput: `DataAccessError
Failed to load user 42
true true
connection refused`,
      explanation: "The low-level error says *what* broke (connection refused); the wrapper says *which operation* was affected (loading user 42). Without `cause`, rethrowing a new error would lose the original stack and message; with it, loggers and Node's uncaught-error printer can show the whole chain. Setting `name` makes the class visible in logs and lets handlers branch on `instanceof`.",
    },
    {
      id: "parse-at-boundary",
      title: "Parse untrusted input once, at the boundary",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function parseOrder(input) {
  if (typeof input !== "object" || input === null) {
    return { ok: false, errors: ["body must be an object"] };
  }
  const errors = [];
  const quantity = Number(input.quantity);
  if (!Number.isInteger(quantity) || quantity < 1) errors.push("quantity must be a positive integer");
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  if (!email.includes("@")) errors.push("email is invalid");
  if (errors.length > 0) return { ok: false, errors };
  // Only known, normalised fields leave the boundary
  return { ok: true, value: Object.freeze({ quantity, email }) };
}

console.log(parseOrder({ quantity: "3", email: " Ada@Example.com ", isAdmin: true }));
console.log(parseOrder({ quantity: 0, email: "nope" }));
console.log(parseOrder(null));`,
      expectedOutput: `{ ok: true, value: { quantity: 3, email: 'ada@example.com' } }
{ ok: false, errors: [ 'quantity must be a positive integer', 'email is invalid' ] }
{ ok: false, errors: [ 'body must be an object' ] }`,
      explanation: "The parser converts `\"3\"` to `3`, normalises the email and drops the unexpected `isAdmin` field (a classic mass-assignment attack vector). It reports *all* problems at once so a form can show every error, and returns a result object because invalid input is an expected outcome, not a bug. Everything after this function can trust `value`.",
    },
    {
      id: "retry-backoff",
      title: "Retry with exponential backoff (testable, no real waiting)",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `async function retry(fn, { attempts = 4, baseMs = 100, sleep, isRetryable }) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastError = err;
      if (!isRetryable(err) || attempt === attempts) break;
      await sleep(baseMs * 2 ** (attempt - 1)); // 100, 200, 400, ...
    }
  }
  throw new Error("Gave up after retries", { cause: lastError });
}

// Inject sleep so the example is deterministic (production: real timer + jitter)
const delays = [];
const fakeSleep = (ms) => { delays.push(ms); return Promise.resolve(); };
const isRetryable = (err) => err.retryable === true;

let calls = 0;
async function flakyService() {
  calls++;
  if (calls < 3) {
    const err = new Error("503 Service Unavailable");
    err.retryable = true;
    throw err;
  }
  return "ok on call " + calls;
}

console.log(await retry(flakyService, { sleep: fakeSleep, isRetryable }));
console.log(delays);

try {
  await retry(async () => { throw new Error("400 Bad Request"); }, { sleep: fakeSleep, isRetryable });
} catch (err) {
  console.log(err.message, "<-", err.cause.message);
}
console.log(delays);`,
      expectedOutput: `ok on call 3
[ 100, 200 ]
Gave up after retries <- 400 Bad Request
[ 100, 200 ]`,
      explanation: "The 503 is retryable, so the helper waits 100 ms then 200 ms and the third call succeeds. The 400 is not retryable: the helper gives up immediately (no new delays recorded) and the final error carries the real cause. Injecting `sleep` keeps the code testable; in production pass `(ms) => new Promise((r) => setTimeout(r, ms * (0.5 + Math.random())))` to add jitter.",
    },
    {
      id: "structured-logger",
      title: "Real-world: a structured JSON logger with request context",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function createLogger(base, clock) {
  function write(level, msg, fields = {}) {
    console.log(JSON.stringify({ time: clock(), level, msg, ...base, ...fields }));
  }
  return {
    info: (msg, fields) => write("info", msg, fields),
    error: (msg, fields) => write("error", msg, fields),
    // child loggers inherit context such as requestId
    child: (extra) => createLogger({ ...base, ...extra }, clock),
  };
}

function serializeError(err) {
  return {
    name: err.name,
    message: err.message,
    cause: err.cause instanceof Error ? serializeError(err.cause) : err.cause,
  };
}

const clock = () => "2026-01-01T00:00:00.000Z"; // fixed for the example
const logger = createLogger({ service: "orders" }, clock);
const reqLog = logger.child({ requestId: "req-7" });

reqLog.info("order created", { orderId: 991, totalCents: 4599 });
try {
  throw new Error("payment failed", { cause: new Error("card declined") });
} catch (err) {
  reqLog.error("checkout failed", { err: serializeError(err) });
}`,
      expectedOutput: `{"time":"2026-01-01T00:00:00.000Z","level":"info","msg":"order created","service":"orders","requestId":"req-7","orderId":991,"totalCents":4599}
{"time":"2026-01-01T00:00:00.000Z","level":"error","msg":"checkout failed","service":"orders","requestId":"req-7","err":{"name":"Error","message":"payment failed","cause":{"name":"Error","message":"card declined"}}}`,
      explanation: "Every line is a JSON object with the same core fields, so a log platform can filter by `requestId` or count `checkout failed` by `err.cause.message`. `JSON.stringify(err)` would print `{}` because `message` and `stack` are non-enumerable, which is why errors are serialised explicitly (Pino and similar loggers do this for you). The child logger pattern attaches request context once instead of at every call.",
    },
  ],

  internals: `### What happens when you throw

- \`throw\` unwinds the call stack frame by frame until it finds an enclosing \`try\`/\`catch\`. Each \`finally\` block on the way runs. If nothing catches it, the host reports an uncaught exception: browsers log it, Node.js prints the error (including the \`cause\` chain) and exits with code 1 unless an \`uncaughtException\` handler is installed.
- The **stack trace** is captured when the \`Error\` object is *constructed*, not when it is thrown. That is why throwing a string gives no stack, and why creating an error in one place and throwing it later points to the wrong line. V8 records \`Error.stackTraceLimit\` frames (10 by default) and formats them lazily on first access to \`err.stack\`.
- For **async code**, a rejected promise with no handler triggers \`unhandledrejection\` (browser) or \`unhandledRejection\` (Node). Since Node.js 15 the default mode is \`throw\`, so an unhandled rejection crashes the process like an uncaught exception. V8's *zero-cost async stack traces* reconstruct the \`await\` chain in \`err.stack\`.
- **try/catch cost**: modern V8 optimises functions that contain \`try\`/\`catch\`; the cost is in *throwing* (capturing the stack), so do not use exceptions for normal control flow in hot loops.
- **Retries and idempotency keys** on the server side are typically implemented as a table keyed by \`(client, idempotency_key)\` storing the request hash and the response; a unique constraint makes concurrent duplicates fail safely.`,

  mistakes: [
    {
      title: "Swallowing errors",
      explanation: "An empty `catch` hides the failure: the operation silently did nothing and nobody knows why. Either handle the error meaningfully, or add context and rethrow.",
      wrong: { language: "javascript", code: `try {\n  await saveInvoice(invoice);\n} catch (err) {\n  // ignore\n}` },
      right: { language: "javascript", code: `try {\n  await saveInvoice(invoice);\n} catch (err) {\n  throw new Error("Failed to save invoice " + invoice.id, { cause: err });\n}` },
    },
    {
      title: "Throwing strings or plain objects",
      explanation: "Only `Error` objects carry a stack trace and work with `instanceof` and `cause`. A thrown string tells you nothing about where it came from.",
      wrong: { language: "javascript", code: `if (!user) throw "user not found";` },
      right: { language: "javascript", code: `if (!user) throw new NotFoundError("User " + id);` },
    },
    {
      title: "Retrying non-idempotent or non-retryable operations",
      explanation: "Retrying a 400 wastes time; retrying a payment without an idempotency key can charge the customer twice; retrying at every layer multiplies load during an outage.",
      wrong: { language: "javascript", code: `for (let i = 0; i < 5; i++) {\n  try { return await chargeCard(order); } catch {}\n}` },
      right: { language: "javascript", code: `return retry(() => chargeCard(order, { idempotencyKey: order.id }), {\n  attempts: 3,\n  isRetryable: (err) => err.status === 503 || err.status === 429,\n  sleep: sleepWithJitter,\n});` },
    },
    {
      title: "Leaking internals to clients",
      explanation: "Returning `err.message` or the stack trace to API clients can expose SQL, file paths or library versions to attackers. Log the details server-side with a correlation id; return a generic message plus that id.",
      wrong: { language: "javascript", code: `res.status(500).json({ error: err.stack });` },
      right: { language: "javascript", code: `logger.error("unhandled error", { requestId, err: serializeError(err) });\nres.status(500).json({ error: "Internal error", requestId });` },
    },
    {
      title: "Validating the same data everywhere (or nowhere)",
      explanation: "Scattering `if (typeof x !== \"number\")` checks through the core makes code noisy and still misses cases. Parse once at the boundary into trusted values; use assertions inside for invariants.",
    },
  ],

  bestPractices: [
    "Classify failures: fail fast on bugs, handle operational errors, return expected outcomes as values.",
    "Parse untrusted input at the boundary into trusted, normalised values; reject unknown fields.",
    "Always throw `Error` instances; add context by wrapping with `{ cause }` instead of replacing the original error.",
    "Handle errors centrally at the top of each request or job: log once, map to a safe response, record a metric.",
    "Retry only transient errors on idempotent operations, with exponential backoff, jitter, a cap and a single retry layer.",
    "Log structured JSON with a request or trace id; never log secrets or unnecessary personal data.",
    "Use assertions for invariants and keep them enabled in production when they are cheap.",
  ],

  interview: [
    {
      question: "What is the difference between a programmer error and an operational error, and how do you handle each?",
      answer: "A programmer error is a bug (wrong type, null dereference, broken invariant); the program is in an unexpected state, so you fail fast, log, and fix the code; restarting the process is often safer than continuing. An operational error is a runtime condition a correct program must expect (timeout, 503, disk full); you handle it with retries, fallbacks, or a clear error response.",
      level: "intermediate",
    },
    {
      question: "How do you make retries safe for an operation like \"create payment\"?",
      answer: "Make it idempotent with an idempotency key: the client generates a unique key per logical operation and sends it with every attempt; the server stores the key with the result (unique constraint) and returns the stored result for duplicates instead of charging again. Combine with exponential backoff and jitter, retry only transient errors, cap the attempts, and retry at a single layer.",
      level: "advanced",
    },
    {
      question: "What are logs, metrics and traces, and when do you use each?",
      answer: "Logs are detailed records of individual events, ideal for investigating a specific failure. Metrics are numeric aggregates over time (request rate, error rate, latency percentiles), cheap to store and used for dashboards and alerts. Traces follow one request across services as a tree of timed spans, showing where latency or errors originate. A shared trace id links them; OpenTelemetry is the standard way to emit all three.",
      level: "intermediate",
    },
    {
      question: "When would you return a result object instead of throwing?",
      answer: "When the failure is an expected outcome that the immediate caller must handle, such as validation errors or \"out of stock\". Returning it makes the failure explicit in the function's contract (and, in TypeScript, checked by the compiler). Throw for bugs and for failures that should propagate to a central handler.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "parse-age",
      title: "Parse an age field at the boundary",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`parseAge(input)\` that turns raw form input into a trusted age. Return \`{ ok: true, value }\` on success, otherwise \`{ ok: false, error }\` with exactly one of these messages, checked in this order:

1. \`"age is required"\` if the input is \`undefined\`, \`null\`, or a string that is empty after trimming.
2. \`"age must be an integer"\` if the (trimmed) value is not an integer number.
3. \`"age must be between 0 and 150"\` if it is out of range.

Strings like \`" 42 "\` are valid and become the number \`42\`.`,
      requirements: ["Accept numbers and numeric strings", "Trim strings", "Return a result object, never throw", "Check rules in the given order"],
      input: `parseAge(" 42 ")`,
      expectedOutput: "{ ok: true, value: 42 }",
      starter: `function parseAge(input) {
  return { ok: true, value: Number(input) };
}
`,
      hints: [
        "Handle the missing cases first; note that `Number(\"\")` is `0`, so empty strings must be rejected before converting.",
        "After trimming, convert with `Number(...)` and check `Number.isInteger(n)`.",
        "Finally check `n < 0 || n > 150`.",
      ],
      tests: [
        { description: "numeric string with spaces", call: `parseAge(" 42 ")`, expected: { ok: true, value: 42 } },
        { description: "number input", call: `parseAge(7)`, expected: { ok: true, value: 7 } },
        { description: "empty string", call: `parseAge("   ")`, expected: { ok: false, error: "age is required" } },
        { description: "decimal", call: `parseAge("4.5")`, expected: { ok: false, error: "age must be an integer" } },
        { description: "not a number", call: `parseAge("abc")`, expected: { ok: false, error: "age must be an integer" } },
        { description: "out of range", call: `parseAge(-1)`, expected: { ok: false, error: "age must be between 0 and 150" } },
        { description: "null", call: `parseAge(null)`, expected: { ok: false, error: "age is required" }, hidden: true },
        { description: "upper bound", call: `parseAge("150")`, expected: { ok: true, value: 150 }, hidden: true },
      ],
      solution: `function parseAge(input) {
  if (input === undefined || input === null) return { ok: false, error: "age is required" };
  const raw = typeof input === "string" ? input.trim() : input;
  if (raw === "") return { ok: false, error: "age is required" };
  const n = Number(raw);
  if (!Number.isInteger(n)) return { ok: false, error: "age must be an integer" };
  if (n < 0 || n > 150) return { ok: false, error: "age must be between 0 and 150" };
  return { ok: true, value: n };
}`,
      explanation: "The function is a tiny parser: it normalises (trim, convert), checks rules in a fixed order, and returns a result object because invalid input is expected. Rejecting empty strings before `Number()` matters because `Number(\"\")` is `0`, a classic source of silent bugs. Code behind this boundary can rely on `value` being an integer in range.",
    },
    {
      kind: "code",
      id: "retry-helper",
      title: "Write a retry helper that keeps the cause",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`async function retry(fn, { attempts, isRetryable })\`.

- Call \`fn(attempt)\` (attempt starts at 1). If it resolves, return its value.
- If it throws and \`isRetryable(err)\` is true and attempts remain, call it again.
- If the error is not retryable, stop immediately.
- When giving up, throw \`new Error("Failed after N attempts", { cause: lastError })\` where N is the number of calls actually made.

No delays are required for this exercise.`,
      requirements: ["Return the first successful value", "Stop on non-retryable errors", "Never call fn more than `attempts` times", "Final error has the right message and `cause`"],
      input: "A function that fails twice with a retryable error, then returns 3; attempts: 5",
      expectedOutput: "3",
      starter: `async function retry(fn, { attempts, isRetryable }) {
  return fn(1);
}
`,
      hints: [
        "Use a `for` loop from 1 to `attempts` with `try { return await fn(attempt); } catch (err) { ... }`.",
        "Remember the last error and the number of calls; `break` out of the loop when the error is not retryable.",
        "After the loop: `throw new Error(\"Failed after \" + calls + \" attempts\", { cause: lastError })`.",
      ],
      tests: [
        {
          description: "succeeds after transient failures",
          call: `(async () => { let n = 0; return await retry(async () => { n++; if (n < 3) throw new Error("t"); return n; }, { attempts: 5, isRetryable: () => true }); })()`,
          expected: 3,
        },
        {
          description: "gives up after max attempts with cause",
          call: `(async () => { try { await retry(async () => { throw new Error("timeout"); }, { attempts: 3, isRetryable: () => true }); return "no error"; } catch (e) { return [e.message, e.cause.message]; } })()`,
          expected: ["Failed after 3 attempts", "timeout"],
        },
        {
          description: "stops immediately on non-retryable error",
          call: `(async () => { let n = 0; try { await retry(async () => { n++; throw new Error("bad request"); }, { attempts: 5, isRetryable: () => false }); } catch (e) { return [n, e.message]; } })()`,
          expected: [1, "Failed after 1 attempts"],
        },
        {
          description: "passes the attempt number",
          call: `(async () => { const seen = []; await retry(async (a) => { seen.push(a); if (a < 2) throw new Error("x"); return a; }, { attempts: 3, isRetryable: () => true }); return seen; })()`,
          expected: [1, 2],
          hidden: true,
        },
      ],
      solution: `async function retry(fn, { attempts, isRetryable }) {
  let lastError;
  let calls = 0;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    calls++;
    try {
      return await fn(attempt);
    } catch (err) {
      lastError = err;
      if (!isRetryable(err)) break;
    }
  }
  throw new Error("Failed after " + calls + " attempts", { cause: lastError });
}`,
      explanation: "`return await` inside `try` is essential: without `await`, a rejected promise would escape the `catch`. The final error adds context (how many calls were made) while `cause` preserves the real failure for logs. In production you would add an injected `sleep` with exponential backoff and jitter between attempts, as in the advanced example.",
    },
    {
      kind: "self-check",
      id: "checkout-error-design",
      title: "Design the error handling for a checkout endpoint",
      difficulty: "hard",
      language: "text",
      prompt: `A \`POST /checkout\` endpoint validates the cart, reserves stock (inventory service), charges the card (payment provider) and stores the order (PostgreSQL). Write an error-handling design:

1. List the possible failures and classify each as programmer error, operational error or expected outcome.
2. For each, state the HTTP status returned, whether it is retried and where.
3. Describe how you prevent double charges when the client or your code retries.
4. List the fields of the log entry written when checkout fails, and the metrics you would record.`,
      requirements: ["Classify at least six failures", "Specify retries and idempotency", "Define the log fields and metrics"],
      hints: [
        "Think about each external call: what can go wrong, is it transient, is it safe to repeat?",
        "Card declined is not an error of your system; a 503 from the payment provider is.",
      ],
      checklist: [
        "Invalid cart input is rejected at the boundary with 400/422 and a list of field errors; never retried",
        "Out of stock and card declined are expected outcomes (409 / 402 or 422) with user-friendly messages; never retried",
        "Inventory or payment timeouts/503s are operational: retried with backoff and jitter at one layer, then 503 to the client",
        "The payment call uses an idempotency key derived from the checkout/order id so retries cannot double-charge",
        "Unexpected exceptions (bugs) return a generic 500 with a request id; the full cause chain is logged server-side",
        "The failure log includes time, level, msg, service, requestId/traceId, userId (not card data), step, error name/message/cause, attempt count",
        "Metrics include checkout attempts/failures by reason, payment provider latency, and retry counts",
      ],
      solution: `Failures:
- Malformed body / unknown product id      -> expected (boundary), 400/422 with field errors, no retry
- Item out of stock                         -> expected, 409, no retry, show message
- Card declined / insufficient funds        -> expected, 402 (or 422), no retry
- Inventory service timeout / 503           -> operational, retry 3x (100/200/400 ms + jitter) in the inventory client only, then 503 + Retry-After
- Payment provider timeout / 503 / 429      -> operational, retry with the SAME idempotency key, then 503
- DB serialization failure / connection lost-> operational, retry the transaction once or twice, then 503
- TypeError / invariant violation           -> programmer error, 500 generic message + requestId, alert, no retry

Double charges:
- idempotencyKey = "checkout-" + checkoutId (created when the cart is submitted, stored client-side)
- payment provider stores result per key; our orders table has UNIQUE(checkout_id)
- if the client retries POST /checkout with the same checkoutId, we return the existing order

Failure log (JSON):
{ time, level: "error", msg: "checkout failed", service: "checkout", requestId, traceId,
  userId, checkoutId, step: "charge", attempt: 3,
  err: { name, message, code, cause: {...} } }   // no card numbers, no tokens

Metrics:
- checkout_requests_total{result="success|declined|out_of_stock|error"}
- payment_request_duration_seconds (histogram), retries_total{dependency}
- alert on error rate > 2% for 5 minutes`,
      explanation: "The design separates outcomes the user can fix (400/402/409) from failures of your system (503/500), retries only the transient ones at a single layer, and uses idempotency keys so retries are safe. The log entry carries enough context to find the request and its cause chain without leaking sensitive data, and metrics provide the alerting signal.",
    },
  ],

  quiz: [
    {
      id: "q-classify",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which of these is an **operational** error?",
      options: ["Calling `user.name` when `user` is `undefined`", "The payment provider returns HTTP 503", "A user enters an invalid email address", "A function receives a string instead of a number from another module"],
      answer: 1,
      optionNotes: ["This is a programmer error (a bug).", null, "Invalid user input is an expected outcome handled at the boundary.", "This is a programmer error: a contract between modules was broken."],
      explanation: "A 503 from a dependency is a runtime condition that a correct program must expect and handle (retry, fallback, or a clear error).",
    },
    {
      id: "q-cause-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `try {\n  try {\n    throw new Error("ECONNRESET");\n  } catch (err) {\n    throw new Error("Fetch orders failed", { cause: err });\n  }\n} catch (err) {\n  console.log(err.message + " / " + err.cause.message);\n}` },
      options: ["Fetch orders failed / ECONNRESET", "ECONNRESET / undefined", "Fetch orders failed / undefined", "Fetch orders failed"],
      answer: 0,
      explanation: "The `cause` option stores the original error on the new error's `cause` property, so both messages are available.",
    },
    {
      id: "q-retry-what",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which failures are reasonable to retry automatically? (Select all that apply)",
      options: ["GET request that timed out", "HTTP 429 Too Many Requests (after the Retry-After delay)", "HTTP 400 Bad Request", "POST /payments with an idempotency key that got a 503", "TypeError thrown by your own code"],
      answers: [0, 1, 3],
      explanation: "Timeouts, 429 and 503 are transient. GET is idempotent; the POST is made safe by its idempotency key. A 400 or a bug will fail the same way every time.",
    },
    {
      id: "q-json-error",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A logger writes `JSON.stringify({ msg: \"failed\", err })` and the log shows `\"err\":{}`. Why?",
      options: ["The error was already garbage collected", "`message` and `stack` are non-enumerable own properties, so JSON.stringify skips them", "JSON cannot contain nested objects", "Errors must be converted with `toString()` before throwing"],
      answer: 1,
      explanation: "`JSON.stringify` only serialises enumerable own properties. Serialise errors explicitly (`name`, `message`, `stack`, `cause`) or use a logger that does it.",
    },
    {
      id: "q-idempotent",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "An operation that has the same effect whether it is performed once or several times is called ______.",
      accepted: ["idempotent", "idempotency"],
      explanation: "Idempotent operations (GET, PUT, DELETE by id, or a POST with an idempotency key) can be retried safely.",
    },
    {
      id: "q-assert",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Assertions are the right tool for validating user input in an HTTP request.",
      answer: false,
      explanation: "Assertions check invariants that indicate bugs. User input is validated at the boundary with proper, user-facing error messages.",
    },
  ],

  recap: [
    "Classify failures: bugs fail fast, operational errors are handled, expected outcomes are returned as values.",
    "Parse untrusted input once at the boundary into trusted, normalised values; assert invariants inside.",
    "Throw `Error` instances and wrap with `{ cause }` to add context without losing the original.",
    "Retry only transient errors on idempotent operations, with backoff, jitter, a cap and one retry layer.",
    "Structured logs, metrics and traces (linked by a trace id) make production behaviour observable.",
  ],

  flashcards: [
    { id: "fc-fail-fast", kind: "definition", front: "Fail fast", back: "Detect a problem as close to its origin as possible and stop immediately (e.g. missing config at startup) instead of continuing in a bad state." },
    { id: "fc-cause", kind: "syntax", front: "Rethrow with context but keep the original error", back: "`throw new Error(\"Failed to load user \" + id, { cause: err });`" },
    { id: "fc-jitter", kind: "concept", front: "Why add jitter to retry delays?", back: "To spread retries out in time so many clients that failed together do not retry in synchronized waves (thundering herd)." },
    { id: "fc-three-signals", kind: "interview", front: "The three pillars of observability", back: "Logs (individual events), metrics (aggregated numbers over time, for alerts), traces (one request's path and timing across services)." },
    { id: "fc-swallow", kind: "mistake", front: "`catch (err) {}`", back: "Swallows the failure silently. Handle it meaningfully or wrap with context and rethrow." },
  ],

  references: [
    { label: "MDN: Error", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error" },
    { label: "MDN: Error cause", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/cause" },
    { label: "Node.js docs: Errors", url: "https://nodejs.org/api/errors.html" },
    { label: "OpenTelemetry: Observability primer", url: "https://opentelemetry.io/docs/concepts/observability-primer/" },
    { label: "AWS Builders' Library: Timeouts, retries and backoff with jitter", url: "https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/" },
    { label: "Alexis King: Parse, don't validate", url: "https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/" },
  ],
};

export default errorHandlingAndDefensiveProgramming;
