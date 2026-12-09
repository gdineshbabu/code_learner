import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: AWS Lambda                                                        */
/* -------------------------------------------------------------------------- */

const awsLambda: Lesson = {
  slug: "aws-lambda",
  title: "AWS Lambda: Execution Environments, Cold Starts, Concurrency and Cost",
  level: "intermediate",
  minutes: 45,
  summary: "Run code without servers: how Lambda creates and reuses execution environments, what causes cold starts, how concurrency and throttling work, and how to estimate the bill.",
  objectives: [
    "Write a Lambda handler and explain what runs during init vs invoke",
    "Explain cold starts and the tools that reduce them (SnapStart, provisioned concurrency)",
    "Compute required concurrency from request rate and duration, and predict throttling",
    "Estimate monthly cost from requests, duration, memory and architecture",
    "Choose between synchronous, asynchronous and event-source-mapping invocations",
  ],
  keyConcepts: ["Handler", "Execution environment", "Init vs invoke phase", "Cold start", "Concurrency", "Reserved and provisioned concurrency", "GB-seconds", "Invocation models", "SnapStart"],

  what: `**AWS Lambda** runs your function code in response to events without you provisioning or managing servers. You upload code (a zip or a container image up to 10 GB), choose a **runtime** (Node.js, Python, Java, .NET, Ruby, or a custom runtime) and a **memory size** (128 MB to 10,240 MB), and connect **triggers** such as API Gateway, S3, SQS or EventBridge.

Lambda creates **execution environments** (lightweight Firecracker micro-VMs) on demand, runs your **handler** function once per event, scales out automatically by adding environments, and bills per request plus per millisecond of compute, scaled by memory. When there are no events, there is nothing running and nothing to pay for compute.`,

  why: `Many workloads are event-shaped: an image is uploaded, an HTTP request arrives, a message lands in a queue, a nightly schedule fires. Running servers 24/7 for them wastes money and operational effort: patching, scaling, capacity planning.

Lambda removes that work:

- **No servers to manage:** AWS patches the OS and managed runtimes.
- **Scales automatically** from zero to thousands of concurrent executions.
- **Pay per use:** idle costs nothing, which suits spiky and low-traffic workloads.
- **Native integrations** with more than 200 AWS event sources.

The trade-offs (cold starts, a 15-minute maximum duration, concurrency limits, and cost at very high steady throughput) are exactly what this lesson teaches you to quantify.`,

  how: `Each execution environment goes through a lifecycle:

1. **Init phase** (a *cold start*): Lambda allocates a micro-VM, downloads your code, starts the runtime and runs your **init code**, everything outside the handler (imports, SDK clients, database connections). Init can take from under 100 ms (small Node.js/Python functions) to several seconds (large Java apps).
2. **Invoke phase:** the runtime calls your handler with the \`event\` and a \`context\`. The environment handles **one request at a time**.
3. **Reuse:** after the handler returns, the environment is *frozen* and kept warm for a while; the next event may reuse it (a *warm start*), skipping init. Globals and \`/tmp\` survive between invocations in the same environment.
4. **Shutdown:** idle environments are eventually reclaimed.

Because each environment serves one request at a time, **concurrency** (the number of environments busy at once) is approximately:

\`concurrency = requests per second × average duration in seconds\`

100 requests per second that take 200 ms each need about 20 concurrent environments. Beyond your account's concurrency quota (1,000 per Region by default, raisable) requests are **throttled** (HTTP 429 for synchronous calls).`,

  subtopics: [
    {
      title: "The handler and the init/invoke split",
      body: `Put expensive, reusable work **outside** the handler so it runs once per environment, not once per request: creating SDK clients, loading configuration, opening database connections (through RDS Proxy for relational databases).

Do **not** keep request-specific data in globals: a warm environment will serve the next, unrelated request with the same memory. \`/tmp\` (512 MB by default, configurable up to 10 GB) is also per environment and not shared between concurrent executions.

> [!NOTE]
> Since August 2025, the init phase is billed the same way as invoke duration for on-demand functions using managed runtimes (previously it was often free). Fast, lean initialisation now saves money as well as latency.`,
      code: {
        language: "javascript",
        filename: "index.mjs",
        code: `import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand } from "@aws-sdk/lib-dynamodb";

// INIT phase: runs once per execution environment (cold start)
const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE = process.env.TABLE_NAME;

// INVOKE phase: runs for every event
export const handler = async (event) => {
  const id = event.pathParameters?.id;
  const { Item } = await db.send(new GetCommand({ TableName: TABLE, Key: { pk: id } }));
  return Item
    ? { statusCode: 200, body: JSON.stringify(Item) }
    : { statusCode: 404, body: JSON.stringify({ message: "Not found" }) };
};`,
      },
    },
    {
      title: "Invocation models",
      body: `| Model | Examples | Who retries | Error handling |
|---|---|---|---|
| **Synchronous** | API Gateway, ALB, SDK \`Invoke\` | The caller | Error returned to caller |
| **Asynchronous** | S3, SNS, EventBridge | Lambda: 2 retries by default, with backoff | On-failure destination or DLQ |
| **Event source mapping (poller)** | SQS, Kinesis, DynamoDB Streams, Kafka | Lambda's poller | SQS redrive to DLQ; streams: bisect batch, max retry age, partial batch responses |

Because async and poll-based sources deliver **at least once**, handlers must be **idempotent**: processing the same event twice must not double-charge a customer. The Architecture module shows idempotency patterns.`,
    },
    {
      title: "Concurrency controls and scaling",
      body: `- **Account concurrency quota:** 1,000 concurrent executions per Region by default (soft limit, shared by all functions).
- **Reserved concurrency:** guarantees a function a slice of the pool *and* caps it at that number. Setting it to 0 disables the function, a useful emergency brake. Capping a function also protects a fragile downstream database.
- **Provisioned concurrency:** keeps N environments initialised and ready, eliminating cold starts for that many concurrent requests. It is billed per hour whether used or not.
- **Scaling rate:** each function can add up to 1,000 concurrent executions every 10 seconds (the model since late 2023), until the account quota is reached.`,
    },
    {
      title: "Cold starts and how to reduce them",
      body: `Cold starts affect only the requests that land on a brand-new environment: typically under 1% for steady traffic, more for spiky or low-volume traffic.

Ways to reduce them:

1. **Keep packages small** and lazy-load rarely used modules; tree-shake with esbuild.
2. **More memory = more CPU** (1,769 MB ≈ 1 full vCPU), so init and invoke both run faster.
3. **SnapStart** (Java, Python, .NET): Lambda snapshots the initialised environment at publish time and restores it, cutting init from seconds to a few hundred milliseconds.
4. **Provisioned concurrency** for latency-critical paths with predictable traffic.
5. Avoid VPC worries from the past: since 2019, VPC-attached functions use shared Hyperplane ENIs created at configuration time, so VPC attachment no longer adds seconds to cold starts.`,
    },
    {
      title: "Pricing model",
      body: `Approximate us-east-1 prices (check current pricing for your Region):

- **Requests:** $0.20 per 1 million.
- **Duration:** $0.0000166667 per GB-second on x86, about 20% less on Arm/Graviton (\`arm64\`), billed in 1 ms increments.
- **Free tier:** 1 million requests and 400,000 GB-seconds per month.
- **Provisioned concurrency:** a lower duration rate plus an hourly charge for the configured environments.

GB-seconds = invocations × duration (s) × memory (GB). A 512 MB function running 100 ms uses 0.05 GB-s per invocation. Because CPU scales with memory, raising memory can make a CPU-bound function *cheaper* by cutting duration more than proportionally; tools like **AWS Lambda Power Tuning** find the sweet spot.`,
    },
  ],

  syntax: {
    body: "Deploying a function with the AWS SAM CLI template (non-runnable). SAM is a CloudFormation extension for serverless resources:",
    code: {
      language: "yaml",
      filename: "template.yaml",
      code: `AWSTemplateFormatVersion: "2010-09-09"
Transform: AWS::Serverless-2016-10-31
Resources:
  GetProductFunction:
    Type: AWS::Serverless::Function
    Properties:
      Runtime: nodejs22.x
      Architectures: [arm64]
      Handler: index.handler
      CodeUri: src/
      MemorySize: 512
      Timeout: 10
      ReservedConcurrentExecutions: 100   # cap to protect the database
      Environment:
        Variables:
          TABLE_NAME: !Ref ProductsTable
      Policies:
        - DynamoDBReadPolicy: { TableName: !Ref ProductsTable }
      Events:
        Api:
          Type: HttpApi
          Properties: { Path: /products/{id}, Method: GET }`,
    },
  },

  examples: [
    {
      id: "environment-reuse",
      title: "Init runs once per environment, the handler once per event",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Simulates how Lambda reuses an execution environment.
function createEnvironment(id) {
  // ---- INIT phase (module scope in a real function) ----
  console.log("[env " + id + "] init: create SDK client, load config");
  let invocations = 0;
  const cache = new Map();

  // ---- handler ----
  return function handler(event) {
    invocations++;
    const cached = cache.has(event.productId);
    if (!cached) cache.set(event.productId, { id: event.productId, price: 10 });
    return "[env " + id + "] invocation " + invocations + " product " + event.productId + (cached ? " (cache hit)" : " (cache miss)");
  };
}

const env1 = createEnvironment(1);         // cold start
console.log(env1({ productId: "p1" }));
console.log(env1({ productId: "p1" }));    // warm start, same memory
console.log(env1({ productId: "p2" }));
const env2 = createEnvironment(2);         // concurrent request -> new environment
console.log(env2({ productId: "p1" }));`,
      expectedOutput: `[env 1] init: create SDK client, load config
[env 1] invocation 1 product p1 (cache miss)
[env 1] invocation 2 product p1 (cache hit)
[env 1] invocation 3 product p2 (cache miss)
[env 2] init: create SDK client, load config
[env 2] invocation 1 product p1 (cache miss)`,
      explanation: "Init code runs once per environment; state in module scope survives across invocations in that environment, which is why caching clients and configuration there is a best practice. Each concurrent environment has its own memory, so `env 2` starts with an empty cache. Never assume a warm environment or rely on global state for correctness.",
    },
    {
      id: "concurrency-throttling",
      title: "Concurrency, quotas and throttling",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function concurrencyNeeded(rps, avgDurationMs) {
  return Math.ceil(rps * (avgDurationMs / 1000));
}

function throttledPercent(rps, avgDurationMs, limit) {
  const needed = concurrencyNeeded(rps, avgDurationMs);
  if (needed <= limit) return 0;
  return Math.round(((needed - limit) / needed) * 100);
}

const scenarios = [
  { name: "API, 500 rps x 120 ms", rps: 500, ms: 120 },
  { name: "API, 2000 rps x 300 ms", rps: 2000, ms: 300 },
  { name: "Slow DB, 500 rps x 2500 ms", rps: 500, ms: 2500 },
];

for (const s of scenarios) {
  const needed = concurrencyNeeded(s.rps, s.ms);
  console.log(s.name.padEnd(27), "needs", String(needed).padStart(4), "| throttled at limit 1000:", throttledPercent(s.rps, s.ms, 1000) + "%");
}`,
      expectedOutput: `API, 500 rps x 120 ms       needs   60 | throttled at limit 1000: 0%
API, 2000 rps x 300 ms      needs  600 | throttled at limit 1000: 0%
Slow DB, 500 rps x 2500 ms  needs 1250 | throttled at limit 1000: 20%`,
      explanation: "Concurrency depends on duration as much as on traffic. The third scenario has the same request rate as the first, but a slow downstream makes each request occupy an environment 20 times longer, exceeding the default 1,000 quota. Fixing latency (or caching) can be more effective than raising the quota. Remember the quota is shared by every function in the Region and account.",
    },
    {
      id: "cost-estimator",
      title: "Monthly cost estimator with free tier and Graviton",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Approximate us-east-1 prices
const PRICE_PER_MILLION_REQUESTS = 0.20;
const PRICE_PER_GB_SECOND = { x86_64: 0.0000166667, arm64: 0.0000133334 };
const FREE_REQUESTS = 1_000_000;
const FREE_GB_SECONDS = 400_000;

function monthlyCost({ requests, avgMs, memoryMb, arch = "x86_64", freeTier = true }) {
  const gbSeconds = requests * (avgMs / 1000) * (memoryMb / 1024);
  const billableRequests = Math.max(0, requests - (freeTier ? FREE_REQUESTS : 0));
  const billableGbs = Math.max(0, gbSeconds - (freeTier ? FREE_GB_SECONDS : 0));
  const requestCost = (billableRequests / 1_000_000) * PRICE_PER_MILLION_REQUESTS;
  const computeCost = billableGbs * PRICE_PER_GB_SECOND[arch];
  return { gbSeconds: Math.round(gbSeconds), total: Number((requestCost + computeCost).toFixed(2)) };
}

console.log("Small API (3M req, 80 ms, 256 MB):", monthlyCost({ requests: 3e6, avgMs: 80, memoryMb: 256 }));
console.log("Busy API (100M req, 120 ms, 1024 MB, x86):", monthlyCost({ requests: 1e8, avgMs: 120, memoryMb: 1024 }));
console.log("Busy API on arm64:", monthlyCost({ requests: 1e8, avgMs: 120, memoryMb: 1024, arch: "arm64" }));`,
      expectedOutput: `Small API (3M req, 80 ms, 256 MB): { gbSeconds: 60000, total: 0.4 }
Busy API (100M req, 120 ms, 1024 MB, x86): { gbSeconds: 12000000, total: 213.13 }
Busy API on arm64: { gbSeconds: 12000000, total: 174.47 }`,
      explanation: "The small API is almost free: its compute fits within the free tier and it pays only for 2 million requests. The busy API is dominated by GB-seconds, so duration and memory matter most; switching to arm64 saves about 18% here with no code changes for interpreted runtimes. At very high, steady throughput, compare against containers on Fargate or EC2, which can become cheaper.",
    },
    {
      id: "cold-start-sim",
      title: "Real-world: counting cold starts for a bursty workload",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Requests arrive at given times (ms) and each takes 'duration' ms.
// Idle environments are reused; if none is free, a new one cold-starts.
function simulate(arrivals, { duration, initMs, provisioned = 0 }) {
  const busyUntil = Array(provisioned).fill(0); // pre-initialised environments
  let cold = 0;
  for (const t of arrivals) {
    const free = busyUntil.findIndex((until) => until <= t);
    if (free !== -1) {
      busyUntil[free] = t + duration;
    } else {
      cold++;
      busyUntil.push(t + initMs + duration);
    }
  }
  return { environments: busyUntil.length, coldStarts: cold, coldPct: Math.round((cold / arrivals.length) * 100) + "%" };
}

// 40 requests: a burst of 20 at t=0..19 ms, then 20 spread over 2 seconds
const burst = Array.from({ length: 20 }, (_, i) => i);
const steady = Array.from({ length: 20 }, (_, i) => 1000 + i * 100);
const arrivals = [...burst, ...steady];

console.log("on-demand:          ", simulate(arrivals, { duration: 150, initMs: 400 }));
console.log("10 provisioned envs:", simulate(arrivals, { duration: 150, initMs: 400, provisioned: 10 }));`,
      expectedOutput: `on-demand:           { environments: 20, coldStarts: 20, coldPct: '50%' }
10 provisioned envs: { environments: 20, coldStarts: 10, coldPct: '25%' }`,
      explanation: "A burst of simultaneous requests forces one new environment per concurrent request, so every request in the burst is a cold start. The steady requests afterwards reuse warm environments. Provisioned concurrency absorbs the first 10 concurrent requests without init. In production, measure cold starts with the `Init Duration` field in REPORT log lines or with X-Ray, and size provisioned concurrency for the latency-sensitive share of traffic only.",
    },
  ],

  visualization: {
    id: "aws-serverless",
    caption: "Send requests through API Gateway to Lambda and DynamoDB. Watch new execution environments cold-start under bursts, and warm environments being reused for the following requests.",
  },

  internals: `### Firecracker micro-VMs

Each execution environment runs inside a **Firecracker** micro-VM: a minimal KVM-based virtual machine monitor written in Rust that boots in around 125 ms with a few MB of overhead. Micro-VMs are packed densely onto Lambda worker hosts. Environments are never shared between functions or accounts.

### The invoke path

1. A **frontend** service receives the invoke request, authenticates it and looks up the function configuration.
2. A **placement/assignment** service finds an idle warm environment for that function version, or asks a worker to create a new one (cold start).
3. The runtime inside the environment polls the local **Runtime API** (\`/runtime/invocation/next\`) for the event, runs the handler and posts the response back.

For asynchronous invocations, the frontend writes the event to an **internal queue** and returns 202 immediately; a poller later invokes the function and manages retries and destinations.

### Logs and metrics

Each invocation ends with a \`REPORT\` log line: \`Duration\`, \`Billed Duration\`, \`Memory Size\`, \`Max Memory Used\` and, on cold starts, \`Init Duration\`. CloudWatch metrics include \`Invocations\`, \`Errors\`, \`Throttles\`, \`Duration\`, \`ConcurrentExecutions\`, and for async sources \`AsyncEventAge\`.

> [!NOTE]
> Lambda limits worth remembering: 15-minute maximum timeout, 10,240 MB memory, 6 MB synchronous request/response payload, 250 MB unzipped deployment package (10 GB for container images), and up to 10 GB of ephemeral \`/tmp\`.`,

  mistakes: [
    {
      title: "Creating clients and connections inside the handler",
      explanation: "Creating an SDK client or database connection per invocation adds latency to every request and can exhaust database connections. Create them once in module scope.",
      wrong: { language: "javascript", code: `export const handler = async (event) => {\n  const client = new DynamoDBClient({}); // every invocation\n  // ...\n};` },
      right: { language: "javascript", code: `const client = new DynamoDBClient({}); // once per environment\nexport const handler = async (event) => {\n  // reuse client\n};` },
    },
    {
      title: "Connecting thousands of Lambda environments directly to a relational database",
      explanation: "Every concurrent environment opens its own connections. A burst to 1,000 concurrent executions can exhaust a database's connection limit. Use RDS Proxy (connection pooling), cap the function with reserved concurrency, or use DynamoDB.",
    },
    {
      title: "Non-idempotent handlers for async or queue events",
      explanation: "Async invocations retry on error and SQS delivers at least once, so the same event can be processed twice. Use an idempotency key (e.g. the order ID) with a conditional write, or a library such as Powertools for AWS Lambda's idempotency utility.",
    },
    {
      title: "Lambda timeout longer than the SQS visibility timeout",
      explanation: "If the function can run longer than the queue's visibility timeout, the message becomes visible again and is processed twice in parallel. AWS recommends a visibility timeout of at least six times the function timeout.",
    },
  ],

  bestPractices: [
    "Initialise SDK clients, configuration and connections outside the handler; keep handlers stateless.",
    "Choose arm64 unless a dependency requires x86; tune memory with Lambda Power Tuning.",
    "Use reserved concurrency to protect downstream systems and provisioned concurrency or SnapStart only where latency matters.",
    "Make every handler idempotent and configure DLQs or on-failure destinations for async sources.",
    "Grant each function its own least-privilege execution role.",
    "Use structured JSON logs and Powertools for AWS Lambda for logging, metrics and tracing.",
  ],

  interview: [
    {
      question: "What is a Lambda cold start and how do you reduce it?",
      answer: "A cold start happens when no idle execution environment exists: Lambda must create a micro-VM, load the code, start the runtime and run init code before the handler. Reduce it with smaller packages and lazy loading, more memory (more CPU), arm64, SnapStart for Java/Python/.NET, and provisioned concurrency for latency-critical, predictable traffic.",
      level: "intermediate",
    },
    {
      question: "How many concurrent executions does a function need at 300 requests per second with a 400 ms average duration?",
      answer: "Concurrency ≈ rps × duration = 300 × 0.4 = 120. Each environment handles one request at a time, so about 120 environments are busy at steady state. Spikes in duration (slow downstream) increase concurrency even when traffic is flat.",
      level: "beginner",
    },
    {
      question: "Reserved vs provisioned concurrency?",
      answer: "Reserved concurrency sets aside part of the account's concurrency pool for a function and also caps it at that value; it costs nothing extra and does not pre-warm. Provisioned concurrency keeps a number of environments initialised so requests skip cold starts; it is billed per hour. You can use both: provisioned for warm capacity, reserved as an upper bound.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "lambda-cost",
      title: "Lambda monthly cost calculator",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `lambdaMonthlyCost({ requests, avgMs, memoryMb, arch })` returning the monthly cost in dollars rounded to 2 decimals (a number), **ignoring the free tier**. Prices: $0.20 per million requests; per GB-second $0.0000166667 for `\"x86_64\"` and $0.0000133334 for `\"arm64\"`. Duration is billed per millisecond, so first round `avgMs` **up** to a whole number of milliseconds.",
      requirements: ["GB-seconds = requests × ceil(avgMs)/1000 × memoryMb/1024", "Add request cost", "Select price by architecture", "Round to 2 decimals"],
      input: `lambdaMonthlyCost({ requests: 1e6, avgMs: 100, memoryMb: 1024, arch: "x86_64" })`,
      expectedOutput: "1.87",
      starter: `function lambdaMonthlyCost({ requests, avgMs, memoryMb, arch }) {
  const requestCost = (requests / 1e6) * 0.2;
  return Math.round(requestCost * 100) / 100;
}
`,
      hints: [
        "1M requests × 0.1 s × 1 GB = 100,000 GB-s.",
        "100,000 × 0.0000166667 ≈ 1.67, plus $0.20 for requests.",
        "Use `Math.ceil(avgMs)` before converting to seconds.",
      ],
      tests: [
        { description: "1M requests, 100 ms, 1 GB, x86", call: `lambdaMonthlyCost({ requests: 1e6, avgMs: 100, memoryMb: 1024, arch: "x86_64" })`, expected: 1.87 },
        { description: "same on arm64", call: `lambdaMonthlyCost({ requests: 1e6, avgMs: 100, memoryMb: 1024, arch: "arm64" })`, expected: 1.53 },
        { description: "rounds duration up to whole ms", call: `lambdaMonthlyCost({ requests: 1e7, avgMs: 49.2, memoryMb: 512, arch: "x86_64" })`, expected: 6.17 },
        { description: "zero requests", call: `lambdaMonthlyCost({ requests: 0, avgMs: 100, memoryMb: 128, arch: "arm64" })`, expected: 0, hidden: true },
      ],
      solution: `function lambdaMonthlyCost({ requests, avgMs, memoryMb, arch }) {
  const pricePerGbSecond = arch === "arm64" ? 0.0000133334 : 0.0000166667;
  const gbSeconds = requests * (Math.ceil(avgMs) / 1000) * (memoryMb / 1024);
  const total = (requests / 1e6) * 0.2 + gbSeconds * pricePerGbSecond;
  return Math.round(total * 100) / 100;
}`,
      explanation: "Lambda's compute charge is proportional to memory × billed duration, which is why both memory tuning and latency improvements reduce cost. Rounding to the next millisecond mirrors billing granularity (it was 100 ms before December 2020).",
    },
    {
      kind: "code",
      id: "throttle-check",
      title: "Predict throttling with reserved concurrency",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `capacityReport(functions, accountLimit)` where `functions` is an array of `{ name, rps, avgMs, reserved }` (`reserved` may be `undefined`). Each function needs `ceil(rps × avgMs / 1000)` concurrency. Functions with `reserved` get exactly that pool. All other functions share `accountLimit - sum(reserved) - 100` (AWS keeps 100 unreserved), **in array order**, first come first served. Return an object mapping each name to the number of throttled concurrent requests (0 if none).",
      requirements: ["Compute needed concurrency per function", "Reserved functions are limited to their reservation", "Unreserved functions share the remainder in order", "Return throttled counts by name"],
      input: `capacityReport([{ name: "api", rps: 100, avgMs: 200 }], 1000)`,
      expectedOutput: "{ api: 0 }",
      starter: `function capacityReport(functions, accountLimit) {
  const result = {};
  for (const f of functions) result[f.name] = 0;
  return result;
}
`,
      hints: [
        "First sum all `reserved` values to compute the shared pool.",
        "For reserved functions: throttled = max(0, needed − reserved).",
        "For others: take `min(needed, remaining)` from the shared pool and throttle the rest.",
      ],
      tests: [
        { description: "single small function", call: `capacityReport([{ name: "api", rps: 100, avgMs: 200 }], 1000)`, expected: { api: 0 } },
        { description: "reserved cap throttles a hot function", call: `capacityReport([{ name: "etl", rps: 50, avgMs: 4000, reserved: 150 }], 1000)`, expected: { etl: 50 } },
        { description: "unreserved functions compete for the rest", call: `capacityReport([{ name: "checkout", rps: 200, avgMs: 1000, reserved: 300 }, { name: "search", rps: 500, avgMs: 1000 }, { name: "reports", rps: 300, avgMs: 1000 }], 1000)`, expected: { checkout: 0, search: 0, reports: 200 } },
        { description: "reservations shrink the shared pool", call: `capacityReport([{ name: "a", rps: 10, avgMs: 1000, reserved: 800 }, { name: "b", rps: 150, avgMs: 1000 }], 1000)`, expected: { a: 0, b: 50 }, hidden: true },
      ],
      solution: `function capacityReport(functions, accountLimit) {
  const reservedTotal = functions.reduce((sum, f) => sum + (f.reserved ?? 0), 0);
  let shared = accountLimit - reservedTotal - 100;
  const result = {};
  for (const f of functions) {
    const needed = Math.ceil((f.rps * f.avgMs) / 1000);
    if (f.reserved !== undefined) {
      result[f.name] = Math.max(0, needed - f.reserved);
    } else {
      const granted = Math.max(0, Math.min(needed, shared));
      shared -= granted;
      result[f.name] = needed - granted;
    }
  }
  return result;
}`,
      explanation: "Reserved concurrency is both a guarantee and a ceiling: `checkout` is protected from noisy neighbours, but `etl` is capped at 150 even when the account has spare capacity. Reservations also shrink the pool everyone else shares, which is why over-reserving can throttle other functions (hidden test). Real Lambda does not serve unreserved functions in a fixed order; the ordering just makes the simulation deterministic.",
    },
    {
      kind: "self-check",
      id: "choose-invocation",
      title: "Design error handling for three triggers",
      difficulty: "medium",
      language: "text",
      prompt: "For each trigger, describe how failures are retried and where failed events end up: (1) API Gateway → Lambda, (2) S3 ObjectCreated → Lambda, (3) SQS → Lambda processing batches of 10.",
      requirements: ["Identify the invocation model for each", "Describe retries", "Name the failure destination", "Mention idempotency where relevant"],
      hints: ["API Gateway waits for the response.", "S3 invokes asynchronously; SQS is polled by an event source mapping."],
      checklist: [
        "API Gateway: synchronous; no Lambda retries; the client receives a 5xx and decides whether to retry",
        "S3: asynchronous; Lambda retries twice with backoff; configure an on-failure destination (SQS/SNS/EventBridge/S3) or DLQ",
        "SQS: event source mapping; failed messages become visible again after the visibility timeout; after maxReceiveCount they go to the queue's DLQ",
        "SQS: use ReportBatchItemFailures so only failed messages in a batch are retried",
        "Handlers for S3 and SQS must be idempotent because of at-least-once delivery",
      ],
      solution: "1) Sync: errors returned to API Gateway → client gets 502/500; client retries with backoff if safe. 2) Async: up to 2 retries, max event age configurable; on-failure destination to an SQS queue for inspection; idempotent processing keyed by bucket+key+versionId. 3) Poller: batch fails → messages reappear after visibility timeout (≥ 6× function timeout); partial batch responses with ReportBatchItemFailures; redrive policy maxReceiveCount 5 to a DLQ; idempotent processing keyed by message business ID.",
      explanation: "Each invocation model puts retry responsibility in a different place. Designing explicitly for failure (and duplicates) is what separates a demo from a production serverless system.",
    },
  ],

  quiz: [
    {
      id: "q-init",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Code placed outside the handler function in a Lambda module runs…",
      options: ["On every invocation", "Once per execution environment, during the init phase", "Only during deployment", "Never"],
      answer: 1,
      explanation: "Module-scope code runs during the init phase (cold start). Warm invocations reuse its results.",
    },
    {
      id: "q-concurrency-calc",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const rps = 250, avgMs = 800;\nconsole.log(Math.ceil(rps * avgMs / 1000));` },
      options: ["250", "200", "312", "800"],
      answer: 1,
      explanation: "250 requests per second × 0.8 s = 200 concurrent executions.",
    },
    {
      id: "q-reserved-zero",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Setting a function's reserved concurrency to 0 throttles all its invocations.",
      answer: true,
      explanation: "Reserved concurrency is also a maximum; 0 means no environment can run, which is a common emergency kill switch.",
    },
    {
      id: "q-async-retries",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "An S3 event invokes a function asynchronously and the function throws. What does Lambda do by default?",
      options: ["Nothing", "Retries up to 2 more times, then sends to a configured DLQ/destination or discards", "Retries forever", "Returns the error to S3, which retries"],
      answer: 1,
      explanation: "Async invocations get two retries by default with delays between them; configure an on-failure destination so failed events are not lost.",
    },
    {
      id: "q-cold-mitigation",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "A Java Lambda behind API Gateway has 4-second cold starts that hurt checkout latency. Which options help? (Select all that apply)",
      options: ["Enable SnapStart", "Configure provisioned concurrency for expected peak", "Increase the timeout to 15 minutes", "Reduce package size and avoid heavy reflection frameworks at init"],
      answers: [0, 1, 3],
      explanation: "SnapStart and provisioned concurrency avoid repeated full initialisation; leaner init shortens it. A longer timeout does not affect cold-start latency.",
    },
    {
      id: "q-max-timeout",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "What is the maximum Lambda function timeout, in minutes?",
      accepted: ["15", "15 minutes"],
      explanation: "Lambda functions can run for at most 15 minutes (900 seconds). Longer jobs belong on Step Functions, ECS/Fargate or Batch.",
    },
  ],

  recap: [
    "Lambda runs handlers in Firecracker execution environments; init code runs once per environment, the handler once per event.",
    "Each environment handles one request at a time: concurrency ≈ rps × duration.",
    "Default account concurrency is 1,000 per Region; reserved concurrency guarantees and caps; provisioned concurrency pre-warms.",
    "Cost = requests + GB-seconds; arm64 is ~20% cheaper per GB-second; more memory also means more CPU.",
    "Sync, async and poll-based invocations retry differently; handlers must be idempotent.",
  ],

  flashcards: [
    { id: "fc-coldstart", kind: "definition", front: "What is a cold start?", back: "The init phase of a new execution environment (micro-VM start, code download, runtime start, init code) before the first invocation it serves." },
    { id: "fc-concurrency", kind: "concept", front: "Lambda concurrency formula", back: "Concurrent executions ≈ requests per second × average duration (s)." },
    { id: "fc-reserved", kind: "interview", front: "Reserved vs provisioned concurrency", back: "Reserved: guaranteed share + hard cap, free. Provisioned: pre-initialised environments, no cold starts, billed hourly." },
    { id: "fc-gbs", kind: "syntax", front: "How do you compute GB-seconds?", back: "invocations × duration (s) × memory (GB). E.g. 1M × 0.1 s × 0.5 GB = 50,000 GB-s." },
    { id: "fc-client", kind: "mistake", front: "Why not create SDK clients inside the handler?", back: "It repeats expensive setup on every invocation; create them in module scope so warm invocations reuse them." },
  ],

  references: [
    { label: "AWS Lambda Developer Guide", url: "https://docs.aws.amazon.com/lambda/latest/dg/welcome.html" },
    { label: "Lambda execution environment lifecycle", url: "https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtime-environment.html" },
    { label: "Lambda concurrency", url: "https://docs.aws.amazon.com/lambda/latest/dg/lambda-concurrency.html" },
    { label: "AWS Lambda pricing", url: "https://aws.amazon.com/lambda/pricing/" },
    { label: "Lambda quotas", url: "https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Containers on AWS and Elastic Beanstalk                          */
/* -------------------------------------------------------------------------- */

const containers: Lesson = {
  slug: "containers-ecs-eks-beanstalk",
  title: "Containers and Platforms: ECS, Fargate, EKS and Elastic Beanstalk",
  level: "intermediate",
  minutes: 45,
  summary: "Run containers with ECS on Fargate or EC2, understand what EKS adds, deploy apps with Elastic Beanstalk, and choose the right compute service for a workload.",
  objectives: [
    "Explain ECS clusters, task definitions, tasks and services",
    "Compare the Fargate and EC2 launch types on control, cost and operations",
    "Describe what EKS manages and when Kubernetes is worth it",
    "Simulate rolling deployments with minimum healthy and maximum percent",
    "Choose between Lambda, ECS/Fargate, EKS, Elastic Beanstalk and EC2",
  ],
  keyConcepts: ["ECR", "ECS cluster", "Task definition", "Service", "Fargate", "Capacity providers", "EKS control plane", "Elastic Beanstalk environment", "Deployment policies"],

  what: `AWS offers several ways to run containerised and packaged applications, each managing a different amount for you:

- **Amazon ECS (Elastic Container Service):** AWS's own container orchestrator. You describe containers in a **task definition** and ECS runs and keeps them running as **tasks** and **services**.
- **AWS Fargate:** a serverless *launch type* for ECS (and EKS). You specify vCPU and memory per task; AWS runs it without you managing any EC2 instances.
- **Amazon EKS (Elastic Kubernetes Service):** a managed **Kubernetes** control plane. Worker capacity comes from managed node groups, Karpenter, Fargate or EKS Auto Mode.
- **AWS Elastic Beanstalk:** a PaaS that takes application code (Node.js, Python, Java, .NET, PHP, Go, Ruby or Docker), provisions EC2, Auto Scaling, a load balancer and monitoring, and manages deployments.

Container images are typically stored in **Amazon ECR (Elastic Container Registry)**.`,

  why: `Containers package an application with its dependencies so it runs identically everywhere, but running them in production needs an **orchestrator**: something to place containers on capacity, restart them when they crash, roll out new versions, register them with load balancers and scale them.

Different teams need different trade-offs:

- A small team wants to ship a web service without learning Kubernetes → **ECS on Fargate** or **Beanstalk**.
- A platform team with many services, existing Helm charts and multi-cloud portability needs → **EKS**.
- Workloads that run longer than 15 minutes, need steady high throughput or specific runtimes → containers rather than Lambda.

Choosing well avoids paying for complexity you do not need, or outgrowing a platform too early.`,

  how: `### ECS building blocks

1. **Task definition:** a versioned JSON blueprint: image, CPU/memory, port mappings, environment variables, secrets, log configuration, IAM **task role** (permissions for the app) and **execution role** (permissions for ECS to pull images and read secrets).
2. **Cluster:** a logical grouping of capacity (Fargate and/or EC2 instances registered by the ECS agent).
3. **Task:** a running instance of a task definition (one or more containers that share networking).
4. **Service:** keeps a **desired count** of tasks running, replaces failed ones, integrates with an ALB/NLB target group, and performs **rolling** or **blue/green** deployments. Service Auto Scaling adjusts desired count with target tracking.

With the \`awsvpc\` network mode (required on Fargate), each task gets its own ENI and private IP, so security groups apply per task.

### EKS

EKS runs the Kubernetes control plane (API server, etcd) across three AZs for about $0.10 per cluster-hour. You run pods on worker nodes you choose; Kubernetes primitives (Deployments, Services, Ingress) map to AWS resources through controllers such as the AWS Load Balancer Controller.

### Elastic Beanstalk

You upload a source bundle; Beanstalk creates an **environment** (via CloudFormation under the hood) with an ASG, an optional ALB, security groups and CloudWatch alarms, and deploys your app with a chosen **deployment policy**.`,

  subtopics: [
    {
      title: "Task definitions and the two IAM roles",
      body: `The **execution role** is used by the ECS agent/Fargate to pull from ECR, write logs and fetch secrets for injection. The **task role** is assumed by your application code to call AWS APIs (e.g. read from S3). Mixing them up is a common cause of \`AccessDenied\`.`,
      code: {
        language: "json",
        filename: "taskdef.json",
        code: `{
  "family": "orders-api",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "512",
  "memory": "1024",
  "runtimePlatform": { "cpuArchitecture": "ARM64", "operatingSystemFamily": "LINUX" },
  "executionRoleArn": "arn:aws:iam::111122223333:role/ecsTaskExecutionRole",
  "taskRoleArn": "arn:aws:iam::111122223333:role/orders-api-task",
  "containerDefinitions": [{
    "name": "api",
    "image": "111122223333.dkr.ecr.eu-west-1.amazonaws.com/orders-api:1.4.2",
    "portMappings": [{ "containerPort": 3000 }],
    "secrets": [{ "name": "DB_PASSWORD", "valueFrom": "arn:aws:secretsmanager:eu-west-1:111122223333:secret:orders-db" }],
    "logConfiguration": { "logDriver": "awslogs", "options": {
      "awslogs-group": "/ecs/orders-api", "awslogs-region": "eu-west-1", "awslogs-stream-prefix": "api" } },
    "healthCheck": { "command": ["CMD-SHELL", "curl -f http://localhost:3000/health || exit 1"] }
  }]
}`,
      },
    },
    {
      title: "Fargate vs EC2 launch type",
      body: `| | Fargate | EC2 launch type |
|---|---|---|
| Servers to manage | None | ECS-optimised AMIs, patching, ASG |
| Billing | Per task vCPU and GB per second | Per instance, used or not |
| Density / cost at scale | Higher unit price | Cheaper with good bin packing, Savings Plans, Spot |
| GPUs, custom kernels, daemon agents | Not supported | Supported |
| Isolation | Each task in its own micro-VM | Tasks share an instance kernel |

Approximate us-east-1 Fargate (Linux, x86) prices: about $0.0405 per vCPU-hour and $0.0044 per GB-hour; ARM is about 20% cheaper and **Fargate Spot** up to 70% cheaper. **Capacity providers** let a service mix Fargate, Fargate Spot and EC2 ASGs with weights.`,
    },
    {
      title: "EKS: when Kubernetes is worth it",
      body: `EKS fits when you need the Kubernetes ecosystem: Helm charts, operators, service meshes, portable manifests across clouds and on-premises (EKS Anywhere), or a platform team building an internal developer platform.

The cost is complexity: cluster upgrades (each Kubernetes minor version gets about 14 months of standard support), add-ons (VPC CNI, CoreDNS, kube-proxy), node management (Karpenter or managed node groups), IAM integration (EKS Pod Identity or IRSA) and networking. **EKS Auto Mode** (2024) offloads much of the node and add-on management. For a handful of services, ECS on Fargate is usually simpler and cheaper.`,
    },
    {
      title: "Elastic Beanstalk deployment policies",
      body: `| Policy | Downtime | Capacity during deploy | Rollback |
|---|---|---|---|
| All at once | Yes | Drops to zero briefly | Redeploy |
| Rolling | No | Reduced by one batch | Redeploy |
| Rolling with additional batch | No | Full (adds a batch first) | Redeploy |
| Immutable | No | Full; new instances in a temporary ASG | Terminate new ASG |
| Traffic splitting | No | Canary % to new instances | Shift traffic back |

Beanstalk is a good fit for conventional web apps and small teams. Configuration lives in \`.ebextensions\` or \`.platform\` hooks. For new container-first web services, **AWS App Runner** or ECS Express-style setups are alternatives; Beanstalk remains fully supported and widely used.`,
    },
  ],

  syntax: {
    body: "Creating an ECS service on Fargate behind an ALB with the CLI (non-runnable):",
    code: {
      language: "bash",
      code: `aws ecs register-task-definition --cli-input-json file://taskdef.json

aws ecs create-service \\
  --cluster prod \\
  --service-name orders-api \\
  --task-definition orders-api:7 \\
  --desired-count 3 \\
  --launch-type FARGATE \\
  --network-configuration "awsvpcConfiguration={subnets=[subnet-aaa,subnet-bbb,subnet-ccc],securityGroups=[sg-0123],assignPublicIp=DISABLED}" \\
  --load-balancers "targetGroupArn=arn:aws:elasticloadbalancing:eu-west-1:111122223333:targetgroup/orders/abc,containerName=api,containerPort=3000" \\
  --deployment-configuration "minimumHealthyPercent=100,maximumPercent=200,deploymentCircuitBreaker={enable=true,rollback=true}"`,
    },
  },

  examples: [
    {
      id: "fargate-cost",
      title: "Fargate cost of a service",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Approximate us-east-1 Linux prices per hour
const PRICES = {
  x86: { vcpu: 0.04048, gb: 0.004445 },
  arm: { vcpu: 0.03238, gb: 0.00356 },
};

function fargateMonthly({ tasks, vcpu, memoryGb, arch = "x86", hours = 730 }) {
  const p = PRICES[arch];
  return tasks * hours * (vcpu * p.vcpu + memoryGb * p.gb);
}

const service = { tasks: 3, vcpu: 0.5, memoryGb: 1 };
console.log("x86:", "$" + fargateMonthly(service).toFixed(2), "per month");
console.log("arm:", "$" + fargateMonthly({ ...service, arch: "arm" }).toFixed(2), "per month");`,
      expectedOutput: `x86: $54.06 per month
arm: $43.25 per month`,
      explanation: "Fargate bills the vCPU and memory you request per task, per second, regardless of actual utilisation. Right-sizing the task definition is therefore the first cost lever, followed by ARM (about 20% cheaper), Fargate Spot for interruptible tasks, and Compute Savings Plans, which also apply to Fargate.",
    },
    {
      id: "bin-packing",
      title: "EC2 launch type: bin packing tasks onto instances",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// First-fit decreasing by memory. Instance: 2 vCPU / 8 GiB (like m7g.large), minus agent reserve.
const instance = { cpu: 2048, memory: 7680 }; // CPU units (1024 = 1 vCPU), MiB
const tasks = [
  ...Array(6).fill({ name: "api", cpu: 512, memory: 1024 }),
  ...Array(3).fill({ name: "worker", cpu: 1024, memory: 3072 }),
  ...Array(2).fill({ name: "cache-warmer", cpu: 256, memory: 2048 }),
];

function binPack(list) {
  const sorted = [...list].sort((a, b) => b.memory - a.memory);
  const hosts = [];
  for (const t of sorted) {
    let host = hosts.find((h) => h.cpu >= t.cpu && h.memory >= t.memory);
    if (!host) { host = { cpu: instance.cpu, memory: instance.memory, tasks: [] }; hosts.push(host); }
    host.cpu -= t.cpu; host.memory -= t.memory; host.tasks.push(t.name);
  }
  return hosts;
}

const hosts = binPack(tasks);
hosts.forEach((h, i) => console.log("instance " + (i + 1) + ":", h.tasks.join(", "), "| free cpu", h.cpu, "mem", h.memory));`,
      expectedOutput: `instance 1: worker, worker | free cpu 0 mem 1536
instance 2: worker, cache-warmer, cache-warmer | free cpu 512 mem 512
instance 3: api, api, api, api | free cpu 0 mem 3584
instance 4: api, api | free cpu 1024 mem 5632`,
      explanation: "ECS's `binpack` placement strategy packs tasks onto as few instances as possible, while `spread` across AZs favours availability. CPU fills up first on instances 1 and 3, memory on instance 2, and the last two `api` tasks need a fourth instance that is mostly empty: that stranded capacity is paid for but unused. Good packing is what makes the EC2 launch type cheaper than Fargate at scale; poor packing (lots of stranded CPU or memory) erodes that advantage. ECS capacity providers with managed scaling adjust the ASG size to fit the tasks.",
    },
    {
      id: "rolling-deploy",
      title: "Rolling deployments: minimumHealthyPercent and maximumPercent",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function rollingDeploy(desired, minHealthyPct, maxPct) {
  const minHealthy = Math.ceil((desired * minHealthyPct) / 100);
  const maxTotal = Math.floor((desired * maxPct) / 100);
  let oldTasks = desired, newTasks = 0, round = 0;
  const steps = [];
  while (oldTasks > 0 || newTasks < desired) {
    round++;
    const start = Math.min(desired - newTasks, maxTotal - (oldTasks + newTasks));
    newTasks += Math.max(0, start);
    const stop = Math.min(oldTasks, oldTasks + newTasks - minHealthy);
    if (start <= 0 && stop <= 0) return "stuck: cannot start or stop tasks with these limits";
    oldTasks -= Math.max(0, stop);
    steps.push("round " + round + ": old=" + oldTasks + " new=" + newTasks);
  }
  return steps.join(" | ");
}

console.log("min 100%, max 200%:", rollingDeploy(4, 100, 200));
console.log("min 50%,  max 100%:", rollingDeploy(4, 50, 100));
console.log("min 100%, max 125%:", rollingDeploy(4, 100, 125));
console.log("min 100%, max 100%:", rollingDeploy(4, 100, 100));`,
      expectedOutput: `min 100%, max 200%: round 1: old=0 new=4
min 50%,  max 100%: round 1: old=2 new=0 | round 2: old=0 new=2 | round 3: old=0 new=4
min 100%, max 125%: round 1: old=3 new=1 | round 2: old=2 new=2 | round 3: old=1 new=3 | round 4: old=0 new=4
min 100%, max 100%: stuck: cannot start or stop tasks with these limits`,
      explanation: "`maximumPercent` limits how many tasks may run in total during a deployment (surge), and `minimumHealthyPercent` limits how many may be stopped. 100/200 is fastest but needs double capacity briefly. 50/100 needs no extra capacity but halves serving capacity. 100/125 is slow but safe. 100/100 deadlocks: ECS cannot start a new task without exceeding the maximum or stop an old one without dropping below the minimum. Enable the deployment circuit breaker so a failing new version rolls back automatically.",
    },
    {
      id: "compute-chooser",
      title: "Real-world: choosing a compute service",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function chooseCompute(w) {
  if (w.needsOsControl || w.gpu && !w.containerized) return "EC2";
  if (w.maxDurationMin <= 15 && w.eventDriven && !w.steadyHighThroughput) return "Lambda";
  if (w.kubernetesEcosystem) return "EKS";
  if (w.containerized) return w.gpu || w.costSensitiveAtScale ? "ECS on EC2" : "ECS on Fargate";
  return "Elastic Beanstalk";
}

const workloads = [
  { name: "Image thumbnails on upload", eventDriven: true, maxDurationMin: 1 },
  { name: "Orders REST API in Docker", containerized: true, maxDurationMin: Infinity },
  { name: "40 microservices with Helm charts", containerized: true, kubernetesEcosystem: true },
  { name: "Legacy Django monolith, small team", maxDurationMin: Infinity },
  { name: "SQL Server with custom OS agents", needsOsControl: true },
  { name: "Video transcoding containers on GPUs", containerized: true, gpu: true },
];

for (const w of workloads) console.log(chooseCompute(w).padEnd(18), "<-", w.name);`,
      expectedOutput: `Lambda             <- Image thumbnails on upload
ECS on Fargate     <- Orders REST API in Docker
EKS                <- 40 microservices with Helm charts
Elastic Beanstalk  <- Legacy Django monolith, small team
EC2                <- SQL Server with custom OS agents
ECS on EC2         <- Video transcoding containers on GPUs`,
      explanation: "The heuristic mirrors how architects reason: start with the most managed option that fits (Lambda), move to containers when duration, throughput or packaging require it, pick Kubernetes only when its ecosystem is a requirement, and drop to EC2 when you need the operating system itself. Real decisions also weigh team skills and existing tooling.",
    },
  ],

  visualization: {
    id: "aws-architecture",
    caption: "Locate the compute tier in the architecture. Imagine replacing the EC2 instances with ECS tasks on Fargate: what stays the same (ALB, subnets, security groups) and what disappears (instance patching, AMIs)?",
  },

  internals: `### How ECS places and keeps tasks running

The ECS control plane stores desired state (services, desired counts, task definitions). On EC2 capacity, the **ECS agent** on each instance registers it with the cluster, reports resources and starts containers via the container runtime. The **scheduler** places tasks using placement strategies (\`spread\` by AZ, \`binpack\` by memory, \`random\`) and constraints, then continuously reconciles: a stopped task is replaced, and ALB health check failures cause task replacement.

On **Fargate**, each task runs in its own Firecracker-based micro-VM with a dedicated kernel. You never see the host; the platform version determines the runtime environment.

### Deployments

A rolling update creates a new **deployment** (a set of tasks from the new task definition revision) and shifts the service according to minimum healthy and maximum percent. The **deployment circuit breaker** watches for tasks that fail to reach a steady state and rolls back. Blue/green deployments via CodeDeploy (or ECS's native blue/green support added in 2025) shift ALB traffic between two target groups with optional canary or linear steps.

### Elastic Beanstalk under the hood

A Beanstalk environment is a CloudFormation stack: an ASG with a launch template, an ALB, security groups, CloudWatch alarms and an S3 bucket for application versions. The Beanstalk host manager on each instance handles deployment, log rotation and health reporting ("enhanced health"). You can always inspect and, if needed, override these resources.`,

  mistakes: [
    {
      title: "Granting permissions to the execution role instead of the task role",
      explanation: "If your application code needs S3 access, the permission belongs on the **task role**. The execution role is only for ECS itself (pulling images, writing logs, fetching injected secrets).",
      wrong: { language: "json", code: `"executionRoleArn": "arn:aws:iam::111122223333:role/role-with-s3-and-ecr"\n// no taskRoleArn: the app gets AccessDenied calling S3` },
      right: { language: "json", code: `"executionRoleArn": "arn:aws:iam::111122223333:role/ecsTaskExecutionRole",\n"taskRoleArn": "arn:aws:iam::111122223333:role/orders-api-task"` },
    },
    {
      title: "Using the latest tag for production images",
      explanation: "`:latest` makes deployments non-reproducible: two tasks of the same revision can run different code. Use immutable tags (version or git SHA) and enable ECR tag immutability.",
    },
    {
      title: "Choosing EKS for a few simple services",
      explanation: "Kubernetes brings upgrades, add-ons, node management and a steep learning curve. For a small number of services without Kubernetes-specific needs, ECS on Fargate delivers the same outcome with far less operational load.",
    },
    {
      title: "All-at-once deployments in production Beanstalk environments",
      explanation: "All at once briefly takes every instance out of service. Use rolling with additional batch, immutable or traffic splitting for production.",
    },
  ],

  bestPractices: [
    "Start with the most managed option that meets requirements: Lambda, then ECS on Fargate, then EKS or EC2.",
    "Use immutable image tags, ECR image scanning and tag immutability.",
    "Separate task roles per service and keep execution roles minimal; inject secrets from Secrets Manager or Parameter Store.",
    "Run services across at least two AZs with ALB health checks and the deployment circuit breaker enabled.",
    "Use capacity providers to mix Fargate and Fargate Spot (or EC2 Spot) for cost savings on tolerant services.",
    "Ship container logs with the awslogs or FireLens drivers and set log retention.",
  ],

  interview: [
    {
      question: "Explain the difference between an ECS task definition, a task and a service.",
      answer: "A task definition is a versioned blueprint describing containers, CPU/memory, networking, roles and logging. A task is a running instantiation of a task definition. A service maintains a desired number of tasks, replaces failed ones, registers them with load balancers and manages deployments and scaling.",
      level: "beginner",
    },
    {
      question: "When would you choose the EC2 launch type over Fargate?",
      answer: "When you need GPUs or other hardware not offered on Fargate, privileged containers or daemon agents on hosts, very high scale where bin packing plus Savings Plans and Spot make instances cheaper, or specific instance types and storage. Fargate is preferable when you want no server management and per-task isolation.",
      level: "intermediate",
    },
    {
      question: "What does EKS manage for you, and what remains your responsibility?",
      answer: "EKS runs and scales the Kubernetes control plane (API servers and etcd across three AZs), patches it and integrates IAM authentication. You remain responsible for cluster version upgrades (triggering them), worker nodes (unless using Fargate or Auto Mode), add-ons, networking configuration, RBAC, pod security and your workloads.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "fargate-vs-ec2",
      title: "Fargate vs EC2 break-even",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `cheaperOption({ tasks, vcpu, memoryGb, fargateVcpuHour, fargateGbHour, instanceHour, instanceVcpu, instanceGb })`. Fargate hourly cost = `tasks * (vcpu * fargateVcpuHour + memoryGb * fargateGbHour)`. For EC2, the number of instances is the larger of `ceil(tasks*vcpu / instanceVcpu)` and `ceil(tasks*memoryGb / instanceGb)`; hourly cost = instances × `instanceHour`. Return `{ fargate, ec2, cheaper }` with hourly costs rounded to 4 decimals and `cheaper` as `\"fargate\"` or `\"ec2\"` (ties go to `\"fargate\"`, because it has less operational work).",
      requirements: ["Compute Fargate per-task cost", "Size EC2 by the binding resource", "Round to 4 decimals", "Tie goes to Fargate"],
      input: "cheaperOption({ tasks: 2, vcpu: 0.25, memoryGb: 0.5, fargateVcpuHour: 0.04, fargateGbHour: 0.0044, instanceHour: 0.0832, instanceVcpu: 2, instanceGb: 8 })",
      expectedOutput: "{ fargate: 0.0244, ec2: 0.0832, cheaper: 'fargate' }",
      starter: `function cheaperOption(o) {
  const fargate = o.tasks * o.vcpu * o.fargateVcpuHour;
  const ec2 = o.instanceHour;
  return { fargate, ec2, cheaper: "ec2" };
}
`,
      hints: [
        "Include memory in the Fargate cost.",
        "EC2 instances = Math.max(ceil(totalVcpu / instanceVcpu), ceil(totalGb / instanceGb)).",
        "Round with `Math.round(x * 10000) / 10000` before comparing.",
      ],
      tests: [
        { description: "small service favours Fargate", call: "cheaperOption({ tasks: 2, vcpu: 0.25, memoryGb: 0.5, fargateVcpuHour: 0.04, fargateGbHour: 0.0044, instanceHour: 0.0832, instanceVcpu: 2, instanceGb: 8 })", expected: { fargate: 0.0244, ec2: 0.0832, cheaper: "fargate" } },
        { description: "large dense fleet favours EC2", call: "cheaperOption({ tasks: 40, vcpu: 1, memoryGb: 2, fargateVcpuHour: 0.04, fargateGbHour: 0.0044, instanceHour: 0.17, instanceVcpu: 4, instanceGb: 16 })", expected: { fargate: 1.952, ec2: 1.7, cheaper: "ec2" } },
        { description: "memory-bound sizing", call: "cheaperOption({ tasks: 10, vcpu: 0.25, memoryGb: 4, fargateVcpuHour: 0.04, fargateGbHour: 0.0044, instanceHour: 0.1, instanceVcpu: 4, instanceGb: 16 })", expected: { fargate: 0.276, ec2: 0.3, cheaper: "fargate" }, hidden: true },
      ],
      solution: `function cheaperOption(o) {
  const round = (x) => Math.round(x * 10000) / 10000;
  const fargate = round(o.tasks * (o.vcpu * o.fargateVcpuHour + o.memoryGb * o.fargateGbHour));
  const instances = Math.max(
    Math.ceil((o.tasks * o.vcpu) / o.instanceVcpu),
    Math.ceil((o.tasks * o.memoryGb) / o.instanceGb),
  );
  const ec2 = round(instances * o.instanceHour);
  return { fargate, ec2, cheaper: ec2 < fargate ? "ec2" : "fargate" };
}`,
      explanation: "EC2 only wins when tasks pack densely enough to use most of each instance; small or memory-skewed workloads strand capacity and favour Fargate. This ignores operational cost (patching, AMI updates, scaling the cluster), which is why ties and near-ties should go to Fargate.",
    },
    {
      kind: "code",
      id: "beanstalk-policy",
      title: "Pick a Beanstalk deployment policy",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `choosePolicy({ downtimeOk, mustKeepFullCapacity, needCanary, fastRollback })` returning one of `\"AllAtOnce\"`, `\"Rolling\"`, `\"RollingWithAdditionalBatch\"`, `\"Immutable\"`, `\"TrafficSplitting\"`. Rules in priority order: canary needed → TrafficSplitting; fast rollback → Immutable; downtime acceptable → AllAtOnce; must keep full capacity → RollingWithAdditionalBatch; otherwise Rolling.",
      requirements: ["Apply the rules in the given priority order", "Return the exact policy names"],
      input: "choosePolicy({ downtimeOk: true })",
      expectedOutput: `"AllAtOnce"`,
      starter: `function choosePolicy(req) {
  return "Rolling";
}
`,
      hints: ["Check `needCanary` first.", "Use early returns in the listed order."],
      tests: [
        { description: "dev environment", call: "choosePolicy({ downtimeOk: true })", expected: "AllAtOnce" },
        { description: "canary release", call: "choosePolicy({ needCanary: true, fastRollback: true })", expected: "TrafficSplitting" },
        { description: "fast rollback", call: "choosePolicy({ fastRollback: true, downtimeOk: true })", expected: "Immutable" },
        { description: "keep full capacity", call: "choosePolicy({ mustKeepFullCapacity: true })", expected: "RollingWithAdditionalBatch" },
        { description: "default", call: "choosePolicy({})", expected: "Rolling", hidden: true },
      ],
      solution: `function choosePolicy({ downtimeOk, mustKeepFullCapacity, needCanary, fastRollback }) {
  if (needCanary) return "TrafficSplitting";
  if (fastRollback) return "Immutable";
  if (downtimeOk) return "AllAtOnce";
  if (mustKeepFullCapacity) return "RollingWithAdditionalBatch";
  return "Rolling";
}`,
      explanation: "Traffic splitting gives canary analysis; immutable deployments roll back by simply terminating the temporary ASG; rolling with an additional batch avoids reduced capacity; plain rolling is cheapest without downtime; all at once is fastest but causes downtime and suits only non-production.",
    },
    {
      kind: "self-check",
      id: "ecs-service-design",
      title: "Design an ECS service",
      difficulty: "hard",
      language: "text",
      prompt: "Design the ECS deployment for a containerised payments API that must stay available during deploys and AZ failures, reads a database password, writes receipts to S3 and handles 50–400 rps. Cover launch type, task size, networking, IAM, secrets, scaling, deployments and logging.",
      requirements: ["Launch type and capacity provider strategy", "Networking and security groups", "IAM roles and secrets", "Scaling and deployment configuration"],
      hints: ["Payments must not run on interruptible capacity alone.", "Think about which role reads the secret and which writes to S3."],
      checklist: [
        "Fargate (or EC2) on-demand capacity for the base; Spot only for a minority share, if at all",
        "awsvpc mode, private subnets in 3 AZs, ALB in public subnets, task SG only allows the ALB SG",
        "Execution role pulls from ECR, writes logs and reads the DB secret; task role has s3:PutObject on the receipts prefix only",
        "Secret injected from Secrets Manager via `secrets`, not plain environment variables in the task definition",
        "Service Auto Scaling with target tracking (e.g. ALBRequestCountPerTarget), min ≥ 3 tasks across AZs",
        "Deployment: minimumHealthyPercent 100, maximumPercent 200, circuit breaker with rollback (or blue/green)",
        "awslogs/FireLens logging with retention, container health check, immutable image tags",
      ],
      solution: "Fargate, capacity provider FARGATE base 3 weight 1 (no Spot for payments). Task 1 vCPU / 2 GB ARM64. Private subnets ×3, assignPublicIp DISABLED, task SG ingress 3000 from ALB SG only; VPC endpoints for ECR/S3/Logs/Secrets Manager or NAT. Execution role: AmazonECSTaskExecutionRolePolicy + secretsmanager:GetSecretValue on the DB secret. Task role: s3:PutObject on arn:aws:s3:::receipts-bucket/receipts/*. Service: desired 3, min 3, max 20, target tracking 500 requests per target. Deploy: 100/200 with circuit breaker rollback. Logs: awslogs, 30-day retention; image tags = git SHA.",
      explanation: "A production ECS service is mostly about the surrounding configuration: least-privilege roles split correctly, secrets injection, private networking, multi-AZ placement and safe deployments. Getting these right matters more than the container itself.",
    },
  ],

  quiz: [
    {
      id: "q-fargate",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is AWS Fargate?",
      options: ["A Kubernetes distribution", "A serverless compute engine for containers used by ECS and EKS", "A container registry", "A CI/CD service"],
      answer: 1,
      explanation: "Fargate runs containers without you managing EC2 instances. ECR is the registry.",
    },
    {
      id: "q-task-role",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A container gets `AccessDenied` when calling `s3:PutObject`. The S3 permission was added to the role in `executionRoleArn`. What is wrong?",
      options: ["S3 is not supported from ECS", "The permission must be on the task role (`taskRoleArn`) used by application code", "The bucket must be public", "The task needs more memory"],
      answer: 1,
      explanation: "Application AWS calls use the task role credentials. The execution role is only used by ECS to pull images, send logs and fetch injected secrets.",
    },
    {
      id: "q-rolling-output",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "An ECS service has desired count 10, minimumHealthyPercent 50 and maximumPercent 100. How many old tasks can ECS stop before starting any new ones?",
      options: ["0", "5", "10", "2"],
      answer: 1,
      explanation: "At least ceil(10 × 50%) = 5 tasks must stay healthy and the total may not exceed 10, so ECS first stops 5 old tasks, then starts 5 new ones.",
    },
    {
      id: "q-eks-cost",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "EKS charges for the managed control plane per cluster-hour, in addition to worker capacity.",
      answer: true,
      explanation: "The standard-support control plane costs about $0.10 per cluster-hour; extended support costs more. Worker nodes or Fargate pods are billed separately.",
    },
    {
      id: "q-beanstalk",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which resources can Elastic Beanstalk create for a web server environment? (Select all that apply)",
      options: ["An Auto Scaling group of EC2 instances", "An Application Load Balancer", "CloudWatch alarms", "An EKS cluster"],
      answers: [0, 1, 2],
      explanation: "Beanstalk environments are CloudFormation stacks with an ASG, optional load balancer, security groups and alarms. Beanstalk does not create EKS clusters.",
    },
    {
      id: "q-ecr",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which AWS service stores private container images? (acronym)",
      accepted: ["ECR", "Amazon ECR", "Elastic Container Registry"],
      explanation: "Amazon Elastic Container Registry stores, scans and serves container images to ECS, EKS and Lambda.",
    },
  ],

  recap: [
    "ECS: task definitions (blueprints) → tasks (running) → services (desired count, LB integration, deployments).",
    "Execution role = ECS pulls images, logs, secrets; task role = your application's AWS permissions.",
    "Fargate removes servers and bills per task; EC2 launch type is cheaper at scale with good bin packing.",
    "EKS manages the Kubernetes control plane; choose it for the ecosystem, not by default.",
    "Elastic Beanstalk is PaaS for conventional apps with selectable deployment policies.",
    "Rolling deployments are governed by minimumHealthyPercent and maximumPercent.",
  ],

  flashcards: [
    { id: "fc-taskdef", kind: "definition", front: "ECS task definition", back: "Versioned JSON blueprint: images, CPU/memory, ports, env/secrets, logging, task role and execution role." },
    { id: "fc-roles", kind: "mistake", front: "Execution role vs task role", back: "Execution role: used by ECS/Fargate to pull images, write logs, fetch secrets. Task role: used by your app code to call AWS APIs." },
    { id: "fc-deploy", kind: "concept", front: "minimumHealthyPercent / maximumPercent", back: "Lower bound on running healthy tasks and upper bound on total tasks during an ECS deployment." },
    { id: "fc-eks", kind: "interview", front: "When choose EKS over ECS?", back: "When you need Kubernetes APIs and ecosystem (Helm, operators, portability) and have the team to operate it." },
    { id: "fc-eb", kind: "definition", front: "Elastic Beanstalk immutable deployment", back: "Deploys to new instances in a temporary ASG, then swaps them in; rollback = terminate the new ASG." },
  ],

  references: [
    { label: "Amazon ECS Developer Guide", url: "https://docs.aws.amazon.com/AmazonECS/latest/developerguide/Welcome.html" },
    { label: "AWS Fargate pricing", url: "https://aws.amazon.com/fargate/pricing/" },
    { label: "Amazon EKS User Guide", url: "https://docs.aws.amazon.com/eks/latest/userguide/what-is-eks.html" },
    { label: "Elastic Beanstalk deployment policies", url: "https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/using-features.rolling-version-deploy.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                      */
/* -------------------------------------------------------------------------- */

const serverlessAndContainers: Module = {
  slug: "serverless-and-containers",
  title: "Serverless and Container Compute: Lambda, ECS, EKS and Elastic Beanstalk",
  level: "intermediate",
  introduction: `Most new AWS workloads do not run on hand-managed EC2 instances. This module covers the higher-level compute options: AWS Lambda for event-driven functions, ECS and EKS for containers (on Fargate or EC2), and Elastic Beanstalk for packaged applications. You will simulate cold starts, concurrency, deployments and costs, and finish with a decision framework for choosing the right service.`,
  objectives: [
    "Explain Lambda's execution model, concurrency and pricing",
    "Run containers with ECS on Fargate or EC2 and reason about deployments",
    "Describe EKS and Elastic Beanstalk and when they fit",
    "Choose a compute service using duration, control, scale and team criteria",
  ],
  lessons: [awsLambda, containers],
  quiz: [
    {
      id: "m3-long-job",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "A video processing job takes 40 minutes per file. Which is the most suitable managed compute option?",
      options: ["Lambda", "ECS task on Fargate", "API Gateway", "CloudFront Functions"],
      answer: 1,
      explanation: "Lambda's maximum is 15 minutes. A Fargate task (or AWS Batch) can run as long as needed without managing servers.",
    },
    {
      id: "m3-concurrency",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A function receives 800 requests/s with an average duration of 250 ms. Approximately how many concurrent executions are needed?",
      options: ["80", "200", "800", "3,200"],
      answer: 1,
      explanation: "Concurrency ≈ requests per second × duration: 800 × 0.25 s = 200 environments busy at once.",
    },
    {
      id: "m3-fargate-billing",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Fargate bills for the vCPU and memory configured for each task, not for the CPU actually consumed.",
      answer: true,
      explanation: "You pay for the requested task size per second, so right-sizing task definitions matters.",
    },
    {
      id: "m3-db-burst",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A Lambda function connects to PostgreSQL on RDS. During a traffic spike, the database rejects connections. Which two changes address this most directly?",
      options: ["Increase Lambda memory and timeout", "Put RDS Proxy in front of the database and cap the function with reserved concurrency", "Enable provisioned concurrency", "Move the function out of the VPC"],
      answer: 1,
      explanation: "RDS Proxy pools connections, and reserved concurrency bounds how many environments (and connections) can exist at once.",
    },
    {
      id: "m3-orchestrators",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements are true? (Select all that apply)",
      options: ["ECS is an AWS-native container orchestrator", "EKS runs upstream-conformant Kubernetes", "Fargate can run tasks for both ECS and EKS", "Elastic Beanstalk requires Kubernetes manifests"],
      answers: [0, 1, 2],
      explanation: "Beanstalk deploys source bundles or Docker images onto EC2; it does not use Kubernetes.",
    },
  ],
  assignment: {
    title: "Choose and cost the compute for an image-sharing app",
    brief: "An image-sharing startup has three components: an upload API (bursty, 5–300 rps), a thumbnail generator triggered by uploads (2 s per image), and a nightly 45-minute recommendation job. Choose the compute service for each and simulate the monthly cost.",
    requirements: [
      "Choose a compute service per component with justification (duration, traffic shape, ops effort)",
      "Write a JavaScript estimator that computes Lambda cost (requests, duration, memory, arch) and Fargate cost (task size, hours)",
      "Estimate the peak concurrency for any Lambda functions and check it against the default quota",
      "Describe retry and DLQ handling for the thumbnail generator",
    ],
    acceptanceCriteria: [
      "The 45-minute job is not placed on Lambda",
      "The estimator prints a per-component and total monthly cost",
      "Concurrency estimates use rps × duration",
      "Idempotency is addressed for asynchronous processing",
    ],
    stretchGoals: ["Compare the upload API on Lambda vs ECS Fargate at 50 rps and 2,000 rps steady state and find the crossover point"],
  },
  summary: [
    "Lambda: event-driven functions, per-ms billing, automatic scaling; mind cold starts, concurrency and the 15-minute limit.",
    "Concurrency ≈ rps × duration; reserved concurrency protects and caps; provisioned concurrency pre-warms.",
    "ECS runs containers as tasks and services; Fargate removes server management; EC2 launch type wins with dense packing.",
    "EKS provides managed Kubernetes for teams that need its ecosystem; Elastic Beanstalk is PaaS for conventional apps.",
    "Pick the most managed option that meets duration, control, throughput and team requirements.",
  ],
};

export default serverlessAndContainers;
