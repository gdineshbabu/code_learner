import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Message queues, delivery semantics and idempotency               */
/* -------------------------------------------------------------------------- */

const messageQueues: Lesson = {
  slug: "message-queues-and-idempotency",
  title: "Message Queues, Delivery Guarantees and Idempotency",
  level: "intermediate",
  minutes: 45,
  summary: "Use queues and logs to decouple services and absorb bursts, understand at-most/at-least/effectively-once delivery, and make consumers idempotent so redelivery is harmless.",
  objectives: [
    "Explain how a queue decouples producers from consumers and levels load",
    "Compare a work queue (SQS, RabbitMQ) with a partitioned log (Kafka)",
    "Describe acknowledgements, visibility timeouts, redelivery and dead-letter queues",
    "Choose a delivery guarantee and explain why exactly-once is really at-least-once plus idempotency",
    "Design idempotent consumers and APIs with idempotency keys and dedup tables",
  ],
  keyConcepts: ["Producer / consumer", "Load levelling", "Acknowledgement", "Visibility timeout", "Dead-letter queue", "Partitioned log", "Consumer group", "Offset", "At-least-once", "Idempotency key", "Backpressure"],

  what: `A **message queue** is a buffer between services: a **producer** writes a message ("resize image 81", "send receipt for order 17") and returns immediately; one or more **consumers** read and process it later, at their own pace.

There are two broad families:

- **Work queues** (Amazon SQS, RabbitMQ, Google Cloud Tasks): each message is handed to *one* consumer, which acknowledges it when done; acknowledged messages are deleted.
- **Partitioned logs / streams** (Apache Kafka, Amazon Kinesis, Redpanda, Pulsar): messages are appended to an ordered, durable log and **kept** for a retention period. Consumers track their own position (*offset*), so many independent consumer groups can read the same data, and the log can be replayed.

Because networks and processes fail, a message can be delivered **more than once**. A consumer is **idempotent** if processing the same message twice has the same effect as processing it once. Idempotency is what makes retries and redelivery safe.`,

  why: `Synchronous call chains couple services in time: if the email service is slow, checkout is slow; if it is down, checkout fails. A queue breaks that coupling.

- **Decoupling.** The order service does not need to know who consumes "order placed" or whether they are up right now.
- **Load levelling.** A flash sale producing 50,000 orders per minute can be drained by consumers at a steady 5,000 per minute instead of overwhelming the payment provider.
- **Reliability.** Work survives consumer crashes: unacknowledged messages are redelivered.
- **Scaling.** Add consumers to increase throughput without touching producers.

The cost is new failure modes: duplicates, reordering, poison messages and growing backlogs. Without idempotent consumers, "at-least-once" becomes "charged the customer twice".`,

  how: `**Work queue lifecycle (SQS-style):**

1. Producer sends a message; the broker stores it durably (replicated) and returns success.
2. A consumer polls and **receives** it. The message is not deleted; it becomes **invisible** for a *visibility timeout* (e.g. 30 s).
3. If the consumer finishes, it **acknowledges** (deletes) the message.
4. If the consumer crashes or the timeout expires first, the message becomes visible again and is **redelivered**, possibly to another consumer.
5. After N failed receives, a redrive policy moves it to a **dead-letter queue (DLQ)** for inspection.

**Partitioned log lifecycle (Kafka-style):**

1. Producer sends a record with a **key**; \`hash(key) % partitions\` chooses the partition, so all records for one key land in one partition **in order**.
2. Each partition is replicated and appended to sequentially.
3. A **consumer group** divides partitions among its members: each partition is read by exactly one consumer in the group.
4. Consumers **commit offsets** to record progress. After a crash, a consumer resumes from the last committed offset, reprocessing anything processed but not yet committed.

**Delivery semantics** follow from *when* you acknowledge:

| Ack timing | Guarantee | Risk |
|---|---|---|
| Ack before processing | At-most-once | Crash after ack → message lost |
| Ack after processing | At-least-once | Crash before ack → message processed twice |
| Ack after processing + idempotent side effects | Effectively-once | Requires a dedup key or naturally idempotent writes |`,

  subtopics: [
    {
      title: "Queues vs logs: choosing a broker",
      body: `| | Work queue (SQS, RabbitMQ) | Log / stream (Kafka, Kinesis) |
|---|---|---|
| Consumption | Message goes to one consumer, deleted on ack | Records retained; each group tracks an offset |
| Replay | No (once deleted, gone) | Yes, within retention |
| Ordering | Best-effort (SQS standard) or FIFO groups | Strict per partition |
| Scaling consumers | Add consumers freely | At most one consumer per partition per group |
| Per-message retry/delay | Built in (visibility timeout, DLQ) | Manual (retry topics) |
| Typical use | Background jobs, task distribution | Event streams, analytics, CDC, many subscribers |

Rule of thumb: **tasks** ("do this once") fit a work queue; **facts** ("this happened", read by many) fit a log.`,
    },
    {
      title: "Acknowledgements, visibility timeouts and dead-letter queues",
      body: `The visibility timeout must exceed the worst-case processing time, or a slow-but-healthy consumer will see its message redelivered to a second consumer while still working on it. Long jobs should **extend** the timeout (SQS \`ChangeMessageVisibility\`) as a heartbeat.

A **poison message** (malformed payload, a bug triggered by specific data) fails every time. Without a limit it is redelivered forever, wasting capacity and blocking FIFO groups. A **redrive policy** (e.g. \`maxReceiveCount: 5\`) moves it to a DLQ. Alert on DLQ depth, fix the bug, then *redrive* the messages back.`,
    },
    {
      title: "Ordering, partitions and consumer groups",
      body: `Global ordering does not scale: it forces a single consumer. Instead, order **per key**: Kafka orders records within a partition and SQS FIFO orders within a \`MessageGroupId\`. Choose the key so that events that must be ordered share it (all events of one order, one account, one chat room).

Parallelism is capped by partitions: a topic with 12 partitions can be consumed by at most 12 consumers per group; a 13th sits idle. Pick partition counts for future peak throughput, because increasing partitions later changes \`hash(key) % n\` and breaks per-key ordering for in-flight keys.`,
    },
    {
      title: "Backpressure and consumer lag",
      body: `Queues absorb bursts, but they do not create capacity. If producers outpace consumers for long, the backlog (**consumer lag** in Kafka, \`ApproximateNumberOfMessagesVisible\` in SQS) grows until messages expire or processing delay becomes unacceptable.

Responses: autoscale consumers on lag, batch work, shed low-priority messages, or apply **backpressure** upstream (reject or slow producers, e.g. return 429 or 503 at the API). Always monitor the age of the oldest message: it is the real end-to-end delay users feel.`,
    },
    {
      title: "Idempotency techniques",
      body: `An operation is idempotent if applying it repeatedly has the same effect as applying it once.

- **Naturally idempotent writes:** \`SET status = 'shipped'\`, \`PUT /users/7\` with the full body, upserts keyed by a natural ID. \`balance = balance - 30\` is *not* idempotent.
- **Dedup table:** store each processed message ID in a table with a unique constraint, **in the same database transaction** as the side effect. A duplicate fails the insert and the transaction is rolled back.
- **Conditional writes / versions:** \`UPDATE ... WHERE version = 4\` or DynamoDB condition expressions apply a change only once.
- **Idempotency keys on APIs:** the client generates a unique key per logical operation (Stripe's \`Idempotency-Key\` header). The server stores key → response; retries with the same key get the stored response instead of a second charge.`,
      code: {
        language: "sql",
        code: `BEGIN;
-- Fails with a unique violation if this message was already processed
INSERT INTO processed_messages (message_id) VALUES ('m-81');
UPDATE accounts SET balance = balance - 30 WHERE id = 'alice';
COMMIT;`,
      },
    },
  ],

  syntax: {
    body: "The shape of a robust consumer loop is the same for every broker: receive, process idempotently, acknowledge, and route repeated failures to a DLQ.",
    code: {
      language: "javascript",
      code: `while (running) {
  const messages = await queue.receive({ max: 10, waitSeconds: 20 }); // long polling
  for (const msg of messages) {
    try {
      await db.transaction(async (tx) => {
        const fresh = await tx.insertIfAbsent("processed_messages", msg.id);
        if (fresh) await handle(tx, msg.body);   // side effect + dedup row commit together
      });
      await queue.ack(msg);                      // ack only after the commit
    } catch (err) {
      log.warn("processing failed; will be redelivered", { id: msg.id, err });
      // no ack: visibility timeout expires -> redelivery -> DLQ after maxReceiveCount
    }
  }
}`,
    },
  },

  examples: [
    {
      id: "load-levelling",
      title: "A queue levels a traffic burst",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const queue = [];
const arrivals = [10, 0, 0, 6, 0, 0]; // bursty producer, messages per tick
const CONSUMER_RATE = 3;              // consumer handles 3 per tick
let processed = 0;

arrivals.forEach((n, tick) => {
  for (let i = 0; i < n; i++) queue.push({ tick });
  const batch = queue.splice(0, CONSUMER_RATE);
  processed += batch.length;
  console.log("tick " + tick + ": +" + n + " arrived, " + batch.length + " processed, depth " + queue.length);
});
console.log("total processed:", processed);`,
      expectedOutput: `tick 0: +10 arrived, 3 processed, depth 7
tick 1: +0 arrived, 3 processed, depth 4
tick 2: +0 arrived, 3 processed, depth 1
tick 3: +6 arrived, 3 processed, depth 4
tick 4: +0 arrived, 3 processed, depth 1
tick 5: +0 arrived, 1 processed, depth 0
total processed: 16`,
      explanation: "The producer emits 10 messages at once, but the consumer never handles more than 3 per tick. The queue depth absorbs the difference and drains between bursts. Without the queue, the producer would have to wait or fail on 7 of the first 10 requests. If arrivals stayed above 3 per tick on average, depth would grow without bound: queues smooth bursts, they do not add capacity.",
    },
    {
      id: "visibility-timeout",
      title: "At-least-once delivery with a visibility timeout",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class VisibilityQueue {
  constructor(visibilityTimeout) {
    this.timeout = visibilityTimeout;
    this.messages = [];
    this.nextId = 1;
  }
  send(body) {
    this.messages.push({ id: this.nextId++, body, visibleAt: 0, receiveCount: 0 });
  }
  receive(now) {
    const msg = this.messages.find((m) => m.visibleAt <= now);
    if (!msg) return null;
    msg.visibleAt = now + this.timeout; // hide it while a consumer works on it
    msg.receiveCount++;
    return { id: msg.id, body: msg.body, receiveCount: msg.receiveCount };
  }
  ack(id) {
    this.messages = this.messages.filter((m) => m.id !== id);
  }
}

const q = new VisibilityQueue(30);
q.send("charge order 42");

const m1 = q.receive(0);
console.log("t=0 received:", m1.body, "(attempt " + m1.receiveCount + ")");
// ...the consumer crashes here and never acks...
console.log("t=10 receive:", q.receive(10));
const m2 = q.receive(31);
console.log("t=31 received:", m2.body, "(attempt " + m2.receiveCount + ")");
q.ack(m2.id);
console.log("t=40 receive:", q.receive(40));`,
      expectedOutput: `t=0 received: charge order 42 (attempt 1)
t=10 receive: null
t=31 received: charge order 42 (attempt 2)
t=40 receive: null`,
      explanation: "Receiving hides the message rather than deleting it. Because the first consumer never acknowledged, the message reappeared after 30 seconds and was delivered again. This is exactly how SQS achieves at-least-once delivery. Note the danger: if the first consumer had actually charged the card before crashing, the second attempt charges it again unless the consumer is idempotent.",
    },
    {
      id: "idempotent-consumer",
      title: "Naive vs idempotent consumer under duplicate delivery",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const deliveries = [
  { id: "m-1", account: "alice", amount: 30 },
  { id: "m-1", account: "alice", amount: 30 }, // redelivered duplicate
  { id: "m-2", account: "alice", amount: 20 },
];

const balances = { alice: 100 };
function naiveConsumer(msg) {
  balances[msg.account] -= msg.amount;
}
deliveries.forEach(naiveConsumer);
console.log("naive:", balances.alice);

// Idempotent: remember processed message IDs.
// In production the ID insert and the balance update share one DB transaction.
balances.alice = 100;
const processedIds = new Set();
function idempotentConsumer(msg) {
  if (processedIds.has(msg.id)) {
    console.log("skip duplicate", msg.id);
    return;
  }
  balances[msg.account] -= msg.amount;
  processedIds.add(msg.id);
}
deliveries.forEach(idempotentConsumer);
console.log("idempotent:", balances.alice);`,
      expectedOutput: `naive: 20
skip duplicate m-1
idempotent: 50
`,
      explanation: "The naive consumer debits Alice three times (100 − 30 − 30 − 20 = 20). The idempotent consumer records each message ID and skips the redelivery, giving the correct 50. In a real system the set is a table with a unique constraint, written in the same transaction as the balance change; otherwise a crash between the two writes reintroduces the bug.",
    },
    {
      id: "partitioned-log",
      title: "Real-world: a Kafka-style partitioned log with consumer offsets",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function hash(str) {
  let h = 0;
  for (const c of str) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

const PARTITIONS = 3;
const log = Array.from({ length: PARTITIONS }, () => []);
function produce(key, value) {
  log[hash(key) % PARTITIONS].push(key + ":" + value); // same key -> same partition
}

produce("user-1", "signup");
produce("user-2", "signup");
produce("user-1", "add-to-cart");
produce("user-3", "signup");
produce("user-1", "checkout");
produce("user-2", "logout");

log.forEach((entries, p) => console.log("p" + p + ": " + entries.join(", ")));

// Consumer group: each partition is owned by exactly one member
const consumers = ["A", "B"];
console.log("assignment:", log.map((_, p) => consumers[p % consumers.length]).join(" "));

// Consumer B reads partition 1 and commits after each record, but crashes
// after processing offset 2 and before committing it.
let committed = 0;
const p1 = log[1];
for (let offset = committed; offset < p1.length; offset++) {
  console.log("B processes offset " + offset + ": " + p1[offset]);
  if (offset === 2) {
    console.log("B crashes before committing offset 3");
    break;
  }
  committed = offset + 1;
}
console.log("B restarts from committed offset " + committed + ": " + p1[committed]);`,
      expectedOutput: `p0: user-3:signup
p1: user-1:signup, user-1:add-to-cart, user-1:checkout
p2: user-2:signup, user-2:logout
assignment: A B A
B processes offset 0: user-1:signup
B processes offset 1: user-1:add-to-cart
B processes offset 2: user-1:checkout
B crashes before committing offset 3
B restarts from committed offset 2: user-1:checkout`,
      explanation: "Keying by user ID keeps each user's events in one partition, so they are consumed in order. Partitions, not messages, are the unit of parallelism: two consumers share three partitions. Because B committed its offset only up to 2, after restarting it reprocesses `checkout`: offset-based consumers are at-least-once by default, so the checkout handler must be idempotent.",
    },
  ],

  visualization: {
    id: "sd-message-queue",
    caption: "Send a burst of messages and watch the queue depth grow and drain. Kill a consumer mid-message to see the visibility timeout expire and the message get redelivered, and push a poison message to watch it move to the dead-letter queue after the maximum receive count.",
  },

  internals: `### Durability inside the broker

- **Kafka** appends records to a per-partition segment file and relies on sequential disk I/O and the OS page cache, which is why a single partition sustains tens of MB/s. Each partition has a leader and followers; with \`acks=all\` and \`min.insync.replicas=2\`, a write is acknowledged only after it reaches at least two in-sync replicas, so losing one broker loses no acknowledged data.
- **Idempotent producers** (\`enable.idempotence=true\`, the default since Kafka 3.0) attach a producer ID and per-partition sequence number, so the broker drops duplicate appends caused by producer retries.
- **Kafka transactions** let a consume-transform-produce loop commit output records and input offsets atomically: "exactly-once semantics" *within Kafka*. As soon as a side effect leaves Kafka (an email, a payment API, another database), you are back to at-least-once and need idempotency.
- **SQS standard queues** store messages redundantly across availability zones and guarantee at-least-once delivery with best-effort ordering; occasionally a message is delivered twice even without failures. **SQS FIFO** queues add ordering per message group and deduplicate sends with the same deduplication ID within a 5-minute window.
- **RabbitMQ** pushes messages to consumers up to a *prefetch* limit; unacked messages are requeued when the consumer's channel closes. Quorum queues replicate with Raft.

### Why exactly-once delivery is impossible in general

A consumer cannot atomically "do the side effect" and "tell the broker it is done" across two systems. If it crashes between them, the broker cannot know whether the work happened, so it must either redeliver (risking duplicates) or not (risking loss). This is the *two generals* problem in practice. Systems that advertise exactly-once achieve **exactly-once processing** by making the effect idempotent or by storing results and offsets in the same transactional store.

> [!NOTE]
> Rule: assume every message can be delivered **twice, late, and out of order** unless the broker documents otherwise, and even then design for it.`,

  mistakes: [
    {
      title: "Acknowledging before processing",
      explanation: "Acking first gives at-most-once delivery: if the consumer crashes mid-work, the message is gone. Ack only after the side effects are durably committed.",
      wrong: { language: "javascript", code: `const msg = await queue.receive();\nawait queue.ack(msg);        // gone from the queue\nawait sendInvoice(msg.body); // crash here = invoice never sent` },
      right: { language: "javascript", code: `const msg = await queue.receive();\nawait sendInvoice(msg.body); // idempotent (keyed by invoice id)\nawait queue.ack(msg);        // only after success` },
    },
    {
      title: "Non-idempotent side effects in at-least-once consumers",
      explanation: "Increments, appends and external API calls without a dedup key double-apply on redelivery. Use a processed-messages table in the same transaction, conditional writes, or pass an idempotency key to the downstream API.",
      wrong: { language: "sql", code: `UPDATE accounts SET balance = balance - 30 WHERE id = 'alice'; -- runs twice on redelivery` },
      right: { language: "sql", code: `INSERT INTO processed_messages (message_id) VALUES ('m-1'); -- unique constraint\nUPDATE accounts SET balance = balance - 30 WHERE id = 'alice'; -- same transaction` },
    },
    {
      title: "Visibility timeout shorter than processing time",
      explanation: "If jobs take up to 2 minutes and the timeout is 30 s, healthy consumers see their message handed to another consumer mid-work, multiplying load and duplicates. Set the timeout above p99 processing time and extend it for long jobs.",
    },
    {
      title: "No dead-letter queue",
      explanation: "A single poison message retried forever wastes consumers and, in FIFO queues or Kafka partitions, blocks every message behind it. Configure a max receive count and a DLQ, and alert on its depth.",
    },
    {
      title: "Expecting global ordering",
      explanation: "Ordering is guaranteed only within a partition or message group. Code that assumes `OrderShipped` always arrives after `OrderPlaced` across different keys will break. Key related events together, or make consumers tolerate out-of-order arrival (version numbers, last-write-wins on timestamps).",
    },
  ],

  bestPractices: [
    "Default to at-least-once delivery plus idempotent consumers; treat exactly-once claims as scoped to the broker.",
    "Write the dedup record and the side effect in one transaction, then acknowledge.",
    "Choose partition / message-group keys so that events needing order share a key, and size partitions for future peak.",
    "Set visibility timeouts above p99 processing time and use heartbeats for long jobs.",
    "Configure a DLQ with a max receive count, alert on its depth, and build a redrive procedure.",
    "Monitor consumer lag and the age of the oldest message, and autoscale consumers on them.",
    "Keep messages small and self-describing (type, version, ID, timestamp); put large payloads in object storage and send a reference.",
  ],

  interview: [
    {
      question: "What delivery guarantee would you choose for a payment-processing queue, and how do you avoid double charges?",
      answer: "At-least-once, because losing a payment instruction is worse than seeing it twice. Each message carries a unique payment ID. The consumer inserts that ID into a processed table with a unique constraint in the same transaction as recording the payment, and passes the ID as an idempotency key to the payment provider so a retry after a timeout does not create a second charge. Only after commit is the message acknowledged.",
      level: "intermediate",
    },
    {
      question: "When would you choose Kafka over SQS or RabbitMQ?",
      answer: "Kafka when the data is a stream of facts consumed by several independent systems, when you need replay, strict per-key ordering at high throughput, or stream processing (CDC, analytics, event sourcing). SQS/RabbitMQ when you need a simple task queue with per-message acks, delays, retries and DLQs, and consumers that scale freely without partition limits. Many systems use both.",
      level: "intermediate",
    },
    {
      question: "Why is exactly-once delivery impossible, and what do systems that claim it actually provide?",
      answer: "A consumer cannot atomically perform an external side effect and acknowledge the message in a different system; a crash between the two leaves the broker unable to know whether to redeliver. Systems claiming exactly-once provide exactly-once *processing* within a boundary: Kafka transactions atomically commit output records and consumer offsets, and SQS FIFO deduplicates sends within a window. Outside that boundary you still need idempotency.",
      level: "advanced",
    },
    {
      question: "Consumer lag on a Kafka topic is growing steadily. How do you investigate and fix it?",
      answer: "Check whether input rate rose or processing slowed (per-record latency, downstream dependency latency, errors and retries). If consumers are CPU-bound and there are idle partitions, add consumers up to the partition count; beyond that, add partitions (accepting a key-remapping event) or batch work. Look for a hot partition from a skewed key, and for a poison record repeatedly failing. Short term, shed or defer low-priority work; long term, add capacity and lag-based autoscaling.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "visibility-queue",
      title: "At-least-once queue with redelivery and a DLQ",
      difficulty: "medium",
      language: "javascript",
      prompt: "Implement `createQueue({ visibilityTimeout, maxReceives })` returning an object with:\n\n- `send(body)`: enqueue a message (IDs start at 1 and increase); visible immediately.\n- `receive(now)`: return the **oldest visible** message (`visibleAt <= now`) as `{ id, body, attempt }`, where `attempt` counts receives (1 on first delivery). Receiving hides it until `now + visibilityTimeout`. If a visible message has **already been received `maxReceives` times**, move its body to the dead-letter list instead of delivering it, and keep looking. Return `null` if nothing is deliverable.\n- `ack(id)`: delete the message.\n- `deadLetters()`: return an array of dead-lettered bodies in the order they were moved.",
      requirements: ["Oldest visible message first", "Hide received messages for visibilityTimeout", "Redeliver unacknowledged messages", "Move messages to the DLQ after maxReceives deliveries"],
      input: "send('a'); receive(0); receive(10); receive(30)",
      expectedOutput: "attempt 1, then null, then 'a' with attempt 2",
      starter: `function createQueue({ visibilityTimeout, maxReceives }) {
  const messages = [];
  return {
    send(body) {},
    receive(now) { return null; },
    ack(id) {},
    deadLetters() { return []; },
  };
}
`,
      hints: [
        "Store each message as `{ id, body, visibleAt: 0, attempts: 0 }` in send order.",
        "In `receive`, loop over messages in order; skip ones with `visibleAt > now`.",
        "Before delivering, check `attempts >= maxReceives`: if so, remove it, push its body to the DLQ and continue the loop.",
      ],
      tests: [
        { description: "receive then ack removes the message", call: "(() => { const q = createQueue({ visibilityTimeout: 30, maxReceives: 3 }); q.send('a'); const m = q.receive(0); q.ack(m.id); return [m.body, m.attempt, q.receive(100)]; })()", expected: ["a", 1, null] },
        { description: "unacked message is hidden, then redelivered", call: "(() => { const q = createQueue({ visibilityTimeout: 30, maxReceives: 3 }); q.send('a'); q.receive(0); const hidden = q.receive(10); const again = q.receive(30); return [hidden, again.body, again.attempt]; })()", expected: [null, "a", 2] },
        { description: "oldest visible first", call: "(() => { const q = createQueue({ visibilityTimeout: 30, maxReceives: 3 }); q.send('a'); q.send('b'); return [q.receive(0).body, q.receive(0).body, q.receive(0)]; })()", expected: ["a", "b", null] },
        { description: "dead-letters after maxReceives", call: "(() => { const q = createQueue({ visibilityTimeout: 30, maxReceives: 2 }); q.send('x'); q.receive(0); q.receive(30); const third = q.receive(60); return [third, q.deadLetters()]; })()", expected: [null, ["x"]] },
        { description: "DLQ skip continues to the next message", call: "(() => { const q = createQueue({ visibilityTimeout: 10, maxReceives: 1 }); q.send('poison'); q.receive(0); q.send('ok'); const m = q.receive(10); return [m.body, m.attempt, q.deadLetters()]; })()", expected: ["ok", 1, ["poison"]], hidden: true },
      ],
      solution: `function createQueue({ visibilityTimeout, maxReceives }) {
  let nextId = 1;
  let messages = [];
  const dlq = [];
  return {
    send(body) {
      const id = nextId++;
      messages.push({ id, body, visibleAt: 0, attempts: 0 });
      return id;
    },
    receive(now) {
      for (const m of [...messages]) {
        if (m.visibleAt > now) continue;
        if (m.attempts >= maxReceives) {
          messages = messages.filter((x) => x !== m);
          dlq.push(m.body);
          continue;
        }
        m.attempts++;
        m.visibleAt = now + visibilityTimeout;
        return { id: m.id, body: m.body, attempt: m.attempts };
      }
      return null;
    },
    ack(id) {
      messages = messages.filter((m) => m.id !== id);
    },
    deadLetters() {
      return [...dlq];
    },
  };
}`,
      explanation: "Receiving sets `visibleAt` in the future instead of deleting, which is what makes delivery at-least-once: anything not acknowledged comes back. The receive counter implements a redrive policy so poison messages leave the main queue rather than being retried forever. Iterating over a copy (`[...messages]`) keeps the loop safe while messages are moved to the DLQ.",
    },
    {
      kind: "code",
      id: "idempotency-keys",
      title: "Idempotency-key middleware for a payments API",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `createIdempotentHandler(handler)` returning `{ handle(key, body) }`. `handler(body)` performs the side effect and returns a response object.\n\n- No key (`null`/`undefined`): call the handler every time and return `{ ...response, replayed: false }`.\n- New key: call the handler, store the response together with the body, return `{ ...response, replayed: false }`.\n- Seen key with the **same** body (compare `JSON.stringify`): do **not** call the handler; return `{ ...storedResponse, replayed: true }`.\n- Seen key with a **different** body: return `{ status: 422, error: \"key reused with different body\", replayed: false }` without calling the handler.",
      requirements: ["Handler runs at most once per key", "Replays return the original response", "Detect key reuse with a different payload"],
      input: "handle('k1', { amount: 50 }) twice",
      expectedOutput: "first replayed: false; second replayed: true with the same chargeId",
      starter: `function createIdempotentHandler(handler) {
  return {
    handle(key, body) {
      return { ...handler(body), replayed: false };
    },
  };
}
`,
      hints: [
        "Keep a `Map` from key to `{ fingerprint, response }`, where fingerprint is `JSON.stringify(body)`.",
        "Check `key == null` first so requests without keys bypass the store.",
        "Spread the stored response into a new object so callers cannot mutate the stored copy.",
      ],
      tests: [
        { description: "retry with same key replays the first response", call: "(() => { let n = 0; const h = createIdempotentHandler((b) => ({ status: 201, chargeId: 'ch_' + (++n), amount: b.amount })); const a = h.handle('k1', { amount: 50 }); const b = h.handle('k1', { amount: 50 }); return [a, b, n]; })()", expected: [{ status: 201, chargeId: "ch_1", amount: 50, replayed: false }, { status: 201, chargeId: "ch_1", amount: 50, replayed: true }, 1] },
        { description: "same key, different body is rejected", call: "(() => { let n = 0; const h = createIdempotentHandler((b) => ({ status: 201, chargeId: 'ch_' + (++n) })); h.handle('k1', { amount: 50 }); return [h.handle('k1', { amount: 70 }), n]; })()", expected: [{ status: 422, error: "key reused with different body", replayed: false }, 1] },
        { description: "different keys are independent", call: "(() => { let n = 0; const h = createIdempotentHandler(() => ({ status: 201, chargeId: 'ch_' + (++n) })); h.handle('k1', { amount: 5 }); h.handle('k2', { amount: 5 }); return n; })()", expected: 2 },
        { description: "requests without a key always execute", call: "(() => { let n = 0; const h = createIdempotentHandler(() => ({ status: 201, chargeId: 'ch_' + (++n) })); h.handle(null, { amount: 5 }); h.handle(undefined, { amount: 5 }); return n; })()", expected: 2, hidden: true },
      ],
      solution: `function createIdempotentHandler(handler) {
  const store = new Map(); // key -> { fingerprint, response }
  return {
    handle(key, body) {
      if (key == null) return { ...handler(body), replayed: false };
      const fingerprint = JSON.stringify(body);
      const seen = store.get(key);
      if (seen) {
        if (seen.fingerprint !== fingerprint) {
          return { status: 422, error: "key reused with different body", replayed: false };
        }
        return { ...seen.response, replayed: true };
      }
      const response = handler(body);
      store.set(key, { fingerprint, response });
      return { ...response, replayed: false };
    },
  };
}`,
      explanation: "This mirrors how payment APIs such as Stripe implement idempotency keys: the first request's response is stored and replayed for retries, so a client that timed out can safely retry without charging twice. Fingerprinting the body catches client bugs that reuse a key for a different operation. A production version also stores the key with a TTL (e.g. 24 h), persists it in a database or Redis, and records an *in-progress* state so a concurrent retry waits or gets 409 instead of executing the handler a second time.",
    },
  ],

  quiz: [
    {
      id: "q-ack-timing",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "A consumer acknowledges a message only after it has finished processing. Which delivery guarantee does this give?",
      options: ["At-most-once", "At-least-once", "Exactly-once", "No guarantee"],
      answer: 1,
      explanation: "If the consumer crashes after processing but before acking, the message is redelivered and processed again, so messages are never lost but can be duplicated.",
    },
    {
      id: "q-idempotent-ops",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which operations are naturally idempotent? (Select all that apply)",
      options: ["`UPDATE orders SET status = 'shipped' WHERE id = 7`", "`UPDATE accounts SET balance = balance + 10 WHERE id = 1`", "`PUT /users/7` with the full user body", "`INSERT INTO likes (user_id, post_id) ... ON CONFLICT DO NOTHING`", "Sending an email"],
      answers: [0, 2, 3],
      explanation: "Setting a value, a full replace and an upsert that ignores conflicts produce the same state when repeated. Increments and sending emails have a cumulative effect each time.",
    },
    {
      id: "q-partitions",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A Kafka topic has 6 partitions. You scale the consumer group from 6 to 10 instances. What happens?",
      options: ["Throughput rises by ~66%", "4 consumers sit idle", "Kafka splits partitions automatically", "Messages are duplicated across consumers"],
      answer: 1,
      explanation: "Within a consumer group each partition is assigned to exactly one consumer. With 6 partitions, at most 6 consumers do work; the rest are idle standbys.",
    },
    {
      id: "q-visibility",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "An SQS consumer takes 90 seconds per video transcode. The queue's visibility timeout is 30 seconds. What goes wrong?",
      options: ["Messages are lost", "Each message is processed by multiple consumers concurrently", "The queue rejects the messages", "Nothing; SQS waits for the consumer"],
      answer: 1,
      explanation: "After 30 seconds the message becomes visible again and another consumer picks it up while the first is still working, roughly tripling the work and creating duplicates.",
    },
    {
      id: "q-dlq",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A dead-letter queue exists so that messages that repeatedly fail stop blocking or wasting consumers and can be inspected later.",
      answer: true,
      explanation: "After a configured number of failed receives, the message is moved to the DLQ so it can be debugged and redriven once fixed.",
    },
    {
      id: "q-ordering-key",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "To keep all events for one bank account in order in Kafka, you should use the account ID as the record's ____.",
      accepted: ["key", "partition key", "message key", "record key"],
      explanation: "The record key determines the partition (`hash(key) % partitions`), and ordering is guaranteed within a partition.",
    },
  ],

  recap: [
    "Queues decouple services in time, absorb bursts (load levelling) and survive consumer crashes.",
    "Work queues deliver each message to one consumer and delete it on ack; logs retain records and let many consumer groups replay by offset.",
    "Ack after processing → at-least-once; ack before → at-most-once; exactly-once = at-least-once + idempotent effects.",
    "Visibility timeout > p99 processing time; DLQ after N receives; alert on DLQ depth and consumer lag.",
    "Ordering is per partition / message group: key related events together.",
    "Idempotency tools: natural idempotent writes, dedup table in the same transaction, conditional writes, API idempotency keys.",
  ],

  flashcards: [
    { id: "fc-at-least", kind: "definition", front: "At-least-once delivery?", back: "Every message is processed one or more times; achieved by acking only after processing. Consumers must be idempotent." },
    { id: "fc-visibility", kind: "concept", front: "What does an SQS visibility timeout do?", back: "Hides a received message for a period; if not deleted (acked) in time, it becomes visible and is redelivered." },
    { id: "fc-dlq", kind: "definition", front: "Dead-letter queue?", back: "Where messages go after exceeding a max receive count, so poison messages stop being retried forever." },
    { id: "fc-consumer-group", kind: "concept", front: "Kafka consumer group parallelism limit?", back: "One consumer per partition per group: parallelism ≤ partition count." },
    { id: "fc-idem-key", kind: "interview", front: "How does an idempotency key prevent double charges?", back: "Client sends a unique key per operation; server stores key → response and replays the stored response on retries instead of re-executing." },
    { id: "fc-ack-first", kind: "mistake", front: "Risk of acking before processing?", back: "At-most-once: a crash after the ack loses the message." },
  ],

  references: [
    { label: "Amazon SQS: Visibility timeout", url: "https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html" },
    { label: "Amazon SQS: Dead-letter queues", url: "https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html" },
    { label: "Apache Kafka documentation: Design", url: "https://kafka.apache.org/documentation/#design" },
    { label: "Stripe API: Idempotent requests", url: "https://docs.stripe.com/api/idempotent_requests" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Event-driven architecture                                        */
/* -------------------------------------------------------------------------- */

const eventDriven: Lesson = {
  slug: "event-driven-architecture",
  title: "Event-Driven Architecture: Pub/Sub, Event Sourcing, CQRS, Outbox and Sagas",
  level: "advanced",
  minutes: 50,
  summary: "Build systems around events: publish/subscribe, event-carried state, event sourcing and CQRS, the transactional outbox for reliable publishing, and sagas for multi-service workflows.",
  objectives: [
    "Distinguish events from commands and choose between notification and event-carried state transfer",
    "Explain event sourcing, snapshots and CQRS read models",
    "Publish events reliably with the transactional outbox pattern",
    "Coordinate multi-service workflows with choreographed or orchestrated sagas and compensations",
    "Evolve event schemas without breaking consumers",
  ],
  keyConcepts: ["Event vs command", "Publish/subscribe", "Event-carried state transfer", "Event sourcing", "Snapshot", "CQRS", "Transactional outbox", "Change data capture", "Saga", "Compensating action", "Schema evolution", "Eventual consistency"],

  what: `In an **event-driven architecture (EDA)**, services communicate by publishing **events**: immutable facts about something that already happened, named in the past tense (\`OrderPlaced\`, \`PaymentCaptured\`, \`DriverAssigned\`). Other services **subscribe** to the events they care about and react.

Compare with a **command**, which asks a specific receiver to do something (\`ChargeCard\`, \`SendEmail\`) and may be rejected. An event has no addressee: the publisher does not know or care who listens.

Several patterns build on this idea:

- **Pub/sub**: one event, many independent subscribers.
- **Event sourcing**: store the sequence of events as the source of truth and derive current state by replaying them.
- **CQRS**: separate the write model from one or more read models built from events.
- **Transactional outbox**: publish events reliably alongside a database change.
- **Sagas**: coordinate a business transaction across services with local transactions and compensating actions.`,

  why: `As a system grows, point-to-point calls create a dense web of dependencies: the order service calls email, inventory, analytics, loyalty, fraud… and every new feature means changing the order service. Events invert that dependency.

- **Extensibility:** a new loyalty service subscribes to \`OrderPlaced\` without any change to the publisher.
- **Resilience:** subscribers can be down; they catch up from the log when they return.
- **Audit and time travel:** with event sourcing you know not just the balance but every change that produced it.
- **Read scalability:** CQRS lets you build denormalised views (search indexes, dashboards, feeds) tuned for each query.
- **Distributed transactions without 2PC:** sagas keep multi-service workflows consistent without locking resources across services.

The price is **eventual consistency**, harder debugging (flows are implicit), and the need for idempotent, order-tolerant consumers.`,

  how: `**Publishing reliably.** A service usually must both update its database and publish an event. Doing both directly (*dual write*) is unsafe: the DB commit can succeed while the publish fails, or the reverse. The **transactional outbox** writes the event into an \`outbox\` table **in the same local transaction** as the business change. A separate **relay** (a poller, or change data capture with Debezium reading the database's write-ahead log) publishes outbox rows to the broker and marks them sent. Delivery becomes at-least-once, so consumers dedupe by event ID.

**Event sourcing.** Instead of \`UPDATE accounts SET balance = 120\`, append \`Deposited { amount: 50, version: 4 }\` to the account's event stream. Current state = \`events.reduce(apply, initialState)\`. Optimistic concurrency: append only if the stream is still at the expected version. **Snapshots** store state every N events so replay starts from the snapshot instead of event 1.

**CQRS.** Commands go to the write model (aggregate + event store). **Projections** consume the events and update read models (SQL tables, Elasticsearch, Redis) shaped for specific queries. Read models lag the write model by milliseconds to seconds.

**Sagas.** A business transaction spanning services is split into local transactions T1…Tn, each with a compensating action C1…Cn. If Tk fails, run C(k−1)…C1 in reverse.

- **Choreography:** each service listens for the previous event and emits the next (\`OrderCreated\` → inventory reserves → \`StockReserved\` → payment charges…). No central coordinator; flow is implicit.
- **Orchestration:** a saga orchestrator sends commands and tracks state explicitly (often a workflow engine such as Temporal or AWS Step Functions). Easier to reason about and monitor for long flows.`,

  subtopics: [
    {
      title: "Events vs commands, and the two kinds of event payloads",
      body: `| | Command | Event |
|---|---|---|
| Tense | Imperative: \`ReserveStock\` | Past: \`StockReserved\` |
| Receivers | Exactly one | Zero or more |
| Can be rejected? | Yes | No: it already happened |
| Coupling | Sender knows receiver | Publisher unaware of subscribers |

Event payloads come in two styles:

- **Event notification:** a thin event (\`{ type: "CustomerUpdated", id: 7 }\`). Subscribers call back to fetch details. Small and always fresh, but creates runtime coupling and load on the source.
- **Event-carried state transfer:** the event contains the relevant data (\`{ id: 7, email, address, version }\`). Subscribers keep a local copy and never call back, gaining autonomy at the cost of duplicated, eventually consistent data.`,
    },
    {
      title: "Event sourcing and snapshots",
      body: `The event store is an append-only log per aggregate (one stream per order, per account). Benefits: complete audit trail, rebuild any read model by replaying, debug by reproducing exact history, temporal queries ("balance on 1 March").

Costs: you can never change history (corrections are new events like \`DepositReversed\`), replays get slow without snapshots, schema evolution affects years of stored events, and querying across aggregates needs projections. Event sourcing fits domains where history matters (ledgers, orders, inventory movements), not simple CRUD.`,
    },
    {
      title: "CQRS and read models",
      body: `**Command Query Responsibility Segregation** splits writes and reads into different models. The write side enforces invariants on a normalised model; the read side is one or more denormalised projections, each optimised for a screen or query (an order history table, a search index, a per-user feed cache).

CQRS does not require event sourcing, and event sourcing practically requires CQRS (you cannot query an event log efficiently). The main trade-off is **read-your-writes**: after a command succeeds, the projection may not be updated yet. Common fixes: return the new state from the command, poll the projection by version, or read the write model for the user's own recent data.`,
    },
    {
      title: "Transactional outbox and change data capture",
      body: `The outbox turns "update DB **and** publish" into "update DB (including an outbox row)", which a single database transaction makes atomic. The relay then guarantees the event eventually reaches the broker.

- **Polling relay:** \`SELECT ... FROM outbox WHERE sent = false ORDER BY id LIMIT 100\`, publish, mark sent. Simple; adds latency and DB load.
- **Log-based CDC:** Debezium tails the PostgreSQL WAL (logical replication) or MySQL binlog and streams outbox inserts to Kafka with low latency and no polling.

Both are at-least-once: a relay crash after publishing but before marking sent republishes the event. Include a unique event ID so consumers can dedupe.`,
      code: {
        language: "sql",
        code: `BEGIN;
INSERT INTO orders (id, customer_id, total, status) VALUES ('o-17', 'c-3', 42.00, 'PLACED');
INSERT INTO outbox (event_id, aggregate_id, type, payload)
VALUES (gen_random_uuid(), 'o-17', 'OrderPlaced', '{"orderId":"o-17","total":42.00}');
COMMIT; -- both rows or neither`,
      },
    },
    {
      title: "Sagas: choreography vs orchestration",
      body: `Two-phase commit (2PC) across services holds locks while waiting for every participant and blocks if the coordinator fails, so it is rarely used across microservices. Sagas trade isolation for availability: each step commits locally and failures are undone semantically.

| | Choreography | Orchestration |
|---|---|---|
| Control | Distributed; services react to events | Central orchestrator issues commands |
| Visibility | Flow is implicit, spread across services | Flow is explicit in one place |
| Coupling | Low, but cyclic event dependencies can appear | Orchestrator knows all participants |
| Best for | 2–4 simple steps | Long, branching workflows with timeouts |

Compensations are business operations, not rollbacks: a refund, not "delete the charge row". Some steps cannot be compensated (an email was sent), so place irreversible steps (the **pivot**) as late as possible. Because sagas lack isolation, other transactions can see intermediate states (an order "PENDING" with stock reserved); use semantic locks such as status fields to manage that.`,
    },
    {
      title: "Schema evolution",
      body: `Events outlive the code that produced them, especially in logs and event stores. Safe evolution rules:

- Add **optional** fields with defaults; never remove or rename a field consumers rely on, and never change a field's meaning or type.
- Version event types (\`OrderPlaced.v2\`) for breaking changes, and publish both versions during migration.
- Use a schema registry (Avro, Protobuf, JSON Schema) with compatibility checks (*backward*, *forward*, *full*) enforced in CI.
- Consumers should ignore unknown fields (*tolerant reader*).
- In event sourcing, **upcast** old events to the current shape when reading them.`,
    },
  ],

  syntax: {
    body: "A well-formed event envelope carries everything a consumer needs to dedupe, order, route and parse it:",
    code: {
      language: "json",
      code: `{
  "eventId": "6f1c2a7e-3b0d-4c1e-9d55-0f3a2b7c9e10",
  "type": "OrderPlaced",
  "schemaVersion": 2,
  "aggregateId": "o-17",
  "aggregateVersion": 1,
  "occurredAt": "2026-03-01T10:15:30.120Z",
  "correlationId": "req-9b2f",
  "data": { "customerId": "c-3", "total": 42.0, "currency": "EUR", "items": [{ "sku": "BOOK-1", "qty": 2 }] }
}`,
    },
  },

  examples: [
    {
      id: "pub-sub",
      title: "Publish/subscribe: the publisher does not know its subscribers",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `class EventBus {
  constructor() {
    this.handlers = new Map();
  }
  subscribe(type, name, handler) {
    if (!this.handlers.has(type)) this.handlers.set(type, []);
    this.handlers.get(type).push({ name, handler });
  }
  publish(event) {
    for (const { handler } of this.handlers.get(event.type) || []) handler(event);
  }
}

const bus = new EventBus();
bus.subscribe("OrderPlaced", "email", (e) => console.log("email: receipt for order " + e.orderId));
bus.subscribe("OrderPlaced", "inventory", (e) => console.log("inventory: reserve " + e.items.length + " items"));
bus.subscribe("OrderPlaced", "analytics", (e) => console.log("analytics: revenue +" + e.total));

// The order service only emits a fact
bus.publish({ type: "OrderPlaced", orderId: "o-17", items: ["book", "pen"], total: 42 });
bus.publish({ type: "OrderShipped", orderId: "o-17" }); // no subscribers: nothing happens

console.log("subscribers:", bus.handlers.get("OrderPlaced").map((h) => h.name));`,
      expectedOutput: `email: receipt for order o-17
inventory: reserve 2 items
analytics: revenue +42
subscribers: [ 'email', 'inventory', 'analytics' ]`,
      explanation: "Adding a fourth reaction (say, loyalty points) means one new `subscribe` call; the order service is untouched. In production the bus is a broker (Kafka topic, SNS topic, EventBridge bus) and each subscriber is a separate service with its own queue or consumer group, so one slow subscriber does not delay the others.",
    },
    {
      id: "event-sourcing",
      title: "Event sourcing: state as a fold over events, with a snapshot",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const events = [
  { version: 1, type: "AccountOpened", owner: "ada" },
  { version: 2, type: "Deposited", amount: 100 },
  { version: 3, type: "Withdrawn", amount: 30 },
  { version: 4, type: "Deposited", amount: 50 },
];

function apply(state, e) {
  switch (e.type) {
    case "AccountOpened": return { owner: e.owner, balance: 0, version: e.version };
    case "Deposited": return { ...state, balance: state.balance + e.amount, version: e.version };
    case "Withdrawn": return { ...state, balance: state.balance - e.amount, version: e.version };
    default: return state; // ignore unknown event types (tolerant reader)
  }
}

console.log("current:", events.reduce(apply, null));

// Time travel: the state as of version 2
console.log("as of v2:", events.filter((e) => e.version <= 2).reduce(apply, null));

// Snapshot taken at v3: replay only newer events
const snapshot = { owner: "ada", balance: 70, version: 3 };
console.log("from snapshot:", events.filter((e) => e.version > snapshot.version).reduce(apply, snapshot));`,
      expectedOutput: `current: { owner: 'ada', balance: 120, version: 4 }
as of v2: { owner: 'ada', balance: 100, version: 2 }
from snapshot: { owner: 'ada', balance: 120, version: 4 }`,
      explanation: "The events are the source of truth; the balance is derived. Replaying a prefix gives historical state for free, which is why ledgers and audit-heavy domains like event sourcing. The snapshot produces the same result as a full replay while processing one event instead of four; with millions of events per stream that difference is what keeps load times bounded.",
    },
    {
      id: "outbox",
      title: "Dual write vs transactional outbox",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const db = { orders: [], outbox: [] };
const broker = [];
let brokerDown = true;

function publish(event) {
  if (brokerDown) throw new Error("broker unavailable");
  broker.push(event);
}

// Dual write: DB commit succeeds, publish fails -> event lost forever
function placeOrderDualWrite(id) {
  db.orders.push(id);
  try {
    publish({ type: "OrderPlaced", id });
  } catch (err) {
    console.log("dual write: order " + id + " saved, event lost (" + err.message + ")");
  }
}

// Outbox: order row and event row are written in ONE local transaction
function placeOrderWithOutbox(id) {
  db.orders.push(id);
  db.outbox.push({ seq: db.outbox.length + 1, event: { type: "OrderPlaced", id }, sent: false });
  console.log("outbox: order " + id + " and event committed together");
}

// Relay: publishes unsent rows in order and retries later on failure
function relay() {
  for (const row of db.outbox) {
    if (row.sent) continue;
    try {
      publish(row.event);
      row.sent = true;
    } catch (err) {
      console.log("relay: broker down, will retry seq " + row.seq);
      return;
    }
  }
}

placeOrderDualWrite("o-1");
placeOrderWithOutbox("o-2");
relay();            // broker still down
brokerDown = false;
relay();            // succeeds now
console.log("broker received:", broker.map((e) => e.id));
console.log("orders in db:", db.orders);`,
      expectedOutput: `dual write: order o-1 saved, event lost (broker unavailable)
outbox: order o-2 and event committed together
relay: broker down, will retry seq 1
broker received: [ 'o-2' ]
orders in db: [ 'o-1', 'o-2' ]`,
      explanation: "Order o-1 exists in the database but no service ever heard about it: no email, no stock reservation. With the outbox, the event is durable as soon as the order is, and the relay keeps retrying until the broker accepts it. If the relay crashed after `publish` but before setting `sent`, the event would be published twice, so consumers still need idempotency by event ID.",
    },
    {
      id: "orchestrated-saga",
      title: "Real-world: an orchestrated checkout saga with compensation",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const log = [];
const inventory = { book: 1 };

const steps = [
  {
    name: "createOrder",
    run: () => log.push("order o-9 PENDING"),
    undo: () => log.push("order o-9 CANCELLED"),
  },
  {
    name: "reserveStock",
    run: () => { inventory.book -= 1; log.push("stock reserved (book left: " + inventory.book + ")"); },
    undo: () => { inventory.book += 1; log.push("stock released (book left: " + inventory.book + ")"); },
  },
  {
    name: "chargeCard",
    run: () => { throw new Error("card declined"); },
    undo: () => log.push("refund issued"),
  },
  {
    name: "scheduleShipping",
    run: () => log.push("shipping scheduled"),
    undo: () => log.push("shipping cancelled"),
  },
];

function runSaga(steps) {
  const done = [];
  for (const step of steps) {
    try {
      step.run();
      done.push(step);
    } catch (err) {
      log.push(step.name + " failed: " + err.message);
      for (const s of done.reverse()) s.undo(); // compensate in reverse order
      return "compensated";
    }
  }
  return "completed";
}

console.log("saga:", runSaga(steps));
log.forEach((line) => console.log("  " + line));`,
      expectedOutput: `saga: compensated
  order o-9 PENDING
  stock reserved (book left: 0)
  chargeCard failed: card declined
  stock released (book left: 1)
  order o-9 CANCELLED`,
      explanation: "Each step committed locally, so when the card is declined there is nothing to roll back automatically. The orchestrator runs compensations for the completed steps in reverse: release stock, then cancel the order. The failed step itself is not compensated because it never took effect. A real orchestrator (Temporal, Step Functions) persists saga state after each step so it can resume after its own crash, and retries compensations until they succeed, which is why compensations must be idempotent too.",
    },
  ],

  internals: `### What actually stores and moves events

- **Event stores** (EventStoreDB, or a PostgreSQL table \`events(stream_id, version, type, data)\` with a unique constraint on \`(stream_id, version)\`) enforce optimistic concurrency: two writers appending version 5 to the same stream collide, and one retries after reloading.
- **Brokers** fan events out: Kafka topics with one consumer group per subscriber; SNS topic → one SQS queue per subscriber (fan-out); EventBridge rules routing by event pattern.
- **CDC relays** such as Debezium read PostgreSQL's logical replication stream (\`pgoutput\`) and emit a record per committed row change, preserving commit order. Debezium's outbox event router turns outbox rows into properly keyed Kafka records.

### Ordering and duplicates in practice

Per-aggregate ordering is preserved by using the aggregate ID as the partition key end to end (outbox → Kafka key → consumer). Consumers track the last applied \`aggregateVersion\` per aggregate: an event with a version ≤ the stored one is a duplicate and is skipped; a gap means an earlier event is missing or delayed.

### Eventual consistency windows

The lag between a write and its effect in a read model is the sum of outbox relay delay, broker latency and projection processing time: typically tens to hundreds of milliseconds, but unbounded during incidents. Expose it: track projection lag as a metric and show users "processing" states instead of pretending reads are instantly consistent.

> [!WARNING]
> Event-driven systems fail quietly: a broken subscriber does not fail the publisher's request. Monitor consumer lag, DLQs and end-to-end flow (e.g. "orders placed vs receipts sent" per minute) to notice.`,

  mistakes: [
    {
      title: "Dual writes to the database and the broker",
      explanation: "Any crash or broker error between the two writes leaves them inconsistent: an order nobody hears about, or an event for an order that was rolled back. Use the transactional outbox or CDC.",
      wrong: { language: "javascript", code: `await db.insert("orders", order);\nawait kafka.send("orders", { type: "OrderPlaced", order }); // may fail after commit` },
      right: { language: "javascript", code: `await db.transaction(async (tx) => {\n  await tx.insert("orders", order);\n  await tx.insert("outbox", { type: "OrderPlaced", payload: order });\n}); // relay publishes outbox rows` },
    },
    {
      title: "Using events as disguised commands",
      explanation: "An event like `SendWelcomeEmailRequested` aimed at one service is really a command with hidden coupling. Publish facts (`UserRegistered`) and let the email service decide what to do; use explicit commands when you need exactly one receiver and a response.",
    },
    {
      title: "Breaking event schemas",
      explanation: "Renaming `total` to `amount` breaks every consumer and every stored event. Add new optional fields, keep old ones, version breaking changes, and check compatibility in CI with a schema registry.",
    },
    {
      title: "Compensations that are not idempotent or not possible",
      explanation: "Orchestrators retry compensations after failures, so `refund(orderId)` must not refund twice. Steps that cannot be undone (emails, shipments) should come after the pivot step that can still fail.",
    },
    {
      title: "Event sourcing everything",
      explanation: "Event sourcing simple CRUD data (user preferences, product descriptions) adds projections, versioning and replay complexity for no benefit. Use it where history and auditability are core domain requirements.",
    },
  ],

  bestPractices: [
    "Name events as past-tense business facts and include eventId, type, schema version, aggregate ID/version and timestamp.",
    "Publish via a transactional outbox or CDC; never dual-write to a database and a broker.",
    "Make every subscriber idempotent and tolerant of duplicates and reordering (track last applied version per aggregate).",
    "Use the aggregate ID as the partition key so each aggregate's events stay ordered.",
    "Prefer orchestration for long or branching workflows; keep choreography for short, stable flows.",
    "Design compensations as idempotent business actions and put irreversible steps last.",
    "Govern schemas with a registry and compatibility checks; consumers ignore unknown fields.",
    "Monitor end-to-end business flows and projection lag, not only service health.",
  ],

  interview: [
    {
      question: "How do you reliably publish an event when a database row changes?",
      answer: "Use the transactional outbox: in the same local transaction as the business change, insert the event into an outbox table. A relay (polling or log-based CDC like Debezium) publishes outbox rows to the broker and marks them sent. This removes the dual-write problem; delivery is at-least-once, so events carry a unique ID and consumers deduplicate.",
      level: "intermediate",
    },
    {
      question: "Explain the saga pattern and compare choreography with orchestration.",
      answer: "A saga splits a cross-service transaction into local transactions, each with a compensating action; on failure, completed steps are compensated in reverse. In choreography, services react to each other's events with no coordinator: loosely coupled but the flow is implicit and hard to monitor. In orchestration, a coordinator sends commands and persists saga state: the flow is explicit, timeouts and retries are centralised, at the cost of the orchestrator knowing all participants. Sagas give up isolation, so intermediate states are visible and need semantic locks.",
      level: "advanced",
    },
    {
      question: "What are the trade-offs of event sourcing?",
      answer: "Pros: full audit history, temporal queries, rebuildable projections, natural fit with CQRS and event-driven integration. Cons: queries require projections, eventual consistency of read models, replay cost (mitigated by snapshots), immutable history needs corrective events, and schema evolution over years of stored events (upcasters). It suits ledgers, orders and workflows, not simple CRUD.",
      level: "advanced",
    },
    {
      question: "With CQRS, a user updates their profile and immediately sees the old value. How do you fix it?",
      answer: "The read model lags the write. Options: return the updated state in the command response and render that; include the new version and have the client poll or the query wait until the projection reaches it; read the user's own data from the write model (read-your-writes for the author only); or update a client-side cache optimistically. Also monitor projection lag so the window stays small.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "replay-account",
      title: "Rebuild an event-sourced account",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `replay(events, snapshot = null)` that returns the account state `{ owner, balance, version }`.\n\n- Event types: `AccountOpened { owner }` (balance 0), `Deposited { amount }`, `Withdrawn { amount }`. Every event has a `version`.\n- Events may arrive **unsorted**: sort by version first (do not mutate the input).\n- If a snapshot is given, start from a copy of it and skip events with `version <= snapshot.version`.\n- If versions are not contiguous (each applied event must be exactly previous version + 1), throw `new Error(\"missing version N\")` where N is the expected version.",
      requirements: ["Sort by version without mutating input", "Support snapshots", "Detect gaps in the event stream"],
      input: "replay([{version:1,type:'AccountOpened',owner:'ada'},{version:2,type:'Deposited',amount:100}])",
      expectedOutput: "{ owner: 'ada', balance: 100, version: 2 }",
      starter: `function replay(events, snapshot = null) {
  let state = snapshot;
  // sort, skip events covered by the snapshot, apply the rest
  return state;
}
`,
      hints: [
        "`const sorted = [...events].sort((a, b) => a.version - b.version);`",
        "Track `let state = snapshot ? { ...snapshot } : null;` and the expected next version `(state ? state.version : 0) + 1`.",
        "Inside the loop, skip events with version ≤ current version; throw if `e.version !== expected`.",
      ],
      tests: [
        { description: "full replay", call: "replay([{version:1,type:'AccountOpened',owner:'ada'},{version:2,type:'Deposited',amount:100},{version:3,type:'Withdrawn',amount:30},{version:4,type:'Deposited',amount:50}])", expected: { owner: "ada", balance: 120, version: 4 } },
        { description: "unsorted input", call: "replay([{version:3,type:'Withdrawn',amount:30},{version:1,type:'AccountOpened',owner:'ada'},{version:4,type:'Deposited',amount:50},{version:2,type:'Deposited',amount:100}])", expected: { owner: "ada", balance: 120, version: 4 } },
        { description: "from a snapshot", call: "replay([{version:1,type:'AccountOpened',owner:'ada'},{version:2,type:'Deposited',amount:100},{version:3,type:'Withdrawn',amount:30},{version:4,type:'Deposited',amount:50}], { owner: 'ada', balance: 70, version: 3 })", expected: { owner: "ada", balance: 120, version: 4 } },
        { description: "gap detection", call: "(() => { try { replay([{version:1,type:'AccountOpened',owner:'ada'},{version:2,type:'Deposited',amount:10},{version:4,type:'Deposited',amount:5}]); return 'no error'; } catch (e) { return e.message; } })()", expected: "missing version 3" },
        { description: "does not mutate the snapshot", call: "(() => { const s = { owner: 'bo', balance: 5, version: 1 }; replay([{version:2,type:'Deposited',amount:5}], s); return s; })()", expected: { owner: "bo", balance: 5, version: 1 }, hidden: true },
      ],
      solution: `function replay(events, snapshot = null) {
  const sorted = [...events].sort((a, b) => a.version - b.version);
  let state = snapshot ? { ...snapshot } : null;
  for (const e of sorted) {
    const current = state ? state.version : 0;
    if (e.version <= current) continue; // already covered by the snapshot
    if (e.version !== current + 1) throw new Error("missing version " + (current + 1));
    switch (e.type) {
      case "AccountOpened":
        state = { owner: e.owner, balance: 0, version: e.version };
        break;
      case "Deposited":
        state = { ...state, balance: state.balance + e.amount, version: e.version };
        break;
      case "Withdrawn":
        state = { ...state, balance: state.balance - e.amount, version: e.version };
        break;
      default:
        state = { ...state, version: e.version }; // unknown type: advance version only
    }
  }
  return state;
}`,
      explanation: "State is a left fold over ordered events. Sorting defends against out-of-order delivery, skipping versions at or below the snapshot makes snapshots transparent, and gap detection refuses to compute a balance from an incomplete history (a missing withdrawal would silently overstate the balance). Copying the snapshot keeps the cached snapshot immutable.",
    },
    {
      kind: "code",
      id: "saga-compensation",
      title: "Saga runner with compensations",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `runSaga(steps)` where each step is `{ name, run }`. `run()` returns `true` on success; returning `false` **or throwing** is a failure.\n\nExecute steps in order, logging `\"do:<name>\"` for each success. On the first failure, log `\"fail:<name>\"`, then log `\"undo:<name>\"` for every **previously successful** step in reverse order, and stop. Return `{ status, log }` where status is `\"completed\"` or `\"compensated\"`.",
      requirements: ["Run steps sequentially", "Treat false and exceptions as failure", "Compensate completed steps in reverse order", "Do not compensate the failed step"],
      input: "runSaga([order ok, stock ok, pay fails, ship])",
      expectedOutput: "{ status: 'compensated', log: ['do:order','do:stock','fail:pay','undo:stock','undo:order'] }",
      starter: `function runSaga(steps) {
  const log = [];
  for (const step of steps) {
    step.run();
    log.push("do:" + step.name);
  }
  return { status: "completed", log };
}
`,
      hints: [
        "Wrap `step.run()` in try/catch and compute `ok` from the return value or the catch.",
        "Keep an array `done` of successful step names.",
        "On failure: push `fail:`, then `for (const n of [...done].reverse()) log.push(\"undo:\" + n)`.",
      ],
      tests: [
        { description: "all steps succeed", call: "runSaga([{ name: 'order', run: () => true }, { name: 'pay', run: () => true }])", expected: { status: "completed", log: ["do:order", "do:pay"] } },
        { description: "failure in the middle compensates in reverse", call: "runSaga([{ name: 'order', run: () => true }, { name: 'stock', run: () => true }, { name: 'pay', run: () => false }, { name: 'ship', run: () => true }])", expected: { status: "compensated", log: ["do:order", "do:stock", "fail:pay", "undo:stock", "undo:order"] } },
        { description: "first step fails: nothing to undo", call: "runSaga([{ name: 'order', run: () => false }, { name: 'pay', run: () => true }])", expected: { status: "compensated", log: ["fail:order"] } },
        { description: "throwing counts as failure", call: "runSaga([{ name: 'order', run: () => true }, { name: 'pay', run: () => { throw new Error('declined'); } }])", expected: { status: "compensated", log: ["do:order", "fail:pay", "undo:order"] }, hidden: true },
      ],
      solution: `function runSaga(steps) {
  const log = [];
  const done = [];
  for (const step of steps) {
    let ok;
    try {
      ok = step.run() === true;
    } catch {
      ok = false;
    }
    if (!ok) {
      log.push("fail:" + step.name);
      for (const name of [...done].reverse()) log.push("undo:" + name);
      return { status: "compensated", log };
    }
    log.push("do:" + step.name);
    done.push(step.name);
  }
  return { status: "completed", log };
}`,
      explanation: "This is the core of an orchestrated saga: forward steps until one fails, then semantic undo of everything that committed, newest first, so each compensation sees the state its forward step produced. A durable orchestrator would persist `done` after each step and retry compensations until they succeed.",
    },
    {
      kind: "code",
      id: "outbox-relay",
      title: "Transactional outbox relay",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `relayOutbox(outbox, publish)`. `outbox` is an array of rows `{ id, event, sent }`. Process **unsent** rows in ascending `id` order: call `publish(row.event)`; on success set `row.sent = true`. If `publish` throws, **stop immediately** (to preserve order) and leave that row and later rows unsent.\n\nReturn `{ published, pending }`: the ids published in this call and the ids still unsent afterwards, both in ascending order.",
      requirements: ["Skip rows already sent", "Publish in id order", "Stop at the first failure", "Mark rows sent only after a successful publish"],
      input: "rows 1:A, 2:B; publish succeeds",
      expectedOutput: "{ published: [1, 2], pending: [] }",
      starter: `function relayOutbox(outbox, publish) {
  return { published: [], pending: outbox.map((r) => r.id) };
}
`,
      hints: [
        "Sort a copy: `[...outbox].sort((a, b) => a.id - b.id)` (the row objects are shared, so marking `sent` still updates the original).",
        "Use try/catch around `publish`; `break` on error.",
        "Compute `pending` at the end from rows where `!row.sent`.",
      ],
      tests: [
        { description: "publishes all unsent rows in order", call: "(() => { const box = [{ id: 1, event: 'A', sent: false }, { id: 2, event: 'B', sent: false }]; const out = []; const r = relayOutbox(box, (e) => out.push(e)); return [r, out]; })()", expected: [{ published: [1, 2], pending: [] }, ["A", "B"]] },
        { description: "skips sent rows and sorts by id", call: "(() => { const box = [{ id: 3, event: 'C', sent: false }, { id: 1, event: 'A', sent: true }, { id: 2, event: 'B', sent: false }]; const out = []; const r = relayOutbox(box, (e) => out.push(e)); return [r, out]; })()", expected: [{ published: [2, 3], pending: [] }, ["B", "C"]] },
        { description: "stops at the first failure", call: "(() => { const box = [{ id: 1, event: 'A', sent: false }, { id: 2, event: 'B', sent: false }, { id: 3, event: 'C', sent: false }]; const out = []; const r = relayOutbox(box, (e) => { if (e === 'B') throw new Error('down'); out.push(e); }); return [r, out]; })()", expected: [{ published: [1], pending: [2, 3] }, ["A"]] },
        { description: "a later run resumes where it stopped", call: "(() => { const box = [{ id: 1, event: 'A', sent: false }, { id: 2, event: 'B', sent: false }]; relayOutbox(box, (e) => { if (e === 'B') throw new Error('down'); }); return relayOutbox(box, () => {}); })()", expected: { published: [2], pending: [] }, hidden: true },
      ],
      solution: `function relayOutbox(outbox, publish) {
  const rows = [...outbox].sort((a, b) => a.id - b.id);
  const published = [];
  for (const row of rows) {
    if (row.sent) continue;
    try {
      publish(row.event);
    } catch {
      break; // keep order: later rows wait for this one
    }
    row.sent = true;
    published.push(row.id);
  }
  const pending = rows.filter((r) => !r.sent).map((r) => r.id);
  return { published, pending };
}`,
      explanation: "The relay is what turns an atomic database write into reliable publishing. Stopping at the first failure preserves per-outbox ordering (publishing C before B could let a consumer see `OrderShipped` before `OrderPaid`). Marking a row sent only after `publish` returns gives at-least-once semantics: if the process dies between the two, the row is republished on the next run, so events need IDs that consumers dedupe on.",
    },
  ],

  quiz: [
    {
      id: "q-event-vs-command",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which of these is best modelled as an **event** rather than a command?",
      options: ["ChargeCard", "SendPasswordResetEmail", "PaymentCaptured", "ReserveSeat"],
      answer: 2,
      explanation: "`PaymentCaptured` is a past-tense fact that any number of services may react to. The others ask a specific service to do something and may be rejected.",
    },
    {
      id: "q-dual-write",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A service runs `await db.commit(order); await broker.publish(OrderPlaced)`. The process is killed between the two lines. What is the result?",
      options: ["The DB transaction is rolled back", "The order exists but no event is ever published", "The broker publishes the event on restart", "Both writes are lost"],
      answer: 1,
      explanation: "The commit is durable and nothing remembers the pending publish. This is the dual-write problem that the transactional outbox solves.",
    },
    {
      id: "q-saga-compensation",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A saga has steps A, B, C, D. Step C fails. In which order do compensations run?",
      options: ["C, B, A", "B, A", "A, B", "D, C, B, A"],
      answer: 1,
      explanation: "Only completed steps are compensated, newest first: B then A. C never took effect, and D never ran.",
    },
    {
      id: "q-cqrs",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "CQRS requires event sourcing.",
      answer: false,
      explanation: "CQRS only separates write and read models; read models can be updated from CDC, outbox events or even synchronously. Event sourcing, however, practically requires CQRS to query efficiently.",
    },
    {
      id: "q-schema",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "You need to change the `OrderPlaced` event. Which changes are backward-compatible for existing consumers? (Select all that apply)",
      options: ["Adding an optional `couponCode` field", "Renaming `total` to `amount`", "Changing `total` from a number to a string", "Adding a new event type `OrderPlaced.v2` and publishing both during migration"],
      answers: [0, 3],
      explanation: "Adding optional fields is safe for tolerant readers, and publishing a new version alongside the old lets consumers migrate at their own pace. Renaming or changing types breaks consumers and stored events.",
    },
    {
      id: "q-ecst",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "The pattern in which events include the full relevant data so subscribers never need to call back the publisher is called event-carried state ____.",
      accepted: ["transfer"],
      explanation: "Event-carried state transfer trades data duplication and eventual consistency for subscriber autonomy.",
    },
  ],

  recap: [
    "Events are immutable past-tense facts with no addressee; commands target one receiver and can be rejected.",
    "Event notification is thin (subscribers call back); event-carried state transfer gives subscribers the data.",
    "Event sourcing stores events as truth; state = replay; snapshots bound replay cost.",
    "CQRS separates write and read models; read models are eventually consistent projections.",
    "Never dual-write: use a transactional outbox or CDC, and dedupe by event ID downstream.",
    "Sagas replace distributed transactions: local commits plus compensations in reverse; orchestrate long flows.",
    "Evolve schemas additively, version breaking changes, and monitor lag and end-to-end flows.",
  ],

  flashcards: [
    { id: "fc-outbox", kind: "definition", front: "Transactional outbox?", back: "Write the event to an outbox table in the same DB transaction as the business change; a relay/CDC publishes it to the broker." },
    { id: "fc-saga", kind: "concept", front: "Saga?", back: "A cross-service transaction as a sequence of local transactions, each with a compensating action run in reverse on failure." },
    { id: "fc-es", kind: "definition", front: "Event sourcing?", back: "Persisting the sequence of state-changing events as the source of truth; current state is derived by replaying them." },
    { id: "fc-choreo", kind: "interview", front: "Choreography vs orchestration?", back: "Choreography: services react to events, no coordinator, implicit flow. Orchestration: central coordinator issues commands and tracks state explicitly." },
    { id: "fc-dual", kind: "mistake", front: "What is the dual-write problem?", back: "Writing to a DB and a broker separately: a failure between them leaves them inconsistent (lost or phantom events)." },
  ],

  references: [
    { label: "Martin Fowler: What do you mean by \"Event-Driven\"?", url: "https://martinfowler.com/articles/201701-event-driven.html" },
    { label: "microservices.io: Transactional outbox", url: "https://microservices.io/patterns/data/transactional-outbox.html" },
    { label: "microservices.io: Saga pattern", url: "https://microservices.io/patterns/data/saga.html" },
    { label: "Debezium: Outbox event router", url: "https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html" },
    { label: "AWS Prescriptive Guidance: Saga orchestration with Step Functions", url: "https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/saga-orchestration.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const messagingAndEvents: Module = {
  slug: "messaging-and-events",
  title: "Message Queues, Idempotency and Event-Driven Architecture",
  level: "advanced",
  introduction: `Asynchronous messaging is how large systems stay responsive and resilient: queues absorb bursts and survive crashes, logs let many services react to the same facts, and event-driven patterns replace fragile distributed transactions. This module covers brokers and delivery guarantees, idempotency as the antidote to duplicates, and the patterns (outbox, event sourcing, CQRS, sagas) used to build reliable event-driven systems.`,
  objectives: [
    "Choose between work queues and partitioned logs and configure acks, timeouts and DLQs",
    "Design idempotent consumers and idempotency-key APIs",
    "Publish events reliably with a transactional outbox",
    "Model state with event sourcing and serve queries with CQRS projections",
    "Coordinate multi-service workflows with sagas and compensations",
  ],
  lessons: [messageQueues, eventDriven],
  quiz: [
    {
      id: "m6-semantics",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What is the practical recipe for \"exactly-once\" processing of messages that trigger database writes?",
      options: ["Use a broker that never redelivers", "At-least-once delivery plus idempotent processing", "Ack before processing", "Use two-phase commit between broker and consumer for every message"],
      answer: 1,
      explanation: "Redelivery is unavoidable in failure cases, so systems make the effect idempotent (dedup table or conditional write in the same transaction) on top of at-least-once delivery.",
    },
    {
      id: "m6-outbox-dup",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "With a transactional outbox, consumers no longer need to handle duplicate events.",
      answer: false,
      explanation: "The relay can publish an event and crash before marking it sent, so the event is published again. The outbox guarantees no lost events, not no duplicates.",
    },
    {
      id: "m6-broker-choice",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Five teams need to react independently to every `OrderPlaced` event, and the analytics team wants to reprocess last week's events after fixing a bug. Which broker style fits best?",
      options: ["A single SQS standard queue", "A partitioned log such as Kafka with one consumer group per team", "Direct HTTP calls from the order service", "A cron job reading the orders table"],
      answer: 1,
      explanation: "A log retains events so each team's consumer group reads independently, and replay within retention supports reprocessing. A single work queue delivers each message to only one consumer.",
    },
    {
      id: "m6-saga",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A booking saga reserves a flight, reserves a hotel, charges the card and emails a confirmation. Where should the email step go and why?",
      options: ["First, so the user is informed early", "Last, because it cannot be compensated", "In parallel with the hotel reservation", "It should be part of the payment step's transaction"],
      answer: 1,
      explanation: "Irreversible steps belong after the last step that can fail (the pivot), so no compensation is ever needed for them.",
    },
    {
      id: "m6-order",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which techniques help consumers cope with duplicate or out-of-order events? (Select all that apply)",
      options: ["Track the last applied aggregate version and skip older ones", "Partition by aggregate ID", "Dedup table keyed by event ID", "Increase the visibility timeout to infinity"],
      answers: [0, 1, 2],
      explanation: "Version tracking and dedup tables make processing idempotent; partitioning by aggregate ID preserves per-aggregate order. An infinite visibility timeout would mean a crashed consumer's message is never redelivered.",
    },
  ],
  assignment: {
    title: "Reliable order pipeline",
    brief: "Build (in Node.js, or as a design plus simulation in JavaScript) an order pipeline in which placing an order triggers stock reservation, payment and an email, reliably and without duplicate side effects.",
    requirements: [
      "Orders and outbox rows are written in one database transaction; a relay publishes outbox rows in order",
      "Consumers use a processed-events table (or equivalent) and are safe under duplicate delivery",
      "Stock → payment → email is coordinated by an orchestrated saga with compensations for stock and order",
      "Messages that fail 5 times are moved to a dead-letter queue",
      "The public `POST /orders` endpoint accepts an `Idempotency-Key` header",
    ],
    acceptanceCriteria: [
      "Killing the relay or a consumer mid-run and restarting it causes no lost and no duplicated side effects",
      "A declined payment leaves stock released and the order CANCELLED",
      "Retrying `POST /orders` with the same key returns the original response and creates one order",
      "A malformed message ends up in the DLQ without blocking other orders",
    ],
    stretchGoals: ["Add a CQRS read model for 'my orders' and expose its lag as a metric", "Replace the polling relay with CDC (Debezium on PostgreSQL logical replication)"],
  },
  summary: [
    "Queues decouple and level load; logs add retention, replay and many independent consumer groups.",
    "At-least-once delivery is the norm; idempotency (dedup tables, conditional writes, idempotency keys) makes it safe.",
    "The transactional outbox removes the dual-write problem; consumers still dedupe by event ID.",
    "Event sourcing + CQRS give history and tailored read models at the cost of eventual consistency.",
    "Sagas coordinate cross-service work with local commits and reverse-order compensations.",
  ],
};

export default messagingAndEvents;
