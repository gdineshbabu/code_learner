import type { Lesson } from "@/types/content";

const problemDetailsErrorFormat: Lesson = {
  slug: "problem-details-error-format",
  title: "Consistent Error Responses with Problem Details (RFC 9457)",
  level: "intermediate",
  minutes: 40,
  summary: "Return machine-readable, consistent errors using the application/problem+json format, map exceptions to problems in one place, and never leak internals.",
  objectives: [
    "Describe the RFC 9457 problem details members (type, title, status, detail, instance) and how extension members work",
    "Design validation error responses that list every invalid field with a JSON Pointer",
    "Map domain exceptions to problem details centrally in Express 5 error middleware and NestJS 11 exception filters",
    "Avoid leaking stack traces and internal messages while keeping errors debuggable with correlation ids",
  ],
  keyConcepts: ["RFC 9457", "application/problem+json", "Problem type URI", "Extension members", "Validation errors", "Central error mapping", "Correlation id", "Information leakage"],

  what: `**Problem details** is a standard JSON (or XML) format for describing an error in an HTTP API response. It was first published as RFC 7807 in 2016 and replaced in July 2023 by **RFC 9457**, which keeps the same format and adds guidance on multiple problems and a registry of common problem types.

A problem details response uses the media type \`application/problem+json\` and a body such as:

\`\`\`json
{
  "type": "https://api.example.com/problems/insufficient-funds",
  "title": "Insufficient funds",
  "status": 403,
  "detail": "Your balance is 30.00 EUR but the transfer needs 50.00 EUR.",
  "instance": "/transfers/7f3c",
  "balance": 30.0
}
\`\`\`

The five standard members describe *what kind* of problem happened (\`type\`, \`title\`), the HTTP \`status\`, a human explanation of *this occurrence* (\`detail\`) and which occurrence it was (\`instance\`). Anything else, like \`balance\`, is an **extension member** specific to that problem type.`,

  why: `Without a standard, every team invents its own error shape: \`{ "error": "..." }\` here, \`{ "message": ..., "code": ... }\` there, an HTML page from the proxy somewhere else. Client developers then write special-case parsing for every endpoint, and errors that should be handled programmatically (for example "email already taken") are matched by fragile string comparison on messages.

A single, documented error format means:

- clients can write **one** error handler that works for every endpoint and every service;
- programs branch on a stable \`type\` URI rather than on English text that may change or be translated;
- gateways, SDK generators and OpenAPI tooling already understand \`application/problem+json\`;
- support teams can ask a customer for the \`instance\` or trace id and find the exact failing request in logs.`,

  how: `The server decides an error occurred (validation failed, resource missing, business rule violated, unexpected exception). Instead of each route building its own response, code **throws** a typed error. One central handler catches it and **maps** it to a problem:

1. Pick the HTTP **status code** that best matches the semantics (400, 404, 409, 422, 500 ...).
2. Pick a **type** URI that identifies the problem category. If none applies, \`type\` defaults to \`"about:blank"\` and \`title\` should then be the HTTP reason phrase (e.g. "Not Found").
3. Fill \`title\` (short, same for every occurrence of this type), \`detail\` (specific to this occurrence, safe for clients), \`instance\` (a URI identifying this occurrence) and any **extensions** (\`errors\`, \`traceId\`, \`balance\`).
4. Send it with \`Content-Type: application/problem+json\`. The \`status\` member is advisory: the real status is the HTTP status line, and the two must match.

Unknown exceptions are mapped to a generic 500 problem whose detail reveals nothing internal; the real error and stack trace go to the logs, tied together by a correlation id.`,

  subtopics: [
    {
      title: "The standard members",
      body: `| Member | Meaning | Notes |
|---|---|---|
| \`type\` | URI reference identifying the problem type | Primary identifier clients branch on. Defaults to \`"about:blank"\`. Ideally resolves to human documentation, but clients must not need to fetch it. |
| \`title\` | Short human summary of the *type* | Should not change between occurrences (except for localisation). |
| \`status\` | HTTP status code, as a number | Convenience copy; must equal the actual response status. |
| \`detail\` | Human explanation of *this occurrence* | Help the client fix the problem; do not put debugging internals here. Clients should not parse it. |
| \`instance\` | URI reference identifying this occurrence | Often a request path or a URN/URL to an error record. |

All members are optional, but in practice always send \`type\`, \`title\` and \`status\`. Clients **must ignore** extension members they do not recognise, which is what lets you add new fields without breaking anyone.`,
    },
    {
      title: "Extension members and problem type design",
      body: `A problem **type** is a contract: it defines its URI, title, which status codes it is used with, and which extension members appear. RFC 9457 recommends extension names that start with a letter and contain only letters, digits and underscores (at least 3 characters) so they map cleanly to variables in any language.

Good problem types are **specific enough to act on**: \`/problems/email-taken\` lets a sign-up form highlight the email field, whereas a generic \`/problems/bad-request\` forces string matching. Keep the type list small and documented (in your OpenAPI \`components\`), and use \`about:blank\` for plain cases where the status code alone says everything (a 404 for an unknown URL, for example).

RFC 9457 also created an IANA **HTTP Problem Types registry** for widely reusable types, so you can reuse registered types instead of inventing URIs for generic situations.`,
    },
    {
      title: "Validation errors: reporting many problems at once",
      body: `A form or JSON body often has several invalid fields. Returning only the first one forces the client into a slow fix-one-resubmit loop. RFC 9457 suggests using a single problem whose type describes the overall situation and an **extension array** that lists each issue, pointing at the offending part of the request with a **JSON Pointer** (RFC 6901) such as \`#/items/0/quantity\`.

Choose the status carefully: **400 Bad Request** for syntactically broken requests (malformed JSON, wrong content type), **422 Unprocessable Content** (RFC 9110) for well-formed JSON whose values fail validation. Many APIs use 400 for both; what matters is documenting the choice and being consistent.`,
      code: {
        language: "json",
        code: `HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json

{
  "type": "https://api.example.com/problems/validation-failed",
  "title": "Your request is not valid",
  "status": 422,
  "detail": "2 fields failed validation.",
  "errors": [
    { "pointer": "#/email", "detail": "must be a valid email address" },
    { "pointer": "#/items/0/quantity", "detail": "must be at least 1" }
  ]
}`,
      },
    },
    {
      title: "Mapping exceptions centrally: Express 5 and NestJS 11",
      body: `Route handlers should **throw** domain errors (\`NotFoundError\`, \`ConflictError\`) and never format error responses themselves. One error mapper turns any thrown value into a problem.

In **Express 5**, a rejected promise or an error thrown inside an \`async\` handler is passed to error-handling middleware automatically (Express 4 required \`next(err)\` or a wrapper such as \`express-async-errors\`). An error middleware has **four** parameters and must be registered after the routes.

In **NestJS 11**, an \`@Catch()\` **exception filter** registered globally with \`app.useGlobalFilters()\` (or the \`APP_FILTER\` provider) sees every unhandled exception. Built-in \`HttpException\` subclasses carry a status you can reuse; anything else becomes a 500.`,
      code: {
        language: "typescript",
        filename: "error-handler.ts (Express 5)",
        code: `import type { ErrorRequestHandler } from "express";

export const problemHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const problem = toProblem(err, req.originalUrl); // your mapping function
  if (problem.status >= 500) req.log.error({ err, traceId: req.id }, "unhandled error");
  res
    .status(problem.status)
    .type("application/problem+json")
    .json({ ...problem, traceId: req.id });
};

// app.ts: register AFTER all routes
app.use(problemHandler);`,
      },
    },
    {
      title: "Security: never leak internals",
      body: `Unhandled exception messages often contain SQL fragments, file paths, hostnames, library versions or user data (\`duplicate key value violates unique constraint "users_email_key"\`). Returning them, or worse a stack trace, gives attackers a map of your system; OWASP lists this under *security misconfiguration*.

Rules of thumb:

- **Allowlist** what reaches the client: only errors you deliberately created (subclasses of your own \`ApiError\`) contribute their \`detail\`; everything else becomes a generic 500 "Internal Server Error".
- Log the full error server-side with a **correlation id** (from an incoming \`traceparent\`/\`X-Request-Id\` header or generated per request) and return that id as an extension (\`traceId\`) so support can find it.
- Keep 4xx details useful (they help legitimate clients) but avoid confirming sensitive facts, e.g. return the same problem for "unknown user" and "wrong password".`,
    },
  ],

  syntax: {
    body: "The shape of a problem details response, with the standard members first and extensions after:",
    code: {
      language: "text",
      code: `HTTP/1.1 <status> <reason>
Content-Type: application/problem+json
Content-Language: en

{
  "type":     "<URI identifying the problem type, default about:blank>",
  "title":    "<short summary of the type>",
  "status":   <same number as the status line>,
  "detail":   "<explanation of this occurrence>",
  "instance": "<URI identifying this occurrence>",
  "<extension>": <any JSON value defined by the problem type>
}`,
    },
  },

  examples: [
    {
      id: "build-problem",
      title: "Building a problem details object",
      level: "basic",
      language: "javascript",
      runnable: true,
      explanation: "A small factory fills in the defaults the RFC describes: when no `type` is given it is `about:blank` and the title is the HTTP reason phrase. Extensions are spread after the standard members.",
      code: `const REASONS = { 400: "Bad Request", 404: "Not Found", 409: "Conflict", 500: "Internal Server Error" };

function problem({ status, type, title, detail, instance, ...extensions }) {
  return {
    type: type ?? "about:blank",
    title: title ?? REASONS[status],
    status,
    ...(detail && { detail }),
    ...(instance && { instance }),
    ...extensions,
  };
}

console.log(JSON.stringify(problem({ status: 404, detail: "Order 42 does not exist", instance: "/orders/42" })));
console.log(JSON.stringify(problem({
  status: 409,
  type: "https://api.example.com/problems/email-taken",
  title: "Email already registered",
  email: "ada@example.com",
})));`,
      expectedOutput: `{"type":"about:blank","title":"Not Found","status":404,"detail":"Order 42 does not exist","instance":"/orders/42"}
{"type":"https://api.example.com/problems/email-taken","title":"Email already registered","status":409,"email":"ada@example.com"}`,
    },
    {
      id: "validation-problem",
      title: "Collecting every validation error into one problem",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      explanation: "The validator does not stop at the first failure. Each issue carries a JSON Pointer to the invalid field, so a client can highlight all fields at once. The status is 422 because the JSON itself was well formed.",
      code: `function validateOrder(body) {
  const errors = [];
  if (typeof body.email !== "string" || !body.email.includes("@")) {
    errors.push({ pointer: "#/email", detail: "must be a valid email address" });
  }
  if (!Array.isArray(body.items) || body.items.length === 0) {
    errors.push({ pointer: "#/items", detail: "must contain at least one item" });
  } else {
    body.items.forEach((item, i) => {
      if (!Number.isInteger(item.quantity) || item.quantity < 1) {
        errors.push({ pointer: \`#/items/\${i}/quantity\`, detail: "must be an integer >= 1" });
      }
    });
  }
  if (errors.length === 0) return null;
  return {
    type: "https://api.example.com/problems/validation-failed",
    title: "Your request is not valid",
    status: 422,
    detail: \`\${errors.length} field(s) failed validation.\`,
    errors,
  };
}

const result = validateOrder({ email: "ada", items: [{ quantity: 2 }, { quantity: 0 }] });
console.log(result.status, result.detail);
for (const e of result.errors) console.log(e.pointer, "->", e.detail);
console.log(validateOrder({ email: "ada@example.com", items: [{ quantity: 1 }] }));`,
      expectedOutput: `422 2 field(s) failed validation.
#/email -> must be a valid email address
#/items/1/quantity -> must be an integer >= 1
null`,
    },
    {
      id: "central-mapper",
      title: "A central error mapper with an allowlist",
      level: "advanced",
      language: "javascript",
      runnable: true,
      explanation: "Handlers throw; one function maps errors to responses. Only subclasses of `ApiError` expose their details. Anything else (here a database error with a revealing message) becomes a generic 500, while the original is kept for the server log with the same trace id.",
      code: `class ApiError extends Error {
  constructor(status, type, title, detail, extensions = {}) {
    super(detail);
    Object.assign(this, { status, type, title, extensions });
  }
}
class NotFoundError extends ApiError {
  constructor(what) {
    super(404, "https://api.example.com/problems/not-found", "Resource not found", \`\${what} does not exist\`);
  }
}

const serverLog = [];

function toResponse(err, path, traceId) {
  if (err instanceof ApiError) {
    return {
      status: err.status,
      headers: { "content-type": "application/problem+json" },
      body: { type: err.type, title: err.title, status: err.status, detail: err.message, instance: path, traceId, ...err.extensions },
    };
  }
  serverLog.push({ traceId, message: err.message });
  return {
    status: 500,
    headers: { "content-type": "application/problem+json" },
    body: { type: "about:blank", title: "Internal Server Error", status: 500, instance: path, traceId },
  };
}

function handle(route, path, traceId) {
  try { return route(); } catch (err) { return toResponse(err, path, traceId); }
}

const a = handle(() => { throw new NotFoundError("Order 42"); }, "/orders/42", "t-1");
const b = handle(() => { throw new Error('duplicate key violates "users_email_key"'); }, "/users", "t-2");
console.log(a.status, a.body.detail);
console.log(b.status, JSON.stringify(b.body));
console.log(serverLog[0].traceId, serverLog[0].message);`,
      expectedOutput: `404 Order 42 does not exist
500 {"type":"about:blank","title":"Internal Server Error","status":500,"instance":"/users","traceId":"t-2"}
t-2 duplicate key violates "users_email_key"`,
    },
    {
      id: "nest-filter",
      title: "Real world: a global NestJS 11 exception filter",
      level: "real-world",
      language: "typescript",
      filename: "problem-details.filter.ts",
      explanation: "The filter catches everything. `HttpException` instances (including those thrown by `ValidationPipe`) keep their status; unknown errors become an opaque 500 and are logged. Register it with `app.useGlobalFilters(new ProblemDetailsFilter())` or as an `APP_FILTER` provider so it can use dependency injection.",
      code: `import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from "@nestjs/common";
import type { Request, Response } from "express";

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<Request>();
    const res = ctx.getResponse<Response>();
    const traceId = (req.headers["x-request-id"] as string) ?? crypto.randomUUID();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let body: Record<string, unknown> = { type: "about:blank", title: "Internal Server Error" };

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const response = exception.getResponse();
      const message = typeof response === "string" ? response : (response as { message?: unknown }).message;
      body = {
        type: "about:blank",
        title: HttpStatus[status]?.replaceAll("_", " ") ?? "Error",
        detail: Array.isArray(message) ? \`\${message.length} validation error(s)\` : message,
        ...(Array.isArray(message) && { errors: message.map((detail) => ({ detail })) }),
      };
    } else {
      this.logger.error({ traceId, exception });
    }

    res
      .status(status)
      .type("application/problem+json")
      .json({ ...body, status, instance: req.originalUrl, traceId });
  }
}`,
    },
  ],

  internals: `**Content negotiation.** \`application/problem+json\` is a registered media type with the \`+json\` structured syntax suffix, so generic JSON parsers handle it. A client that sends \`Accept: application/json\` should still get it (it *is* JSON); some APIs also offer \`application/problem+xml\`.

**Status precedence.** Intermediaries (proxies, CDNs) read only the status line. If the body says \`"status": 404\` but the line says 200, caches will store the "error" as a success. The status member exists only so the information survives when the body is logged or forwarded separately.

**Express 5 internals.** Express 5 (via router 2.x) checks whether a handler returns a promise; if it rejects, the router calls \`next(err)\` with the rejection reason. Express then skips all normal middleware and runs only middleware with arity 4. If headers were already sent, you must delegate to the default handler (\`if (res.headersSent) return next(err)\`), which closes the connection.

**NestJS internals.** Exceptions travel up from pipes, guards, interceptors and handlers to the *exceptions layer*. Nest picks the first filter whose \`@Catch()\` arguments match, searching method scope, then controller scope, then global scope. Without a custom filter, Nest's built-in \`BaseExceptionFilter\` returns \`{ statusCode, message }\`, which is *not* problem details.`,

  mistakes: [
    {
      title: "Returning 200 with an error body",
      explanation: "Wrapping errors in `{ success: false }` with status 200 breaks caches, monitoring, retries and every HTTP client that checks `response.ok`. Use the correct 4xx/5xx status and put details in the problem body.",
      wrong: { language: "json", code: `HTTP/1.1 200 OK\n\n{ "success": false, "error": "Order not found" }` },
      right: { language: "json", code: `HTTP/1.1 404 Not Found\nContent-Type: application/problem+json\n\n{ "type": "about:blank", "title": "Not Found", "status": 404, "detail": "Order 42 does not exist" }` },
    },
    {
      title: "Forwarding raw exception messages and stack traces",
      explanation: "Sending `err.message` or `err.stack` for unexpected errors exposes database schema, file paths and dependency versions. Only expose details of errors you created on purpose; log the rest.",
      wrong: { language: "javascript", code: `app.use((err, req, res, next) => {\n  res.status(500).json({ message: err.message, stack: err.stack });\n});` },
      right: { language: "javascript", code: `app.use((err, req, res, next) => {\n  if (!(err instanceof ApiError)) req.log.error({ err, traceId: req.id });\n  const p = err instanceof ApiError ? err.toProblem() : { type: "about:blank", title: "Internal Server Error", status: 500 };\n  res.status(p.status).type("application/problem+json").json({ ...p, traceId: req.id });\n});` },
    },
    {
      title: "Making clients parse `detail`",
      explanation: "If the only way to know that the email is taken is to search `detail` for \"already\", any wording change or translation breaks clients. Give each actionable situation its own `type` URI (and structured extensions) and keep `detail` for humans.",
    },
    {
      title: "Status member that disagrees with the status line",
      explanation: "Building the body in one place and setting the status in another eventually lets them drift. Derive both from the same problem object: `res.status(p.status).json(p)`.",
    },
  ],

  bestPractices: [
    "Use `application/problem+json` for every error response from every service, including gateways and 404s for unknown routes.",
    "Define a small, documented catalogue of problem `type` URIs in your OpenAPI `components` and give clients stable identifiers to branch on.",
    "Throw typed domain errors in handlers and map them to problems in exactly one place (Express error middleware, NestJS global filter).",
    "Return all validation errors at once with JSON Pointers to the failing fields.",
    "Include a correlation/trace id extension and log the full error server-side under the same id.",
    "Never expose stack traces, SQL, internal hostnames or raw exception messages for 5xx errors.",
    "Remember clients must ignore unknown extension members, so you can add extensions without a breaking change, but never remove or rename existing ones.",
  ],

  interview: [
    {
      question: "What is RFC 9457 and how does it relate to RFC 7807?",
      answer: "RFC 9457 *Problem Details for HTTP APIs* (2023) obsoletes RFC 7807 (2016). The format is compatible: a JSON object served as `application/problem+json` with `type`, `title`, `status`, `detail`, `instance` plus extension members. 9457 clarifies how to report multiple problems, recommends JSON Pointers for request locations, adds guidance on `type` URIs that are not dereferenceable, and creates an IANA registry of common problem types.",
      level: "intermediate",
    },
    {
      question: "What is the difference between `title` and `detail`?",
      answer: "`title` summarises the *problem type* and stays the same for every occurrence (only localisation may change it). `detail` explains *this specific occurrence* and should help the client correct it, e.g. which order id was missing. Neither should be parsed by programs; they branch on `type` and extensions.",
      level: "beginner",
    },
    {
      question: "How would you design error handling so a 500 never leaks internals but is still debuggable?",
      answer: "Handlers throw; a single error mapper converts errors to problems. Only subclasses of an application `ApiError` contribute status and detail; everything else becomes a generic 500 with `type: about:blank`. The mapper logs the original error with stack trace and a correlation id (taken from `traceparent`/`X-Request-Id` or generated) and returns that id in the problem as an extension so support can find the log entry.",
      level: "advanced",
    },
    {
      question: "400 or 422 for validation errors?",
      answer: "RFC 9110 defines 422 Unprocessable Content for requests whose syntax is correct but whose content cannot be processed, which fits field validation. 400 is for malformed requests (invalid JSON, missing required headers). Both are widely used for validation; the important part is consistency and documentation.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      id: "to-problem",
      kind: "code",
      language: "javascript",
      title: "Map errors to problem details",
      difficulty: "medium",
      prompt: `Write \`toProblem(err, instance)\` that turns any thrown value into a problem details object.

- If \`err\` has a numeric \`status\` between 400 and 499, return \`{ type, title, status, detail, instance }\` where \`type\` is \`err.type\` or \`"about:blank"\`, \`title\` is \`err.title\` or the reason phrase from the provided \`REASONS\` map, and \`detail\` is \`err.message\`.
- Otherwise (no status, or 5xx) return \`{ type: "about:blank", title: "Internal Server Error", status: 500, instance }\` with **no** \`detail\`, so internals never leak.`,
      requirements: [
        "Client errors (4xx) keep their status, type, title and message as detail",
        "Missing type defaults to about:blank; missing title defaults to the reason phrase",
        "Anything else becomes a 500 with no detail member",
      ],
      hints: [
        "Start by deciding whether the error is a safe client error: `typeof err?.status === \"number\"` and within 400..499.",
        "Use `??` for the defaults: `err.type ?? \"about:blank\"` and `err.title ?? REASONS[err.status]`.",
      ],
      starter: `const REASONS = { 400: "Bad Request", 401: "Unauthorized", 403: "Forbidden", 404: "Not Found", 409: "Conflict", 422: "Unprocessable Content" };

function toProblem(err, instance) {
  return { status: 500, detail: err.message };
}`,
      solution: `const REASONS = { 400: "Bad Request", 401: "Unauthorized", 403: "Forbidden", 404: "Not Found", 409: "Conflict", 422: "Unprocessable Content" };

function toProblem(err, instance) {
  const status = err?.status;
  if (typeof status === "number" && status >= 400 && status < 500) {
    return {
      type: err.type ?? "about:blank",
      title: err.title ?? REASONS[status],
      status,
      detail: err.message,
      instance,
    };
  }
  return { type: "about:blank", title: "Internal Server Error", status: 500, instance };
}`,
      tests: [
        { description: "404 with defaults", call: `toProblem(Object.assign(new Error("Order 42 does not exist"), { status: 404 }), "/orders/42")`, expected: { type: "about:blank", title: "Not Found", status: 404, detail: "Order 42 does not exist", instance: "/orders/42" } },
        { description: "custom type and title", call: `toProblem(Object.assign(new Error("ada@x.io is taken"), { status: 409, type: "/problems/email-taken", title: "Email taken" }), "/users")`, expected: { type: "/problems/email-taken", title: "Email taken", status: 409, detail: "ada@x.io is taken", instance: "/users" } },
        { description: "plain Error becomes opaque 500", call: `toProblem(new Error("relation users does not exist"), "/users")`, expected: { type: "about:blank", title: "Internal Server Error", status: 500, instance: "/users" } },
        { description: "5xx ApiError is also opaque", call: `toProblem(Object.assign(new Error("db down"), { status: 503 }), "/x")`, expected: { type: "about:blank", title: "Internal Server Error", status: 500, instance: "/x" }, hidden: true },
        { description: "thrown string is handled", call: `toProblem("boom", "/y")`, expected: { type: "about:blank", title: "Internal Server Error", status: 500, instance: "/y" }, hidden: true },
      ],
      explanation: "The allowlist is the status range: only deliberate client errors expose their message. Optional chaining (`err?.status`) makes the mapper safe for non-Error throws like strings or `undefined`. Everything else collapses to a constant 500 body, so no internal message can reach the client.",
    },
    {
      id: "validation-errors",
      kind: "code",
      language: "javascript",
      title: "Validation problem with JSON Pointers",
      difficulty: "hard",
      prompt: `Write \`validateUser(body)\` that returns \`null\` when valid, or a 422 problem:

\`\`\`json
{ "type": "/problems/validation-failed", "title": "Validation failed", "status": 422, "errors": [ { "pointer": "#/name", "detail": "is required" } ] }
\`\`\`

Rules, checked in this order: \`name\` must be a non-empty string (\`"is required"\`); \`age\` must be an integer from 0 to 150 (\`"must be an integer between 0 and 150"\`); \`tags\`, if present, must be an array of strings, report each bad element as \`#/tags/<index>\` with \`"must be a string"\`.`,
      requirements: [
        "Collect all errors, do not stop at the first",
        "Pointers use JSON Pointer syntax with array indices",
        "Return null for a valid body",
      ],
      hints: [
        "Push `{ pointer, detail }` objects into an array and decide at the end.",
        "For tags, use `forEach((t, i) => ...)` and build the pointer with a template literal: `#/tags/${i}`.",
      ],
      starter: `function validateUser(body) {
  if (!body.name) return { status: 422, errors: [{ pointer: "#/name", detail: "is required" }] };
  return null;
}`,
      solution: `function validateUser(body) {
  const errors = [];
  if (typeof body.name !== "string" || body.name.trim() === "") {
    errors.push({ pointer: "#/name", detail: "is required" });
  }
  if (!Number.isInteger(body.age) || body.age < 0 || body.age > 150) {
    errors.push({ pointer: "#/age", detail: "must be an integer between 0 and 150" });
  }
  if (body.tags !== undefined) {
    if (!Array.isArray(body.tags)) {
      errors.push({ pointer: "#/tags", detail: "must be an array" });
    } else {
      body.tags.forEach((t, i) => {
        if (typeof t !== "string") errors.push({ pointer: \`#/tags/\${i}\`, detail: "must be a string" });
      });
    }
  }
  if (errors.length === 0) return null;
  return { type: "/problems/validation-failed", title: "Validation failed", status: 422, errors };
}`,
      tests: [
        { description: "valid body", call: `validateUser({ name: "Ada", age: 36, tags: ["x"] })`, expected: null },
        { description: "all errors collected", call: `validateUser({ name: "", age: 200 })`, expected: { type: "/problems/validation-failed", title: "Validation failed", status: 422, errors: [{ pointer: "#/name", detail: "is required" }, { pointer: "#/age", detail: "must be an integer between 0 and 150" }] } },
        { description: "bad tag elements", call: `validateUser({ name: "Ada", age: 1, tags: ["ok", 3, null] }).errors`, expected: [{ pointer: "#/tags/1", detail: "must be a string" }, { pointer: "#/tags/2", detail: "must be a string" }] },
        { description: "non-integer age", call: `validateUser({ name: "Ada", age: 3.5 }).errors[0].pointer`, expected: "#/age", hidden: true },
      ],
      explanation: "Collecting into an array and deciding at the end gives clients every problem in one round trip. JSON Pointers (`#/tags/1`) are unambiguous for nested arrays and objects and are what RFC 9457 recommends for locating problems in a request body.",
    },
    {
      id: "problem-catalogue",
      kind: "self-check",
      language: "json",
      title: "Design a problem type catalogue",
      difficulty: "medium",
      prompt: "For a payments API (create payment, refund payment, get payment), design 4 problem types. For each give the type URI, title, status code(s), when it is used and any extension members. Then write the full HTTP response for a refund that exceeds the remaining refundable amount.",
      requirements: [
        "Four problem types with URI, title, status and extensions",
        "One complete example response with headers and body",
      ],
      hints: [
        "Think about what a client would do differently for each problem; if nothing differs, `about:blank` with the status is enough.",
        "A refund-too-large problem benefits from an extension telling the client the maximum refundable amount.",
      ],
      solution: `Catalogue:
1. https://api.example.com/problems/validation-failed  "Your request is not valid"  422  ext: errors[{pointer, detail}]
2. https://api.example.com/problems/payment-declined   "Payment declined"           402  ext: declineCode ("insufficient_funds" | "card_expired")
3. https://api.example.com/problems/refund-exceeds-amount "Refund exceeds refundable amount" 409 ext: refundable (minor units), currency
4. https://api.example.com/problems/idempotency-key-reused "Idempotency key reused with a different request" 422 ext: idempotencyKey

Example:
HTTP/1.1 409 Conflict
Content-Type: application/problem+json

{
  "type": "https://api.example.com/problems/refund-exceeds-amount",
  "title": "Refund exceeds refundable amount",
  "status": 409,
  "detail": "You asked to refund 5000 but only 3000 EUR cents remain refundable.",
  "instance": "/payments/pay_81f/refunds",
  "refundable": 3000,
  "currency": "EUR",
  "traceId": "4bf92f3577b34da6"
}`,
      explanation: "Each type corresponds to a different client action (fix fields, ask for another card, lower the amount, generate a new key). Extensions carry the structured data needed for that action, so clients never parse `detail`.",
      checklist: [
        "Every type has a stable absolute URI, a fixed title and a documented status code",
        "Each type leads to a distinct client action; generic cases use about:blank instead",
        "The example response uses Content-Type application/problem+json and the body status equals the status line",
        "Extension members are structured (numbers, codes), not information hidden in detail text",
        "No internal information (SQL, stack traces, hostnames) appears in any example",
      ],
    },
  ],

  quiz: [
    {
      id: "q-media-type",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the header for an RFC 9457 JSON error: `Content-Type: application/______`",
      accepted: ["problem+json"],
      explanation: "`application/problem+json` is the registered media type; the `+json` suffix tells generic tooling it can be parsed as JSON.",
    },
    {
      id: "q-default-type",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "A problem object has no `type` member. What value should clients assume?",
      options: ["`null`", "`\"error\"`", "`\"about:blank\"`", "The request URL"],
      answer: 2,
      explanation: "RFC 9457 says `type` defaults to `about:blank`, meaning the problem has no semantics beyond the HTTP status code; `title` should then be the status reason phrase.",
    },
    {
      id: "q-branch-on",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A sign-up form must highlight the email field when the email is already taken. What should the client check?",
      options: ["Whether `detail` contains the word \"taken\"", "The `type` URI (e.g. `/problems/email-taken`)", "Whether `title` equals \"Conflict\"", "The `instance` member"],
      answer: 1,
      optionNotes: ["`detail` is human text that may change or be translated.", null, "Many different conflicts share that title.", "`instance` identifies the occurrence, not the kind of problem."],
      explanation: "`type` is the stable, machine-readable identifier of the problem kind. Clients branch on it and on documented extension members.",
    },
    {
      id: "q-leak-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "What is the main problem with this Express 5 error handler?",
      code: { language: "javascript", code: `app.use((err, req, res, next) => {\n  res.status(err.status ?? 500)\n     .type("application/problem+json")\n     .json({ title: "Error", status: err.status ?? 500, detail: err.message });\n});` },
      options: ["It has four parameters", "It exposes raw messages of unexpected (5xx) errors to clients", "Express 5 does not support error middleware", "It sets the wrong media type"],
      answer: 1,
      explanation: "For unexpected errors `err.message` may contain SQL, paths or secrets. Only messages of deliberately thrown client errors should be exposed; unknown errors get a generic 500 body and are logged.",
    },
    {
      id: "q-async-express5",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In Express 5, an error thrown inside an `async` route handler reaches the error-handling middleware without calling `next(err)` manually.",
      answer: true,
      explanation: "Express 5 forwards rejected promises returned by handlers and middleware to `next(err)`. In Express 4 you needed explicit `try/catch` + `next(err)` or a wrapper library.",
    },
    {
      id: "q-extensions",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about extension members are true?",
      options: ["Clients must ignore extensions they do not understand", "Extensions are defined by the problem type", "Extensions must be prefixed with `x-`", "A trace id is a common extension"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "There is no `x-` requirement; RFC 9457 recommends simple names of letters, digits and underscores.", null],
      explanation: "Extensions belong to a problem type's contract, unknown ones are ignored, which keeps the format extensible. Trace ids, validation `errors` arrays and business data such as `balance` are typical extensions.",
    },
  ],

  recap: [
    "RFC 9457 (replacing RFC 7807) defines `application/problem+json` with `type`, `title`, `status`, `detail`, `instance` and extension members.",
    "`type` is the machine-readable identifier; `detail` is for humans. Missing `type` means `about:blank`.",
    "Report all validation errors at once in an extension array with JSON Pointers.",
    "Throw typed errors and map them in one place: Express 5 error middleware (async errors forwarded automatically) or a NestJS global exception filter.",
    "Unexpected errors become an opaque 500; log details server-side and return a correlation id.",
  ],

  flashcards: [
    { id: "fc-members", kind: "definition", front: "The five standard problem details members?", back: "`type`, `title`, `status`, `detail`, `instance`" },
    { id: "fc-rfc", kind: "concept", front: "Which RFC defines problem details today?", back: "RFC 9457 (July 2023), which obsoletes RFC 7807." },
    { id: "fc-title-detail", kind: "concept", front: "`title` vs `detail`?", back: "`title`: summary of the problem *type*, constant. `detail`: explanation of *this occurrence*." },
    { id: "fc-leak", kind: "mistake", front: "What should a 500 problem body contain?", back: "Generic title, status 500, instance and a trace id; never the raw exception message or stack." },
    { id: "fc-pointer", kind: "syntax", front: "JSON Pointer for the quantity of the 3rd item?", back: "`#/items/2/quantity`" },
  ],

  references: [
    { label: "RFC 9457: Problem Details for HTTP APIs", url: "https://www.rfc-editor.org/rfc/rfc9457" },
    { label: "RFC 9110: HTTP Semantics, status codes", url: "https://www.rfc-editor.org/rfc/rfc9110#name-status-codes" },
    { label: "Express: Error handling", url: "https://expressjs.com/en/guide/error-handling.html" },
    { label: "NestJS: Exception filters", url: "https://docs.nestjs.com/exception-filters" },
    { label: "OWASP API Security Top 10 (2023)", url: "https://owasp.org/API-Security/editions/2023/en/0x11-t10/" },
  ],
};

export default problemDetailsErrorFormat;
