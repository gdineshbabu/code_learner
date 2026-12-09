import type { Lesson } from "@/types/content";

const amazonSqs: Lesson = {
  slug: "amazon-sqs",
  title: "Amazon SQS: Queues, Visibility Timeout, FIFO, Dead-Letter Queues and Retries",
  level: "intermediate",
  minutes: 45,
  summary: "Decouple producers from consumers with SQS: standard vs FIFO queues, the receive/process/delete cycle, visibility timeouts, long polling, dead-letter queues, Lambda partial batch failures, idempotency and backoff with jitter.",
  objectives: [
    "Explain the SQS receive → process → delete cycle and what the visibility timeout does",
    "Choose between standard and FIFO queues and design message group IDs and deduplication IDs",
    "Configure dead-letter queues with maxReceiveCount and redrive messages safely",
    "Consume SQS from Lambda with batching and partial batch failure reporting",
    "Write idempotent consumers and retry with capped exponential backoff and jitter",
  ],
  keyConcepts: ["Queue", "Standard vs FIFO", "Visibility timeout", "Long polling", "Dead-letter queue", "maxReceiveCount", "Redrive", "Message group ID", "Deduplication ID", "Partial batch response", "Idempotency", "Exponential backoff with jitter"],

  what: `**Amazon Simple Queue Service (SQS)** is a fully managed message queue. A **producer** sends a message (text up to 1 MiB since August 2025; previously 256 KiB) to a **queue**; one or more **consumers** poll the queue, process each message and then **delete** it. Messages wait durably in the queue (replicated across multiple Availability Zones) until a consumer handles them or the **retention period** (1 minute to 14 days, default 4 days) expires.

SQS offers two queue types: **standard** queues (nearly unlimited throughput, *at-least-once* delivery, best-effort ordering) and **FIFO** queues (strict ordering within a *message group* and exactly-once *processing* within a 5-minute deduplication window). There are no servers, brokers or partitions for you to manage.`,

  why: `Synchronous call chains fail together: if the order API calls the email service directly and the email provider is slow, checkout becomes slow; if it is down, orders fail. A queue between them **decouples** the two sides:

- **Load levelling:** a spike of 10,000 orders per minute lands in the queue; workers drain it at their own pace.
- **Resilience:** if consumers crash, messages wait and are redelivered instead of being lost.
- **Independent scaling and deployment:** producers and consumers scale on different metrics (queue depth) and can be released separately.
- **Retry isolation:** poison messages are moved to a dead-letter queue instead of blocking everything else.

SQS is the default "buffer between two components" on AWS and the most common trigger for background work in Lambda and ECS.`,

  how: `### The message lifecycle

1. **SendMessage**: the producer writes a message; SQS stores it redundantly and returns a \`MessageId\`.
2. **ReceiveMessage**: a consumer polls (up to 10 messages per call). Each returned message gets a **receipt handle** and becomes **invisible** for the **visibility timeout** (default 30 s, max 12 h).
3. **DeleteMessage**: after successful processing the consumer deletes the message using the receipt handle.
4. If the consumer does *not* delete it before the timeout expires (crash, bug, slow processing), the message becomes visible again and is delivered again. Its \`ApproximateReceiveCount\` increases each time.
5. When the receive count exceeds the **maxReceiveCount** of the queue's **redrive policy**, SQS moves the message to the configured **dead-letter queue (DLQ)**.

### Polling

**Short polling** (\`WaitTimeSeconds=0\`) queries a subset of servers and may return empty responses even when messages exist. **Long polling** (\`WaitTimeSeconds\` up to 20) waits until at least one message arrives or the wait ends, querying all servers: fewer empty responses, lower cost and lower latency. Set \`ReceiveMessageWaitTimeSeconds=20\` on the queue.

### Delivery guarantees

Standard queues deliver **at least once** and may occasionally deliver a message twice or out of order. FIFO queues preserve order per **MessageGroupId** and reject duplicates with the same **MessageDeduplicationId** within 5 minutes. In both cases, consumers should be **idempotent**, because a consumer can crash after doing the work but before deleting the message.`,

  subtopics: [
    {
      title: "Standard vs FIFO queues",
      body: `| | Standard | FIFO (\`.fifo\` suffix) |
|---|---|---|
| Throughput | Nearly unlimited | 300 API calls/s per action (3,000 msgs/s with batching); high-throughput mode up to tens of thousands of msgs/s per queue, partitioned by message group |
| Ordering | Best effort | Strict within a message group |
| Delivery | At least once (rare duplicates) | Exactly-once processing within the 5-minute dedup window |
| Lambda/SNS/EventBridge | Supported | Supported (SNS FIFO topics, EventBridge targets) |

Ordering in FIFO queues is **per message group**: messages with the same \`MessageGroupId\` (e.g. an order ID or customer ID) are delivered one group-in-flight at a time, while different groups are processed in parallel. A single group ID for the whole queue serialises everything and caps throughput, so pick the narrowest key whose order actually matters.

Deduplication uses a \`MessageDeduplicationId\` you supply, or a SHA-256 of the body when **content-based deduplication** is enabled.`,
    },
    {
      title: "Visibility timeout and long-running work",
      body: `Set the visibility timeout to comfortably exceed the processing time (AWS recommends at least **6× the Lambda function timeout** for Lambda consumers, plus the batch window). If work occasionally runs long, the consumer can call **ChangeMessageVisibility** to extend the timeout as a heartbeat. A timeout that is too short causes duplicate processing; one that is too long delays retries after a crash.

In FIFO queues, a message group is blocked while one of its messages is in flight, so a too-long visibility timeout after a crash also stalls that group.`,
    },
    {
      title: "Dead-letter queues and redrive",
      body: `A DLQ is just another queue (of the same type: FIFO sources need a FIFO DLQ) referenced by the source queue's **redrive policy**:`,
      code: {
        language: "json",
        filename: "redrive-policy.json",
        code: `{
  "RedrivePolicy": "{\\"deadLetterTargetArn\\":\\"arn:aws:sqs:eu-west-1:111122223333:orders-dlq\\",\\"maxReceiveCount\\":\\"5\\"}",
  "VisibilityTimeout": "180",
  "ReceiveMessageWaitTimeSeconds": "20",
  "MessageRetentionPeriod": "345600"
}`,
      },
    },
    {
      title: "Redrive, retention and alarms",
      body: `Set the DLQ's retention to the maximum (14 days) because a message's age is measured from its **original enqueue time**, not from when it reached the DLQ. Alarm on \`ApproximateNumberOfMessagesVisible > 0\` for the DLQ so failures are noticed. After fixing the bug, use **DLQ redrive** (console or \`StartMessageMoveTask\` API) to move messages back to the source queue at a controlled rate.

A low \`maxReceiveCount\` (1–2) sends messages to the DLQ after a single transient failure; a very high one keeps poison messages cycling for hours. Values between 3 and 10 are typical.`,
    },
    {
      title: "SQS with Lambda: batching and partial batch failures",
      body: `A Lambda **event source mapping** polls the queue for you (long polling), invokes your function with a batch of up to 10 messages (up to 10,000 for standard queues with a batching window), and deletes the batch when the function returns successfully. If the function throws, **the whole batch** becomes visible again and is retried, including messages that succeeded.

Enable \`ReportBatchItemFailures\` on the mapping and return \`{ batchItemFailures: [{ itemIdentifier: messageId }] }\` listing only the failed messages; Lambda deletes the rest. For standard queues the mapping scales up to 1,250 concurrent invocations (it adds up to 300 concurrent invocations per minute); use **maximum concurrency** on the mapping to protect downstream systems.`,
      code: {
        language: "typescript",
        filename: "handler.ts",
        code: `import type { SQSEvent, SQSBatchResponse } from "aws-lambda";

export const handler = async (event: SQSEvent): Promise<SQSBatchResponse> => {
  const batchItemFailures: SQSBatchResponse["batchItemFailures"] = [];
  for (const record of event.Records) {
    try {
      await processOrder(JSON.parse(record.body));
    } catch (err) {
      console.error("failed", record.messageId, err);
      batchItemFailures.push({ itemIdentifier: record.messageId });
    }
  }
  return { batchItemFailures };
};`,
      },
    },
    {
      title: "Idempotency and backoff with jitter",
      body: `Because any message may be delivered more than once, make consumers **idempotent**: record a processed key (message ID or, better, a business key such as \`orderId\`) with a conditional write (e.g. DynamoDB \`attribute_not_exists\`) and skip work already done.

When calling a flaky downstream API, retry with **capped exponential backoff** (\`min(cap, base × 2^attempt)\`) plus **jitter** (randomising the delay, e.g. "full jitter": \`random(0, thatValue)\`) so thousands of consumers do not retry in synchronised waves. The AWS SDKs already do this for AWS API calls (standard retry mode, 3 attempts by default).`,
    },
  ],

  syntax: {
    body: "Core SQS operations with the AWS CLI (non-runnable; outputs abbreviated):",
    code: {
      language: "bash",
      code: `aws sqs create-queue --queue-name orders-dlq --attributes MessageRetentionPeriod=1209600
aws sqs create-queue --queue-name orders --attributes '{
  "VisibilityTimeout": "180",
  "ReceiveMessageWaitTimeSeconds": "20",
  "RedrivePolicy": "{\\"deadLetterTargetArn\\":\\"arn:aws:sqs:eu-west-1:111122223333:orders-dlq\\",\\"maxReceiveCount\\":\\"5\\"}"
}'

aws sqs send-message --queue-url "$Q" --message-body '{"orderId":"o-1042"}'
# { "MessageId": "5fea7756-0ea4-451a-a703-a558b933e274", "MD5OfMessageBody": "..." }

aws sqs receive-message --queue-url "$Q" --max-number-of-messages 10 --wait-time-seconds 20
# { "Messages": [ { "MessageId": "5fea...", "ReceiptHandle": "AQEB...", "Body": "{\\"orderId\\":\\"o-1042\\"}" } ] }

aws sqs delete-message --queue-url "$Q" --receipt-handle "AQEB..."

# FIFO: group and dedup IDs are required unless content-based dedup is on
aws sqs send-message --queue-url "$FIFO_Q" --message-body '{"orderId":"o-1042","step":"paid"}' \\
  --message-group-id o-1042 --message-deduplication-id o-1042-paid`,
    },
  },

  examples: [
    {
      id: "visibility-timeout-sim",
      title: "Receive, crash, redeliver: the visibility timeout",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `class Queue {
  constructor(visibilityTimeout) { this.vt = visibilityTimeout; this.msgs = []; this.seq = 0; }
  send(body) { this.msgs.push({ id: "m" + ++this.seq, body, visibleAt: 0, receives: 0 }); }
  receive(now) {
    const m = this.msgs.find((x) => x.visibleAt <= now);
    if (!m) return null;
    m.visibleAt = now + this.vt;   // hide it for the visibility timeout
    m.receives++;
    return { id: m.id, body: m.body, receives: m.receives };
  }
  delete(id) { this.msgs = this.msgs.filter((m) => m.id !== id); }
}

const q = new Queue(30);
q.send("charge order 42");

const first = q.receive(0);          // worker A takes it... then crashes
console.log("t=0 ", first);
console.log("t=10", q.receive(10));  // still invisible to worker B
const again = q.receive(31);         // timeout expired: redelivered
console.log("t=31", again);
q.delete(again.id);                  // worker B succeeds and deletes
console.log("t=70", q.receive(70));`,
      expectedOutput: `t=0  { id: 'm1', body: 'charge order 42', receives: 1 }
t=10 null
t=31 { id: 'm1', body: 'charge order 42', receives: 2 }
t=70 null`,
      explanation: "Receiving does not remove a message: it only hides it. If the consumer never deletes it, the message reappears and its receive count grows. This is why SQS is at-least-once and why the order may be charged twice unless the consumer is idempotent.",
    },
    {
      id: "dlq-sim",
      title: "Poison messages and maxReceiveCount",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function drain(messages, maxReceiveCount, handler) {
  const queue = messages.map((body) => ({ body, receives: 0 }));
  const done = [], dlq = [];
  while (queue.length) {
    const m = queue.shift();
    if (m.receives >= maxReceiveCount) { dlq.push(m.body); continue; } // redrive policy
    m.receives++;
    try { handler(m.body); done.push(m.body); }
    catch { queue.push(m); }   // not deleted: becomes visible again later
  }
  return { done, dlq };
}

let flaky = 0;
const handler = (body) => {
  if (body === "bad-json") throw new Error("parse error");       // always fails
  if (body === "flaky" && ++flaky < 3) throw new Error("timeout"); // fails twice
};

console.log(drain(["a", "bad-json", "flaky", "b"], 5, handler));`,
      expectedOutput: `{ done: [ 'a', 'b', 'flaky' ], dlq: [ 'bad-json' ] }`,
      explanation: "The transient failure succeeds on its third attempt, while the poison message is moved to the DLQ after 5 receives instead of looping forever. Note how retries change the processing order: standard queues never promise order.",
    },
    {
      id: "backoff-jitter",
      title: "Capped exponential backoff with full jitter",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Deterministic pseudo-random generator so the output is reproducible
function lcg(seed) {
  let s = seed;
  return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
}

function backoff(attempt, baseMs, capMs) {
  return Math.min(capMs, baseMs * 2 ** attempt);
}
function fullJitter(attempt, baseMs, capMs, rand) {
  return Math.floor(rand() * backoff(attempt, baseMs, capMs));
}

const rand = lcg(42);
const plain = [], jittered = [];
for (let attempt = 0; attempt < 7; attempt++) {
  plain.push(backoff(attempt, 100, 5000));
  jittered.push(fullJitter(attempt, 100, 5000, rand));
}
console.log("exponential:", plain);
console.log("all within cap:", jittered.every((d, i) => d >= 0 && d < plain[i]));`,
      expectedOutput: `exponential: [ 100, 200, 400, 800, 1600, 3200, 5000 ]
all within cap: true`,
      explanation: "Without jitter, every client that failed at the same moment retries at exactly 100, 200, 400 ms… and hits the recovering service together (a thundering herd). Full jitter spreads retries uniformly between 0 and the exponential ceiling, which AWS's own analysis shows minimises total work and completion time.",
    },
    {
      id: "partial-batch-idempotent",
      title: "Real-world: Lambda batch handler with idempotency and partial failures",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Simulated idempotency store (in production: DynamoDB PutItem with attribute_not_exists)
const processed = new Set();
function claim(key) {
  if (processed.has(key)) return false;
  processed.add(key);
  return true;
}

const charges = [];
async function handler(event) {
  const batchItemFailures = [];
  for (const record of event.Records) {
    try {
      const { orderId, amount } = JSON.parse(record.body);
      if (!claim(orderId)) continue;                 // duplicate delivery: skip safely
      if (amount <= 0) throw new Error("invalid amount");
      charges.push(orderId + ":" + amount);
    } catch (err) {
      batchItemFailures.push({ itemIdentifier: record.messageId });
    }
  }
  return { batchItemFailures };
}

const event = { Records: [
  { messageId: "1", body: '{"orderId":"o-1","amount":20}' },
  { messageId: "2", body: '{"orderId":"o-2","amount":0}' },
  { messageId: "3", body: "not json" },
  { messageId: "4", body: '{"orderId":"o-1","amount":20}' }, // duplicate
]};

console.log(await handler(event));
console.log(charges);`,
      expectedOutput: `{ batchItemFailures: [ { itemIdentifier: '2' }, { itemIdentifier: '3' } ] }
[ 'o-1:20' ]`,
      explanation: "Only messages 2 and 3 are retried; 1 and 4 are deleted. The duplicate o-1 charge is skipped by the idempotency check. In production the claim must be atomic and persisted (a conditional write), and a permanent failure like `not json` will eventually reach the DLQ via maxReceiveCount. Note a subtle bug to avoid: here o-2 is claimed before it fails, so its retry would be skipped; real implementations record completion *after* success or store an in-progress status with an expiry (as Powertools for AWS Lambda's idempotency utility does).",
    },
  ],

  visualization: {
    id: "sd-message-queue",
    caption: "Watch producers enqueue faster than consumers dequeue: the queue absorbs the burst. Note how a message in flight is hidden from other consumers and only disappears after an explicit acknowledgement (DeleteMessage in SQS).",
  },

  internals: `### Distributed storage, not a single log

A standard queue is spread across many servers. **SendMessage** stores the message redundantly on several servers in multiple AZs before returning. **Short polling** samples a weighted random subset of those servers, which is why it can return nothing even when messages exist and why ordering is best effort. **Long polling** queries all servers and holds the HTTP connection open up to 20 s.

Rare duplicates arise because a delete may not reach every replica (e.g. one server is unavailable during \`DeleteMessage\`), so that copy is delivered again later.

### FIFO internals

FIFO queues store messages in **partitions** chosen by hashing the \`MessageGroupId\`. Within a group, SQS will not hand out the next message while an earlier one is in flight, which is what guarantees order. The deduplication ID is remembered for 5 minutes; a second send with the same ID succeeds but is silently not enqueued. **High-throughput FIFO** spreads groups across more partitions, so throughput scales with the number of distinct groups.

### Lambda event source mapping

The Lambda service runs pollers on your behalf: they long-poll the queue, accumulate a batch until the batch size, the 6 MB payload limit or the batching window is reached, invoke your function synchronously and delete the messages on success. For standard queues pollers scale up when messages are waiting and back off when invocations are throttled; for FIFO queues concurrency is bounded by the number of active message groups.

> [!NOTE]
> Messages larger than the 1 MiB limit use the **claim-check** pattern: store the payload in S3 and send a pointer (the Extended Client Library for Java and Python automates this).`,

  mistakes: [
    {
      title: "Visibility timeout shorter than the processing time",
      explanation: "If processing takes 60 s and the visibility timeout is 30 s, a second consumer receives the same message while the first is still working, doubling side effects. For Lambda consumers set the queue's visibility timeout to at least 6× the function timeout.",
      wrong: { language: "text", code: "Lambda timeout: 120 s\nQueue VisibilityTimeout: 30 s" },
      right: { language: "text", code: "Lambda timeout: 120 s\nQueue VisibilityTimeout: 720 s (6 × 120)" },
    },
    {
      title: "Throwing for one bad record in a Lambda batch",
      explanation: "Without `ReportBatchItemFailures`, one failing message makes the whole batch return to the queue, so nine successful messages are reprocessed (and possibly charged twice). Report per-item failures instead.",
      wrong: { language: "javascript", code: `export const handler = async (event) => {\n  for (const r of event.Records) await process(r); // one throw retries all 10\n};` },
      right: { language: "javascript", code: `export const handler = async (event) => {\n  const batchItemFailures = [];\n  for (const r of event.Records) {\n    try { await process(r); } catch { batchItemFailures.push({ itemIdentifier: r.messageId }); }\n  }\n  return { batchItemFailures };\n};` },
    },
    {
      title: "No DLQ (or no alarm on it)",
      explanation: "Without a redrive policy, a poison message is retried until retention expires (up to 14 days), wasting compute and, in FIFO queues, blocking its whole message group. A DLQ nobody watches just hides the failures: alarm on its depth.",
    },
    {
      title: "Assuming exactly-once delivery from a standard queue",
      explanation: "Standard queues are at-least-once. Non-idempotent consumers that send emails or charge cards will occasionally do it twice. Use a business-key idempotency record, or a FIFO queue plus idempotent processing where it really matters.",
    },
    {
      title: "Using one MessageGroupId for an entire FIFO queue",
      explanation: "A single group serialises all processing: only one message is in flight at a time and throughput collapses. Use the entity whose order matters (order ID, account ID) as the group ID.",
    },
  ],

  bestPractices: [
    "Enable long polling (`ReceiveMessageWaitTimeSeconds = 20`) on every queue.",
    "Attach a DLQ with `maxReceiveCount` 3–10, give it 14-day retention and alarm when it is non-empty.",
    "Make every consumer idempotent with a durable, conditional write keyed by a business identifier.",
    "Use `ReportBatchItemFailures` for Lambda consumers and set the mapping's maximum concurrency to protect downstream databases.",
    "Size the visibility timeout from measured processing time; extend it with `ChangeMessageVisibility` for long jobs.",
    "Use batch APIs (`SendMessageBatch`, `DeleteMessageBatch`) to cut request costs up to 10×.",
    "Encrypt queues (SSE-SQS is on by default; use SSE-KMS for key-level control) and restrict access with queue policies.",
    "Scale ECS/EC2 consumers on backlog per task (`ApproximateNumberOfMessagesVisible` ÷ running tasks).",
  ],

  interview: [
    {
      question: "What is the visibility timeout and what happens if a consumer crashes mid-processing?",
      answer: "When a consumer receives a message, SQS hides it from other consumers for the visibility timeout. If the consumer does not delete it before the timeout expires (for example because it crashed), the message becomes visible again and another consumer receives it, with an incremented receive count. After maxReceiveCount receives it moves to the DLQ if one is configured.",
      level: "beginner",
    },
    {
      question: "Standard or FIFO: how do you choose, and how do you get ordering without killing throughput?",
      answer: "Use standard queues unless the business requires ordering or duplicate suppression; they have practically unlimited throughput. With FIFO, ordering is per MessageGroupId, so choose a group key at the granularity where order matters (e.g. per order or per account). Many distinct groups process in parallel; high-throughput mode partitions by group. Even with FIFO, consumers should be idempotent because dedup only lasts 5 minutes and consumer-side failures can still cause reprocessing.",
      level: "intermediate",
    },
    {
      question: "A Lambda function consuming SQS is overloading the database during spikes. What do you change?",
      answer: "Set maximum concurrency on the event source mapping (or reserved concurrency on the function, though that can cause throttling and extra receives), tune batch size and batching window to amortise connections, use RDS Proxy for connection pooling, and let the queue absorb the burst. Make sure the visibility timeout covers throttling delays and that a DLQ catches persistent failures.",
      level: "advanced",
    },
    {
      question: "Why add jitter to exponential backoff?",
      answer: "Pure exponential backoff keeps clients that failed together synchronised, so they retry in waves that can re-overload the recovering service. Jitter randomises each delay (full jitter picks uniformly between 0 and the exponential ceiling), spreading load and reducing total retries.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "capped-backoff",
      title: "Compute a capped exponential backoff schedule",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `backoffSchedule(maxAttempts, baseMs, capMs)` returning an array with the delay before each retry attempt `0 … maxAttempts - 1`, where delay = `min(capMs, baseMs × 2^attempt)`. Return an empty array when `maxAttempts` is 0.",
      requirements: ["One delay per attempt", "Exponential growth from baseMs", "Never exceed capMs"],
      input: "backoffSchedule(5, 100, 1000)",
      expectedOutput: "[ 100, 200, 400, 800, 1000 ]",
      starter: `function backoffSchedule(maxAttempts, baseMs, capMs) {
  const out = [];
  for (let i = 0; i < maxAttempts; i++) out.push(baseMs * (i + 1));
  return out;
}
`,
      hints: ["The multiplier for attempt n is 2 ** n.", "Wrap the value in Math.min(capMs, …)."],
      tests: [
        { description: "basic schedule with cap", call: "backoffSchedule(5, 100, 1000)", expected: [100, 200, 400, 800, 1000] },
        { description: "no attempts", call: "backoffSchedule(0, 100, 1000)", expected: [] },
        { description: "cap below base", call: "backoffSchedule(3, 500, 300)", expected: [300, 300, 300], hidden: true },
        { description: "large cap", call: "backoffSchedule(4, 50, 100000)", expected: [50, 100, 200, 400] },
      ],
      solution: `function backoffSchedule(maxAttempts, baseMs, capMs) {
  return Array.from({ length: maxAttempts }, (_, attempt) => Math.min(capMs, baseMs * 2 ** attempt));
}`,
      explanation: "The cap bounds the worst-case wait so retries do not stretch into minutes. In production you would add jitter on top (e.g. `Math.random() * delay`) so that many clients spread their retries.",
    },
    {
      kind: "code",
      id: "fifo-dedup",
      title: "Simulate FIFO deduplication and per-group ordering",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `fifoAccept(messages)` where each message is `{ id, groupId, dedupId, t }` (t = send time in seconds, ascending). A message is **dropped** if another *accepted* message with the same `dedupId` was sent less than 300 seconds earlier (`t - previous.t < 300`). Return an object mapping each `groupId` to the array of accepted message `id`s in send order. Groups must appear in order of their first accepted message.",
      requirements: ["Deduplicate within a 300-second window from the accepted message", "Messages outside the window are accepted again", "Group accepted IDs by groupId preserving order"],
      input: `fifoAccept([{ id: "1", groupId: "A", dedupId: "x", t: 0 }, { id: "2", groupId: "A", dedupId: "x", t: 10 }, { id: "3", groupId: "B", dedupId: "y", t: 20 }])`,
      expectedOutput: "{ A: [ '1' ], B: [ '3' ] }",
      starter: `function fifoAccept(messages) {
  const groups = {};
  for (const m of messages) (groups[m.groupId] ||= []).push(m.id);
  return groups;
}
`,
      hints: [
        "Keep a Map from dedupId to the time of the last accepted message with that ID.",
        "Accept when there is no entry or `m.t - last >= 300`; then update the map and push the id into its group.",
      ],
      tests: [
        { description: "duplicate inside window is dropped", call: `fifoAccept([{ id: "1", groupId: "A", dedupId: "x", t: 0 }, { id: "2", groupId: "A", dedupId: "x", t: 10 }, { id: "3", groupId: "B", dedupId: "y", t: 20 }])`, expected: { A: ["1"], B: ["3"] } },
        { description: "same dedupId after 300 s is accepted", call: `fifoAccept([{ id: "1", groupId: "A", dedupId: "x", t: 0 }, { id: "2", groupId: "A", dedupId: "x", t: 300 }])`, expected: { A: ["1", "2"] } },
        { description: "window measured from the accepted message", call: `fifoAccept([{ id: "1", groupId: "A", dedupId: "x", t: 0 }, { id: "2", groupId: "A", dedupId: "x", t: 200 }, { id: "3", groupId: "A", dedupId: "x", t: 350 }])`, expected: { A: ["1", "3"] }, hidden: true },
        { description: "dedup is queue-wide across groups", call: `fifoAccept([{ id: "1", groupId: "A", dedupId: "x", t: 0 }, { id: "2", groupId: "B", dedupId: "x", t: 5 }])`, expected: { A: ["1"] } },
      ],
      solution: `function fifoAccept(messages) {
  const lastAccepted = new Map();
  const groups = {};
  for (const m of messages) {
    const last = lastAccepted.get(m.dedupId);
    if (last !== undefined && m.t - last < 300) continue;
    lastAccepted.set(m.dedupId, m.t);
    (groups[m.groupId] ||= []).push(m.id);
  }
  return groups;
}`,
      explanation: "FIFO queues remember each deduplication ID for 5 minutes after it was accepted; duplicate sends in that window return success but are not enqueued. Ordering is preserved per message group, which is why the result is organised by groupId. (In standard FIFO mode dedup is queue-wide; with high-throughput mode you can scope it per message group.)",
    },
    {
      kind: "self-check",
      id: "order-queue-design",
      title: "Design the queues for an order-processing worker",
      difficulty: "hard",
      language: "json",
      prompt: "An ECS service processes payment events. Processing takes up to 40 s, events for the same order must be processed in order, and failed events must be kept for investigation. Write the queue attributes (JSON) for the main queue and its DLQ, and describe the consumer's idempotency and retry strategy in a few sentences.",
      requirements: ["FIFO main queue and FIFO DLQ", "Visibility timeout sized from processing time", "Redrive policy with a sensible maxReceiveCount", "Long polling", "Idempotency and backoff strategy"],
      hints: ["FIFO queues need the `.fifo` suffix and `FifoQueue: true`; the DLQ must be FIFO too.", "Choose the MessageGroupId at the order level, and think about how long the DLQ must retain messages."],
      checklist: [
        "Both queue names end in `.fifo` and set `FifoQueue` to true",
        "VisibilityTimeout is comfortably above 40 s (e.g. 120–240 s)",
        "RedrivePolicy references the DLQ ARN with maxReceiveCount between 3 and 10",
        "ReceiveMessageWaitTimeSeconds is 20",
        "DLQ MessageRetentionPeriod is 1209600 (14 days)",
        "MessageGroupId is the order ID; consumer uses a conditional write on (orderId, eventType) for idempotency",
        "Downstream calls retry with capped exponential backoff and jitter, and the consumer extends visibility for slow calls",
      ],
      solution: `// payments-dlq.fifo
{ "FifoQueue": "true", "MessageRetentionPeriod": "1209600" }

// payments.fifo
{
  "FifoQueue": "true",
  "ContentBasedDeduplication": "false",
  "VisibilityTimeout": "180",
  "ReceiveMessageWaitTimeSeconds": "20",
  "MessageRetentionPeriod": "345600",
  "RedrivePolicy": "{\\"deadLetterTargetArn\\":\\"arn:aws:sqs:eu-west-1:111122223333:payments-dlq.fifo\\",\\"maxReceiveCount\\":\\"5\\"}"
}

// Producer: MessageGroupId = orderId, MessageDeduplicationId = eventId.
// Consumer: before acting, PutItem {pk: orderId#eventType} with attribute_not_exists(pk);
// on ConditionalCheckFailed, delete the message (already processed). Downstream calls
// use min(5s, 200ms * 2^n) with full jitter, max 4 attempts; if a call runs long,
// ChangeMessageVisibility extends the timeout. Alarm when the DLQ is non-empty and
// redrive with StartMessageMoveTask after fixing the cause.`,
      explanation: "FIFO with an order-level group ID keeps per-order ordering while still processing different orders in parallel. The visibility timeout covers worst-case processing, the DLQ isolates poison messages for 14 days, and idempotent writes cover the duplicates that crashes and redrives inevitably cause.",
    },
  ],

  quiz: [
    {
      id: "q-receive-deletes",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Calling `ReceiveMessage` removes the message from an SQS queue.",
      answer: false,
      explanation: "Receive only hides the message for the visibility timeout. The consumer must call `DeleteMessage` with the receipt handle after processing; otherwise it is redelivered.",
    },
    {
      id: "q-receive-count",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A queue has `maxReceiveCount = 3` and a DLQ. A consumer always throws for message M without deleting it. How many times is M delivered to the consumer before it lands in the DLQ?",
      options: ["1", "2", "3", "4"],
      answer: 2,
      explanation: "The message is received 3 times; when the receive count would exceed maxReceiveCount, SQS moves it to the DLQ instead of delivering it a fourth time.",
    },
    {
      id: "q-lambda-batch",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A Lambda function processes SQS batches of 10. One malformed message makes it throw, and the team notices customers receiving duplicate emails. What is the most likely cause and fix?",
      options: [
        "The queue is FIFO; switch to standard",
        "The whole batch is retried on error; enable ReportBatchItemFailures and return only the failed message IDs",
        "Long polling is disabled; set WaitTimeSeconds to 20",
        "The DLQ is too small; increase its size",
      ],
      answer: 1,
      optionNotes: ["FIFO is not the cause and would not fix whole-batch retries.", null, "Polling mode affects empty receives and cost, not duplicate processing.", "Queues have no size to configure."],
      explanation: "When the function errors, every message in the batch becomes visible again, including the nine that already sent emails. Partial batch responses delete the successes.",
    },
    {
      id: "q-fifo-throughput",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A FIFO queue processes events for 50,000 customers, but throughput is low and only one consumer is ever busy. Which change fixes this while keeping per-customer ordering?",
      options: ["Use the customer ID as MessageGroupId instead of a constant", "Enable content-based deduplication", "Increase the visibility timeout", "Switch to short polling"],
      answer: 0,
      explanation: "With a constant group ID, only one message can be in flight at a time. Per-customer groups allow up to 50,000 groups to be processed in parallel while preserving order within each customer.",
    },
    {
      id: "q-long-poll",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "What is the maximum value (in seconds) of `WaitTimeSeconds` for SQS long polling?",
      accepted: ["20", "20 seconds", "20s"],
      explanation: "Long polling waits up to 20 seconds for a message, reducing empty responses and cost.",
    },
    {
      id: "q-sqs-true",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about SQS are true? (Select all that apply)",
      options: [
        "Standard queues can occasionally deliver a message more than once",
        "A FIFO queue's DLQ must also be a FIFO queue",
        "Message age in a DLQ is measured from when it entered the DLQ",
        "Lambda deletes successfully processed messages for you when using an event source mapping",
      ],
      answers: [0, 1, 3],
      explanation: "Message age is measured from original enqueue time, which is why DLQ retention should be longer than the source queue's.",
    },
  ],

  recap: [
    "SQS decouples producers and consumers; messages wait durably until a consumer deletes them or retention expires.",
    "Receive hides a message for the visibility timeout; no delete means redelivery with a higher receive count.",
    "Standard queues: massive throughput, at-least-once, best-effort order. FIFO: per-group order and 5-minute deduplication.",
    "Redrive policies move poison messages to a DLQ after maxReceiveCount; alarm on DLQ depth and redrive after fixing.",
    "Lambda consumers should report partial batch failures; all consumers should be idempotent and retry with backoff plus jitter.",
  ],

  flashcards: [
    { id: "fc-vt", kind: "definition", front: "Visibility timeout", back: "How long a received message stays hidden from other consumers (default 30 s, max 12 h). Not deleted in time → redelivered." },
    { id: "fc-fifo", kind: "concept", front: "What does a FIFO MessageGroupId control?", back: "Ordering scope: messages in the same group are delivered in order, one in flight at a time; different groups run in parallel." },
    { id: "fc-dlq", kind: "concept", front: "When does SQS move a message to a DLQ?", back: "When its receive count exceeds the source queue's redrive policy maxReceiveCount." },
    { id: "fc-pbr", kind: "syntax", front: "Lambda partial batch response shape", back: "`{ batchItemFailures: [{ itemIdentifier: messageId }] }` with ReportBatchItemFailures enabled on the event source mapping." },
    { id: "fc-jitter", kind: "interview", front: "Full jitter formula", back: "`delay = random(0, min(cap, base × 2^attempt))`: spreads retries to avoid synchronised waves." },
    { id: "fc-vt-mistake", kind: "mistake", front: "Visibility timeout for a Lambda consumer?", back: "At least 6× the function timeout; shorter causes duplicate concurrent processing." },
  ],

  references: [
    { label: "Amazon SQS Developer Guide", url: "https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html" },
    { label: "SQS visibility timeout", url: "https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html" },
    { label: "SQS dead-letter queues", url: "https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html" },
    { label: "Using Lambda with Amazon SQS", url: "https://docs.aws.amazon.com/lambda/latest/dg/with-sqs.html" },
    { label: "Exponential backoff and jitter (AWS Architecture Blog)", url: "https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/" },
  ],
};

export default amazonSqs;
