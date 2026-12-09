import type { Lesson } from "@/types/content";

const httpMethodsAndIdempotency: Lesson = {
  slug: "http-methods-and-idempotency",
  title: "HTTP Methods: Safety, Idempotency, PUT vs PATCH",
  level: "beginner",
  minutes: 40,
  summary: "Choose the right HTTP method for every operation, understand what safe, idempotent and cacheable really promise, and apply partial updates with JSON Merge Patch or JSON Patch.",
  objectives: [
    "Describe the semantics of GET, HEAD, POST, PUT, PATCH, DELETE and OPTIONS as defined by RFC 9110",
    "Classify methods as safe, idempotent and cacheable and explain what each property lets clients and intermediaries do",
    "Choose between PUT and PATCH, and between JSON Merge Patch (RFC 7396) and JSON Patch (RFC 6902)",
    "Model non-CRUD actions (approve, cancel, send) without breaking method semantics",
  ],
  keyConcepts: ["Safe method", "Idempotent method", "Cacheable method", "PUT replace semantics", "PATCH", "JSON Merge Patch", "JSON Patch", "405 Method Not Allowed", "Allow header"],

  what: `An **HTTP method** (sometimes called a *verb*) is the first token of every request line, such as \`GET /orders/42 HTTP/1.1\`. It tells the server *what the client wants to do* with the resource identified by the URL. The URL names the **thing**; the method names the **action**.

RFC 9110 (HTTP Semantics, 2022) defines the core methods used by REST APIs:

| Method | Meaning | Safe | Idempotent | Cacheable |
|---|---|---|---|---|
| \`GET\` | Transfer a current representation of the resource | Yes | Yes | Yes |
| \`HEAD\` | Same as GET but without the body | Yes | Yes | Yes |
| \`OPTIONS\` | Describe communication options (e.g. allowed methods, CORS preflight) | Yes | Yes | No |
| \`POST\` | Let the resource process the enclosed data (create, run an action) | No | **No** | Only with explicit freshness info (rare) |
| \`PUT\` | Replace the target resource's state with the enclosed representation | No | Yes | No |
| \`DELETE\` | Remove the association between the URL and the resource | No | Yes | No |
| \`PATCH\` | Apply a partial modification (RFC 5789) | No | Not guaranteed | No |

These three properties (**safe**, **idempotent**, **cacheable**) are not style preferences: they are promises that browsers, proxies, CDNs, retry libraries and crawlers rely on.`,

  why: `Clients and infrastructure you do not control make decisions based on the method alone:

- A browser may **prefetch** links and a search crawler follows every \`GET\`. If \`GET /users/7/delete\` deletes a user, a crawler will happily wipe your database.
- HTTP clients, load balancers and service meshes **automatically retry** idempotent requests after a connection reset. If your \`PUT\` actually appends a line item, a retry silently creates duplicates.
- CDNs and browser caches only store responses to cacheable methods. Tunnelling reads through \`POST\` makes your API uncacheable.
- \`fetch\` from another origin triggers a **CORS preflight** for anything other than simple \`GET\`/\`HEAD\`/\`POST\` requests, so method choice affects latency.

Using methods according to their semantics makes your API *predictable*: a developer who has never read your docs already knows that \`DELETE /orders/42\` removes the order and that repeating it is harmless.`,

  how: `**Safe** means the client does not *request* any state change: the request is essentially read-only from the client's point of view. The server may still write logs, metrics or update a "last viewed" counter; what matters is that the client cannot be held responsible for those side effects.

**Idempotent** means that sending the same request **N times has the same intended effect on the server as sending it once**. It is about server *state*, not about the response: the first \`DELETE /orders/42\` may return \`204\` and the second \`404\`, yet both leave the order deleted. All safe methods are idempotent; \`PUT\` and \`DELETE\` are idempotent but not safe.

**Cacheable** means a response may be stored and reused for later requests. GET and HEAD responses are cacheable by default subject to \`Cache-Control\` (module 03 covers caching in depth).

When a request fails mid-flight (timeout, connection reset), the client cannot know whether the server processed it. For idempotent methods the answer does not matter: just send it again. For \`POST\` and \`PATCH\`, a blind retry may perform the operation twice, which is why payment APIs add an **Idempotency-Key** header on top (covered in the *Security and Reliability* module).

A server that does not support a method for a resource responds \`405 Method Not Allowed\` and **must** include an \`Allow\` header listing the methods it does support.`,

  subtopics: [
    {
      title: "GET and HEAD: reading resources",
      body: `\`GET /articles/12\` asks for the current representation of article 12. \`GET /articles\` asks for the collection. GET requests should carry all their input in the URL (path and query string). RFC 9110 says a body on GET has **no defined semantics**; many proxies drop it and some servers reject it, so never design an API that requires one.

\`HEAD\` returns exactly the same status and headers as GET but no body. Clients use it to check existence, read \`Content-Length\` before a download, or validate a cache entry cheaply. Express and most frameworks answer HEAD automatically from your GET route.

> [!NOTE]
> For complex search queries that do not fit in a URL, the IETF is standardising a new safe, idempotent **QUERY** method that carries a body. Until it is widely supported, a common workaround is \`POST /searches\` that creates a search resource.`,
    },
    {
      title: "POST: create in a collection or run a process",
      body: `\`POST\` hands the enclosed data to the target resource for processing according to *that resource's own semantics*. In REST APIs it has two typical uses:

1. **Create a subordinate resource** where the server chooses the id: \`POST /orders\` → \`201 Created\` with \`Location: /orders/981\`.
2. **Trigger a process** that is not a simple state replacement: \`POST /orders/981/cancellation\`, \`POST /emails/send\`.

POST is neither safe nor idempotent. Two identical \`POST /orders\` requests normally create **two** orders. That is the correct behaviour, and it is exactly why retries need care.`,
      code: {
        language: "text",
        code: `POST /orders HTTP/1.1
Content-Type: application/json

{ "sku": "BOOK-1", "quantity": 2 }

HTTP/1.1 201 Created
Location: /orders/981
Content-Type: application/json

{ "id": 981, "sku": "BOOK-1", "quantity": 2, "status": "pending" }`,
      },
    },
    {
      title: "PUT: full replacement at a known URL",
      body: `\`PUT /users/7/profile\` means "make the resource at this URL look exactly like this body". If it did not exist and the server allows client-chosen ids, PUT **creates** it (\`201 Created\`); otherwise it replaces it (\`200 OK\` or \`204 No Content\`).

Because the body is the *complete* new state, sending it twice yields the same state: PUT is idempotent. The flip side: fields **omitted** from a PUT body should be reset to their defaults or removed, not left untouched. Clients that send partial bodies with PUT and expect a merge are a very common source of lost data.

Use PUT when the client knows the full representation and the URL (settings documents, a file upload at a known path, \`PUT /carts/abc/items/BOOK-1\` with a quantity).`,
    },
    {
      title: "PATCH with JSON Merge Patch (RFC 7396)",
      body: `\`PATCH\` (RFC 5789) applies a set of changes described by a **patch document**. The media type of the body tells the server how to interpret it.

**JSON Merge Patch** (\`Content-Type: application/merge-patch+json\`) looks like a partial copy of the resource:

- A member with a value **sets** that value.
- A member with \`null\` **removes** the field.
- Nested objects are merged **recursively**.
- Arrays are **replaced wholesale** (you cannot append one element).

It is simple and covers most "update a few fields" use cases. Its limits: you cannot set a field to \`null\` (null means delete) and you cannot edit arrays element by element.`,
      code: {
        language: "text",
        code: `PATCH /users/7 HTTP/1.1
Content-Type: application/merge-patch+json

{ "displayName": "Ada L.", "address": { "city": "London" }, "nickname": null }`,
      },
    },
    {
      title: "PATCH with JSON Patch (RFC 6902)",
      body: `**JSON Patch** (\`Content-Type: application/json-patch+json\`) is an **array of operations** applied in order, each targeting a JSON Pointer (RFC 6901) path: \`add\`, \`remove\`, \`replace\`, \`move\`, \`copy\` and \`test\`.

It can append to arrays (\`"path": "/tags/-"\`), remove a specific element and, through \`test\`, make the whole patch **conditional**: if a \`test\` operation fails, nothing is applied. The patch is atomic: either every operation succeeds or the resource is unchanged.

JSON Patch is more powerful but harder for clients to construct. Many APIs accept Merge Patch for normal edits and JSON Patch where array manipulation or atomic conditional updates matter. If a server receives a patch format it does not support it answers \`415 Unsupported Media Type\` and can advertise supported formats in the \`Accept-Patch\` response header.`,
      code: {
        language: "json",
        code: `[
  { "op": "test",    "path": "/version", "value": 3 },
  { "op": "replace", "path": "/status",  "value": "shipped" },
  { "op": "add",     "path": "/tags/-",  "value": "priority" },
  { "op": "remove",  "path": "/coupon" }
]`,
      },
    },
    {
      title: "DELETE and OPTIONS",
      body: `\`DELETE /orders/42\` removes the resource. Typical responses: \`204 No Content\` (done), \`202 Accepted\` (deletion queued) or \`200 OK\` with a body describing the result. A second DELETE commonly returns \`404 Not Found\`; that is allowed, because idempotency is about state, not identical responses. Some APIs prefer returning \`204\` again for simplicity; both are valid, just be consistent.

\`OPTIONS\` asks what the server supports. \`OPTIONS /orders\` can return \`Allow: GET, POST, OPTIONS\`. Browsers send OPTIONS automatically as the **CORS preflight** for cross-origin requests that are not "simple" (see the *Headers and Content Negotiation* lesson).`,
    },
    {
      title: "Modelling actions that are not CRUD",
      body: `Real domains have verbs: approve an invoice, cancel an order, resend a verification email. Options, from most to least RESTful:

1. **Change state via PATCH** when the action is just a field transition: \`PATCH /orders/42\` \`{ "status": "cancelled" }\`. Works when there are no extra inputs or side effects.
2. **Create a resource representing the action** with POST: \`POST /orders/42/cancellation\` with \`{ "reason": "duplicate" }\`. The cancellation can later be read with GET, has its own id and audit trail.
3. **A controller-style sub-resource**: \`POST /orders/42/actions/cancel\`. Pragmatic and common (GitHub, Stripe use similar patterns).

What you must never do is put the verb in a **GET** URL (\`GET /orders/42/cancel\`) or tunnel everything through \`POST /api\` with an \`"action"\` field. Those break safety guarantees and caching.`,
    },
  ],

  syntax: {
    body: "A minimal Express 5 router showing conventional method-to-operation mapping for one collection and its items. Express 5 forwards rejected promises from async handlers to the error middleware automatically.",
    code: {
      language: "javascript",
      filename: "routes/orders.js",
      code: `import { Router } from "express";
export const orders = Router();

orders.get("/orders", listOrders);            // safe, idempotent, cacheable
orders.post("/orders", createOrder);          // 201 + Location
orders.get("/orders/:id", getOrder);          // HEAD handled automatically
orders.put("/orders/:id", replaceOrder);      // full replacement, idempotent
orders.patch("/orders/:id", patchOrder);      // merge-patch or json-patch
orders.delete("/orders/:id", deleteOrder);    // 204, idempotent
orders.post("/orders/:id/cancellation", cancelOrder); // action as a resource`,
    },
  },

  examples: [
    {
      id: "method-properties",
      title: "A method property table you can query",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const METHODS = {
  GET:     { safe: true,  idempotent: true  },
  HEAD:    { safe: true,  idempotent: true  },
  OPTIONS: { safe: true,  idempotent: true  },
  PUT:     { safe: false, idempotent: true  },
  DELETE:  { safe: false, idempotent: true  },
  POST:    { safe: false, idempotent: false },
  PATCH:   { safe: false, idempotent: false },
};

// A retry library may automatically retry only idempotent methods.
function canAutoRetry(method) {
  return METHODS[method]?.idempotent === true;
}

for (const m of ["GET", "PUT", "POST", "PATCH", "DELETE"]) {
  console.log(m, canAutoRetry(m) ? "retry ok" : "do not blindly retry");
}`,
      expectedOutput: `GET retry ok
PUT retry ok
POST do not blindly retry
PATCH do not blindly retry
DELETE retry ok`,
      explanation: "This is the logic built into HTTP clients such as undici (Node's `fetch`) retry interceptors and service meshes: they only retry automatically when the method is idempotent. PATCH is listed as non-idempotent because RFC 9110 does not guarantee it, even though a specific patch (like setting a field) may happen to be idempotent.",
    },
    {
      id: "idempotency-demo",
      title: "Replaying requests: PUT vs POST vs DELETE",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const db = { items: new Map(), nextId: 1 };

const handlers = {
  POST(body) {
    const id = db.nextId++;
    db.items.set(id, { id, ...body });
    return { status: 201, location: "/items/" + id };
  },
  PUT(id, body) {
    const existed = db.items.has(id);
    db.items.set(id, { id, ...body });
    return { status: existed ? 200 : 201 };
  },
  DELETE(id) {
    return { status: db.items.delete(id) ? 204 : 404 };
  },
};

// Simulate a client that retries each request after a "timeout".
console.log(handlers.POST({ name: "pen" }).location, handlers.POST({ name: "pen" }).location);
console.log("items after 2x POST:", db.items.size);

console.log(handlers.PUT(10, { name: "ink" }).status, handlers.PUT(10, { name: "ink" }).status);
console.log("items after 2x PUT:", db.items.size);

console.log(handlers.DELETE(10).status, handlers.DELETE(10).status);
console.log("items after 2x DELETE:", db.items.size);`,
      expectedOutput: `/items/1 /items/2
items after 2x POST: 2
201 200
items after 2x PUT: 3
204 404
items after 2x DELETE: 2`,
      explanation: "Repeating POST created a duplicate. Repeating PUT left exactly one item 10 (the status changed from 201 to 200, but the **state** is the same). Repeating DELETE returned 404 the second time, yet the state is identical to after the first call. Idempotency is about the effect on the server, not identical responses.",
    },
    {
      id: "merge-patch",
      title: "Implementing JSON Merge Patch (RFC 7396)",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

// Algorithm from RFC 7396 section 2.
function mergePatch(target, patch) {
  if (!isPlainObject(patch)) return patch;          // non-objects replace
  const result = isPlainObject(target) ? { ...target } : {};
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) delete result[key];         // null removes
    else result[key] = mergePatch(result[key], value);
  }
  return result;
}

const user = {
  name: "Ada",
  nickname: "countess",
  address: { city: "Paris", zip: "75001" },
  tags: ["math", "poetry"],
};

const patched = mergePatch(user, {
  address: { city: "London" },
  nickname: null,
  tags: ["computing"],
});

console.log(patched);
console.log(user.address.city); // original untouched`,
      expectedOutput: `{ name: 'Ada', address: { city: 'London', zip: '75001' }, tags: [ 'computing' ] }
Paris`,
      explanation: "Nested objects merge (zip survived), `null` deleted `nickname`, and the array was replaced entirely rather than appended to. The function returns a new object instead of mutating the stored one, which makes it easy to validate the merged result before saving.",
    },
    {
      id: "json-patch",
      title: "Atomic JSON Patch with a test operation",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Supports pointers one level deep plus "/arr/-" for append; enough to show the semantics.
function applyJsonPatch(doc, ops) {
  const copy = structuredClone(doc);
  for (const op of ops) {
    const [key, index] = op.path.slice(1).split("/");
    if (op.op === "test") {
      if (JSON.stringify(copy[key]) !== JSON.stringify(op.value)) {
        throw new Error("test failed at " + op.path);
      }
    } else if (op.op === "replace") {
      if (!(key in copy)) throw new Error("no such path " + op.path);
      copy[key] = op.value;
    } else if (op.op === "add") {
      if (index === "-") copy[key].push(op.value);
      else copy[key] = op.value;
    } else if (op.op === "remove") {
      delete copy[key];
    }
  }
  return copy; // only returned when every op succeeded: atomic
}

const order = { version: 3, status: "paid", tags: ["gift"] };

const ok = applyJsonPatch(order, [
  { op: "test", path: "/version", value: 3 },
  { op: "replace", path: "/status", value: "shipped" },
  { op: "add", path: "/tags/-", value: "priority" },
]);
console.log(ok);

try {
  applyJsonPatch(order, [
    { op: "replace", path: "/status", value: "cancelled" },
    { op: "test", path: "/version", value: 2 },
  ]);
} catch (err) {
  console.log("409/422:", err.message, "| stored status:", order.status);
}`,
      expectedOutput: `{ version: 3, status: 'shipped', tags: [ 'gift', 'priority' ] }
409/422: test failed at /version | stored status: paid`,
      explanation: "Working on a `structuredClone` copy makes the patch **atomic**: when the `test` fails, the earlier `replace` is discarded and the stored order is unchanged. RFC 5789 suggests `409 Conflict` when the patch cannot be applied to the current state and `422 Unprocessable Content` when the patch is well-formed but semantically invalid.",
    },
  ],

  visualization: {
    id: "http-request-lifecycle",
    caption: "Follow a request through the lifecycle and note where the **method** is read: routing uses it to pick a handler, caches use it to decide whether a response can be stored, and retry logic uses it to decide whether a failed request may be re-sent.",
  },

  internals: `The method is just a case-sensitive token on the request line (\`PATCH /users/7 HTTP/1.1\`; in HTTP/2 and HTTP/3 it is the \`:method\` pseudo-header). Servers do not enforce semantics: nothing stops you from deleting data in a GET handler. The guarantees are a **contract** that the rest of the ecosystem trusts:

- **Routers** (Express, NestJS, Fastify) dispatch on method + path. Express answers \`HEAD\` using the GET handler and discards the body; it does **not** automatically return 405 for an unregistered method on a known path (it falls through to 404), so production APIs add a small handler that sets \`Allow\` and returns 405.
- **Caches** build their cache key primarily from the method and the target URI. Only GET/HEAD responses are stored in practice.
- **Clients** such as undici (behind Node 24's global \`fetch\`) and browsers will retry or replay idempotent requests on a fresh connection when a persistent connection closes before a response arrives; non-idempotent requests are not replayed automatically.
- **HTML forms** can only send GET and POST, which is why older frameworks support \`X-HTTP-Method-Override\`. JSON APIs called by \`fetch\` do not need it and it should be disabled to avoid bypassing method-based security rules.`,

  mistakes: [
    {
      title: "Changing state in a GET handler",
      explanation: "Crawlers, link previews (Slack, Teams), prefetchers and caches all issue GET requests freely. A state-changing GET will be triggered by accident and may be cached so the change does not even happen when a human expects it.",
      wrong: { language: "javascript", code: `app.get("/subscriptions/:id/cancel", async (req, res) => {
  await subscriptions.cancel(req.params.id);
  res.send("Cancelled");
});` },
      right: { language: "javascript", code: `app.post("/subscriptions/:id/cancellation", async (req, res) => {
  const c = await subscriptions.cancel(req.params.id, req.body.reason);
  res.status(201).location(\`/subscriptions/\${req.params.id}/cancellation\`).json(c);
});` },
    },
    {
      title: "Treating PUT as a partial update",
      explanation: "If the handler merges the body into the existing record, PUT behaves like PATCH and clients learn to send partial bodies. Later, a client that sends the full documented representation and one that sends a fragment get different results, and a missing field can no longer mean \"remove it\".",
      wrong: { language: "javascript", code: `// PUT /users/7 with { "email": "new@x.io" } keeps every other field
app.put("/users/:id", async (req, res) => {
  const user = await users.find(req.params.id);
  res.json(await users.save({ ...user, ...req.body }));
});` },
      right: { language: "javascript", code: `app.put("/users/:id", async (req, res) => {
  const full = userSchema.parse(req.body); // require the complete representation
  res.json(await users.replace(req.params.id, full));
});
// Partial updates go through PATCH with application/merge-patch+json.` },
    },
    {
      title: "Making PUT non-idempotent",
      explanation: "A PUT that increments a counter, appends to a list or generates a new id on every call breaks the promise that retries are safe. Gateways that automatically retry PUT on timeouts will then corrupt data.",
      wrong: { language: "javascript", code: `app.put("/carts/:id/items", (req, res) => {
  cart.items.push(req.body); // each retry adds another item
  res.sendStatus(204);
});` },
      right: { language: "javascript", code: `app.put("/carts/:id/items/:sku", (req, res) => {
  cart.items.set(req.params.sku, { quantity: req.body.quantity }); // set, not add
  res.sendStatus(204);
});` },
    },
    {
      title: "Returning 404 for an unsupported method",
      explanation: "When the path exists but the method is not supported, the correct status is `405 Method Not Allowed` with an `Allow` header. A 404 makes clients think the URL is wrong.",
      right: { language: "javascript", code: `app.all("/orders/:id", (req, res) => {
  res.set("Allow", "GET, PUT, PATCH, DELETE").sendStatus(405);
}); // registered after the real routes` },
    },
  ],

  bestPractices: [
    "Keep GET, HEAD and OPTIONS strictly free of client-requested side effects; logging and metrics are fine.",
    "Use POST to create when the server assigns the id and PUT when the client knows the URL; return `201 Created` with a `Location` header in both cases when something new was created.",
    "Document whether PATCH accepts `application/merge-patch+json`, `application/json-patch+json` or both, and advertise them with `Accept-Patch`.",
    "Make PUT and DELETE truly idempotent: set state, never increment or append.",
    "Return `405` plus an `Allow` header for unsupported methods on existing resources.",
    "Model domain actions as resources (`POST /orders/42/cancellation`) rather than verbs in GET URLs.",
    "For POST operations that clients must be able to retry (payments, orders), support an `Idempotency-Key` header (see the Security and Reliability module).",
  ],

  interview: [
    {
      question: "What is the difference between a safe and an idempotent method? Give an example of a method that is idempotent but not safe.",
      answer: "A **safe** method does not request any state change (GET, HEAD, OPTIONS). An **idempotent** method may change state, but repeating it N times has the same effect as doing it once. Every safe method is idempotent. **PUT** and **DELETE** are idempotent but not safe: they change state, yet repeating them leaves the same final state.",
      level: "beginner",
    },
    {
      question: "DELETE is idempotent, but the second DELETE returns 404 instead of 204. Is that a violation?",
      answer: "No. Idempotency (RFC 9110 section 9.2.2) is defined in terms of the **intended effect on the server**, not the response. After one or many DELETEs, the resource is gone. Status codes and bodies may differ between calls.",
      level: "intermediate",
    },
    {
      question: "When would you choose JSON Patch over JSON Merge Patch?",
      answer: "When you need to modify arrays element by element (append, remove at index), set a field explicitly to `null`, or make an update conditional and atomic with a `test` operation. Merge Patch is simpler and enough for setting/removing object fields, but it replaces arrays wholesale and uses `null` to mean delete.",
      level: "intermediate",
    },
    {
      question: "How would you design an endpoint to approve an expense report?",
      answer: "Options: `PATCH /expense-reports/9` with `{ \"status\": \"approved\" }` if approval is a simple state transition; or `POST /expense-reports/9/approval` that creates an approval resource carrying approver, comment and timestamp, returning `201` and allowing `GET /expense-reports/9/approval` later. The second option gives an audit trail and room for extra inputs. Never `GET /expense-reports/9/approve`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      id: "classify-method",
      kind: "code",
      language: "javascript",
      title: "Classify HTTP methods",
      difficulty: "easy",
      prompt: "Write `classify(method)` that returns an object `{ safe, idempotent }` for the methods GET, HEAD, OPTIONS, PUT, DELETE, POST and PATCH according to RFC 9110 (treat PATCH as not idempotent). Method names are case-insensitive. Unknown methods return `null`.",
      requirements: [
        "Return `{ safe: boolean, idempotent: boolean }` for the seven listed methods",
        "Accept lower-case input such as `\"put\"`",
        "Return `null` for anything else",
      ],
      hints: [
        "Store the answers in a lookup table keyed by upper-case method name.",
        "Use `method.toUpperCase()` and `table[key] ?? null`.",
      ],
      starter: `function classify(method) {
  // return { safe, idempotent } or null
}`,
      solution: `function classify(method) {
  const table = {
    GET: { safe: true, idempotent: true },
    HEAD: { safe: true, idempotent: true },
    OPTIONS: { safe: true, idempotent: true },
    PUT: { safe: false, idempotent: true },
    DELETE: { safe: false, idempotent: true },
    POST: { safe: false, idempotent: false },
    PATCH: { safe: false, idempotent: false },
  };
  return table[String(method).toUpperCase()] ?? null;
}`,
      tests: [
        { description: "GET is safe and idempotent", call: `classify("GET")`, expected: { safe: true, idempotent: true } },
        { description: "PUT is idempotent but not safe", call: `classify("put")`, expected: { safe: false, idempotent: true } },
        { description: "POST is neither", call: `classify("POST")`, expected: { safe: false, idempotent: false } },
        { description: "unknown method", call: `classify("BREW")`, expected: null, hidden: true },
      ],
      explanation: "A lookup table mirrors the RFC 9110 method registry. Normalising case matters because handlers often receive method names from different layers.",
    },
    {
      id: "merge-patch-exercise",
      kind: "code",
      language: "javascript",
      title: "Implement JSON Merge Patch",
      difficulty: "medium",
      prompt: "Implement `mergePatch(target, patch)` following RFC 7396: if `patch` is not a plain object, it replaces the target; otherwise, for each member, `null` removes the key from the target and any other value is merged recursively. Arrays are replaced, not merged. Do not mutate `target`.",
      requirements: [
        "Nested objects merge recursively",
        "`null` removes a key",
        "Arrays and primitives replace the old value",
        "The original target object is not mutated",
      ],
      hints: [
        "Write a helper `isPlainObject(v)` that excludes `null` and arrays.",
        "Start from a shallow copy `{ ...target }` (or `{}` if target is not an object) and recurse with `mergePatch(result[key], value)`.",
      ],
      starter: `function mergePatch(target, patch) {
  return { ...target, ...patch };
}`,
      solution: `function mergePatch(target, patch) {
  const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  if (!isObj(patch)) return patch;
  const result = isObj(target) ? { ...target } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete result[k];
    else result[k] = mergePatch(result[k], v);
  }
  return result;
}`,
      tests: [
        { description: "sets a field", call: `mergePatch({ a: 1 }, { b: 2 })`, expected: { a: 1, b: 2 } },
        { description: "null removes", call: `mergePatch({ a: 1, b: 2 }, { b: null })`, expected: { a: 1 } },
        { description: "nested merge", call: `mergePatch({ a: { x: 1, y: 2 } }, { a: { y: 3 } })`, expected: { a: { x: 1, y: 3 } } },
        { description: "arrays replaced", call: `mergePatch({ t: [1, 2] }, { t: [3] })`, expected: { t: [3] } },
        { description: "does not mutate", call: `(() => { const t = { a: { b: 1 } }; mergePatch(t, { a: { b: 2 } }); return t; })()`, expected: { a: { b: 1 } }, hidden: true },
      ],
      explanation: "The starter's shallow spread fails for `null` (it stores null instead of deleting) and for nested objects (it replaces instead of merging). The recursive algorithm is a direct transcription of RFC 7396 section 2.",
    },
    {
      id: "design-actions",
      kind: "self-check",
      language: "text",
      title: "Map a domain to methods and URLs",
      difficulty: "medium",
      prompt: "A library system supports: list books, add a book (server assigns ISBN-based id), get one book, replace a book's full record, fix a typo in a book's title, withdraw a book from circulation, borrow a book, and return a borrowed book. Write the method + URL + success status for each operation.",
      requirements: [
        "Use only standard HTTP methods",
        "No verbs in GET URLs",
        "State the success status code for each",
      ],
      hints: [
        "Borrowing creates something new (a loan) that can be read later.",
        "Returning a book can be modelled as updating or deleting the loan resource.",
      ],
      solution: `GET    /books                      200
POST   /books                      201 + Location: /books/{id}
GET    /books/{id}                 200
PUT    /books/{id}                 200 (or 204)
PATCH  /books/{id}                 200  (Content-Type: application/merge-patch+json, { "title": "..." })
DELETE /books/{id}                 204  (or PATCH { "status": "withdrawn" } if records must be kept)
POST   /loans                      201 + Location: /loans/{loanId}   body { "bookId": "...", "memberId": "..." }
PATCH  /loans/{loanId}             200  { "returnedAt": "2026-12-08T10:00:00Z" }`,
      checklist: [
        "Creating a book and borrowing a book both use POST and return 201 with Location",
        "Fixing the title uses PATCH, not PUT",
        "Borrowing is modelled as a loan resource rather than a verb URL",
        "No operation that changes state uses GET",
      ],
      explanation: "Turning verbs (borrow, return) into nouns (loan) keeps the uniform interface intact and gives each action an id, a history and a natural place for extra data such as due dates.",
    },
  ],

  quiz: [
    {
      id: "q-safe",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which methods are **safe** according to RFC 9110?",
      options: ["GET", "HEAD", "PUT", "OPTIONS", "DELETE"],
      answers: [0, 1, 3],
      explanation: "GET, HEAD, OPTIONS (and TRACE) are safe. PUT and DELETE are idempotent but change state, so they are not safe.",
    },
    {
      id: "q-post-retry",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A mobile client's `POST /payments` times out. What is the main risk of retrying it automatically?",
      options: [
        "The retry will be rejected with 405",
        "The payment may be executed twice because POST is not idempotent",
        "The response cannot be cached",
        "There is no risk; HTTP guarantees exactly-once delivery",
      ],
      answer: 1,
      explanation: "The first request may have reached the server and succeeded before the timeout. Without an idempotency key, the retry creates a second payment.",
    },
    {
      id: "q-merge-null",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Applying the JSON Merge Patch `{ \"b\": null, \"c\": { \"d\": 1 } }` to `{ \"a\": 1, \"b\": 2, \"c\": { \"e\": 5 } }` gives:",
      options: [
        "`{ \"a\": 1, \"b\": null, \"c\": { \"d\": 1 } }`",
        "`{ \"a\": 1, \"c\": { \"e\": 5, \"d\": 1 } }`",
        "`{ \"a\": 1, \"c\": { \"d\": 1 } }`",
        "`{ \"b\": null, \"c\": { \"d\": 1 } }`",
      ],
      answer: 1,
      optionNotes: ["`null` removes, it is not stored.", null, "Nested objects merge, they are not replaced.", "Merge Patch keeps untouched fields."],
      explanation: "`null` deletes `b`; `c` merges recursively so `e` stays and `d` is added.",
    },
    {
      id: "q-405",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "A server returns `405 Method Not Allowed`. Which response header must it include to list supported methods?",
      accepted: ["Allow", "Allow header"],
      explanation: "RFC 9110 requires the `Allow` header on 405 responses, e.g. `Allow: GET, HEAD, PUT`.",
    },
    {
      id: "q-delete-idem",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Because DELETE is idempotent, every repeated DELETE request must return exactly the same status code.",
      answer: false,
      explanation: "Idempotency concerns the server state, not the response. A 204 followed by 404 is perfectly valid.",
    },
  ],

  recap: [
    "The method states the intent; the URL identifies the resource.",
    "Safe = no requested state change (GET, HEAD, OPTIONS). Idempotent = repeating has the same effect (safe methods + PUT + DELETE). POST and PATCH are not guaranteed idempotent.",
    "PUT replaces the full representation at a known URL; PATCH applies a partial change described by a patch media type.",
    "JSON Merge Patch: partial object, `null` deletes, arrays replaced. JSON Patch: ordered, atomic list of ops with `test` for conditions.",
    "Unsupported method on an existing resource → `405` + `Allow`. Domain actions → nouns created with POST, never verbs in GET URLs.",
  ],

  flashcards: [
    { id: "fc-idem", kind: "definition", front: "Idempotent method", back: "Sending it N times has the same intended effect on server state as sending it once. GET, HEAD, OPTIONS, PUT, DELETE." },
    { id: "fc-put-patch", kind: "concept", front: "PUT vs PATCH", back: "PUT replaces the whole resource with the body (idempotent). PATCH applies a partial change described by a patch document (not guaranteed idempotent)." },
    { id: "fc-merge", kind: "syntax", front: "Media type for JSON Merge Patch / JSON Patch", back: "`application/merge-patch+json` (RFC 7396) / `application/json-patch+json` (RFC 6902)." },
    { id: "fc-get-state", kind: "mistake", front: "Why is `GET /users/7/delete` dangerous?", back: "GET is assumed safe: crawlers, link previews and prefetchers will call it, deleting data by accident; caches may also serve it without hitting the server." },
  ],

  references: [
    { label: "RFC 9110 section 9: Methods", url: "https://www.rfc-editor.org/rfc/rfc9110#section-9" },
    { label: "RFC 5789: PATCH Method for HTTP", url: "https://www.rfc-editor.org/rfc/rfc5789" },
    { label: "RFC 7396: JSON Merge Patch", url: "https://www.rfc-editor.org/rfc/rfc7396" },
    { label: "RFC 6902: JSON Patch", url: "https://www.rfc-editor.org/rfc/rfc6902" },
    { label: "MDN: HTTP request methods", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods" },
  ],
};

export default httpMethodsAndIdempotency;
