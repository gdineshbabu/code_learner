import type { Lesson } from "@/types/content";

const microservicePatterns: Lesson = {
  slug: "microservice-patterns",
  title: "Microservice Patterns: Sagas, Idempotent Consumers, Contracts and Resilience",
  level: "expert",
  minutes: 45,
  summary: "Keep data consistent and services resilient once a Nest system is split: database per service, sagas with compensations, idempotent consumers, versioned message contracts in a shared library, timeouts, retries and circuit breakers, and correlation ids across messages.",
  objectives: [
    "Explain why distributed transactions are avoided and how sagas replace them",
    "Implement orchestrated and choreographed sagas with compensating actions",
    "Make message consumers idempotent with an inbox (processed-messages) table",
    "Version message contracts safely in a Nest monorepo shared library",
    "Protect callers with timeouts, bounded retries and circuit breakers, and trace requests across services",
  ],
  keyConcepts: ["Database per service", "Saga", "Orchestration", "Choreography", "Compensating action", "Idempotent consumer", "Inbox table", "Message contract", "Schema evolution", "Circuit breaker", "Correlation id", "Nest monorepo"],

  what: `Once an application is split into services that each own their database, a business operation such as "place order" spans several services: Orders records the order, Inventory reserves stock, Payments charges the card. There is no single database transaction that covers all three.

This lesson covers the patterns that make such systems correct and robust:

- **Saga**: a sequence of local transactions, one per service, where each step has a **compensating action** that semantically undoes it (release stock, refund payment) if a later step fails. Sagas are coordinated either by an **orchestrator** that sends commands or by **choreography**, where services react to each other's events.
- **Idempotent consumer**: because brokers deliver at least once, consumers record processed message ids so redelivered messages have no second effect.
- **Message contracts**: event and command shapes shared through a versioned library (\`libs/contracts\` in a Nest monorepo) and evolved compatibly.
- **Resilience**: timeouts, retries with backoff and jitter, and **circuit breakers** for synchronous calls; **correlation ids** propagated through every message for tracing.`,

  why: `The transport lesson showed how Nest services talk. The hard part is what happens when they partially fail, which in production is constant: pods restart mid-request, brokers redeliver, networks time out after the remote side already committed.

- **Two-phase commit** across services couples their availability (one slow participant blocks all) and is not supported by most brokers and managed databases. Sagas accept temporary inconsistency in exchange for availability, with explicit compensation.
- **At-least-once delivery** means duplicates: a non-idempotent payment consumer charges twice.
- **Contract drift**: one team renames a field in an event and every consumer silently breaks.
- **Cascading failures**: a slow downstream service ties up every caller's connections and threads unless calls time out and circuits open.

These patterns are also why the capstone starts as a modular monolith: you should only pay this complexity once a boundary needs independent scaling or deployment.`,

  how: `**Orchestrated saga for checkout:**

1. Orders creates the order as \`PENDING\` and an outbox command \`inventory.reserve\` in one local transaction.
2. Inventory consumes it, reserves stock in its own transaction (idempotently, keyed by order id) and emits \`inventory.reserved\` or \`inventory.rejected\`.
3. The orchestrator (in Orders) reacts: on \`reserved\` it sends \`payments.charge\`; on \`rejected\` it marks the order \`CANCELLED\`.
4. Payments emits \`payment.succeeded\` or \`payment.failed\`. On failure, the orchestrator sends the **compensation** \`inventory.release\` and cancels the order. On success it confirms the order.
5. The orchestrator stores the saga state (current step, timestamps) so it can resume after a crash and time out stuck sagas.

Each step is a local ACID transaction plus an outbox message; each consumer deduplicates by message id; each compensation is itself idempotent. The overall operation is **eventually consistent**: for a short time, stock can be reserved for an order that will be cancelled, which the domain must tolerate (e.g. \`PENDING\` orders are not shipped).`,

  subtopics: [
    {
      title: "Database per service and the end of cross-service transactions",
      body: `Each service owns its tables; other services never query them directly. Data another service needs arrives through its API or through events it keeps a **local read model** of (Orders keeps product names and prices it saw at checkout).

Consequences:

- No foreign keys or joins across services; references are ids validated at write time.
- No \`BEGIN ... COMMIT\` across services; use sagas for multi-service writes.
- Each service publishes facts about its own state (\`order.placed\`, \`stock.changed\`) via the **transactional outbox** (built in the capstone), so the event is sent if and only if the local transaction commits.

If two "services" constantly need each other's data in the same transaction, the boundary is wrong: merge them back into one module.`,
    },
    {
      title: "Sagas: orchestration vs choreography",
      body: `| | Orchestration | Choreography |
|---|---|---|
| Control | a central orchestrator sends commands and tracks state | each service reacts to events and emits its own |
| Visibility | the whole flow is in one place | flow is spread across services |
| Coupling | orchestrator knows all participants | participants know only events |
| Good for | multi-step business processes with timeouts | simple, few-step reactions (send e-mail on \`order.paid\`) |

Compensations are **semantic**, not rollbacks: a charged card is refunded (a new transaction visible on the statement), not "uncharged". Order steps so that hard-to-compensate actions come last (*pivot transaction*): reserve stock first, charge the card, then ship, because shipping cannot be undone.

In Nest, an orchestrator is a provider with \`@EventPattern\` handlers that load the saga row, decide the next command and write it to the outbox in the same transaction as the state change. Libraries exist, but a small explicit state machine is usually clearer.`,
      code: {
        language: "typescript",
        filename: "apps/orders/src/checkout/checkout.saga.ts",
        code: `@Controller()
export class CheckoutSaga {
  constructor(private readonly prisma: PrismaService) {}

  @EventPattern(Events.InventoryReserved)
  async onReserved(@Payload() e: InventoryReservedV1, @Ctx() ctx: RmqContext) {
    await this.step(e.messageId, e.orderId, "RESERVED", { type: Commands.ChargePayment, payload: { orderId: e.orderId, amountCents: e.amountCents } });
    ctx.getChannelRef().ack(ctx.getMessage());
  }

  @EventPattern(Events.PaymentFailed)
  async onPaymentFailed(@Payload() e: PaymentFailedV1, @Ctx() ctx: RmqContext) {
    await this.step(e.messageId, e.orderId, "COMPENSATING", { type: Commands.ReleaseStock, payload: { orderId: e.orderId } });
    ctx.getChannelRef().ack(ctx.getMessage());
  }

  private step(messageId: string, orderId: string, state: SagaState, next: OutboxCommand) {
    return this.prisma.$transaction(async (tx) => {
      const fresh = await tx.inbox.createMany({ data: [{ messageId }], skipDuplicates: true });
      if (fresh.count === 0) return;                                  // duplicate delivery
      await tx.checkoutSaga.update({ where: { orderId }, data: { state } });
      await tx.outbox.create({ data: { type: next.type, payload: next.payload } });
    });
  }
}`,
      },
    },
    {
      title: "Idempotent consumers with an inbox table",
      body: `Brokers (RabbitMQ, Kafka, NATS JetStream, SQS) deliver **at least once**: a consumer that processes a message and crashes before acknowledging it will see it again. Make every handler idempotent:

1. Every message carries a unique \`messageId\` (UUID set by the producer, stable across redeliveries).
2. In the **same database transaction** as the side effect, insert \`messageId\` into an \`inbox\` (processed-messages) table with a unique constraint. If the insert conflicts, the message was already handled: acknowledge and skip.
3. Acknowledge the message only **after** the transaction commits (manual ack, \`noAck: false\` with RabbitMQ).

Where possible, also make the operation naturally idempotent: \`UPDATE ... WHERE status = 'PENDING'\`, upserts keyed by business ids, payment provider idempotency keys. Prune old inbox rows after the broker's maximum redelivery window.`,
    },
    {
      title: "Message contracts and versioning in a Nest monorepo",
      body: `A Nest monorepo (\`nest generate app orders\`, \`nest generate library contracts\`) lets every app import \`@app/contracts\`: pattern names as constants and payload types (classes with class-validator decorators, or Zod schemas).

Rules for evolving contracts without breaking running consumers:

- Treat events as **public APIs**. Only add optional fields; never rename, remove or change the type of a field in place.
- For breaking changes, publish a new version (\`order.placed.v2\` or a \`version\` field), have consumers support both, migrate them, then stop producing v1.
- Consumers validate payloads (\`ValidationPipe\` on \`@Payload()\` or a schema parse) and send invalid messages to a dead-letter queue instead of crashing in a redelivery loop.
- Deploy order: consumers that understand the new shape first, producers second.

For Kafka with many teams, a schema registry (Avro/Protobuf/JSON Schema with compatibility checks) enforces these rules automatically; gRPC gets the same guarantees from \`.proto\` field numbers.`,
    },
    {
      title: "Resilience: timeouts, retries, circuit breakers and tracing",
      body: `For synchronous calls (\`client.send()\`, gRPC, HTTP):

- **Timeout every call** (\`.pipe(timeout(2000))\` on \`send()\` observables, gRPC deadlines). A call without a timeout can hang a request forever.
- **Retry** only idempotent operations, a bounded number of times, with exponential backoff and jitter; respect the caller's overall deadline.
- **Circuit breaker**: after N consecutive failures, fail fast for a cool-down period instead of piling up requests on a sick service, then let one trial call through (half-open). Libraries such as \`opossum\` implement this; the logic is small enough to write (see the example).
- **Fallbacks**: degrade gracefully (cached recommendations, "payment pending" status) rather than failing the whole user request.

**Correlation**: generate or accept an id at the edge (\`x-request-id\`) and put it in every outgoing message's headers/metadata (RabbitMQ \`RmqRecordBuilder\` headers, Kafka headers, gRPC metadata). Better, use OpenTelemetry, whose context propagation and auto-instrumentation give you distributed traces across HTTP, gRPC and messaging.`,
    },
  ],

  syntax: {
    body: "Contracts shared by producer and consumer (display only).",
    code: {
      language: "typescript",
      code: `// libs/contracts/src/orders.ts
export const Events = { OrderPlaced: "order.placed.v1", InventoryReserved: "inventory.reserved.v1", PaymentFailed: "payment.failed.v1" } as const;

export class OrderPlacedV1 {
  @IsUUID() messageId: string;
  @IsUUID() orderId: string;
  @IsInt() @Min(0) totalCents: number;
  @IsOptional() @IsString() couponCode?: string;   // added later: optional, so v1 stays compatible
}

// producer
this.client.emit(Events.OrderPlaced, new RmqRecordBuilder(payload).setOptions({ headers: { "x-correlation-id": correlationId }, messageId: payload.messageId }).build());

// consumer
@EventPattern(Events.OrderPlaced)
handle(@Payload(new ValidationPipe({ whitelist: true })) e: OrderPlacedV1, @Ctx() ctx: RmqContext) {}`,
    },
  },

  examples: [
    {
      id: "idempotent-consumer",
      title: "An idempotent consumer survives redelivery",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function makeConsumer({ idempotent }) {
  const inbox = new Set();
  const charges = [];
  return {
    charges,
    handle(msg) {
      if (idempotent) {
        if (inbox.has(msg.messageId)) return "duplicate " + msg.messageId + " skipped";
        inbox.add(msg.messageId); // in real code: same DB transaction as the charge
      }
      charges.push(msg.orderId + ":" + msg.amountCents);
      return "charged " + msg.orderId;
    },
  };
}

// The broker redelivers m-1 because the first ack was lost
const deliveries = [
  { messageId: "m-1", orderId: "o-42", amountCents: 2599 },
  { messageId: "m-1", orderId: "o-42", amountCents: 2599 },
  { messageId: "m-2", orderId: "o-43", amountCents: 1000 },
];

for (const idempotent of [false, true]) {
  const consumer = makeConsumer({ idempotent });
  const log = deliveries.map((d) => consumer.handle(d));
  console.log(idempotent ? "with inbox:" : "naive:", log.join(" | "));
  console.log("charges:", consumer.charges.length);
}`,
      expectedOutput: `naive: charged o-42 | charged o-42 | charged o-43
charges: 3
with inbox: charged o-42 | duplicate m-1 skipped | charged o-43
charges: 2`,
      explanation: "A lost acknowledgement is enough to deliver the same message twice. Recording the message id in the same transaction as the side effect makes the second delivery a no-op. If the transaction rolls back, the id is not recorded either, so the retry still does the work.",
    },
    {
      id: "saga-compensation",
      title: "An orchestrated saga with compensations",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `type Step = { name: string; run: () => Promise<void>; compensate: () => Promise<void> };

async function runSaga(steps: Step[], log: string[]) {
  const done: Step[] = [];
  for (const step of steps) {
    try {
      await step.run();
      log.push("ok " + step.name);
      done.push(step);
    } catch (err) {
      log.push("failed " + step.name + ": " + (err as Error).message);
      for (const s of [...done].reverse()) {
        await s.compensate();
        log.push("compensated " + s.name);
      }
      return "CANCELLED";
    }
  }
  return "CONFIRMED";
}

const state = { stock: 5, balanceCharged: 0 };
const checkout = (cardOk: boolean): Step[] => [
  { name: "reserve-stock", run: async () => { state.stock -= 2; }, compensate: async () => { state.stock += 2; } },
  {
    name: "charge-card",
    run: async () => { if (!cardOk) throw new Error("card declined"); state.balanceCharged += 5000; },
    compensate: async () => { state.balanceCharged -= 5000; }, // a refund, not an "uncharge"
  },
  { name: "confirm-order", run: async () => {}, compensate: async () => {} },
];

for (const cardOk of [true, false]) {
  const log: string[] = [];
  const result = await runSaga(checkout(cardOk), log);
  console.log(result, "|", log.join(", "));
  console.log(state);
}`,
      expectedOutput: `CONFIRMED | ok reserve-stock, ok charge-card, ok confirm-order
{ stock: 3, balanceCharged: 5000 }
CANCELLED | ok reserve-stock, failed charge-card: card declined, compensated reserve-stock
{ stock: 3, balanceCharged: 5000 }`,
      explanation: "When the card is declined, only completed steps are compensated, in reverse order. In a distributed saga each `run` and `compensate` is a message to another service handled in its own local transaction, and the orchestrator persists which steps completed so it can continue after a crash. Note the ordering choice: the irreversible step (shipping) would come after payment.",
    },
    {
      id: "circuit-breaker",
      title: "A circuit breaker with a deterministic clock",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function circuitBreaker(call, { threshold = 3, coolDownMs = 1000, now }) {
  let state = "CLOSED";
  let failures = 0;
  let openedAt = 0;
  return async function guarded(arg) {
    if (state === "OPEN") {
      if (now() - openedAt < coolDownMs) return { state, result: "fast-fail" };
      state = "HALF_OPEN";                        // let one trial call through
    }
    try {
      const result = await call(arg);
      state = "CLOSED";
      failures = 0;
      return { state, result };
    } catch {
      failures++;
      if (state === "HALF_OPEN" || failures >= threshold) {
        state = "OPEN";
        openedAt = now();
      }
      return { state, result: "error" };
    }
  };
}

let t = 0;
let healthy = false;
const payments = async () => { if (!healthy) throw new Error("timeout"); return "charged"; };
const charge = circuitBreaker(payments, { threshold: 3, coolDownMs: 1000, now: () => t });

const timeline = [];
for (const [at, isHealthy] of [[0, false], [10, false], [20, false], [30, false], [500, true], [1100, false], [1200, true], [2300, true]]) {
  t = at;
  healthy = isHealthy;
  const r = await charge();
  timeline.push(at + "ms " + r.state + "/" + r.result);
}
console.log(timeline.join("\\n"));`,
      expectedOutput: `0ms CLOSED/error
10ms CLOSED/error
20ms OPEN/error
30ms OPEN/fast-fail
500ms OPEN/fast-fail
1100ms OPEN/error
1200ms OPEN/fast-fail
2300ms CLOSED/charged`,
      explanation: "After three failures the circuit opens and callers fail fast (no waiting on a sick service). After the cool-down one trial call is allowed: at 1100 ms it fails, so the circuit re-opens for another second; at 2300 ms the trial succeeds and the circuit closes. Fast failures should trigger a fallback such as \"payment pending, we will confirm by e-mail\".",
    },
    {
      id: "monorepo-layout",
      title: "Real-world: Nest monorepo with shared contracts and correlation ids",
      level: "real-world",
      language: "typescript",
      code: `// nest-cli.json (monorepo mode)
// { "monorepo": true, "root": "apps/orders",
//   "projects": { "orders": { "type": "application", "root": "apps/orders" },
//                 "inventory": { "type": "application", "root": "apps/inventory" },
//                 "contracts": { "type": "library", "root": "libs/contracts" } } }

// libs/contracts/src/messaging.ts
export interface Envelope<T> { messageId: string; correlationId: string; occurredAt: string; payload: T }

export function envelope<T>(payload: T, correlationId: string): Envelope<T> {
  return { messageId: randomUUID(), correlationId, occurredAt: new Date().toISOString(), payload };
}

// apps/inventory/src/reservations.controller.ts
@Controller()
export class ReservationsController {
  private readonly logger = new Logger(ReservationsController.name);
  constructor(private readonly reservations: ReservationsService, @Inject(ORDERS_EVENTS) private readonly events: ClientProxy) {}

  @EventPattern(Commands.ReserveStock)
  async reserve(@Payload(new ValidationPipe({ whitelist: true })) msg: ReserveStockEnvelope, @Ctx() ctx: RmqContext) {
    const channel = ctx.getChannelRef();
    try {
      const outcome = await this.reservations.reserveOnce(msg.messageId, msg.payload); // inbox + conditional update
      this.logger.log({ correlationId: msg.correlationId, orderId: msg.payload.orderId, outcome }, "reserve handled");
      channel.ack(ctx.getMessage());
    } catch (err) {
      if (err instanceof TransientError) channel.nack(ctx.getMessage(), false, true);  // requeue
      else channel.nack(ctx.getMessage(), false, false);                              // to the dead-letter queue
    }
  }
}`,
      explanation: "The shared library makes pattern names and payload shapes a compile-time contract between apps built from one repository, while the envelope standardises ids for deduplication and correlation. Permanent failures go to a dead-letter queue instead of being redelivered forever.",
    },
  ],

  visualization: {
    id: "sd-message-queue",
    caption: "Watch messages flow from producers through the broker to consumers. Pause a consumer before it acknowledges and notice the redelivery: that is the duplicate an idempotent consumer must absorb.",
  },

  internals: `**Why not two-phase commit?** 2PC needs every participant to support prepared transactions and a coordinator that survives failures; while a participant is prepared it holds locks, so one slow or partitioned service blocks the others. Brokers like RabbitMQ and Kafka do not participate in XA transactions with PostgreSQL, and managed databases often disable \`max_prepared_transactions\`. Sagas trade isolation for availability: intermediate states are visible, so domains model them explicitly (\`PENDING\`, \`RESERVED\`).

**Delivery semantics**: with manual acknowledgement, RabbitMQ keeps an unacked message assigned to the consumer's channel; if the channel closes, it is requeued with \`redelivered: true\`. Kafka consumers commit offsets; a crash before committing replays from the last committed offset. Both are *at least once*. "Exactly once" in Kafka applies to read-process-write within Kafka; once a side effect touches a database or an external API, idempotency is the only general answer.

**Outbox + inbox** together give *effectively once* processing: the producer's outbox guarantees the message exists iff the state changed; the consumer's inbox guarantees the effect happens once even though the message may arrive several times.`,

  mistakes: [
    {
      title: "Acknowledging before the work commits",
      explanation: "If the process crashes after `ack` but before the database commit, the message is gone and the work never happens. Acknowledge after commit; accept duplicates and deduplicate.",
      wrong: { language: "typescript", code: `channel.ack(msg);
await this.service.apply(payload); // crash here = lost message` },
      right: { language: "typescript", code: `await this.service.applyOnce(payload.messageId, payload); // inbox + effect in one transaction
channel.ack(msg);` },
    },
    {
      title: "Compensations that are not idempotent",
      explanation: "Compensating commands are messages too and can be redelivered: releasing stock twice inflates inventory. Key compensations by saga/order id and make them conditional (`UPDATE ... WHERE reservation_status = 'RESERVED'`).",
    },
    {
      title: "Changing an event's fields in place",
      explanation: "Renaming `total` to `totalCents` breaks every consumer still reading `total`, and in-flight messages keep the old shape. Add new optional fields or publish a new version and migrate consumers first.",
    },
    {
      title: "Retrying non-idempotent calls without limits",
      explanation: "Unbounded retries amplify outages (retry storms) and can duplicate side effects. Retry only idempotent operations, cap attempts, add jitter and combine with a circuit breaker.",
    },
    {
      title: "Splitting services that share a transaction",
      explanation: "If two services must always change data atomically, a saga adds complexity without benefit. Keep them in one service (one module of a modular monolith) until the boundary is real.",
    },
  ],

  bestPractices: [
    "Start with a modular monolith; extract a service only for independent scaling, deployment or ownership.",
    "Give each service its own database; share data through APIs and events, never through tables.",
    "Use sagas with explicit, idempotent compensations and persisted state for multi-service operations; put irreversible steps last.",
    "Publish with an outbox and consume with an inbox; acknowledge only after commit; dead-letter permanent failures.",
    "Keep contracts in a shared library, evolve them additively and version breaking changes.",
    "Timeout every remote call, retry only idempotent ones with backoff and jitter, and use circuit breakers with fallbacks.",
    "Propagate correlation ids or OpenTelemetry context in every message.",
  ],

  interview: [
    {
      question: "How do you keep an order, its stock reservation and its payment consistent across three services?",
      answer: "With a saga instead of a distributed transaction. Each service performs a local transaction and publishes the outcome through an outbox. An orchestrator in the Orders service drives the steps (reserve stock → charge payment → confirm) and, on failure, issues compensations in reverse (release stock, refund). Every consumer is idempotent via an inbox table keyed by message id, compensations are idempotent too, saga state is persisted so it resumes after crashes, and timeouts cancel stuck sagas. The domain exposes intermediate states (PENDING) because the system is eventually consistent.",
      level: "expert",
    },
    {
      question: "What is the difference between orchestration and choreography, and when do you choose each?",
      answer: "In orchestration a central component sends commands and tracks the process state, which makes complex flows, timeouts and monitoring explicit, at the cost of a component that knows all participants. In choreography each service reacts to events and emits its own, which keeps services decoupled but spreads the flow across code bases and makes it hard to see or change. Choose orchestration for multi-step business processes with compensation and deadlines; choreography for simple fan-out reactions like sending notifications when an order is paid.",
      level: "advanced",
    },
    {
      question: "A consumer must call a payment provider exactly once per order. How do you achieve that with an at-least-once broker?",
      answer: "You cannot get exactly-once delivery, so you make the effect idempotent: record the message id (or order id) in an inbox table in the same transaction that records the payment attempt, and pass an idempotency key (the order id) to the payment provider so a retried API call returns the original charge instead of creating a new one. Acknowledge the message only after the transaction commits.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "saga-log",
      title: "Compute a saga's execution log",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `sagaLog(steps, failingStep)`. `steps` is an array of step names executed in order; `failingStep` is the name of the step that fails, or `null`.\n\nReturn an array of strings:\n- `\"do:<name>\"` for each step that runs successfully,\n- `\"fail:<name>\"` for the failing step (which is **not** compensated, it never completed),\n- then `\"undo:<name>\"` for every completed step in **reverse** order,\n- and finally `\"CANCELLED\"`.\n\nIf nothing fails, return the `do:` entries followed by `\"CONFIRMED\"`.",
      requirements: ["Compensate only completed steps", "Compensate in reverse order", "A failing first step compensates nothing"],
      starter: `function sagaLog(steps, failingStep) {
  const log = [];
  for (const s of steps) {
    if (s === failingStep) {
      log.push("fail:" + s);
      steps.forEach((d) => log.push("undo:" + d));
      log.push("CANCELLED");
      return log;
    }
    log.push("do:" + s);
  }
  log.push("CONFIRMED");
  return log;
}
`,
      hints: [
        "Keep a separate `done` array of steps that completed.",
        "Iterate `[...done].reverse()` for compensations.",
      ],
      tests: [
        { description: "all succeed", call: `sagaLog(["reserve", "charge", "confirm"], null)`, expected: ["do:reserve", "do:charge", "do:confirm", "CONFIRMED"] },
        { description: "fails in the middle", call: `sagaLog(["reserve", "charge", "confirm"], "charge")`, expected: ["do:reserve", "fail:charge", "undo:reserve", "CANCELLED"] },
        { description: "fails at the end", call: `sagaLog(["a", "b", "c"], "c")`, expected: ["do:a", "do:b", "fail:c", "undo:b", "undo:a", "CANCELLED"] },
        { description: "fails first", call: `sagaLog(["a", "b"], "a")`, expected: ["fail:a", "CANCELLED"], hidden: true },
        { description: "input not mutated", call: `(() => { const s = ["a", "b"]; sagaLog(s, "b"); return s; })()`, expected: ["a", "b"], hidden: true },
      ],
      solution: `function sagaLog(steps, failingStep) {
  const log = [];
  const done = [];
  for (const s of steps) {
    if (s === failingStep) {
      log.push("fail:" + s);
      for (const d of [...done].reverse()) log.push("undo:" + d);
      log.push("CANCELLED");
      return log;
    }
    log.push("do:" + s);
    done.push(s);
  }
  log.push("CONFIRMED");
  return log;
}`,
      explanation: "The failing step's local transaction rolled back on its own, so only completed steps need semantic undo, and in reverse order because later steps may depend on earlier ones (refund before releasing the reservation that justified the charge). A real orchestrator persists `done` so it can continue compensating after a restart.",
    },
    {
      kind: "self-check",
      id: "contract-evolution",
      title: "Evolve an event contract without breaking consumers",
      difficulty: "hard",
      language: "text",
      prompt: "`order.placed.v1` has `{ orderId, total }` where `total` is a decimal number of euros. The business wants integer cents and a currency. Three consumers (e-mail, analytics, loyalty) are owned by different teams and deploy independently. Write the migration plan.",
      requirements: ["No consumer breaks at any point", "Old in-flight messages still processable", "An end state without the old field"],
      hints: [
        "Can you add fields to v1 compatibly?",
        "Who deploys first, producers or consumers?",
      ],
      checklist: [
        "Step 1 adds optional `totalCents` and `currency` to v1 while keeping `total`",
        "Consumers are updated to prefer `totalCents` when present and fall back to `total`",
        "Only after all consumers deploy, a v2 event (or removal) is introduced; producer stops sending `total` last",
        "The plan mentions draining or still handling in-flight v1 messages",
        "Contract types live in the shared contracts library and the change is visible in code review",
      ],
      solution: `1. Contracts lib: add optional totalCents and currency to OrderPlacedV1. Producer sends total, totalCents, currency. (Additive: nobody breaks.)
2. Each consumer team switches to totalCents ?? Math.round(total * 100) and deploys on its own schedule.
3. Introduce order.placed.v2 { orderId, totalCents, currency } in the contracts lib. Consumers subscribe to both v1 and v2 (same handler after mapping).
4. Producer switches to emitting v2 only.
5. After the broker's retention/redelivery window, when no v1 messages remain in queues, consumers drop the v1 handler and the type is deleted from the library.`,
      explanation: "Compatible changes first, consumers before producers, and removal last is the general recipe for evolving any contract between independently deployed services, whether events, gRPC messages or REST responses.",
    },
  ],

  quiz: [
    {
      id: "q-ms-2pc",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Why do microservice architectures usually avoid two-phase commit across services?",
      options: ["It is slower than a single query", "It couples availability and holds locks across services, and brokers and managed databases rarely support it", "PostgreSQL has no transactions", "Sagas are always faster"],
      answer: 1,
      explanation: "A prepared participant blocks until the coordinator decides; one slow service stalls the others.",
    },
    {
      id: "q-ms-compensate",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A saga's compensating action for a successful card charge is a refund, recorded as a new transaction.",
      answer: true,
      explanation: "Compensations semantically undo effects; they do not erase history.",
    },
    {
      id: "q-ms-ack",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A consumer acks a RabbitMQ message, then writes to the database. Occasionally orders are never marked as reserved. Why?",
      options: ["RabbitMQ drops acknowledged messages randomly", "A crash between ack and commit loses the message permanently", "Acks are asynchronous", "The prefetch count is too high"],
      answer: 1,
      explanation: "Ack after the commit and deduplicate redeliveries instead.",
    },
    {
      id: "q-ms-breaker",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "After its cool-down, an open circuit breaker lets a single trial call through. What is this state called? (two words or hyphenated)",
      accepted: ["half-open", "half open"],
      explanation: "Success closes the circuit; failure re-opens it for another cool-down.",
    },
  ],

  recap: [
    "Each service owns its data; cross-service writes use sagas, not distributed transactions.",
    "Orchestration centralises the flow; choreography reacts to events; compensations are semantic and idempotent.",
    "At-least-once delivery requires idempotent consumers: inbox table in the same transaction, ack after commit, dead-letter permanent failures.",
    "Contracts live in a shared library, evolve additively and get new versions for breaking changes; consumers deploy first.",
    "Timeouts, bounded retries with jitter, circuit breakers and propagated correlation ids keep failures contained and visible.",
  ],

  flashcards: [
    { id: "fc-ms-saga", kind: "definition", front: "Saga?", back: "A sequence of local transactions across services, each with a compensating action executed in reverse if a later step fails." },
    { id: "fc-ms-inbox", kind: "concept", front: "Inbox (idempotent consumer) table?", back: "Stores processed message ids under a unique constraint, written in the same transaction as the side effect, so redeliveries are skipped." },
    { id: "fc-ms-pivot", kind: "concept", front: "Where do irreversible steps go in a saga?", back: "Last (the pivot), after all compensatable steps have succeeded." },
    { id: "fc-ms-deploy", kind: "interview", front: "Deploy order for a contract change?", back: "Consumers that understand the new shape first, then producers; remove the old shape last." },
  ],

  references: [
    { label: "NestJS: Microservices overview", url: "https://docs.nestjs.com/microservices/basics" },
    { label: "NestJS: Monorepo mode", url: "https://docs.nestjs.com/cli/monorepo" },
    { label: "microservices.io: Saga pattern", url: "https://microservices.io/patterns/data/saga.html" },
    { label: "microservices.io: Idempotent consumer", url: "https://microservices.io/patterns/communication-style/idempotent-consumer.html" },
    { label: "RabbitMQ: Consumer acknowledgements and publisher confirms", url: "https://www.rabbitmq.com/docs/confirms" },
    { label: "OpenTelemetry: Context propagation", url: "https://opentelemetry.io/docs/concepts/context-propagation/" },
  ],
};

export default microservicePatterns;
