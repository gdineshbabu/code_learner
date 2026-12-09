import type { Lesson } from "@/types/content";

const serverlessAndEventDrivenArchitecture: Lesson = {
  slug: "serverless-and-event-driven-architecture",
  title: "Serverless and Event-Driven Architecture: API Gateway, Lambda, DynamoDB, Sagas and Idempotency",
  level: "advanced",
  minutes: 50,
  summary: "Combine API Gateway, Lambda, DynamoDB, EventBridge, SQS and Step Functions into serverless, event-driven systems that stay correct under retries, partial failures and eventual consistency.",
  objectives: [
    "Describe the API Gateway + Lambda + DynamoDB reference architecture and choose between HTTP APIs and REST APIs",
    "Compare choreography (events on a bus) with orchestration (Step Functions) and pick one for a workflow",
    "Implement the saga pattern with compensating actions for multi-service transactions",
    "Make consumers idempotent and publish events reliably with the transactional outbox pattern",
    "Explain eventual consistency to stakeholders and design the user experience around it",
    "Deploy a serverless stack as code with AWS SAM, the AWS CDK or CloudFormation",
  ],
  keyConcepts: ["Serverless", "Event-driven architecture", "HTTP API vs REST API", "Choreography", "Orchestration", "Step Functions Standard vs Express", "Saga and compensation", "Idempotency key", "Transactional outbox", "Eventual consistency", "Infrastructure as code"],

  what: `A **serverless architecture** is built from managed services that scale automatically, bill per use and need no server management: **API Gateway** for HTTP entry points, **Lambda** for compute, **DynamoDB** or **Aurora Serverless v2** for data, **S3** for objects, **SQS/SNS/EventBridge** for messaging and **Step Functions** for workflows.

An **event-driven architecture** (EDA) is a style in which components communicate by producing and reacting to **events**, immutable facts such as \`OrderPlaced\` or \`PaymentCaptured\`, instead of calling each other synchronously. Serverless and event-driven fit together naturally because almost every AWS serverless service can both emit and consume events. This lesson ties together the building blocks from the earlier Lambda, Databases and Messaging modules into complete, correct systems.`,

  why: `Synchronous call chains couple services in time: if the shipping service is slow, checkout is slow; if it is down, checkout fails. Event-driven designs let each service work at its own pace, absorb bursts in queues, and add new consumers (analytics, emails, fraud checks) without changing the producer.

Serverless removes idle cost and capacity planning, which suits spiky or unpredictable workloads and small teams. But distributed systems bring new failure modes: messages are delivered **at least once**, steps fail halfway through, and readers see data **eventually**. The patterns in this lesson (idempotency, sagas, outbox) are what separate a demo from a system you can trust with payments.`,

  how: `### Reference architecture

1. A client calls **API Gateway**, which authenticates the request (Cognito/JWT authorizer), throttles it and invokes a **Lambda** function.
2. The function validates input and writes the order to **DynamoDB** with a conditional write, then returns \`202 Accepted\` (or \`201\`) quickly.
3. The change is published as an event: from **DynamoDB Streams** (via EventBridge Pipes) or by putting an event on an **EventBridge** bus.
4. EventBridge **rules** route \`OrderPlaced\` to independent consumers: an SQS queue feeding the payment function, a Step Functions workflow for fulfilment, an SNS topic for notifications.
5. Each consumer is **idempotent**, has a **dead-letter queue**, and emits its own events (\`PaymentCaptured\`, \`OrderShipped\`).

### Two ways to coordinate

- **Choreography:** services react to each other's events on a bus. No central controller; loose coupling; the overall flow is implicit and harder to see.
- **Orchestration:** a **Step Functions** state machine calls each step, handles retries, timeouts and compensation explicitly, and shows every execution visually.

Most production systems mix both: choreography *between* bounded contexts, orchestration *within* a business process.`,

  subtopics: [
    {
      title: "API Gateway: HTTP APIs vs REST APIs",
      body: `API Gateway offers two flavours for request/response APIs (plus WebSocket APIs):

| | HTTP API | REST API |
|---|---|---|
| Price (us-east-1, first tier) | about $1.00 per million requests | about $3.50 per million requests |
| Latency overhead | lower | higher |
| Auth | JWT authorizers (Cognito, any OIDC), Lambda authorizers, IAM | Cognito user pools, Lambda authorizers, IAM, API keys |
| Extras | CORS, auto-deploy, private integrations via VPC link | usage plans and API keys, request validation, response caching, AWS WAF, private APIs, edge-optimized endpoints, mapping templates |

Choose **HTTP APIs** by default for Lambda proxies and simple JWT-protected backends; choose **REST APIs** when you need WAF, usage plans for API consumers, request validation, caching or private (VPC-only) APIs. Both enforce a 29-second default integration timeout (REST API regional/private endpoints can request a higher limit), so long work must become asynchronous.`,
    },
    {
      title: "Choreography vs orchestration with Step Functions",
      body: `With **choreography**, the order service publishes \`OrderPlaced\` and does not know who listens. Adding a loyalty-points service is a new EventBridge rule, not a code change. The downside: nobody owns the end-to-end flow, so you need tracing (X-Ray) and event catalogues (the EventBridge schema registry) to understand it.

With **orchestration**, a **Step Functions** state machine (written in Amazon States Language, JSON or YAML) defines the steps, with built-in \`Retry\` and \`Catch\`, \`Parallel\`, \`Map\` and \`Wait\` states, and direct SDK integrations to 200+ services without glue Lambdas.

- **Standard workflows** run up to **one year**, have exactly-once execution semantics per step, keep full execution history, and bill per state transition. Use them for long-running business processes, human approvals (\`.waitForTaskToken\`) and sagas.
- **Express workflows** run up to **five minutes**, support very high event rates, bill per request and duration, and have at-least-once semantics when invoked asynchronously. Use them for high-volume, short data processing and IoT ingestion.`,
    },
    {
      title: "Sagas and compensating actions",
      body: `A business transaction that spans services (reserve stock, charge card, book courier) cannot use one database transaction. A **saga** splits it into local transactions, each with a **compensating action** that semantically undoes it (release stock, refund card). If step *n* fails, the saga runs the compensations for steps *n-1 … 1* in reverse order.

Compensations are not rollbacks: the customer may already have received a "payment taken" email, so the refund must be visible and auditable. Compensations must themselves be **idempotent and retryable**, because they can also fail. In Step Functions a saga is a chain of \`Task\` states whose \`Catch\` blocks route to compensation states.`,
      code: {
        language: "yaml",
        filename: "order-saga.asl.yaml",
        code: `StartAt: ReserveStock
States:
  ReserveStock:
    Type: Task
    Resource: arn:aws:states:::lambda:invoke
    Parameters: { FunctionName: reserve-stock, Payload.$: "$" }
    Retry: [{ ErrorEquals: [States.TaskFailed], MaxAttempts: 3, BackoffRate: 2 }]
    Next: ChargeCard
  ChargeCard:
    Type: Task
    Resource: arn:aws:states:::lambda:invoke
    Parameters: { FunctionName: charge-card, Payload.$: "$" }
    Catch: [{ ErrorEquals: [States.ALL], ResultPath: "$.error", Next: ReleaseStock }]
    Next: BookCourier
  BookCourier:
    Type: Task
    Resource: arn:aws:states:::lambda:invoke
    Parameters: { FunctionName: book-courier, Payload.$: "$" }
    Catch: [{ ErrorEquals: [States.ALL], ResultPath: "$.error", Next: RefundCard }]
    End: true
  RefundCard:
    Type: Task
    Resource: arn:aws:states:::lambda:invoke
    Parameters: { FunctionName: refund-card, Payload.$: "$" }
    Next: ReleaseStock
  ReleaseStock:
    Type: Task
    Resource: arn:aws:states:::lambda:invoke
    Parameters: { FunctionName: release-stock, Payload.$: "$" }
    Next: OrderFailed
  OrderFailed:
    Type: Fail
    Error: OrderRolledBack`,
      },
    },
    {
      title: "Idempotency and the transactional outbox",
      body: `SQS standard queues, SNS, EventBridge, Lambda async invocations and DynamoDB Streams all deliver **at least once**. A consumer that charges a card must therefore be **idempotent**: processing the same event twice has the same effect as processing it once. The standard technique is an **idempotency key** (event ID or business key such as \`orderId\`) stored with a DynamoDB **conditional write** (\`attribute_not_exists(pk)\`) before or together with the side effect; Powertools for AWS Lambda ships an idempotency utility that implements this with a TTL.

The **dual-write problem** is the producer-side twin: writing the order to the database and then publishing an event can fail between the two steps. The **transactional outbox** fixes it: write the order *and* an outbox record in one transaction (\`TransactWriteItems\`, or a SQL transaction in Aurora), and let a relay publish outbox records. On DynamoDB, the table's **stream** is itself an outbox: EventBridge Pipes can read the stream, filter and forward to a bus. The relay can publish twice after a crash, which is fine because consumers are idempotent.`,
    },
    {
      title: "Eventual consistency in practice",
      body: `After \`POST /orders\` returns, the order-history read model, search index and analytics might lag by milliseconds to seconds. Design for it:

- Return the created resource (or its ID and status \`PENDING\`) from the write path so the UI can show it immediately.
- Model states explicitly (\`PENDING → PAID → SHIPPED\`, \`PAYMENT_FAILED\`) and push updates via WebSockets or polling.
- Use strongly consistent reads (DynamoDB \`ConsistentRead\`) only where a read must see its own write, and remember GSIs are always eventually consistent.
- Put **ordering** where it matters: SQS FIFO message groups or a per-entity version number that consumers check before applying an update.`,
    },
    {
      title: "Deploying serverless stacks as code",
      body: `Serverless systems have many small resources (functions, roles, rules, queues), so they must be deployed with **infrastructure as code**. **CloudFormation** is the AWS-native engine: templates declare resources, and stacks create, update and roll them back atomically with change sets. **AWS SAM** is a CloudFormation transform with short-hand resources (\`AWS::Serverless::Function\`, \`AWS::Serverless::HttpApi\`) and a CLI for local testing (\`sam local invoke\`) and deployment. The **AWS CDK** lets you define the same stacks in TypeScript, Python, Java, C# or Go and synthesises CloudFormation; its L2/L3 constructs bake in sensible defaults such as least-privilege grants (\`table.grantReadWriteData(fn)\`). Terraform is covered in the DevOps course.`,
      code: {
        language: "yaml",
        filename: "template.yaml",
        code: `AWSTemplateFormatVersion: "2010-09-09"
Transform: AWS::Serverless-2016-10-31
Globals:
  Function:
    Runtime: nodejs24.x
    Architectures: [arm64]
    MemorySize: 512
    Timeout: 10
    Tracing: Active
Resources:
  OrdersTable:
    Type: AWS::DynamoDB::Table
    Properties:
      BillingMode: PAY_PER_REQUEST
      AttributeDefinitions: [{ AttributeName: pk, AttributeType: S }]
      KeySchema: [{ AttributeName: pk, KeyType: HASH }]
      StreamSpecification: { StreamViewType: NEW_IMAGE }
  CreateOrderFunction:
    Type: AWS::Serverless::Function
    Properties:
      Handler: create-order.handler
      CodeUri: dist/
      Environment: { Variables: { TABLE_NAME: !Ref OrdersTable } }
      Policies:
        - DynamoDBCrudPolicy: { TableName: !Ref OrdersTable }
      Events:
        CreateOrder:
          Type: HttpApi
          Properties: { Path: /orders, Method: post }`,
      },
    },
  ],

  syntax: {
    body: "A Lambda handler behind an HTTP API that writes an order with a conditional put (idempotent on a client-supplied key) using the AWS SDK for JavaScript v3 (display-only: it needs AWS credentials).",
    code: {
      language: "typescript",
      filename: "create-order.ts",
      code: `import { DynamoDBClient, ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";

// Created once per execution environment (init phase), reused across invocations
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

export const handler = async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
  const key = event.headers["idempotency-key"];
  if (!key) return { statusCode: 400, body: "Idempotency-Key header required" };
  const order = JSON.parse(event.body ?? "{}");
  try {
    await ddb.send(new PutCommand({
      TableName: process.env.TABLE_NAME,
      Item: { pk: "ORDER#" + key, status: "PENDING", ...order },
      ConditionExpression: "attribute_not_exists(pk)", // first writer wins
    }));
    return { statusCode: 202, body: JSON.stringify({ orderId: key, status: "PENDING" }) };
  } catch (err) {
    if (err instanceof ConditionalCheckFailedException) {
      return { statusCode: 200, body: JSON.stringify({ orderId: key, duplicate: true }) };
    }
    throw err;
  }
};`,
    },
  },

  examples: [
    {
      id: "idempotent-consumer",
      title: "An idempotent consumer with a conditional write",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Simulates a DynamoDB idempotency table: put succeeds only if the key is new
const idempotencyTable = new Map();
let charged = 0;

function conditionalPut(key, value) {
  if (idempotencyTable.has(key)) return false; // ConditionalCheckFailedException
  idempotencyTable.set(key, value);
  return true;
}

function handleOrderPlaced(event) {
  const key = "charge#" + event.orderId;
  if (!conditionalPut(key, "IN_PROGRESS")) {
    return "duplicate " + event.id + " skipped (" + idempotencyTable.get(key) + ")";
  }
  charged += event.amount;              // the side effect
  idempotencyTable.set(key, "COMPLETED");
  return "charged " + event.orderId + " " + event.amount;
}

const deliveries = [
  { id: "evt-1", orderId: "o-100", amount: 40 },
  { id: "evt-2", orderId: "o-101", amount: 25 },
  { id: "evt-1", orderId: "o-100", amount: 40 }, // at-least-once redelivery
];
for (const e of deliveries) console.log(handleOrderPlaced(e));
console.log("total charged:", charged);`,
      expectedOutput: `charged o-100 40
charged o-101 25
duplicate evt-1 skipped (COMPLETED)
total charged: 65`,
      explanation: "The redelivered event hits the conditional check and is skipped, so the customer is charged once. In production the record also stores the result (to return it to retries) and a TTL; a record stuck in `IN_PROGRESS` after a crash expires so the event can be retried safely.",
    },
    {
      id: "saga-orchestrator",
      title: "A saga orchestrator with compensations",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `async function runSaga(steps, input) {
  const done = [];
  const log = [];
  for (const step of steps) {
    try {
      await step.action(input);
      log.push("ok " + step.name);
      done.push(step);
    } catch (err) {
      log.push("failed " + step.name + ": " + err.message);
      for (const s of done.reverse()) {       // undo in reverse order
        await s.compensate(input);
        log.push("compensated " + s.name);
      }
      return { status: "ROLLED_BACK", log };
    }
  }
  return { status: "COMPLETED", log };
}

const noop = async () => {};
const steps = [
  { name: "reserveStock", action: noop, compensate: noop },
  { name: "chargeCard", action: noop, compensate: noop },
  {
    name: "bookCourier",
    action: async (order) => { if (order.postcode === "ZZ1") throw new Error("no courier for area"); },
    compensate: noop,
  },
];

const ok = await runSaga(steps, { postcode: "AB1" });
console.log(ok.status, ok.log.length);
const failed = await runSaga(steps, { postcode: "ZZ1" });
console.log(failed.status);
for (const line of failed.log) console.log("- " + line);`,
      expectedOutput: `COMPLETED 3
ROLLED_BACK
- ok reserveStock
- ok chargeCard
- failed bookCourier: no courier for area
- compensated chargeCard
- compensated reserveStock`,
      explanation: "This is what a Step Functions Standard workflow does with `Catch` transitions: completed steps are compensated in reverse. The failed step itself is not compensated because it did not commit. In a real workflow each step and compensation also has a `Retry` policy, and Step Functions persists progress so a crash in the orchestrator does not lose track of which compensations are needed.",
    },
    {
      id: "transactional-outbox",
      title: "Transactional outbox: no lost events, possible duplicates",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const db = { orders: new Map(), outbox: [] };
const bus = [];

// TransactWriteItems: the order and its outbox record commit together or not at all
function placeOrder(order) {
  if (db.orders.has(order.id)) throw new Error("order exists");
  db.orders.set(order.id, order);
  db.outbox.push({ eventId: "evt-" + order.id, type: "OrderPlaced", published: false });
}

// The relay (e.g. a DynamoDB Streams consumer or EventBridge Pipe)
function relay(opts) {
  const crashAfterPublish = opts && opts.crashAfterPublish;
  for (const msg of db.outbox) {
    if (msg.published) continue;
    bus.push(msg.eventId);
    if (crashAfterPublish) return "relay crashed before marking " + msg.eventId;
    msg.published = true;
  }
  return "relay done";
}

placeOrder({ id: "o-1", total: 30 });
placeOrder({ id: "o-2", total: 12 });
console.log(relay({ crashAfterPublish: true }));
console.log(relay());
console.log("bus:", bus);
console.log("unique events:", new Set(bus).size);`,
      expectedOutput: `relay crashed before marking evt-o-1
relay done
bus: [ 'evt-o-1', 'evt-o-1', 'evt-o-2' ]
unique events: 2`,
      explanation: "Because the outbox record is committed atomically with the order, an event can never be lost, even if the process dies right after the write. The price is at-least-once publishing: the crash caused `evt-o-1` to be published twice, so consumers deduplicate on `eventId` exactly as in the first example.",
    },
    {
      id: "serverless-api-cost",
      title: "Real-world: monthly cost of a serverless API",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Approximate us-east-1 prices; free tiers ignored
const PRICE = {
  httpApiPerM: 1.0, restApiPerM: 3.5,
  lambdaReqPerM: 0.2, lambdaArmGbSecond: 0.0000133334,
  ddbReadPerM: 0.125, ddbWritePerM: 0.625, // on-demand request units
};

function monthly({ requests, api, durationSec, memoryGb, readsPerReq, writesPerReq }) {
  const m = requests / 1e6;
  const lines = {
    apiGateway: m * (api === "http" ? PRICE.httpApiPerM : PRICE.restApiPerM),
    lambdaRequests: m * PRICE.lambdaReqPerM,
    lambdaCompute: requests * durationSec * memoryGb * PRICE.lambdaArmGbSecond,
    dynamoReads: m * readsPerReq * PRICE.ddbReadPerM,
    dynamoWrites: m * writesPerReq * PRICE.ddbWritePerM,
  };
  lines.total = Object.values(lines).reduce((a, b) => a + b, 0);
  for (const k in lines) lines[k] = Number(lines[k].toFixed(2));
  return lines;
}

const load = { requests: 30e6, durationSec: 0.12, memoryGb: 0.5, readsPerReq: 1, writesPerReq: 0.2 };
console.log("HTTP API:", monthly({ ...load, api: "http" }));
console.log("REST API total:", monthly({ ...load, api: "rest" }).total);`,
      expectedOutput: `HTTP API: { apiGateway: 30, lambdaRequests: 6, lambdaCompute: 24, dynamoReads: 3.75, dynamoWrites: 3.75, total: 67.5 }
REST API total: 142.5`,
      explanation: "At 30 million requests a month the whole stack costs tens of dollars and nothing when idle. API Gateway is the biggest line item, so choosing an HTTP API when you do not need REST-only features halves the bill. At sustained high throughput (hundreds of requests per second around the clock), compare with an ALB in front of Fargate, which has fixed hourly costs but no per-request fee.",
    },
  ],

  visualization: {
    id: "aws-serverless",
    caption: "Follow a request from API Gateway into Lambda and DynamoDB, then watch the change fan out as events to queues and consumers. Notice which hops are synchronous (the client waits) and which are asynchronous (retries, DLQs and idempotency apply).",
  },

  internals: `### What "at least once" really means

Every managed messaging service stores messages redundantly across AZs and only deletes them after the consumer acknowledges (SQS \`DeleteMessage\`, a successful Lambda return for event source mappings). If the consumer times out, crashes or the acknowledgement is lost, the message becomes visible again and is redelivered. Exactly-once *delivery* is impossible across a network; what you can achieve is **exactly-once processing** = at-least-once delivery + idempotent consumers.

### How Lambda pollers and retries behave

- **Synchronous** (API Gateway): no retry by Lambda; the client sees the error.
- **Asynchronous** (S3, SNS, EventBridge): Lambda queues the event internally and retries twice by default, then sends it to an on-failure **destination** or DLQ.
- **Event source mappings** (SQS, Kinesis, DynamoDB Streams): Lambda-managed pollers read batches. For SQS, failed messages reappear after the visibility timeout and go to the queue's DLQ after \`maxReceiveCount\`; use \`ReportBatchItemFailures\` so one bad message does not retry the whole batch. For streams, a failing batch blocks its shard until it succeeds, expires, or you configure bisect-on-error and a maximum retry count.

### How Step Functions keeps state

Standard workflows persist every state transition in a durable execution history, which is why they can run for a year, survive failures and show a visual audit trail, and also why they are billed per transition. Express workflows keep state in memory for speed and send history to CloudWatch Logs only if you enable it.

> [!NOTE]
> EventBridge delivers to targets with retries for up to 24 hours (185 attempts by default) and can send undeliverable events to a target DLQ. Archive and replay lets you re-send past events to fix a buggy consumer, another reason consumers must be idempotent.`,

  mistakes: [
    {
      title: "Writing to the database and then publishing an event (dual write)",
      explanation: "If the function times out or crashes between the two calls, the order exists but nobody hears about it (or the event is published for an order that was never saved). Use a DynamoDB stream, `TransactWriteItems` with an outbox item, or publish only from the stream.",
      wrong: {
        language: "javascript",
        code: `await ddb.send(new PutCommand({ TableName, Item: order }));
// crash here = order saved, event lost
await eventBridge.send(new PutEventsCommand({ Entries: [orderPlaced(order)] }));`,
      },
      right: {
        language: "javascript",
        code: `// Only write the order; the table's stream is the outbox.
await ddb.send(new PutCommand({ TableName, Item: order, ConditionExpression: "attribute_not_exists(pk)" }));
// An EventBridge Pipe (DynamoDB stream -> filter -> event bus) publishes OrderPlaced.`,
      },
    },
    {
      title: "Assuming each event arrives exactly once and in order",
      explanation: "Standard SQS, SNS and EventBridge can deliver duplicates and out of order. A consumer that increments a counter or sends an email on every delivery will double-count. Deduplicate on an event ID with a conditional write, and use version numbers or SQS FIFO message groups when order matters.",
    },
    {
      title: "Long synchronous chains of Lambda functions",
      explanation: "Lambda A calling Lambda B synchronously, which calls C, multiplies latency, pays for idle waiting in every function, compounds timeouts and fails as a whole. Use Step Functions for orchestration, or put a queue or event bus between services.",
    },
    {
      title: "Doing long work inside the API request",
      explanation: "API Gateway integrations time out after 29 seconds by default. Accept the request, persist it, return 202 with a status URL, and process asynchronously with SQS or Step Functions.",
    },
  ],

  bestPractices: [
    "Default to HTTP APIs; choose REST APIs only for features you need (WAF, usage plans, caching, request validation, private APIs).",
    "Make every consumer idempotent with an idempotency key and a conditional write (Powertools for AWS Lambda has a ready-made utility).",
    "Publish events from a transactional outbox or the table's stream rather than dual writes.",
    "Use Step Functions for multi-step processes that need retries, timeouts, compensation and visibility; use EventBridge choreography between bounded contexts.",
    "Give every asynchronous path a DLQ or on-failure destination with an alarm on its depth.",
    "Version event schemas, keep events backward compatible, and register them in the EventBridge schema registry.",
    "Deploy everything with SAM, CDK or CloudFormation; never click-ops production serverless resources.",
  ],

  interview: [
    {
      question: "How do you guarantee a payment is not charged twice when the payment Lambda receives duplicate events?",
      answer: "Delivery is at-least-once, so the consumer must be idempotent. Derive an idempotency key from the business identity (orderId) or event ID, and record it with a DynamoDB conditional put (`attribute_not_exists`) before performing the side effect, storing the result when done. Duplicates fail the condition and return the stored result. Also pass the same key to the payment provider as its idempotency key, and expire records with TTL after the redelivery window.",
      level: "intermediate",
    },
    {
      question: "When would you choose orchestration with Step Functions over choreography with EventBridge?",
      answer: "Orchestration when a business process has a defined order, needs retries, timeouts, compensations or human approval, and someone must see the state of each instance (order fulfilment, onboarding, sagas). Choreography when independent services react to facts and new consumers are added frequently without changing the producer (notifications, analytics, search indexing). Many systems use choreography between domains and orchestration inside each domain.",
      level: "advanced",
    },
    {
      question: "Explain the transactional outbox pattern and how you implement it on DynamoDB.",
      answer: "It avoids dual writes by recording the event in the same atomic write as the state change, then publishing asynchronously. On DynamoDB, either write an outbox item with `TransactWriteItems` and have a stream consumer publish it, or treat the table's DynamoDB Stream itself as the outbox and forward changes with EventBridge Pipes. Publishing is at-least-once, so consumers deduplicate.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "dedupe-consumer",
      title: "Make a consumer idempotent",
      difficulty: "easy",
      language: "javascript",
      prompt: "Events arrive at least once. Write `processDeliveries(deliveries)` where each delivery is `{ id, amount }`. Apply each **event ID** only once and return `{ processed, total }`: `processed` is the array of event IDs in the order they were first applied and `total` the sum of their amounts.",
      requirements: ["Track seen event IDs", "Ignore redeliveries", "Preserve first-seen order"],
      input: `processDeliveries([{ id: "a", amount: 5 }, { id: "a", amount: 5 }, { id: "b", amount: 2 }])`,
      expectedOutput: `{ processed: [ 'a', 'b' ], total: 7 }`,
      starter: `function processDeliveries(deliveries) {
  let total = 0;
  const processed = [];
  for (const d of deliveries) {
    processed.push(d.id);
    total += d.amount;
  }
  return { processed, total };
}
`,
      hints: [
        "You need a store of event IDs that have already been applied.",
        "A `Set` plays the role of the idempotency table: check `has` before applying, then `add`.",
      ],
      tests: [
        { description: "duplicate skipped", call: `processDeliveries([{ id: "a", amount: 5 }, { id: "a", amount: 5 }, { id: "b", amount: 2 }])`, expected: { processed: ["a", "b"], total: 7 } },
        { description: "no duplicates", call: `processDeliveries([{ id: "x", amount: 1 }, { id: "y", amount: 1 }])`, expected: { processed: ["x", "y"], total: 2 } },
        { description: "empty", call: `processDeliveries([])`, expected: { processed: [], total: 0 } },
        { description: "late redelivery after other events", call: `processDeliveries([{ id: "a", amount: 3 }, { id: "b", amount: 4 }, { id: "c", amount: 5 }, { id: "a", amount: 3 }, { id: "b", amount: 4 }])`, expected: { processed: ["a", "b", "c"], total: 12 }, hidden: true },
      ],
      solution: `function processDeliveries(deliveries) {
  const seen = new Set();
  const processed = [];
  let total = 0;
  for (const d of deliveries) {
    if (seen.has(d.id)) continue;
    seen.add(d.id);
    processed.push(d.id);
    total += d.amount;
  }
  return { processed, total };
}`,
      explanation: "Idempotency turns at-least-once delivery into exactly-once processing. In production the Set is a DynamoDB table written with a conditional put so it survives restarts and is shared by all concurrent Lambda instances.",
    },
    {
      kind: "code",
      id: "saga-log",
      title: "Compute a saga's execution log",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `sagaLog(steps, failAt)` where `steps` is an array of step names and `failAt` is the name of the step that fails (or `null`). Return an array of log lines: `\"do <step>\"` for each step that succeeds, `\"fail <step>\"` for the failing step (execution stops there), then `\"undo <step>\"` for every previously **succeeded** step in **reverse** order.",
      requirements: ["Run steps in order", "Stop at the failing step", "Compensate completed steps in reverse order", "Do not compensate the failed step"],
      input: `sagaLog(["reserve", "charge", "ship"], "ship")`,
      expectedOutput: `[ 'do reserve', 'do charge', 'fail ship', 'undo charge', 'undo reserve' ]`,
      starter: `function sagaLog(steps, failAt) {
  const log = [];
  for (const s of steps) {
    if (s === failAt) { log.push("fail " + s); break; }
    log.push("do " + s);
  }
  return log;
}
`,
      hints: [
        "Keep a list of the steps that completed successfully.",
        "On failure, iterate that list from the end to the start and push `undo` lines, then return.",
      ],
      tests: [
        { description: "fails at last step", call: `sagaLog(["reserve", "charge", "ship"], "ship")`, expected: ["do reserve", "do charge", "fail ship", "undo charge", "undo reserve"] },
        { description: "no failure", call: `sagaLog(["a", "b"], null)`, expected: ["do a", "do b"] },
        { description: "fails at first step", call: `sagaLog(["a", "b", "c"], "a")`, expected: ["fail a"] },
        { description: "fails in the middle", call: `sagaLog(["a", "b", "c", "d"], "c")`, expected: ["do a", "do b", "fail c", "undo b", "undo a"], hidden: true },
      ],
      solution: `function sagaLog(steps, failAt) {
  const log = [];
  const done = [];
  for (const s of steps) {
    if (s === failAt) {
      log.push("fail " + s);
      for (let i = done.length - 1; i >= 0; i--) log.push("undo " + done[i]);
      return log;
    }
    log.push("do " + s);
    done.push(s);
  }
  return log;
}`,
      explanation: "A saga keeps the system consistent without a distributed transaction: each committed local step is undone by its compensating action in reverse order. Step Functions implements this with `Catch` transitions into compensation states.",
    },
    {
      kind: "self-check",
      id: "sam-event-driven",
      title: "Design an event-driven order pipeline as code",
      difficulty: "hard",
      language: "yaml",
      prompt: "Write an AWS SAM template (or describe it resource by resource) for: an HTTP API `POST /orders` backed by a Lambda that writes to a DynamoDB table with streams enabled; an EventBridge Pipe (or stream-triggered Lambda) that publishes `OrderPlaced` to a custom event bus; an EventBridge rule routing `OrderPlaced` to an SQS queue with a DLQ; and a payment Lambda consuming the queue with partial batch failure reporting.",
      requirements: ["HTTP API + Lambda + DynamoDB with stream", "Event publication from the stream (outbox)", "Custom event bus and rule with an event pattern", "SQS queue with redrive policy to a DLQ", "Payment Lambda event source mapping with ReportBatchItemFailures", "Least-privilege policies per function"],
      hints: [
        "SAM function events support `HttpApi` and `SQS` types; Pipes use `AWS::Pipes::Pipe`.",
        "The SQS queue needs a queue policy allowing `events.amazonaws.com` to send messages, scoped with `aws:SourceArn` to the rule.",
      ],
      checklist: [
        "Table has `StreamSpecification` with NEW_IMAGE (or NEW_AND_OLD_IMAGES)",
        "Event publication does not happen as a second write inside the API Lambda",
        "Rule event pattern matches `source` and `detail-type: OrderPlaced` on the custom bus",
        "Queue has `RedrivePolicy` with `maxReceiveCount` and a DLQ, and the visibility timeout is at least 6x the payment function timeout",
        "Payment function's SQS event has `FunctionResponseTypes: [ReportBatchItemFailures]`",
        "Each function's policy grants only the actions and resources it uses",
      ],
      solution: `Transform: AWS::Serverless-2016-10-31
Resources:
  OrdersTable:
    Type: AWS::DynamoDB::Table
    Properties:
      BillingMode: PAY_PER_REQUEST
      AttributeDefinitions: [{ AttributeName: pk, AttributeType: S }]
      KeySchema: [{ AttributeName: pk, KeyType: HASH }]
      StreamSpecification: { StreamViewType: NEW_IMAGE }
  OrdersBus:
    Type: AWS::Events::EventBus
    Properties: { Name: orders }
  CreateOrderFn:
    Type: AWS::Serverless::Function
    Properties:
      Runtime: nodejs24.x
      Handler: create-order.handler
      Policies: [{ DynamoDBWritePolicy: { TableName: !Ref OrdersTable } }]
      Events: { Api: { Type: HttpApi, Properties: { Path: /orders, Method: post } } }
  OrderPlacedPipe:
    Type: AWS::Pipes::Pipe
    Properties:
      RoleArn: !GetAtt PipeRole.Arn   # dynamodb:GetRecords/GetShardIterator/DescribeStream/ListStreams + events:PutEvents
      Source: !GetAtt OrdersTable.StreamArn
      SourceParameters:
        DynamoDBStreamParameters: { StartingPosition: LATEST }
        FilterCriteria: { Filters: [{ Pattern: '{"eventName":["INSERT"]}' }] }
      Target: !GetAtt OrdersBus.Arn
      TargetParameters:
        EventBridgeEventBusParameters: { Source: shop.orders, DetailType: OrderPlaced }
  PaymentsDLQ:
    Type: AWS::SQS::Queue
  PaymentsQueue:
    Type: AWS::SQS::Queue
    Properties:
      VisibilityTimeout: 180
      RedrivePolicy: { deadLetterTargetArn: !GetAtt PaymentsDLQ.Arn, maxReceiveCount: 5 }
  OrderPlacedRule:
    Type: AWS::Events::Rule
    Properties:
      EventBusName: !Ref OrdersBus
      EventPattern: { source: [shop.orders], detail-type: [OrderPlaced] }
      Targets: [{ Id: payments, Arn: !GetAtt PaymentsQueue.Arn }]
  PaymentsQueuePolicy:
    Type: AWS::SQS::QueuePolicy
    Properties:
      Queues: [!Ref PaymentsQueue]
      PolicyDocument:
        Statement:
          - Effect: Allow
            Principal: { Service: events.amazonaws.com }
            Action: sqs:SendMessage
            Resource: !GetAtt PaymentsQueue.Arn
            Condition: { ArnEquals: { aws:SourceArn: !GetAtt OrderPlacedRule.Arn } }
  PaymentFn:
    Type: AWS::Serverless::Function
    Properties:
      Runtime: nodejs24.x
      Handler: payment.handler
      Timeout: 30
      Policies: [{ DynamoDBCrudPolicy: { TableName: !Ref IdempotencyTable } }]
      Events:
        Queue:
          Type: SQS
          Properties:
            Queue: !GetAtt PaymentsQueue.Arn
            BatchSize: 10
            FunctionResponseTypes: [ReportBatchItemFailures]
  IdempotencyTable:
    Type: AWS::DynamoDB::Table
    Properties:
      BillingMode: PAY_PER_REQUEST
      AttributeDefinitions: [{ AttributeName: id, AttributeType: S }]
      KeySchema: [{ AttributeName: id, KeyType: HASH }]
      TimeToLiveSpecification: { AttributeName: expiration, Enabled: true }
  # PipeRole omitted for brevity: trust pipes.amazonaws.com, allow stream reads and events:PutEvents on OrdersBus`,
      explanation: "The table stream acts as the outbox, so the API Lambda only does one write. EventBridge decouples producers from consumers; the queue buffers payments, the DLQ catches poison messages, partial batch responses avoid reprocessing good messages, and the idempotency table makes duplicate deliveries harmless.",
    },
  ],

  quiz: [
    {
      id: "q-http-vs-rest",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A public API must be protected by AWS WAF and offer per-customer API keys with usage quotas. Which API Gateway type fits?",
      options: ["HTTP API", "REST API", "WebSocket API", "Either; they have identical features"],
      answer: 1,
      optionNotes: ["HTTP APIs do not support usage plans/API keys or direct WAF association.", null, "WebSocket APIs are for bidirectional connections.", "HTTP APIs are cheaper because they have fewer features."],
      explanation: "REST APIs support usage plans, API keys, WAF, caching and request validation. HTTP APIs are cheaper and faster but lack these.",
    },
    {
      id: "q-express-vs-standard",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "An order-fulfilment workflow waits up to 3 days for a warehouse confirmation. Which Step Functions workflow type do you use?",
      options: ["Express, because it is cheaper", "Standard, because it runs up to one year with durable history", "Express with a 3-day timeout", "Neither; use a Lambda that sleeps"],
      answer: 1,
      explanation: "Express workflows are limited to five minutes. Standard workflows run up to one year and support `.waitForTaskToken` callbacks without paying for idle time.",
    },
    {
      id: "q-at-least-once",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Because EventBridge retries failed deliveries, a target may receive the same event more than once.",
      answer: true,
      explanation: "EventBridge, SNS, SQS standard and Lambda async invocations are at-least-once. Consumers must be idempotent.",
    },
    {
      id: "q-dual-write-bug",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "What is the main correctness problem in this handler?",
      code: {
        language: "javascript",
        code: `export const handler = async (event) => {
  const order = JSON.parse(event.body);
  await ddb.send(new PutCommand({ TableName, Item: order }));
  await eb.send(new PutEventsCommand({ Entries: [toOrderPlaced(order)] }));
  return { statusCode: 201 };
};`,
      },
      options: ["PutEvents is not allowed from Lambda", "A crash or timeout between the two calls leaves the order saved but the event never published", "DynamoDB writes are eventually consistent so the event arrives first", "The handler should return 200 instead of 201"],
      answer: 1,
      explanation: "This is the dual-write problem. Use a transactional outbox: the table's stream (with EventBridge Pipes) or an outbox item in the same transaction.",
    },
    {
      id: "q-saga-order",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "In a saga with steps reserve → charge → ship, `ship` fails. Which step is compensated first? (one word)",
      accepted: ["charge"],
      explanation: "Compensations run in reverse order of completion: undo `charge` (refund), then `reserve` (release stock). The failed `ship` committed nothing.",
    },
    {
      id: "q-choreography",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about choreography are true? (Select all that apply)",
      options: ["New consumers can be added without changing the producer", "The end-to-end flow is explicit in one definition", "It needs good tracing and an event catalogue to understand the flow", "It is implemented with EventBridge rules or SNS subscriptions"],
      answers: [0, 2, 3],
      explanation: "In choreography the flow is implicit, spread across subscriptions. An explicit flow definition is the hallmark of orchestration (Step Functions).",
    },
  ],

  recap: [
    "Serverless = managed, auto-scaling, pay-per-use building blocks; event-driven = components communicate through immutable events.",
    "API Gateway HTTP APIs are cheaper and faster; REST APIs add WAF, usage plans, caching and validation.",
    "Choreography (EventBridge) decouples domains; orchestration (Step Functions Standard or Express) makes processes explicit, with retries and compensation.",
    "Sagas replace distributed transactions with local steps plus compensations executed in reverse.",
    "Delivery is at-least-once: idempotent consumers plus a transactional outbox give exactly-once effects without lost events.",
    "Design UIs and APIs for eventual consistency, and deploy everything with SAM, CDK or CloudFormation.",
  ],

  flashcards: [
    { id: "fc-outbox", kind: "concept", front: "What problem does the transactional outbox solve?", back: "The dual write: saving state and publishing an event atomically. The event is recorded in the same transaction (or captured from the table stream) and relayed later." },
    { id: "fc-idem", kind: "definition", front: "Idempotent consumer", back: "Processing the same message N times has the same effect as once, usually via an idempotency key stored with a conditional write." },
    { id: "fc-sfn", kind: "concept", front: "Step Functions Standard vs Express", back: "Standard: up to 1 year, exactly-once steps, full history, per-transition pricing. Express: up to 5 minutes, high rate, per-request/duration pricing, at-least-once when async." },
    { id: "fc-http-rest", kind: "interview", front: "When pick a REST API over an HTTP API?", back: "When you need WAF, usage plans/API keys, caching, request validation, mapping templates or private APIs." },
    { id: "fc-dual", kind: "mistake", front: "Why not `put item` then `put event` in one Lambda?", back: "A crash between them loses the event (or publishes for unsaved data). Publish from the stream/outbox instead." },
  ],

  references: [
    { label: "AWS Serverless Application Lens (Well-Architected)", url: "https://docs.aws.amazon.com/wellarchitected/latest/serverless-applications-lens/welcome.html" },
    { label: "Choosing between REST APIs and HTTP APIs", url: "https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-vs-rest.html" },
    { label: "Step Functions: Standard vs Express workflows", url: "https://docs.aws.amazon.com/step-functions/latest/dg/choosing-workflow-type.html" },
    { label: "Saga pattern (AWS Prescriptive Guidance)", url: "https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/saga.html" },
    { label: "Transactional outbox pattern (AWS Prescriptive Guidance)", url: "https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html" },
    { label: "Powertools for AWS Lambda (TypeScript): Idempotency", url: "https://docs.powertools.aws.dev/lambda/typescript/latest/features/idempotency/" },
    { label: "AWS SAM Developer Guide", url: "https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/what-is-sam.html" },
  ],
};

export default serverlessAndEventDrivenArchitecture;
