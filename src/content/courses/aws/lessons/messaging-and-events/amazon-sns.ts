import type { Lesson } from "@/types/content";

const amazonSns: Lesson = {
  slug: "amazon-sns",
  title: "Amazon SNS: Pub/Sub Topics, Fan-Out, Filter Policies and Delivery Retries",
  level: "intermediate",
  minutes: 35,
  summary: "Broadcast messages with SNS: topics and subscriptions, the SNS → SQS fan-out pattern, message attributes and subscription filter policies, FIFO topics, delivery retry policies and subscription dead-letter queues.",
  objectives: [
    "Explain how SNS topics push one published message to many subscribers",
    "Build the SNS → SQS fan-out pattern and explain why queues sit behind the topic",
    "Write subscription filter policies on message attributes or message bodies",
    "Describe delivery retries for AWS-managed and HTTP endpoints, and attach subscription DLQs",
    "Decide when to use SNS FIFO topics",
  ],
  keyConcepts: ["Topic", "Subscription", "Fan-out", "Message attributes", "Filter policy", "Raw message delivery", "Delivery policy", "Subscription DLQ", "FIFO topic", "Topic policy"],

  what: `**Amazon Simple Notification Service (SNS)** is a managed **publish/subscribe** service. A publisher sends a message to a **topic**; SNS immediately **pushes** a copy to every **subscription** on that topic. Subscription protocols include **Amazon SQS**, **AWS Lambda**, **HTTP/HTTPS** endpoints, **Amazon Data Firehose**, **email**, **SMS** and **mobile push**.

Unlike SQS, SNS does not store messages for consumers to pull: it delivers (and retries) immediately, then forgets the message. Each subscription can carry a **filter policy** so a subscriber receives only the messages it cares about.`,

  why: `When one event matters to several systems (an order is placed → bill the card, reserve stock, send a confirmation, update analytics), the producer should not call each one, nor know they exist. SNS lets the producer publish **once** while any number of independent consumers subscribe, so:

- New consumers are added without changing or redeploying the producer.
- Each consumer fails, retries and scales independently (especially when each has its own SQS queue).
- Filter policies route only relevant events to each consumer, reducing wasted invocations.
- Alerts (for example CloudWatch alarms) can reach email, SMS, chat webhooks and Lambda from one place.`,

  how: `### Publish and push

1. A publisher calls **Publish** with a message body (up to 256 KiB) and optional **message attributes** (typed key/value metadata such as \`eventType=OrderPlaced\`).
2. SNS stores the message durably across multiple AZs, then evaluates every subscription's filter policy.
3. For each matching subscription it pushes the message using that protocol: \`SendMessage\` into an SQS queue, an asynchronous Lambda invocation, an HTTP POST, and so on.
4. Failed deliveries are retried according to the endpoint's **delivery policy**; when retries are exhausted, the message goes to the subscription's **dead-letter queue** if one is set, otherwise it is discarded.

### Envelope vs raw delivery

By default SNS wraps the message in a JSON envelope (\`Type\`, \`MessageId\`, \`TopicArn\`, \`Message\`, \`MessageAttributes\`, \`Signature\`…). For SQS, HTTP and Firehose subscriptions you can enable **raw message delivery** so the subscriber receives just the original body (attributes become SQS message attributes).

### Access control

The **topic policy** (resource-based) decides who may publish or subscribe; for SNS → SQS the **queue policy** must allow \`sns.amazonaws.com\` to \`sqs:SendMessage\`, scoped with \`aws:SourceArn\` to the topic. Encrypted topics and queues using KMS customer managed keys must also let SNS use the key.`,

  subtopics: [
    {
      title: "The fan-out pattern: SNS → multiple SQS queues",
      body: `The most common SNS architecture subscribes **one SQS queue per consumer** to a topic. Each consumer gets its own durable buffer, its own retry/DLQ settings and its own scaling: if the email service is down for an hour, its queue fills up while billing continues unaffected. Delivering directly to Lambda or HTTP gives each consumer only SNS's push retries, with no backlog you can inspect or replay.

Delivery from SNS to SQS and Lambda within AWS has no SNS delivery charge (you pay for the publish and the downstream service), which makes fan-out cheap.`,
    },
    {
      title: "Message attributes and subscription filter policies",
      body: `A filter policy is JSON attached to a subscription. By default it matches **message attributes** (\`FilterPolicyScope: MessageAttributes\`); set \`FilterPolicyScope: MessageBody\` to match fields in a JSON body. Within the policy, keys are **AND**ed and values in an array are **OR**ed. Operators include exact strings and numbers, \`prefix\`, \`suffix\`, \`anything-but\`, \`numeric\` ranges, \`exists\`, \`equals-ignore-case\` and \`$or\`. Policies are limited to 5 keys and 150 total value combinations.`,
      code: {
        language: "json",
        filename: "filter-policy.json",
        code: `{
  "eventType": ["OrderPlaced", "OrderCancelled"],
  "country": [{ "anything-but": ["US"] }],
  "total": [{ "numeric": [">=", 100] }],
  "coupon": [{ "exists": false }]
}`,
      },
    },
    {
      title: "Delivery retries and subscription DLQs",
      body: `SNS retries in phases (immediate retries, a pre-backoff phase, a backoff phase and a post-backoff phase). For **AWS-managed endpoints** (SQS, Lambda, Firehose) the policy is fixed and very persistent: up to **100,015 attempts over 23 days**. For **HTTP/S** endpoints the default policy is only **3 retries**, which you can customise (up to 50 attempts over about an hour, with linear, arithmetic, geometric or exponential backoff and a throttle on deliveries per second).

Messages that still fail are dropped unless the subscription has a **redrive policy** pointing to an SQS dead-letter queue. Client errors such as a deleted queue or a missing KMS permission skip retries and go straight to the DLQ.`,
    },
    {
      title: "FIFO topics",
      body: `**SNS FIFO topics** (\`.fifo\` suffix) preserve order per \`MessageGroupId\` and deduplicate within 5 minutes, just like SQS FIFO. They fan out to **SQS queues** (not to Lambda, HTTP, email or SMS directly), so order-sensitive events can be broadcast to several FIFO queues, each consumed in order. Their throughput is lower than standard topics, so use them only where ordering or deduplication is a real requirement.`,
    },
  ],

  syntax: {
    body: "Create a topic, subscribe a queue with a filter policy and publish (non-runnable; outputs abbreviated):",
    code: {
      language: "bash",
      code: `aws sns create-topic --name order-events
# { "TopicArn": "arn:aws:sns:eu-west-1:111122223333:order-events" }

aws sns subscribe --topic-arn "$TOPIC" --protocol sqs \\
  --notification-endpoint arn:aws:sqs:eu-west-1:111122223333:billing \\
  --attributes '{"RawMessageDelivery":"true","FilterPolicy":"{\\"eventType\\":[\\"OrderPlaced\\"]}"}'
# { "SubscriptionArn": "arn:aws:sns:eu-west-1:111122223333:order-events:6b0e71bd-..." }

aws sns publish --topic-arn "$TOPIC" \\
  --message '{"orderId":"o-1042","total":120}' \\
  --message-attributes '{"eventType":{"DataType":"String","StringValue":"OrderPlaced"},"total":{"DataType":"Number","StringValue":"120"}}'
# { "MessageId": "a4d2c1f0-..." }`,
    },
  },

  examples: [
    {
      id: "sns-fanout",
      title: "Publish once, deliver to every subscriber",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `class Topic {
  constructor(name) { this.name = name; this.subs = []; }
  subscribe(protocol, endpoint) { this.subs.push({ protocol, endpoint, inbox: [] }); }
  publish(message) {
    for (const s of this.subs) s.inbox.push(message);   // push a copy to each
    return this.subs.length;
  }
}

const orders = new Topic("order-events");
orders.subscribe("sqs", "billing-queue");
orders.subscribe("sqs", "inventory-queue");
orders.subscribe("lambda", "send-confirmation");

const delivered = orders.publish({ orderId: "o-1", event: "OrderPlaced" });
console.log("deliveries:", delivered);
for (const s of orders.subs) console.log(s.protocol, s.endpoint, s.inbox.length);`,
      expectedOutput: `deliveries: 3
sqs billing-queue 1
sqs inventory-queue 1
lambda send-confirmation 1`,
      explanation: "The publisher knows only the topic. Adding a fourth consumer means adding a subscription, with no change to the publisher. Each subscriber receives its own copy, so one slow consumer does not affect the others.",
    },
    {
      id: "sns-filter-match",
      title: "Evaluating a subscription filter policy",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function matchValue(rule, value) {
  if (typeof rule !== "object") return value === rule;               // exact match
  if ("exists" in rule) return rule.exists === (value !== undefined);
  if (value === undefined) return false;
  if ("prefix" in rule) return String(value).startsWith(rule.prefix);
  if ("anything-but" in rule) return !rule["anything-but"].includes(value);
  if ("numeric" in rule) {
    const [op, n] = rule.numeric;
    return { ">": value > n, ">=": value >= n, "<": value < n, "<=": value <= n, "=": value === n }[op];
  }
  return false;
}

function matches(policy, attrs) {
  // keys are ANDed, the values in each array are ORed
  return Object.entries(policy).every(([key, rules]) => rules.some((r) => matchValue(r, attrs[key])));
}

const policy = {
  eventType: ["OrderPlaced"],
  country: [{ "anything-but": ["US"] }],
  total: [{ numeric: [">=", 100] }],
};

console.log(matches(policy, { eventType: "OrderPlaced", country: "DE", total: 120 }));
console.log(matches(policy, { eventType: "OrderPlaced", country: "US", total: 120 }));
console.log(matches(policy, { eventType: "OrderPlaced", country: "FR", total: 40 }));
console.log(matches(policy, { eventType: "OrderPlaced", total: 300 }));`,
      expectedOutput: `true
false
false
false`,
      explanation: "Every key in the policy must match (AND) and any value in a key's array may match (OR). The last message has no `country` attribute, and `anything-but` only matches when the attribute is present, so it is filtered out. Filtering happens inside SNS, so non-matching messages cost the subscriber nothing.",
    },
    {
      id: "sns-retry-phases",
      title: "How long does SNS keep retrying an HTTP endpoint?",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Simplified model of a custom HTTP/S delivery policy
const policy = {
  numNoDelayRetries: 0,
  numMinDelayRetries: 2,  minDelayTarget: 5,   // seconds
  numRetries: 10,         maxDelayTarget: 120,
  numMaxDelayRetries: 3,
  backoffFunction: "exponential",
};

function retrySchedule(p) {
  const delays = [];
  for (let i = 0; i < p.numNoDelayRetries; i++) delays.push(0);
  for (let i = 0; i < p.numMinDelayRetries; i++) delays.push(p.minDelayTarget);
  const backoffCount = p.numRetries - p.numNoDelayRetries - p.numMinDelayRetries - p.numMaxDelayRetries;
  for (let i = 1; i <= backoffCount; i++) {
    // exponential growth from min to max across the backoff phase
    const ratio = (p.maxDelayTarget / p.minDelayTarget) ** (i / (backoffCount + 1));
    delays.push(Math.round(p.minDelayTarget * ratio));
  }
  for (let i = 0; i < p.numMaxDelayRetries; i++) delays.push(p.maxDelayTarget);
  return delays;
}

const s = retrySchedule(policy);
console.log(s.join(", "));
console.log("retries:", s.length, "total seconds:", s.reduce((a, b) => a + b, 0));`,
      expectedOutput: `5, 5, 8, 14, 24, 42, 71, 120, 120, 120
retries: 10 total seconds: 529`,
      explanation: "An HTTP subscriber that is down for more than about nine minutes (529 s of retries) would lose messages under this policy. That is why critical consumers should sit behind an SQS queue (retried for up to 23 days and then buffered) and every subscription should have a DLQ. The real SNS algorithm differs in detail, but the phases are the same.",
    },
    {
      id: "sns-routing-real-world",
      title: "Real-world: routing order events to consumers",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const subscriptions = {
  "billing-queue":   { eventType: ["OrderPlaced", "OrderCancelled"] },
  "fraud-queue":     { eventType: ["OrderPlaced"], total: [{ numeric: [">=", 1000] }] },
  "eu-fulfilment":   { eventType: ["OrderPlaced"], region: [{ prefix: "eu-" }] },
  "analytics-firehose": {},  // no filter policy: receives everything
};

function ruleOk(rule, v) {
  if (typeof rule !== "object") return v === rule;
  if (v === undefined) return false;
  if (rule.prefix) return v.startsWith(rule.prefix);
  if (rule.numeric) return v >= rule.numeric[1];
  return false;
}
const matches = (policy, a) => Object.entries(policy).every(([k, rules]) => rules.some((r) => ruleOk(r, a[k])));

const events = [
  { eventType: "OrderPlaced", total: 1500, region: "eu-west-1" },
  { eventType: "OrderPlaced", total: 20, region: "us-east-1" },
  { eventType: "OrderCancelled", total: 20, region: "eu-west-1" },
  { eventType: "OrderShipped", total: 20, region: "eu-west-1" },
];

const counts = Object.fromEntries(Object.keys(subscriptions).map((s) => [s, 0]));
for (const e of events)
  for (const [name, policy] of Object.entries(subscriptions))
    if (matches(policy, e)) counts[name]++;
console.log(counts);`,
      expectedOutput: `{ 'billing-queue': 3, 'fraud-queue': 1, 'eu-fulfilment': 1, 'analytics-firehose': 4 }`,
      explanation: "Four published events turn into nine deliveries, but each consumer only sees what it needs. The fraud service is not invoked for small orders at all, and analytics gets the full stream. Adding a new consumer is a new subscription with its own policy.",
    },
  ],

  visualization: {
    id: "aws-serverless",
    caption: "Follow an event from the API through an SNS topic: the topic fans out to queues and functions that process it independently. Notice that the publisher returns as soon as SNS accepts the message.",
  },

  internals: `### Durable accept, then asynchronous push

When \`Publish\` returns a \`MessageId\`, SNS has stored the message redundantly across multiple Availability Zones. Delivery happens asynchronously on SNS's fleet: for each subscription SNS evaluates the filter policy, then calls the endpoint. For SQS and Lambda it uses internal service-to-service calls; for HTTP it sends a POST with headers such as \`x-amz-sns-message-type\` and \`x-amz-sns-topic-arn\`.

### Trusting HTTP deliveries

HTTP subscribers must **confirm** the subscription by visiting the \`SubscribeURL\` sent in a \`SubscriptionConfirmation\` message. Each notification is **signed** (SignatureVersion 2 uses SHA256withRSA); endpoints should verify the signature using the certificate at \`SigningCertURL\` (only from an \`sns.<region>.amazonaws.com\` host) before trusting the content.

### Ordering and duplicates

Standard topics deliver **at least once** with no ordering guarantee, so subscribers must be idempotent. FIFO topics achieve order by sequencing messages per message group and delivering to FIFO queues in that sequence; deduplication uses the same 5-minute window as SQS FIFO.

> [!TIP]
> Since 2022, SNS also supports **message data protection** policies that detect and mask or block sensitive data (e.g. credit card numbers) in messages in transit.`,

  mistakes: [
    {
      title: "Subscribing critical consumers directly to SNS without a queue or DLQ",
      explanation: "An HTTP subscriber with the default delivery policy gets only 3 retries; after that, the message is gone. Put an SQS queue between SNS and the consumer and set a subscription redrive policy so undeliverable messages are kept.",
    },
    {
      title: "Forgetting the queue policy in SNS → SQS fan-out",
      explanation: "The subscription is created but no messages arrive, because the queue does not allow the topic to send. Grant `sqs:SendMessage` to `sns.amazonaws.com` with an `aws:SourceArn` condition (and allow KMS use if the queue is encrypted with a customer managed key).",
      wrong: { language: "json", code: `{ "Effect": "Allow", "Principal": "*", "Action": "sqs:SendMessage", "Resource": "arn:aws:sqs:eu-west-1:111122223333:billing" }` },
      right: { language: "json", code: `{\n  "Effect": "Allow",\n  "Principal": { "Service": "sns.amazonaws.com" },\n  "Action": "sqs:SendMessage",\n  "Resource": "arn:aws:sqs:eu-west-1:111122223333:billing",\n  "Condition": { "ArnEquals": { "aws:SourceArn": "arn:aws:sns:eu-west-1:111122223333:order-events" } }\n}` },
    },
    {
      title: "Filtering on attributes the publisher never sets",
      explanation: "With the default scope, filter policies only see **message attributes**, not the JSON body. Publishing `{\"eventType\":\"OrderPlaced\"}` as the body without a matching attribute means no subscription matches. Either add message attributes or set `FilterPolicyScope` to `MessageBody`.",
    },
    {
      title: "Parsing the SNS envelope twice (or not at all)",
      explanation: "Without raw message delivery, an SQS consumer receives the SNS JSON envelope and must parse `JSON.parse(JSON.parse(record.body).Message)`. Teams often get this wrong after toggling raw delivery. Decide once, document it, and test the consumer with real deliveries.",
    },
  ],

  bestPractices: [
    "Use SNS → SQS fan-out with one queue per consumer for durable, independently scaling subscribers.",
    "Add a dead-letter queue (redrive policy) to every subscription and alarm on it.",
    "Put routing data in message attributes (or use body-scoped filters) and keep filter logic in subscriptions, not consumers.",
    "Restrict publishing with topic policies and scope queue policies with `aws:SourceArn`.",
    "Enable server-side encryption with KMS for sensitive topics and grant SNS use of the key.",
    "Verify message signatures on HTTP/S endpoints and confirm subscriptions programmatically.",
    "Use FIFO topics only when ordering or deduplication across multiple consumers is required.",
  ],

  interview: [
    {
      question: "What is the difference between SNS and SQS?",
      answer: "SNS is push-based pub/sub: one published message is delivered to all matching subscribers immediately and is not stored for later pulls. SQS is a pull-based queue: messages are stored until a consumer receives and deletes them, and each message is processed by one consumer. They are often combined: SNS for fan-out, SQS per consumer for buffering and retries.",
      level: "beginner",
    },
    {
      question: "Why put SQS queues behind an SNS topic instead of subscribing Lambda functions directly?",
      answer: "Queues give each consumer a durable backlog, control over batching and concurrency, a redrive policy and visibility into lag. If the consumer is down or throttled, messages wait for up to 14 days. Direct Lambda subscriptions rely on SNS retries and Lambda's async queue and are harder to replay or throttle precisely.",
      level: "intermediate",
    },
    {
      question: "How do filter policies combine conditions, and what happens to a message without the filtered attribute?",
      answer: "Keys in a policy are ANDed and values within a key's array are ORed. If a policy key references an attribute the message does not have, that key does not match (except `exists: false`), so the message is not delivered to that subscription.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "filter-policy-matcher",
      title: "Implement an SNS filter policy matcher",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `matchesPolicy(policy, attributes)` returning `true` if the message attributes satisfy the policy. Each policy key maps to an array of rules (OR); all keys must match (AND). Supported rules: a plain string or number (exact match), `{ prefix: \"...\" }`, `{ \"anything-but\": [values] }` (attribute must exist and not be in the list), `{ numeric: [op, n] }` with op one of `>`, `>=`, `<`, `<=`, `=`, and `{ exists: boolean }`. An empty policy matches everything.",
      requirements: ["AND across keys, OR within a key", "Support the five rule kinds", "Missing attribute fails every rule except exists:false"],
      input: `matchesPolicy({ store: ["example_corp"], price: [{ numeric: [">", 10] }] }, { store: "example_corp", price: 25 })`,
      expectedOutput: "true",
      starter: `function matchesPolicy(policy, attributes) {
  return Object.keys(policy).every((key) => policy[key].includes(attributes[key]));
}
`,
      hints: [
        "Write a helper `ruleMatches(rule, value)` and use `every` over keys and `some` over each key's rules.",
        "Handle `exists` before checking for `undefined`; for numeric rules, compare only when the value is a number.",
      ],
      tests: [
        { description: "exact and numeric", call: `matchesPolicy({ store: ["example_corp"], price: [{ numeric: [">", 10] }] }, { store: "example_corp", price: 25 })`, expected: true },
        { description: "numeric fails", call: `matchesPolicy({ price: [{ numeric: ["<=", 10] }] }, { price: 25 })`, expected: false },
        { description: "OR within key", call: `matchesPolicy({ color: ["red", "blue"] }, { color: "blue" })`, expected: true },
        { description: "prefix", call: `matchesPolicy({ region: [{ prefix: "eu-" }] }, { region: "eu-central-1" })`, expected: true },
        { description: "anything-but excludes listed", call: `matchesPolicy({ country: [{ "anything-but": ["US", "CA"] }] }, { country: "CA" })`, expected: false },
        { description: "anything-but needs attribute", call: `matchesPolicy({ country: [{ "anything-but": ["US"] }] }, {})`, expected: false, hidden: true },
        { description: "exists false", call: `matchesPolicy({ coupon: [{ exists: false }] }, { other: 1 })`, expected: true, hidden: true },
        { description: "empty policy", call: `matchesPolicy({}, { anything: 1 })`, expected: true },
      ],
      solution: `function ruleMatches(rule, value) {
  if (rule === null || typeof rule !== "object") return value === rule;
  if ("exists" in rule) return rule.exists === (value !== undefined);
  if (value === undefined) return false;
  if ("prefix" in rule) return typeof value === "string" && value.startsWith(rule.prefix);
  if ("anything-but" in rule) return !rule["anything-but"].includes(value);
  if ("numeric" in rule) {
    if (typeof value !== "number") return false;
    const [op, n] = rule.numeric;
    switch (op) {
      case ">": return value > n;
      case ">=": return value >= n;
      case "<": return value < n;
      case "<=": return value <= n;
      case "=": return value === n;
      default: return false;
    }
  }
  return false;
}

function matchesPolicy(policy, attributes) {
  return Object.entries(policy).every(([key, rules]) => rules.some((rule) => ruleMatches(rule, attributes[key])));
}`,
      explanation: "This mirrors SNS semantics: keys are ANDed, the array values are ORed, and a missing attribute fails every condition except `exists: false`. Real SNS also supports `suffix`, `equals-ignore-case`, numeric ranges with two operators, IP address matching and `$or` across keys.",
    },
    {
      kind: "self-check",
      id: "fanout-template",
      title: "Write a fan-out configuration with filtering and DLQs",
      difficulty: "hard",
      language: "yaml",
      prompt: "Write a CloudFormation (YAML) snippet for an `order-events` topic with two SQS subscriptions: `billing` (receives `OrderPlaced` and `OrderCancelled`) and `fraud` (receives `OrderPlaced` with `total >= 1000`). Use raw message delivery, give each subscription a redrive policy to a shared `order-events-dlq` queue, and add the queue policy that allows the topic to deliver.",
      requirements: ["Topic, two queues, DLQ", "Two subscriptions with filter policies", "RawMessageDelivery true", "Subscription redrive policies", "Queue policy scoped by aws:SourceArn"],
      hints: ["`AWS::SNS::Subscription` has `FilterPolicy`, `RawMessageDelivery` and `RedrivePolicy` properties.", "`AWS::SQS::QueuePolicy` takes a list of `Queues` and a `PolicyDocument`; the DLQ also needs to accept messages from SNS."],
      checklist: [
        "`AWS::SNS::Topic` named order-events",
        "Two `AWS::SNS::Subscription` resources with Protocol sqs and the queue ARNs as Endpoint",
        "Billing FilterPolicy lists both event types; fraud FilterPolicy has a numeric >= 1000 rule",
        "RawMessageDelivery is true on both subscriptions",
        "RedrivePolicy with deadLetterTargetArn pointing to the DLQ on both subscriptions",
        "Queue policy allows `sns.amazonaws.com` to `sqs:SendMessage` with `aws:SourceArn` equal to the topic ARN, covering the DLQ too",
      ],
      solution: `Resources:
  OrderEvents:
    Type: AWS::SNS::Topic
    Properties: { TopicName: order-events }
  BillingQueue: { Type: AWS::SQS::Queue }
  FraudQueue: { Type: AWS::SQS::Queue }
  OrderEventsDlq:
    Type: AWS::SQS::Queue
    Properties: { MessageRetentionPeriod: 1209600 }
  BillingSub:
    Type: AWS::SNS::Subscription
    Properties:
      TopicArn: !Ref OrderEvents
      Protocol: sqs
      Endpoint: !GetAtt BillingQueue.Arn
      RawMessageDelivery: true
      FilterPolicy: { eventType: [OrderPlaced, OrderCancelled] }
      RedrivePolicy: { deadLetterTargetArn: !GetAtt OrderEventsDlq.Arn }
  FraudSub:
    Type: AWS::SNS::Subscription
    Properties:
      TopicArn: !Ref OrderEvents
      Protocol: sqs
      Endpoint: !GetAtt FraudQueue.Arn
      RawMessageDelivery: true
      FilterPolicy:
        eventType: [OrderPlaced]
        total: [{ numeric: [">=", 1000] }]
      RedrivePolicy: { deadLetterTargetArn: !GetAtt OrderEventsDlq.Arn }
  AllowSns:
    Type: AWS::SQS::QueuePolicy
    Properties:
      Queues: [!Ref BillingQueue, !Ref FraudQueue, !Ref OrderEventsDlq]
      PolicyDocument:
        Version: "2012-10-17"
        Statement:
          - Effect: Allow
            Principal: { Service: sns.amazonaws.com }
            Action: sqs:SendMessage
            Resource: [!GetAtt BillingQueue.Arn, !GetAtt FraudQueue.Arn, !GetAtt OrderEventsDlq.Arn]
            Condition: { ArnEquals: { aws:SourceArn: !Ref OrderEvents } }`,
      explanation: "Each consumer has its own queue (independent backlog), filtering is declared on the subscription, and undeliverable messages land in a DLQ instead of being dropped. The scoped queue policy prevents any other topic or account from writing to the queues.",
    },
  ],

  quiz: [
    {
      id: "q-sns-pull",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Subscribers poll an SNS topic to fetch messages, like SQS consumers do.",
      answer: false,
      explanation: "SNS pushes messages to subscribers. It does not keep a backlog to poll; that is why SQS queues are commonly subscribed to topics.",
    },
    {
      id: "q-sns-filter-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A subscription has the filter policy below. Which message attributes are delivered?",
      code: { language: "json", code: `{ "eventType": ["OrderPlaced"], "total": [{ "numeric": [">=", 100] }] }` },
      options: [
        "`{ eventType: \"OrderPlaced\" }`",
        "`{ eventType: \"OrderPlaced\", total: 150 }`",
        "`{ eventType: \"OrderShipped\", total: 150 }`",
        "`{ total: 500 }`",
      ],
      answer: 1,
      explanation: "Both keys must match. Option A lacks `total`, C has the wrong event type, D lacks `eventType`.",
    },
    {
      id: "q-sns-http-lost",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A partner's HTTPS webhook subscribed to your topic was down for 30 minutes and lost every event. What is the best fix?",
      options: [
        "Switch the topic to FIFO",
        "Add a subscription DLQ (and optionally a longer custom delivery policy), then redrive after the outage",
        "Increase the topic's message retention period",
        "Publish each event twice",
      ],
      answer: 1,
      optionNotes: ["FIFO topics cannot deliver to HTTP endpoints.", null, "SNS topics have no retention period for undelivered messages.", "That creates duplicates without guaranteeing delivery."],
      explanation: "The default HTTP policy retries only 3 times. A redrive policy keeps undeliverable messages in SQS so you can replay them; a custom delivery policy extends retries.",
    },
    {
      id: "q-sns-fifo",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements about SNS FIFO topics are true? (Select all that apply)",
      options: [
        "They preserve order within a message group",
        "They can deliver directly to email and SMS",
        "They deduplicate messages within a 5-minute window",
        "Their names must end in `.fifo`",
      ],
      answers: [0, 2, 3],
      explanation: "FIFO topics fan out to SQS queues only; email, SMS, HTTP and Lambda subscriptions are not supported.",
    },
    {
      id: "q-sns-scope",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which subscription attribute value makes a filter policy match fields in the JSON message body instead of message attributes? (`FilterPolicyScope` = ?)",
      accepted: ["MessageBody"],
      explanation: "`FilterPolicyScope` is `MessageAttributes` by default; set it to `MessageBody` for payload-based filtering.",
    },
  ],

  recap: [
    "SNS is push-based pub/sub: publish once, deliver a copy to every matching subscription.",
    "Fan-out to one SQS queue per consumer for durable, independent processing.",
    "Filter policies (AND across keys, OR within a key) route messages by attributes or body.",
    "AWS-managed endpoints are retried for up to 23 days; HTTP gets 3 retries by default; add subscription DLQs.",
    "FIFO topics give per-group order and deduplication but only deliver to SQS queues.",
  ],

  flashcards: [
    { id: "fc-fanout", kind: "concept", front: "SNS fan-out pattern", back: "One topic, one SQS queue per consumer subscribed to it. Each consumer has its own buffer, retries and DLQ." },
    { id: "fc-filter", kind: "definition", front: "Subscription filter policy", back: "JSON on a subscription that selects which messages it receives; keys ANDed, values ORed; scope attributes or body." },
    { id: "fc-raw", kind: "definition", front: "Raw message delivery", back: "Delivers only the original message body to SQS/HTTP/Firehose subscribers, without the SNS JSON envelope." },
    { id: "fc-http-retry", kind: "mistake", front: "Default retries for an HTTP/S subscription?", back: "Only 3. Customise the delivery policy and add a subscription DLQ for important endpoints." },
    { id: "fc-queue-policy", kind: "syntax", front: "Queue policy condition for SNS fan-out", back: "Allow `sns.amazonaws.com` `sqs:SendMessage` with `ArnEquals aws:SourceArn = <topic ARN>`." },
  ],

  references: [
    { label: "Amazon SNS Developer Guide", url: "https://docs.aws.amazon.com/sns/latest/dg/welcome.html" },
    { label: "SNS message filtering", url: "https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html" },
    { label: "SNS message delivery retries", url: "https://docs.aws.amazon.com/sns/latest/dg/sns-message-delivery-retries.html" },
    { label: "Fanout to Amazon SQS queues", url: "https://docs.aws.amazon.com/sns/latest/dg/sns-sqs-as-subscriber.html" },
    { label: "SNS FIFO topics", url: "https://docs.aws.amazon.com/sns/latest/dg/sns-fifo-topics.html" },
  ],
};

export default amazonSns;
