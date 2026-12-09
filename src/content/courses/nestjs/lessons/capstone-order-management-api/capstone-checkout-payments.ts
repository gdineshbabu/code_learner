import type { Lesson } from "@/types/content";

const capstoneCheckoutPayments: Lesson = {
  slug: "capstone-checkout-payments",
  title: "Capstone Part 2: Checkout, Payments, Events and Real-Time Status",
  level: "expert",
  minutes: 75,
  summary: "Implement the critical path of Orderly: idempotent order placement with atomic stock reservation, a verified payment webhook, outbox-driven background work, order expiry and live status updates over WebSockets.",
  objectives: [
    "Place orders idempotently with an `Idempotency-Key` header and a composite unique constraint",
    "Reserve stock atomically with conditional updates inside a Prisma interactive transaction",
    "Verify payment-provider webhooks with HMAC over the raw body and process them exactly once",
    "Publish domain events through a transactional outbox to BullMQ workers and WebSocket rooms",
    "Expire unpaid orders with delayed jobs and release their stock safely",
  ],
  keyConcepts: ["Idempotency-Key", "Interactive transaction", "Conditional update", "Optimistic locking", "Raw body webhook", "HMAC signature", "Transactional outbox", "Delayed job", "At-least-once delivery", "Socket.IO rooms"],

  what: `Part 2 implements the **write path** of Orderly, the code where money and stock change hands:

1. \`POST /orders\` with an \`Idempotency-Key\` header: validate the DTO, price the order on the server, and in **one database transaction** create the order and items, decrement stock with conditional updates, and write an \`order.placed\` outbox event.
2. \`POST /orders/:id/payment\`: create a payment intent at the provider and return its client secret.
3. \`POST /webhooks/payments\`: verify the provider's signature over the **raw request body**, deduplicate by the provider's event id, transition the order \`PENDING → PAID\` through the state machine, and write \`order.paid\` to the outbox.
4. An **outbox relay** moves events to BullMQ; workers send e-mails, and the \`OrdersGateway\` pushes status changes to the Socket.IO room \`order:<id>\`.
5. A **delayed job** created at placement cancels the order and releases stock if it is still unpaid after 30 minutes.`,

  why: `Checkout is where concurrency and partial failure cause real financial loss:

- A mobile client retries \`POST /orders\` after a timeout, and the customer is charged for two orders.
- Two customers buy the last unit at the same moment, and both orders succeed (overselling).
- The payment provider retries a webhook, and the order is "paid" twice, sending two e-mails and two shipments.
- The process crashes after committing the order but before enqueuing the confirmation e-mail, so the customer never hears back.
- An attacker posts a fake "payment succeeded" webhook.

Each mechanism in this lesson exists to close exactly one of those holes, and together they give the guarantees listed in Part 1's non-functional requirements.`,

  how: `- **Idempotency**: the client generates a UUID per checkout attempt and sends it as \`Idempotency-Key\`. The \`@@unique([customerId, idempotencyKey])\` constraint makes a duplicate insert fail with Prisma error \`P2002\`; the service then returns the existing order with the same status code as the first time.
- **Atomic stock reservation**: inside \`prisma.$transaction(async (tx) => ...)\`, each item runs \`UPDATE "Product" SET stock = stock - $q WHERE id = $id AND stock >= $q AND active\`. PostgreSQL takes a row lock and re-evaluates the condition, so concurrent buyers serialise on that row; if zero rows are updated the transaction throws and **everything** rolls back.
- **Webhook verification**: Nest is created with \`rawBody: true\`, so \`req.rawBody\` holds the exact bytes. The handler computes \`HMAC-SHA256(secret, timestamp + "." + rawBody)\`, compares with \`crypto.timingSafeEqual\`, and rejects old timestamps to stop replays.
- **Exactly-once effect**: a \`ProcessedWebhook\` row keyed by the provider's event id is inserted in the same transaction as the status change, so a retried webhook becomes a no-op. The status update itself is conditional on the expected \`status\` and \`version\`.
- **Outbox**: events are rows written in the business transaction. A relay (BullMQ repeatable job) reads unpublished rows with \`FOR UPDATE SKIP LOCKED\`, enqueues them with \`jobId = event.id\` and marks them published. Delivery is at-least-once, so every consumer is idempotent.`,

  subtopics: [
    {
      title: "Idempotent order placement",
      body: `The controller requires the header and passes it down; the service catches the unique-constraint violation. Returning the **original** result for a repeated key (instead of a 409) is what makes retries safe for clients: they can resend until they get an answer. If the same key arrives with a *different* body, return 422 so client bugs are visible (compare a hash of the request body stored with the order).`,
      code: {
        language: "typescript",
        filename: "src/orders/orders.controller.ts",
        code: `@Post()
@HttpCode(201)
@ApiHeader({ name: "Idempotency-Key", required: true, description: "UUID generated per checkout attempt" })
place(
  @CurrentUser() user: AuthUser,
  @Headers("idempotency-key", new ParseUUIDPipe({ version: "4" })) key: string,
  @Body() dto: PlaceOrderDto,
) {
  return this.orders.place(user.id, dto, key);
}

// orders.service.ts
async place(customerId: string, dto: PlaceOrderDto, key: string): Promise<OrderView> {
  try {
    return await this.createOrderTx(customerId, dto, key);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const existing = await this.orders.findByKey(customerId, key);
      if (existing.requestHash !== hashBody(dto)) throw new UnprocessableEntityException("Idempotency-Key reused with a different body");
      return toView(existing);                       // same answer as the first call
    }
    throw e;
  }
}`,
      },
    },
    {
      title: "The placement transaction: reserve stock, create order, write outbox",
      body: `Everything that must be all-or-nothing happens in one interactive transaction. Stock is decremented with \`updateMany\` plus a \`where\` condition, which Prisma translates into a single conditional \`UPDATE\`; the returned \`count\` tells you whether the reservation succeeded. Ordering item updates by product id avoids deadlocks between two orders that contain the same products in a different order.`,
      code: {
        language: "typescript",
        filename: "src/orders/orders.service.ts",
        code: `private createOrderTx(customerId: string, dto: PlaceOrderDto, key: string) {
  return this.prisma.$transaction(async (tx) => {
    const lines = mergeLines(dto.items).sort((a, b) => a.productId.localeCompare(b.productId)); // lock order
    const products = await tx.product.findMany({ where: { id: { in: lines.map((l) => l.productId) }, active: true } });
    const priced = priceOrder(lines, new Map(products.map((p) => [p.id, p])));   // pure function from Part 1

    for (const item of priced.items) {
      const { count } = await tx.product.updateMany({
        where: { id: item.productId, stock: { gte: item.quantity }, active: true },
        data: { stock: { decrement: item.quantity } },
      });
      if (count === 0) throw new ConflictException(\`Insufficient stock for \${item.productName}\`);
    }

    const order = await tx.order.create({
      data: { customerId, idempotencyKey: key, requestHash: hashBody(dto), totalCents: priced.totalCents, items: { create: priced.items } },
      include: { items: true },
    });

    await tx.outboxEvent.create({ data: { type: "order.placed", payload: { orderId: order.id, customerId, totalCents: order.totalCents } } });
    return toView(order);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 5_000 });
}`,
      },
    },
    {
      title: "Verifying and processing the payment webhook",
      body: `Signature verification needs the **exact bytes** the provider signed; a re-serialised \`JSON.stringify(req.body)\` may differ in whitespace or key order. Since NestJS 9.3 you can pass \`rawBody: true\` to \`NestFactory.create\` and read \`req.rawBody\` (type \`RawBodyRequest<Request>\`). The webhook route is \`@Public()\` (no JWT) but protected by the signature, a timestamp tolerance and its own throttling. Respond 2xx quickly; heavy work goes to the outbox.`,
      code: {
        language: "typescript",
        filename: "src/payments/payments-webhook.controller.ts",
        code: `@Public()
@Controller("webhooks/payments")
export class PaymentsWebhookController {
  constructor(private readonly payments: PaymentsService, private readonly config: ConfigService) {}

  @Post()
  @HttpCode(200)
  async handle(@Req() req: RawBodyRequest<Request>, @Headers("x-signature") header: string) {
    const event = verifyWebhook(req.rawBody!, header, this.config.getOrThrow("PAYMENT_WEBHOOK_SECRET"), Date.now());
    await this.payments.processEvent(event);         // idempotent
    return { received: true };
  }
}

// payments.service.ts
async processEvent(event: ProviderEvent) {
  if (event.type !== "payment.succeeded") return;
  await this.prisma.$transaction(async (tx) => {
    const fresh = await tx.processedWebhook.createMany({ data: [{ id: event.id }], skipDuplicates: true });
    if (fresh.count === 0) return;                   // already processed: retry is a no-op

    await tx.payment.create({ data: { orderId: event.orderId, providerRef: event.paymentId, amountCents: event.amount, status: "succeeded" } });
    const order = await tx.order.findUniqueOrThrow({ where: { id: event.orderId } });
    if (order.totalCents !== event.amount) throw new Error("Amount mismatch");   // alert, do not mark paid
    const to = nextStatus(order, "pay", { kind: "system" });
    const { count } = await tx.order.updateMany({
      where: { id: order.id, status: order.status, version: order.version },
      data: { status: to, version: { increment: 1 } },
    });
    if (count === 0) throw new ConflictException("Order changed concurrently");   // provider will retry
    await tx.outboxEvent.create({ data: { type: "order.paid", payload: { orderId: order.id, customerId: order.customerId } } });
  });
}`,
      },
    },
    {
      title: "Outbox relay, workers and live status",
      body: `The relay is a BullMQ job scheduler that runs every second (or is woken by PostgreSQL \`LISTEN/NOTIFY\`). It claims a batch of unpublished events with \`SELECT ... FOR UPDATE SKIP LOCKED\` so several replicas can relay in parallel without double work, adds each to the \`events\` queue with \`jobId: event.id\` (BullMQ ignores a duplicate \`jobId\` while the job exists), and sets \`publishedAt\`. Consumers:

- \`NotificationsProcessor\` sends the e-mail for \`order.paid\`, \`order.shipped\`, \`order.delivered\`; it records sent notifications by event id to stay idempotent.
- \`RealtimeProcessor\` calls \`OrdersGateway.emitStatus(orderId, status)\`, which emits to the room \`order:<id>\`. With the Socket.IO Redis adapter, the emit reaches clients connected to any replica.
- \`CatalogCacheProcessor\` invalidates cached product stock for \`order.placed\` and \`order.cancelled\`.`,
      code: {
        language: "typescript",
        filename: "src/outbox/outbox.relay.ts",
        code: `@Processor("outbox-relay")
export class OutboxRelay extends WorkerHost {
  constructor(private readonly prisma: PrismaService, @InjectQueue("events") private readonly events: Queue) { super(); }

  async process() {
    await this.prisma.$transaction(async (tx) => {
      const batch = await tx.$queryRaw<OutboxRow[]>\`
        SELECT id, type, payload FROM "OutboxEvent"
        WHERE "publishedAt" IS NULL ORDER BY "createdAt" LIMIT 100
        FOR UPDATE SKIP LOCKED\`;
      if (batch.length === 0) return;
      await this.events.addBulk(batch.map((e) => ({ name: e.type, data: e.payload, opts: { jobId: e.id, attempts: 8, backoff: { type: "exponential", delay: 1_000 } } })));
      await tx.outboxEvent.updateMany({ where: { id: { in: batch.map((e) => e.id) } }, data: { publishedAt: new Date() } });
    });
  }
}`,
      },
    },
    {
      title: "Expiring unpaid orders",
      body: `At placement the service adds a delayed job \`expire-order\` with \`delay: 30 * 60_000\` and \`jobId: "expire:" + orderId\`. When it runs, the processor tries the transition \`PENDING → CANCELLED\` as the system actor and, **in the same transaction**, increments stock back for each item. If the order was paid in the meantime the conditional update matches zero rows and the job simply finishes: the state machine plus the conditional update make the race between "payment arrives" and "expiry fires" safe without any distributed lock. A webhook that arrives *after* expiry finds a \`CANCELLED\` order; the payments service then issues an automatic refund and records why.`,
    },
  ],

  syntax: {
    body: "Bootstrap options this part depends on: raw body for webhooks, graceful shutdown for workers, and the Socket.IO Redis adapter for multi-replica rooms.",
    code: {
      language: "typescript",
      filename: "src/main.ts",
      code: `async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true, bufferLogs: true });
  app.useLogger(app.get(Logger));                    // nestjs-pino
  app.setGlobalPrefix("api");
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: "1" });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));

  const redisIo = new RedisIoAdapter(app);
  await redisIo.connectToRedis(app.get(ConfigService).getOrThrow("REDIS_URL"));
  app.useWebSocketAdapter(redisIo);

  app.enableShutdownHooks();                         // close BullMQ workers, Prisma, sockets on SIGTERM
  await app.listen(app.get(ConfigService).get("PORT", 3000));
}
bootstrap();`,
    },
  },

  examples: [
    {
      id: "idempotency-model",
      title: "Idempotency keys: retries return the original order",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const orders = new Map();          // key: customerId + "|" + idempotencyKey
let nextId = 1;

function placeOrder(customerId, key, body) {
  const k = customerId + "|" + key;
  const existing = orders.get(k);
  if (existing) {
    if (existing.body !== JSON.stringify(body)) return { status: 422, error: "key reused with different body" };
    return { status: 201, order: existing.order, replayed: true };
  }
  const order = { id: "o" + nextId++, total: body.qty * 1999 };
  orders.set(k, { order, body: JSON.stringify(body) });
  return { status: 201, order };
}

console.log(placeOrder("u1", "k-1", { qty: 2 }));
console.log(placeOrder("u1", "k-1", { qty: 2 }));   // client retry after a timeout
console.log(placeOrder("u1", "k-1", { qty: 3 }));   // buggy client reuses the key
console.log(placeOrder("u2", "k-1", { qty: 1 }));   // keys are scoped per customer`,
      expectedOutput: `{ status: 201, order: { id: 'o1', total: 3998 } }
{ status: 201, order: { id: 'o1', total: 3998 }, replayed: true }
{ status: 422, error: 'key reused with different body' }
{ status: 201, order: { id: 'o2', total: 1999 } }`,
      explanation: "The second call returns the *same* order with the same status code, so a client can retry blindly. In Orderly the map is the `@@unique([customerId, idempotencyKey])` constraint, which also holds when two retries hit different replicas at the same instant.",
    },
    {
      id: "conditional-stock-sql",
      title: "Conditional stock decrement in SQL",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `-- Reserve 2 units of product 3 (stock 60) and of product 7 (stock 0).
-- Each UPDATE only succeeds if enough stock remains; RETURNING shows what changed.
UPDATE products SET stock = stock - 2
WHERE id = 3 AND stock >= 2 AND active
RETURNING id, name, stock;

UPDATE products SET stock = stock - 2
WHERE id = 7 AND stock >= 2 AND active
RETURNING id, name, stock;`,
      explanation: "The first statement returns one row (Mechanical Keyboard, stock 58); the second returns **zero rows** because the Studio Monitor has no stock, which the service treats as \"reservation failed\" and rolls the whole transaction back. Under concurrency PostgreSQL locks the row for the first updater; the second waits, then re-checks `stock >= 2` against the committed value, so two buyers can never both take the last unit. This is what Prisma's `updateMany({ where: { stock: { gte } } })` sends.",
    },
    {
      id: "webhook-verify",
      title: "Verifying a signed webhook (signature, tolerance, replay)",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Toy keyed hash standing in for HMAC-SHA256 (use crypto.createHmac in Node).
function mac(secret, data) {
  let h = 2166136261;
  for (const ch of secret + ":" + data) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h.toString(16).padStart(8, "0");
}
function safeEqual(a, b) {                      // constant-time style comparison
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function verifyWebhook(rawBody, header, secret, nowMs, toleranceSec = 300) {
  const { t, v1 } = Object.fromEntries(header.split(",").map((p) => p.split("=")));
  if (!t || !v1) return "400 malformed signature header";
  if (Math.abs(nowMs / 1000 - Number(t)) > toleranceSec) return "400 timestamp outside tolerance";
  if (!safeEqual(mac(secret, t + "." + rawBody), v1)) return "400 bad signature";
  return JSON.parse(rawBody);
}

const secret = "whsec_test";
const raw = '{"id":"evt_1","type":"payment.succeeded","orderId":"o1","amount":3998}';
const t = 1735689600;
const header = "t=" + t + ",v1=" + mac(secret, t + "." + raw);

console.log(verifyWebhook(raw, header, secret, t * 1000 + 10_000));
console.log(verifyWebhook(raw.replace("3998", "1"), header, secret, t * 1000));
console.log(verifyWebhook(raw, header, secret, (t + 3600) * 1000));
console.log(verifyWebhook(JSON.stringify(JSON.parse(raw), null, 1), header, secret, t * 1000));`,
      expectedOutput: `{ id: 'evt_1', type: 'payment.succeeded', orderId: 'o1', amount: 3998 }
400 bad signature
400 timestamp outside tolerance
400 bad signature`,
      explanation: "Tampering with the amount breaks the signature; an old captured request is rejected by the timestamp tolerance; and simply **re-serialising** the parsed JSON (different whitespace) also fails, which is why the handler must use `req.rawBody` instead of `JSON.stringify(req.body)`. Real providers use HMAC-SHA256 and `crypto.timingSafeEqual`.",
    },
    {
      id: "race-expiry-payment",
      title: "Racing expiry against payment with conditional updates",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const db = { order: { id: "o1", status: "PENDING", version: 0 }, stock: 8 };

// UPDATE orders SET status = $to, version = version + 1 WHERE id = $id AND status = $from AND version = $v
function conditionalUpdate(from, to, version) {
  const o = db.order;
  if (o.status !== from || o.version !== version) return 0;
  o.status = to; o.version++;
  return 1;
}

async function onPaymentWebhook(snapshot) {
  await Promise.resolve();                       // simulated I/O
  const n = conditionalUpdate("PENDING", "PAID", snapshot.version);
  console.log("payment:", n === 1 ? "order paid" : "order no longer pending -> refund");
}
async function onExpiryJob(snapshot) {
  const n = conditionalUpdate("PENDING", "CANCELLED", snapshot.version);
  if (n === 1) db.stock += 2;                    // release reserved stock in the same transaction
  console.log("expiry:", n === 1 ? "cancelled, stock released" : "skipped, order already changed");
}

// Both read the same snapshot, then race.
const snap = { ...db.order };
await Promise.all([onPaymentWebhook(snap), onExpiryJob(snap)]);
console.log(db.order, "stock:", db.stock);`,
      expectedOutput: `expiry: cancelled, stock released
payment: order no longer pending -> refund
{ id: 'o1', status: 'CANCELLED', version: 1 } stock: 10`,
      explanation: "Exactly one of the two writers wins because the update is conditional on the status and version it read. The loser learns it lost (zero rows) and takes the compensating path: here the late payment triggers an automatic refund. Swap the order of the awaits and the payment wins while expiry is skipped; either way the data stays consistent without locks held across I/O.",
    },
    {
      id: "orders-gateway",
      title: "Real-world: pushing order status to the owner's room",
      level: "real-world",
      language: "typescript",
      filename: "src/realtime/orders.gateway.ts",
      code: `@WebSocketGateway({ namespace: "/orders", cors: { origin: ["https://shop.example.com"], credentials: true } })
export class OrdersGateway implements OnGatewayConnection {
  @WebSocketServer() server: Namespace;
  constructor(private readonly jwt: JwtService, private readonly orders: OrdersService) {}

  async handleConnection(client: Socket) {
    try {
      const user = await this.jwt.verifyAsync<AccessPayload>(client.handshake.auth?.token);
      client.data.user = { id: user.sub, role: user.role };
    } catch {
      client.disconnect(true);                         // unauthenticated sockets never join rooms
    }
  }

  @SubscribeMessage("orders:watch")
  async watch(@ConnectedSocket() client: Socket, @MessageBody(new ParseUUIDPipe()) orderId: string) {
    await this.orders.findForActor(orderId, { kind: "user", ...client.data.user });  // 404 for others' orders
    await client.join(\`order:\${orderId}\`);
    return { watching: orderId };                      // acknowledgement
  }

  emitStatus(orderId: string, status: OrderStatus) {
    this.server.to(\`order:\${orderId}\`).emit("orders:status", { orderId, status, at: new Date().toISOString() });
  }
}`,
      explanation: "Authentication happens at the handshake, authorization when joining a room (reusing the same scoped query as the REST endpoint, so a customer cannot watch someone else's order). Emits come from the `RealtimeProcessor` after the outbox event, never from inside the database transaction, so clients never see a status that was rolled back.",
    },
  ],

  visualization: {
    id: "db-transactions",
    caption: "Step through two concurrent transactions. Watch how the second `UPDATE` on the same product row waits for the first to commit and then re-evaluates its `WHERE stock >= quantity` condition: that is why conditional updates prevent overselling without application-level locks.",
  },

  internals: `### What Prisma does for an interactive transaction

\`$transaction(async (tx) => ...)\` checks out one connection from the pool, sends \`BEGIN\` (with \`SET TRANSACTION ISOLATION LEVEL\` if requested), runs every \`tx.*\` call on that connection, and sends \`COMMIT\` when the callback resolves or \`ROLLBACK\` when it throws or exceeds \`timeout\` (default 5 s). Because the connection is held for the whole callback, never call external services (payment provider, S3, e-mail) inside it: a slow HTTP call would hold row locks and a pool connection.

### Why outbox + BullMQ instead of enqueuing directly

Enqueuing inside the transaction is not atomic with the commit (Redis and PostgreSQL are separate systems): a rollback after enqueue sends an e-mail for an order that does not exist; a crash after commit and before enqueue loses the e-mail. Writing the event row in the same transaction makes "order changed" and "event recorded" atomic; the relay then delivers **at least once**, and \`jobId\` deduplication plus idempotent consumers turn that into an exactly-once *effect*.

### Webhook retries and status codes

Payment providers retry deliveries that do not get a 2xx response within a few seconds, typically with exponential backoff for up to several days. Return 200 for duplicates (they are not errors), 400 for bad signatures (do not retry), and 5xx only for transient failures you want retried, such as an optimistic-lock conflict.`,

  mistakes: [
    {
      title: "Read-then-write stock checks",
      explanation: "Reading `stock`, checking it in JavaScript and then writing `stock - q` lets two concurrent requests both see enough stock. Put the condition in the `UPDATE`'s `WHERE` clause (or lock the row with `SELECT ... FOR UPDATE`).",
      wrong: { language: "typescript", code: `const p = await tx.product.findUnique({ where: { id } });
if (p.stock < q) throw new ConflictException();
await tx.product.update({ where: { id }, data: { stock: p.stock - q } });` },
      right: { language: "typescript", code: `const { count } = await tx.product.updateMany({
  where: { id, stock: { gte: q } },
  data: { stock: { decrement: q } },
});
if (count === 0) throw new ConflictException("Insufficient stock");` },
    },
    {
      title: "Verifying signatures over the parsed body",
      explanation: "`JSON.stringify(req.body)` rarely reproduces the exact bytes the provider signed. Enable `rawBody: true` and verify `req.rawBody`.",
      wrong: { language: "typescript", code: `verify(JSON.stringify(req.body), signature);` },
      right: { language: "typescript", code: `// NestFactory.create(AppModule, { rawBody: true })
verify(req.rawBody!, signature);` },
    },
    {
      title: "Calling the payment provider inside a database transaction",
      explanation: "A slow or failing HTTP call holds row locks and a pooled connection, and a rollback cannot undo the remote charge. Commit first, then call external systems, recording their outcome in a separate step (or via the outbox).",
    },
    {
      title: "Emitting WebSocket events before commit",
      explanation: "If the transaction later rolls back, clients have already seen a status that never existed. Emit from the outbox consumer, after commit.",
    },
  ],

  bestPractices: [
    "Require an `Idempotency-Key` on every non-idempotent POST that creates money-related resources, and replay the original response.",
    "Enforce stock and state invariants in the database with conditional updates or row locks, not in application reads.",
    "Lock rows in a consistent order (sort by id) to avoid deadlocks between concurrent transactions.",
    "Verify webhooks over the raw body with HMAC, constant-time comparison and a timestamp tolerance; dedupe by event id.",
    "Write domain events to an outbox in the business transaction; make every consumer idempotent.",
    "Keep transactions short: no network calls to third parties inside them.",
  ],

  interview: [
    {
      question: "How do you prevent overselling the last item under concurrent checkouts?",
      answer: "Make the stock decrement conditional and atomic: `UPDATE product SET stock = stock - q WHERE id = $1 AND stock >= q` inside the order transaction, and fail the transaction when zero rows are affected. PostgreSQL row locks serialise concurrent updaters and re-check the condition after the first commits. Alternatives are `SELECT ... FOR UPDATE` then update, or a `CHECK (stock >= 0)` constraint as a safety net. Locking rows in a consistent order prevents deadlocks.",
      level: "advanced",
    },
    {
      question: "How do you make a payment webhook handler safe against retries and forgery?",
      answer: "Verify an HMAC signature over the raw body with a shared secret using constant-time comparison, reject timestamps outside a tolerance window, record the provider event id in a unique table in the same transaction as the state change so duplicates are no-ops, check the amount and currency against the order, transition through the state machine with a conditional update, return 2xx quickly and defer side effects to the outbox.",
      level: "advanced",
    },
    {
      question: "What is the transactional outbox and what delivery guarantee does it give?",
      answer: "Events are inserted into an outbox table in the same database transaction as the business change, so either both happen or neither does. A relay publishes unpublished rows to the broker and marks them published. If the relay crashes between publishing and marking, the event is published again, so delivery is at-least-once; consumers must be idempotent (dedupe by event id) to achieve an exactly-once effect.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "reserve-stock",
      title: "Atomic multi-item stock reservation",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `reserve(stock, lines)` where `stock` is an object `{ productId: quantity }` and `lines` is an array of `{ productId, quantity }` (the same product may appear more than once). Return `{ ok: true, stock: <new stock object> }` if **every** product has enough stock after merging duplicate lines, otherwise `{ ok: false, failed: <productId> }` naming the first failing product in **ascending productId order**. On failure nothing may change. Never mutate the input object. Unknown products fail. Quantities must be positive integers; a line with an invalid quantity fails with that productId.",
      requirements: ["Merge duplicate lines before checking", "Process products in sorted id order (as a real transaction would to avoid deadlocks)", "All-or-nothing: the input is never mutated"],
      input: `reserve({ a: 5, b: 1 }, [{ productId: "b", quantity: 1 }, { productId: "a", quantity: 2 }])`,
      expectedOutput: `{ ok: true, stock: { a: 3, b: 0 } }`,
      starter: `function reserve(stock, lines) {
  for (const l of lines) {
    if (stock[l.productId] < l.quantity) return { ok: false, failed: l.productId };
    stock[l.productId] -= l.quantity;
  }
  return { ok: true, stock };
}
`,
      hints: [
        "Copy the stock first: `const next = { ...stock }`. Only return it if everything succeeds.",
        "Merge lines into a Map, then iterate `[...merged.keys()].sort()`.",
        "Fail when `!(id in stock)`, when quantity is not a positive integer, or when `next[id] < qty`.",
      ],
      tests: [
        { description: "reserves all lines", call: `reserve({ a: 5, b: 1 }, [{ productId: "b", quantity: 1 }, { productId: "a", quantity: 2 }])`, expected: { ok: true, stock: { a: 3, b: 0 } } },
        { description: "duplicate lines are merged", call: `reserve({ a: 3 }, [{ productId: "a", quantity: 2 }, { productId: "a", quantity: 2 }])`, expected: { ok: false, failed: "a" } },
        { description: "first failure in sorted order", call: `reserve({ a: 0, b: 0 }, [{ productId: "b", quantity: 1 }, { productId: "a", quantity: 1 }])`, expected: { ok: false, failed: "a" } },
        { description: "input never mutated on failure", call: `(() => { const s = { a: 5, b: 0 }; reserve(s, [{ productId: "a", quantity: 2 }, { productId: "b", quantity: 1 }]); return s; })()`, expected: { a: 5, b: 0 } },
        { description: "input never mutated on success", call: `(() => { const s = { a: 5 }; reserve(s, [{ productId: "a", quantity: 2 }]); return s; })()`, expected: { a: 5 }, hidden: true },
        { description: "unknown product fails", call: `reserve({ a: 5 }, [{ productId: "zzz", quantity: 1 }])`, expected: { ok: false, failed: "zzz" }, hidden: true },
        { description: "non-positive quantity fails", call: `reserve({ a: 5 }, [{ productId: "a", quantity: 0 }])`, expected: { ok: false, failed: "a" }, hidden: true },
      ],
      solution: `function reserve(stock, lines) {
  const merged = new Map();
  for (const l of lines) {
    if (!Number.isInteger(l.quantity) || l.quantity <= 0) return { ok: false, failed: l.productId };
    merged.set(l.productId, (merged.get(l.productId) ?? 0) + l.quantity);
  }
  const next = { ...stock };
  for (const id of [...merged.keys()].sort()) {
    const qty = merged.get(id);
    if (!(id in next) || next[id] < qty) return { ok: false, failed: id };
    next[id] -= qty;
  }
  return { ok: true, stock: next };
}`,
      explanation: "Merging lines makes the check per product; sorting mirrors the deadlock-avoidance rule for row locks; working on a copy mirrors a transaction: either the new state is committed as a whole or the old state remains untouched.",
    },
    {
      kind: "code",
      id: "staff-paid-queue",
      title: "Staff dashboard: paid orders awaiting shipment",
      difficulty: "medium",
      language: "sql",
      prompt: "Staff need a list of orders that are `paid` but not yet shipped, oldest first. Using the seed tables `orders`, `customers` and `order_items`, return columns `order_id`, `customer` (the customer's name), `ordered_at` (cast to text) and `total` (sum of `quantity * unit_price` for the order), ordered by `ordered_at` ascending.",
      requirements: ["Only orders with status 'paid'", "One row per order", "Cast ordered_at to text", "Order by ordered_at ascending"],
      hints: [
        "Join `orders` to `customers` on `customer_id` and to `order_items` on `order_id`.",
        "`GROUP BY o.id, c.name, o.ordered_at` and `SUM(oi.quantity * oi.unit_price) AS total`.",
      ],
      starter: `SELECT o.id AS order_id, o.status
FROM orders o
WHERE o.status = 'paid';`,
      tests: [
        {
          description: "paid orders with totals, oldest first",
          expected: [
            { order_id: 9, customer: "Ivan Petrov", ordered_at: "2024-04-20", total: 1978 },
            { order_id: 13, customer: "Ava Patel", ordered_at: "2024-06-30", total: 118.5 },
            { order_id: 18, customer: "George Brown", ordered_at: "2024-09-02", total: 179.97 },
          ],
          orderMatters: true,
        },
        {
          description: "exactly one row per paid order: the order_items join is aggregated, not duplicated",
          expected: [
            { order_id: 9, customer: "Ivan Petrov", ordered_at: "2024-04-20", total: 1978 },
            { order_id: 13, customer: "Ava Patel", ordered_at: "2024-06-30", total: 118.5 },
            { order_id: 18, customer: "George Brown", ordered_at: "2024-09-02", total: 179.97 },
          ],
          orderMatters: true,
          hidden: true,
        },
      ],
      solution: `SELECT o.id AS order_id,
       c.name AS customer,
       o.ordered_at::text AS ordered_at,
       SUM(oi.quantity * oi.unit_price) AS total
FROM orders o
JOIN customers c ON c.id = o.customer_id
JOIN order_items oi ON oi.order_id = o.id
WHERE o.status = 'paid'
GROUP BY o.id, c.name, o.ordered_at
ORDER BY o.ordered_at;`,
      explanation: "This is the query behind `GET /staff/orders?status=PAID`. In Orderly the total is stored on the order (`totalCents`) at placement, so the endpoint does not aggregate on every request, but this query is how you would verify or backfill that stored value. An index on `(status, createdAt)` keeps it fast as the table grows.",
    },
  ],

  quiz: [
    {
      id: "q-cap2-retry",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A client retries `POST /orders` with the same `Idempotency-Key` and the same body after a network timeout. The first request had succeeded. What should the API return?",
      options: ["409 Conflict", "201 with the original order", "A new order", "422 Unprocessable Entity"],
      answer: 1,
      optionNotes: ["Returning an error forces clients to special-case retries.", null, "That is the double-charge bug idempotency keys prevent.", "422 is for the same key with a *different* body."],
      explanation: "Idempotent retries must produce the same result as the original request so clients can retry safely.",
    },
    {
      id: "q-cap2-rawbody",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Webhook signature verification fails for every genuine event. What is the most likely bug?",
      code: { language: "typescript", code: `@Post()
handle(@Body() body: ProviderEvent, @Headers("x-signature") sig: string) {
  verify(JSON.stringify(body), sig, this.secret);
}` },
      options: ["The secret should be base64-decoded", "The signature is computed over the raw bytes, but the code verifies a re-serialised body", "`@Headers` names are case-sensitive", "Webhooks must use GET"],
      answer: 1,
      explanation: "Re-serialising parsed JSON changes whitespace and possibly key order. Create the app with `rawBody: true` and verify `req.rawBody`.",
    },
    {
      id: "q-cap2-outbox",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements about the outbox relay in Orderly are true? (Select all that apply)",
      options: ["Events can be delivered more than once", "`FOR UPDATE SKIP LOCKED` lets several relay instances work in parallel without claiming the same rows", "Consumers do not need to be idempotent because BullMQ guarantees exactly-once delivery", "The outbox row is written in the same transaction as the order change"],
      answers: [0, 1, 3],
      explanation: "A crash between enqueue and marking published causes redelivery, so consumers dedupe by event id. BullMQ offers at-least-once processing (a job can be retried after a stalled worker).",
    },
    {
      id: "q-cap2-ws-emit",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Emitting the `orders:status` WebSocket event inside the database transaction, before commit, is safe because Socket.IO buffers events until the transaction finishes.",
      answer: false,
      explanation: "Socket.IO knows nothing about your transaction. Emit after commit (from the outbox consumer) so clients never see rolled-back states.",
    },
    {
      id: "q-cap2-race",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "Both handlers read `{ status: 'PENDING', version: 3 }`. The expiry job runs `UPDATE ... SET status='CANCELLED', version=4 WHERE id=$1 AND status='PENDING' AND version=3` and commits first. How many rows does the payment handler's `UPDATE ... SET status='PAID' WHERE id=$1 AND status='PENDING' AND version=3` affect?",
      options: ["1", "0", "It throws a deadlock error", "2"],
      answer: 1,
      explanation: "The row now has status CANCELLED and version 4, so the condition matches nothing. The payment handler detects zero rows and takes the refund path.",
    },
  ],

  recap: [
    "Idempotency keys plus a composite unique constraint make order creation safe to retry.",
    "Conditional `UPDATE ... WHERE stock >= q` inside one transaction prevents overselling; lock rows in id order.",
    "Webhooks: HMAC over the raw body, constant-time compare, timestamp tolerance, dedupe by event id.",
    "The outbox makes events atomic with business changes; delivery is at-least-once, consumers are idempotent.",
    "Conditional status updates resolve races between payment and expiry without distributed locks.",
  ],

  flashcards: [
    { id: "fc-cap2-idem", kind: "definition", front: "Idempotency-Key?", back: "A client-generated id per logical operation; the server stores it with the result and replays that result on retries." },
    { id: "fc-cap2-cond", kind: "syntax", front: "Prisma conditional stock decrement?", back: "`tx.product.updateMany({ where: { id, stock: { gte: q } }, data: { stock: { decrement: q } } })` and check `count`." },
    { id: "fc-cap2-raw", kind: "syntax", front: "Access the raw request body in Nest?", back: "`NestFactory.create(AppModule, { rawBody: true })` then `@Req() req: RawBodyRequest<Request>` and `req.rawBody`." },
    { id: "fc-cap2-skip", kind: "concept", front: "Why `FOR UPDATE SKIP LOCKED` in the outbox relay?", back: "Each relay instance claims different rows without waiting on locks held by others." },
    { id: "fc-cap2-tx-http", kind: "mistake", front: "Calling the payment API inside `$transaction`?", back: "Holds locks and a pool connection during network I/O and cannot be rolled back. Commit first, call after." },
  ],

  references: [
    { label: "NestJS: Raw body", url: "https://docs.nestjs.com/faq/raw-body" },
    { label: "Prisma: Transactions and batch queries", url: "https://www.prisma.io/docs/orm/prisma-client/queries/transactions" },
    { label: "PostgreSQL 17: SELECT locking clause (SKIP LOCKED)", url: "https://www.postgresql.org/docs/17/sql-select.html#SQL-FOR-UPDATE-SHARE" },
    { label: "BullMQ: Job ids", url: "https://docs.bullmq.io/guide/jobs/job-ids" },
    { label: "IETF draft: The Idempotency-Key HTTP Header Field", url: "https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/" },
  ],
};

export default capstoneCheckoutPayments;
