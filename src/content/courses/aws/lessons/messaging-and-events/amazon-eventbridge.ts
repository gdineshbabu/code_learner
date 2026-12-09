import type { Lesson } from "@/types/content";

const amazonEventBridge: Lesson = {
  slug: "amazon-eventbridge",
  title: "Amazon EventBridge: Event Buses, Rules and Patterns, Scheduler, Pipes, and Choosing a Messaging Service",
  level: "advanced",
  minutes: 45,
  summary: "Route events by content with EventBridge: event buses, the event envelope, event patterns, targets and input transformers, archive and replay, EventBridge Scheduler, Pipes and the schema registry, and how to choose between SQS, SNS, EventBridge and Kinesis.",
  objectives: [
    "Describe the EventBridge event envelope and the default, custom and partner event buses",
    "Write event patterns that match on source, detail-type and nested detail fields",
    "Configure targets with input transformers, retry policies and dead-letter queues",
    "Use archive and replay, EventBridge Scheduler and EventBridge Pipes for the right jobs",
    "Choose between SQS, SNS, EventBridge and Kinesis Data Streams for a given requirement",
  ],
  keyConcepts: ["Event bus", "Event envelope", "Rule", "Event pattern", "Target", "Input transformer", "Archive and replay", "EventBridge Scheduler", "EventBridge Pipes", "Schema registry", "API destination", "Kinesis Data Streams"],

  what: `**Amazon EventBridge** is a serverless **event router**. Producers put **events** (small JSON documents describing something that happened, such as \`OrderPlaced\`) onto an **event bus**. **Rules** on the bus compare each event with an **event pattern**; for every match, EventBridge delivers the event to up to five **targets** (Lambda, SQS, SNS, Step Functions, Kinesis, ECS tasks, API destinations, other event buses and many more).

The EventBridge family also includes **EventBridge Scheduler** (cron, rate and one-time schedules that invoke AWS APIs), **EventBridge Pipes** (point-to-point integrations from a source such as SQS or DynamoDB Streams through filtering and enrichment to a target) and the **Schema Registry** (discovered and published event schemas with code bindings).`,

  why: `SNS routes by attributes on messages that publishers send to a specific topic. EventBridge goes further, which suits event-driven systems with many producers and consumers:

- **Content-based routing:** rules match any field in the event, including nested \`detail\` fields, with prefix, numeric, anything-but, exists, wildcard and CIDR operators.
- **AWS and SaaS events built in:** hundreds of AWS services emit events to the default bus (an EC2 instance stopped, an S3 object created, a CodePipeline failed), and SaaS partners publish to partner buses, all without polling.
- **Decoupled ownership:** producers publish domain events to a bus without knowing consumers; teams add rules in their own accounts.
- **Operational tooling:** archive and replay for recovery and testing, schemas for contracts, and a managed scheduler that replaces "cron servers".`,

  how: `### The event envelope

Every event has the same top-level structure; your payload goes in \`detail\`:

\`\`\`json
{
  "version": "0",
  "id": "6a7e8feb-b491-4cf7-a9f1-bf3703467718",
  "detail-type": "OrderPlaced",
  "source": "com.acme.orders",
  "account": "111122223333",
  "time": "2026-11-20T10:15:00Z",
  "region": "eu-west-1",
  "resources": [],
  "detail": { "orderId": "o-1042", "total": 120, "customer": { "tier": "gold" } }
}
\`\`\`

### Buses

- **Default bus:** one per account and Region; receives AWS service events.
- **Custom buses:** for your application's events (\`PutEvents\`, up to 10 entries and 256 KB per call).
- **Partner buses:** created from SaaS partner event sources.

Buses have resource policies, so other accounts can send events to them; a rule can target a bus in another account or Region.

### Rules, patterns and targets

A rule matches when **every field in the pattern** matches the event. Each pattern value is an **array** of allowed values (OR). Fields not mentioned in the pattern are ignored. Matching events are sent to the rule's targets; delivery is **at least once**, retried with backoff for up to **24 hours and 185 attempts** by default, after which the event goes to the target's **DLQ** (an SQS queue) if configured.`,

  subtopics: [
    {
      title: "Event patterns in depth",
      body: `Patterns mirror the event's shape. Arrays are ORs; nested objects descend into \`detail\`. Content filters cover most routing needs:`,
      code: {
        language: "json",
        filename: "pattern.json",
        code: `{
  "source": ["com.acme.orders"],
  "detail-type": ["OrderPlaced"],
  "detail": {
    "total": [{ "numeric": [">=", 100, "<", 5000] }],
    "country": [{ "anything-but": ["US", "CA"] }],
    "customer": { "tier": ["gold", "platinum"] },
    "couponCode": [{ "exists": false }],
    "sku": [{ "prefix": "BOOK-" }]
  }
}`,
      },
    },
    {
      title: "Targets, input transformation and delivery",
      body: `A rule can have up to 5 targets, each with its own **retry policy** (max event age and attempts), **DLQ** and **input**: the whole event (default), a JSONPath subset (\`InputPath\`), constant JSON (\`Input\`) or an **input transformer**. The transformer extracts values with \`InputPathsMap\` (\`{"id": "$.detail.orderId"}\`) and renders an \`InputTemplate\` (\`"Order <id> was placed"\`). **API destinations** let a rule call any HTTP API with managed authentication (API key, Basic or OAuth client credentials) and a rate limit. Targets need permissions: a resource policy (Lambda, SQS, SNS) or an IAM role EventBridge assumes (Step Functions, Kinesis, ECS, API destinations).`,
    },
    {
      title: "Archive and replay",
      body: `An **archive** stores events from a bus (optionally filtered by a pattern) for a retention period or indefinitely. A **replay** re-sends archived events from a time window back to the bus, where they flow through the rules again (optionally only selected rules). Replayed events carry a \`replay-name\` field, so consumers or patterns can distinguish them. Typical uses: recovering after a consumer bug, back-filling a new consumer and testing. Consumers must be idempotent because replays deliberately create duplicates.`,
    },
    {
      title: "EventBridge Scheduler",
      body: `**EventBridge Scheduler** creates **one-time** (\`at(2026-12-24T18:00:00)\`), **rate** (\`rate(5 minutes)\`) and **cron** schedules with IANA **time zones** and daylight saving handling, an optional **flexible time window** to spread load, retries and a DLQ. It can invoke more than 270 services and thousands of API actions directly (universal targets) and scales to millions of schedules per account, e.g. one schedule per user reminder. It is the recommended replacement for scheduled EventBridge rules.`,
      code: {
        language: "bash",
        code: `aws scheduler create-schedule --name trial-expiry-u-881 \\
  --schedule-expression "at(2026-12-24T09:00:00)" \\
  --schedule-expression-timezone "Europe/Berlin" \\
  --flexible-time-window '{"Mode":"OFF"}' \\
  --action-after-completion DELETE \\
  --target '{"Arn":"arn:aws:sqs:eu-west-1:111122223333:trial-expiry","RoleArn":"arn:aws:iam::111122223333:role/scheduler-to-sqs","Input":"{\\"userId\\":\\"u-881\\"}"}'`,
      },
    },
    {
      title: "EventBridge Pipes and the Schema Registry",
      body: `**Pipes** connect one **source** (SQS, Kinesis, DynamoDB Streams, Amazon MSK, self-managed Kafka, Amazon MQ) to one **target**, with optional **filtering** (event patterns), **enrichment** (Lambda, Step Functions, API Gateway or an API destination) and transformation in between. They replace "glue" Lambda functions that only poll, filter and forward, e.g. DynamoDB Stream → filter \`INSERT\` → enrich → custom event bus.

The **Schema Registry** stores JSON Schema / OpenAPI definitions of events. **Schema discovery** on a bus infers schemas from real traffic, and you can download **code bindings** (TypeScript, Java, Python, Go) so producers and consumers share typed contracts.`,
    },
    {
      title: "Choosing SQS vs SNS vs EventBridge vs Kinesis",
      body: `| Need | Choose |
|---|---|
| Buffer work for one consumer group, retries, DLQ, backpressure | **SQS** |
| Push one message to many subscribers quickly; SMS/email/mobile push; very high fan-out | **SNS** (often with SQS behind it) |
| Route events by content across many producers, consumers, accounts; AWS/SaaS events; replay; schedules | **EventBridge** |
| Ordered, high-throughput streams; multiple consumers re-reading the same data; replay by position for 24 h to 365 days | **Kinesis Data Streams** (or Amazon MSK for Kafka) |

These combine freely: EventBridge rule → SQS queue → Lambda is a very common chain, giving content routing plus buffering.`,
    },
  ],

  syntax: {
    body: "Create a custom bus, a rule with a pattern and a target with a DLQ, then put an event (non-runnable; outputs abbreviated):",
    code: {
      language: "bash",
      code: `aws events create-event-bus --name orders
aws events put-rule --event-bus-name orders --name big-orders-to-fraud \\
  --event-pattern '{"source":["com.acme.orders"],"detail-type":["OrderPlaced"],"detail":{"total":[{"numeric":[">=",1000]}]}}'

aws events put-targets --event-bus-name orders --rule big-orders-to-fraud --targets '[{
  "Id": "fraud-queue",
  "Arn": "arn:aws:sqs:eu-west-1:111122223333:fraud",
  "RetryPolicy": { "MaximumEventAgeInSeconds": 3600, "MaximumRetryAttempts": 10 },
  "DeadLetterConfig": { "Arn": "arn:aws:sqs:eu-west-1:111122223333:fraud-dlq" }
}]'

aws events put-events --entries '[{"EventBusName":"orders","Source":"com.acme.orders",
  "DetailType":"OrderPlaced","Detail":"{\\"orderId\\":\\"o-1042\\",\\"total\\":1500}"}]'
# { "FailedEntryCount": 0, "Entries": [ { "EventId": "11710aed-b79e-4468-a20b-bb3c0c3b4860" } ] }

aws events test-event-pattern --event-pattern file://pattern.json --event file://event.json
# { "Result": true }`,
    },
  },

  examples: [
    {
      id: "eb-pattern-basic",
      title: "Matching an event against a pattern",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function matches(pattern, event) {
  return Object.entries(pattern).every(([key, expected]) => {
    const actual = event?.[key];
    if (Array.isArray(expected)) return expected.includes(actual); // OR of allowed values
    return matches(expected, actual);                              // nested object: descend
  });
}

const pattern = {
  source: ["com.acme.orders"],
  "detail-type": ["OrderPlaced", "OrderUpdated"],
  detail: { customer: { tier: ["gold"] } },
};

const event = (detailType, tier) => ({
  version: "0", source: "com.acme.orders", "detail-type": detailType,
  detail: { orderId: "o-1", customer: { tier } },
});

console.log(matches(pattern, event("OrderPlaced", "gold")));
console.log(matches(pattern, event("OrderUpdated", "gold")));
console.log(matches(pattern, event("OrderPlaced", "silver")));
console.log(matches(pattern, event("OrderShipped", "gold")));`,
      expectedOutput: `true
true
false
false`,
      explanation: "Only fields named in the pattern are checked; everything else in the event (id, time, orderId) is ignored. Each array lists acceptable values. Real EventBridge also matches when the event field is itself an array that shares a value with the pattern array.",
    },
    {
      id: "eb-input-transformer",
      title: "Input transformer: reshaping the event for a target",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function getPath(obj, path) {
  // supports simple JSONPath like $.detail.customer.email
  return path.replace(/^\\$\\.?/, "").split(".").filter(Boolean).reduce((o, k) => o?.[k], obj);
}

function transform(event, inputPathsMap, inputTemplate) {
  const values = Object.fromEntries(
    Object.entries(inputPathsMap).map(([name, path]) => [name, getPath(event, path)]),
  );
  return inputTemplate.replace(/<([A-Za-z0-9_]+)>/g, (_, name) => String(values[name] ?? ""));
}

const event = {
  "detail-type": "OrderPlaced",
  time: "2026-11-20T10:15:00Z",
  detail: { orderId: "o-1042", total: 120, customer: { email: "ada@example.com" } },
};

const output = transform(
  event,
  { id: "$.detail.orderId", total: "$.detail.total", to: "$.detail.customer.email", at: "$.time" },
  '{"to":"<to>","subject":"Order <id> confirmed","body":"Total: <total> EUR at <at>"}',
);
console.log(output);
console.log(JSON.parse(output).subject);`,
      expectedOutput: `{"to":"ada@example.com","subject":"Order o-1042 confirmed","body":"Total: 120 EUR at 2026-11-20T10:15:00Z"}
Order o-1042 confirmed`,
      explanation: "The target (for example an email-sending queue or an API destination) receives exactly the shape it expects, so no adapter Lambda is needed. In the real service, placeholders inside JSON string templates are inserted as JSON-escaped values; this simulation only handles simple strings and numbers.",
    },
    {
      id: "eb-archive-replay",
      title: "Archive and replay a time window",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const archive = [
  { id: "e1", time: "2026-11-20T09:58:00Z", "detail-type": "OrderPlaced", detail: { orderId: "o-1" } },
  { id: "e2", time: "2026-11-20T10:05:00Z", "detail-type": "OrderPlaced", detail: { orderId: "o-2" } },
  { id: "e3", time: "2026-11-20T10:20:00Z", "detail-type": "OrderShipped", detail: { orderId: "o-1" } },
  { id: "e4", time: "2026-11-20T10:40:00Z", "detail-type": "OrderPlaced", detail: { orderId: "o-3" } },
  { id: "e5", time: "2026-11-20T11:10:00Z", "detail-type": "OrderPlaced", detail: { orderId: "o-4" } },
];

// The billing consumer had a bug between 10:00 and 11:00 and must reprocess that window
function replay(events, { name, start, end }) {
  return events
    .filter((e) => e.time >= start && e.time < end)  // ISO strings compare chronologically
    .map((e) => ({ ...e, "replay-name": name }));
}

const alreadyBilled = new Set(["o-2"]);               // idempotency store
const billingRule = (e) => e["detail-type"] === "OrderPlaced";

const replayed = replay(archive, { name: "fix-billing-2026-11-20", start: "2026-11-20T10:00:00Z", end: "2026-11-20T11:00:00Z" });
for (const e of replayed.filter(billingRule)) {
  const action = alreadyBilled.has(e.detail.orderId) ? "skip (already billed)" : "bill";
  alreadyBilled.add(e.detail.orderId);
  console.log(e.id, e.detail.orderId, action, "|", e["replay-name"]);
}`,
      expectedOutput: `e2 o-2 skip (already billed) | fix-billing-2026-11-20
e4 o-3 bill | fix-billing-2026-11-20`,
      explanation: "Replay re-sends archived events from the window to the bus; they flow through the rules again and carry `replay-name`. Because some events in the window were processed successfully before the bug, the consumer's idempotency check is what makes replay safe.",
    },
    {
      id: "eb-choose-service",
      title: "Real-world: choosing the messaging service",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function chooseService(req) {
  if (req.replayByPosition || (req.ordered && req.throughputMBps > 50)) return "Kinesis Data Streams";
  if (req.contentRouting || req.awsServiceEvents || req.saasEvents || req.crossAccount) return "EventBridge";
  if (req.consumers > 1 || req.mobileOrSms) return req.consumers > 1 && req.buffered ? "SNS + SQS per consumer" : "SNS";
  return "SQS";
}

const cases = {
  "resize uploaded images (one worker pool)": { consumers: 1 },
  "OrderPlaced to billing, stock and email": { consumers: 3, buffered: true },
  "react to EC2 state changes and GuardDuty findings": { awsServiceEvents: true, consumers: 2 },
  "route events by customer tier and country": { contentRouting: true, consumers: 4 },
  "clickstream at 80 MB/s, re-read by 3 analytics apps": { ordered: true, throughputMBps: 80, replayByPosition: true, consumers: 3 },
  "send SMS one-time passwords": { mobileOrSms: true, consumers: 1 },
};

for (const [name, req] of Object.entries(cases)) console.log(chooseService(req).padEnd(24), "<-", name);`,
      expectedOutput: `SQS                      <- resize uploaded images (one worker pool)
SNS + SQS per consumer   <- OrderPlaced to billing, stock and email
EventBridge              <- react to EC2 state changes and GuardDuty findings
EventBridge              <- route events by customer tier and country
Kinesis Data Streams     <- clickstream at 80 MB/s, re-read by 3 analytics apps
SNS                      <- send SMS one-time passwords`,
      explanation: "A decision helper like this encodes the table in the lesson. Real decisions also weigh latency, cost per million events, payload size and team familiarity, and the services are often chained (EventBridge → SQS → Lambda).",
    },
  ],

  visualization: {
    id: "aws-serverless",
    caption: "Trace an event from a producer onto an event bus: rules evaluate it in parallel and deliver it to queues, functions and workflows. Note that the producer never knows which targets exist.",
  },

  internals: `### Matching at scale

EventBridge compiles all rules on a bus into a matching structure (the open-source **event-ruler** library, on which EventBridge's matching is based, turns patterns into a finite-state machine). Each incoming event is matched against all rules in time roughly proportional to the event's size rather than the number of rules, which is how a bus can hold hundreds of rules (300 by default per bus, adjustable) without slowing down.

### Delivery

\`PutEvents\` returns once the events are durably stored. Delivery to targets is asynchronous and **at least once**; ordering is not guaranteed. On throttling or 5xx-style errors EventBridge retries with exponential backoff and jitter until the target's max event age or retry count is reached. Some errors (missing permissions, a deleted target) are not retried; they go straight to the DLQ if one is configured. Watch the \`FailedInvocations\`, \`InvocationsSentToDlq\` and \`ThrottledRules\` metrics.

### PutEvents partial failures

\`PutEvents\` can partially fail: the response's \`FailedEntryCount\` and per-entry \`ErrorCode\` tell you which entries were rejected (for example due to throttling). Producers must check them and retry only the failed entries, a classic mistake when the HTTP call itself returns 200.

> [!INFO]
> AWS service events on the default bus are free; custom, partner and cross-account events are billed per million events (each 64 KB chunk counts as one event). Scheduler, Pipes and archive/replay are priced separately.`,

  mistakes: [
    {
      title: "Ignoring partial failures from PutEvents",
      explanation: "PutEvents returns 200 even if some entries failed. Check `FailedEntryCount` and retry only the failed entries with backoff.",
      wrong: { language: "javascript", code: `await client.send(new PutEventsCommand({ Entries: entries })); // assumes all succeeded` },
      right: { language: "javascript", code: `const res = await client.send(new PutEventsCommand({ Entries: entries }));\nif (res.FailedEntryCount) {\n  const failed = entries.filter((_, i) => res.Entries[i].ErrorCode);\n  await retryWithBackoff(failed);\n}` },
    },
    {
      title: "Writing patterns with scalar values instead of arrays",
      explanation: "Every leaf value in an event pattern must be an array. `\"source\": \"com.acme.orders\"` is invalid; use `\"source\": [\"com.acme.orders\"]`.",
      wrong: { language: "json", code: `{ "source": "com.acme.orders", "detail": { "total": { "numeric": [">", 100] } } }` },
      right: { language: "json", code: `{ "source": ["com.acme.orders"], "detail": { "total": [{ "numeric": [">", 100] }] } }` },
    },
    {
      title: "Infinite loops: a rule's target emits an event that matches the same rule",
      explanation: "For example, a rule on S3 `Object Created` triggers a Lambda that writes a new object to the same bucket. Scope the pattern (prefix filters, a different bucket or a distinguishing source/detail-type) and alarm on unexpected invocation spikes.",
    },
    {
      title: "Using a scheduled rule or a cron EC2 instance for per-user timers",
      explanation: "Scheduled rules count against the 300-rule quota and have no time zones or one-time schedules. EventBridge Scheduler supports millions of one-time schedules with time zones, retries, DLQs and auto-deletion after completion.",
    },
    {
      title: "Treating EventBridge as an ordered stream",
      explanation: "Events are not delivered in order and may be duplicated. If consumers need ordering or position-based replay, use Kinesis Data Streams or route to an SQS FIFO queue keyed by entity.",
    },
  ],

  bestPractices: [
    "Use custom buses per domain (orders, payments) and name sources with reverse-DNS (`com.acme.orders`).",
    "Design events as versioned, documented contracts; publish schemas to the registry and use code bindings.",
    "Configure a retry policy and an SQS DLQ on every target; alarm on `FailedInvocations` and DLQ depth.",
    "Put an SQS queue between a rule and consumers that need buffering or controlled concurrency.",
    "Check `FailedEntryCount` on every `PutEvents` call and retry failed entries.",
    "Archive important buses so you can replay after incidents; make consumers idempotent.",
    "Use EventBridge Scheduler for timers and cron jobs, and Pipes instead of glue Lambdas for source → target integrations.",
    "Test patterns with `TestEventPattern` (or the sandbox in the console) in CI before deploying rules.",
  ],

  interview: [
    {
      question: "When would you choose EventBridge over SNS?",
      answer: "When routing depends on event content (including nested fields), when consuming AWS service or SaaS events, when many producers and consumers across accounts share a bus, or when you need schema registry, archive/replay or input transformation. SNS is better for very high fan-out with low latency, mobile push/SMS/email, and FIFO pub/sub to SQS queues.",
      level: "intermediate",
    },
    {
      question: "What delivery guarantees does EventBridge provide, and how do you handle failures?",
      answer: "At-least-once delivery with no ordering guarantee. Targets are retried with exponential backoff for up to 24 hours and 185 attempts by default (configurable via the retry policy). After that, or on non-retryable errors, events go to the target's SQS DLQ if configured. Producers must handle PutEvents partial failures, and consumers must be idempotent.",
      level: "intermediate",
    },
    {
      question: "How would you implement a reminder sent exactly 7 days after each user's trial starts, for millions of users?",
      answer: "Create a one-time EventBridge Scheduler schedule per user (`at(...)` with the user's time zone, `ActionAfterCompletion: DELETE`) targeting an SQS queue or Lambda, with a retry policy and DLQ. This avoids polling a database with a cron job, scales to millions of schedules and keeps each timer independent. The consumer should be idempotent and re-check the user's state before sending.",
      level: "advanced",
    },
    {
      question: "What are EventBridge Pipes for?",
      answer: "Point-to-point integrations: a pipe polls a source such as SQS, Kinesis, DynamoDB Streams or Kafka, filters events with event patterns, optionally enriches them (Lambda, Step Functions, API Gateway, API destination), transforms the input and sends it to a target. It replaces custom glue code and is billed per request after filtering.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "event-pattern-matcher",
      title: "Implement an EventBridge pattern matcher",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `matchesPattern(pattern, event)`. A pattern is an object whose values are either nested objects (descend into the event) or **arrays** of allowed values. An array element can be a literal (string, number, boolean) or an operator object: `{ prefix: s }`, `{ numeric: [op, n] }` (single comparison with op `>`, `>=`, `<`, `<=`, `=`), `{ \"anything-but\": [values] }` or `{ exists: boolean }`. If the event field is itself an array, the field matches when **any** of its elements matches. A field missing from the event only matches `{ exists: false }`. Fields not in the pattern are ignored.",
      requirements: ["Recursive matching of nested objects", "Literal and operator matching with OR semantics", "Array-valued event fields match if any element matches", "exists:false matches missing fields"],
      input: `matchesPattern({ source: ["shop"], detail: { total: [{ numeric: [">", 50] }] } }, { source: "shop", detail: { total: 99 } })`,
      expectedOutput: "true",
      starter: `function matchesPattern(pattern, event) {
  return Object.keys(pattern).every((k) => JSON.stringify(pattern[k]) === JSON.stringify(event[k]));
}
`,
      hints: [
        "If the pattern value is an array, it is a leaf: test the event value against each rule with `some`. Otherwise recurse with the nested event object (which may be undefined).",
        "Write `ruleMatches(rule, value)` for a single (non-array) value, then for array-valued fields check `values.some(v => ruleMatches(rule, v))`. Handle `exists` before anything else.",
      ],
      tests: [
        { description: "nested numeric", call: `matchesPattern({ source: ["shop"], detail: { total: [{ numeric: [">", 50] }] } }, { source: "shop", detail: { total: 99 } })`, expected: true },
        { description: "wrong source", call: `matchesPattern({ source: ["shop"] }, { source: "billing" })`, expected: false },
        { description: "OR of literals", call: `matchesPattern({ "detail-type": ["A", "B"] }, { "detail-type": "B" })`, expected: true },
        { description: "prefix", call: `matchesPattern({ detail: { sku: [{ prefix: "BOOK-" }] } }, { detail: { sku: "BOOK-42" } })`, expected: true },
        { description: "anything-but", call: `matchesPattern({ detail: { country: [{ "anything-but": ["US"] }] } }, { detail: { country: "US" } })`, expected: false },
        { description: "array field matches any element", call: `matchesPattern({ resources: ["arn:b"] }, { resources: ["arn:a", "arn:b"] })`, expected: true },
        { description: "exists false on missing nested object", call: `matchesPattern({ detail: { coupon: [{ exists: false }] } }, { source: "shop" })`, expected: true, hidden: true },
        { description: "missing field fails literal", call: `matchesPattern({ detail: { tier: ["gold"] } }, { detail: {} })`, expected: false, hidden: true },
        { description: "exists true", call: `matchesPattern({ detail: { coupon: [{ exists: true }] } }, { detail: { coupon: "X1" } })`, expected: true, hidden: true },
      ],
      solution: `function ruleMatches(rule, value) {
  if (rule === null || typeof rule !== "object") return value === rule;
  if ("prefix" in rule) return typeof value === "string" && value.startsWith(rule.prefix);
  if ("anything-but" in rule) return !rule["anything-but"].includes(value);
  if ("numeric" in rule) {
    if (typeof value !== "number") return false;
    const [op, n] = rule.numeric;
    return { ">": value > n, ">=": value >= n, "<": value < n, "<=": value <= n, "=": value === n }[op] ?? false;
  }
  return false;
}

function leafMatches(rules, value) {
  return rules.some((rule) => {
    if (rule !== null && typeof rule === "object" && "exists" in rule) return rule.exists === (value !== undefined);
    if (value === undefined) return false;
    const values = Array.isArray(value) ? value : [value];
    return values.some((v) => ruleMatches(rule, v));
  });
}

function matchesPattern(pattern, event) {
  return Object.entries(pattern).every(([key, expected]) => {
    const value = event === null || typeof event !== "object" ? undefined : event[key];
    if (Array.isArray(expected)) return leafMatches(expected, value);
    return matchesPattern(expected, value);
  });
}`,
      explanation: "This reproduces EventBridge's core semantics: all pattern fields must match (AND), each leaf array is an OR of rules, array-valued event fields match if any element matches, and missing fields only satisfy `exists: false`. The real service adds suffix, wildcard, CIDR, equals-ignore-case, numeric ranges and `$or`.",
    },
    {
      kind: "code",
      id: "putevents-retry",
      title: "Retry only the failed PutEvents entries",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `async function putAllEvents(entries, putEvents, maxAttempts)` where `putEvents(batch)` is an async function returning `{ FailedEntryCount, Entries }` and `Entries[i]` has an `ErrorCode` if `batch[i]` failed. Call `putEvents` with the remaining entries until none fail or `maxAttempts` calls have been made. Return `{ attempts, failed }` where `failed` is the array of entries still failing (in original order). Do not resend entries that succeeded.",
      requirements: ["Send all entries on the first attempt", "Resend only entries whose result has an ErrorCode", "Stop when nothing fails or after maxAttempts calls"],
      input: "A fake putEvents that throttles entry 'b' once",
      expectedOutput: "{ attempts: 2, failed: [] }",
      starter: `async function putAllEvents(entries, putEvents, maxAttempts) {
  const res = await putEvents(entries);
  return { attempts: 1, failed: [] };
}
`,
      hints: [
        "Keep a `pending` array; each loop iteration calls `putEvents(pending)` and filters `pending` by index using `res.Entries[i].ErrorCode`.",
        "Count attempts and break when `pending.length === 0` or `attempts === maxAttempts`. (In production, sleep with backoff and jitter between attempts.)",
      ],
      tests: [
        {
          description: "one throttled entry succeeds on retry",
          call: `(async () => { const seen = {}; const fake = async (batch) => { const Entries = batch.map((e) => { seen[e] = (seen[e] || 0) + 1; return e === "b" && seen[e] === 1 ? { ErrorCode: "ThrottlingException" } : { EventId: e }; }); return { FailedEntryCount: Entries.filter((x) => x.ErrorCode).length, Entries }; }; return await putAllEvents(["a", "b", "c"], fake, 3); })()`,
          expected: { attempts: 2, failed: [] },
        },
        {
          description: "permanently failing entry is returned after max attempts",
          call: `(async () => { const fake = async (batch) => { const Entries = batch.map((e) => (e === "bad" ? { ErrorCode: "InternalFailure" } : { EventId: e })); return { FailedEntryCount: Entries.filter((x) => x.ErrorCode).length, Entries }; }; return await putAllEvents(["x", "bad", "y"], fake, 3); })()`,
          expected: { attempts: 3, failed: ["bad"] },
        },
        {
          description: "successful entries are never resent",
          call: `(async () => { const calls = []; const fake = async (batch) => { calls.push(batch.length); const Entries = batch.map((e) => (e === "z" && calls.length < 3 ? { ErrorCode: "ThrottlingException" } : { EventId: e })); return { FailedEntryCount: Entries.filter((x) => x.ErrorCode).length, Entries }; }; await putAllEvents(["w", "z"], fake, 5); return calls; })()`,
          expected: [2, 1, 1],
          hidden: true,
        },
        {
          description: "all succeed first time",
          call: `(async () => putAllEvents(["a"], async (b) => ({ FailedEntryCount: 0, Entries: b.map((e) => ({ EventId: e })) }), 3))()`,
          expected: { attempts: 1, failed: [] },
        },
      ],
      solution: `async function putAllEvents(entries, putEvents, maxAttempts) {
  let pending = [...entries];
  let attempts = 0;
  while (pending.length > 0 && attempts < maxAttempts) {
    attempts++;
    const res = await putEvents(pending);
    pending = pending.filter((_, i) => res.Entries[i] && res.Entries[i].ErrorCode);
    // production: await sleep(fullJitter(attempts)) before the next attempt
  }
  return { attempts, failed: pending };
}`,
      explanation: "PutEvents is not all-or-nothing: entries are accepted or rejected individually and the response entries line up by index with the request. Retrying only the failures avoids duplicating events that were already accepted (duplicates would still be possible from network timeouts, which is why consumers stay idempotent).",
    },
    {
      kind: "self-check",
      id: "eventbridge-design",
      title: "Design an EventBridge rule, target and schedule",
      difficulty: "medium",
      language: "json",
      prompt: "For a custom bus `orders`, write (as JSON) (1) an event pattern that matches `OrderPlaced` events from `com.acme.orders` where `detail.total` is at least 1000 and `detail.country` is not `US`; (2) a target definition sending the event to an SQS queue `fraud` with an input transformer producing `{\"orderId\": ..., \"total\": ...}`, a retry policy of max 1 hour and a DLQ; (3) a Scheduler schedule that every weekday at 08:00 Europe/Berlin sends `{\"report\":\"fraud-daily\"}` to a Lambda function.",
      requirements: ["Valid event pattern with arrays at every leaf", "Target with InputTransformer, RetryPolicy and DeadLetterConfig", "Scheduler cron expression with timezone"],
      hints: ["Numeric and anything-but filters both live inside arrays under `detail`.", "Scheduler cron has six fields: minutes hours day-of-month month day-of-week year, and needs `?` in one day field."],
      checklist: [
        "Pattern has `source`, `detail-type` and a `detail` object with `total` numeric >= 1000 and `country` anything-but US, all as arrays",
        "Target has an Arn for the fraud queue and an InputTransformer with InputPathsMap and InputTemplate",
        "RetryPolicy MaximumEventAgeInSeconds is 3600",
        "DeadLetterConfig points to an SQS queue ARN",
        "Schedule uses `cron(0 8 ? * MON-FRI *)` with ScheduleExpressionTimezone Europe/Berlin and a RoleArn on the target",
      ],
      solution: `// 1. Event pattern
{
  "source": ["com.acme.orders"],
  "detail-type": ["OrderPlaced"],
  "detail": {
    "total": [{ "numeric": [">=", 1000] }],
    "country": [{ "anything-but": ["US"] }]
  }
}

// 2. Target
{
  "Id": "fraud-queue",
  "Arn": "arn:aws:sqs:eu-west-1:111122223333:fraud",
  "InputTransformer": {
    "InputPathsMap": { "id": "$.detail.orderId", "total": "$.detail.total" },
    "InputTemplate": "{\\"orderId\\": <id>, \\"total\\": <total>}"
  },
  "RetryPolicy": { "MaximumEventAgeInSeconds": 3600, "MaximumRetryAttempts": 20 },
  "DeadLetterConfig": { "Arn": "arn:aws:sqs:eu-west-1:111122223333:fraud-dlq" }
}

// 3. EventBridge Scheduler schedule
{
  "Name": "fraud-daily-report",
  "ScheduleExpression": "cron(0 8 ? * MON-FRI *)",
  "ScheduleExpressionTimezone": "Europe/Berlin",
  "FlexibleTimeWindow": { "Mode": "OFF" },
  "Target": {
    "Arn": "arn:aws:lambda:eu-west-1:111122223333:function:fraud-report",
    "RoleArn": "arn:aws:iam::111122223333:role/scheduler-invoke-fraud-report",
    "Input": "{\\"report\\":\\"fraud-daily\\"}",
    "RetryPolicy": { "MaximumEventAgeInSeconds": 3600, "MaximumRetryAttempts": 3 }
  }
}`,
      explanation: "In input templates, placeholders for string values inside a JSON template are inserted as JSON values (quoted strings), so `<id>` is written without surrounding quotes. The queue also needs a resource policy allowing `events.amazonaws.com` with `aws:SourceArn` of the rule. Scheduler uses its own execution role and handles daylight saving time for the given time zone.",
    },
  ],

  quiz: [
    {
      id: "q-eb-default-bus",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Where do AWS services such as EC2 and S3 (with EventBridge notifications enabled) send their events?",
      options: ["A custom event bus you create", "The default event bus of the account and Region", "A partner event bus", "An SNS topic named aws-events"],
      answer: 1,
      explanation: "AWS service events arrive on the default bus. You can forward them to custom buses or other accounts with rules.",
    },
    {
      id: "q-eb-pattern-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why is this event pattern rejected?",
      code: { language: "json", code: `{ "source": ["com.acme.orders"], "detail": { "status": "PAID" } }` },
      options: ["`detail` cannot be filtered", "Leaf values must be arrays: use `\"status\": [\"PAID\"]`", "`source` must not be an array", "Patterns must include `detail-type`"],
      answer: 1,
      explanation: "Every leaf in an event pattern is an array of match values or operator objects.",
    },
    {
      id: "q-eb-match-output",
      format: "boolean",
      category: "output",
      difficulty: "medium",
      prompt: "The pattern `{ \"detail\": { \"tags\": [\"urgent\"] } }` matches an event whose `detail.tags` is `[\"billing\", \"urgent\"]`.",
      answer: true,
      explanation: "When the event field is an array, the pattern matches if any element is one of the pattern's values.",
    },
    {
      id: "q-eb-choose",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "Three analytics applications must each read the same ordered stream of 60 MB/s clickstream data and be able to re-read the last 3 days after a bug. Which service fits best?",
      options: ["SQS standard queue", "SNS standard topic", "EventBridge custom bus with an archive", "Kinesis Data Streams with extended retention"],
      answer: 3,
      optionNotes: ["Each message is consumed by one consumer and deleted; no re-reading.", "Push-only, no retention for re-reading.", "Archive/replay exists but EventBridge is not ordered or designed for sustained high-throughput streaming.", null],
      explanation: "Kinesis keeps an ordered, replayable log per shard that multiple consumers read independently by position, with retention from 24 hours up to 365 days.",
    },
    {
      id: "q-eb-scheduler",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which features does EventBridge Scheduler offer? (Select all that apply)",
      options: ["One-time schedules with `at()`", "Time zones with daylight saving handling", "Ordered delivery per message group", "Flexible time windows to spread invocations"],
      answers: [0, 1, 3],
      explanation: "Message groups are an SQS/SNS FIFO concept. Scheduler supports one-time, rate and cron schedules, time zones, flexible windows, retries and DLQs.",
    },
    {
      id: "q-eb-putevents",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which field of the `PutEvents` response tells you how many entries were rejected?",
      accepted: ["FailedEntryCount"],
      explanation: "`FailedEntryCount` plus per-entry `ErrorCode` values identify the entries to retry.",
    },
  ],

  recap: [
    "EventBridge routes JSON events from buses (default, custom, partner) to up to 5 targets per rule by matching event patterns.",
    "Patterns mirror the event shape; leaves are arrays (OR) with operators like prefix, numeric, anything-but and exists.",
    "Delivery is at least once and unordered; configure retry policies and DLQs, and handle PutEvents partial failures.",
    "Archive and replay, input transformers, Scheduler, Pipes and the Schema Registry cover recovery, shaping, timers, integration and contracts.",
    "SQS buffers, SNS fans out, EventBridge routes by content, Kinesis streams ordered replayable data.",
  ],

  flashcards: [
    { id: "fc-envelope", kind: "definition", front: "Key fields of an EventBridge event", back: "`source`, `detail-type`, `detail` (payload), plus `id`, `time`, `account`, `region`, `resources`, `version`." },
    { id: "fc-pattern", kind: "syntax", front: "How are values written in an event pattern?", back: "Always as arrays: `\"source\": [\"com.acme.orders\"]`; arrays are ORs, separate fields are ANDed." },
    { id: "fc-retry", kind: "concept", front: "EventBridge default target retry policy", back: "Exponential backoff for up to 24 hours and 185 attempts; then DLQ (if set) or drop." },
    { id: "fc-scheduler", kind: "concept", front: "EventBridge Scheduler vs scheduled rules", back: "Scheduler: one-time/rate/cron, time zones, millions of schedules, universal targets, retries and DLQs. Preferred for new work." },
    { id: "fc-pipes", kind: "definition", front: "EventBridge Pipes", back: "Point-to-point: source (SQS, Kinesis, DynamoDB Streams, Kafka, MQ) → filter → enrich → target, without glue code." },
    { id: "fc-choose", kind: "interview", front: "SQS vs SNS vs EventBridge vs Kinesis in one line each", back: "SQS: buffer for workers. SNS: push fan-out. EventBridge: content routing, AWS/SaaS events. Kinesis: ordered, replayable streams." },
  ],

  references: [
    { label: "Amazon EventBridge User Guide", url: "https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-what-is.html" },
    { label: "EventBridge event patterns", url: "https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-event-patterns.html" },
    { label: "Archiving and replaying events", url: "https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-archive.html" },
    { label: "EventBridge Scheduler User Guide", url: "https://docs.aws.amazon.com/scheduler/latest/UserGuide/what-is-scheduler.html" },
    { label: "EventBridge Pipes", url: "https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-pipes.html" },
    { label: "Amazon Kinesis Data Streams", url: "https://docs.aws.amazon.com/streams/latest/dev/introduction.html" },
  ],
};

export default amazonEventBridge;
