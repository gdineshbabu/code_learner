import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Design an e-commerce platform                                    */
/* -------------------------------------------------------------------------- */

const ecommerce: Lesson = {
  slug: "design-e-commerce-platform",
  title: "Case Study: Design an E-commerce Platform",
  level: "advanced",
  minutes: 60,
  summary: "Design a large online store end to end: catalog and search, cart, checkout with inventory reservations that never oversell, an order/payment saga with idempotent payments, and flash-sale protection.",
  objectives: [
    "Turn an e-commerce brief into functional/non-functional requirements and traffic estimates",
    "Prevent overselling with conditional decrements and time-limited reservations",
    "Coordinate order, inventory, payment and shipping with a saga and compensations",
    "Make payment calls safe to retry with idempotency keys",
    "Protect checkout during flash sales with a waiting room, rate limits and caching",
  ],
  keyConcepts: ["Catalog vs transactional data", "Inventory reservation with TTL", "Conditional (atomic) decrement", "Saga and compensation", "Idempotency key", "Outbox pattern", "Waiting room", "CDN for product pages"],

  what: `An **e-commerce platform** lets customers browse a catalog, search, add items to a cart, check out and pay, and then track the order through fulfilment. Behind those few screens sit very different workloads:

- **Browsing and search**: enormous read volume, tolerant of slightly stale data (a price updated 30 seconds ago is fine on a listing page).
- **Cart**: per-user, write-heavy, must survive across devices but can lose an item in a rare failure without disaster.
- **Checkout, inventory and payment**: low volume but **correctness-critical**: never sell stock you do not have, never charge a customer twice, never lose a paid order.

Designing the platform is mostly about **separating these workloads** so each gets the right consistency, storage and scaling strategy.`,

  why: `E-commerce is a classic interview problem because it forces you to mix eventually consistent, read-heavy paths with strongly consistent, money-moving paths in one product.

- Overselling a limited item produces cancelled orders, angry customers and support cost; double-charging produces chargebacks and regulatory trouble.
- Traffic is extremely spiky: Black Friday or a limited sneaker drop can bring 10–100× normal load in minutes, concentrated on a handful of products.
- Checkout spans several services (inventory, payments, shipping, notifications) and external providers that time out, so you need a way to keep them consistent **without** a distributed transaction.`,

  how: `The design separates **read paths** from the **transactional path**:

1. **Catalog + search** (read path): product data lives in a primary database and is copied into a search index (Elasticsearch/OpenSearch) and caches. Product pages are rendered from cache and served through a **CDN**; images come from object storage via the CDN.
2. **Cart service**: a key-value store keyed by user or session (e.g. DynamoDB or Redis with persistence). Prices are re-validated at checkout, never trusted from the cart.
3. **Checkout** creates an order in \`PENDING\` state and runs a **saga**: reserve inventory → authorise payment → confirm order → (asynchronously) create shipment and send notifications. If a step fails, earlier steps are **compensated** (release reservation, void the authorisation).
4. **Inventory** uses a **conditional decrement** (\`UPDATE … SET available = available - :q WHERE sku = :s AND available >= :q\`) so two buyers can never both take the last unit, and **reservations with a TTL** so abandoned checkouts return stock automatically.
5. **Payments** are called with an **idempotency key** (usually the order id + attempt). Retries after a timeout return the stored result instead of charging again.
6. Every state change is written together with an event in the same database transaction (**transactional outbox**), and a relay publishes it to a message broker for shipping, email and analytics.
7. During **flash sales**, a waiting room admits users to checkout at the rate inventory and payments can handle; everyone else gets an honest queue position or a "sold out" page served from cache.`,

  subtopics: [
    {
      title: "Requirements and estimates",
      body: `**Functional:** browse and search products; view product page with price and availability; manage a cart; check out and pay; view order history and status; sellers/admins update catalog and stock.

**Non-functional:**

| Requirement | Target |
|---|---|
| Browse/search availability | 99.95%, p99 < 300 ms |
| Checkout availability | 99.99% (each failure loses revenue) |
| Inventory correctness | Never oversell (strong consistency per SKU) |
| Payment correctness | Exactly one charge per order (idempotent) |
| Order durability | No acknowledged order lost (RPO = 0) |
| Peak | 10× normal traffic during sales |

**Out of scope:** recommendations, seller payouts, returns, fraud models (mention as integration points).

**Estimates (20M DAU):** 30 product views per user/day → 600M views/day ≈ **6,900 QPS** average, ~70k at a 10× sale peak. 3% conversion → 600k orders/day ≈ **7 orders/s**, ~70/s at peak. Browse-to-order ratio ≈ **1,000:1**, so read paths dominate infrastructure while order paths dominate correctness. Catalog: 50M products × 5 KB ≈ 250 GB of metadata (fits a replicated relational database); 8 images × 200 KB each ≈ 80 TB in object storage behind a CDN.`,
    },
    {
      title: "API design",
      body: `\`\`\`text
GET  /products?query=&category=&cursor=      -> { items[], nextCursor }   (search service)
GET  /products/{productId}                   -> product, price, availability hint
PUT  /carts/{cartId}/items/{sku}  {qty}      -> cart
POST /checkout  {cartId, addressId, paymentMethodId}
     Idempotency-Key: <uuid>                 -> 202 { orderId, status: "PENDING" }
GET  /orders/{orderId}                       -> { status, items, total, timeline[] }
POST /payments/webhook                        <- provider callbacks (signed)
\`\`\`

Checkout returns **202 Accepted** with an order id because payment and reservation can take seconds; the client polls or receives a push when the order becomes \`CONFIRMED\` or \`FAILED\`. The \`Idempotency-Key\` header lets a client retry a timed-out checkout without creating two orders.`,
    },
    {
      title: "Data model",
      body: `| Entity | Store | Key / notes |
|---|---|---|
| \`products\` (title, attributes, seller) | PostgreSQL + search index + cache | \`product_id\`; denormalised into search docs |
| \`prices\` | PostgreSQL | \`(sku, currency, valid_from)\`; history kept for orders |
| \`inventory\` | PostgreSQL (or DynamoDB) | \`sku\` → \`on_hand\`, \`reserved\`, \`available\`; conditional updates |
| \`reservations\` | same DB as inventory | \`reservation_id\`, \`sku\`, \`qty\`, \`expires_at\`, \`status\` |
| \`carts\` | DynamoDB / Redis | \`cart_id\` → items; TTL 30 days |
| \`orders\`, \`order_items\` | PostgreSQL, sharded by \`customer_id\` at scale | order captures **price at purchase time** |
| \`payments\` | PostgreSQL | \`idempotency_key\` UNIQUE, provider ids, status |
| \`outbox\` | same DB as the writer | events awaiting publication |

Orders copy the price and product title at purchase time: later catalog edits must never change a past invoice.`,
    },
    {
      title: "High-level architecture",
      body: `\`\`\`text
                  +---------- CDN (product pages, images, static assets) ----------+
Client ---------->|                                                                |
                  +--> API Gateway (auth, rate limits) --+--> Catalog svc --> Cache --> Catalog DB
                                                         |        '--> Search index (async from CDC)
                                                         +--> Cart svc --> KV store
                                                         +--> Waiting room (sales only)
                                                         '--> Checkout / Order svc --> Orders DB + outbox
                                                                   |  saga
                                          +------------------------+---------------------+
                                          v                        v                     v
                                   Inventory svc            Payment svc ---------> Payment provider
                                  (reservations)          (idempotency keys)        (webhooks back)
                                          '------ events via broker (Kafka/SQS) ------> Shipping, Email, Analytics
\`\`\`

| Path | Consistency | Scaling lever |
|---|---|---|
| Browse / search | Eventual (seconds) | CDN, cache, read replicas, search shards |
| Cart | Read-your-writes per user | Partition by cart id |
| Inventory | Strong per SKU | Conditional updates, shard by SKU |
| Orders / payments | Strong per order | Shard by customer id, idempotency |`,
    },
    {
      title: "Deep dive: inventory without overselling",
      body: `The bug to avoid is **read-check-write**: two requests read \`available = 1\`, both decide there is stock, both write \`0\`, and two orders exist for one unit.

Fixes, from simplest to most scalable:

1. **Conditional update** in one statement: \`UPDATE inventory SET available = available - 1 WHERE sku = 'X' AND available >= 1\`. If the affected row count is 0, the item is sold out. The database row lock serialises the updates.
2. **Reservations with TTL**: at checkout start, move units from \`available\` to a reservation that expires after 10–15 minutes. Payment success confirms it; failure or expiry releases it. Customers are not blocked by abandoned carts forever.
3. **Hot SKU sharding**: a single hot row (a sale item) caps throughput at a few thousand updates/s. Split stock into *N* sub-buckets (\`sku#0 … sku#9\`, each holding a share), pick one at random and fall back to others when empty; or pre-allocate stock tokens in Redis and decrement atomically with \`DECR\` / Lua.

> [!WARNING]
> Do not keep stock only in a cache. A Redis counter is fine as a fast **gate** in front of the database, but the source of truth must be durable and reconciled.`,
    },
    {
      title: "Deep dive: checkout saga and idempotent payments",
      body: `A checkout touches several services with their own databases, so a single ACID transaction is impossible. A **saga** is a sequence of local transactions, each with a **compensating action**:

| Step | Action | Compensation |
|---|---|---|
| 1 | Create order \`PENDING\` | Mark \`CANCELLED\` |
| 2 | Reserve inventory | Release reservation |
| 3 | Authorise payment | Void authorisation / refund |
| 4 | Confirm order, capture payment | — (point of no return) |
| 5 | Create shipment, send email | Retried until success (async) |

An **orchestrator** (the order service, or a workflow engine such as Temporal or AWS Step Functions) records which steps completed so it can resume after a crash.

The payment step is called with an **idempotency key**. The payment service stores \`(key → request fingerprint, result)\`. A retry with the same key and the same request returns the stored result without charging again; the same key with a *different* request is rejected because it signals a client bug. Card networks and providers such as Stripe expose the same idea in their APIs.`,
    },
    {
      title: "Flash sales, caching and failure modes",
      body: `**Flash sales.** Ten thousand units, two million people. Protect the core:

- Serve product and "sold out" pages from **CDN/cache**; the inventory number shown is a hint, refreshed every few seconds.
- Put a **waiting room** in front of checkout that admits users at a fixed rate (tokens issued in arrival order); close it the moment stock reaches zero.
- **Rate-limit** per user and per IP to blunt bots; require login.
- Pre-scale (warm caches, extra instances) because autoscaling reacts in minutes.

**Failure modes:**

| Failure | Effect | Mitigation |
|---|---|---|
| Payment provider timeout | Unknown whether charged | Idempotent retry; reconcile via webhook and provider query |
| Order service crashes mid-saga | Reservation held, payment authorised | Persisted saga state; resume on restart; reservation TTL |
| Broker down | Emails/shipments delayed | Outbox rows stay in DB and are published later |
| Search index lag | New product not searchable yet | Acceptable; product page reads source of truth |
| Hot SKU row contention | Checkout latency spikes | Bucketed stock, Redis gate, waiting room |
| Cache stampede on sale start | DB overload | Pre-warm, request coalescing, stale-while-revalidate |`,
    },
  ],

  syntax: {
    body: "The two SQL statements at the heart of inventory correctness. Both are single atomic statements; the application checks the affected row count.",
    code: {
      language: "sql",
      code: `-- Reserve: succeeds only if enough stock is available
UPDATE inventory
   SET available = available - 2, reserved = reserved + 2
 WHERE sku = 'SKU-123' AND available >= 2;          -- 0 rows => sold out

INSERT INTO reservations (reservation_id, sku, qty, expires_at, status)
VALUES ('res-9f1', 'SKU-123', 2, now() + interval '15 minutes', 'HELD');

-- Expiry job (or lazy check): return stock from abandoned checkouts
WITH expired AS (
  UPDATE reservations SET status = 'EXPIRED'
   WHERE status = 'HELD' AND expires_at < now()
  RETURNING sku, qty
)
UPDATE inventory i
   SET available = i.available + e.total, reserved = i.reserved - e.total
  FROM (SELECT sku, sum(qty) AS total FROM expired GROUP BY sku) e
 WHERE i.sku = e.sku;`,
    },
  },

  examples: [
    {
      id: "oversell-race",
      title: "The overselling race and the atomic fix",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

// Read, then decide, then write: two requests interleave between the steps.
async function naiveBuy(db, user) {
  const stock = db.stock;        // SELECT available FROM inventory ...
  await tick();                  // network round trip, other work
  if (stock > 0) {
    db.stock = stock - 1;        // UPDATE inventory SET available = <value read earlier - 1>
    db.orders.push(user);
    return user + " bought";
  }
  return user + " sold out";
}

// Check and decrement in ONE atomic step, like
// UPDATE inventory SET available = available - 1 WHERE sku = ? AND available >= 1
async function atomicBuy(db, user) {
  await tick();
  if (db.stock >= 1) {
    db.stock -= 1;
    db.orders.push(user);
    return user + " bought";
  }
  return user + " sold out";
}

const naive = { stock: 1, orders: [] };
console.log(await Promise.all([naiveBuy(naive, "alice"), naiveBuy(naive, "bob")]));
console.log("naive  -> stock:", naive.stock, "orders:", naive.orders.length);

const safe = { stock: 1, orders: [] };
console.log(await Promise.all([atomicBuy(safe, "alice"), atomicBuy(safe, "bob")]));
console.log("atomic -> stock:", safe.stock, "orders:", safe.orders.length);`,
      expectedOutput: `[ 'alice bought', 'bob bought' ]
naive  -> stock: 0 orders: 2
[ 'alice bought', 'bob sold out' ]
atomic -> stock: 0 orders: 1
`,
      explanation: "Both naive buyers read `stock = 1` before either writes, so both succeed and one unit is sold twice. The atomic version checks and decrements with no gap in between; in a database that is one `UPDATE … WHERE available >= 1` statement, protected by the row lock. JavaScript's single thread makes the synchronous block atomic here; in a real system the database provides that guarantee.",
    },
    {
      id: "ecommerce-estimates",
      title: "Back-of-the-envelope numbers for a 20M DAU store",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const DAY = 86400;
const dau = 20e6;
const viewsPerUser = 30;
const conversion = 0.03;   // 3% of daily users place an order
const peakFactor = 10;     // sale day

const viewQps = (dau * viewsPerUser) / DAY;
const orderQps = (dau * conversion) / DAY;

console.log("product views:", Math.round(viewQps), "QPS avg,", Math.round(viewQps * peakFactor), "peak");
console.log("orders:", orderQps.toFixed(1), "/s avg,", Math.round(orderQps * peakFactor), "/s peak");
console.log("views per order:", Math.round(viewQps / orderQps));

const products = 50e6;
console.log("catalog metadata:", (products * 5e3) / 1e9, "GB");
console.log("product images:", (products * 8 * 200e3) / 1e12, "TB");`,
      expectedOutput: `product views: 6944 QPS avg, 69444 peak
orders: 6.9 /s avg, 69 /s peak
views per order: 1000
catalog metadata: 250 GB
product images: 80 TB`,
      explanation: "The numbers split the design in two. ~70k peak view QPS needs CDN + cache + search replicas; ~70 orders/s at peak is easily handled by a single well-indexed relational primary, so the order path should optimise for **correctness**, not throughput. 250 GB of metadata fits one database; 80 TB of images belongs in object storage.",
    },
    {
      id: "checkout-saga",
      title: "A checkout saga with compensations",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `async function checkoutSaga(order, steps) {
  const completed = [];
  for (const step of steps) {
    try {
      await step.run(order);
      console.log("ok   " + step.name);
      completed.push(step);
    } catch (err) {
      console.log("FAIL " + step.name + ": " + err.message);
      // Compensate in reverse order
      for (const done of completed.reverse()) {
        await done.undo(order);
        console.log("undo " + done.name);
      }
      return "CANCELLED";
    }
  }
  return "CONFIRMED";
}

const steps = [
  { name: "reserveInventory", run: async () => {}, undo: async () => {} },
  { name: "authorisePayment", run: async () => {}, undo: async () => {} },
  {
    name: "bookCarrier",
    run: async () => { throw new Error("no carrier capacity"); },
    undo: async () => {},
  },
];

const status = await checkoutSaga({ id: "o-1001" }, steps);
console.log("order o-1001:", status);`,
      expectedOutput: `ok   reserveInventory
ok   authorisePayment
FAIL bookCarrier: no carrier capacity
undo authorisePayment
undo reserveInventory
order o-1001: CANCELLED`,
      explanation: "Each step is a local transaction in its own service; a failure triggers compensations for completed steps in reverse order (void the payment authorisation, then release the reservation). Real orchestrators persist `completed` after every step so a crashed orchestrator can resume, and compensations themselves are retried until they succeed, so they must be idempotent.",
    },
    {
      id: "flash-sale-waiting-room",
      title: "Real-world: a flash-sale waiting room",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// 200,000 people arrive for 1,000 units. The waiting room admits users to
// checkout at a fixed rate and closes as soon as stock reaches zero.
function flashSale({ units, arrivals, admitPerSecond }) {
  let stock = units;
  let seconds = 0;
  let admitted = 0;
  let next = 0; // queue position of the next user to admit
  while (next < arrivals && stock > 0) {
    seconds++;
    const end = Math.min(next + admitPerSecond, arrivals);
    for (; next < end && stock > 0; next++) {
      admitted++;
      if (next % 2 === 0) stock--; // about half of admitted users complete checkout
    }
  }
  return {
    seconds,
    admitted,
    sold: units - stock,
    toldSoldOut: arrivals - admitted,
    peakCheckoutQps: admitPerSecond,
  };
}

console.log(flashSale({ units: 1000, arrivals: 200000, admitPerSecond: 500 }));`,
      expectedOutput: `{ seconds: 4, admitted: 1999, sold: 1000, toldSoldOut: 198001, peakCheckoutQps: 500 }`,
      explanation: "Without the waiting room, 200,000 users would hit inventory and payment services at once for a single hot row. With it, checkout sees a steady 500 users/s, everything sells in about four seconds, and the remaining 198,001 users are told \"sold out\" by a cached page that never touches the database. Real waiting rooms (e.g. Cloudflare Waiting Room, Queue-it) issue signed tokens so users cannot skip the queue.",
    },
  ],

  visualization: {
    id: "aws-architecture",
    caption: "Map the e-commerce design onto managed services: CloudFront for product pages and images, API Gateway/ALB in front of stateless services, ElastiCache for catalog reads, RDS/Aurora for orders and inventory, SQS/EventBridge for saga events. Notice which arrows are synchronous (checkout) and which are asynchronous (shipping, email).",
  },

  internals: `### Why a saga, not a distributed transaction?

Two-phase commit (2PC) across inventory, payments and orders would hold locks in every participant while waiting for the slowest one (often an external payment provider that can take seconds), and a coordinator crash can leave participants blocked. External providers do not participate in 2PC at all. Sagas accept **temporary inconsistency** (stock reserved but payment not yet authorised) in exchange for availability, and make every intermediate state explicit and recoverable.

### The transactional outbox

The order service must both update its database and publish an \`OrderConfirmed\` event. Doing these separately risks one succeeding without the other (the "dual write" problem). Instead it inserts the event into an \`outbox\` table **in the same transaction** as the order update. A relay (a poller, or change-data-capture such as Debezium reading the WAL) publishes outbox rows to the broker and marks them sent. Delivery is at-least-once, so consumers deduplicate by event id.

### How payment idempotency is stored

\`payments.idempotency_key\` has a UNIQUE constraint. The handler inserts a row with status \`IN_PROGRESS\` first; a concurrent duplicate fails the insert and waits or returns 409. After the provider responds, the row stores the final result. If the process crashes after the provider charged but before saving, the next retry with the same key asks the provider (which is also idempotent on the same key) and records the result. Keys typically expire after 24 hours to bound storage.

### Hot rows

A single row in PostgreSQL can absorb on the order of a few thousand conditional updates per second, because each update must acquire the row lock and write WAL. Sale items concentrate all traffic on one row, so production systems split stock across buckets or front it with an atomic counter in Redis (a Lua script that checks and decrements in one step), reconciling to the database asynchronously.

> [!NOTE]
> Card payments usually separate **authorisation** (hold funds) from **capture** (move money). Authorise during checkout, capture on shipment or confirmation; voiding an authorisation is cheaper and faster for the customer than a refund.`,

  mistakes: [
    {
      title: "Read-check-write on inventory",
      explanation: "Reading stock, checking it in application code and writing a new value lets concurrent checkouts oversell. Use a single conditional update and check the affected row count.",
      wrong: { language: "javascript", code: `const { available } = await db.one("SELECT available FROM inventory WHERE sku = $1", [sku]);\nif (available >= qty) {\n  await db.none("UPDATE inventory SET available = $1 WHERE sku = $2", [available - qty, sku]);\n}` },
      right: { language: "javascript", code: `const res = await db.result(\n  "UPDATE inventory SET available = available - $1 WHERE sku = $2 AND available >= $1",\n  [qty, sku]\n);\nif (res.rowCount === 0) throw new SoldOutError(sku);` },
    },
    {
      title: "Retrying payments without an idempotency key",
      explanation: "A timeout does not mean the charge failed. Retrying a plain `charge()` after a timeout can bill the customer twice. Send the same idempotency key on every retry of the same logical payment.",
      wrong: { language: "javascript", code: `await retry(() => provider.charge({ amount, card }));` },
      right: { language: "javascript", code: `const key = "order-" + orderId + "-payment";\nawait retry(() => provider.charge({ amount, card }, { idempotencyKey: key }));` },
    },
    {
      title: "Trusting the price in the cart",
      explanation: "Prices and promotions change; carts can be days old and are client-influenced. Re-price every line at checkout from the pricing service and store the final price on the order.",
    },
    {
      title: "Publishing events outside the database transaction",
      explanation: "Committing the order and then calling `broker.publish()` loses the event if the process crashes in between (or publishes an event for a rolled-back order). Use a transactional outbox.",
    },
  ],

  bestPractices: [
    "Separate the read-heavy catalog path (cache, CDN, search) from the correctness-critical order path (strongly consistent database).",
    "Enforce stock with conditional updates and time-limited reservations; never with read-check-write.",
    "Model checkout as an explicit state machine driven by a persisted saga, with idempotent compensations.",
    "Attach idempotency keys to every payment call and to the client's checkout request.",
    "Publish domain events through a transactional outbox and make consumers deduplicate by event id.",
    "Snapshot price, tax and product title onto the order at purchase time.",
    "Prepare for sales: pre-warm caches, pre-scale, add a waiting room and per-user rate limits.",
  ],

  interview: [
    {
      question: "How do you guarantee you never sell more units than you have?",
      answer: "Make the stock check and decrement a single atomic operation: `UPDATE inventory SET available = available - q WHERE sku = s AND available >= q` and treat zero affected rows as sold out. Add reservations with a TTL so abandoned checkouts release stock, a reconciliation job comparing reserved/confirmed units, and for hot SKUs split stock into buckets or use an atomic Redis gate in front of the database.",
      level: "intermediate",
    },
    {
      question: "The payment provider times out during checkout. What do you do?",
      answer: "Treat the outcome as unknown, not failed. Keep the order in `PAYMENT_PENDING`, retry with the same idempotency key (the provider returns the original result if the first attempt succeeded), and also listen for the provider's webhook. A reconciliation job queries the provider for orders stuck in pending. Only after a definitive failure do you release the reservation and mark the order failed.",
      level: "advanced",
    },
    {
      question: "Why use a saga instead of a distributed transaction for checkout?",
      answer: "The participants are independent services and external providers that cannot join a 2PC protocol, and 2PC would hold locks across slow network calls and block if the coordinator fails. A saga runs local transactions with compensations, keeping each service available and making every intermediate state visible and recoverable. The trade-off is temporary inconsistency and the need to design compensations carefully.",
      level: "advanced",
    },
    {
      question: "How would you handle a flash sale of 5,000 units with 1 million interested users?",
      answer: "Serve product and sold-out pages from the CDN; require login and rate-limit per user; put a waiting room that admits users to checkout at a rate inventory and payments can sustain and closes at zero stock; gate stock with an atomic Redis counter backed by the database; pre-warm caches and pre-scale; and make the order path asynchronous (202 + status polling) so slow payments do not hold connections.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "idempotent-payment-handler",
      title: "Idempotent payment handler",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `createPaymentHandler(charge)` returning a function `handle(key, payload)`.\n\n- First call with a new `key`: call `charge(payload)`, store and return its result.\n- Same `key` and an identical payload (compare with `JSON.stringify`): return the **stored** result without calling `charge` again.\n- Same `key` with a different payload: return `{ error: \"IDEMPOTENCY_KEY_REUSED\" }` and do not charge.\n- If `charge` throws, return `{ error: \"CHARGE_FAILED\" }` and store **nothing**, so a retry with the same key may charge.",
      requirements: ["Never call `charge` twice for the same successful key", "Detect key reuse with a different payload", "Do not cache transient failures"],
      input: "handle(\"k1\", { amount: 100, currency: \"usd\" }) twice",
      expectedOutput: "Both calls return the same result; charge was called once.",
      starter: `function createPaymentHandler(charge) {
  return function handle(key, payload) {
    return charge(payload);
  };
}
`,
      hints: [
        "Keep a `Map` from key to `{ fingerprint, result }` in the closure.",
        "Compute `JSON.stringify(payload)` as the fingerprint and compare it when the key already exists.",
        "Wrap `charge` in try/catch and only `store.set` after it returns.",
      ],
      tests: [
        {
          description: "first call charges and returns the result",
          call: "createPaymentHandler((p) => ({ status: 'succeeded', amount: p.amount }))('k1', { amount: 100, currency: 'usd' })",
          expected: { status: "succeeded", amount: 100 },
        },
        {
          description: "replay returns stored result and charges once",
          call: "(() => { let calls = 0; const h = createPaymentHandler((p) => { calls++; return { status: 'succeeded', chargeId: 'ch_' + calls }; }); const a = h('k1', { amount: 100 }); const b = h('k1', { amount: 100 }); return [a, b, calls]; })()",
          expected: [{ status: "succeeded", chargeId: "ch_1" }, { status: "succeeded", chargeId: "ch_1" }, 1],
        },
        {
          description: "same key, different payload is rejected",
          call: "(() => { let calls = 0; const h = createPaymentHandler(() => { calls++; return { status: 'succeeded' }; }); h('k1', { amount: 100 }); return [h('k1', { amount: 999 }), calls]; })()",
          expected: [{ error: "IDEMPOTENCY_KEY_REUSED" }, 1],
        },
        {
          description: "different keys are independent charges",
          call: "(() => { let calls = 0; const h = createPaymentHandler(() => { calls++; return { n: calls }; }); return [h('a', { amount: 1 }), h('b', { amount: 1 }), calls]; })()",
          expected: [{ n: 1 }, { n: 2 }, 2],
        },
        {
          description: "a thrown error is not stored, so a retry can succeed",
          call: "(() => { let calls = 0; const h = createPaymentHandler(() => { calls++; if (calls === 1) throw new Error('timeout'); return { status: 'succeeded' }; }); return [h('k', { amount: 5 }), h('k', { amount: 5 }), h('k', { amount: 5 }), calls]; })()",
          expected: [{ error: "CHARGE_FAILED" }, { status: "succeeded" }, { status: "succeeded" }, 2],
          hidden: true,
        },
      ],
      solution: `function createPaymentHandler(charge) {
  const store = new Map(); // key -> { fingerprint, result }
  return function handle(key, payload) {
    const fingerprint = JSON.stringify(payload);
    const saved = store.get(key);
    if (saved) {
      if (saved.fingerprint !== fingerprint) return { error: "IDEMPOTENCY_KEY_REUSED" };
      return saved.result; // replay: no second charge
    }
    let result;
    try {
      result = charge(payload);
    } catch (err) {
      return { error: "CHARGE_FAILED" }; // not stored: the client may retry
    }
    store.set(key, { fingerprint, result });
    return result;
  };
}`,
      explanation: "The handler remembers the outcome of each key, so network retries are harmless. Comparing a fingerprint catches clients that accidentally reuse a key for a different payment, which would otherwise silently return the wrong charge. Transient failures are not stored because nothing was charged. In production the store is a database table with a UNIQUE key, an `IN_PROGRESS` state to block concurrent duplicates, and an expiry (Stripe keeps keys for 24 hours).",
    },
    {
      kind: "code",
      id: "inventory-reservations",
      title: "Inventory reservations with TTL",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `createInventory(stock, ttlMs)` where `stock` is an object like `{ tv: 2 }`. Return an object with:\n\n- `reserve(id, sku, qty, now)`: if `available(sku) >= qty` and `id` is new, move `qty` units into a reservation expiring at `now + ttlMs` and return `true`; otherwise `false`.\n- `confirm(id, now)`: if reservation `id` exists and has not expired, mark it confirmed (it never expires) and return `true`; otherwise `false`.\n- `available(sku, now)`: units not held by an active or confirmed reservation. Unknown SKUs have 0.\n\nA reservation is expired when `now >= expiresAt`. Every method first releases expired, unconfirmed reservations.",
      requirements: ["Never let total reserved exceed stock", "Release unconfirmed reservations at or after expiry", "Confirmed reservations keep their units"],
      input: "inv = createInventory({ tv: 2 }, 1000); inv.reserve(\"o1\", \"tv\", 1, 0)",
      expectedOutput: "true",
      starter: `function createInventory(stock, ttlMs) {
  return {
    reserve(id, sku, qty, now) { return false; },
    confirm(id, now) { return false; },
    available(sku, now) { return 0; },
  };
}
`,
      hints: [
        "Keep `available` counts in a copy of `stock` and a `Map` of reservations `{ sku, qty, expiresAt, confirmed }`.",
        "Write `sweep(now)` that deletes unconfirmed reservations with `expiresAt <= now` and adds their qty back.",
        "Call `sweep(now)` at the start of each method.",
      ],
      tests: [
        { description: "cannot reserve more than stock", call: "(() => { const inv = createInventory({ tv: 2 }, 1000); return [inv.reserve('o1', 'tv', 1, 0), inv.reserve('o2', 'tv', 1, 0), inv.reserve('o3', 'tv', 1, 0), inv.available('tv', 0)]; })()", expected: [true, true, false, 0] },
        { description: "expired reservations return stock", call: "(() => { const inv = createInventory({ tv: 2 }, 1000); return [inv.reserve('o1', 'tv', 2, 0), inv.available('tv', 999), inv.available('tv', 1000), inv.reserve('o2', 'tv', 2, 1000)]; })()", expected: [true, 0, 2, true] },
        { description: "confirmed reservations never expire", call: "(() => { const inv = createInventory({ tv: 2 }, 1000); return [inv.reserve('o1', 'tv', 1, 0), inv.confirm('o1', 500), inv.available('tv', 5000)]; })()", expected: [true, true, 1] },
        { description: "confirm after expiry fails", call: "(() => { const inv = createInventory({ tv: 2 }, 1000); return [inv.reserve('o1', 'tv', 2, 0), inv.confirm('o1', 1500), inv.available('tv', 1500)]; })()", expected: [true, false, 2] },
        { description: "unknown sku and duplicate id", call: "(() => { const inv = createInventory({ tv: 5 }, 1000); return [inv.reserve('o1', 'radio', 1, 0), inv.reserve('o1', 'tv', 1, 0), inv.reserve('o1', 'tv', 1, 0), inv.available('tv', 0)]; })()", expected: [false, true, false, 4], hidden: true },
      ],
      solution: `function createInventory(stock, ttlMs) {
  const available = { ...stock };
  const reservations = new Map(); // id -> { sku, qty, expiresAt, confirmed }

  function sweep(now) {
    for (const [id, r] of reservations) {
      if (!r.confirmed && r.expiresAt <= now) {
        available[r.sku] += r.qty;
        reservations.delete(id);
      }
    }
  }

  return {
    reserve(id, sku, qty, now) {
      sweep(now);
      if (reservations.has(id) || (available[sku] ?? 0) < qty) return false;
      available[sku] -= qty;
      reservations.set(id, { sku, qty, expiresAt: now + ttlMs, confirmed: false });
      return true;
    },
    confirm(id, now) {
      sweep(now);
      const r = reservations.get(id);
      if (!r) return false;
      r.confirmed = true;
      return true;
    },
    available(sku, now) {
      sweep(now);
      return available[sku] ?? 0;
    },
  };
}`,
      explanation: "The check and the decrement in `reserve` happen together, mirroring a conditional `UPDATE`. Lazy sweeping releases abandoned checkouts without a background job (production systems usually do both: a periodic job plus a check on read). A late `confirm` fails because the units may already belong to someone else, which is exactly the case where the saga must void the payment and tell the customer.",
    },
    {
      kind: "self-check",
      id: "design-ecommerce",
      title: "Design the checkout path for a 20M DAU store",
      difficulty: "expert",
      language: "text",
      prompt: "Write a complete design for an online store with 20M DAU, 50M products and Black Friday peaks of 10×. Cover requirements, estimates, APIs, data model, architecture, the checkout deep dive (inventory, saga, payments), flash-sale handling and failure modes.",
      requirements: ["Requirements with quantified NFRs", "Estimates with numbers", "API + data model", "Architecture diagram", "Checkout deep dive", "Failure modes table"],
      hints: [
        "Start from the 1,000:1 browse-to-order ratio: what does each side optimise for?",
        "Walk one order through every state: PENDING → RESERVED → PAID → CONFIRMED (and the failure branches).",
        "For every external call, ask: what if it times out after succeeding?",
      ],
      checklist: [
        "Functional and non-functional requirements, with never-oversell and exactly-once charging stated explicitly",
        "Estimates: ~7k view QPS avg / ~70k peak, ~7 orders/s avg / ~70 peak, catalog ~250 GB, images ~80 TB",
        "Checkout API is idempotent (Idempotency-Key) and returns 202 with an order id",
        "Inventory uses a conditional decrement plus reservations with a TTL",
        "Checkout is a saga with named compensations; saga state is persisted",
        "Payment calls carry an idempotency key; timeouts lead to reconciliation, not blind failure",
        "Events are published via a transactional outbox; consumers deduplicate",
        "Flash sale plan includes CDN-cached pages, waiting room, rate limits and hot-SKU handling",
        "At least four failure modes with mitigations",
      ],
      solution: `Requirements: browse/search, product page, cart, checkout+pay, order history; NFRs: browse 99.95% p99<300ms, checkout 99.99%, no overselling, exactly one charge per order, RPO=0 for orders, 10x peaks.
Estimates: 20M x 30 views = 600M/day = ~6.9k QPS (70k peak); 3% conversion = 600k orders/day = ~7/s (70/s peak); catalog 250 GB; images 80 TB in S3 + CDN.
APIs: GET /products, GET /products/{id}, PUT /carts/{id}/items/{sku}, POST /checkout (Idempotency-Key) -> 202 {orderId}, GET /orders/{id}, POST /payments/webhook.
Data: products (Postgres + OpenSearch via CDC + Redis cache), inventory(sku, available, reserved), reservations(id, sku, qty, expires_at, status), carts (DynamoDB, TTL), orders/order_items (Postgres, sharded by customer_id later), payments(idempotency_key UNIQUE), outbox.
Architecture: CDN -> API gateway (auth, rate limit) -> catalog/search/cart/checkout services; checkout orchestrates saga over inventory and payment; events via outbox -> Kafka/SQS -> shipping, email, analytics.
Checkout saga: create order PENDING -> reserve (conditional UPDATE, 15 min TTL) -> authorise payment (idempotency key order-{id}) -> confirm order + capture -> async shipment/email. Compensations: release reservation, void authorisation, mark CANCELLED. Saga state persisted; orchestrator resumes after crash.
Flash sale: product/sold-out pages from CDN, waiting room admitting N users/s, per-user limits, Redis atomic stock gate reconciled to DB, bucketed stock rows, pre-warmed caches and pre-scaled services.
Failure modes: provider timeout (pending + idempotent retry + webhook + reconciliation), orchestrator crash (persisted state + TTL), broker outage (outbox buffers), cache stampede (coalescing, stale-while-revalidate), search lag (accept, product page reads DB), hot row (buckets/gate).`,
      explanation: "Interviewers look for the split between eventually consistent browsing and strongly consistent ordering, concrete mechanisms for overselling and double-charging, and an honest failure analysis. Naming the saga's compensations and the outbox shows you understand how distributed state stays consistent without 2PC.",
    },
  ],

  quiz: [
    {
      id: "q-oversell",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Two checkouts run this code concurrently when `available = 1`. What can happen?",
      code: { language: "javascript", code: `const row = await db.one("SELECT available FROM inventory WHERE sku = $1", [sku]);\nif (row.available >= 1) {\n  await db.none("UPDATE inventory SET available = $1 WHERE sku = $2", [row.available - 1, sku]);\n  await createOrder();\n}` },
      options: ["Only one order is created", "Both orders are created and stock ends at 0", "Stock becomes -1 and one order fails", "The database throws a deadlock error"],
      answer: 1,
      explanation: "Both reads see 1, both write 0, both create an order: one unit is sold twice. A conditional `UPDATE … WHERE available >= 1` with a row-count check prevents it.",
    },
    {
      id: "q-202",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Why might `POST /checkout` return `202 Accepted` instead of `201 Created` with a final status?",
      options: ["202 is faster to send", "Payment and reservation may take seconds, so the order is processed asynchronously and the client polls or is notified", "Browsers cache 202 responses", "201 cannot include a body"],
      answer: 1,
      explanation: "202 signals that processing continues after the response. The client gets an order id and follows its status, so slow providers do not hold the HTTP connection open.",
    },
    {
      id: "q-idem-reuse",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "If a client sends the same idempotency key with a different amount, the server should process it as a new payment.",
      answer: false,
      explanation: "Reusing a key with a different request is a client bug. The server should reject it (Stripe returns an error) rather than charge or return the unrelated stored result.",
    },
    {
      id: "q-outbox",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "The order service commits an order and then publishes `OrderConfirmed` to Kafka. Occasionally emails are never sent. What is the most robust fix?",
      options: ["Publish before committing", "Retry the publish 3 times", "Write the event to an outbox table in the same transaction and relay it to Kafka", "Use a bigger Kafka cluster"],
      answer: 2,
      explanation: "The process can crash between commit and publish. The transactional outbox makes the event part of the same atomic commit; a relay publishes it at least once.",
      optionNotes: ["Publishing first can emit events for orders that then fail to commit.", "Retries do not help if the process crashes before retrying.", null, "Capacity is not the issue; atomicity is."],
    },
    {
      id: "q-sale",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which measures protect checkout during a flash sale? (Select all that apply)",
      options: ["A waiting room admitting users at a fixed rate", "Serving the product page from the CDN", "Disabling idempotency keys to save a database write", "Splitting the hot SKU's stock across several rows or an atomic Redis counter"],
      answers: [0, 1, 3],
      explanation: "Rate-controlled admission, cached reads and spreading hot-row contention all protect the core. Idempotency becomes *more* important under load, when timeouts and retries are frequent.",
    },
    {
      id: "q-price-snapshot",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "The order stores the product's price at purchase time rather than referencing the current price. One word for this technique: price ____.",
      accepted: ["snapshot", "snapshotting", "snapshots"],
      explanation: "Snapshotting price (and title, tax) onto the order keeps invoices and refunds correct when the catalog changes later.",
    },
  ],

  recap: [
    "Split the read-heavy catalog path (CDN, cache, search, eventual consistency) from the correctness-critical order path.",
    "Prevent overselling with a single conditional decrement and reservations that expire.",
    "Checkout is a saga: local transactions plus compensations, with persisted state.",
    "Payments must be idempotent: same key + same request returns the stored result; same key + different request is rejected.",
    "Publish events with a transactional outbox; consumers deduplicate.",
    "Flash sales need cached pages, a waiting room, rate limits and hot-SKU strategies.",
  ],

  flashcards: [
    { id: "fc-cond-dec", kind: "syntax", front: "SQL to take one unit only if available?", back: "`UPDATE inventory SET available = available - 1 WHERE sku = ? AND available >= 1` then check rows affected." },
    { id: "fc-saga", kind: "definition", front: "What is a saga?", back: "A sequence of local transactions across services, each with a compensating action that undoes it if a later step fails." },
    { id: "fc-idem-key", kind: "concept", front: "What does an idempotency key store?", back: "Key → request fingerprint + result. Replays return the result; a different request with the same key is rejected." },
    { id: "fc-outbox", kind: "interview", front: "How do you update the DB and publish an event atomically?", back: "Transactional outbox: insert the event in the same transaction; a relay publishes it at least once." },
    { id: "fc-timeout", kind: "mistake", front: "Payment call timed out. Failed?", back: "Unknown. Keep the order pending, retry with the same idempotency key, and reconcile via webhook/provider query." },
  ],

  references: [
    { label: "Stripe: Idempotent requests", url: "https://docs.stripe.com/api/idempotent_requests" },
    { label: "microservices.io: Saga pattern", url: "https://microservices.io/patterns/data/saga.html" },
    { label: "microservices.io: Transactional outbox", url: "https://microservices.io/patterns/data/transactional-outbox.html" },
    { label: "PostgreSQL: UPDATE", url: "https://www.postgresql.org/docs/current/sql-update.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Design a ride booking platform                                   */
/* -------------------------------------------------------------------------- */

const rideBooking: Lesson = {
  slug: "design-ride-booking-platform",
  title: "Case Study: Design a Ride Booking Platform",
  level: "advanced",
  minutes: 60,
  summary: "Design an Uber-style ride platform: ingest hundreds of thousands of driver location updates per second, find nearby drivers with geospatial indexes, dispatch reliably with a trip state machine, and price with surge.",
  objectives: [
    "Estimate location-update and ride-request load for a global ride platform",
    "Explain geohash, quadtree and H3 indexing and search a cell plus its neighbours",
    "Design matching/dispatch that never assigns one driver to two riders",
    "Model a trip as a state machine and reason about surge pricing and ETA",
  ],
  keyConcepts: ["Location ingestion", "Geohash", "Neighbouring cells", "Quadtree", "H3 hexagons", "Dispatch and driver locking", "Trip state machine", "Surge pricing", "ETA"],

  what: `A **ride booking platform** (Uber, Lyft, Bolt, Grab) connects riders who request a trip with nearby available drivers in real time. The core loop is:

1. Online drivers send their **GPS location** every few seconds.
2. A rider requests a ride from a pickup point; the system finds **nearby available drivers**, estimates arrival times and offers the trip to the best candidate.
3. The driver accepts; the trip moves through a **state machine** (assigned → arrived → in progress → completed) while both apps show live positions.
4. The fare is computed from distance, time and a **surge multiplier** that balances supply and demand per area.

The interesting engineering is in the **geospatial index** that answers "which available drivers are within 2 km of this point?" thousands of times per second while drivers move constantly.`,

  why: `Ride booking combines several hard constraints:

- **Very high write rate** of ephemeral data: a million online drivers updating every 4 seconds is 250,000 writes per second, most of which are overwritten seconds later.
- **Low-latency spatial queries**: a rider expects a match in seconds; a slow or wrong nearest-driver search means longer pickups and lost rides.
- **Exclusive assignment**: one driver must never be dispatched to two riders, even when two matchers run concurrently.
- **Money and safety**: trips must be recorded durably for payment, disputes and safety investigations.

It is a common interview problem because it tests whether you can choose the right store for each kind of data rather than forcing everything through one database.`,

  how: `**Location ingestion.** Driver apps send \`(driverId, lat, lon, heading, status, timestamp)\` every ~4 s over a persistent connection (WebSocket or gRPC stream) to stateless **location gateways**. Each update replaces the previous position in an **in-memory geospatial index** (Redis \`GEO\` commands or a custom sharded service), keyed by geographic cell. Updates are also appended to a log (Kafka) for trip tracking, analytics and ETA model training; they are not written to the primary database one by one.

**Spatial indexing.** The world is divided into cells:

- **Geohash** interleaves longitude and latitude bits and encodes them in base32. Nearby points usually share a prefix; each extra character makes cells ~32× smaller in area.
- **Quadtree** recursively splits a region into four until each leaf holds at most N drivers, adapting to density (dense city centres get small cells).
- **H3** (Uber's open-source index) uses hexagons at 16 resolutions; every neighbour of a hexagon is equidistant, which simplifies "ring" searches and surge areas.

A **nearby search** looks up the rider's cell *and its 8 neighbours* (a point near a cell edge can have its nearest driver in the adjacent cell), filters by exact distance and availability, and ranks by ETA.

**Dispatch.** The matcher offers the trip to the best driver and **locks** that driver (an atomic compare-and-set from \`AVAILABLE\` to \`OFFERED\` with a short TTL). If the driver declines or the offer times out (~10–15 s), the lock expires and the next candidate is tried.

**Trip lifecycle.** Each trip is a row in a strongly consistent store, moving through a strict state machine. Fare is computed at completion from the recorded route and the surge multiplier locked at request time.`,

  subtopics: [
    {
      title: "Requirements and estimates",
      body: `**Functional:** riders request a ride and see price + ETA; drivers go online/offline and stream location; match rider to a nearby driver; both sides track the trip live; fare is charged at the end; trip history.

**Non-functional:**

| Requirement | Target |
|---|---|
| Match latency | p95 < 5 s from request to offer |
| Location freshness | Driver position < 5 s old |
| Assignment correctness | A driver is never on two active trips |
| Trip durability | Completed trips never lost (payments, safety) |
| Availability | 99.99% for request/match in each region |

**Out of scope:** pooling/shared rides, driver onboarding, payments internals (assume a payment service).

**Estimates:** 1M concurrently online drivers × 1 update / 4 s = **250,000 location writes/s**; at ~100 bytes each ≈ **25 MB/s** ingest, ~2.2 TB/day if all history is kept. 20M rides/day ≈ **230 ride requests/s** average, ~700/s at a 3× peak. Each request triggers a nearby search, plus riders browsing the map trigger many more (say 10× = ~7k searches/s at peak). The location index is small: 1M drivers × ~100 bytes ≈ 100 MB, which fits in memory on one machine, but the **write rate** forces sharding by region.`,
    },
    {
      title: "API design",
      body: `\`\`\`text
Driver app (persistent stream)
  -> LocationUpdate { driverId, lat, lon, heading, status, ts }   every 4 s
  <- TripOffer { tripId, pickup, eta, expiresAt }
  -> OfferResponse { tripId, accept: true|false }

Rider app (REST + push)
POST /rides/estimate  { pickup, dropoff }            -> { fare, surge, etaSec, quoteId }
POST /rides           { quoteId }  Idempotency-Key   -> 202 { tripId, status: "REQUESTED" }
GET  /rides/{tripId}                                 -> { status, driver, driverLocation, eta }
POST /rides/{tripId}/cancel                          -> { status, cancellationFee }
\`\`\`

The **quote id** locks the surge multiplier shown to the rider for a few minutes, so the price does not change between estimate and request.`,
    },
    {
      title: "Data model",
      body: `| Data | Store | Why |
|---|---|---|
| Current driver location + status | In-memory geo index (Redis GEO / custom), sharded by region/cell | 250k writes/s, only latest value matters, TTL evicts silent drivers |
| Location history | Kafka → object storage / columnar warehouse | Append-only, analytics, ETA training, disputes |
| Trips | Strongly consistent DB (PostgreSQL / Spanner-like), sharded by city or trip id | State machine transitions need transactions |
| Driver lock (offer) | Redis key with TTL or a DB conditional update | Exclusive assignment |
| Surge multipliers | Cache keyed by H3/geohash cell, recomputed every ~1 min | Read on every estimate |
| Riders, drivers, vehicles | Relational DB | Classic CRUD |`,
    },
    {
      title: "High-level architecture",
      body: `\`\`\`text
Driver app ==WebSocket==> Location gateways --> Geo index (sharded by region) --> Kafka (history)
                                   |                         ^
Rider app --> API gateway --> Ride service --> Matcher ------+   (nearby search: cell + 8 neighbours)
                                   |             |  lock driver (CAS, TTL)
                                   |             '--> Offer via push / driver stream
                                   +--> Pricing svc (surge per cell, ETA svc with road graph)
                                   '--> Trips DB (state machine)  --> events --> Payments, Notifications
\`\`\`

The system is **cell-based by city/region**: each region has its own geo index, matchers and trip database shard, so a failure in one region does not affect others, and most queries never cross regions.`,
    },
    {
      title: "Deep dive: geohash and neighbour search",
      body: `Geohash precision versus cell size (approximate, at the equator):

| Length | Cell size |
|---|---|
| 4 | ~39 km × 19.5 km |
| 5 | ~4.9 km × 4.9 km |
| 6 | ~1.2 km × 0.61 km |
| 7 | ~153 m × 153 m |

For "drivers within 2 km", query precision-5 or 6 cells: the rider's cell plus its eight neighbours, then filter by exact haversine distance. Searching only the rider's own cell is a classic bug: a rider standing 10 m from a cell boundary would miss a driver 20 m away on the other side.

Edge cases: cells near the **antimeridian** (longitude ±180°) wrap around, and prefix sharing is not guaranteed across boundaries (\`u4pru\` and \`u4r2h\` are neighbours but share only \`u4\`). That is why neighbours are computed geometrically, not by prefix.

**Quadtrees** adapt to density: in a city centre leaves split until each holds ≤ 100 drivers; in rural areas a leaf may cover 50 km. **H3** hexagons give uniform neighbour distances and are what Uber uses for surge and supply/demand aggregation.`,
    },
    {
      title: "Deep dive: matching, surge, ETA and failure modes",
      body: `**Matching.** Rank candidates by **ETA**, not straight-line distance: a driver 500 m away across a river may be 12 minutes away. The ETA service runs a routing engine over a road graph with live traffic (contraction hierarchies make shortest-path queries take milliseconds). Batch matching (collect requests for 1–2 s and solve an assignment problem) produces better global outcomes than greedy first-come matching in busy areas.

**Exclusive assignment.** \`SET driver:42:lock trip:9 NX PX 15000\` (Redis) or \`UPDATE drivers SET status='OFFERED', trip_id=:t WHERE id=42 AND status='AVAILABLE'\`. Only one matcher wins; the TTL releases drivers who never respond.

**Surge.** Every minute, per cell: \`demand = open requests + app opens\`, \`supply = available drivers\`. If demand/supply exceeds 1, apply a multiplier (smoothed and capped). The multiplier is locked into the rider's quote.

**Failure modes:**

| Failure | Effect | Mitigation |
|---|---|---|
| Geo index shard down | No matches in that region | Replicas; drivers re-send location within 4 s so a new node refills quickly |
| Driver app loses connectivity | Stale position | TTL removes drivers silent for > 30 s; trip continues offline, syncs later |
| Two matchers pick same driver | Double assignment | Atomic lock with NX/conditional update |
| Rider retries request | Duplicate trips | Idempotency key on \`POST /rides\` |
| Region-wide outage | No rides in that city | Cell-based architecture; failover to another region's capacity |`,
    },
  ],

  syntax: {
    body: "Redis has built-in geospatial commands that store members in a sorted set keyed by a 52-bit geohash, which is a common way to prototype the driver index:",
    code: {
      language: "bash",
      code: `# Driver 42 reports its location (longitude first!)
GEOADD drivers:sf -122.4075 37.7880 driver:42

# Available drivers within 2 km of the rider, nearest first, max 10
GEOSEARCH drivers:sf FROMLONLAT -122.4080 37.7890 BYRADIUS 2 km ASC COUNT 10 WITHDIST

# Lock a driver for a 15-second offer (only one matcher can succeed)
SET driver:42:lock trip:9001 NX PX 15000`,
    },
  },

  examples: [
    {
      id: "ride-estimates",
      title: "How much load do driver locations create?",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const onlineDrivers = 1e6;
const updateEverySec = 4;
const bytesPerUpdate = 100;
const ridesPerDay = 20e6;

const writesPerSec = onlineDrivers / updateEverySec;
console.log("location writes/s:", writesPerSec);
console.log("ingest:", (writesPerSec * bytesPerUpdate) / 1e6, "MB/s");
console.log("history per day:", (writesPerSec * 86400 * bytesPerUpdate) / 1e12, "TB");

const rideQps = ridesPerDay / 86400;
console.log("ride requests/s:", Math.round(rideQps), "avg,", Math.round(rideQps * 3), "peak");
console.log("index size:", (onlineDrivers * bytesPerUpdate) / 1e6, "MB");`,
      expectedOutput: `location writes/s: 250000
ingest: 25 MB/s
history per day: 2.16 TB
ride requests/s: 231 avg, 694 peak
index size: 100 MB`,
      explanation: "The location stream dwarfs ride requests by three orders of magnitude, so the geo index must be optimised for writes (in-memory, overwrite-in-place, sharded by region), while trips (a few hundred per second) can use a conventional transactional database. The current-position index is only ~100 MB: the challenge is write rate, not size.",
    },
    {
      id: "geohash-encode",
      title: "Geohash: interleaving latitude and longitude bits",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";

function geohash(lat, lon, precision) {
  let latLo = -90, latHi = 90, lonLo = -180, lonHi = 180;
  let hash = "", bits = 0, value = 0, evenBit = true;
  while (hash.length < precision) {
    if (evenBit) {                       // even bits refine longitude
      const mid = (lonLo + lonHi) / 2;
      if (lon >= mid) { value = value * 2 + 1; lonLo = mid; } else { value = value * 2; lonHi = mid; }
    } else {                             // odd bits refine latitude
      const mid = (latLo + latHi) / 2;
      if (lat >= mid) { value = value * 2 + 1; latLo = mid; } else { value = value * 2; latHi = mid; }
    }
    evenBit = !evenBit;
    if (++bits === 5) { hash += BASE32[value]; bits = 0; value = 0; }
  }
  return hash;
}

console.log("Ferry Building :", geohash(37.7955, -122.3937, 6));
console.log("Union Square   :", geohash(37.7880, -122.4075, 6));
console.log("Oakland        :", geohash(37.8044, -122.2712, 6));
console.log("Big Ben        :", geohash(51.5007, -0.1246, 7));`,
      expectedOutput: `Ferry Building : 9q8znb
Union Square   : 9q8yyx
Oakland        : 9q9p1d
Big Ben        : gcpuvpm`,
      explanation: "Each bit halves the remaining longitude or latitude range, and every 5 bits become one base32 character. Points in San Francisco share the prefix `9q8`; Oakland, across the bay, diverges at the third character. Shared prefixes mean nearby, but the converse is not guaranteed: two points 10 m apart on either side of a cell boundary can have different prefixes, which is why searches include neighbouring cells.",
    },
    {
      id: "grid-nearby-search",
      title: "Nearby search over a grid index (cell + 8 neighbours)",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const CELL = 0.01; // degrees, about 1.1 km of latitude
const cellOf = (lat, lon) => Math.floor(lat / CELL) + ":" + Math.floor(lon / CELL);

function haversineKm(a, b) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat), dLon = toRad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// Index: cell -> Map(driverId -> position). Updates move drivers between cells.
const index = new Map();
const where = new Map();
function updateLocation(id, lat, lon) {
  const old = where.get(id);
  if (old) index.get(old.cell).delete(id);
  const cell = cellOf(lat, lon);
  if (!index.has(cell)) index.set(cell, new Map());
  index.get(cell).set(id, { lat, lon });
  where.set(id, { cell });
}

function nearby(rider, radiusKm) {
  const r = Math.floor(rider.lat / CELL), c = Math.floor(rider.lon / CELL);
  const found = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const drivers = index.get((r + dr) + ":" + (c + dc));
      if (!drivers) continue;
      for (const [id, pos] of drivers) {
        const km = haversineKm(rider, pos);
        if (km <= radiusKm) found.push({ id, km: Number(km.toFixed(2)) });
      }
    }
  }
  return found.sort((a, b) => a.km - b.km);
}

updateLocation("d1", 37.7955, -122.3937);
updateLocation("d2", 37.7890, -122.4080);
updateLocation("d5", 37.7850, -122.4100);
updateLocation("d4", 37.8044, -122.2712);

const rider = { lat: 37.7880, lon: -122.4075 };
console.log(nearby(rider, 2));
updateLocation("d2", 37.7700, -122.4500); // d2 drives away
console.log(nearby(rider, 2));`,
      expectedOutput: `[ { id: 'd2', km: 0.12 }, { id: 'd5', km: 0.4 }, { id: 'd1', km: 1.47 } ]
[ { id: 'd5', km: 0.4 }, { id: 'd1', km: 1.47 } ]`,
      explanation: "The index only looks at nine small cells instead of scanning every driver, then filters by exact distance. Moving a driver deletes it from its old cell, which is the operation a real geo index performs 250,000 times per second. Note that d1 (1.47 km) sits in a neighbouring cell, so it is found only because the 3×3 block is searched. After d2 moves 4 km away it leaves the searched cells entirely and drops out of the results.",
    },
    {
      id: "surge-pricing",
      title: "Real-world: per-cell surge multipliers",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Smoothed, capped surge: +0.5x for each unit of demand/supply above 1.
function surgeMultiplier(openRequests, availableDrivers) {
  if (availableDrivers === 0) return 3;
  const ratio = openRequests / availableDrivers;
  if (ratio <= 1) return 1;
  return Math.min(3, Math.round((1 + (ratio - 1) * 0.5) * 10) / 10);
}

const cells = [
  { cell: "9q8yyx", requests: 12, drivers: 20 },
  { cell: "9q8znb", requests: 30, drivers: 15 },
  { cell: "9q8yyw", requests: 45, drivers: 10 },
  { cell: "9q8yz8", requests: 8, drivers: 0 },
];

for (const c of cells) {
  const m = surgeMultiplier(c.requests, c.drivers);
  console.log(c.cell + ": " + c.requests + " requests / " + c.drivers + " drivers -> " + m.toFixed(1) + "x");
}`,
      expectedOutput: `9q8yyx: 12 requests / 20 drivers -> 1.0x
9q8znb: 30 requests / 15 drivers -> 1.5x
9q8yyw: 45 requests / 10 drivers -> 2.8x
9q8yz8: 8 requests / 0 drivers -> 3.0x`,
      explanation: "Surge raises price where demand exceeds supply, which both reduces demand and attracts nearby drivers. Real systems compute it per H3 cell every minute from streaming counts, smooth it over time and neighbouring cells to avoid flicker, cap it (sometimes by regulation), and lock the multiplier into the rider's quote so the price cannot change after they see it.",
    },
  ],

  visualization: {
    id: "sd-consistent-hashing",
    caption: "Regional geo-index shards are often assigned to nodes with consistent hashing on the cell id. Add or remove a node and watch how only a fraction of cells move, which matters when 250,000 location updates per second must keep flowing.",
  },

  internals: `### Why not store locations in the main database?

250,000 updates/s, each overwriting the previous value, would generate enormous WAL volume, index churn (a B-tree or GiST index entry moves on every update) and replication lag in PostgreSQL. Location is **ephemeral**: if a node loses it, drivers re-send it within seconds. So it lives in memory, sharded by region, with only the latest value kept. The durable record is the append-only stream in Kafka, which is cheap to write sequentially.

### How Redis GEO works

\`GEOADD\` computes a 52-bit interleaved geohash and stores the member in a **sorted set** with that integer as the score. \`GEOSEARCH\` computes the geohash ranges covering the search area (the centre cell plus neighbours at a suitable precision), runs range queries on the sorted set, then filters by exact distance. Each update is O(log N).

### Sharding the geo index

Shard by **region/city** first (queries rarely cross cities), then by cell within very large cities. A hot shard (Manhattan on New Year's Eve) can be split by using finer cells. Drivers near a shard boundary may need a scatter-gather query to two shards.

### Matching as an optimisation problem

Greedy matching (each request takes the closest driver) is locally optimal but globally poor: it can take the only driver near rider B to serve rider A, who had another option. Batching requests over 1–2 seconds and solving a bipartite assignment (Hungarian algorithm or min-cost flow on ETAs) reduces total pickup time across the city. Uber and Lyft both describe batched dispatch.

### ETA

ETA = routing over a road graph weighted by live and historical speeds, corrected by ML models trained on actual trip times. Routing engines pre-process the graph (contraction hierarchies, customizable route planning) so queries take milliseconds instead of running full Dijkstra over millions of edges.

> [!NOTE]
> H3 was open-sourced by Uber in 2018; its resolution 9 hexagons have an average area of about 0.1 km², a typical granularity for supply/demand aggregation.`,

  mistakes: [
    {
      title: "Searching only the rider's own cell",
      explanation: "A rider near a cell edge would miss closer drivers in the adjacent cell. Always query the cell plus its neighbours (or a ring of cells covering the radius) and filter by exact distance.",
      wrong: { language: "javascript", code: `const candidates = index.get(geohash(rider.lat, rider.lon, 6)) ?? [];` },
      right: { language: "javascript", code: `const cell = geohash(rider.lat, rider.lon, 6);\nconst cells = [cell, ...Object.values(neighbours(cell))];\nconst candidates = cells.flatMap((c) => index.get(c) ?? [])\n  .filter((d) => haversineKm(rider, d) <= radiusKm);` },
    },
    {
      title: "Writing every location update to the primary database",
      explanation: "Hundreds of thousands of overwrites per second overwhelm a transactional database and its replicas. Keep current locations in memory and stream history to an append-only log.",
    },
    {
      title: "Assigning drivers without an atomic lock",
      explanation: "Two matchers reading `status = AVAILABLE` at the same time can offer the same driver two trips. Use a compare-and-set (`SET NX` with TTL or a conditional `UPDATE … WHERE status = 'AVAILABLE'`).",
      wrong: { language: "javascript", code: `if (driver.status === "AVAILABLE") {\n  await offer(driver, trip); // another matcher may do the same\n}` },
      right: { language: "javascript", code: `const ok = await redis.set("driver:" + id + ":lock", tripId, { NX: true, PX: 15000 });\nif (ok) await offer(driver, trip);` },
    },
    {
      title: "Ranking by straight-line distance",
      explanation: "Rivers, one-way streets and highways make crow-flies distance a poor proxy for pickup time. Use the distance filter to get candidates, then rank by ETA from a routing service.",
    },
  ],

  bestPractices: [
    "Keep current driver positions in a sharded in-memory geo index with a TTL; stream history to an append-only log.",
    "Search the rider's cell plus neighbours, then filter by exact distance and rank by ETA.",
    "Use an atomic lock with a short TTL for driver offers so assignment is exclusive and self-healing.",
    "Model trips as an explicit state machine and reject invalid transitions server-side.",
    "Partition the whole stack by city/region (cell-based architecture) to contain failures.",
    "Lock surge multipliers into a quote with an expiry so riders pay what they were shown.",
    "Make ride requests idempotent so client retries never create duplicate trips.",
  ],

  interview: [
    {
      question: "How would you find available drivers within 2 km of a rider?",
      answer: "Index current driver locations by geospatial cell (geohash, quadtree or H3) in an in-memory store sharded by region. For a query, compute the rider's cell at a precision where cells are around the radius size, fetch drivers in that cell and its eight neighbours, filter by availability and exact haversine distance, then rank the candidates by ETA from a routing service. Redis `GEOSEARCH` implements the same idea.",
      level: "intermediate",
    },
    {
      question: "Geohash vs quadtree vs H3: when would you choose each?",
      answer: "Geohash is simple, stateless and works as a string/integer key in any key-value store, but cells are fixed-size and neighbours can have different prefixes. Quadtrees adapt cell size to density, which keeps per-cell counts balanced between city centres and suburbs, but they are an in-memory structure that must be rebuilt or rebalanced. H3 hexagons have uniform neighbour distances and hierarchical resolutions, which makes ring searches and aggregations (surge, supply/demand heatmaps) cleaner.",
      level: "advanced",
    },
    {
      question: "How do you prevent a driver from being assigned to two riders?",
      answer: "Make the assignment an atomic compare-and-set on the driver's state: either a Redis `SET driver:id:lock tripId NX PX 15000` or a database `UPDATE drivers SET status='OFFERED' WHERE id=? AND status='AVAILABLE'`. Only one matcher succeeds; the TTL releases the driver if they never respond. When the driver accepts, the trip transaction moves the driver to `ON_TRIP`.",
      level: "intermediate",
    },
    {
      question: "Estimate the location update load and explain how it affects your storage choice.",
      answer: "With 1M online drivers updating every 4 s, that is 250k writes/s, ~25 MB/s at 100 bytes each. Only the latest position matters for matching, so I would keep it in memory (sharded by region) and overwrite in place, with a TTL to remove drivers who go silent. History goes to Kafka and then cheap storage for analytics. A relational database would struggle with that overwrite rate and gains nothing from durability for data that is stale in seconds.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "geohash-encode-exercise",
      title: "Implement geohash encoding",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `geohashEncode(lat, lon, precision)` returning a geohash string of `precision` characters using the alphabet `0123456789bcdefghjkmnpqrstuvwxyz`.\n\nStart with ranges lat [-90, 90] and lon [-180, 180]. Bits alternate starting with **longitude**: if the value is `>=` the range midpoint the bit is 1 and the lower bound moves to the midpoint, otherwise the bit is 0 and the upper bound moves. Every 5 bits form one base32 character (most significant bit first).",
      requirements: ["Alternate longitude/latitude bits, longitude first", "Use `>=` at the midpoint", "Emit one character per 5 bits"],
      input: "geohashEncode(57.64911, 10.40744, 11)",
      expectedOutput: "\"u4pruydqqvj\"",
      starter: `const BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";

function geohashEncode(lat, lon, precision) {
  let hash = "";
  return hash;
}
`,
      hints: [
        "Keep four bounds (latLo, latHi, lonLo, lonHi), a boolean `evenBit = true`, a bit counter and the current 5-bit value.",
        "Each iteration: refine longitude if `evenBit`, else latitude; then `value = value * 2 + bit`.",
        "When the bit counter reaches 5, append `BASE32[value]` and reset counter and value.",
      ],
      tests: [
        { description: "reference point from the geohash spec", call: "geohashEncode(57.64911, 10.40744, 11)", expected: "u4pruydqqvj" },
        { description: "shorter precision is a prefix", call: "geohashEncode(57.64911, 10.40744, 5)", expected: "u4pru" },
        { description: "origin at precision 1", call: "geohashEncode(0, 0, 1)", expected: "s" },
        { description: "San Francisco", call: "geohashEncode(37.7880, -122.4075, 6)", expected: "9q8yyx" },
        { description: "southern and eastern hemisphere (Sydney Opera House)", call: "geohashEncode(-33.8568, 151.2153, 8)", expected: "r3gx2ux9", hidden: true },
      ],
      solution: `const BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";

function geohashEncode(lat, lon, precision) {
  let latLo = -90, latHi = 90, lonLo = -180, lonHi = 180;
  let hash = "", bits = 0, value = 0, evenBit = true;
  while (hash.length < precision) {
    if (evenBit) {
      const mid = (lonLo + lonHi) / 2;
      if (lon >= mid) { value = value * 2 + 1; lonLo = mid; } else { value = value * 2; lonHi = mid; }
    } else {
      const mid = (latLo + latHi) / 2;
      if (lat >= mid) { value = value * 2 + 1; latLo = mid; } else { value = value * 2; latHi = mid; }
    }
    evenBit = !evenBit;
    if (++bits === 5) {
      hash += BASE32[value];
      bits = 0;
      value = 0;
    }
  }
  return hash;
}`,
      explanation: "Geohash is a binary search on each axis, with the two searches interleaved (a Z-order curve). Because each character adds 5 bits, a longer hash is always an extension of a shorter one for the same point, which is what makes prefix queries and hierarchical cells possible. The base32 alphabet omits a, i, l and o to avoid confusion.",
    },
    {
      kind: "code",
      id: "geohash-neighbours",
      title: "Find the 8 neighbouring cells",
      difficulty: "hard",
      language: "javascript",
      prompt: "Using the provided `geohashEncode` and `decodeBox` helpers, write `neighbours(hash)` returning `{ n, ne, e, se, s, sw, w, nw }`: the geohashes (same length) of the 8 cells around `hash`.\n\nCompute the cell's centre and its width/height, then encode the centre shifted by ±1 cell in each direction. Wrap longitudes that go past ±180 (`>= 180` subtract 360, `< -180` add 360). You may ignore the poles.",
      requirements: ["Return all 8 directions with the same precision as the input", "Shift by exactly one cell width/height", "Wrap across the antimeridian"],
      input: "neighbours(\"gbsuv\")",
      expectedOutput: "{ n: 'gbsvj', ne: 'gbsvn', e: 'gbsuy', se: 'gbsuw', s: 'gbsut', sw: 'gbsus', w: 'gbsuu', nw: 'gbsvh' }",
      starter: `const BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";

function geohashEncode(lat, lon, precision) {
  let latLo = -90, latHi = 90, lonLo = -180, lonHi = 180;
  let hash = "", bits = 0, value = 0, evenBit = true;
  while (hash.length < precision) {
    if (evenBit) {
      const mid = (lonLo + lonHi) / 2;
      if (lon >= mid) { value = value * 2 + 1; lonLo = mid; } else { value = value * 2; lonHi = mid; }
    } else {
      const mid = (latLo + latHi) / 2;
      if (lat >= mid) { value = value * 2 + 1; latLo = mid; } else { value = value * 2; latHi = mid; }
    }
    evenBit = !evenBit;
    if (++bits === 5) { hash += BASE32[value]; bits = 0; value = 0; }
  }
  return hash;
}

// Returns the bounding box of a geohash cell.
function decodeBox(hash) {
  let latLo = -90, latHi = 90, lonLo = -180, lonHi = 180, evenBit = true;
  for (const ch of hash) {
    const v = BASE32.indexOf(ch);
    for (let b = 4; b >= 0; b--) {
      const bit = (v >> b) & 1;
      if (evenBit) {
        const mid = (lonLo + lonHi) / 2;
        if (bit) lonLo = mid; else lonHi = mid;
      } else {
        const mid = (latLo + latHi) / 2;
        if (bit) latLo = mid; else latHi = mid;
      }
      evenBit = !evenBit;
    }
  }
  return { latLo, latHi, lonLo, lonHi };
}

function neighbours(hash) {
  return {};
}
`,
      hints: [
        "From the box: `dLat = latHi - latLo`, `dLon = lonHi - lonLo`, centre `lat = (latLo + latHi) / 2`, `lon = (lonLo + lonHi) / 2`.",
        "Write `at(dy, dx)` that encodes `(lat + dy * dLat, wrap(lon + dx * dLon))` with `hash.length` precision.",
        "n = at(1, 0), ne = at(1, 1), e = at(0, 1), se = at(-1, 1), s = at(-1, 0), sw = at(-1, -1), w = at(0, -1), nw = at(1, -1).",
      ],
      tests: [
        { description: "reference neighbours of gbsuv", call: "neighbours('gbsuv')", expected: { n: "gbsvj", ne: "gbsvn", e: "gbsuy", se: "gbsuw", s: "gbsut", sw: "gbsus", w: "gbsuu", nw: "gbsvh" } },
        { description: "neighbours across a prefix boundary", call: "neighbours('u4pru')", expected: { n: "u4r2h", ne: "u4r2j", e: "u4prv", se: "u4prt", s: "u4prs", sw: "u4pre", w: "u4prg", nw: "u4r25" } },
        { description: "San Francisco precision 5", call: "neighbours('9q8yy')", expected: { n: "9q8zn", ne: "9q8zp", e: "9q8yz", se: "9q8yx", s: "9q8yw", sw: "9q8yt", w: "9q8yv", nw: "9q8zj" } },
        { description: "wraps across the antimeridian", call: "neighbours('xbpb')", expected: { n: "xbpc", ne: "8001", e: "8000", se: "2pbp", s: "rzzz", sw: "rzzx", w: "xbp8", nw: "xbp9" }, hidden: true },
      ],
      solution: `const BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";

function geohashEncode(lat, lon, precision) {
  let latLo = -90, latHi = 90, lonLo = -180, lonHi = 180;
  let hash = "", bits = 0, value = 0, evenBit = true;
  while (hash.length < precision) {
    if (evenBit) {
      const mid = (lonLo + lonHi) / 2;
      if (lon >= mid) { value = value * 2 + 1; lonLo = mid; } else { value = value * 2; lonHi = mid; }
    } else {
      const mid = (latLo + latHi) / 2;
      if (lat >= mid) { value = value * 2 + 1; latLo = mid; } else { value = value * 2; latHi = mid; }
    }
    evenBit = !evenBit;
    if (++bits === 5) { hash += BASE32[value]; bits = 0; value = 0; }
  }
  return hash;
}

function decodeBox(hash) {
  let latLo = -90, latHi = 90, lonLo = -180, lonHi = 180, evenBit = true;
  for (const ch of hash) {
    const v = BASE32.indexOf(ch);
    for (let b = 4; b >= 0; b--) {
      const bit = (v >> b) & 1;
      if (evenBit) {
        const mid = (lonLo + lonHi) / 2;
        if (bit) lonLo = mid; else lonHi = mid;
      } else {
        const mid = (latLo + latHi) / 2;
        if (bit) latLo = mid; else latHi = mid;
      }
      evenBit = !evenBit;
    }
  }
  return { latLo, latHi, lonLo, lonHi };
}

function neighbours(hash) {
  const box = decodeBox(hash);
  const dLat = box.latHi - box.latLo;
  const dLon = box.lonHi - box.lonLo;
  const lat = (box.latLo + box.latHi) / 2;
  const lon = (box.lonLo + box.lonHi) / 2;
  const wrap = (x) => (x >= 180 ? x - 360 : x < -180 ? x + 360 : x);
  const at = (dy, dx) => geohashEncode(lat + dy * dLat, wrap(lon + dx * dLon), hash.length);
  return {
    n: at(1, 0), ne: at(1, 1), e: at(0, 1), se: at(-1, 1),
    s: at(-1, 0), sw: at(-1, -1), w: at(0, -1), nw: at(1, -1),
  };
}`,
      explanation: "Shifting the centre by one cell dimension always lands inside the adjacent cell, so re-encoding gives its hash. This geometric approach handles the cases where neighbours share only a short prefix (`u4pru` vs `u4r2h`) and, with wrapping, the antimeridian where `xbpb`'s eastern neighbour is `8000`. Production libraries often use precomputed lookup tables for speed, but they compute the same result.",
    },
    {
      kind: "code",
      id: "trip-state-machine",
      title: "Trip state machine",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `replayTrip(events)` that starts in state `\"REQUESTED\"`, applies each event in order and returns `{ state, rejected }`, where `rejected` lists the indexes of events that were invalid in the state at that moment (invalid events do not change state).\n\nTransitions:\n\n| From | Event | To |\n|---|---|---|\n| REQUESTED | match | DRIVER_ASSIGNED |\n| REQUESTED | cancel | CANCELLED |\n| REQUESTED | timeout | NO_DRIVERS |\n| DRIVER_ASSIGNED | decline | REQUESTED |\n| DRIVER_ASSIGNED | arrive | DRIVER_ARRIVED |\n| DRIVER_ASSIGNED | cancel | CANCELLED |\n| DRIVER_ARRIVED | start | IN_PROGRESS |\n| DRIVER_ARRIVED | cancel | CANCELLED |\n| IN_PROGRESS | complete | COMPLETED |\n\nCOMPLETED, CANCELLED and NO_DRIVERS are terminal: every event after them is rejected.",
      requirements: ["Encode transitions as data, not nested ifs", "Invalid events are recorded by index and ignored", "Terminal states accept nothing"],
      input: "replayTrip([\"match\", \"arrive\", \"start\", \"complete\"])",
      expectedOutput: "{ state: 'COMPLETED', rejected: [] }",
      starter: `function replayTrip(events) {
  let state = "REQUESTED";
  const rejected = [];
  return { state, rejected };
}
`,
      hints: [
        "Build `const T = { REQUESTED: { match: \"DRIVER_ASSIGNED\", ... }, ... }`.",
        "For each event at index i: `const next = T[state]?.[event]`; if undefined push i, else `state = next`.",
        "Terminal states can simply have no entry (or an empty object) in the table.",
      ],
      tests: [
        { description: "happy path", call: "replayTrip(['match', 'arrive', 'start', 'complete'])", expected: { state: "COMPLETED", rejected: [] } },
        { description: "driver declines and the trip is re-matched", call: "replayTrip(['match', 'decline', 'match', 'arrive'])", expected: { state: "DRIVER_ARRIVED", rejected: [] } },
        { description: "cannot start before arriving", call: "replayTrip(['match', 'start', 'arrive', 'start'])", expected: { state: "IN_PROGRESS", rejected: [1] } },
        { description: "cannot cancel an in-progress trip; terminal ignores events", call: "replayTrip(['match', 'arrive', 'start', 'cancel', 'complete', 'cancel'])", expected: { state: "COMPLETED", rejected: [3, 5] } },
        { description: "timeout with no drivers is terminal", call: "replayTrip(['timeout', 'match'])", expected: { state: "NO_DRIVERS", rejected: [1] }, hidden: true },
      ],
      solution: `const TRANSITIONS = {
  REQUESTED: { match: "DRIVER_ASSIGNED", cancel: "CANCELLED", timeout: "NO_DRIVERS" },
  DRIVER_ASSIGNED: { decline: "REQUESTED", arrive: "DRIVER_ARRIVED", cancel: "CANCELLED" },
  DRIVER_ARRIVED: { start: "IN_PROGRESS", cancel: "CANCELLED" },
  IN_PROGRESS: { complete: "COMPLETED" },
};

function replayTrip(events) {
  let state = "REQUESTED";
  const rejected = [];
  events.forEach((event, i) => {
    const next = TRANSITIONS[state]?.[event];
    if (next === undefined) rejected.push(i);
    else state = next;
  });
  return { state, rejected };
}`,
      explanation: "A transition table makes the allowed lifecycle explicit, reviewable and testable. On the server, each transition is a conditional update (`UPDATE trips SET state = 'IN_PROGRESS' WHERE id = ? AND state = 'DRIVER_ARRIVED'`), so duplicated or out-of-order events from flaky mobile networks are rejected instead of corrupting the trip.",
    },
    {
      kind: "code",
      id: "nearest-drivers",
      title: "Nearest available drivers",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `nearestDrivers(rider, drivers, k, maxKm)` returning the ids of up to `k` **available** drivers within `maxKm` of the rider, nearest first (ties broken by id ascending). Use the haversine formula with Earth radius 6371 km. Each driver is `{ id, lat, lon, available }`.",
      requirements: ["Skip unavailable drivers", "Use haversine distance", "Sort by distance then id; return at most k ids"],
      input: "nearestDrivers({ lat: 37.788, lon: -122.4075 }, drivers, 3, 5)",
      expectedOutput: "[ 'd2', 'd5', 'd1' ]",
      starter: `function haversineKm(a, b) {
  // distance between two { lat, lon } points in km
}

function nearestDrivers(rider, drivers, k, maxKm) {
  return [];
}
`,
      hints: [
        "haversine: `h = sin²(dLat/2) + cos(lat1)·cos(lat2)·sin²(dLon/2)`, distance = `2R·asin(√h)` with angles in radians.",
        "Filter `available`, map to `{ id, km }`, filter `km <= maxKm`, sort, slice(0, k), map to ids.",
      ],
      tests: [
        {
          description: "three nearest within 5 km",
          call: "nearestDrivers({ lat: 37.7880, lon: -122.4075 }, [{ id: 'd1', lat: 37.7955, lon: -122.3937, available: true }, { id: 'd2', lat: 37.7890, lon: -122.4080, available: true }, { id: 'd3', lat: 37.7800, lon: -122.4200, available: false }, { id: 'd4', lat: 37.8044, lon: -122.2712, available: true }, { id: 'd5', lat: 37.7850, lon: -122.4100, available: true }], 3, 5)",
          expected: ["d2", "d5", "d1"],
        },
        {
          description: "unavailable driver skipped; larger radius includes Oakland",
          call: "nearestDrivers({ lat: 37.7880, lon: -122.4075 }, [{ id: 'd1', lat: 37.7955, lon: -122.3937, available: true }, { id: 'd2', lat: 37.7890, lon: -122.4080, available: true }, { id: 'd3', lat: 37.7800, lon: -122.4200, available: false }, { id: 'd4', lat: 37.8044, lon: -122.2712, available: true }, { id: 'd5', lat: 37.7850, lon: -122.4100, available: true }], 10, 20)",
          expected: ["d2", "d5", "d1", "d4"],
        },
        {
          description: "ties broken by id",
          call: "nearestDrivers({ lat: 0, lon: 0 }, [{ id: 'b', lat: 0, lon: 0.01, available: true }, { id: 'a', lat: 0, lon: -0.01, available: true }], 5, 10)",
          expected: ["a", "b"],
        },
        {
          description: "tight radius",
          call: "nearestDrivers({ lat: 37.7880, lon: -122.4075 }, [{ id: 'd1', lat: 37.7955, lon: -122.3937, available: true }, { id: 'd2', lat: 37.7890, lon: -122.4080, available: true }, { id: 'd5', lat: 37.7850, lon: -122.4100, available: true }], 5, 0.5)",
          expected: ["d2", "d5"],
          hidden: true,
        },
      ],
      solution: `function haversineKm(a, b) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

function nearestDrivers(rider, drivers, k, maxKm) {
  return drivers
    .filter((d) => d.available)
    .map((d) => ({ id: d.id, km: haversineKm(rider, d) }))
    .filter((d) => d.km <= maxKm)
    .sort((a, b) => a.km - b.km || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .slice(0, k)
    .map((d) => d.id);
}`,
      explanation: "This is the filtering step after the cell lookup: the geo index narrows the candidates to a few dozen drivers, then exact distance and availability decide the shortlist. A deterministic tie-break keeps results stable between requests, which simplifies testing and avoids flapping offers. In production the shortlist is re-ranked by road ETA.",
    },
    {
      kind: "self-check",
      id: "design-ride-booking",
      title: "Design a ride booking platform",
      difficulty: "expert",
      language: "text",
      prompt: "Write a full design for a ride-hailing service with 1M concurrently online drivers and 20M rides/day across 500 cities. Cover requirements, estimates, APIs, data model, architecture, the geospatial index and matching deep dives, surge, and failure modes.",
      requirements: ["Quantified NFRs", "Location and ride estimates", "Geo index choice with neighbour search", "Exclusive dispatch", "Trip state machine", "Failure modes"],
      hints: [
        "Separate ephemeral location data from durable trip data.",
        "What happens if two matchers choose the same driver at the same moment?",
        "Which part of the system must keep working if one city's infrastructure fails?",
      ],
      checklist: [
        "Estimates: ~250k location writes/s (1M drivers / 4 s), ~25 MB/s, ~230 ride requests/s average",
        "Current locations in a sharded in-memory geo index with TTL; history to an append-only log",
        "Nearby search covers the rider's cell plus neighbours and filters by exact distance",
        "Candidates ranked by ETA from a routing service, not straight-line distance",
        "Driver offer uses an atomic lock / conditional update with a TTL",
        "Trip lifecycle defined as a state machine stored in a strongly consistent database",
        "Surge computed per cell and locked into a quote with an expiry",
        "Ride request is idempotent; cell/region-based isolation; at least four failure modes discussed",
      ],
      solution: `Requirements: request ride with fare+ETA quote, drivers stream location, match, live tracking, fare at end, history. NFRs: match p95 < 5 s, locations < 5 s old, never double-assign a driver, trips durable, 99.99% per region.
Estimates: 1M online drivers / 4 s = 250k writes/s x 100 B = 25 MB/s (2.2 TB/day history); 20M rides/day = 231/s avg, ~700/s peak; nearby searches ~10x requests.
APIs: driver stream (LocationUpdate, TripOffer, OfferResponse); POST /rides/estimate -> quoteId; POST /rides {quoteId} + Idempotency-Key -> 202 {tripId}; GET /rides/{id}; POST /rides/{id}/cancel.
Data: geo index (Redis GEO or custom, sharded by city, TTL 30 s); Kafka for location history; trips in PostgreSQL/Spanner sharded by city; driver locks in Redis (SET NX PX); surge per H3 cell in cache.
Architecture: driver WebSocket gateways -> geo index; rider API -> ride service -> matcher (cell + 8 neighbours, haversine filter, ETA ranking, batch assignment every 1-2 s) -> lock driver -> offer; trip service owns the state machine; pricing service computes surge per cell every minute; everything deployed per region (cell-based).
State machine: REQUESTED -> DRIVER_ASSIGNED -> DRIVER_ARRIVED -> IN_PROGRESS -> COMPLETED; cancel from pre-trip states; decline returns to REQUESTED; timeout -> NO_DRIVERS. Each transition is a conditional UPDATE.
Failure modes: geo shard loss (replica + drivers refill within seconds); stale drivers (TTL); double assignment (atomic lock); duplicate requests (idempotency key); offer timeouts (lock TTL, next candidate); regional outage (cell isolation, failover).`,
      explanation: "A strong answer separates ephemeral high-rate location data from durable trip data, explains why neighbour cells are searched, guarantees exclusive assignment with an atomic primitive, and isolates failures per region. Numbers justify each storage choice.",
    },
  ],

  quiz: [
    {
      id: "q-loc-writes",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "800,000 online drivers send a location every 5 seconds. How many writes per second does the location service receive?",
      options: ["16,000", "160,000", "400,000", "4,000,000"],
      answer: 1,
      explanation: "800,000 ÷ 5 = 160,000 updates per second.",
    },
    {
      id: "q-neighbour",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Riders sometimes get a driver 1.5 km away even though another driver is 50 m away. The search uses only `index.get(geohash(rider, 6))`. Why?",
      options: ["Geohash is inaccurate near the equator", "The closer driver is in an adjacent cell that was never searched", "Haversine overestimates short distances", "Redis evicted the driver"],
      answer: 1,
      explanation: "A rider near a cell edge can have nearby drivers in the neighbouring cell. Query the cell plus its 8 neighbours, then filter by exact distance.",
    },
    {
      id: "q-prefix",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Two locations whose geohashes share no common prefix can still be only a few metres apart.",
      answer: true,
      explanation: "Cell boundaries split nearby points. Across a major boundary (e.g. the equator or prime meridian) even the first character differs.",
    },
    {
      id: "q-lock",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which primitive best ensures a driver is offered only one trip at a time?",
      options: ["Read status, then write OFFERED", "`SET driver:42:lock trip:9 NX PX 15000`", "A cron job that removes duplicate offers", "Sending offers to the driver sequentially from the app"],
      answer: 1,
      explanation: "An atomic set-if-not-exists with expiry lets exactly one matcher win, and the TTL frees the driver if they never answer.",
    },
    {
      id: "q-storage",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which data belongs in a durable, strongly consistent store? (Select all that apply)",
      options: ["Trip state and fare", "The driver's position 4 seconds ago", "Payments for completed trips", "The current surge multiplier for a cell"],
      answers: [0, 2],
      explanation: "Trips and payments are money and safety records. Positions are ephemeral (refreshed every few seconds) and surge is a recomputed cache value; the multiplier a rider accepted is stored on the trip/quote.",
    },
    {
      id: "q-h3",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Uber's open-source hexagonal hierarchical spatial index is called ____.",
      accepted: ["H3", "h3"],
      explanation: "H3 divides the globe into hexagons at 16 resolutions; each hexagon's six neighbours are equidistant from its centre.",
    },
  ],

  recap: [
    "Location updates (~250k/s) dominate writes; keep current positions in a sharded in-memory geo index with TTL and stream history to a log.",
    "Geohash/quadtree/H3 partition space; search the rider's cell plus neighbours, then filter by exact distance.",
    "Rank candidates by ETA, ideally with batched assignment in busy areas.",
    "Lock drivers atomically with a TTL so assignment is exclusive and self-healing.",
    "Trips follow a strict state machine stored in a strongly consistent database.",
    "Surge is computed per cell from demand/supply and locked into a quote.",
    "Partition by city/region so failures stay local.",
  ],

  flashcards: [
    { id: "fc-geohash", kind: "definition", front: "What is a geohash?", back: "A base32 string from interleaved longitude/latitude bits; longer strings = smaller cells; shared prefix usually means nearby." },
    { id: "fc-neighbours", kind: "mistake", front: "Why search 9 cells instead of 1?", back: "A point near a cell edge can have its nearest neighbours in adjacent cells." },
    { id: "fc-loc-store", kind: "interview", front: "Where do current driver locations live?", back: "In memory (Redis GEO / custom index), sharded by region, overwritten in place with a TTL; history goes to Kafka." },
    { id: "fc-driver-lock", kind: "syntax", front: "Redis command to lock a driver for an offer?", back: "`SET driver:{id}:lock {tripId} NX PX 15000`" },
    { id: "fc-quadtree", kind: "concept", front: "Advantage of a quadtree over fixed geohash cells?", back: "Cells adapt to density: dense areas split into smaller leaves, keeping drivers per cell balanced." },
  ],

  references: [
    { label: "H3: Uber's hexagonal hierarchical spatial index", url: "https://h3geo.org/docs/" },
    { label: "Redis: GEOSEARCH", url: "https://redis.io/docs/latest/commands/geosearch/" },
    { label: "Geohash (original description)", url: "http://geohash.org/site/tips.html" },
    { label: "Uber Engineering: H3", url: "https://www.uber.com/blog/h3/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const caseStudiesCommerce: Module = {
  slug: "case-studies-commerce",
  title: "Case Studies II: E-commerce and Ride Booking",
  level: "advanced",
  introduction: `Two transactional case studies where correctness is non-negotiable. The e-commerce platform combines a huge read-only catalog with a checkout path that must never oversell or double-charge. The ride booking platform ingests a quarter of a million location updates per second, answers geospatial queries in milliseconds and assigns each driver to exactly one rider. Both follow the full interview structure: requirements, estimates, API, data model, architecture, deep dives, trade-offs and failure modes.`,
  objectives: [
    "Design transactional flows (checkout, dispatch) with sagas, conditional updates and idempotency",
    "Separate high-volume read or ephemeral data from durable, strongly consistent records",
    "Apply geospatial indexing (geohash, quadtree, H3) to nearby search",
    "Present a complete design with numbers, trade-offs and failure modes",
  ],
  lessons: [ecommerce, rideBooking],
  quiz: [
    {
      id: "m10-common",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Inventory decrements and driver assignment both rely on the same underlying primitive. Which?",
      options: ["Eventual consistency", "An atomic compare-and-set / conditional update", "A CDN", "Read replicas"],
      answer: 1,
      explanation: "\"Take one unit if available\" and \"assign the driver if available\" are both check-and-modify operations that must be atomic to avoid double allocation.",
    },
    {
      id: "m10-idem",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which operations in these two designs should accept an idempotency key? (Select all that apply)",
      options: ["POST /checkout", "POST /rides", "GET /products/{id}", "Payment provider charge calls"],
      answers: [0, 1, 3],
      explanation: "Requests that create orders, trips or charges must be safe to retry. GETs are already idempotent.",
    },
    {
      id: "m10-ephemeral",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Driver GPS positions should be written synchronously to the primary relational database on every update.",
      answer: false,
      explanation: "They are ephemeral and arrive at ~250k/s. Keep the latest position in memory and stream history to an append-only log.",
    },
    {
      id: "m10-saga",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "In a checkout saga, payment authorisation succeeded but shipment booking failed permanently. What should happen?",
      options: ["Leave the payment authorised and retry forever", "Void the authorisation, release the inventory reservation, mark the order cancelled", "Roll back with a distributed transaction", "Delete the order row"],
      answer: 1,
      explanation: "Completed steps are compensated in reverse order. Keeping the order row (as CANCELLED) preserves an audit trail.",
    },
    {
      id: "m10-surge",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Why is the surge multiplier locked into a quote with an expiry?",
      options: ["To reduce database load", "So the rider pays the price they were shown even if surge changes a moment later", "Because surge is computed only once per day", "To make the ride request faster"],
      answer: 1,
      explanation: "Locking the multiplier keeps pricing honest and predictable between estimate and request; the expiry prevents stale quotes being used much later.",
    },
  ],
  assignment: {
    title: "Food delivery platform design",
    brief: "Combine both case studies: design a food delivery service (restaurants, customers, couriers) for 5M orders/day across 200 cities. Orders behave like e-commerce checkout; couriers behave like ride-booking drivers.",
    requirements: [
      "Requirements and estimates: orders/s, courier location writes/s, menu read QPS",
      "Checkout saga covering restaurant acceptance, payment authorisation and courier dispatch, with compensations",
      "Geospatial courier search with neighbour cells and exclusive courier assignment",
      "Implement and test in JavaScript: an idempotent order-creation handler and a courier nearest-search function",
      "Failure-mode table with at least six entries",
    ],
    acceptanceCriteria: [
      "No path can assign one courier to two orders or charge one order twice",
      "Every saga step has a named compensation or is explicitly the point of no return",
      "Estimates are numeric and drive at least three storage/scaling decisions",
      "Code passes tests for replays, conflicting keys and cell-boundary searches",
    ],
    stretchGoals: ["Batch-assign couriers to orders every 2 seconds using a greedy or Hungarian algorithm and compare total pickup distance"],
  },
  summary: [
    "Correctness-critical paths use atomic conditional updates, sagas with compensations and idempotency keys.",
    "High-volume read data (catalog) or ephemeral data (locations) live in caches, CDNs and in-memory indexes, not the transactional core.",
    "Geospatial search = cell index + neighbour cells + exact distance + ETA ranking.",
    "Isolate failures (per region, per service) and plan explicit recovery for every external call.",
  ],
};

export default caseStudiesCommerce;
