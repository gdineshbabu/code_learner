import type { Lesson } from "@/types/content";

const statusCodes: Lesson = {
  slug: "status-codes",
  title: "Status Codes: Choosing the Right Response",
  level: "beginner",
  minutes: 40,
  summary: "Pick precise HTTP status codes for success, redirection, client errors and server errors so clients, proxies and monitoring can react correctly without parsing your bodies.",
  objectives: [
    "Explain the five status code classes and how unknown codes are handled",
    "Choose between 200, 201, 202 and 204 and set `Location` correctly",
    "Distinguish 400, 401, 403, 404, 409, 415 and 422 and pick the right one for a failure",
    "Use 429, 500, 502, 503 and 504 accurately and add `Retry-After` where it helps",
    "Recognise the 200-with-error-body anti-pattern and why it breaks clients",
  ],
  keyConcepts: ["Status code classes", "201 Created + Location", "202 Accepted", "204 No Content", "401 vs 403", "409 Conflict", "422 Unprocessable Content", "429 Too Many Requests", "503 + Retry-After", "Redirects 301/302/303/307/308"],

  what: `A **status code** is the three-digit number on the first line of every HTTP response (\`HTTP/1.1 201 Created\`). It is the server's machine-readable verdict on the request. The first digit defines the **class**:

| Class | Meaning | Typical API codes |
|---|---|---|
| **1xx** Informational | Interim response, request continues | 100 Continue, 103 Early Hints |
| **2xx** Successful | Request was received, understood and accepted | 200, 201, 202, 204 |
| **3xx** Redirection | Further action needed (another URL, or use your cached copy) | 301, 303, 304, 307, 308 |
| **4xx** Client error | The request is wrong; repeating it unchanged will fail again | 400, 401, 403, 404, 409, 422, 429 |
| **5xx** Server error | The server failed on an apparently valid request | 500, 502, 503, 504 |

The text after the number (the *reason phrase*) is informational only: HTTP/2 and HTTP/3 drop it entirely. Clients must rely on the number.`,

  why: `Status codes are how **every layer** in between understands your response without knowing your JSON format:

- \`fetch\` sets \`response.ok\` only for 200–299. Axios rejects the promise for anything else. A \`200\` with \`{ "error": "..." }\` makes failing calls look successful in every client library.
- Load balancers, API gateways and monitoring compute **error rates** and trigger alerts from 5xx counts. Mislabelled errors either hide outages or page engineers for client mistakes.
- Retry logic depends on the class: 5xx and 429 may be retried, most 4xx must not.
- Caches store some codes by default (200, 204, 301, 404, 410 ...) and never others.

Choosing precise codes is cheap and makes your API self-explanatory to both humans and machines.`,

  how: `RFC 9110 defines the semantics of each code. A client that receives a code it does not recognise must treat it as the **x00 of its class**: an unknown \`422\` is handled like \`400\`, an unknown \`599\` like \`500\`. That is why the class matters more than the exact code, and why you should stick to registered codes rather than inventing new ones.

A decision flow for a typical API request:

1. Could the request be parsed (valid JSON, required headers)? If not → **400**.
2. Is the caller authenticated? Missing or invalid credentials → **401** with \`WWW-Authenticate\`.
3. Is the caller allowed to do this? No → **403** (or **404** if revealing existence is itself a leak).
4. Does the resource exist? No → **404** (or **410** if it existed and is permanently gone).
5. Is the method supported for this resource? No → **405** with \`Allow\`.
6. Is the body's media type supported? No → **415**.
7. Is the content semantically valid (business rules, validation)? No → **422** (or 400).
8. Does it conflict with current state (duplicate, version mismatch)? → **409** (or **412** for failed preconditions, module 03).
9. Rate limit exceeded? → **429** with \`Retry-After\`.
10. Success → **200 / 201 / 202 / 204** depending on what happened.

Unexpected exceptions → **500**; upstream failures at a gateway → **502**/**504**; planned unavailability or overload → **503**.`,

  subtopics: [
    {
      title: "2xx: 200, 201, 202 and 204",
      body: `- **200 OK**: generic success with a body. GET returns the representation; PUT/PATCH may return the updated resource.
- **201 Created**: a new resource was created. Include a **\`Location\`** header with its URL and usually the created representation in the body. Use it for POST to a collection and for PUT that created a new resource.
- **202 Accepted**: the request was accepted for **asynchronous** processing that has not finished. Return a link to a status resource (\`Location: /jobs/77\`) that the client can poll. Nothing is guaranteed yet: the job may still fail.
- **204 No Content**: success with **no body** (DELETE, PUT when you do not echo the resource). A 204 must not contain a body; clients and proxies will ignore or choke on it.

Also seen: **206 Partial Content** for range requests (resumable downloads).`,
      code: {
        language: "text",
        code: `POST /reports HTTP/1.1                    POST /users HTTP/1.1

HTTP/1.1 202 Accepted                     HTTP/1.1 201 Created
Location: /report-jobs/77                 Location: /users/314
Retry-After: 5                            Content-Type: application/json

{ "status": "queued" }                    { "id": 314, "name": "Ada" }`,
      },
    },
    {
      title: "3xx: redirects and 304",
      body: `| Code | Permanent? | Method preserved on follow? | Use in APIs |
|---|---|---|---|
| **301** Moved Permanently | Yes | No (clients may switch POST → GET) | Old GET URLs |
| **302** Found | No | No (same historical caveat) | Avoid in APIs |
| **303** See Other | No | Always becomes GET | After POST, point to a result resource |
| **307** Temporary Redirect | No | **Yes** | Temporary moves of any method |
| **308** Permanent Redirect | Yes | **Yes** | Renamed endpoints that accept POST/PUT |
| **304** Not Modified | n/a | n/a | Conditional GET: "your cached copy is still valid" |

For APIs, prefer **307/308** because they guarantee the method and body are re-sent. **304** belongs to conditional requests with \`ETag\`/\`If-None-Match\`, covered in the *Caching and Collections* module.`,
    },
    {
      title: "4xx: 400, 404, 405, 409, 410, 415, 422",
      body: `- **400 Bad Request**: malformed syntax (invalid JSON, wrong query parameter type) or a generic client error.
- **404 Not Found**: no resource at this URL (or you choose not to reveal it).
- **405 Method Not Allowed**: URL exists, method does not; must include \`Allow\`.
- **409 Conflict**: request conflicts with the **current state**: duplicate unique email, transitioning a shipped order back to draft, concurrent edit.
- **410 Gone**: the resource existed and was **intentionally and permanently** removed (e.g. a retired API version endpoint).
- **415 Unsupported Media Type**: the request body's \`Content-Type\` is not supported (sending XML to a JSON-only endpoint).
- **422 Unprocessable Content**: the body is well-formed and of a supported type, but its **content** is invalid (\`"quantity": -3\`, end date before start date). RFC 9110 standardised it (previously WebDAV's *Unprocessable Entity*).

Teams differ on 400 vs 422 for validation errors. Both are acceptable; pick one, document it, and apply it consistently. NestJS's \`ValidationPipe\` returns 400 by default and can be configured with \`errorHttpStatusCode: 422\`.`,
    },
    {
      title: "401 vs 403 (and when to use 404 instead)",
      body: `- **401 Unauthorized** really means **unauthenticated**: no credentials, expired token or bad signature. The response **must** include a \`WWW-Authenticate\` header describing how to authenticate (e.g. \`WWW-Authenticate: Bearer error="invalid_token"\`). Retrying with valid credentials may succeed.
- **403 Forbidden**: the server knows who you are (or does not need to) and **refuses**. Retrying with the same credentials will not help.

For resources owned by other tenants, returning **404** instead of 403 avoids confirming that \`/invoices/1234\` exists for someone else. GitHub does this for private repositories. Decide per resource type and be consistent.`,
    },
    {
      title: "429 and 5xx: overload and failures",
      body: `- **429 Too Many Requests**: the client exceeded a rate limit. Add \`Retry-After\` (seconds or an HTTP date). Rate limiting is covered in the *Security and Reliability* module.
- **500 Internal Server Error**: an unexpected failure in your code. Never leak stack traces in the body; log them with a correlation id.
- **501 Not Implemented**: the server does not support the **method at all** (rare in APIs).
- **502 Bad Gateway**: a gateway/proxy received an invalid response from upstream.
- **503 Service Unavailable**: temporary overload or maintenance; add \`Retry-After\`. Also the right answer from a readiness check that is not ready.
- **504 Gateway Timeout**: a gateway did not get a response from upstream in time.

Your own application code usually emits 500 and 503. 502 and 504 are typically produced by reverse proxies (NGINX, ALB, API gateways), so seeing them in monitoring tells you the failure is *between* components.`,
    },
    {
      title: "Anti-pattern: 200 with an error body",
      body: `Some APIs (often RPC-over-HTTP designs) always return 200 and put \`{ "success": false, "error": "Not found" }\` in the body. This:

- breaks \`response.ok\`, Axios error handling and generated SDKs,
- hides errors from gateway metrics, dashboards and alerts,
- lets caches store the "error" as a successful response,
- forces every client to parse every body to find out what happened.

Return the correct status **and** a structured error body. The standard body format, \`application/problem+json\` (RFC 9457), is covered in the *Errors, Versioning and Documentation* module.`,
    },
  ],

  syntax: {
    body: "Setting status codes and related headers in Express 5 and NestJS 11.",
    code: {
      language: "typescript",
      filename: "status-examples.ts",
      code: `// Express 5
res.status(201).location(\`/users/\${user.id}\`).json(user);
res.status(202).location(\`/jobs/\${job.id}\`).json({ status: "queued" });
res.sendStatus(204);
res.set("Retry-After", "30").status(503).json({ title: "Maintenance" });

// NestJS 11
@Post()
@HttpCode(201)               // POST defaults to 201 in Nest; shown for clarity
create(@Body() dto: CreateUserDto) { /* ... */ }

@Delete(":id")
@HttpCode(204)
remove(@Param("id") id: string) { /* ... */ }

throw new ConflictException("Email already registered");   // 409
throw new UnprocessableEntityException("quantity must be > 0"); // 422`,
    },
  },

  examples: [
    {
      id: "status-class",
      title: "Classifying status codes like a client does",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function statusClass(code) {
  const classes = { 1: "informational", 2: "success", 3: "redirection", 4: "client error", 5: "server error" };
  return classes[Math.floor(code / 100)] ?? "invalid";
}

// RFC 9110: an unrecognised code is treated as the x00 of its class.
function effectiveCode(code, known) {
  return known.has(code) ? code : Math.floor(code / 100) * 100;
}

const known = new Set([200, 201, 204, 400, 404, 500]);
for (const code of [201, 299, 422, 503]) {
  console.log(code, statusClass(code), "-> handled as", effectiveCode(code, known));
}
console.log("fetch ok?", [200, 204, 304, 404].map((c) => c >= 200 && c <= 299));`,
      expectedOutput: `201 success -> handled as 201
299 success -> handled as 200
422 client error -> handled as 400
503 server error -> handled as 500
fetch ok? [ true, true, false, false ]`,
      explanation: "A simple client that only knows a handful of codes still behaves correctly with new ones because it falls back to the class. Note that `304` is not `ok` in `fetch` terms; browsers handle it transparently for their own cache.",
    },
    {
      id: "create-handler",
      title: "A create handler that picks 201, 400, 409 or 422",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const users = new Map([["ada@example.com", { id: 1, email: "ada@example.com" }]]);
let nextId = 2;

function createUser(req) {
  let body;
  try {
    body = JSON.parse(req.body);
  } catch {
    return { status: 400, body: { title: "Malformed JSON" } };
  }
  if (typeof body.email !== "string" || !body.email.includes("@")) {
    return { status: 422, body: { title: "Invalid email", field: "email" } };
  }
  if (users.has(body.email)) {
    return { status: 409, body: { title: "Email already registered" } };
  }
  const user = { id: nextId++, email: body.email };
  users.set(user.email, user);
  return { status: 201, headers: { Location: "/users/" + user.id }, body: user };
}

const requests = ['{"email": "x', '{"email": "nope"}', '{"email": "ada@example.com"}', '{"email": "grace@example.com"}'];
for (const body of requests) {
  const res = createUser({ body });
  console.log(res.status, res.headers?.Location ?? "-", res.body.title ?? res.body.email);
}`,
      expectedOutput: `400 - Malformed JSON
422 - Invalid email
409 - Email already registered
201 /users/2 grace@example.com`,
      explanation: "Each failure maps to a distinct, meaningful code: syntax (400), semantics (422), state conflict (409). The success path returns 201 with `Location`. The order of checks matters: parse first, then validate, then check state.",
    },
    {
      id: "auth-status",
      title: "401 vs 403 vs 404 in an authorization check",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const tokens = { "tok-ada": { id: "ada", role: "member" }, "tok-root": { id: "root", role: "admin" } };
const invoices = { inv1: { owner: "ada", total: 120 }, inv2: { owner: "grace", total: 90 } };

function getInvoice(req) {
  const token = req.headers.authorization?.replace(/^Bearer /, "");
  const user = tokens[token];
  if (!user) {
    return { status: 401, headers: { "WWW-Authenticate": 'Bearer realm="api"' } };
  }
  const invoice = invoices[req.params.id];
  const visible = invoice && (invoice.owner === user.id || user.role === "admin");
  if (!visible) return { status: 404 }; // do not reveal other tenants' invoices
  return { status: 200, body: invoice };
}

function deleteInvoice(req) {
  const user = tokens[req.headers.authorization?.replace(/^Bearer /, "")];
  if (!user) return { status: 401 };
  if (user.role !== "admin") return { status: 403 }; // known user, not allowed
  return { status: 204 };
}

console.log(getInvoice({ headers: {}, params: { id: "inv1" } }).status);
console.log(getInvoice({ headers: { authorization: "Bearer tok-ada" }, params: { id: "inv1" } }).status);
console.log(getInvoice({ headers: { authorization: "Bearer tok-ada" }, params: { id: "inv2" } }).status);
console.log(deleteInvoice({ headers: { authorization: "Bearer tok-ada" } }).status);
console.log(deleteInvoice({ headers: { authorization: "Bearer tok-root" } }).status);`,
      expectedOutput: `401
200
404
403
204`,
      explanation: "No token gives 401 with `WWW-Authenticate`. Ada reading Grace's invoice gets 404 so the API does not confirm that `inv2` exists. Ada trying an admin-only operation gets 403: she is authenticated, the action is simply not permitted for her role.",
    },
    {
      id: "async-202",
      title: "Long-running work with 202 and a status resource",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const jobs = new Map();

function startExport(req) {
  const id = "job-" + (jobs.size + 1);
  jobs.set(id, { state: "running", polls: 0 });
  return { status: 202, headers: { Location: "/export-jobs/" + id, "Retry-After": "2" } };
}

function getJob(id) {
  const job = jobs.get(id);
  if (!job) return { status: 404 };
  job.polls++;
  if (job.polls >= 3) job.state = "done";
  if (job.state === "done") {
    // 303 sends the client (with GET) to the finished result.
    return { status: 303, headers: { Location: "/exports/" + id + ".csv" } };
  }
  return { status: 200, body: { state: job.state } };
}

const started = startExport({});
console.log(started.status, started.headers.Location, "retry in", started.headers["Retry-After"] + "s");
const id = started.headers.Location.split("/").pop();
for (let i = 0; i < 3; i++) {
  const r = getJob(id);
  console.log(r.status, r.body?.state ?? r.headers.Location);
}`,
      expectedOutput: `202 /export-jobs/job-1 retry in 2s
200 running
200 running
303 /exports/job-1.csv`,
      explanation: "This is the standard asynchronous request-reply pattern: `202 Accepted` with a `Location` for a job resource, polling with `Retry-After` as a hint, and finally `303 See Other` (or a 200 body containing a result link) once the work is done.",
    },
  ],

  internals: `The status line is the very first thing a client parses. In HTTP/1.1 it is \`HTTP/1.1 404 Not Found\`; in HTTP/2 and HTTP/3 it is just the \`:status\` pseudo-header with no reason phrase. Node's \`http\` module exposes \`res.statusCode\` and a default reason phrase table (\`http.STATUS_CODES\`).

Frameworks map exceptions to codes: Express 5 calls your error middleware with the error and uses \`err.status\`/\`err.statusCode\` if present (otherwise 500) when it falls back to its default handler; NestJS's built-in exception filter maps \`HttpException\` subclasses (\`NotFoundException\` → 404, \`ConflictException\` → 409 ...) and turns any other error into 500 with a generic message.

Intermediaries act on codes too: caches store 200, 203, 204, 206, 300, 301, 308, 404, 405, 410, 414 and 501 responses *heuristically* when no explicit freshness is given; browsers follow 3xx automatically in \`fetch\` (unless \`redirect: "manual"\`); and load balancers like AWS ALB emit their own 502/503/504 when targets are unhealthy or slow, which is why a 504 often never reached your application logs at all.`,

  mistakes: [
    {
      title: "Returning 200 for errors",
      explanation: "Clients, SDKs and monitoring treat 2xx as success. Errors become invisible and caches may store them.",
      wrong: { language: "javascript", code: `res.status(200).json({ success: false, error: "User not found" });` },
      right: { language: "javascript", code: `res.status(404).type("application/problem+json").json({
  type: "https://api.example.com/problems/not-found",
  title: "User not found",
  status: 404,
});` },
    },
    {
      title: "Using 403 for a missing or expired token",
      explanation: "A 403 tells the client \"do not bother retrying\". With an expired token the client should refresh and retry, which is what 401 + `WWW-Authenticate` signals.",
      wrong: { language: "javascript", code: `if (!verify(token)) return res.sendStatus(403);` },
      right: { language: "javascript", code: `if (!verify(token)) {
  return res
    .set("WWW-Authenticate", 'Bearer error="invalid_token", error_description="expired"')
    .sendStatus(401);
}` },
    },
    {
      title: "201 without a Location header, or 204 with a body",
      explanation: "Clients rely on `Location` to find the new resource without guessing URL patterns. A 204 by definition has no content; sending one confuses proxies and keep-alive connections.",
      wrong: { language: "javascript", code: `res.status(201).json({ ok: true });
res.status(204).json({ deleted: true });` },
      right: { language: "javascript", code: `res.status(201).location(\`/orders/\${order.id}\`).json(order);
res.sendStatus(204);` },
    },
    {
      title: "Mapping every exception to 400 or every error to 500",
      explanation: "If database outages return 400, clients stop retrying and blame themselves; if validation errors return 500, your on-call gets paged for user typos. Distinguish client faults (4xx) from server faults (5xx) in your error handler.",
    },
  ],

  bestPractices: [
    "Return `201 Created` with a `Location` header whenever a request creates a resource.",
    "Use `202 Accepted` plus a status resource for work that finishes later; never block a request for minutes.",
    "Send `401` with `WWW-Authenticate` for authentication failures and `403` for authorization failures; consider `404` to hide resources of other tenants.",
    "Pick one convention for validation errors (400 or 422), document it and use it everywhere.",
    "Add `Retry-After` to `429` and `503` responses so well-behaved clients back off correctly.",
    "Never leak stack traces or SQL in 5xx bodies; log them with a request id and return that id to the client.",
    "Pair every non-2xx status with a structured error body (RFC 9457 problem details) so humans and code both understand it.",
  ],

  interview: [
    {
      question: "What is the difference between 401 and 403?",
      answer: "**401 Unauthorized** means the request lacks valid authentication; the server must send `WWW-Authenticate` and the client may retry with credentials. **403 Forbidden** means the server understood who is calling (or authentication is irrelevant) and refuses the action; retrying with the same identity will not help.",
      level: "beginner",
    },
    {
      question: "When would you use 409 versus 422?",
      answer: "**422** for a request whose content is invalid on its own (failed validation: negative quantity, malformed email). **409** when the content is valid but conflicts with the current state of the resource: duplicate unique key, illegal state transition, concurrent modification. Optimistic concurrency failures with `If-Match` use **412 Precondition Failed**.",
      level: "intermediate",
    },
    {
      question: "Your dashboards show many 504s but your application logs show no errors. What is happening?",
      answer: "504 Gateway Timeout is usually generated by a proxy or load balancer in front of the app when the upstream does not respond within the proxy's timeout. The app may still be processing (slow queries, blocked event loop) or the request never reached it. Check proxy timeouts vs app latency, and add request timeouts in the app shorter than the proxy's.",
      level: "advanced",
    },
    {
      question: "Which redirect code should an API use when an endpoint that accepts POST has permanently moved?",
      answer: "**308 Permanent Redirect**, which requires clients to repeat the same method and body. 301 historically allowed clients to switch POST to GET, which would drop the body.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      id: "pick-status",
      kind: "code",
      language: "javascript",
      title: "Pick the status code",
      difficulty: "easy",
      prompt: "Implement `pickStatus(outcome)` mapping outcome strings to status codes: `created`→201, `accepted`→202, `deleted`→204, `ok`→200, `malformed`→400, `unauthenticated`→401, `forbidden`→403, `missing`→404, `conflict`→409, `invalid`→422, `throttled`→429, `crash`→500, `maintenance`→503. Anything else → 500.",
      requirements: ["Return a number", "Unknown outcomes map to 500"],
      hints: ["A lookup object keeps this readable.", "Use `table[outcome] ?? 500`."],
      starter: `function pickStatus(outcome) {
  return 200;
}`,
      solution: `function pickStatus(outcome) {
  const table = {
    ok: 200, created: 201, accepted: 202, deleted: 204,
    malformed: 400, unauthenticated: 401, forbidden: 403, missing: 404,
    conflict: 409, invalid: 422, throttled: 429, crash: 500, maintenance: 503,
  };
  return table[outcome] ?? 500;
}`,
      tests: [
        { description: "created → 201", call: `pickStatus("created")`, expected: 201 },
        { description: "unauthenticated → 401", call: `pickStatus("unauthenticated")`, expected: 401 },
        { description: "conflict → 409", call: `pickStatus("conflict")`, expected: 409 },
        { description: "maintenance → 503", call: `pickStatus("maintenance")`, expected: 503 },
        { description: "unknown → 500", call: `pickStatus("weird")`, expected: 500, hidden: true },
      ],
      explanation: "Centralising the mapping keeps status choices consistent across handlers; real code does the same with exception classes.",
    },
    {
      id: "order-transition",
      kind: "code",
      language: "javascript",
      title: "Order state transitions with correct codes",
      difficulty: "medium",
      prompt: "Implement `updateOrderStatus(orders, id, body)` returning `{ status, body? }`. `orders` is a plain object of id → order (`{ status }`). Rules: unknown id → 404. `body.status` not one of `pending`, `paid`, `shipped`, `cancelled` → 422. Allowed transitions: pending→paid, pending→cancelled, paid→shipped, paid→cancelled. Any other transition → 409. On success, update the order and return 200 with the updated order.",
      requirements: [
        "404 for unknown orders",
        "422 for an unknown target status",
        "409 for disallowed transitions",
        "200 with the updated order on success, and the stored order is mutated",
      ],
      hints: [
        "Check existence first, then validity of the input, then the state rule.",
        "Store allowed transitions as `{ pending: [\"paid\", \"cancelled\"], paid: [\"shipped\", \"cancelled\"] }`.",
      ],
      starter: `function updateOrderStatus(orders, id, body) {
  orders[id].status = body.status;
  return { status: 200, body: orders[id] };
}`,
      solution: `function updateOrderStatus(orders, id, body) {
  const order = orders[id];
  if (!order) return { status: 404 };
  const valid = ["pending", "paid", "shipped", "cancelled"];
  if (!valid.includes(body.status)) return { status: 422 };
  const allowed = { pending: ["paid", "cancelled"], paid: ["shipped", "cancelled"] };
  if (!(allowed[order.status] ?? []).includes(body.status)) return { status: 409 };
  order.status = body.status;
  return { status: 200, body: order };
}`,
      tests: [
        { description: "unknown order → 404", call: `updateOrderStatus({}, "x", { status: "paid" })`, expected: { status: 404 } },
        { description: "bad status → 422", call: `updateOrderStatus({ a: { status: "pending" } }, "a", { status: "lost" })`, expected: { status: 422 } },
        { description: "shipped → pending is 409", call: `updateOrderStatus({ a: { status: "shipped" } }, "a", { status: "pending" })`, expected: { status: 409 } },
        { description: "pending → paid is 200", call: `updateOrderStatus({ a: { status: "pending" } }, "a", { status: "paid" })`, expected: { status: 200, body: { status: "paid" } } },
        { description: "cancelled is terminal", call: `updateOrderStatus({ a: { status: "cancelled" } }, "a", { status: "paid" })`, expected: { status: 409 }, hidden: true },
      ],
      explanation: "The check order mirrors the decision flow: existence (404), input validity (422), state conflict (409), success (200). Terminal states have no entry in the transition table, so any move away from them is a conflict.",
    },
  ],

  quiz: [
    {
      id: "q-create",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "`POST /projects` created project 55. What is the best response?",
      options: ["200 OK with the project", "201 Created with `Location: /projects/55` and the project", "204 No Content", "302 Found to /projects/55"],
      answer: 1,
      explanation: "201 signals creation, and `Location` tells the client where the new resource lives.",
    },
    {
      id: "q-unknown",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "A client receives status `418` and has no specific handling for it. How should it treat the response?",
      options: ["As 200", "As 400", "As 500", "As a network error"],
      answer: 1,
      explanation: "Unrecognised codes are treated as the x00 code of their class, so any unknown 4xx is handled like 400.",
    },
    {
      id: "q-expired",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "What is wrong with this handler?",
      code: { language: "javascript", code: `if (tokenExpired(req)) return res.status(403).json({ error: "expired" });` },
      options: ["Nothing", "It should be 401 with a WWW-Authenticate header", "It should be 400", "It should be 419"],
      answer: 1,
      optionNotes: [null, null, "400 is for malformed requests, not authentication.", "419 is a non-standard code from some frameworks."],
      explanation: "An expired token is an authentication failure: 401 tells the client to re-authenticate (e.g. refresh the token) and retry.",
    },
    {
      id: "q-retryable",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which responses are reasonable for a client to retry later (with backoff)?",
      options: ["429 Too Many Requests", "503 Service Unavailable", "422 Unprocessable Content", "404 Not Found", "504 Gateway Timeout"],
      answers: [0, 1, 4],
      explanation: "429, 503 and 504 are transient conditions. 422 and 404 will fail again unless the request changes.",
    },
    {
      id: "q-204",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A 204 No Content response may include a JSON body as long as Content-Type is set.",
      answer: false,
      explanation: "204 means there is no content; a body is not allowed. Use 200 if you want to return data.",
    },
    {
      id: "q-async",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which status code (number) means \"I accepted your request but will process it asynchronously\"?",
      accepted: ["202"],
      explanation: "202 Accepted, typically with a `Location` pointing to a job/status resource.",
    },
  ],

  recap: [
    "The first digit is the class; unknown codes are treated as x00 of their class.",
    "Success: 200 (body), 201 + Location (created), 202 (async, with status resource), 204 (no body).",
    "Client errors: 400 malformed, 401 unauthenticated + WWW-Authenticate, 403 forbidden, 404 not found, 405 + Allow, 409 state conflict, 415 media type, 422 invalid content, 429 + Retry-After.",
    "Server errors: 500 your bug, 502/504 gateway problems, 503 temporary unavailability + Retry-After.",
    "Never return 200 with an error body; combine a correct status with a problem details body.",
  ],

  flashcards: [
    { id: "fc-401-403", kind: "concept", front: "401 vs 403", back: "401: not authenticated (send WWW-Authenticate, retry with credentials). 403: authenticated or irrelevant, but not allowed." },
    { id: "fc-409-422", kind: "concept", front: "409 vs 422", back: "422: request content is invalid. 409: content is valid but conflicts with current resource state." },
    { id: "fc-202", kind: "definition", front: "202 Accepted", back: "Request accepted for asynchronous processing; return a Location for a status resource. No guarantee it will succeed." },
    { id: "fc-308", kind: "definition", front: "307/308 vs 302/301", back: "307 (temporary) and 308 (permanent) require clients to keep the method and body; 301/302 historically allowed POST → GET." },
    { id: "fc-200-error", kind: "mistake", front: "Why not `200 { success: false }`?", back: "Clients, SDKs, caches and monitoring treat 2xx as success; errors become invisible." },
  ],

  references: [
    { label: "RFC 9110 section 15: Status Codes", url: "https://www.rfc-editor.org/rfc/rfc9110#section-15" },
    { label: "MDN: HTTP response status codes", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status" },
    { label: "IANA HTTP Status Code Registry", url: "https://www.iana.org/assignments/http-status-codes/http-status-codes.xhtml" },
    { label: "NestJS: Built-in HTTP exceptions", url: "https://docs.nestjs.com/exception-filters#built-in-http-exceptions" },
  ],
};

export default statusCodes;
