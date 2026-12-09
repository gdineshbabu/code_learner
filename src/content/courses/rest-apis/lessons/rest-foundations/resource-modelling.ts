import type { Lesson } from "@/types/content";

const resourceModelling: Lesson = {
  slug: "resource-modelling",
  title: "Resource Modelling and URI Design",
  level: "beginner",
  minutes: 40,
  summary: "Turn a domain into resources, collections and sub-resources, design predictable URIs, and model actions that do not fit CRUD.",
  objectives: [
    "Identify resources in a business domain and distinguish collections from items",
    "Design consistent, hierarchical URIs with plural nouns and stable identifiers",
    "Decide when to nest sub-resources and when to keep URIs flat",
    "Model non-CRUD operations (actions, processes, bulk operations) as resources",
  ],
  keyConcepts: ["Resource", "URI", "Collection resource", "Singleton resource", "Sub-resource", "Identifier", "Controller/action resource", "Route matching"],

  what: `A **resource** is any concept important enough to be named and addressed: a user, an order, an order's line items, a search, a password reset request, or "the currently authenticated user". Each resource is identified by a **URI** (for example \`/orders/42\`) and is accessed through **representations** such as JSON documents.

Resources come in a few recurring shapes:

- **Collection**: a set of resources of the same kind, \`/orders\`.
- **Item** (instance): one member of a collection, \`/orders/42\`.
- **Sub-resource**: something that only exists within a parent, \`/orders/42/items\`.
- **Singleton**: exactly one per parent or per caller, \`/users/7/profile\` or \`/me\`.

Resource modelling is the design step of choosing these resources and their URIs before writing any handler.`,

  why: `URIs are the most visible and the hardest-to-change part of an API: they appear in client code, documentation, logs, bookmarks, gateway rules and access policies. A predictable scheme means a developer who has seen \`GET /orders/42\` can correctly guess \`GET /customers/7\` and \`GET /customers/7/orders\` without reading docs.

Poor modelling leaks into everything: verbs in URLs (\`/getOrder\`, \`/createUser\`) duplicate what HTTP methods already say, deep nesting forces clients to know relationships they do not care about, and database-table-shaped resources expose internal structure that then can never be refactored. Good modelling isolates clients from your storage and lets the domain evolve.`,

  how: `A practical modelling process:

1. **List the nouns** of the domain from user stories (customer, order, product, payment, shipment).
2. **Decide the identity** of each: which are top-level collections with their own ids, and which only make sense inside a parent.
3. **Map operations to methods** on those resources: create = \`POST\` to the collection, read = \`GET\` the item, replace = \`PUT\`, partial update = \`PATCH\`, remove = \`DELETE\`.
4. **Model what does not fit CRUD** as a new noun: a cancellation, a refund, an export job, a search.
5. **Write the URI templates** (RFC 6570 style, \`/orders/{orderId}/items/{itemId}\`) and check them for consistency: plural collection names, lowercase, hyphens, no file extensions, no trailing slashes.

Server frameworks then match incoming paths against these templates. Express 5 uses \`path-to-regexp\` v8 syntax (\`/orders/:orderId\`), NestJS uses the same matching through its Express (or Fastify) adapter.`,

  subtopics: [
    {
      title: "Collections, items and naming rules",
      body: `Conventions most public APIs follow (and which this course uses):

- **Plural nouns** for collections: \`/orders\`, \`/orders/42\` (not \`/order/42\`).
- **Lowercase, hyphenated** path segments: \`/shipping-addresses\`, not \`/shippingAddresses\` or \`/shipping_addresses\`. Paths are case-sensitive per RFC 3986 (except scheme and host).
- **No verbs** for CRUD: the method is the verb. \`DELETE /orders/42\`, not \`POST /orders/42/delete\`.
- **No file extensions**: use content negotiation (\`Accept\`) rather than \`/orders/42.json\`.
- **No trailing slash**, and pick one canonical form; redirect or reject the other.
- **Query string for options on a representation** (filtering, sorting, pagination), **path for identity**.`,
      code: {
        language: "text",
        code: `GET    /orders                 list orders (collection)
POST   /orders                 create an order -> 201 + Location: /orders/43
GET    /orders/43              read one order
PATCH  /orders/43              partially update it
DELETE /orders/43              delete it
GET    /orders?status=paid     filtered view of the same collection`,
      },
    },
    {
      title: "Identifiers",
      body: `Resource ids appear in URIs forever, so choose them deliberately:

- **Opaque** to clients: clients must not parse or compute them.
- **Non-sequential** for anything sensitive: \`/invoices/1001\` invites enumeration. UUIDs (v7 is time-ordered and index-friendly; v4 is random) or prefixed ids like Stripe's \`cus_9s6XKzkNRiz8i3\` are common.
- **Stable**: never use mutable attributes (email, name) as the primary path id. You may expose alternative lookups such as \`GET /users?email=ada@example.com\` or \`/users/by-email/...\`.
- Prefixed ids (\`ord_\`, \`usr_\`) make logs and support tickets self-explanatory and let you reject a wrong-type id early.

Hiding ids does not replace authorization checks (covered in the security module).`,
    },
    {
      title: "Sub-resources and how deep to nest",
      body: `Nest when the child's identity depends on the parent, or when the parent scopes the collection:

- \`/orders/42/items\`: line items have no meaning outside their order.
- \`/repos/{owner}/{repo}/issues\` (GitHub): issue numbers are only unique per repository.

Avoid deep chains such as \`/customers/7/orders/42/items/3/discounts\`. If a child has a globally unique id, give it a **top-level canonical URI** (\`/order-items/3\`) and keep the nested form only for listing (\`/orders/42/items\`). A useful rule: **at most one level of nesting** below a top-level collection, and only for lists and creation.`,
      code: {
        language: "text",
        code: `Good:   GET  /customers/7/orders        (orders belonging to customer 7)
        GET  /orders/42                 (canonical URI of one order)
        POST /orders/42/items           (add a line item)

Avoid:  GET  /customers/7/orders/42/items/3/discounts/1`,
      },
    },
    {
      title: "Modelling actions that are not CRUD",
      body: `Real domains have operations like "cancel an order", "send a password reset email", "merge two accounts" or "run a report". Options, from most to least RESTful:

1. **Reify the action as a resource** (nominalise the verb): \`POST /orders/42/cancellation\`, \`POST /password-resets\`, \`POST /reports\` → returns a report job. The new resource can be read later (\`GET /reports/9\`) which also solves long-running operations.
2. **State change via PATCH** when the action is just a field transition with no side-effect logic: \`PATCH /tickets/5 { "status": "closed" }\`.
3. **Custom method suffix** as a pragmatic escape hatch, used by Google APIs: \`POST /orders/42:cancel\`. It is explicit and grep-able, but not a standard.

Prefer (1) when the action has its own data, lifecycle or audit trail (who cancelled, when, why).`,
    },
    {
      title: "Singletons, \"me\" and bulk operations",
      body: `**Singleton resources** exist exactly once in their context: \`/users/7/settings\`, \`/me\` (the caller), \`/me/notifications\`. They have no collection and typically support \`GET\`, \`PUT\`/\`PATCH\` but not \`POST\` or \`DELETE\`.

**Bulk operations** can be modelled as a resource too: \`POST /order-imports\` with many orders in the body returns a job you can poll, and \`POST /orders/batch\` for small synchronous batches. Be explicit about partial failure (each item gets its own status) instead of pretending a mixed result is a simple 200.`,
    },
  ],

  syntax: {
    body: "URI templates (RFC 6570) document the resource model. Express 5 and NestJS express the same templates with `:param` placeholders.",
    code: {
      language: "typescript",
      code: `// URI templates
// /customers/{customerId}
// /customers/{customerId}/orders
// /orders/{orderId}
// /orders/{orderId}/items/{itemId}
// /orders/{orderId}/cancellation

// Express 5
router.get("/orders/:orderId", getOrder);
router.post("/orders/:orderId/items", addItem);
router.post("/orders/:orderId/cancellation", cancelOrder);

// NestJS 11
@Controller("orders")
export class OrdersController {
  @Get(":orderId") findOne(@Param("orderId") id: string) { /* ... */ }
  @Post(":orderId/cancellation") cancel(@Param("orderId") id: string) { /* ... */ }
}`,
    },
  },

  examples: [
    {
      id: "route-matcher",
      title: "A tiny route matcher for URI templates",
      level: "basic",
      language: "javascript",
      runnable: true,
      explanation: `Frameworks compile templates like \`/orders/:orderId\` into matchers. This simplified version splits on \`/\`, compares literal segments and captures parameters. Notice that \`/orders/42/items\` does not match \`/orders/:orderId\`: matching is per segment, which is why consistent URI structure matters.`,
      code: `function match(template, path) {
  const t = template.split("/").filter(Boolean);
  const p = path.split("/").filter(Boolean);
  if (t.length !== p.length) return null;
  const params = {};
  for (let i = 0; i < t.length; i++) {
    if (t[i].startsWith(":")) params[t[i].slice(1)] = decodeURIComponent(p[i]);
    else if (t[i] !== p[i]) return null;
  }
  return params;
}

console.log(match("/orders/:orderId", "/orders/42"));
console.log(match("/orders/:orderId/items/:itemId", "/orders/42/items/7"));
console.log(match("/orders/:orderId", "/orders/42/items"));`,
      expectedOutput: `{ orderId: '42' }
{ orderId: '42', itemId: '7' }
null`,
    },
    {
      id: "router-dispatch",
      title: "Dispatching method + path to handlers, with 404 and 405",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      explanation: `A router finds the resource first (path), then the operation (method). If the path matches but the method does not, the correct answer is **405 Method Not Allowed** with an \`Allow\` header listing supported methods, not 404. This is how Express-style routers behave when you add a fallback.`,
      code: `const routes = [
  ["GET", "/orders", () => ({ status: 200, body: "list" })],
  ["POST", "/orders", () => ({ status: 201, body: "created" })],
  ["GET", "/orders/:id", (p) => ({ status: 200, body: "order " + p.id })],
  ["DELETE", "/orders/:id", (p) => ({ status: 204 })],
];

function match(template, path) {
  const t = template.split("/").filter(Boolean), s = path.split("/").filter(Boolean);
  if (t.length !== s.length) return null;
  const params = {};
  for (let i = 0; i < t.length; i++) {
    if (t[i][0] === ":") params[t[i].slice(1)] = s[i];
    else if (t[i] !== s[i]) return null;
  }
  return params;
}

function dispatch(method, path) {
  const allowed = [];
  for (const [m, tpl, handler] of routes) {
    const params = match(tpl, path);
    if (!params) continue;
    if (m === method) return handler(params);
    allowed.push(m);
  }
  if (allowed.length) return { status: 405, headers: { Allow: allowed.join(", ") } };
  return { status: 404 };
}

console.log(dispatch("GET", "/orders/42"));
console.log(dispatch("PUT", "/orders/42"));
console.log(dispatch("GET", "/invoices/1"));`,
      expectedOutput: `{ status: 200, body: 'order 42' }
{ status: 405, headers: { Allow: 'GET, DELETE' } }
{ status: 404 }`,
    },
    {
      id: "action-as-resource",
      title: "Reifying \"cancel\" as a cancellation resource",
      level: "advanced",
      language: "javascript",
      runnable: true,
      explanation: `Instead of \`POST /cancelOrder\`, the client creates a **cancellation** for the order. The cancellation has its own data (reason, time, actor), can be fetched later, and creating a second one is a clear conflict (409) rather than a confusing silent success.`,
      code: `const orders = { 42: { id: 42, status: "pending" } };
const cancellations = {};

function createCancellation(orderId, body, actor) {
  const order = orders[orderId];
  if (!order) return { status: 404 };
  if (cancellations[orderId]) return { status: 409, body: { detail: "Order already cancelled" } };
  if (order.status !== "pending") return { status: 409, body: { detail: "Only pending orders can be cancelled" } };
  const c = { orderId, reason: body.reason, by: actor, at: "2026-01-15T10:00:00Z" };
  cancellations[orderId] = c;
  order.status = "cancelled";
  return { status: 201, headers: { Location: "/orders/" + orderId + "/cancellation" }, body: c };
}

const first = createCancellation(42, { reason: "duplicate" }, "usr_ada");
console.log(first.status, first.headers.Location, first.body.reason);
console.log(createCancellation(42, { reason: "again" }, "usr_ada"));
console.log(orders[42].status);`,
      expectedOutput: `201 /orders/42/cancellation duplicate
{ status: 409, body: { detail: 'Order already cancelled' } }
cancelled`,
    },
    {
      id: "nest-resource-model",
      title: "Real world: an order resource model in NestJS 11",
      level: "real-world",
      language: "typescript",
      explanation: `The controller mirrors the resource model: the collection and items on \`/orders\`, a nested collection for line items, and the cancellation sub-resource. A separate \`CustomersOrdersController\` exposes the scoped list \`/customers/:customerId/orders\` while each order keeps one canonical URI.`,
      code: `import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from "@nestjs/common";

@Controller("orders")
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get() list(@Query() query: ListOrdersQuery) { return this.orders.list(query); }
  @Post() create(@Body() dto: CreateOrderDto) { return this.orders.create(dto); }
  @Get(":orderId") findOne(@Param("orderId") id: string) { return this.orders.findOne(id); }
  @Patch(":orderId") update(@Param("orderId") id: string, @Body() dto: UpdateOrderDto) { return this.orders.update(id, dto); }
  @Delete(":orderId") @HttpCode(204) remove(@Param("orderId") id: string) { return this.orders.remove(id); }

  @Get(":orderId/items") items(@Param("orderId") id: string) { return this.orders.items(id); }
  @Post(":orderId/items") addItem(@Param("orderId") id: string, @Body() dto: AddItemDto) { return this.orders.addItem(id, dto); }
  @Post(":orderId/cancellation") cancel(@Param("orderId") id: string, @Body() dto: CancelDto) { return this.orders.cancel(id, dto); }
}

@Controller("customers/:customerId/orders")
export class CustomerOrdersController {
  constructor(private readonly orders: OrdersService) {}
  @Get() list(@Param("customerId") customerId: string) { return this.orders.list({ customerId }); }
}`,
    },
  ],

  internals: `Routers turn URI templates into data structures at startup. Express 5 compiles each path with \`path-to-regexp\` v8 into a regular expression and tests routes **in registration order**, so a route like \`/orders/export\` must be registered before \`/orders/:id\` or the parameter route will capture \`"export"\` as an id. (Express 5 also changed the syntax: optional segments are written \`{/:format}\` and wildcards must be named, \`/*splat\`.) Fastify, which NestJS can use instead, builds a **radix tree** (find-my-way) where static segments always win over parameters regardless of order, and lookup cost depends on path length rather than the number of routes.

Before matching, the path is percent-decoded segment by segment: \`/files/a%2Fb\` is one segment whose value is \`a/b\`. This is why ids should be URL-safe (letters, digits, \`-\`, \`_\`) so they never need encoding, and why you must never build file system paths or SQL directly from path parameters.`,

  mistakes: [
    {
      title: "Verbs in URIs for CRUD operations",
      explanation: `The method already carries the verb. Verb-style URIs multiply endpoints, hide semantics from caches and make the API inconsistent (\`/getUser\` but \`/fetchOrders\`).`,
      wrong: {
        language: "text",
        code: `POST /createOrder
GET  /getOrder?id=42
POST /deleteOrder?id=42`,
      },
      right: {
        language: "text",
        code: `POST   /orders
GET    /orders/42
DELETE /orders/42`,
      },
    },
    {
      title: "Mirroring database tables one-to-one",
      explanation: `Exposing \`/order_line_item_tax_rows\` because that is a table couples clients to your schema. Resources should match how consumers think about the domain; one resource may combine several tables, and one table may back several resources.`,
    },
    {
      title: "Registering a parameter route before a static one",
      explanation: `In Express, routes are tested in order. A static path registered after a parameter path at the same depth is unreachable.`,
      wrong: {
        language: "javascript",
        code: `app.get("/orders/:id", getOrder);
app.get("/orders/export", exportOrders); // never reached: "export" is taken as :id`,
      },
      right: {
        language: "javascript",
        code: `app.get("/orders/export", exportOrders);
app.get("/orders/:id", getOrder);
// or better: model it as a resource, POST /order-exports`,
      },
    },
    {
      title: "Using mutable or guessable values as ids",
      explanation: `\`/users/ada@example.com\` breaks when the email changes and leaks personal data into logs and caches. Sequential integers make enumeration trivial. Use stable, opaque ids and keep secondary lookups in the query string.`,
    },
  ],

  bestPractices: [
    "Use plural nouns for collections, lowercase hyphenated segments, and the HTTP method as the verb.",
    "Give every resource one canonical URI; use nesting (at most one level) only for scoped lists and creation.",
    "Use stable, opaque, non-sequential identifiers; prefixed ids (`ord_...`) aid debugging.",
    "Model non-CRUD actions as resources (cancellations, exports, password resets) so they have data and history.",
    "Write the resource model and URI templates down (in OpenAPI) and review them before implementing handlers.",
  ],

  interview: [
    {
      question: "How would you design an endpoint to cancel an order?",
      answer: `Model the cancellation as a resource: \`POST /orders/{id}/cancellation\` with a body like \`{ "reason": "..." }\`, returning \`201 Created\` with a \`Location\`. This keeps verbs out of URIs, gives the action its own data (reason, actor, timestamp) and history, allows \`GET\` later, and lets the server return \`409 Conflict\` if the order is not cancellable. If cancellation were a trivial field change, \`PATCH /orders/{id}\` with \`{ "status": "cancelled" }\` is acceptable but hides intent and side effects.`,
      level: "intermediate",
    },
    {
      question: "When should you nest resources in the URI and when should you not?",
      answer: `Nest when the child is scoped by the parent: its id is only unique within the parent, or the listing is naturally "children of X" (\`/repos/{owner}/{repo}/issues\`, \`/orders/{id}/items\`). Avoid nesting beyond one level, and give globally identifiable resources a top-level canonical URI so clients do not need to know the whole parent chain to address them.`,
      level: "beginner",
    },
    {
      question: "Why should resource ids be opaque, and does a UUID make an endpoint secure?",
      answer: `Opaque ids let the server change id generation and storage without breaking clients, and non-sequential ids make enumeration harder. But an unguessable id is **not** access control: ids leak through logs, referrers and shared links. Every request must still check that the caller may access that specific object (object-level authorization).`,
      level: "advanced",
    },
  ],

  exercises: [
    {
      id: "normalize-uri",
      kind: "code",
      language: "javascript",
      title: "Lint resource paths against the naming rules",
      difficulty: "medium",
      prompt: `Write \`lintPath(path)\` that returns an array of rule violations (strings) for a URI path template. Check, in this order, and include each violated rule once:

- \`"trailing-slash"\`: path longer than \`/\` ends with \`/\`.
- \`"uppercase"\`: any uppercase letter in a literal (non-\`:param\`) segment.
- \`"underscore"\`: any \`_\` in a literal segment.
- \`"verb"\`: any literal segment that starts with one of \`get\`, \`create\`, \`update\`, \`delete\`, \`fetch\` (case-insensitive).
- \`"extension"\`: the last literal segment contains a \`.\`.

A valid path returns \`[]\`.`,
      requirements: ["Ignore `:param` segments for all segment rules", "Return violations in the listed order without duplicates"],
      hints: [
        "Split on `/`, drop empty segments, and filter out segments starting with `:`.",
        "Use `segments.some(...)` for each rule, then push the rule name if it is true.",
      ],
      starter: `function lintPath(path) {
  const problems = [];
  return problems;
}`,
      solution: `function lintPath(path) {
  const problems = [];
  const literals = path.split("/").filter((s) => s && !s.startsWith(":"));
  if (path.length > 1 && path.endsWith("/")) problems.push("trailing-slash");
  if (literals.some((s) => /[A-Z]/.test(s))) problems.push("uppercase");
  if (literals.some((s) => s.includes("_"))) problems.push("underscore");
  if (literals.some((s) => /^(get|create|update|delete|fetch)/i.test(s))) problems.push("verb");
  const last = literals[literals.length - 1];
  if (last && last.includes(".")) problems.push("extension");
  return problems;
}`,
      tests: [
        { description: "good path", call: `lintPath("/orders/:orderId/items")`, expected: [] },
        { description: "verb and uppercase", call: `lintPath("/getOrders/:id")`, expected: ["uppercase", "verb"] },
        { description: "underscore, extension and trailing slash", call: `lintPath("/shipping_addresses.json/")`, expected: ["trailing-slash", "underscore", "extension"] },
        { description: "params are ignored", call: `lintPath("/users/:User_Id")`, expected: [], hidden: true },
      ],
      explanation: `Automated linting (Spectral rules on an OpenAPI document do this in real projects) keeps a large API consistent. Rules apply to literal segments only, because parameter names never appear in real URLs.`,
    },
    {
      id: "model-library",
      kind: "self-check",
      language: "text",
      title: "Model a library lending API",
      difficulty: "medium",
      prompt: `Design the resources and URI templates for a library system: members, books (titles), physical copies of books, loans (a member borrows a copy), returns, and reservations (a member reserves a title when no copy is free). Also design "renew a loan" and "list the current member's loans". List each operation as \`METHOD /path\` with a one-line purpose.`,
      requirements: ["Collections and items for each top-level noun", "At most one level of nesting", "Non-CRUD actions modelled as resources", "A singleton for the current member"],
      hints: [
        "Distinguish a *book* (title, ISBN) from a *copy* (a physical item with a barcode).",
        "A return or renewal can be a sub-resource of the loan; \"my loans\" fits under `/me`.",
      ],
      checklist: [
        "Books and copies are separate resources (`/books/{bookId}/copies` for listing, `/copies/{copyId}` canonical)",
        "Borrowing is `POST /loans` with member and copy ids, not `POST /borrowBook`",
        "Returning and renewing are resources such as `POST /loans/{loanId}/return` and `POST /loans/{loanId}/renewals`",
        "Reservations are a collection (`POST /reservations`, `DELETE /reservations/{id}` to cancel)",
        "There is a `/me/loans` (or `/members/{id}/loans`) listing, with no nesting deeper than one level",
      ],
      solution: `GET    /books                         search/list titles (?author=&isbn=)
GET    /books/{bookId}                one title
GET    /books/{bookId}/copies         physical copies of a title (with availability)
GET    /copies/{copyId}               canonical URI of a copy
POST   /members                       register a member
GET    /members/{memberId}            one member
GET    /me                            the authenticated member (singleton)
GET    /me/loans                      current member's loans (?status=active)
POST   /loans                         borrow { memberId, copyId } -> 201, Location: /loans/{loanId}
GET    /loans/{loanId}                one loan (due date, links to renew/return)
POST   /loans/{loanId}/renewals       renew -> 201 (409 if reserved by someone else or limit reached)
PUT    /loans/{loanId}/return         record the return (idempotent singleton sub-resource)
POST   /reservations                  reserve { memberId, bookId } -> 201
GET    /reservations/{reservationId}  reservation status / queue position
DELETE /reservations/{reservationId}  cancel a reservation`,
      explanation: `The model separates the abstract title from physical copies, turns borrowing into the creation of a loan, and makes renewals and returns explicit resources with their own rules and history. Using \`PUT\` for the return makes repeating it safe, since there is exactly one return per loan.`,
    },
  ],

  quiz: [
    {
      id: "best-uri",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which URI best identifies a single customer?",
      options: ["`/getCustomer?id=7`", "`/customer/7`", "`/customers/7`", "`/Customers/7.json`"],
      answer: 2,
      optionNotes: ["Verb in the URI; the method should carry the verb.", "Convention is plural collection names.", null, "Avoid uppercase and file extensions; use `Accept` for format."],
      explanation: "Plural collection name plus a stable id: `/customers/7`.",
    },
    {
      id: "route-order",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Requests to `GET /orders/export` return \"Order not found\". Why?",
      code: {
        language: "javascript",
        code: `app.get("/orders/:id", getOrder);
app.get("/orders/export", exportOrders);`,
      },
      options: ["Express does not support static routes", "`/orders/:id` is registered first and matches with id = \"export\"", "The path needs a trailing slash", "Exports must use POST"],
      answer: 1,
      explanation: "Express tests routes in registration order. Register the static route first, or model the export as its own resource.",
    },
    {
      id: "405-vs-404",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`/orders/42` exists and supports GET and DELETE. A client sends `PUT /orders/42`. What should the server return?",
      options: ["404 Not Found", "405 Method Not Allowed with `Allow: GET, DELETE`", "400 Bad Request", "200 OK and ignore the body"],
      answer: 1,
      explanation: "The resource exists but does not support the method. RFC 9110 requires an `Allow` header with 405.",
    },
    {
      id: "nest-depth",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`/customers/7/orders/42/items/3/discounts/1` is a recommended way to address a discount.",
      answer: false,
      explanation: "Deep nesting couples clients to the whole relationship chain. Give resources canonical top-level URIs and nest at most one level for scoped lists.",
    },
    {
      id: "non-crud",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which are reasonable ways to model \"send a password reset email\"?",
      options: ["`POST /password-resets` with `{ \"email\": \"...\" }`", "`GET /users/7/resetPassword`", "`POST /users/7/sendResetEmail`", "`POST /users/7:resetPassword` (custom method style)"],
      answers: [0, 3],
      optionNotes: [null, "GET must be safe; this has a side effect.", "Verb-style RPC path, inconsistent with resource naming.", null],
      explanation: "Reifying the action as a resource is the REST answer; the `:customMethod` suffix (Google API style) is an accepted pragmatic alternative.",
    },
  ],

  recap: [
    "Resources are named domain concepts; collections (`/orders`), items (`/orders/42`), sub-resources and singletons (`/me`).",
    "Plural nouns, lowercase hyphenated segments, no verbs, no extensions; the method is the verb.",
    "One canonical URI per resource; nest at most one level for scoped lists and creation.",
    "Use stable, opaque, non-sequential ids, but still authorize every object access.",
    "Model non-CRUD actions as resources (cancellations, exports, resets) or, pragmatically, `:customMethod` suffixes.",
  ],

  flashcards: [
    { id: "fc-resource", kind: "definition", front: "Resource", back: "Any named concept addressable by a URI and manipulated through representations (order, user, cancellation, search)." },
    { id: "fc-subresource", kind: "concept", front: "When to nest a sub-resource", back: "When the child is scoped by or only meaningful within the parent; keep to one level and provide a canonical URI for globally unique children." },
    { id: "fc-reify", kind: "concept", front: "How to model a non-CRUD action RESTfully", back: "Turn the verb into a noun resource: POST /orders/42/cancellation, POST /password-resets, POST /reports." },
    { id: "fc-405", kind: "syntax", front: "Path exists, method unsupported", back: "405 Method Not Allowed with an Allow header listing supported methods." },
    { id: "fc-route-order", kind: "mistake", front: "Express route order pitfall", back: "Routes match in registration order; `/orders/:id` before `/orders/export` swallows \"export\" as an id." },
  ],

  references: [
    { label: "RFC 3986: URI Generic Syntax", url: "https://www.rfc-editor.org/rfc/rfc3986" },
    { label: "RFC 6570: URI Template", url: "https://www.rfc-editor.org/rfc/rfc6570" },
    { label: "Google API Design Guide: Resource-oriented design", url: "https://cloud.google.com/apis/design/resources" },
    { label: "Express 5 routing guide", url: "https://expressjs.com/en/guide/routing.html" },
    { label: "NestJS controllers", url: "https://docs.nestjs.com/controllers" },
  ],
};

export default resourceModelling;
