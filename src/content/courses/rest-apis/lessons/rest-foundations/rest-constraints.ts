import type { Lesson } from "@/types/content";

const restConstraints: Lesson = {
  slug: "rest-constraints",
  title: "What REST Is: The Architectural Constraints",
  level: "beginner",
  minutes: 35,
  summary: "REST as an architectural style defined by six constraints, what each constraint buys you in production, and how the Richardson Maturity Model grades real APIs.",
  objectives: [
    "Define REST as an architectural style rather than a protocol or a library",
    "Name the six REST constraints and the property each one provides",
    "Explain statelessness and why it makes horizontal scaling and caching possible",
    "Place an API on the Richardson Maturity Model and explain what hypermedia (HATEOAS) adds",
  ],
  keyConcepts: ["Architectural style", "Client-server", "Statelessness", "Cacheability", "Uniform interface", "Layered system", "Code on demand", "HATEOAS", "Richardson Maturity Model"],

  what: `**REST** (Representational State Transfer) is an **architectural style** for distributed hypermedia systems, described by Roy Fielding in his 2000 doctoral dissertation. It is not a protocol, a standard or a framework: it is a set of **constraints** which, when applied together, give a system properties such as scalability, simplicity and evolvability. The Web itself is the reference implementation.

A **REST API** (or "RESTful API") is an HTTP API that follows these constraints: clients manipulate **resources** (orders, users, invoices) identified by **URIs**, by exchanging **representations** of them (usually JSON) using the standard HTTP methods, with all information needed to process a request contained in the request itself.

In everyday industry usage "REST API" often just means "JSON over HTTP with sensible URLs". This course teaches the full idea and is explicit about which parts the industry actually applies.`,

  why: `Before REST became the default, many services used RPC-style protocols such as SOAP, where every operation was a custom verb sent to a single endpoint. Each API had to be learned from scratch, intermediaries could not cache anything, and changing a server often broke every client.

REST solves these problems by reusing what HTTP already standardises: methods with agreed meanings (GET is safe, PUT is idempotent), status codes every tool understands, caching headers that CDNs and browsers honour, and URLs that can be logged, bookmarked and secured. The result is an API that generic tooling (proxies, gateways, caches, monitoring, SDK generators) can work with without knowing your business domain, and that thousands of independent clients can use without coordination.`,

  how: `Fielding derives REST by starting from a system with no constraints and adding them one at a time:

1. **Client-server**: separate the user interface from data storage so each side evolves independently.
2. **Stateless**: each request contains everything needed to understand it; the server keeps no session state between requests.
3. **Cacheable**: responses label themselves as cacheable or not, so clients and intermediaries can reuse them.
4. **Uniform interface**: one generic interface for all resources (identification by URI, manipulation through representations, self-descriptive messages, hypermedia as the engine of application state).
5. **Layered system**: a client cannot tell whether it talks to the origin server or to a proxy, load balancer, gateway or CDN.
6. **Code on demand** (optional): servers may send executable code, such as JavaScript, to extend the client.

Each constraint trades something away (for example, statelessness repeats authentication data in every request) in exchange for a system-wide property (any server instance can handle any request).`,

  subtopics: [
    {
      title: "Client-server and layered system",
      body: `**Client-server** separates concerns: the client owns presentation and user state, the server owns data and business rules. A mobile app, a web SPA and a partner integration can all use the same API, and the server team can change the database without shipping a new app.

**Layered system** means each component only sees the layer it talks to. Between a phone and your Node.js process there may be a CDN, a WAF, an API gateway, a load balancer and a sidecar proxy. Because HTTP messages are self-descriptive, each layer can do its job (TLS termination, caching, rate limiting, routing) without knowing your application. The cost is extra latency per hop, which caching usually more than recovers.`,
    },
    {
      title: "Statelessness",
      body: `"Stateless" means **no client session state is stored on the server between requests**. Every request carries its own credentials (for example an \`Authorization\` header), its own context (which page, which filters) and its own target resource.

It does *not* mean the server has no data: orders and users live in the database; that is **resource state**, and it is fine. What is forbidden is **application/session state** like "this connection is on step 3 of the checkout wizard" kept in server memory.

Benefits: any instance behind a load balancer can serve any request (horizontal scaling without sticky sessions), a crashed instance loses nothing, and each request can be understood, logged and replayed in isolation. Cost: requests are larger and repeated context must be re-validated each time.`,
      code: {
        language: "text",
        code: `Stateful (breaks REST):           Stateless (REST):
POST /checkout/next               POST /orders/42/payments
Cookie: sid=abc  (server memory   Authorization: Bearer eyJ...
  knows "step 2, cart 42")        { "method": "card", "amount": 4999 }`,
      },
    },
    {
      title: "Cacheability",
      body: `Every response must, implicitly or explicitly, say whether it can be cached and for how long. HTTP provides this with \`Cache-Control\`, \`ETag\` and related headers (covered in depth in the *Caching and Collections* module).

Cacheability is the reason REST scales on the Web: a CDN can answer millions of \`GET /products/123\` requests without reaching your servers. It is also why the **safe** methods matter: caches can only store responses to requests that do not change anything.`,
    },
    {
      title: "Uniform interface",
      body: `The central constraint, made of four sub-constraints:

- **Identification of resources**: every resource has a stable identifier, a URI such as \`/orders/42\`.
- **Manipulation through representations**: clients never touch the resource directly; they send and receive representations (JSON, CSV, a PDF) and the server applies changes.
- **Self-descriptive messages**: each message says how to process it: the method (\`PUT\`), the media type (\`Content-Type: application/json\`), cache rules and status code.
- **Hypermedia as the engine of application state (HATEOAS)**: responses contain links to related resources and to the actions currently allowed, so clients follow links instead of hard-coding URL templates.

Because the interface is the same for every resource, a developer who has used one REST API already knows most of the next one.`,
    },
    {
      title: "Code on demand (optional)",
      body: `The only optional constraint: a server may send code for the client to execute, which is exactly what happens when a browser downloads JavaScript. It reduces the features clients must pre-implement but reduces visibility (intermediaries cannot reason about code). JSON APIs essentially never use it, so you can treat it as a historical footnote when designing service APIs.`,
    },
    {
      title: "Richardson Maturity Model and HATEOAS",
      body: `Leonard Richardson's model grades HTTP APIs in four levels:

| Level | Name | Example |
|---|---|---|
| 0 | One URI, one method (RPC tunnel) | \`POST /api\` with \`{ "action": "getOrder", "id": 42 }\` |
| 1 | Resources | \`POST /orders/42\` with \`{ "action": "get" }\` |
| 2 | HTTP verbs and status codes | \`GET /orders/42\` → 200, \`DELETE /orders/42\` → 204 |
| 3 | Hypermedia controls | Response includes \`"links": { "cancel": { "href": "/orders/42/cancellation", "method": "POST" } }\` |

Most successful public APIs (Stripe, GitHub, Twilio) sit at **level 2**, sometimes with a few links (GitHub returns \`url\` fields and \`Link\` pagination headers). Fielding himself argues an API is only REST at level 3. Practically, aim for solid level 2 and add links where they remove client logic: pagination, related resources and state-dependent actions.`,
    },
  ],

  syntax: {
    body: "The same \"get an order\" operation at each Richardson level. Only level 2 and 3 use HTTP as an application protocol rather than as a transport.",
    code: {
      language: "text",
      code: `# Level 0: RPC tunnel, everything is POST to one endpoint
POST /api            { "method": "getOrder", "params": { "id": 42 } }

# Level 1: resources, but still one verb
POST /orders/42      { "action": "get" }

# Level 2: resources + HTTP methods + status codes
GET  /orders/42      -> 200 OK  { "id": 42, "status": "paid" }

# Level 3: level 2 + hypermedia links describing what can happen next
GET  /orders/42      -> 200 OK
{
  "id": 42,
  "status": "paid",
  "_links": {
    "self":   { "href": "/orders/42" },
    "refund": { "href": "/orders/42/refunds", "method": "POST" }
  }
}`,
    },
  },

  examples: [
    {
      id: "stateless-handler",
      title: "A stateless handler: everything comes from the request",
      level: "basic",
      language: "javascript",
      runnable: true,
      explanation: `The handler is a pure function of the request plus the resource store. It does not remember anything between calls, so two different "server instances" (two calls) give the same answer. Notice the token is checked on **every** request: that repeated cost is the price of statelessness.`,
      code: `const orders = { 42: { id: 42, owner: "ada", status: "paid" } };
const tokens = { "tok-ada": "ada", "tok-bob": "bob" };

function handle(req) {
  const user = tokens[req.headers.authorization?.replace("Bearer ", "")];
  if (!user) return { status: 401 };
  const id = Number(req.path.split("/")[2]);
  const order = orders[id];
  if (!order || order.owner !== user) return { status: 404 };
  return { status: 200, body: order };
}

// Instance A and instance B are interchangeable: no session lookup needed.
const req = { method: "GET", path: "/orders/42", headers: { authorization: "Bearer tok-ada" } };
console.log(handle(req).status, handle(req).body.status);
console.log(handle({ ...req, headers: {} }).status);
console.log(handle({ ...req, headers: { authorization: "Bearer tok-bob" } }).status);`,
      expectedOutput: `200 paid
401
404`,
    },
    {
      id: "rpc-vs-rest",
      title: "Level 0 vs level 2: what intermediaries can see",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      explanation: `A generic cache (standing in for a CDN or browser cache) only stores responses to \`GET\` requests, keyed by URL. With an RPC-style API every call is \`POST /api\`, so nothing is cacheable and every request hits the origin. The REST version is identical in business logic but gives the cache what it needs.`,
      code: `function makeCache(origin) {
  const store = new Map();
  let originHits = 0;
  return {
    send(req) {
      const key = req.method + " " + req.url;
      if (req.method === "GET" && store.has(key)) return store.get(key);
      originHits++;
      const res = origin(req);
      if (req.method === "GET") store.set(key, res);
      return res;
    },
    get hits() { return originHits; },
  };
}

const rpcOrigin = (req) => ({ status: 200, body: { id: req.body.params.id } });
const restOrigin = (req) => ({ status: 200, body: { id: Number(req.url.split("/")[2]) } });

const rpc = makeCache(rpcOrigin);
const rest = makeCache(restOrigin);
for (let i = 0; i < 3; i++) {
  rpc.send({ method: "POST", url: "/api", body: { method: "getOrder", params: { id: 7 } } });
  rest.send({ method: "GET", url: "/orders/7" });
}
console.log("RPC origin hits:", rpc.hits);
console.log("REST origin hits:", rest.hits);`,
      expectedOutput: `RPC origin hits: 3
REST origin hits: 1`,
    },
    {
      id: "hateoas-links",
      title: "Hypermedia: links depend on resource state",
      level: "advanced",
      language: "javascript",
      runnable: true,
      explanation: `At level 3 the server tells the client which transitions are allowed **right now**. A client renders a "Cancel" button only if a \`cancel\` link exists, so the business rule ("only pending orders can be cancelled") lives in one place: the server. When the rule changes, clients keep working.`,
      code: `function withLinks(order) {
  const self = "/orders/" + order.id;
  const links = { self: { href: self } };
  if (order.status === "pending") {
    links.pay = { href: self + "/payments", method: "POST" };
    links.cancel = { href: self + "/cancellation", method: "POST" };
  }
  if (order.status === "paid") {
    links.refund = { href: self + "/refunds", method: "POST" };
  }
  return { ...order, _links: links };
}

console.log(Object.keys(withLinks({ id: 1, status: "pending" })._links));
console.log(Object.keys(withLinks({ id: 2, status: "paid" })._links));
console.log(Object.keys(withLinks({ id: 3, status: "cancelled" })._links));`,
      expectedOutput: `[ 'self', 'pay', 'cancel' ]
[ 'self', 'refund' ]
[ 'self' ]`,
    },
    {
      id: "express-stateless",
      title: "Real world: a stateless Express 5 route behind a load balancer",
      level: "real-world",
      language: "typescript",
      explanation: `In production the same principles appear in an Express 5 app: authentication is re-derived from the token on every request (no in-memory session map), data comes from a shared database, and the response says whether it can be cached. Any replica can serve any request. In Express 5 a rejected promise from an async handler is forwarded to the error middleware automatically.`,
      code: `import express from "express";
import { verifyAccessToken } from "./auth.js"; // validates a JWT, no server-side session
import { db } from "./db.js";                   // shared PostgreSQL pool

const app = express();

app.get("/orders/:id", async (req, res) => {
  const user = await verifyAccessToken(req.get("authorization")); // every request
  const order = await db.orders.findForOwner(req.params.id, user.id);
  if (!order) return res.status(404).end();

  res.set("Cache-Control", "private, max-age=0, must-revalidate");
  res.json({ ...order, _links: { self: { href: \`/orders/\${order.id}\` } } });
});

app.listen(3000);`,
    },
  ],

  internals: `Fielding's dissertation evaluates each constraint by the **architectural properties** it induces: performance, scalability, simplicity, modifiability, visibility, portability and reliability. For example, statelessness improves *visibility* (a monitor can understand a request by looking at it alone), *reliability* (easier recovery from partial failures) and *scalability* (no state to share between servers), at the cost of *network performance* (repeated data).

The uniform interface is what lets HTTP intermediaries exist at all. A reverse proxy like NGINX or a CDN knows from RFC 9110 that GET is safe, which responses are cacheable (RFC 9111) and what a \`Location\` or \`Vary\` header means. It never needs your business logic. That generality is why one gateway product can protect thousands of different APIs, and why breaking HTTP semantics (for example, a GET that deletes data) is dangerous: prefetchers, crawlers and caches will act on the advertised semantics.`,

  mistakes: [
    {
      title: "Storing session state in server memory",
      explanation: `Keeping per-user workflow state in a process-local \`Map\` works on one instance and fails as soon as a load balancer sends the next request elsewhere, or the pod restarts. Put the state in the request (token, query parameters) or turn it into a real resource stored in the database (for example \`/carts/123\`).`,
      wrong: {
        language: "javascript",
        code: `const wizardStep = new Map(); // lives in ONE process
app.post("/checkout/next", (req, res) => {
  const step = (wizardStep.get(req.cookies.sid) ?? 0) + 1;
  wizardStep.set(req.cookies.sid, step);
  res.json({ step });
});`,
      },
      right: {
        language: "javascript",
        code: `// The checkout is a resource with persisted state
app.patch("/checkouts/:id", async (req, res) => {
  const checkout = await db.checkouts.update(req.params.id, req.body);
  res.json(checkout);
});`,
      },
    },
    {
      title: "Calling any JSON-over-HTTP API \"REST\"",
      explanation: `An API that sends \`POST /api/getUser\` and always returns \`200\` with \`{ "error": ... }\` in the body is RPC over HTTP. That is a valid design choice (gRPC and JSON-RPC are fine tools), but it loses caching, standard error handling and tool support. Be honest about which style you use, and if you claim REST, use methods and status codes properly.`,
    },
    {
      title: "Treating HATEOAS as all-or-nothing",
      explanation: `Teams sometimes skip links entirely because "full hypermedia is too hard". Links are useful incrementally: a \`next\` link for pagination and state-dependent action links already remove fragile URL-building and duplicated business rules from clients.`,
    },
  ],

  bestPractices: [
    "Keep servers stateless: authenticate every request from its credentials and persist workflow state as resources.",
    "Use HTTP as an application protocol (level 2 minimum): resource URIs, correct methods and meaningful status codes.",
    "Make cacheability explicit on every response, even if the answer is `Cache-Control: no-store`.",
    "Add hypermedia links where they remove client logic: pagination, related resources and actions that depend on state.",
    "Design so that intermediaries (CDN, gateway, proxy) can help you: never hide semantics inside a POST body.",
  ],

  interview: [
    {
      question: "What does \"stateless\" mean in REST, given that the server obviously stores data?",
      answer: `It refers to **session (application) state**, not **resource state**. The server may persist orders and users in a database. It must not rely on remembered context from previous requests (such as "this client is on page 3" in process memory). Each request is self-contained: credentials, parameters and target URI. This lets any instance handle any request and makes horizontal scaling, failover and caching straightforward.`,
      level: "beginner",
    },
    {
      question: "Explain the Richardson Maturity Model. Where do most production APIs sit?",
      answer: `Level 0 tunnels RPC through one URI, level 1 introduces resources, level 2 adds proper HTTP methods and status codes, and level 3 adds hypermedia controls (links describing next possible actions). Most production APIs are level 2, sometimes with selective links for pagination and related resources. Fielding considers only level 3 to be REST, but level 2 already gets caching, tooling and predictable semantics.`,
      level: "intermediate",
    },
    {
      question: "Which REST constraint makes CDNs and API gateways possible, and why?",
      answer: `Primarily the **uniform interface** combined with the **layered system** and **cacheable** constraints. Because messages are self-descriptive (standard methods, headers, status codes), an intermediary can cache, route, compress or rate limit traffic without understanding the application. Layering means the client does not know or care that the intermediary exists.`,
      level: "advanced",
    },
  ],

  exercises: [
    {
      id: "order-links",
      kind: "code",
      language: "javascript",
      title: "Generate state-dependent hypermedia links",
      difficulty: "easy",
      prompt: `Write \`orderLinks(order)\` that returns an object of links for an order \`{ id, status }\`:

- Always include \`self\`: \`{ href: "/orders/<id>" }\`.
- \`status === "pending"\`: also \`pay\` → \`{ href: "/orders/<id>/payments", method: "POST" }\` and \`cancel\` → \`{ href: "/orders/<id>/cancellation", method: "POST" }\`.
- \`status === "shipped"\`: also \`track\` → \`{ href: "/orders/<id>/shipment" }\`.
- Any other status: only \`self\`.`,
      requirements: ["Return a plain object keyed by relation name", "Only include links valid for the current status", "`self` is always present"],
      hints: [
        "Start with `{ self: ... }` and add properties conditionally.",
        "Build the base path once: `const base = \"/orders/\" + order.id;` then append suffixes.",
      ],
      starter: `function orderLinks(order) {
  // return { self: { href: ... }, ... }
  return {};
}`,
      solution: `function orderLinks(order) {
  const base = "/orders/" + order.id;
  const links = { self: { href: base } };
  if (order.status === "pending") {
    links.pay = { href: base + "/payments", method: "POST" };
    links.cancel = { href: base + "/cancellation", method: "POST" };
  } else if (order.status === "shipped") {
    links.track = { href: base + "/shipment" };
  }
  return links;
}`,
      tests: [
        { description: "pending order", call: `orderLinks({ id: 5, status: "pending" })`, expected: { self: { href: "/orders/5" }, pay: { href: "/orders/5/payments", method: "POST" }, cancel: { href: "/orders/5/cancellation", method: "POST" } } },
        { description: "shipped order", call: `orderLinks({ id: 9, status: "shipped" })`, expected: { self: { href: "/orders/9" }, track: { href: "/orders/9/shipment" } } },
        { description: "delivered order only has self", call: `orderLinks({ id: 3, status: "delivered" })`, expected: { self: { href: "/orders/3" } }, hidden: true },
      ],
      explanation: `The server encodes the state machine once and expresses it as links. Clients check for the presence of a relation (\`if (links.cancel)\`) instead of duplicating the rule "only pending orders can be cancelled".`,
    },
    {
      id: "maturity-level",
      kind: "code",
      language: "javascript",
      title: "Classify requests on the Richardson Maturity Model",
      difficulty: "medium",
      prompt: `Write \`maturityLevel(api)\` that receives a description of an API's sample calls and returns its Richardson level (0 to 3).

\`api\` is \`{ calls: [{ method, path }], hasLinks: boolean }\`.

Rules:
- If every call uses the **same path**, it is level **0**.
- Else, if every call uses **POST**, it is level **1**.
- Else, if \`hasLinks\` is true, it is level **3**; otherwise level **2**.`,
      requirements: ["Return a number 0-3", "Check the rules in the order given"],
      hints: [
        "A `Set` of paths with size 1 means one endpoint.",
        "`calls.every((c) => c.method === \"POST\")` detects a single-verb API.",
      ],
      starter: `function maturityLevel(api) {
  return 2;
}`,
      solution: `function maturityLevel(api) {
  const paths = new Set(api.calls.map((c) => c.path));
  if (paths.size === 1) return 0;
  if (api.calls.every((c) => c.method === "POST")) return 1;
  return api.hasLinks ? 3 : 2;
}`,
      tests: [
        { description: "single endpoint", call: `maturityLevel({ calls: [{ method: "POST", path: "/api" }, { method: "POST", path: "/api" }], hasLinks: false })`, expected: 0 },
        { description: "resources but POST only", call: `maturityLevel({ calls: [{ method: "POST", path: "/orders/1" }, { method: "POST", path: "/users/2" }], hasLinks: false })`, expected: 1 },
        { description: "verbs without links", call: `maturityLevel({ calls: [{ method: "GET", path: "/orders/1" }, { method: "DELETE", path: "/orders/2" }], hasLinks: false })`, expected: 2 },
        { description: "verbs with links", call: `maturityLevel({ calls: [{ method: "GET", path: "/orders/1" }, { method: "POST", path: "/orders" }], hasLinks: true })`, expected: 3, hidden: true },
      ],
      explanation: `Each level builds on the previous one: distinct resources (level 1), then use of the uniform method vocabulary (level 2), then hypermedia (level 3). The order of checks mirrors that progression.`,
    },
  ],

  quiz: [
    {
      id: "rest-is",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is REST?",
      options: ["A protocol that replaced HTTP/1.1", "An architectural style defined by a set of constraints", "A JSON schema standard", "A Node.js framework"],
      answer: 1,
      optionNotes: ["REST uses HTTP; it does not replace it.", null, "REST is format-agnostic; JSON is just the most common representation.", "Express and NestJS can build REST APIs, but REST is not a library."],
      explanation: "Fielding defined REST as an architectural style: a set of constraints that, applied together, induce properties like scalability and evolvability.",
    },
    {
      id: "stateless-violation",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which design violates the stateless constraint?",
      options: [
        "Sending a bearer token in every request",
        "Storing orders in PostgreSQL",
        "Keeping the current page of a user's search in a server-side in-memory map keyed by connection",
        "Passing `?cursor=abc` to fetch the next page",
      ],
      answer: 2,
      explanation: "Remembering per-client context between requests in server memory is session state. Resource data in a database is fine, and cursors in the URL keep the request self-contained.",
    },
    {
      id: "optional-constraint",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which of the six REST constraints is optional? (two or three words)",
      accepted: ["code on demand", "code-on-demand"],
      explanation: "Code on demand (the server sending executable code such as JavaScript) is the only optional constraint.",
    },
    {
      id: "level-2",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "An API with resource URIs, correct HTTP methods and meaningful status codes, but no hypermedia links, is at Richardson level 2.",
      answer: true,
      explanation: "Level 3 requires hypermedia controls. Most production APIs are level 2.",
    },
    {
      id: "uniform-parts",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are sub-constraints of the uniform interface?",
      options: ["Identification of resources", "Self-descriptive messages", "Sticky sessions", "Hypermedia as the engine of application state", "Manipulation through representations"],
      answers: [0, 1, 3, 4],
      optionNotes: [null, null, "Sticky sessions are a workaround for stateful servers, the opposite of REST.", null, null],
      explanation: "The four sub-constraints are resource identification, manipulation through representations, self-descriptive messages and HATEOAS.",
    },
  ],

  recap: [
    "REST is an architectural style: six constraints (client-server, stateless, cacheable, uniform interface, layered, optional code on demand).",
    "Stateless forbids session state in server memory, not data in a database.",
    "The uniform interface and self-descriptive messages let generic intermediaries cache, route and protect traffic.",
    "Richardson levels: 0 RPC tunnel, 1 resources, 2 verbs + status codes, 3 hypermedia. Aim for solid level 2 plus useful links.",
  ],

  flashcards: [
    { id: "fc-rest", kind: "definition", front: "REST", back: "Representational State Transfer: an architectural style (Fielding, 2000) defined by constraints applied to a distributed hypermedia system." },
    { id: "fc-stateless", kind: "concept", front: "Stateless constraint", back: "Each request contains all information needed to process it; no client session state stored on the server between requests." },
    { id: "fc-hateoas", kind: "definition", front: "HATEOAS", back: "Hypermedia as the engine of application state: responses carry links describing related resources and currently allowed actions." },
    { id: "fc-rmm", kind: "concept", front: "Richardson Maturity Model levels", back: "0: one endpoint (RPC). 1: resources. 2: HTTP verbs + status codes. 3: hypermedia controls." },
    { id: "fc-layered", kind: "concept", front: "Layered system", back: "Clients cannot tell if they talk to the origin or an intermediary (CDN, gateway, proxy), so layers can be added transparently." },
  ],

  references: [
    { label: "Fielding dissertation, Chapter 5: REST", url: "https://ics.uci.edu/~fielding/pubs/dissertation/rest_arch_style.htm" },
    { label: "RFC 9110: HTTP Semantics", url: "https://www.rfc-editor.org/rfc/rfc9110" },
    { label: "Martin Fowler: Richardson Maturity Model", url: "https://martinfowler.com/articles/richardsonMaturityModel.html" },
    { label: "MDN: An overview of HTTP", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Overview" },
  ],
};

export default restConstraints;
