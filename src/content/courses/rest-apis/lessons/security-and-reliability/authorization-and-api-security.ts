import type { Lesson } from "@/types/content";

const authorizationAndApiSecurity: Lesson = {
  slug: "authorization-and-api-security",
  title: "Authorization and the OWASP API Security Top 10",
  level: "advanced",
  minutes: 50,
  summary: "Decide what an authenticated caller may do with RBAC, ABAC and scopes, enforce object- and property-level authorization, and defend against the OWASP API Security Top 10 (2023).",
  objectives: [
    "Compare RBAC, ABAC and OAuth scopes and combine them in one policy",
    "Prevent Broken Object Level Authorization (BOLA/IDOR) with ownership and tenant checks",
    "Prevent mass assignment and excessive data exposure with explicit allow-lists",
    "Explain why CORS is not an access-control mechanism for APIs",
    "Apply transport security, input validation and secrets hygiene to a REST API",
  ],
  keyConcepts: ["RBAC", "ABAC", "Scopes", "BOLA / IDOR", "Property-level authorization", "Mass assignment", "OWASP API Top 10 2023", "CORS", "HSTS", "Input validation", "Secrets management"],

  what: `**Authorization** is the decision, made on every request, of whether an authenticated **subject** (user or service) may perform an **action** (read, update, refund...) on a **resource** (order 42 of tenant acme) in the current **context** (time, IP, plan).

It happens at three levels in a REST API:

- **Function level**: may this caller use this endpoint at all? (\`DELETE /users/:id\` is admin-only.)
- **Object level**: may this caller touch *this particular* object? (Is order 42 theirs?)
- **Property level**: which fields may they read or write? (A customer may change \`shippingAddress\` but not \`status\` or \`price\`.)

The **OWASP API Security Top 10 (2023)** lists the most critical API risks, and the top three are all authorization failures at these levels.`,

  why: `Authentication bugs are rare once you use a solid library; authorization bugs are everywhere because they are **business logic** that each endpoint must implement. Changing \`/orders/1001\` to \`/orders/1002\` and receiving someone else's order is the single most common serious API vulnerability (BOLA). It has exposed millions of records in real breaches, and scanners cannot find it automatically because the response is a perfectly normal 200.

A consistent authorization model, enforced in one well-tested place, plus defensive defaults (deny by default, allow-listed fields, validated input, TLS everywhere, no secrets in code) prevents entire classes of incidents.`,

  how: `A typical request pipeline enforces security in layers:

1. **Transport**: TLS terminates at the edge; HSTS forces HTTPS.
2. **Authentication** middleware/guard resolves the credential into a principal: \`{ sub, tenantId, roles, scopes }\`.
3. **Validation** of path, query and body against a schema (types, lengths, enums, unknown fields rejected).
4. **Function-level authorization**: route requires role \`admin\` or scope \`orders.write\`.
5. **Load the resource scoped to the principal**, e.g. \`WHERE id = $1 AND tenant_id = $2\`. If not found, return 404.
6. **Object-level policy**: \`can(principal, "refund", order)\`, using attributes such as ownership, status, amount.
7. **Property-level filtering**: write only allow-listed fields; serialise the response through a DTO that exposes only fields this principal may see.

Deny by default: if no rule explicitly allows the action, the answer is no.`,

  subtopics: [
    {
      title: "RBAC, ABAC and scopes",
      body: `| Model | Decision based on | Good for | Limits |
|---|---|---|---|
| **RBAC** (role-based) | The caller's roles: \`admin\`, \`support\`, \`customer\` | Coarse, function-level rules; easy to audit | "Role explosion" when rules depend on data (\`eu-support-readonly\`) |
| **ABAC** (attribute-based) | Attributes of subject, resource, action and context: \`order.tenantId == user.tenantId && order.total < 1000\` | Ownership, tenancy, limits, time windows | Harder to audit; needs a policy engine or disciplined code |
| **ReBAC** (relationship-based) | Relationships in a graph: user *is editor of* folder *contains* doc | Sharing models (Google Drive, GitHub) | Needs a dedicated store (OpenFGA, SpiceDB, Zanzibar-style) |
| **OAuth scopes** | What the *client application* was granted | Limiting third-party apps | Say nothing about which objects the user owns |

In practice you combine them: the token's **scope** must allow the operation, the user's **role** must allow the function, and an **attribute/relationship** rule must allow this object. Policy engines such as Open Policy Agent, Cedar or Casbin centralise these rules; in NestJS, guards plus a policy service (or CASL) are common.`,
    },
    {
      title: "Object-level authorization (BOLA / IDOR)",
      body: `**API1:2023 Broken Object Level Authorization**: the API trusts an id from the client and returns or modifies the object without checking that the caller may access it. Also called IDOR (Insecure Direct Object Reference).

Fixes, from most to least robust:

- **Scope every query by the principal**: \`findFirst({ where: { id, tenantId: user.tenantId } })\`. Then "not yours" and "does not exist" are the same 404, and no code path can forget the check. PostgreSQL **row-level security** can enforce tenancy in the database itself.
- **Check ownership after loading**, in a single reusable policy function, before every read and write.
- Unguessable ids (UUIDv4/v7, prefixed random ids) are **defence in depth only**: ids leak in URLs, logs and shared links, so they never replace the check.

Return **404** rather than 403 for objects in other tenants to avoid confirming that they exist.`,
      code: {
        language: "typescript",
        code: `// Vulnerable: any authenticated user can read any order
app.get("/orders/:id", auth, async (req, res) => {
  res.json(await db.order.findUnique({ where: { id: req.params.id } }));
});

// Fixed: the query itself is scoped to the caller's tenant and ownership
app.get("/orders/:id", auth, async (req, res) => {
  const order = await db.order.findFirst({
    where: { id: req.params.id, tenantId: req.user.tenantId, customerId: req.user.sub },
  });
  if (!order) return res.status(404).json({ title: "Not Found" });
  res.json(toOrderDto(order, req.user));
});`,
      },
    },
    {
      title: "Property-level authorization: mass assignment and data exposure",
      body: `**API3:2023 Broken Object Property Level Authorization** merges two older risks:

- **Mass assignment**: the handler copies the request body into the model (\`Object.assign(user, req.body)\`, \`prisma.user.update({ data: req.body })\`). An attacker adds \`"role": "admin"\` or \`"balance": 1000000\`. Fix: write only an explicit allow-list of fields, defined per role. NestJS's \`ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })\` strips or rejects properties not declared on the DTO.
- **Excessive data exposure**: returning the whole database row (\`passwordHash\`, internal flags, other users' emails) and relying on the frontend to hide it. Fix: serialise through response DTOs that list exposed fields, possibly varying by role.`,
    },
    {
      title: "The OWASP API Security Top 10 (2023)",
      body: `| # | Risk | One-line defence |
|---|---|---|
| API1 | Broken Object Level Authorization | Scope every lookup to the caller; policy check per object |
| API2 | Broken Authentication | Standard libraries, strict token validation, rate-limit login and reset endpoints |
| API3 | Broken Object Property Level Authorization | Allow-list writable and readable fields per role |
| API4 | Unrestricted Resource Consumption | Rate limits, quotas, max page size, payload and upload limits, timeouts |
| API5 | Broken Function Level Authorization | Deny by default; role/scope checks on every admin or sensitive route |
| API6 | Unrestricted Access to Sensitive Business Flows | Protect flows like checkout or signup from automation (limits, device checks, CAPTCHAs) |
| API7 | Server Side Request Forgery | Validate and allow-list outbound URLs; block internal IP ranges and metadata endpoints |
| API8 | Security Misconfiguration | Hardened defaults, no verbose errors or stack traces, correct CORS, security headers |
| API9 | Improper Inventory Management | Track every API version and host; retire old versions; document with OpenAPI |
| API10 | Unsafe Consumption of APIs | Validate data from third-party APIs as untrusted input; timeouts and TLS on outbound calls |

Rate limiting (API4) and timeouts are covered in the next lessons; errors and versioning (API8, API9) in the previous module.`,
    },
    {
      title: "CORS is not authorization",
      body: `CORS (Cross-Origin Resource Sharing) is a **browser** mechanism that relaxes the same-origin policy: the server's \`Access-Control-Allow-Origin\` response header tells the *browser* whether JavaScript on another origin may *read* the response. It does nothing to stop \`curl\`, Postman, mobile apps or server-to-server calls, and for "simple" requests the browser still sends the request; it just hides the response.

So: CORS protects users' browsers, not your API. Authenticate and authorize every request regardless of \`Origin\`. Configure CORS with an explicit origin allow-list; never reflect arbitrary \`Origin\` values together with \`Access-Control-Allow-Credentials: true\`, which lets any site make authenticated requests with the user's cookies and read the results.`,
    },
    {
      title: "Input validation, TLS and secrets",
      body: `- **Validate at the boundary** with a schema (Zod, class-validator DTOs, JSON Schema from your OpenAPI document): types, formats, lengths, enums, numeric ranges, array sizes, and reject unknown fields. Use parameterised SQL so validation is not your only injection defence. Limit body size (\`express.json({ limit: "100kb" })\`).
- **TLS everywhere**, including inside the cluster for sensitive traffic. Send \`Strict-Transport-Security: max-age=31536000; includeSubDomains\` so browsers never downgrade to HTTP. Do not redirect API calls from HTTP to HTTPS silently: the credential has already been sent in cleartext; reject them instead.
- **Secrets** (database passwords, signing keys, client secrets) live in a secret manager (AWS Secrets Manager, Vault, Kubernetes Secrets with encryption at rest) and are injected at runtime, never committed. Rotate them, scope them per service, and enable secret scanning on repositories.
- **Security headers** for JSON APIs: \`Content-Type: application/json\`, \`X-Content-Type-Options: nosniff\`, \`Cache-Control: no-store\` for sensitive responses.`,
    },
  ],

  syntax: {
    body: "A policy function shape that keeps rules in one testable place:",
    code: {
      language: "typescript",
      code: `type Principal = { sub: string; tenantId: string; roles: string[]; scopes: string[] };
type Action = "order:read" | "order:update" | "order:refund";

function can(p: Principal, action: Action, order: { tenantId: string; customerId: string; total: number }): boolean {
  if (order.tenantId !== p.tenantId) return false;                 // tenancy (ABAC)
  switch (action) {
    case "order:read":   return p.roles.includes("support") || order.customerId === p.sub;
    case "order:update": return order.customerId === p.sub;
    case "order:refund": return p.roles.includes("support") && order.total <= 500;
  }
}`,
    },
  },

  examples: [
    {
      id: "bola-demo",
      title: "BOLA: the vulnerable handler and the fix",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const orders = [
  { id: "o1", tenantId: "acme", customerId: "u1", total: 40 },
  { id: "o2", tenantId: "acme", customerId: "u2", total: 90 },
  { id: "o3", tenantId: "globex", customerId: "u9", total: 15 },
];

function getOrderVulnerable(user, id) {
  const order = orders.find((o) => o.id === id);
  return order ? { status: 200, body: order } : { status: 404 };
}

function getOrderSafe(user, id) {
  const order = orders.find((o) => o.id === id && o.tenantId === user.tenantId && o.customerId === user.sub);
  return order ? { status: 200, body: order } : { status: 404 };
}

const alice = { sub: "u1", tenantId: "acme" };
console.log(getOrderVulnerable(alice, "o3").status, getOrderVulnerable(alice, "o2").status);
console.log(getOrderSafe(alice, "o1").status, getOrderSafe(alice, "o2").status, getOrderSafe(alice, "o3").status);`,
      expectedOutput: `200 200
200 404 404`,
      explanation: `The vulnerable handler authenticates Alice but then trusts the id in the URL, leaking another customer's order and even another tenant's. The safe version puts the ownership and tenant conditions **into the lookup**, so foreign objects are indistinguishable from missing ones (404) and no later branch can forget the check.`,
    },
    {
      id: "mass-assignment",
      title: "Mass assignment and a per-role field allow-list",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const user = { id: "u1", name: "Ada", email: "ada@example.com", role: "customer", credit: 0 };

const WRITABLE = {
  customer: ["name", "email"],
  admin: ["name", "email", "role", "credit"],
};

function applyPatch(target, body, role) {
  const allowed = WRITABLE[role] ?? [];
  const rejected = Object.keys(body).filter((k) => !allowed.includes(k));
  if (rejected.length) return { status: 422, rejected };
  return { status: 200, body: { ...target, ...body } };
}

const attack = { name: "Ada L.", role: "admin", credit: 1000000 };
console.log({ ...user, ...attack }.role); // what Object.assign(user, req.body) would do
console.log(applyPatch(user, attack, "customer"));
console.log(applyPatch(user, { name: "Ada L." }, "customer").body.name);`,
      expectedOutput: `admin
{ status: 422, rejected: [ 'role', 'credit' ] }
Ada L.`,
      explanation: `Spreading the request body into the model lets a customer promote themselves to admin. The allow-list makes writable fields explicit per role, and rejecting unknown fields (rather than silently dropping them) surfaces client bugs and attack attempts. In NestJS, \`ValidationPipe\` with \`whitelist\` and \`forbidNonWhitelisted\` plus separate DTOs per role does the same.`,
    },
    {
      id: "policy-engine",
      title: "Combining scopes, roles and attributes in one decision",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const rules = {
  "order:read":   { scope: "orders.read",  allow: (p, o) => o.customerId === p.sub || p.roles.includes("support") },
  "order:refund": { scope: "orders.write", allow: (p, o) => p.roles.includes("support") && o.total <= 500 },
};

function authorize(p, action, order) {
  const rule = rules[action];
  if (!rule) return "deny: unknown action";              // deny by default
  if (!p.scopes.includes(rule.scope)) return "deny: scope";
  if (order.tenantId !== p.tenantId) return "deny: tenant";
  return rule.allow(p, order) ? "allow" : "deny: policy";
}

const agent = { sub: "s1", tenantId: "acme", roles: ["support"], scopes: ["orders.read", "orders.write"] };
const bigOrder = { tenantId: "acme", customerId: "u1", total: 900 };
const smallOrder = { tenantId: "acme", customerId: "u1", total: 120 };

console.log(authorize(agent, "order:read", bigOrder));
console.log(authorize(agent, "order:refund", bigOrder));
console.log(authorize(agent, "order:refund", smallOrder));
console.log(authorize({ ...agent, scopes: ["orders.read"] }, "order:refund", smallOrder));
console.log(authorize(agent, "order:delete", smallOrder));
console.log(authorize({ ...agent, tenantId: "globex" }, "order:read", smallOrder));`,
      expectedOutput: `allow
deny: policy
allow
deny: scope
deny: unknown action
deny: tenant`,
      explanation: `Three independent gates: the **scope** (what the client app was granted), **tenancy** (a hard ABAC boundary) and the action-specific **policy** (role plus attributes like the refund limit). Unknown actions are denied by default. Keeping this in one table-driven function makes it easy to unit test every combination and to log the reason for each denial.`,
    },
    {
      id: "nest-hardening",
      title: "Real world: hardening a NestJS 11 API",
      level: "real-world",
      language: "typescript",
      filename: "main.ts",
      code: `import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import helmet from "helmet";
import { AppModule } from "./app.module";

const app = await NestFactory.create(AppModule, { bodyParser: true });
app.use(helmet());                                 // HSTS, nosniff, etc.
app.enableCors({
  origin: ["https://app.example.com"],             // explicit allow-list, never "*" with credentials
  credentials: true,
});
app.useGlobalPipes(new ValidationPipe({
  whitelist: true,                                 // strip undeclared properties
  forbidNonWhitelisted: true,                      // or reject them with 400
  transform: true,
}));
await app.listen(process.env.PORT ?? 3000);`,
      explanation: `These global settings cover API3 (mass assignment via DTO whitelisting), API8 (security headers, CORS allow-list) and input validation. Object-level checks still belong in each service or a policy guard, because only the handler knows which object is being accessed.`,
    },
  ],

  visualization: {
    id: "nest-request-pipeline",
    caption: "Follow a request through middleware, guards (authentication, function-level authorization), pipes (validation) and the handler (object-level checks). Notice that each security concern has a natural place in the pipeline.",
  },

  internals: `**Where checks live in frameworks.** In Express 5, authentication is middleware that sets \`req.user\`; authorization is either route-level middleware (\`requireRole("admin")\`) or calls inside handlers. In NestJS 11, **guards** run after middleware and before pipes and interceptors; they receive the \`ExecutionContext\`, so they can read route metadata set by custom decorators such as \`@Roles("admin")\` via the \`Reflector\`. Object-level rules usually run in the service once the entity is loaded.

**Row-level security** in PostgreSQL attaches a policy such as \`USING (tenant_id = current_setting('app.tenant_id')::uuid)\` to a table; the app sets \`app.tenant_id\` per transaction, and every query is filtered by the database even if application code forgets a \`WHERE\`.

**Why 404 instead of 403 for foreign objects**: a 403 confirms the id exists, enabling enumeration of customers or documents. Returning the same 404 for "missing" and "not yours" (and taking similar time) leaks nothing.`,

  mistakes: [
    {
      title: "Checking roles but not ownership",
      explanation: "A `customer` role check proves the caller is a customer, not that order 42 is theirs. Every endpoint that takes an id needs an object-level check.",
      wrong: { language: "typescript", code: `@Roles("customer")
@Get(":id")
get(@Param("id") id: string) { return this.orders.findById(id); }` },
      right: { language: "typescript", code: `@Roles("customer")
@Get(":id")
get(@Param("id") id: string, @CurrentUser() user: Principal) {
  return this.orders.findForCustomer(id, user.tenantId, user.sub); // 404 if not theirs
}` },
    },
    {
      title: "Passing the request body straight to the ORM",
      explanation: "Any column becomes writable, including roles, prices and foreign keys.",
      wrong: { language: "typescript", code: `await prisma.user.update({ where: { id }, data: req.body });` },
      right: { language: "typescript", code: `const { name, email } = UpdateProfileSchema.parse(req.body);
await prisma.user.update({ where: { id }, data: { name, email } });` },
    },
    {
      title: "Relying on CORS to keep attackers out",
      explanation: "CORS is enforced by browsers only. Attackers use curl. Every endpoint must authenticate and authorize regardless of the Origin header.",
    },
    {
      title: "Hiding admin endpoints instead of protecting them",
      explanation: "Undocumented routes like `/internal/users/export` are found by guessing, old app versions and JavaScript bundles (API5, API9). Enforce function-level authorization and keep an inventory of every route.",
    },
    {
      title: "Returning full entities",
      explanation: "`res.json(user)` exposes `passwordHash`, `mfaSecret` and internal flags. Map to a response DTO with an explicit field list.",
      wrong: { language: "typescript", code: `return res.json(await db.user.findUnique({ where: { id } }));` },
      right: { language: "typescript", code: `const u = await db.user.findUnique({ where: { id } });
return res.json({ id: u.id, name: u.name, avatarUrl: u.avatarUrl });` },
    },
  ],

  bestPractices: [
    "Deny by default; every route declares the role/scope it needs, and a test fails if one does not.",
    "Scope every database query by tenant and, where relevant, owner; return 404 for objects the caller cannot see.",
    "Keep authorization rules in one policy module or engine and unit test the decision table.",
    "Use separate request DTOs per role with allow-listed fields and reject unknown properties.",
    "Serialise responses through DTOs; never return raw database rows.",
    "Use TLS with HSTS, explicit CORS allow-lists, and secrets from a secret manager.",
    "Write automated tests that call every object endpoint as a user from another tenant and expect 404.",
  ],

  interview: [
    {
      question: "What is BOLA and how do you prevent it systematically?",
      answer: "Broken Object Level Authorization (API1:2023, also IDOR): an endpoint accepts an object id and acts on it without checking that the caller may access that object. Prevent it by scoping data access to the principal (repository methods that require tenant/owner, PostgreSQL row-level security), a single policy function called before every read/write, returning 404 for foreign objects, and cross-tenant integration tests for every endpoint. Random ids help only as defence in depth.",
      level: "intermediate",
    },
    {
      question: "RBAC vs ABAC: when do you need ABAC?",
      answer: "RBAC is enough when permissions depend only on *who* the user is (admin can delete users). You need ABAC (or ReBAC) when the decision depends on the *data* or *context*: the user owns the object, the object is in the same tenant, the amount is under a limit, the document is in draft, or the request comes during business hours. Most real APIs combine RBAC for functions with attribute checks for objects.",
      level: "intermediate",
    },
    {
      question: "Does a strict CORS policy protect an API from unauthorized access?",
      answer: "No. CORS is a browser-enforced relaxation of the same-origin policy that controls whether scripts from another origin can read responses. Non-browser clients ignore it, and even browsers send many requests before checking it. It is relevant for protecting users' cookies from cross-site reads, so it must be configured carefully (no reflected origins with credentials), but the API must still authenticate and authorize every request.",
      level: "beginner",
    },
    {
      question: "How would you prevent mass assignment in a NestJS or Express API?",
      answer: "Never pass the raw body to the ORM. Define input DTOs/schemas per operation and role that list writable fields; in NestJS use `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })` with class-validator DTOs; in Express parse with Zod `.strict()` schemas. Build the update object explicitly from validated fields. Server-controlled fields (id, role, status, prices, tenantId, timestamps) come only from server logic.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      id: "pick-fields",
      kind: "code",
      language: "javascript",
      title: "Allow-list writable fields",
      difficulty: "easy",
      prompt: "Write `pickWritable(body, allowed)` that returns `{ ok: true, data }` where `data` contains only allowed keys from `body`, or `{ ok: false, rejected }` listing (in body order) every key not in `allowed`. Do not mutate `body`.",
      requirements: ["Return rejected keys in the order they appear in body", "Return a new object for data", "An empty body is ok with empty data"],
      starter: `function pickWritable(body, allowed) {
  return { ok: true, data: body };
}`,
      solution: `function pickWritable(body, allowed) {
  const rejected = Object.keys(body).filter((k) => !allowed.includes(k));
  if (rejected.length) return { ok: false, rejected };
  const data = {};
  for (const k of Object.keys(body)) data[k] = body[k];
  return { ok: true, data };
}`,
      tests: [
        { description: "allowed fields pass", call: `pickWritable({ name: "A" }, ["name", "email"])`, expected: { ok: true, data: { name: "A" } } },
        { description: "role rejected", call: `pickWritable({ name: "A", role: "admin" }, ["name"])`, expected: { ok: false, rejected: ["role"] } },
        { description: "empty body", call: `pickWritable({}, ["name"])`, expected: { ok: true, data: {} } },
        { description: "multiple rejected in order", call: `pickWritable({ credit: 1, name: "A", isAdmin: true }, ["name"])`, expected: { ok: false, rejected: ["credit", "isAdmin"] }, hidden: true },
      ],
      hints: ["`Object.keys(body)` gives keys in insertion order.", "Filter keys not in `allowed` first; if none, copy the rest into a new object."],
      explanation: "Rejecting unexpected fields is the strict variant of whitelisting. It prevents mass assignment and makes client mistakes visible instead of silently ignored.",
    },
    {
      id: "can-access",
      kind: "code",
      language: "javascript",
      title: "Write an object-level policy",
      difficulty: "medium",
      prompt: "Write `can(user, action, doc)` for a document API. `user = { id, tenantId, roles }`, `doc = { tenantId, ownerId, sharedWith: [userIds], status }`. Rules: different tenant → always false. `read`: owner, anyone in `sharedWith`, or role `auditor`. `update`: owner only, and only while `status` is `\"draft\"`. `delete`: owner or role `admin`. Any other action → false.",
      requirements: ["Tenant isolation first", "Deny unknown actions", "Status-dependent update rule"],
      starter: `function can(user, action, doc) {
  return user.id === doc.ownerId;
}`,
      solution: `function can(user, action, doc) {
  if (user.tenantId !== doc.tenantId) return false;
  const isOwner = user.id === doc.ownerId;
  switch (action) {
    case "read":
      return isOwner || doc.sharedWith.includes(user.id) || user.roles.includes("auditor");
    case "update":
      return isOwner && doc.status === "draft";
    case "delete":
      return isOwner || user.roles.includes("admin");
    default:
      return false;
  }
}`,
      tests: [
        { description: "owner reads", call: `can({ id: "u1", tenantId: "t", roles: [] }, "read", { tenantId: "t", ownerId: "u1", sharedWith: [], status: "draft" })`, expected: true },
        { description: "shared user reads", call: `can({ id: "u2", tenantId: "t", roles: [] }, "read", { tenantId: "t", ownerId: "u1", sharedWith: ["u2"], status: "draft" })`, expected: true },
        { description: "shared user cannot update", call: `can({ id: "u2", tenantId: "t", roles: [] }, "update", { tenantId: "t", ownerId: "u1", sharedWith: ["u2"], status: "draft" })`, expected: false },
        { description: "owner cannot update published", call: `can({ id: "u1", tenantId: "t", roles: [] }, "update", { tenantId: "t", ownerId: "u1", sharedWith: [], status: "published" })`, expected: false },
        { description: "admin of other tenant cannot delete", call: `can({ id: "a", tenantId: "x", roles: ["admin"] }, "delete", { tenantId: "t", ownerId: "u1", sharedWith: [], status: "draft" })`, expected: false, hidden: true },
        { description: "unknown action denied", call: `can({ id: "u1", tenantId: "t", roles: ["admin"] }, "share", { tenantId: "t", ownerId: "u1", sharedWith: [], status: "draft" })`, expected: false, hidden: true },
        { description: "auditor reads", call: `can({ id: "z", tenantId: "t", roles: ["auditor"] }, "read", { tenantId: "t", ownerId: "u1", sharedWith: [], status: "published" })`, expected: true, hidden: true },
      ],
      hints: ["Return false immediately when tenants differ.", "Use a switch with a `default: return false` so unknown actions are denied."],
      explanation: "The tenant boundary is checked before any role, so even admins cannot cross tenants. A `switch` with a deny default implements 'deny unless explicitly allowed', and the status condition shows why pure RBAC is insufficient.",
    },
    {
      id: "threat-review",
      kind: "self-check",
      language: "text",
      title: "OWASP API Top 10 review of an endpoint set",
      difficulty: "hard",
      prompt: "Review these endpoints of a multi-tenant invoicing API and list at least five concrete risks (with OWASP API category) and fixes:\n\n- `GET /invoices/:id` loads by id and returns the full row\n- `PATCH /users/me` does `db.user.update({ data: req.body })`\n- `GET /invoices?limit=` with no maximum\n- `POST /webhooks/test` fetches a URL supplied in the body\n- `GET /v1/admin/export` is not in the docs and checks only that a token is present\n- CORS reflects any Origin with credentials",
      requirements: ["Map each issue to an OWASP API 2023 category", "Give a specific fix for each"],
      checklist: [
        "GET /invoices/:id: API1 BOLA and API3 excessive exposure; scope by tenant/owner, 404, response DTO",
        "PATCH /users/me: API3 mass assignment; allow-listed DTO, reject unknown fields",
        "Unbounded limit: API4 unrestricted resource consumption; cap page size, rate limit",
        "Webhook test URL: API7 SSRF; allow-list schemes/hosts, block private and metadata IPs, timeouts",
        "Admin export: API5 broken function-level authorization and API9 inventory; require admin role/scope, document or remove",
        "CORS reflection with credentials: API8 misconfiguration; explicit origin allow-list",
      ],
      solution: `1. GET /invoices/:id -> API1 (BOLA): query WHERE id=$1 AND tenant_id=$2; 404 otherwise. API3: map to InvoiceDto (no internal notes, no payment tokens).
2. PATCH /users/me -> API3 (mass assignment): UpdateMeDto { name?, locale? } with whitelist + forbidNonWhitelisted.
3. GET /invoices?limit= -> API4: clamp limit to 1..100 (default 20), cursor pagination, per-tenant rate limit.
4. POST /webhooks/test -> API7 (SSRF): https only, resolve DNS and block 10/8, 172.16/12, 192.168/16, 127/8, 169.254.169.254, IPv6 equivalents; 3 s timeout; no redirects to internal hosts.
5. GET /v1/admin/export -> API5: require role admin + scope admin.export; API9: add to inventory/OpenAPI or delete; audit log each call.
6. CORS -> API8: origin allow-list [https://app.example.com]; never reflect with Allow-Credentials.`,
      hints: ["Start with every endpoint that takes an id or a body.", "Ask: which of these responses or actions would a scanner consider a normal 200?"],
      explanation: "Most API vulnerabilities are authorization and resource-limit gaps rather than exotic exploits. Mapping each to the OWASP category helps prioritise and communicate fixes.",
    },
  ],

  quiz: [
    {
      id: "q-bola",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "A user changes `/accounts/1001/statements` to `/accounts/1002/statements` and gets another customer's statements. Which OWASP API risk is this?",
      options: ["API2 Broken Authentication", "API1 Broken Object Level Authorization", "API7 SSRF", "API4 Unrestricted Resource Consumption"],
      answer: 1,
      explanation: "The user is authenticated; the API failed to check that account 1002 belongs to them. That is BOLA.",
    },
    {
      id: "q-cors",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Setting `Access-Control-Allow-Origin` to a single trusted origin prevents attackers from calling the API with curl.",
      answer: false,
      explanation: "CORS is enforced only by browsers. Non-browser clients ignore it completely.",
    },
    {
      id: "q-mass-assign-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "What is the vulnerability in this handler?",
      code: { language: "typescript", code: `app.patch("/me", auth, async (req, res) => {
  const user = await db.user.update({ where: { id: req.user.sub }, data: req.body });
  res.json(user);
});` },
      options: ["BOLA", "Mass assignment and excessive data exposure", "SSRF", "None; it uses req.user.sub"],
      answer: 1,
      optionNotes: ["The id comes from the token, so object-level access is fine.", null, "No outbound request is made.", "The object is correct but the fields are not controlled."],
      explanation: "Any column (role, credit) can be written from the body, and the full row (including secrets) is returned.",
    },
    {
      id: "q-404-vs-403",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Why do many APIs return 404 rather than 403 when a user requests an object from another tenant?",
      options: ["404 is cacheable", "To avoid confirming the object exists, preventing enumeration", "403 is reserved for authentication failures", "Browsers retry 403"],
      answer: 1,
      explanation: "A 403 leaks existence. Treating 'not yours' as 'not found' reveals nothing.",
    },
    {
      id: "q-layers",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are examples of property-level (rather than object-level) authorization?",
      options: ["Customers may not set `status` on an order", "Only support can see `internalNotes` in responses", "A user may only read their own orders", "Requests from another tenant get 404"],
      answers: [0, 1],
      explanation: "Property-level rules decide which fields can be written or read. Ownership and tenancy are object-level.",
    },
  ],

  recap: [
    "Authorize at three levels: function (endpoint), object (this record) and property (these fields).",
    "Combine scopes (client grant), roles (RBAC) and attributes/relationships (ABAC/ReBAC); deny by default.",
    "Prevent BOLA by scoping every lookup to the caller's tenant/ownership and returning 404.",
    "Prevent mass assignment and data exposure with allow-listed input and response DTOs.",
    "Know the OWASP API Security Top 10 (2023); API1, API3 and API5 are authorization failures.",
    "CORS protects browsers, not APIs; use TLS + HSTS, validate input, and keep secrets in a secret manager.",
  ],

  flashcards: [
    { id: "fc-bola", kind: "definition", front: "BOLA / IDOR", back: "Broken Object Level Authorization: acting on an object by id without checking the caller may access that object. OWASP API1:2023." },
    { id: "fc-rbac-abac", kind: "concept", front: "RBAC vs ABAC", back: "RBAC decides from roles; ABAC decides from attributes of subject, resource, action and context (ownership, tenant, amount, time)." },
    { id: "fc-mass", kind: "mistake", front: "Mass assignment", back: "Copying request bodies into models so clients can set fields like `role`. Fix: allow-listed DTOs, reject unknown fields." },
    { id: "fc-cors", kind: "interview", front: "Is CORS a security boundary for APIs?", back: "No. It is browser-enforced; authenticate and authorize every request regardless of Origin." },
    { id: "fc-owasp", kind: "concept", front: "OWASP API 2023 top three", back: "API1 BOLA, API2 Broken Authentication, API3 Broken Object Property Level Authorization." },
  ],

  references: [
    { label: "OWASP API Security Top 10 (2023)", url: "https://owasp.org/API-Security/editions/2023/en/0x11-t10/" },
    { label: "OWASP Authorization Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html" },
    { label: "NestJS: Authorization", url: "https://docs.nestjs.com/security/authorization" },
    { label: "MDN: CORS", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS" },
    { label: "PostgreSQL: Row Security Policies", url: "https://www.postgresql.org/docs/17/ddl-rowsecurity.html" },
  ],
};

export default authorizationAndApiSecurity;
