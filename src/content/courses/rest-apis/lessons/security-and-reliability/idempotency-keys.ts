import type { Lesson } from "@/types/content";

const idempotencyKeys: Lesson = {
  slug: "idempotency-keys",
  title: "Idempotency Keys: Safe Retries for POST and PATCH",
  level: "advanced",
  minutes: 45,
  summary: "Make non-idempotent operations such as payments and order creation safe to retry with the Idempotency-Key header: store a fingerprint and the outcome per key, replay it on retries, and handle concurrency, mismatches and expiry correctly.",
  objectives: [
    "Explain why a timed-out POST cannot simply be retried and how an idempotency key fixes it",
    "Implement the server-side flow: claim the key atomically, execute once, store and replay the response",
    "Return the right errors for a missing key, a reused key with a different payload and a concurrent duplicate",
    "Choose key scope, request fingerprint, retention period and which outcomes to store",
  ],
  keyConcepts: ["Idempotency-Key header", "At-least-once delivery", "Request fingerprint", "Response replay", "Key scope and TTL", "In-flight lock (409)", "Payload mismatch (422)", "Atomic claim with a unique constraint", "Natural idempotency"],

  what: `An **idempotency key** is a unique value the *client* generates for one logical operation (for example a UUID for "charge this card 20 EUR for order 812") and sends in the \`Idempotency-Key\` request header. The server remembers the key together with the outcome of the first request. If the same key arrives again, the server does **not** perform the operation a second time; it returns the stored response.

This turns a non-idempotent \`POST\` or \`PATCH\` into an operation that is safe to retry. The pattern was popularised by Stripe and is being standardised by the IETF HTTPAPI working group as the **Idempotency-Key HTTP header field** draft.`,

  why: `Networks fail *after* the server has done the work. A client sends \`POST /payments\`, the server charges the card, and then the connection drops or the client times out before the \`201\` arrives. The client cannot tell "never processed" from "processed, response lost". Without a key it has two bad choices: give up (and maybe lose the order) or retry (and maybe charge twice).

The *HTTP Semantics* module showed that \`GET\`, \`PUT\` and \`DELETE\` are idempotent by definition, so retrying them is safe. Idempotency keys give the same guarantee to creation and command endpoints: payments, order placement, sending emails or SMS, transfers, and any webhook consumer that may receive the same event more than once (at-least-once delivery).`,

  how: `For each request carrying \`Idempotency-Key\`:

1. **Scope** the key to the caller (\`tenant + key\`), so two customers can never collide or read each other's responses.
2. **Fingerprint** the request: a hash of method, path and the canonicalised body.
3. **Claim** the key atomically, e.g. \`INSERT ... ON CONFLICT DO NOTHING\` on a unique constraint, with state \`in_progress\`.
4. If the claim succeeded, **execute** the operation, then **store** the status code, headers that matter (such as \`Location\`) and body, and mark the key \`completed\`.
5. If the key already existed: same fingerprint and completed → **replay** the stored response; same fingerprint but still in progress → **409 Conflict**; different fingerprint → **422 Unprocessable Content**.
6. Keys **expire** after a retention period (Stripe uses 24 hours), after which they may be reused.`,

  subtopics: [
    {
      title: "The Idempotency-Key header contract",
      body: `The IETF draft defines the header as an **sf-string** (RFC 8941 structured field), so on the wire it is quoted:

\`\`\`text
Idempotency-Key: "8e03978e-40d5-43e8-bc93-6894a57f9324"
\`\`\`

Many existing APIs (Stripe, Adyen) accept the bare value without quotes; be liberal in what you parse and document what you expect. The client rules:

- Generate a **new key per logical operation** (a UUID v4 or v7 is the usual choice) and **reuse the same key for every retry** of that operation.
- Never derive the key from the payload alone: two genuinely different orders with identical bodies must get different keys.
- Persist the key with the pending operation (for example in the local order record) so a retry after an app restart uses the same key.

The draft's error scenarios, which most implementations follow:

| Situation | Response |
|---|---|
| Key required for this endpoint but missing | **400 Bad Request** |
| Key reused with a different request payload | **422 Unprocessable Content** |
| Same key while the first request is still being processed | **409 Conflict** |

Use problem details (\`application/problem+json\`) for these errors and publish which endpoints require or accept a key, plus the retention period, in your OpenAPI document.`,
    },
    {
      title: "What to store: fingerprint, outcome and retention",
      body: `A record per key typically holds:

| Column | Purpose |
|---|---|
| \`client_id\`, \`key\` | Composite unique key: the scope |
| \`fingerprint\` | SHA-256 of method + path + canonical body, to detect misuse |
| \`state\` | \`in_progress\` or \`completed\` |
| \`status\`, \`headers\`, \`body\` | The response to replay |
| \`locked_at\` / \`created_at\` | Detect abandoned in-flight records; expire old keys |

**Which outcomes to store?** Store the final outcome once the operation has *started* executing, including deterministic failures such as a declined card (402) or a business-rule 409, so that a retry receives the same answer instead of a different one. Do **not** store results produced *before* the key was claimed, such as 401, 429 or a 400 from request parsing: the client should be able to fix the problem and retry with the same key. For unexpected 5xx errors, the safest option is to roll back the business change and release the key so the retry can execute again.

**Retention**: long enough to cover the client's whole retry window (minutes for interactive clients, hours or days for queues and batch jobs). Delete expired rows with a scheduled job or a TTL in Redis.`,
    },
    {
      title: "Concurrency and atomicity",
      body: `Two copies of the same request can arrive at the same time on different instances (a client retries after 2 seconds while the first attempt is still running). A check-then-insert in application code races: both instances see "no record" and both charge the card.

Make the **claim atomic** in the database: a unique constraint on \`(client_id, key)\` plus \`INSERT ... ON CONFLICT DO NOTHING RETURNING\`. Exactly one request wins the insert; the other sees the existing row and returns 409 (or waits briefly and replays).

The strongest design stores the business change **and** the idempotency record in the **same database transaction**, so there is never a committed charge without a recorded response, or a recorded response without the charge. When the side effect happens in an external system (a payment provider), pass your idempotency key *through* to that provider so its retry is deduplicated as well; Stripe, Adyen and most payment APIs accept one.

If a worker crashes while a key is \`in_progress\`, the record stays locked. Store \`locked_at\` and let a later request take over the key after a recovery timeout that is longer than the endpoint's maximum execution time.`,
      code: {
        language: "sql",
        filename: "idempotency.sql",
        code: `CREATE TABLE idempotency_keys (
  client_id   text        NOT NULL,
  key         text        NOT NULL,
  fingerprint text        NOT NULL,
  state       text        NOT NULL DEFAULT 'in_progress',
  status      int,
  body        jsonb,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (client_id, key)
);

-- Exactly one concurrent request gets a row back from this statement.
INSERT INTO idempotency_keys (client_id, key, fingerprint)
VALUES ($1, $2, $3)
ON CONFLICT (client_id, key) DO NOTHING
RETURNING key;`,
      },
    },
    {
      title: "Natural idempotency: when you do not need a key",
      body: `Keys are not the only way to make writes retry-safe. Prefer a naturally idempotent design when it fits:

- **Client-chosen identifiers with PUT**: \`PUT /orders/8e03978e-...\` creates the order on the first call and is a no-op afterwards, because PUT replaces the state at a URI.
- **Conditional requests**: \`If-Match\` with an ETag (see the *Caching and Collections* module) makes a retried update fail with 412 instead of applying twice.
- **Set, not increment**: \`PATCH { "status": "shipped" }\` is safe to repeat; \`{ "balanceDelta": -20 }\` is not.
- **Deduplication by business key** for event consumers: a unique constraint on \`event_id\` in the table that records processed webhook events.

Idempotency keys are the general solution for operations that create something server-side, call external systems or cannot be expressed as a state replacement.`,
    },
  ],

  syntax: {
    body: "A first request and a retry with the same key. The retry is answered from storage, not by charging again:",
    code: {
      language: "text",
      code: `POST /v1/payments HTTP/1.1
Authorization: Bearer eyJhbGciOi...
Content-Type: application/json
Idempotency-Key: "8e03978e-40d5-43e8-bc93-6894a57f9324"

{ "orderId": "ord_812", "amount": 2000, "currency": "EUR" }

HTTP/1.1 201 Created
Location: /v1/payments/pay_77

# ... connection lost, client retries with the SAME key and body ...

HTTP/1.1 201 Created
Location: /v1/payments/pay_77
Idempotent-Replayed: true`,
    },
  },

  examples: [
    {
      id: "idem-double-charge",
      title: "The double charge, and the fix",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const charges = [];
function chargeCard(body) {
  const id = "pay_" + (charges.length + 1);
  charges.push({ id, amount: body.amount });
  return { status: 201, body: { id } };
}

// Without a key: the response was lost, so the client retries and pays twice.
chargeCard({ amount: 2000 });
chargeCard({ amount: 2000 });
console.log("without key:", charges.length, "charges");

// With a key: the server remembers the outcome per key.
charges.length = 0;
const seen = new Map();
function handlePost(req) {
  const key = req.headers["idempotency-key"];
  if (seen.has(key)) return { ...seen.get(key), replayed: true };
  const res = chargeCard(req.body);
  seen.set(key, res);
  return res;
}

const req = { headers: { "idempotency-key": "k-1" }, body: { amount: 2000 } };
console.log(handlePost(req));
console.log(handlePost(req));
console.log("with key:", charges.length, "charge");`,
      expectedOutput: `without key: 2 charges
{ status: 201, body: { id: 'pay_1' } }
{ status: 201, body: { id: 'pay_1' }, replayed: true }
with key: 1 charge`,
      explanation: `The retry carries the same key, so the second call returns the stored \`201\` with the **same payment id** instead of creating \`pay_2\`. The client cannot tell a replay from the original except through an optional marker such as Stripe's \`Idempotent-Replayed\` header, which is exactly the point: retrying is invisible and safe.`,
    },
    {
      id: "idem-fingerprint",
      title: "Missing key, mismatched payload and scoping per client",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function fingerprint(req) {
  // Real code: SHA-256 over method, path and a canonical JSON body.
  const body = JSON.stringify(req.body, Object.keys(req.body).sort());
  return req.method + " " + req.path + " " + body;
}

function createStore() {
  const records = new Map();
  let nextId = 1;
  return function handle(req) {
    const key = req.headers["idempotency-key"];
    if (!key) return { status: 400, title: "Idempotency-Key header is required" };
    const scoped = req.clientId + ":" + key;
    const fp = fingerprint(req);
    const existing = records.get(scoped);
    if (existing) {
      if (existing.fp !== fp) return { status: 422, title: "Idempotency-Key reused with a different payload" };
      return existing.response;
    }
    const response = { status: 201, id: "ord_" + nextId++ };
    records.set(scoped, { fp, response });
    return response;
  };
}

const handle = createStore();
const base = { method: "POST", path: "/orders", clientId: "acme", headers: { "idempotency-key": "abc" } };
console.log(handle({ ...base, body: { sku: "A1", qty: 1 } }));
console.log(handle({ ...base, body: { qty: 1, sku: "A1" } }));  // same content, keys reordered
console.log(handle({ ...base, body: { sku: "A1", qty: 5 } }));  // same key, new payload
console.log(handle({ ...base, clientId: "globex", body: { sku: "A1", qty: 5 } })); // other tenant
console.log(handle({ ...base, headers: {}, body: { sku: "A1", qty: 1 } }));`,
      expectedOutput: `{ status: 201, id: 'ord_1' }
{ status: 201, id: 'ord_1' }
{ status: 422, title: 'Idempotency-Key reused with a different payload' }
{ status: 201, id: 'ord_2' }
{ status: 400, title: 'Idempotency-Key header is required' }`,
      explanation: `The fingerprint is computed over a **canonical** body (sorted keys), so a client library that serialises properties in a different order still matches. Reusing a key for a different order quantity is a client bug, reported as **422** rather than silently replaying the wrong order. Because keys are **scoped per client**, \`globex\` using the same key string as \`acme\` creates its own order and can never see acme's response.`,
    },
    {
      id: "idem-concurrency",
      title: "Concurrent duplicates: claim first, then execute",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let executions = 0;

async function placeOrder() {
  executions++;
  await sleep(30); // talks to the payment provider
  return { status: 201, id: "ord_9" };
}

const records = new Map();
async function handle(key) {
  // Atomic claim: in a database this is INSERT ... ON CONFLICT DO NOTHING.
  const existing = records.get(key);
  if (existing?.state === "in_progress") return { status: 409, title: "Request with this key is still in progress" };
  if (existing?.state === "completed") return existing.response;
  records.set(key, { state: "in_progress" });
  try {
    const response = await placeOrder();
    records.set(key, { state: "completed", response });
    return response;
  } catch (err) {
    records.delete(key); // release the key so a retry can run again
    throw err;
  }
}

// The client retries after 10 ms while the first attempt is still running.
const first = handle("k-42");
await sleep(10);
const retry = await handle("k-42");
console.log("retry during processing:", retry.status);
console.log("first attempt:", (await first).status);
console.log("retry after completion:", await handle("k-42"));
console.log("executions:", executions);`,
      expectedOutput: `retry during processing: 409
first attempt: 201
retry after completion: { status: 201, id: 'ord_9' }
executions: 1`,
      explanation: `The record is written as \`in_progress\` **before** the slow work starts, so a concurrent duplicate cannot slip through and execute a second time. It gets **409 Conflict**, and the client simply retries later and receives the replayed \`201\`. In JavaScript the claim is atomic because the check and the \`set\` run synchronously; across several server instances you need the database unique constraint shown in the subtopic. On failure the key is released so the operation can be attempted again.`,
    },
    {
      id: "idem-express-pg",
      title: "Real world: Express 5 middleware backed by PostgreSQL",
      level: "real-world",
      language: "typescript",
      filename: "idempotency.middleware.ts",
      code: `import type { Request, Response, NextFunction } from "express";
import { createHash } from "node:crypto";
import { pool } from "./db";

const KEY_RE = /^"?([A-Za-z0-9_-]{8,255})"?$/;

export function idempotent(required = true) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const raw = req.get("Idempotency-Key");
    const match = raw ? KEY_RE.exec(raw) : null;
    if (!match) {
      if (!required && !raw) return next();
      return res.status(400).type("application/problem+json").json({
        type: "https://api.example.com/problems/idempotency-key-missing",
        title: "A valid Idempotency-Key header is required",
        status: 400,
      });
    }
    const key = match[1];
    const clientId = req.auth.clientId;
    const fp = createHash("sha256")
      .update(req.method + " " + req.originalUrl + " " + JSON.stringify(req.body))
      .digest("hex");

    const claim = await pool.query(
      \`INSERT INTO idempotency_keys (client_id, key, fingerprint)
       VALUES ($1, $2, $3) ON CONFLICT (client_id, key) DO NOTHING RETURNING key\`,
      [clientId, key, fp],
    );

    if (claim.rowCount === 0) {
      const { rows: [row] } = await pool.query(
        "SELECT fingerprint, state, status, body FROM idempotency_keys WHERE client_id = $1 AND key = $2",
        [clientId, key],
      );
      if (row.fingerprint !== fp) return res.status(422).json({ title: "Idempotency-Key reused with a different payload", status: 422 });
      if (row.state === "in_progress") return res.status(409).set("Retry-After", "1").json({ title: "Request in progress", status: 409 });
      return res.status(row.status).set("Idempotent-Replayed", "true").json(row.body);
    }

    // Capture the response this handler sends and persist it.
    const json = res.json.bind(res);
    res.json = (body: unknown) => {
      const done = res.statusCode >= 500
        ? pool.query("DELETE FROM idempotency_keys WHERE client_id = $1 AND key = $2", [clientId, key])
        : pool.query(
            "UPDATE idempotency_keys SET state = 'completed', status = $3, body = $4 WHERE client_id = $1 AND key = $2",
            [clientId, key, res.statusCode, body],
          );
      done.catch((err) => req.log.error({ err }, "failed to persist idempotency record"));
      return json(body);
    };
    next();
  };
}

// app.post("/v1/payments", authenticate, idempotent(), createPayment);`,
      explanation: `The middleware validates the key (accepting both the quoted sf-string and the bare form), fingerprints the request, and claims the key with a unique-constraint insert so only one instance executes. Replays restore the original status and body. Successful and deterministic 4xx outcomes are stored; 5xx outcomes release the key so a retry can run again. For full atomicity, production systems move the \`UPDATE\` into the same transaction as the business write inside the handler; the middleware version shown here is simpler but has a small window where the business write committed and the record update did not.`,
    },
  ],

  internals: `**Why the claim must hit a unique index**: in PostgreSQL, \`INSERT ... ON CONFLICT DO NOTHING\` takes a lock on the index entry for \`(client_id, key)\`. A second concurrent insert for the same key waits for the first transaction to commit, then sees the conflict and inserts nothing. No application-level lock or \`SELECT ... FOR UPDATE\` is required, and it works across any number of API instances.

**Transaction boundaries**: if the insert of the key, the business write and the stored response commit together, a crash at any point leaves either nothing (the retry runs normally) or everything (the retry replays). Holding a transaction open across a slow external call is costly, so systems that call payment providers often use the *recovery point* pattern instead: the record stores which step finished (\`started\`, \`charge_created\`, \`completed\`) and a retry resumes from the last recorded step, passing the same key to the provider so the provider deduplicates too.

**Storage choice**: PostgreSQL gives transactional guarantees with the business data; Redis (\`SET key value NX EX 86400\`) is faster and expires keys automatically, but cannot commit atomically with your SQL writes. Many teams keep idempotency records next to the data they protect.

**Replays and caches**: a replayed response is not an HTTP cache hit; it is application-level deduplication that works for \`POST\` precisely because shared caches do not store POST responses for reuse.`,

  mistakes: [
    {
      title: "Check-then-insert in application code",
      explanation: "Two concurrent duplicates both read 'no record' and both execute. The claim must be a single atomic operation backed by a unique constraint (or Redis `SET NX`).",
      wrong: { language: "typescript", code: `const existing = await db.findKey(clientId, key);
if (!existing) {
  await chargeCard(body);            // both instances get here
  await db.insertKey(clientId, key, response);
}` },
      right: { language: "typescript", code: `const claimed = await db.query(
  "INSERT INTO idempotency_keys (client_id, key, fingerprint) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING key",
  [clientId, key, fp],
);
if (claimed.rowCount === 1) await chargeCard(body); // exactly one winner` },
    },
    {
      title: "Keys that are global instead of per client",
      explanation: "If keys are looked up globally, a second customer who happens to (or deliberately) sends the same key gets the first customer's stored response, leaking data. Always scope by authenticated client or tenant.",
    },
    {
      title: "Ignoring the payload when a key is reused",
      explanation: "Replaying the stored response for a different body hides client bugs (for example a cart UI reusing one key for every checkout). Compare a fingerprint and return 422 on mismatch.",
    },
    {
      title: "Generating a new key on every retry",
      explanation: "A key generated inside the retry loop defeats the mechanism: every attempt looks like a new operation. Generate the key once per logical operation, before the first attempt.",
      wrong: { language: "javascript", code: `for (let attempt = 0; attempt < 3; attempt++) {
  await fetch(url, { method: "POST", headers: { "Idempotency-Key": crypto.randomUUID() }, body });
}` },
      right: { language: "javascript", code: `const key = crypto.randomUUID(); // once per operation
for (let attempt = 0; attempt < 3; attempt++) {
  await fetch(url, { method: "POST", headers: { "Idempotency-Key": key }, body });
}` },
    },
    {
      title: "Storing the outcome of failures that happened before execution",
      explanation: "If a 429 or 401 is stored against the key, every retry replays the rejection even after the client fixed its credentials or waited. Only store outcomes produced after the key was claimed and the operation began.",
    },
  ],

  bestPractices: [
    "Require `Idempotency-Key` on endpoints with real-world side effects (payments, orders, messages) and accept it on every POST.",
    "Scope keys per authenticated client or tenant and enforce uniqueness with a database constraint.",
    "Fingerprint method, path and canonical body; answer 422 for a reused key with a different payload and 409 while the original is in flight.",
    "Store the final response once execution has started and replay it byte-for-byte, including `Location`.",
    "Commit the idempotency record in the same transaction as the business change, or use recovery points for multi-step external calls.",
    "Pass the key through to downstream providers that support idempotency so the whole chain deduplicates.",
    "Document required endpoints, key format and retention (for example 24 hours) in OpenAPI and expire old records automatically.",
  ],

  interview: [
    {
      question: "A client times out on POST /payments. How do you guarantee the customer is charged exactly once?",
      answer: "Strictly, the network gives at-least-once delivery, so we make processing idempotent to get an exactly-once *effect*. The client generates an idempotency key once for the payment and resends it on every retry. The server scopes the key to the client, claims it atomically with a unique-constraint insert, executes the charge (passing the key to the payment provider too), and stores the response with the key, ideally in the same transaction. Retries with the same key and payload replay the stored 201; a concurrent duplicate gets 409; the same key with a different body gets 422.",
      level: "advanced",
    },
    {
      question: "Why compare a request fingerprint instead of only the key?",
      answer: "The key identifies an operation; the fingerprint verifies the retry is really the same operation. Without it, a client bug that reuses a key for a different request would silently receive the earlier response and believe a new order was placed. Comparing a hash of method, path and canonical body lets the server reject that with 422.",
      level: "intermediate",
    },
    {
      question: "When is an idempotency key unnecessary?",
      answer: "When the operation is naturally idempotent: PUT to a client-chosen URI, DELETE, setting absolute values rather than deltas, conditional updates with If-Match, or consumers that deduplicate by a unique business or event id. Keys are for operations that create server-side resources or trigger external side effects that cannot be expressed that way.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      id: "idem-wrap-handler",
      kind: "code",
      language: "javascript",
      title: "Wrap a handler with idempotency",
      difficulty: "medium",
      prompt: "Write `withIdempotency(handler)` that returns a new function `(req) => response`. `req` has `clientId`, `headers` (lower-case names) and `body`. If `headers[\"idempotency-key\"]` is missing, return `{ status: 400 }` without calling the handler. Otherwise scope the key by `clientId`; on the first request call `handler(req)`, store and return its response; on a repeat with the same body (compare `JSON.stringify(req.body)`) return the stored response without calling the handler; with a different body return `{ status: 422 }`.",
      requirements: ["Handler runs at most once per client + key", "Keys are scoped by clientId", "400 for a missing key, 422 for a different body", "Synchronous handler is fine"],
      starter: `function withIdempotency(handler) {
  return function (req) {
    return handler(req);
  };
}`,
      solution: `function withIdempotency(handler) {
  const store = new Map();
  return function (req) {
    const key = req.headers["idempotency-key"];
    if (!key) return { status: 400 };
    const scoped = req.clientId + ":" + key;
    const fp = JSON.stringify(req.body);
    const hit = store.get(scoped);
    if (hit) return hit.fp === fp ? hit.response : { status: 422 };
    const response = handler(req);
    store.set(scoped, { fp, response });
    return response;
  };
}`,
      tests: [
        { description: "replays without re-running the handler", call: `(() => { let n = 0; const h = withIdempotency(() => ({ status: 201, id: ++n })); const r = { clientId: "a", headers: { "idempotency-key": "k" }, body: { x: 1 } }; return [h(r), h(r), n]; })()`, expected: [{ status: 201, id: 1 }, { status: 201, id: 1 }, 1] },
        { description: "missing key returns 400", call: `(() => { let n = 0; const h = withIdempotency(() => ({ status: 201, id: ++n })); return [h({ clientId: "a", headers: {}, body: {} }), n]; })()`, expected: [{ status: 400 }, 0] },
        { description: "different body returns 422", call: `(() => { const h = withIdempotency(() => ({ status: 201 })); h({ clientId: "a", headers: { "idempotency-key": "k" }, body: { x: 1 } }); return h({ clientId: "a", headers: { "idempotency-key": "k" }, body: { x: 2 } }); })()`, expected: { status: 422 } },
        { description: "keys are scoped per client", call: `(() => { let n = 0; const h = withIdempotency(() => ({ status: 201, id: ++n })); h({ clientId: "a", headers: { "idempotency-key": "k" }, body: {} }); return h({ clientId: "b", headers: { "idempotency-key": "k" }, body: {} }); })()`, expected: { status: 201, id: 2 }, hidden: true },
      ],
      hints: ["Keep a Map inside the closure, keyed by something that combines clientId and the key.", "Store `{ fp, response }` where `fp = JSON.stringify(req.body)`; on a hit compare fingerprints before replaying."],
      explanation: "The wrapper separates the deduplication concern from business logic, exactly like the Express middleware in the examples. Scoping prevents cross-tenant leaks and the fingerprint turns key misuse into a clear 422 instead of a silent wrong answer.",
    },
    {
      id: "idem-async-inflight",
      kind: "code",
      language: "javascript",
      title: "Handle in-flight duplicates and failures",
      difficulty: "hard",
      prompt: "Write `createIdempotentRunner()` returning `run(key, operation)`, where `operation` is an async function. The first call for a key runs the operation and resolves with `{ status: \"ok\", value }`. A call while that key is still running resolves immediately with `{ status: \"conflict\" }` (409). A call after success resolves with the stored `{ status: \"ok\", value }` without running the operation. If the operation throws, `run` resolves with `{ status: \"error\" }` and the key is released, so the next call runs the operation again.",
      requirements: ["Mark the key in progress before awaiting", "Never run the operation twice concurrently for one key", "Release the key on failure", "Replay stored successes"],
      starter: `function createIdempotentRunner() {
  return async function run(key, operation) {
    const value = await operation();
    return { status: "ok", value };
  };
}`,
      solution: `function createIdempotentRunner() {
  const records = new Map();
  return async function run(key, operation) {
    const rec = records.get(key);
    if (rec && rec.state === "running") return { status: "conflict" };
    if (rec && rec.state === "done") return rec.result;
    records.set(key, { state: "running" });
    try {
      const value = await operation();
      const result = { status: "ok", value };
      records.set(key, { state: "done", result });
      return result;
    } catch {
      records.delete(key);
      return { status: "error" };
    }
  };
}`,
      tests: [
        { description: "concurrent duplicate gets conflict", call: `(async () => { const run = createIdempotentRunner(); let n = 0; const op = () => new Promise((r) => setTimeout(() => r(++n), 20)); const a = run("k", op); const b = await run("k", op); return [b, await a, n]; })()`, expected: [{ status: "conflict" }, { status: "ok", value: 1 }, 1] },
        { description: "replays after success", call: `(async () => { const run = createIdempotentRunner(); let n = 0; const op = async () => ++n; await run("k", op); return [await run("k", op), n]; })()`, expected: [{ status: "ok", value: 1 }, 1] },
        { description: "failure releases the key", call: `(async () => { const run = createIdempotentRunner(); let n = 0; const op = async () => { n++; if (n === 1) throw new Error("boom"); return n; }; const first = await run("k", op); const second = await run("k", op); return [first, second]; })()`, expected: [{ status: "error" }, { status: "ok", value: 2 }] },
        { description: "different keys run independently", call: `(async () => { const run = createIdempotentRunner(); const op = async () => "x"; return [await run("a", op), await run("b", op)]; })()`, expected: [{ status: "ok", value: "x" }, { status: "ok", value: "x" }], hidden: true },
      ],
      hints: ["Record a `running` state synchronously, before the first `await`.", "Use try/catch: on success store `{ state: 'done', result }`; on failure delete the record and return `{ status: 'error' }`."],
      explanation: "Writing the in-progress marker before any await is the single-process equivalent of the atomic database claim. Releasing the key on failure keeps a transient error from being replayed forever, while successes are replayed so retries never repeat side effects.",
    },
    {
      id: "idem-design",
      kind: "self-check",
      language: "text",
      title: "Design idempotency for a transfers API",
      difficulty: "hard",
      prompt: "A banking API exposes `POST /transfers` (moves money between two accounts in your database) and `POST /payouts` (calls an external payment provider that supports its own idempotency keys). Mobile clients on flaky networks retry for up to 6 hours. Describe the client rules, storage schema, request flow, error responses and retention.",
      requirements: ["Client key generation and reuse", "Schema and scope", "Flow for both endpoints", "Errors and retention"],
      checklist: [
        "Clients generate one UUID per transfer, persist it locally and reuse it on every retry",
        "Records are keyed by (client_id, key) with a unique constraint and store a fingerprint, state and the response",
        "For `/transfers`, the key record, both balance updates and the stored response commit in one transaction",
        "For `/payouts`, the same key (or a derived one) is passed to the provider and the record tracks recovery points",
        "400 for a missing key, 422 for a payload mismatch, 409 while in progress",
        "Retention is at least the 6-hour retry window (for example 24 hours) with automatic cleanup",
      ],
      solution: `Client: key = UUID v4 created when the user confirms the transfer; stored with the pending transfer in local storage; reused for every retry, new key only for a new transfer.
Schema: idempotency_keys(client_id, key, fingerprint, state, recovery_point, status, body, locked_at, created_at), PK (client_id, key).
POST /transfers: BEGIN; INSERT key ON CONFLICT DO NOTHING; if inserted -> debit, credit, insert transfer row, UPDATE key SET state='completed', status=201, body=...; COMMIT. If not inserted: mismatch -> 422; in_progress -> 409 + Retry-After; completed -> replay.
POST /payouts: claim key (state started) -> call provider with Idempotency-Key = our key -> record recovery_point 'provider_charged' with provider id -> write payout row and response -> completed. A retry resumes from the last recovery point; the provider deduplicates its side.
Errors: 400 missing/invalid key, 422 payload mismatch, 409 in flight; problem+json bodies.
Retention: 24 h (covers 6 h retries with margin); nightly DELETE WHERE created_at < now() - interval '24 hours'; locked records older than 5 min may be taken over.`,
      hints: ["Separate the purely local transaction from the one that calls an external system.", "What happens if the server crashes right after the provider charged the card but before you stored the response?"],
      explanation: "Local operations get exactly-once effects from a single transaction; operations spanning systems need key propagation and recovery points. The error codes and retention are part of the public contract and belong in the documentation.",
    },
  ],

  quiz: [
    {
      id: "q-idem-why",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Why does a client need an idempotency key to retry `POST /payments` but not `PUT /payments/123`?",
      options: [
        "POST bodies are larger",
        "PUT is idempotent by definition; POST is not, so a blind POST retry may create a second payment",
        "PUT responses are cached by CDNs",
        "Servers ignore retried PUT requests",
      ],
      answer: 1,
      explanation: "Repeating a PUT leaves the same state; repeating a POST may create another resource. The key gives POST retries the same safety.",
    },
    {
      id: "q-idem-codes",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A client sends `Idempotency-Key: \"k1\"` with `{ \"amount\": 500 }`, then the same key with `{ \"amount\": 700 }`. What should the server return for the second request?",
      options: ["The stored 201 from the first request", "409 Conflict", "422 Unprocessable Content", "A new 201 for 700"],
      answer: 2,
      optionNotes: ["Replaying would tell the client its 700 payment succeeded when it did not.", "409 is for a duplicate that is still being processed.", null, "That would defeat the purpose of the key."],
      explanation: "Reusing a key with a different payload is client misuse; the IETF draft recommends 422.",
    },
    {
      id: "q-idem-race",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "What is the bug in this handler running on four instances?",
      code: { language: "javascript", code: `const row = await db.get("SELECT * FROM idem WHERE key = $1", [key]);
if (row) return replay(row);
const result = await createOrder(body);
await db.run("INSERT INTO idem (key, response) VALUES ($1, $2)", [key, result]);
return result;` },
      options: [
        "Nothing, the SELECT prevents duplicates",
        "Two concurrent duplicates can both miss the SELECT and both create an order; the key is also not scoped per client",
        "INSERT should be UPDATE",
        "Replays should return 409",
      ],
      answer: 1,
      explanation: "Check-then-act races across instances. Claim the key first with a unique constraint, scoped by client, before executing.",
    },
    {
      id: "q-idem-store-429",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A request was rejected with 429 before the operation started. The server should store that 429 against the idempotency key so retries get the same answer.",
      answer: false,
      explanation: "The operation never ran. Storing the rejection would make every retry fail even after the rate limit resets; only outcomes produced after execution begins are stored.",
    },
    {
      id: "q-idem-header",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which request header name does the IETF draft standardise for idempotency keys?",
      accepted: ["Idempotency-Key", "idempotency-key"],
      explanation: "`Idempotency-Key`, defined by the IETF HTTPAPI working group draft and used by Stripe, Adyen and many others.",
    },
  ],

  recap: [
    "A timed-out POST is ambiguous: the server may or may not have acted. Idempotency keys make retrying it safe.",
    "Clients create one key per logical operation and reuse it on every retry.",
    "Servers scope keys per client, fingerprint the request, claim the key atomically, execute once and replay the stored response.",
    "Errors: 400 missing key, 422 key reused with a different payload, 409 original still in progress.",
    "Store outcomes only after execution starts, commit them with the business change, pass keys to downstream providers and expire records after the retry window.",
    "Prefer natural idempotency (PUT to client-chosen ids, absolute updates, If-Match) when the design allows it.",
  ],

  flashcards: [
    { id: "fc-idem-what", kind: "definition", front: "Idempotency key", back: "A client-generated unique value per logical operation, sent in `Idempotency-Key`; the server executes once per key and replays the stored response." },
    { id: "fc-idem-codes", kind: "syntax", front: "Idempotency-Key error statuses", back: "400 missing key, 422 same key with different payload, 409 same key still processing." },
    { id: "fc-idem-claim", kind: "interview", front: "How do you claim a key atomically in PostgreSQL?", back: "`INSERT ... ON CONFLICT (client_id, key) DO NOTHING RETURNING key`; only one concurrent request gets a row back." },
    { id: "fc-idem-retry", kind: "mistake", front: "Generating a fresh UUID inside the retry loop", back: "Each attempt looks like a new operation, so duplicates happen. Create the key once, before the first attempt." },
  ],

  references: [
    { label: "IETF draft: The Idempotency-Key HTTP Header Field", url: "https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/" },
    { label: "Stripe API: Idempotent requests", url: "https://docs.stripe.com/api/idempotent_requests" },
    { label: "RFC 9110: Idempotent methods", url: "https://www.rfc-editor.org/rfc/rfc9110#section-9.2.2" },
    { label: "PostgreSQL 17: INSERT ... ON CONFLICT", url: "https://www.postgresql.org/docs/17/sql-insert.html#SQL-ON-CONFLICT" },
  ],
};

export default idempotencyKeys;
