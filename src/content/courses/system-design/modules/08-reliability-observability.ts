import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Observability: logging, metrics and tracing                      */
/* -------------------------------------------------------------------------- */

const observability: Lesson = {
  slug: "observability-logging-metrics-tracing",
  title: "Observability: Structured Logging, Metrics and Distributed Tracing",
  level: "intermediate",
  minutes: 45,
  summary: "Instrument a distributed system with structured logs, RED/USE metrics and distributed traces, and alert on SLO burn rate instead of raw thresholds.",
  objectives: [
    "Explain the difference between monitoring and observability",
    "Write structured, correlated logs that are safe to store",
    "Choose counters, gauges and histograms and apply the RED and USE methods",
    "Read a distributed trace: spans, parent/child links, self time and the critical path",
    "Design SLO burn-rate alerts that page on user impact, not on noise",
  ],
  keyConcepts: ["Structured logging", "Correlation ID", "Counter / gauge / histogram", "RED and USE methods", "Cardinality", "Span and trace", "W3C traceparent", "Head vs tail sampling", "OpenTelemetry", "Burn rate"],

  what: `**Observability** is the ability to understand what a system is doing internally, and *why*, from the data it emits, without shipping new code to find out. That data comes in three main forms, often called the *three pillars*:

- **Logs**: timestamped records of discrete events ("payment declined for order 1042").
- **Metrics**: numeric measurements aggregated over time ("requests per second", "p99 latency", "queue depth").
- **Traces**: the path of one request through many services, as a tree of timed **spans**.

**Monitoring** answers questions you predicted in advance ("is CPU above 90%?"). Observability lets you ask *new* questions during an incident ("why are only Android users in Brazil seeing slow checkouts since the 14:05 deploy?").`,

  why: `In a monolith you can attach a debugger or read one log file. In a system of 30 services, a single user request may touch a gateway, five services, two caches, a queue and three databases. When it is slow or fails:

- Without **correlation IDs**, the logs for that request are scattered across 30 log streams with no way to join them.
- Without **metrics**, you discover outages from customer complaints instead of alerts.
- Without **traces**, you cannot tell whether the 2-second checkout is spent in the payment provider, a slow SQL query or a retry storm.

Good observability shortens **MTTD** (mean time to detect) and **MTTR** (mean time to recover), which directly raises availability. It also makes capacity planning and performance work evidence-based.`,

  how: `Each service is **instrumented**, usually with the vendor-neutral **OpenTelemetry** SDK:

1. **Logs** are written as structured JSON (one object per line) with a level, message, service name, and the current **trace ID / request ID**. A log shipper (Fluent Bit, Vector, the OpenTelemetry Collector) sends them to a store such as Elasticsearch/OpenSearch, Loki or CloudWatch Logs.
2. **Metrics** are counters, gauges and histograms kept in memory by the process and either *scraped* (Prometheus pulls \`/metrics\` every 15–60 s) or *pushed* (OTLP to a collector). They are stored as time series keyed by name + labels.
3. **Traces**: when a request enters the system, a **trace ID** is generated. Every unit of work creates a **span** (name, start, end, attributes, parent span ID). Outgoing calls carry the context in the W3C \`traceparent\` header so the next service creates child spans in the same trace. Spans are exported to a backend (Jaeger, Tempo, X-Ray, a commercial APM) that rebuilds the tree.
4. **Alerting** evaluates rules over metrics, ideally SLO **burn rate** (how fast the error budget is being consumed), and pages a human only when users are affected.

The three signals are linked: a latency spike on a dashboard (metric) → an *exemplar* trace ID → the slow span → the logs for that trace ID.`,

  subtopics: [
    {
      title: "Structured logging, levels and correlation IDs",
      body: `Free-text logs (\`"User 42 failed login"\`) are easy to write and hard to query. **Structured logs** are key/value records (usually JSON) that can be filtered and aggregated: \`level=error service=auth userId=42 reason=bad_password\`.

- **Levels**: \`debug\` (off in production by default), \`info\` (business events), \`warn\` (unexpected but handled), \`error\` (a request failed). Alert on metrics, not on individual error lines.
- **Correlation**: generate a request ID at the edge (or reuse the trace ID) and attach it to *every* log line, including in downstream services. In Node.js, \`AsyncLocalStorage\` carries it across \`await\` boundaries without passing it through every function.
- **Never log secrets or PII**: passwords, tokens, full card numbers, and usually emails and addresses. Redact at the logger, not by convention. Logs are often retained longer and accessed by more people than the primary database.
- **Volume and cost**: logging every request at 50k req/s produces billions of lines per day. Sample successful requests, keep all errors, and set retention per level.`,
    },
    {
      title: "Metrics: counters, gauges, histograms and cardinality",
      body: `| Type | Meaning | Examples |
|---|---|---|
| **Counter** | Monotonically increasing total; you graph its *rate* | \`http_requests_total\`, \`orders_created_total\` |
| **Gauge** | A value that goes up and down | queue depth, memory in use, open connections |
| **Histogram** | Counts of observations in buckets, plus sum and count | request duration, payload size |

Two methods tell you *which* metrics to collect:

- **RED** (for request-driven services): **R**ate, **E**rrors, **D**uration.
- **USE** (for resources like CPU, disks, pools): **U**tilisation, **S**aturation (queued work), **E**rrors.

**Cardinality** is the number of unique label combinations. \`http_requests_total{route, status}\` with 50 routes × 10 statuses = 500 series: fine. Adding a \`userId\` label with 10 million users creates 5 billion series and takes the metrics backend down. Put high-cardinality identifiers in logs and traces, never in metric labels.`,
    },
    {
      title: "Distributed tracing and context propagation",
      body: `A **trace** is a tree of **spans**. Each span has a trace ID (shared by the whole request), its own span ID, a parent span ID, a name, start/end timestamps and attributes (\`http.route\`, \`db.statement\`, \`peer.service\`).

Context crosses process boundaries in the W3C Trace Context header:

\`\`\`text
traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
             │  │                                │                └ flags (01 = sampled)
             │  │                                └ parent span id (16 hex)
             │  └ trace id (32 hex)
             └ version
\`\`\`

For queues, the context is stored in **message headers** so the consumer's span links back to the producer's. Reading a trace you look for: the **critical path** (the chain of spans that determines total duration), spans with large **self time** (time not spent in children), gaps (queueing, connection pool waits), and repeated identical spans (N+1 queries, retries).`,
    },
    {
      title: "Sampling: head-based vs tail-based",
      body: `Tracing every request at high volume is expensive. Two strategies:

- **Head-based sampling**: decide at the start of the trace (e.g. keep 1%), record the decision in the \`sampled\` flag, and every downstream service follows it. Cheap and simple, but the 1% kept is random, so most rare errors and slow requests are dropped.
- **Tail-based sampling**: every span is sent to a collector, which buffers whole traces and decides *after* they finish: keep 100% of errors and requests slower than p99, plus 1% of the rest. Much more useful, but the collector must hold traces in memory for a decision window (typically 10–30 s) and route all spans of a trace to the same collector instance.`,
    },
    {
      title: "SLO-based alerting and burn rate",
      body: `Threshold alerts ("CPU > 80%", "any 5xx") are noisy and miss user-facing problems. SLO alerting asks: **how fast are we spending the error budget?**

\`burn rate = observed error ratio ÷ (1 − SLO)\`

A burn rate of 1 spends exactly the monthly budget in a month. Google's SRE workbook recommends **multi-window, multi-burn-rate** alerts, for a 30-day 99.9% SLO for example:

| Severity | Burn rate | Long window | Short window | Budget spent when it fires |
|---|---|---|---|---|
| Page | 14.4 | 1 h | 5 min | 2% |
| Page | 6 | 6 h | 30 min | 5% |
| Ticket | 1 | 3 days | 6 h | 10% |

Both windows must exceed the rate: the long window proves the problem is significant; the short window proves it is *still happening*, so the alert resets quickly after recovery.`,
    },
  ],

  syntax: {
    body: "A minimal OpenTelemetry setup in Node.js: the SDK auto-instruments HTTP, Express, pg and others, and exports spans and metrics over OTLP to a collector.",
    code: {
      language: "typescript",
      filename: "instrumentation.ts",
      code: `import { NodeSDK } from "@opentelemetry/sdk-node";
import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { trace } from "@opentelemetry/api";

const sdk = new NodeSDK({
  serviceName: "checkout",
  traceExporter: new OTLPTraceExporter({ url: "http://otel-collector:4318/v1/traces" }),
  instrumentations: [getNodeAutoInstrumentations()],
});
sdk.start(); // load this file before the app (node --import ./instrumentation.js app.js)

// Manual span around business logic
const tracer = trace.getTracer("checkout");
export async function priceCart(cartId: string) {
  return tracer.startActiveSpan("priceCart", async (span) => {
    span.setAttribute("cart.id", cartId);
    try {
      return await computeTotals(cartId);
    } finally {
      span.end();
    }
  });
}`,
    },
  },

  examples: [
    {
      id: "structured-logger",
      title: "A structured logger with correlation and redaction",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const REDACT = new Set(["email", "password", "cardNumber", "token"]);

function makeLogger(context) {
  function write(level, msg, fields = {}) {
    const safe = {};
    for (const [key, value] of Object.entries(fields)) {
      safe[key] = REDACT.has(key) ? "[REDACTED]" : value;
    }
    console.log(JSON.stringify({ level, msg, ...context, ...safe }));
  }
  return {
    info: (msg, fields) => write("info", msg, fields),
    error: (msg, fields) => write("error", msg, fields),
    // child loggers inherit context: every line carries the request id
    child: (extra) => makeLogger({ ...context, ...extra }),
  };
}

const root = makeLogger({ service: "checkout" });
const log = root.child({ requestId: "req-7f3a" });

log.info("order received", { orderId: 1042, items: 3 });
log.info("user signed in", { userId: 42, email: "ada@example.com" });
log.error("payment declined", { orderId: 1042, code: "card_declined" });`,
      expectedOutput: `{"level":"info","msg":"order received","service":"checkout","requestId":"req-7f3a","orderId":1042,"items":3}
{"level":"info","msg":"user signed in","service":"checkout","requestId":"req-7f3a","userId":42,"email":"[REDACTED]"}
{"level":"error","msg":"payment declined","service":"checkout","requestId":"req-7f3a","orderId":1042,"code":"card_declined"}`,
      explanation: "Each line is a single JSON object, so a log store can filter `requestId = \"req-7f3a\"` and get every event for that request across services. The child logger carries context automatically, and redaction happens inside the logger, so a developer cannot accidentally ship an email address to the log pipeline. Production loggers such as pino work the same way and are much faster.",
    },
    {
      id: "red-histogram",
      title: "RED metrics and histogram buckets",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// 10 seconds of requests to one route
const requests = [
  { status: 200, ms: 12 }, { status: 200, ms: 45 }, { status: 200, ms: 48 },
  { status: 200, ms: 80 }, { status: 200, ms: 95 }, { status: 200, ms: 120 },
  { status: 200, ms: 260 }, { status: 200, ms: 300 }, { status: 503, ms: 700 },
  { status: 500, ms: 1500 },
];
const windowSeconds = 10;

// R and E
const rate = requests.length / windowSeconds;
const errors = requests.filter((r) => r.status >= 500).length;
console.log("rate:", rate, "req/s");
console.log("error ratio:", (errors / requests.length) * 100 + "%");

// D: a Prometheus-style cumulative histogram
const bounds = [50, 100, 250, 500, 1000, Infinity];
const buckets = bounds.map((le) => requests.filter((r) => r.ms <= le).length);
bounds.forEach((le, i) => console.log("le=" + (le === Infinity ? "+Inf" : le) + " " + buckets[i]));

// histogram_quantile-style estimate: interpolate inside the bucket
function estimateQuantile(q) {
  const rank = q * requests.length;
  const i = buckets.findIndex((count) => count >= rank);
  const lower = i === 0 ? 0 : bounds[i - 1];
  const below = i === 0 ? 0 : buckets[i - 1];
  return lower + (bounds[i] - lower) * ((rank - below) / (buckets[i] - below));
}
console.log("estimated p90:", estimateQuantile(0.9), "ms (true p90: 700 ms)");`,
      expectedOutput: `rate: 1 req/s
error ratio: 20%
le=50 3
le=100 5
le=250 6
le=500 8
le=1000 9
le=+Inf 10
estimated p90: 1000 ms (true p90: 700 ms)`,
      explanation: "Rate and error ratio come from counters; duration comes from a histogram. Buckets are **cumulative** (each `le` bucket includes everything below it), which makes them cheap to merge across instances: just add the counts. The cost is precision: the estimate interpolates within the 500–1000 ms bucket and reports 1000 ms when the real p90 was 700 ms. Choose bucket boundaries around your SLO threshold so the number that matters is accurate.",
    },
    {
      id: "span-tree",
      title: "Reading a trace: span tree and self time",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const spans = [
  { id: "a", parent: null, name: "GET /checkout", start: 0, end: 220 },
  { id: "b", parent: "a", name: "auth", start: 5, end: 25 },
  { id: "c", parent: "a", name: "cart-service", start: 30, end: 110 },
  { id: "d", parent: "c", name: "redis GET", start: 35, end: 40 },
  { id: "e", parent: "c", name: "postgres SELECT", start: 42, end: 100 },
  { id: "f", parent: "a", name: "payment-service", start: 115, end: 210 },
];

const children = (id) => spans.filter((s) => s.parent === id);
const duration = (s) => s.end - s.start;

function print(span, depth) {
  // children here run sequentially, so self time = duration - sum(children)
  const childTime = children(span.id).reduce((sum, c) => sum + duration(c), 0);
  const self = duration(span) - childTime;
  console.log("  ".repeat(depth) + span.name + " " + duration(span) + "ms (self " + self + "ms)");
  children(span.id).forEach((c) => print(c, depth + 1));
}

print(spans.find((s) => s.parent === null), 0);

const leaves = spans.filter((s) => children(s.id).length === 0);
const slowest = leaves.reduce((a, b) => (duration(b) > duration(a) ? b : a));
console.log("slowest leaf:", slowest.name, duration(slowest) + "ms");`,
      expectedOutput: `GET /checkout 220ms (self 25ms)
  auth 20ms (self 20ms)
  cart-service 80ms (self 17ms)
    redis GET 5ms (self 5ms)
    postgres SELECT 58ms (self 58ms)
  payment-service 95ms (self 95ms)
slowest leaf: payment-service 95ms`,
      explanation: "This is what a trace viewer's waterfall shows. The root span is 220 ms, but only 25 ms is spent in the gateway itself; the rest is in children. `payment-service` (95 ms) and the Postgres query (58 ms) are the biggest contributors, so they are where optimisation pays. Because these children run one after another, they are all on the **critical path**; if `auth` and `cart-service` ran in parallel, only the longer one would count.",
    },
    {
      id: "burn-rate",
      title: "Real-world: multi-window burn-rate alert",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const slo = 0.999;              // 99.9% of requests succeed over 30 days
const budget = 1 - slo;         // 0.1% may fail

function burnRate(errorRatio) {
  return errorRatio / budget;
}

function evaluate(name, longWindowErrors, shortWindowErrors, threshold) {
  const longBurn = burnRate(longWindowErrors);
  const shortBurn = burnRate(shortWindowErrors);
  const firing = longBurn >= threshold && shortBurn >= threshold;
  console.log(name + ": long " + longBurn.toFixed(1) + ", short " + shortBurn.toFixed(1) + " -> " + (firing ? "PAGE" : "ok"));
}

// Incident in progress: 1.8% errors over 1 h, 2% over the last 5 min
evaluate("1h/5m @14.4", 0.018, 0.02, 14.4);
// Incident already fixed: the 1 h window is still high, the 5 min window is clean
evaluate("1h/5m @14.4", 0.016, 0.0002, 14.4);
// Short blip: 5 minutes of errors, but the hour is mostly fine
evaluate("1h/5m @14.4", 0.003, 0.03, 14.4);

// How much of the 30-day budget does 1 hour at burn rate 18 consume?
const hoursIn30Days = 30 * 24;
console.log("budget used:", ((18 / hoursIn30Days) * 100).toFixed(1) + "%");`,
      expectedOutput: `1h/5m @14.4: long 18.0, short 20.0 -> PAGE
1h/5m @14.4: long 16.0, short 0.2 -> ok
1h/5m @14.4: long 3.0, short 30.0 -> ok
budget used: 2.5%`,
      explanation: "Requiring both windows avoids two classic alerting failures: paging for a 5-minute blip that barely touches the budget (case 3), and continuing to page for an hour after the incident was fixed (case 2). A burn rate of 18 sustained for one hour consumes 2.5% of a 30-day error budget, which is worth waking someone up for.",
    },
  ],

  internals: `### How metrics are stored

Prometheus-style systems store each **time series** (metric name + unique label set) as a stream of (timestamp, value) samples, compressed with delta-of-delta timestamps and XOR-encoded floats (Gorilla compression, ~1.3 bytes per sample). Memory and index size scale with the number of *active series*, which is why cardinality, not sample count, is the usual cause of outages in metrics backends. Counters are stored as raw totals; \`rate()\` computes the per-second increase at query time and handles counter resets after process restarts.

### How traces are assembled

Each service exports finished spans independently and asynchronously (batched, usually every few seconds). The backend groups spans by trace ID and rebuilds the tree from parent IDs. Clock skew between hosts can make a child appear to start before its parent; viewers adjust for this. Spans that are never exported (a crashed process, a sampling mismatch) leave **orphans** and broken trees.

### OpenTelemetry architecture

- **API**: what libraries call (\`tracer.startActiveSpan\`, \`meter.createHistogram\`). A no-op if no SDK is installed, so libraries can instrument safely.
- **SDK**: sampling, batching, resource attributes (\`service.name\`, \`deployment.environment\`), exporters.
- **Collector**: a separate process that receives OTLP, processes (batch, redact attributes, tail-sample) and exports to one or more backends. It decouples applications from vendors.

### Logs pipeline

Applications write to stdout; the container runtime captures it; an agent (Fluent Bit, Vector, OTel Collector) tails, parses, enriches with pod/host metadata, buffers to disk, and ships. Backpressure matters: a logging backend outage must not block the application, so agents drop or buffer rather than apply backpressure to stdout.

> [!NOTE]
> Since OpenTelemetry's logs signal stabilised, many teams send logs, metrics and traces through the same collector with shared resource attributes, which is what makes jumping between signals reliable.`,

  mistakes: [
    {
      title: "High-cardinality metric labels",
      explanation: "Every unique label combination is a separate time series. Labels like user ID, request ID, full URL or email explode memory in the metrics backend. Use bounded labels (route template, status class, region) and put unbounded identifiers in logs and trace attributes.",
      wrong: { language: "javascript", code: `httpRequests.inc({ path: req.url, userId: req.user.id }); // millions of series` },
      right: { language: "javascript", code: `httpRequests.inc({ route: "/orders/:id", method: req.method, status: String(res.statusCode) });` },
    },
    {
      title: "Logging sensitive data",
      explanation: "Logging whole request bodies or headers leaks passwords, tokens and PII into a system with broad access and long retention, which can be a compliance breach (GDPR, PCI DSS). Redact centrally in the logger and allow-list fields rather than block-list them.",
      wrong: { language: "javascript", code: `logger.info("login", { body: req.body, headers: req.headers });` },
      right: { language: "javascript", code: `logger.info("login", { userId: user.id, ip: req.ip, outcome: "success" });` },
    },
    {
      title: "Not propagating trace context across async boundaries",
      explanation: "If a service calls another without forwarding `traceparent` (or a queue producer does not put it in message headers), the trace breaks into disconnected fragments. Use instrumented HTTP clients and queue libraries, and test that a request produces one connected trace.",
    },
    {
      title: "Alerting on causes instead of symptoms",
      explanation: "Paging on CPU, memory or single error lines creates alert fatigue: most such alerts have no user impact. Page on symptoms (SLO burn rate, error ratio, latency percentiles); use cause metrics on dashboards for diagnosis.",
    },
  ],

  bestPractices: [
    "Emit JSON logs with a consistent schema: timestamp, level, service, trace ID / request ID, message and bounded fields.",
    "Instrument with OpenTelemetry so you can change backends without touching application code.",
    "Collect RED metrics for every service endpoint and USE metrics for every shared resource (pools, queues, disks).",
    "Keep metric label cardinality bounded; review new labels in code review.",
    "Propagate trace context through HTTP, gRPC and message headers; use tail sampling to keep errors and slow traces.",
    "Alert on SLO burn rate with multiple windows; every page must have a runbook link.",
    "Link signals: exemplars from histograms to traces, and trace IDs in every log line.",
  ],

  interview: [
    {
      question: "What is the difference between monitoring and observability?",
      answer: "Monitoring checks known failure modes with predefined dashboards and alerts (\"is the error rate above 1%?\"). Observability is a property of the system: it emits rich, correlated telemetry (structured logs, high-dimensional traces, metrics) so engineers can investigate unknown problems by asking new questions without deploying new code. Monitoring is something you do; observability is something the system has.",
      level: "beginner",
    },
    {
      question: "Explain the RED and USE methods. When do you use each?",
      answer: "RED (Rate, Errors, Duration) is for request-driven services: how many requests, how many fail, how long they take, usually per route. USE (Utilisation, Saturation, Errors) is for resources: how busy a CPU/disk/pool is, how much work is queued waiting for it, and its error count. RED tells you users are affected; USE helps find which resource is the cause.",
      level: "intermediate",
    },
    {
      question: "How does distributed tracing work across services and queues?",
      answer: "The first service creates a trace ID and a root span. Each outgoing call injects the context (trace ID, parent span ID, sampling flag) into headers, standardised as W3C `traceparent`. The callee extracts it and creates child spans with the same trace ID. For queues, context goes in message headers and the consumer's span links to the producer's. Each service exports spans to a collector, and the backend reassembles the tree by trace ID and parent IDs.",
      level: "intermediate",
    },
    {
      question: "Head-based vs tail-based sampling: trade-offs?",
      answer: "Head-based sampling decides at trace start, so it is cheap and consistent across services but random: it drops most errors and slow traces. Tail-based sampling decides after the trace completes, so it can keep all errors and outliers, but it requires buffering every span in a collector tier, consistent routing of spans by trace ID, and more infrastructure. Many teams combine them: head-sample a generous rate, then tail-sample in the collector.",
      level: "advanced",
    },
    {
      question: "Why use burn-rate alerts instead of 'error rate > 1%'?",
      answer: "A fixed threshold ignores the SLO and duration: 1% for 2 minutes is harmless for a 99% SLO and an emergency for 99.99%. Burn rate normalises the error ratio by the error budget, so the alert fires proportionally to how quickly the budget is being consumed. Multi-window checks make it both significant (long window) and current (short window), reducing false pages and speeding reset after recovery.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "parse-traceparent",
      title: "Parse a W3C traceparent header",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `parseTraceparent(header)` that parses a W3C `traceparent` header of the form `version-traceId-parentId-flags` and returns `{ version, traceId, parentId, sampled }`, or `null` if it is invalid.\n\nValid means: exactly 4 parts; `version` is 2 lowercase hex chars and not `ff`; `traceId` is 32 lowercase hex chars and not all zeros; `parentId` is 16 lowercase hex chars and not all zeros; `flags` is 2 lowercase hex chars. `sampled` is `true` when the lowest bit of flags is set.",
      requirements: ["Validate every field with the rules above", "Return null for any invalid header", "Derive `sampled` from bit 0 of the flags"],
      input: `parseTraceparent("00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01")`,
      expectedOutput: "{ version: '00', traceId: '4bf92f3577b34da6a3ce929d0e0e4736', parentId: '00f067aa0ba902b7', sampled: true }",
      starter: `function parseTraceparent(header) {
  const parts = header.split("-");
  // validate each part, then build the result
  return null;
}
`,
      hints: [
        "Use regular expressions such as `/^[0-9a-f]{32}$/` for each part.",
        "An all-zero ID can be detected with `/^0+$/.test(id)`.",
        "`sampled = (parseInt(flags, 16) & 1) === 1`.",
      ],
      tests: [
        { description: "valid sampled header", call: `parseTraceparent("00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01")`, expected: { version: "00", traceId: "4bf92f3577b34da6a3ce929d0e0e4736", parentId: "00f067aa0ba902b7", sampled: true } },
        { description: "valid unsampled header", call: `parseTraceparent("00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-00")`, expected: { version: "00", traceId: "4bf92f3577b34da6a3ce929d0e0e4736", parentId: "00f067aa0ba902b7", sampled: false } },
        { description: "all-zero trace id is invalid", call: `parseTraceparent("00-00000000000000000000000000000000-00f067aa0ba902b7-01")`, expected: null },
        { description: "short parent id is invalid", call: `parseTraceparent("00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba9-01")`, expected: null },
        { description: "version ff is invalid", call: `parseTraceparent("ff-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01")`, expected: null, hidden: true },
        { description: "uppercase hex is invalid", call: `parseTraceparent("00-4BF92F3577B34DA6A3CE929D0E0E4736-00f067aa0ba902b7-01")`, expected: null, hidden: true },
        { description: "flags 03 still sampled", call: `parseTraceparent("00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-03").sampled`, expected: true, hidden: true },
      ],
      solution: `function parseTraceparent(header) {
  const parts = header.split("-");
  if (parts.length !== 4) return null;
  const [version, traceId, parentId, flags] = parts;
  const hex = (s, n) => new RegExp("^[0-9a-f]{" + n + "}$").test(s);
  if (!hex(version, 2) || version === "ff") return null;
  if (!hex(traceId, 32) || /^0+$/.test(traceId)) return null;
  if (!hex(parentId, 16) || /^0+$/.test(parentId)) return null;
  if (!hex(flags, 2)) return null;
  return { version, traceId, parentId, sampled: (parseInt(flags, 16) & 1) === 1 };
}`,
      explanation: "Propagators must be strict: accepting malformed headers would let one buggy client corrupt traces downstream, so invalid headers are dropped and a new trace is started instead. The `sampled` flag is a bit field (other bits are reserved for future use), which is why you test bit 0 instead of comparing to `\"01\"`.",
    },
    {
      kind: "code",
      id: "cumulative-buckets",
      title: "Cumulative histogram buckets",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `toBuckets(samples, bounds)` that returns Prometheus-style **cumulative** bucket counts: one count per bound (count of samples `<=` that bound), followed by a final `+Inf` count equal to the total number of samples. `bounds` is sorted ascending and does not include Infinity.",
      requirements: ["Return an array of length `bounds.length + 1`", "Counts are cumulative (non-decreasing)", "The last element equals `samples.length`"],
      input: "toBuckets([12, 45, 80, 300], [50, 100, 250])",
      expectedOutput: "[ 2, 3, 3, 4 ]",
      starter: `function toBuckets(samples, bounds) {
  return [];
}
`,
      hints: [
        "For each bound, count samples with `value <= bound`.",
        "Append `samples.length` for the +Inf bucket.",
      ],
      tests: [
        { description: "basic buckets", call: "toBuckets([12, 45, 80, 300], [50, 100, 250])", expected: [2, 3, 3, 4] },
        { description: "boundary values are included (le)", call: "toBuckets([50, 100], [50, 100])", expected: [1, 2, 2] },
        { description: "no samples", call: "toBuckets([], [10, 20])", expected: [0, 0, 0] },
        { description: "all above the highest bound", call: "toBuckets([500, 900], [100, 250])", expected: [0, 0, 2], hidden: true },
      ],
      solution: `function toBuckets(samples, bounds) {
  const counts = bounds.map((le) => samples.filter((v) => v <= le).length);
  counts.push(samples.length);
  return counts;
}`,
      explanation: "Cumulative buckets (`le` = less than or equal) are what Prometheus exposes. Because each bucket is a counter, buckets from many instances can be summed and rated, then turned into quantiles at query time. A real client library increments one bucket per observation (finding it by binary search) rather than recounting; the output is the same.",
    },
    {
      kind: "code",
      id: "span-self-time",
      title: "Self time with parallel children",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `selfTimes(spans)` where each span is `{ id, parent, start, end }`. Return an object mapping each span id to its **self time**: its duration minus the time covered by the **union** of its direct children's intervals (clipped to the parent's own interval). Children may overlap (parallel calls), so you cannot just subtract the sum of their durations.",
      requirements: ["Handle overlapping children by merging intervals", "Clip child intervals to the parent's [start, end]", "Return an object keyed by span id"],
      input: `selfTimes([{ id: "a", parent: null, start: 0, end: 100 }, { id: "b", parent: "a", start: 10, end: 60 }, { id: "c", parent: "a", start: 40, end: 80 }])`,
      expectedOutput: "{ a: 30, b: 50, c: 40 }",
      starter: `function selfTimes(spans) {
  const result = {};
  for (const span of spans) {
    // subtract the covered time of the children
    result[span.id] = span.end - span.start;
  }
  return result;
}
`,
      hints: [
        "For a span, collect its children's intervals and clip them: `[Math.max(c.start, s.start), Math.min(c.end, s.end)]`.",
        "Sort the intervals by start, then merge overlapping ones while summing the merged lengths.",
        "Self time = duration − merged covered length.",
      ],
      tests: [
        { description: "overlapping parallel children", call: `selfTimes([{ id: "a", parent: null, start: 0, end: 100 }, { id: "b", parent: "a", start: 10, end: 60 }, { id: "c", parent: "a", start: 40, end: 80 }])`, expected: { a: 30, b: 50, c: 40 } },
        { description: "sequential children", call: `selfTimes([{ id: "r", parent: null, start: 0, end: 50 }, { id: "x", parent: "r", start: 0, end: 10 }, { id: "y", parent: "r", start: 20, end: 30 }])`, expected: { r: 30, x: 10, y: 10 } },
        { description: "nested grandchildren only count for their parent", call: `selfTimes([{ id: "a", parent: null, start: 0, end: 100 }, { id: "b", parent: "a", start: 0, end: 50 }, { id: "c", parent: "b", start: 10, end: 40 }])`, expected: { a: 50, b: 20, c: 30 } },
        { description: "child overrunning its parent is clipped", call: `selfTimes([{ id: "p", parent: null, start: 0, end: 40 }, { id: "q", parent: "p", start: 30, end: 70 }])`, expected: { p: 30, q: 40 }, hidden: true },
      ],
      solution: `function selfTimes(spans) {
  const result = {};
  for (const s of spans) {
    const intervals = spans
      .filter((c) => c.parent === s.id)
      .map((c) => [Math.max(c.start, s.start), Math.min(c.end, s.end)])
      .filter(([a, b]) => b > a)
      .sort((x, y) => x[0] - y[0]);
    let covered = 0;
    let curStart = null;
    let curEnd = null;
    for (const [a, b] of intervals) {
      if (curEnd === null || a > curEnd) {
        if (curEnd !== null) covered += curEnd - curStart;
        curStart = a;
        curEnd = b;
      } else {
        curEnd = Math.max(curEnd, b);
      }
    }
    if (curEnd !== null) covered += curEnd - curStart;
    result[s.id] = s.end - s.start - covered;
  }
  return result;
}`,
      explanation: "Trace viewers compute self time exactly like this. With parallel children, subtracting the sum of durations would double-count overlapping time (here 100 − 50 − 40 = 10 instead of the correct 30). Merging intervals gives the wall-clock time during which at least one child was running. Clipping protects against clock skew where a child appears to end after its parent.",
    },
  ],

  quiz: [
    {
      id: "q-metric-type",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which metric type should you use for the number of messages currently waiting in a queue?",
      options: ["Counter", "Gauge", "Histogram", "Log line"],
      answer: 1,
      explanation: "Queue depth goes up and down, so it is a gauge. A counter only increases (you would use counters for messages *enqueued* and *dequeued* totals).",
    },
    {
      id: "q-cardinality",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After a deploy, the Prometheus server runs out of memory. Which change is the most likely cause?",
      code: { language: "javascript", code: `requestDuration.observe({ route: req.route.path, customerId: req.user.id }, ms);` },
      options: ["Using a histogram instead of a summary", "Adding the `customerId` label", "Observing in milliseconds", "Using the route template as a label"],
      answer: 1,
      explanation: "Each unique customer creates a new set of histogram series (one per bucket). With millions of customers this explodes the series count. Route templates are bounded and fine.",
    },
    {
      id: "q-red",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "The RED method stands for Rate, Errors and ____.",
      accepted: ["duration", "Duration"],
      explanation: "RED = Rate, Errors, Duration, the three golden signals for request-driven services (the fourth Google signal, saturation, comes from USE).",
    },
    {
      id: "q-tail-sampling",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "With 1% head-based sampling, you are guaranteed to keep the trace of every request that returned a 500 error.",
      answer: false,
      explanation: "Head sampling decides before the outcome is known, so 99% of error traces are dropped. Tail-based sampling can keep all errors because it decides after the trace completes.",
    },
    {
      id: "q-burn",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "Your SLO is 99.9% success. Over the last hour, 0.5% of requests failed. What is the burn rate?",
      options: ["0.5", "2", "5", "50"],
      answer: 2,
      explanation: "Burn rate = 0.005 ÷ 0.001 = 5. At that rate the 30-day budget would be gone in 6 days.",
    },
    {
      id: "q-signals",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "A customer reports that checkout took 9 seconds at 14:07 with request ID `req-91c2`. Which signals help you find the cause? (Select all that apply)",
      options: ["Logs filtered by `requestId = req-91c2`", "The trace for that request, looking for the longest spans", "The p99 latency histogram for /checkout around 14:07", "The total count of deployments this year"],
      answers: [0, 1, 2],
      explanation: "Correlated logs show what happened, the trace shows where the time went, and the latency histogram shows whether it was isolated or part of a wider regression.",
    },
  ],

  recap: [
    "Observability = understanding unknown problems from emitted telemetry: logs, metrics, traces.",
    "Logs: structured JSON, levels, a request/trace ID on every line, redaction of secrets and PII.",
    "Metrics: counters (rate them), gauges, histograms (cumulative buckets); RED for services, USE for resources.",
    "Keep metric label cardinality bounded; unbounded IDs belong in logs and traces.",
    "Traces: spans with parent links, context propagated via W3C traceparent; look at the critical path and self time.",
    "Tail sampling keeps errors and slow requests; head sampling is cheap but random.",
    "Alert on SLO burn rate with long and short windows, not on causes like CPU.",
  ],

  flashcards: [
    { id: "fc-three-pillars", kind: "definition", front: "The three pillars of observability?", back: "**Logs** (events), **metrics** (aggregated numbers over time), **traces** (one request's path as a span tree)." },
    { id: "fc-red-use", kind: "concept", front: "RED vs USE?", back: "RED = Rate, Errors, Duration (services). USE = Utilisation, Saturation, Errors (resources)." },
    { id: "fc-traceparent", kind: "syntax", front: "Format of a traceparent header?", back: "`version-traceId(32 hex)-parentSpanId(16 hex)-flags`, e.g. `00-4bf9…4736-00f0…02b7-01`." },
    { id: "fc-cardinality", kind: "mistake", front: "Why not label metrics with userId?", back: "Each unique label set is a time series; millions of users = millions of series = metrics backend outage." },
    { id: "fc-burn", kind: "interview", front: "Burn rate formula?", back: "`error ratio ÷ (1 − SLO)`. 1 = spending the budget exactly over the SLO window." },
  ],

  references: [
    { label: "OpenTelemetry documentation", url: "https://opentelemetry.io/docs/" },
    { label: "W3C Trace Context", url: "https://www.w3.org/TR/trace-context/" },
    { label: "Google SRE Workbook: Alerting on SLOs", url: "https://sre.google/workbook/alerting-on-slos/" },
    { label: "Prometheus: Metric types", url: "https://prometheus.io/docs/concepts/metric_types/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Fault tolerance and disaster recovery                            */
/* -------------------------------------------------------------------------- */

const faultTolerance: Lesson = {
  slug: "fault-tolerance-and-disaster-recovery",
  title: "Fault Tolerance and Disaster Recovery: Timeouts, Retries, Circuit Breakers, RPO and RTO",
  level: "advanced",
  minutes: 50,
  summary: "Keep systems working when parts fail: timeouts, retries with backoff and jitter, circuit breakers, bulkheads, load shedding, and disaster-recovery strategies chosen from RPO and RTO.",
  objectives: [
    "Classify common failure modes in distributed systems",
    "Apply timeouts, retries with exponential backoff and jitter, and circuit breakers correctly",
    "Use bulkheads, load shedding and graceful degradation to contain failures",
    "Define RPO and RTO and choose a disaster-recovery strategy that meets them",
    "Explain how chaos engineering validates resilience",
  ],
  keyConcepts: ["Fault vs failure", "Timeouts", "Exponential backoff", "Jitter", "Retry storm", "Circuit breaker", "Bulkhead", "Load shedding", "Graceful degradation", "RPO / RTO", "Backup and restore", "Pilot light", "Warm standby", "Multi-site active/active", "Chaos engineering"],

  what: `**Fault tolerance** is a system's ability to keep providing service, possibly degraded, when some of its components fail. A *fault* is a component misbehaving (a disk dies, a dependency times out); a *failure* is the system as a whole not meeting its specification. Fault tolerance stops faults from becoming failures.

**Disaster recovery (DR)** covers the larger events where a whole data center, region or dataset is lost: a region-wide outage, accidental deletion of a production database, ransomware. DR is measured by two targets:

- **RPO (Recovery Point Objective)**: how much data you can afford to lose, measured in time ("at most 5 minutes of writes").
- **RTO (Recovery Time Objective)**: how long you can afford to be down ("back online within 1 hour").`,

  why: `At scale, failure is constant, not exceptional. With 10,000 disks at a 2% annual failure rate, a disk dies roughly every two days. Networks partition, deploys go wrong, certificates expire, cloud regions have bad days, and a single slow dependency can exhaust every thread in its callers.

Without explicit resilience patterns, a minor fault **cascades**: a slow database makes API threads pile up, the API stops responding, clients retry, the extra load makes the database slower still, and the whole platform goes down. With them, the same fault produces a slightly degraded page for a few minutes. DR planning matters because the rare catastrophic event (deleted data, lost region) is exactly the one with no time to improvise.`,

  how: `Resilience is layered:

1. **Timeouts** bound how long any call can hold resources. Every network call needs one.
2. **Retries** recover from transient faults, using **exponential backoff** (wait 100 ms, 200 ms, 400 ms…) with **jitter** (randomised waits) so clients do not retry in synchronised waves, plus a **retry budget** so retries cannot multiply load. Only retry idempotent operations (or use idempotency keys).
3. **Circuit breakers** stop calling a dependency that is clearly failing: after N failures the breaker *opens* and fails fast; after a cooldown it lets one *half-open* trial through; success *closes* it again.
4. **Bulkheads** isolate resources (separate connection pools, thread pools or instances per dependency or tenant) so one failing area cannot sink the whole ship.
5. **Load shedding and graceful degradation** reject or simplify low-priority work when overloaded (serve cached recommendations, hide the reviews widget) so critical paths keep working.
6. **Redundancy** removes single points of failure: multiple instances across availability zones, replicated databases with automatic failover.
7. **Backups and DR** handle what redundancy cannot: point-in-time recovery from corruption and a tested plan to run in another region, sized to the RPO and RTO.`,

  subtopics: [
    {
      title: "Failure modes in distributed systems",
      body: `| Failure mode | Example | Typical defence |
|---|---|---|
| Crash / fail-stop | Process OOM-killed, instance terminated | Redundancy, health checks, restarts |
| Slow / gray failure | Dependency answers in 30 s instead of 30 ms | Timeouts, circuit breakers, hedging |
| Network partition | Two AZs cannot talk to each other | Quorums, fencing, retries |
| Overload | Traffic spike, retry storm | Rate limiting, load shedding, autoscaling |
| Dependency failure | Payment provider outage | Circuit breaker, fallback, queue and retry later |
| Correlated failure | Bad config pushed everywhere, region outage | Staged rollouts, multi-AZ/region, DR |
| Data corruption / deletion | \`DELETE\` without \`WHERE\`, buggy migration | Backups, point-in-time recovery, soft deletes |

Slow failures are often worse than crashes: a crashed instance is removed by health checks, but a slow one keeps accepting requests and holding connections.`,
    },
    {
      title: "Timeouts, retries, backoff and jitter",
      body: `- **Timeouts**: set them from the dependency's latency SLO (e.g. slightly above its p99.9), and make sure the caller's overall deadline is larger than the sum of downstream timeouts plus retries. Propagate deadlines (gRPC does this natively) so downstream services stop work the caller has already abandoned.
- **Exponential backoff**: \`delay = min(cap, base × 2^attempt)\`.
- **Full jitter** (from the AWS Architecture Blog): \`delay = random(0, min(cap, base × 2^attempt))\`. It spreads retries evenly and minimises total load on the recovering server.
- **Limit attempts** (usually 2–3) and use a **retry budget** (e.g. retries may add at most 10% extra traffic). Retrying at every layer of a 4-deep call chain with 3 attempts each multiplies load up to 3⁴ = 81×.
- **Only retry safe operations**: idempotent reads, or writes protected by idempotency keys. Never retry 4xx validation errors; do retry 429/503 (respecting \`Retry-After\`) and connection errors.`,
    },
    {
      title: "Circuit breakers",
      body: `A circuit breaker wraps calls to a dependency and tracks recent outcomes:

| State | Behaviour | Transition |
|---|---|---|
| **Closed** | Calls pass through; failures are counted | Failure threshold reached → Open |
| **Open** | Calls fail immediately (or use a fallback) | Cooldown elapsed → Half-open |
| **Half-open** | A limited number of trial calls pass | Trial succeeds → Closed; fails → Open |

Benefits: callers stop wasting threads and time on a dead dependency, and the dependency gets breathing room to recover instead of being hammered. Thresholds are usually a failure *ratio* over a sliding window with a minimum request count (e.g. ≥ 50% failures over the last 20 calls). Libraries: Resilience4j (Java), Polly (.NET), opossum (Node.js); service meshes like Istio/Envoy implement *outlier detection*, which is similar at the network level.`,
    },
    {
      title: "Bulkheads, load shedding and graceful degradation",
      body: `- **Bulkheads**: give each dependency its own bounded pool. If the recommendations service hangs, only its 20 connections are stuck; the 200 connections reserved for checkout keep working. Per-tenant bulkheads stop one noisy customer from starving others.
- **Load shedding**: when a server is past its capacity, rejecting excess requests quickly (HTTP 503 with \`Retry-After\`) keeps latency acceptable for the requests it does accept. Shed by priority: health checks and checkout before analytics beacons. Bound queues; an unbounded queue just converts overload into huge latency and memory exhaustion.
- **Graceful degradation**: define fallbacks per feature: serve stale cache, a default list of popular products, or hide a non-critical widget. The page works with reduced functionality instead of returning an error.`,
    },
    {
      title: "RPO, RTO, backups and DR strategies",
      body: `**Backups**: follow the **3-2-1 rule**: 3 copies of data, on 2 different media/storage types, 1 off-site (another region/account), ideally one immutable copy against ransomware. Databases add **point-in-time recovery (PITR)**: a base backup plus continuous WAL/binlog archiving lets you restore to any second, e.g. one second before a bad migration. A backup that has never been restored is a hope, not a backup: test restores regularly and measure how long they take.

AWS describes four DR strategies, from cheapest to fastest:

| Strategy | Secondary region | Typical RPO | Typical RTO | Cost |
|---|---|---|---|---|
| **Backup & restore** | Only backups | Hours | Hours (up to a day) | $ |
| **Pilot light** | Data replicated live; core infra provisioned but switched off/scaled to zero | Minutes or less | Tens of minutes | $$ |
| **Warm standby** | Scaled-down but fully running copy | Seconds to minutes | Minutes | $$$ |
| **Multi-site active/active** | Full capacity serving traffic in each region | Near zero | Near zero (seconds) | $$$$ |

Pick the cheapest strategy that meets the RPO and RTO the business agrees to for *each* system; not everything needs active/active.`,
    },
    {
      title: "Chaos engineering and game days",
      body: `**Chaos engineering** is running controlled experiments that inject faults (kill instances, add latency, drop network traffic between AZs, fail a dependency) to verify that resilience mechanisms actually work. The method:

1. Define steady state with metrics (success rate, p99).
2. Hypothesise it will hold when a fault is injected.
3. Inject the fault with a small **blast radius** and an abort button.
4. Compare, learn, fix, then widen the scope.

Tools: Netflix Chaos Monkey, AWS Fault Injection Service, Gremlin, Chaos Mesh / LitmusChaos for Kubernetes. **Game days** apply the same idea to people: rehearse a region failover or a database restore with the on-call team and measure the real RTO.`,
    },
  ],

  syntax: {
    body: "The core resilience wrapper most services end up with: a deadline per attempt, limited retries with full-jitter backoff, and only for retryable errors.",
    code: {
      language: "typescript",
      code: `async function callWithRetry<T>(
  fn: (signal: AbortSignal) => Promise<T>,
  { attempts = 3, baseMs = 100, capMs = 2000, timeoutMs = 500 } = {},
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn(AbortSignal.timeout(timeoutMs)); // per-attempt timeout
    } catch (err) {
      if (attempt + 1 >= attempts || !isRetryable(err)) throw err;
      const ceiling = Math.min(capMs, baseMs * 2 ** attempt);
      await new Promise((r) => setTimeout(r, Math.random() * ceiling)); // full jitter
    }
  }
}`,
    },
  },

  examples: [
    {
      id: "timeout-race",
      title: "A timeout around any promise",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout after " + ms + "ms")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

const reply = (text, ms) => new Promise((resolve) => setTimeout(() => resolve(text), ms));

try {
  console.log(await withTimeout(reply("fast reply", 10), 100));
} catch (err) {
  console.log(err.message);
}

try {
  console.log(await withTimeout(reply("slow reply", 200), 50));
} catch (err) {
  console.log(err.message);
}`,
      expectedOutput: `fast reply
timeout after 50ms`,
      explanation: "`Promise.race` settles with whichever promise finishes first. The caller stops waiting after 50 ms and can free its resources or fall back. Note that the slow operation itself keeps running: real clients should also *cancel* it (an `AbortSignal` passed to `fetch` or the database driver) so the work and the connection are released.",
    },
    {
      id: "backoff-jitter",
      title: "Exponential backoff with and without full jitter",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A deterministic "random" source so the output is reproducible
function sequence(values) {
  let i = 0;
  return () => values[i++ % values.length];
}

function delays(attempts, baseMs, capMs, random) {
  const out = [];
  for (let attempt = 0; attempt < attempts; attempt++) {
    const ceiling = Math.min(capMs, baseMs * 2 ** attempt);
    out.push(random ? Math.floor(random() * ceiling) : ceiling);
  }
  return out;
}

console.log("no jitter:  ", delays(6, 100, 2000));
console.log("full jitter:", delays(6, 100, 2000, sequence([0.9, 0.1, 0.5, 0.75, 0.25, 0.5])));

// 1,000 clients fail at the same instant and retry once without jitter:
// they all come back together at t = 100 ms.
const noJitter = new Set(Array.from({ length: 1000 }, () => delays(1, 100, 2000)[0]));
console.log("distinct retry times without jitter:", noJitter.size);`,
      expectedOutput: `no jitter:   [ 100, 200, 400, 800, 1600, 2000 ]
full jitter: [ 90, 20, 200, 600, 400, 1000 ]
distinct retry times without jitter: 1`,
      explanation: "Plain exponential backoff spaces out retries from *one* client, but if many clients failed together (a database failover) they retry in synchronised waves that hit the recovering server all at once: one distinct retry time for 1,000 clients. Full jitter picks a uniform random delay in `[0, ceiling)`, spreading the same retries across the whole window. The cap stops delays from growing without bound.",
    },
    {
      id: "circuit-breaker-sim",
      title: "A circuit breaker protecting a failing dependency",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function createBreaker({ failureThreshold, cooldownMs }) {
  let state = "closed";
  let failures = 0;
  let openedAt = 0;
  return {
    call(now, dependencyOk) {
      if (state === "open") {
        if (now - openedAt < cooldownMs) return "rejected (fast fail)";
        state = "half-open"; // cooldown over: allow one trial
      }
      if (dependencyOk) {
        state = "closed";
        failures = 0;
        return "ok";
      }
      failures++;
      if (state === "half-open" || failures >= failureThreshold) {
        state = "open";
        openedAt = now;
        failures = 0;
      }
      return "failed";
    },
    get state() { return state; },
  };
}

const breaker = createBreaker({ failureThreshold: 3, cooldownMs: 1000 });
// [time ms, is the dependency healthy?]
const timeline = [[0, false], [100, false], [200, false], [300, false], [900, false],
                  [1300, false], [1400, false], [2400, true], [2500, true]];

for (const [t, ok] of timeline) {
  const result = breaker.call(t, ok);
  console.log("t=" + t + " " + result + " -> " + breaker.state);
}`,
      expectedOutput: `t=0 failed -> closed
t=100 failed -> closed
t=200 failed -> open
t=300 rejected (fast fail) -> open
t=900 rejected (fast fail) -> open
t=1300 failed -> open
t=1400 rejected (fast fail) -> open
t=2400 ok -> closed
t=2500 ok -> closed`,
      explanation: "After three consecutive failures the breaker opens and later calls fail instantly without touching the dependency. At t=1300 the cooldown has passed, so one half-open trial is allowed; it fails, so the breaker re-opens with a fresh cooldown. At t=2400 the trial succeeds and the breaker closes. Time is passed in explicitly, which is also how you make breaker logic unit-testable.",
    },
    {
      id: "load-shedding",
      title: "Real-world: priority load shedding under overload",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const PRIORITY = { critical: 0, normal: 1, background: 2 };

// Admit requests by priority until capacity is used; shed the rest with 503.
function admit(requests, capacity) {
  const sorted = [...requests].sort((a, b) => PRIORITY[a.kind] - PRIORITY[b.kind]);
  const accepted = sorted.slice(0, capacity).map((r) => r.id);
  const shed = sorted.slice(capacity).map((r) => r.id);
  return { accepted, shed };
}

const incoming = [
  { id: "analytics-1", kind: "background" },
  { id: "checkout-1", kind: "critical" },
  { id: "browse-1", kind: "normal" },
  { id: "analytics-2", kind: "background" },
  { id: "checkout-2", kind: "critical" },
  { id: "browse-2", kind: "normal" },
];

console.log(admit(incoming, 4));
console.log(admit(incoming, 2));`,
      expectedOutput: `{ accepted: [ 'checkout-1', 'checkout-2', 'browse-1', 'browse-2' ], shed: [ 'analytics-1', 'analytics-2' ] }
{ accepted: [ 'checkout-1', 'checkout-2' ], shed: [ 'browse-1', 'browse-2', 'analytics-1', 'analytics-2' ] }`,
      explanation: "When a server is overloaded, serving every request slowly means serving none of them within their timeouts. Shedding the lowest-priority work first keeps revenue-critical paths healthy. Production systems shed based on concurrency or queue time (e.g. reject when a request has waited longer than its deadline) and return `503` with `Retry-After` so well-behaved clients back off. `Array.prototype.sort` is stable, so requests keep arrival order within a priority.",
    },
  ],

  visualization: {
    id: "aws-architecture",
    caption: "Look at how the architecture spreads instances across availability zones and replicates the database. Identify which single component failure each redundancy removes, and what would still require a cross-region DR plan.",
  },

  internals: `### Why retries can take a system down

Suppose a service normally gets 1,000 req/s and its database briefly slows down so 50% of calls time out. If every client retries 3 times immediately, offered load jumps toward 2,500 req/s exactly when capacity has *dropped*. This positive feedback loop is a **retry storm** (or *metastable failure*: the system stays down even after the original trigger disappears, because the retry load alone exceeds capacity). Defences work together: jittered backoff spreads load in time, retry budgets cap the extra load (gRPC and Envoy support them), circuit breakers cut load to zero on a failing dependency, and load shedding protects the server itself.

### Timeouts and deadline propagation

If the edge has a 2 s deadline and calls A (timeout 2 s), which calls B (timeout 2 s), B may keep working long after the user has given up. Deadline propagation passes the *remaining* time budget downstream (\`grpc-timeout\` header, or a custom \`X-Request-Deadline\`) and each hop subtracts its own elapsed time; when the budget is gone, work is cancelled.

### How failover works

- **Load balancer health checks** remove an unhealthy instance within a few check intervals (e.g. 3 × 10 s).
- **Database failover** (e.g. Amazon RDS Multi-AZ, Patroni for PostgreSQL) promotes a synchronous standby when the primary fails, then updates DNS or a virtual IP; typical failover takes tens of seconds to a couple of minutes. With synchronous replication RPO is 0; with asynchronous replication, the last unreplicated transactions are lost.
- **Fencing** prevents split brain: the old primary must be stopped (or its writes rejected via a fencing token / epoch number) before the new one accepts writes.
- **Region failover** usually relies on DNS (Route 53 health-checked failover records) or global anycast load balancers; DNS TTLs and client caching add minutes to RTO.

> [!WARNING]
> DR plans fail most often on the untested parts: missing secrets in the secondary region, an expired runbook, IAM permissions, or a restore that takes 9 hours because nobody measured it. Rehearse failovers on a schedule.`,

  mistakes: [
    {
      title: "Calls without timeouts",
      explanation: "Many HTTP clients and database drivers default to no timeout or a very long one. A hung dependency then holds a thread, socket and memory per request until the caller exhausts its pool and stops serving everything.",
      wrong: { language: "javascript", code: `const res = await fetch("https://inventory.internal/stock/42"); // may wait forever` },
      right: { language: "javascript", code: `const res = await fetch("https://inventory.internal/stock/42", {\n  signal: AbortSignal.timeout(300), // fail after 300 ms\n});` },
    },
    {
      title: "Immediate retries in a tight loop",
      explanation: "Retrying immediately, forever, or at every layer amplifies load on a struggling dependency and causes retry storms. Use a small attempt limit, exponential backoff with jitter, and retry at one layer only.",
      wrong: { language: "javascript", code: `while (true) {\n  try { return await charge(order); } catch { /* try again right away */ }\n}` },
      right: { language: "javascript", code: `for (let attempt = 0; attempt < 3; attempt++) {\n  try { return await charge(order, { idempotencyKey: order.id }); }\n  catch (err) {\n    if (!isRetryable(err) || attempt === 2) throw err;\n    await sleep(Math.random() * Math.min(2000, 100 * 2 ** attempt));\n  }\n}` },
    },
    {
      title: "Retrying non-idempotent operations",
      explanation: "If a `POST /payments` timed out, the payment may have succeeded. Retrying without an idempotency key can charge the customer twice. Make writes idempotent (client-generated keys stored with a unique constraint) before adding retries.",
    },
    {
      title: "Backups that were never restored",
      explanation: "Backups fail silently: wrong bucket, missing permissions, corrupt files, or a restore time far beyond the RTO. Automate periodic restore tests into an isolated environment and verify row counts and checksums.",
    },
    {
      title: "Treating replication as a backup",
      explanation: "Replicas faithfully copy mistakes: a `DROP TABLE` or a bad migration is replicated within milliseconds. You also need point-in-time backups that are independent of the live cluster.",
    },
  ],

  bestPractices: [
    "Put a timeout on every network call and propagate deadlines downstream.",
    "Retry only idempotent or idempotency-keyed operations, with capped exponential backoff, full jitter and a retry budget.",
    "Wrap unreliable dependencies in circuit breakers with fallbacks, and expose breaker state as a metric.",
    "Isolate pools per dependency (bulkheads) and bound every queue.",
    "Shed load by priority before latency collapses; return 503 with Retry-After.",
    "Define RPO/RTO per system with the business and choose the cheapest DR strategy that meets them.",
    "Follow 3-2-1 backups with PITR, keep an immutable off-account copy, and test restores regularly.",
    "Run chaos experiments and failover game days with a small blast radius and clear abort criteria.",
  ],

  interview: [
    {
      question: "Why add jitter to exponential backoff?",
      answer: "Without jitter, clients that failed at the same moment (e.g. during a failover) compute identical delays and retry in synchronised waves that hit the recovering service at full force. Jitter randomises delays so retries spread over the window. AWS's analysis found full jitter (`random(0, min(cap, base·2^n))`) minimises both total calls and completion time compared with no jitter.",
      level: "intermediate",
    },
    {
      question: "Explain the circuit breaker states and why the pattern helps.",
      answer: "Closed: calls flow and failures are counted. When failures exceed a threshold, it opens: calls fail fast (or use a fallback) without hitting the dependency. After a cooldown it goes half-open and lets limited trial calls through; success closes it, failure re-opens it. It saves callers' threads and latency during an outage and gives the failing service room to recover, preventing cascading failure.",
      level: "intermediate",
    },
    {
      question: "What are RPO and RTO? Which DR strategy would you choose for RPO 1 minute, RTO 15 minutes?",
      answer: "RPO is the maximum acceptable data loss measured in time; RTO is the maximum acceptable downtime. RPO 1 minute requires continuous asynchronous replication to the DR region (backups alone are too coarse). RTO 15 minutes rules out backup & restore and is tight for pilot light (which must provision and scale compute), so warm standby, a scaled-down running copy that is scaled up and receives traffic via DNS failover, is the natural fit. Active/active would also meet it but at much higher cost and complexity.",
      level: "advanced",
    },
    {
      question: "What is a metastable failure and how do you prevent it?",
      answer: "A state where a system remains overloaded even after the original trigger is gone, because a self-sustaining feedback loop (typically retries, or cache misses after a cache flush) keeps load above capacity. Prevention: retry budgets and jittered backoff, circuit breakers, load shedding at the server, request deadlines so stale work is dropped, and capacity headroom. Recovery often needs a manual intervention such as shedding load hard or disabling retries.",
      level: "expert",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "backoff-schedule",
      title: "Full-jitter backoff schedule",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `backoffDelays(attempts, baseMs, capMs, random)` that returns an array of `attempts` delays. Delay *n* (0-based) is `Math.floor(random() * Math.min(capMs, baseMs * 2 ** n))`, which is full jitter. `random` is a function returning a number in `[0, 1)`; it is injected so tests are deterministic.",
      requirements: ["Exponential ceiling `baseMs * 2^n`", "Ceiling capped at `capMs`", "Call `random()` exactly once per delay, in order"],
      input: "backoffDelays(4, 100, 1000, () => 0.5)",
      expectedOutput: "[ 50, 100, 200, 400 ]",
      starter: `function backoffDelays(attempts, baseMs, capMs, random) {
  const delays = [];
  return delays;
}
`,
      hints: [
        "Loop `for (let n = 0; n < attempts; n++)`.",
        "`const ceiling = Math.min(capMs, baseMs * 2 ** n);` then push `Math.floor(random() * ceiling)`.",
      ],
      tests: [
        { description: "half of each ceiling", call: "backoffDelays(4, 100, 1000, () => 0.5)", expected: [50, 100, 200, 400] },
        { description: "cap applies", call: "backoffDelays(6, 100, 1000, () => 0.5)", expected: [50, 100, 200, 400, 500, 500] },
        { description: "random 0 gives immediate retries", call: "backoffDelays(3, 200, 5000, () => 0)", expected: [0, 0, 0] },
        { description: "uses random in order", call: "(() => { const v = [0.9, 0.1, 0.5]; let i = 0; return backoffDelays(3, 100, 10000, () => v[i++]); })()", expected: [90, 20, 200], hidden: true },
        { description: "zero attempts", call: "backoffDelays(0, 100, 1000, () => 0.5)", expected: [], hidden: true },
      ],
      solution: `function backoffDelays(attempts, baseMs, capMs, random) {
  const delays = [];
  for (let n = 0; n < attempts; n++) {
    const ceiling = Math.min(capMs, baseMs * 2 ** n);
    delays.push(Math.floor(random() * ceiling));
  }
  return delays;
}`,
      explanation: "The ceiling grows exponentially to back off from a struggling dependency, the cap stops it growing without bound, and the random factor spreads clients across the window. Injecting `random` is a standard technique for testing code that uses randomness or time.",
    },
    {
      kind: "code",
      id: "circuit-breaker",
      title: "Circuit breaker state machine",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `createBreaker({ failureThreshold, cooldownMs })` returning an object with four methods; every method takes the current time `now` in ms:\n\n- `state(now)` → `\"closed\"`, `\"open\"` or `\"half-open\"`. An open breaker reports `\"half-open\"` once `now - openedAt >= cooldownMs`.\n- `allow(now)` → boolean. Closed: `true`. Open: `false`. Half-open: `true` for the **first** call only (one trial in flight), `false` for later calls until that trial reports back.\n- `failure(now)`: closed → count consecutive failures, open when the count reaches `failureThreshold` (`openedAt = now`). Half-open → open again with `openedAt = now`. Open → ignored.\n- `success(now)`: closed → reset the failure count. Half-open → close and reset. Open → ignored.",
      requirements: ["Three states with the transitions above", "Consecutive-failure counting reset by success", "Only one trial call allowed while half-open", "No real clock: always use the `now` argument"],
      input: "b.failure(0); b.failure(1); b.failure(2); b.state(3)",
      expectedOutput: "\"open\" (with failureThreshold 3)",
      starter: `function createBreaker({ failureThreshold, cooldownMs }) {
  return {
    state(now) { return "closed"; },
    allow(now) { return true; },
    failure(now) {},
    success(now) {},
  };
}
`,
      hints: [
        "Keep `state`, `failures`, `openedAt` and `trialInFlight` in closure variables.",
        "Write a helper `current(now)` that moves `open` to `half-open` when the cooldown has elapsed (and resets `trialInFlight`); call it at the start of every method.",
        "In `allow`, when half-open and no trial is in flight, set `trialInFlight = true` and return true.",
      ],
      tests: [
        { description: "opens after threshold consecutive failures", call: "(() => { const b = createBreaker({ failureThreshold: 3, cooldownMs: 1000 }); b.failure(0); b.failure(1); const before = b.state(2); b.failure(2); return [before, b.state(3), b.allow(3)]; })()", expected: ["closed", "open", false] },
        { description: "success resets the consecutive count", call: "(() => { const b = createBreaker({ failureThreshold: 3, cooldownMs: 1000 }); b.failure(0); b.failure(1); b.success(2); b.failure(3); b.failure(4); return b.state(5); })()", expected: "closed" },
        { description: "half-open after cooldown allows exactly one trial", call: "(() => { const b = createBreaker({ failureThreshold: 2, cooldownMs: 1000 }); b.failure(0); b.failure(10); return [b.state(500), b.state(1010), b.allow(1010), b.allow(1011)]; })()", expected: ["open", "half-open", true, false] },
        { description: "successful trial closes the breaker", call: "(() => { const b = createBreaker({ failureThreshold: 1, cooldownMs: 100 }); b.failure(0); b.allow(100); b.success(101); return [b.state(102), b.allow(102)]; })()", expected: ["closed", true] },
        { description: "failed trial re-opens with a fresh cooldown", call: "(() => { const b = createBreaker({ failureThreshold: 1, cooldownMs: 100 }); b.failure(0); b.allow(100); b.failure(150); return [b.state(200), b.state(250), b.allow(250)]; })()", expected: ["open", "half-open", true], hidden: true },
        { description: "failures while open are ignored", call: "(() => { const b = createBreaker({ failureThreshold: 1, cooldownMs: 100 }); b.failure(0); b.failure(90); return b.state(100); })()", expected: "half-open", hidden: true },
      ],
      solution: `function createBreaker({ failureThreshold, cooldownMs }) {
  let state = "closed";
  let failures = 0;
  let openedAt = 0;
  let trialInFlight = false;

  function current(now) {
    if (state === "open" && now - openedAt >= cooldownMs) {
      state = "half-open";
      trialInFlight = false;
    }
    return state;
  }

  function open(now) {
    state = "open";
    openedAt = now;
    failures = 0;
    trialInFlight = false;
  }

  return {
    state(now) {
      return current(now);
    },
    allow(now) {
      const s = current(now);
      if (s === "closed") return true;
      if (s === "half-open" && !trialInFlight) {
        trialInFlight = true;
        return true;
      }
      return false;
    },
    failure(now) {
      const s = current(now);
      if (s === "half-open") return open(now);
      if (s === "closed") {
        failures++;
        if (failures >= failureThreshold) open(now);
      }
    },
    success(now) {
      const s = current(now);
      if (s === "half-open") {
        state = "closed";
        failures = 0;
        trialInFlight = false;
      } else if (s === "closed") {
        failures = 0;
      }
    },
  };
}`,
      explanation: "The open → half-open transition is lazy: it is evaluated whenever the breaker is consulted, so no timers are needed. Limiting half-open to one trial stops a recovering dependency from being flooded the moment the cooldown ends. Ignoring late failures while open prevents slow in-flight requests from extending the cooldown. Production breakers usually use a failure *ratio* over a sliding window instead of a consecutive count, but the state machine is identical.",
    },
    {
      kind: "code",
      id: "choose-dr",
      title: "Choose a DR strategy from RPO and RTO",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `chooseDrStrategy({ rpoMinutes, rtoMinutes })` that returns the **cheapest** AWS DR strategy that meets both targets, using these simplified capabilities:\n\n| Strategy | Achievable RPO (min) | Achievable RTO (min) |\n|---|---|---|\n| `backup-restore` | 60 | 480 |\n| `pilot-light` | 1 | 60 |\n| `warm-standby` | 0.5 | 10 |\n| `multi-site` | 0 | 0 |\n\nA strategy meets the targets when its achievable RPO ≤ `rpoMinutes` **and** its achievable RTO ≤ `rtoMinutes`. Strategies are listed from cheapest to most expensive.",
      requirements: ["Check strategies from cheapest to most expensive", "Both RPO and RTO must be met", "`multi-site` always qualifies"],
      input: "chooseDrStrategy({ rpoMinutes: 1, rtoMinutes: 15 })",
      expectedOutput: "\"warm-standby\"",
      starter: `function chooseDrStrategy({ rpoMinutes, rtoMinutes }) {
  return "multi-site";
}
`,
      hints: [
        "Store the table as an array of `{ name, rpo, rto }` in cost order.",
        "Return the `name` of the first entry with `rpo <= rpoMinutes && rto <= rtoMinutes`.",
      ],
      tests: [
        { description: "internal wiki: a day is fine", call: "chooseDrStrategy({ rpoMinutes: 1440, rtoMinutes: 1440 })", expected: "backup-restore" },
        { description: "tight RPO but relaxed RTO", call: "chooseDrStrategy({ rpoMinutes: 5, rtoMinutes: 120 })", expected: "pilot-light" },
        { description: "RPO 1 min, RTO 15 min", call: "chooseDrStrategy({ rpoMinutes: 1, rtoMinutes: 15 })", expected: "warm-standby" },
        { description: "near-zero targets", call: "chooseDrStrategy({ rpoMinutes: 0, rtoMinutes: 0.1 })", expected: "multi-site", hidden: true },
        { description: "a 5-minute RTO is beyond warm standby", call: "chooseDrStrategy({ rpoMinutes: 600, rtoMinutes: 5 })", expected: "multi-site", hidden: true },
      ],
      solution: `function chooseDrStrategy({ rpoMinutes, rtoMinutes }) {
  const strategies = [
    { name: "backup-restore", rpo: 60, rto: 480 },
    { name: "pilot-light", rpo: 1, rto: 60 },
    { name: "warm-standby", rpo: 0.5, rto: 10 },
    { name: "multi-site", rpo: 0, rto: 0 },
  ];
  return strategies.find((s) => s.rpo <= rpoMinutes && s.rto <= rtoMinutes).name;
}`,
      explanation: "DR is an economic decision: each step up the ladder costs more (more always-on infrastructure) and buys lower RPO and RTO. Choosing the first strategy that satisfies both constraints gives the cheapest compliant option. Note the last hidden test: an RTO of 5 minutes is below warm standby's 10 minutes in this table, so only active/active qualifies even though the RPO is relaxed. Real numbers depend on your automation; measure them in game days.",
    },
    {
      kind: "self-check",
      id: "failure-mode-analysis",
      title: "Failure-mode analysis for a checkout flow",
      difficulty: "hard",
      language: "text",
      prompt: "A checkout API calls: inventory service (reserve stock), payment provider (external, charge card), order database (PostgreSQL primary + replica), and an email service (confirmation). Write a failure-mode table: for each dependency, what happens when it is **down**, **slow**, and what **resilience mechanism** and **fallback** you apply. Then state RPO/RTO for the order database and the DR strategy you would choose.",
      requirements: ["One row per dependency with down/slow behaviour", "Name timeouts, retries, breakers, bulkheads or queues where they apply", "Explicit RPO/RTO and a matching DR strategy"],
      hints: [
        "Ask for each dependency: is it on the critical path for taking money? Could the work happen later?",
        "Email can be asynchronous through a queue; payment needs idempotency keys before any retry.",
        "Orders are revenue data: RPO near zero within a region (synchronous standby), minutes across regions.",
      ],
      checklist: [
        "Every dependency has a timeout value stated",
        "Payment retries use an idempotency key, and a timeout leads to a status check, not a blind re-charge",
        "Email is moved off the critical path (queue + retries + DLQ), so its outage does not block checkout",
        "Inventory has a circuit breaker and a defined fallback (e.g. accept order and reconcile, or fail fast with a clear message)",
        "Separate connection pools (bulkheads) for each dependency are mentioned",
        "Order DB: synchronous Multi-AZ standby (RPO 0 in-region), PITR backups, and a cross-region strategy with explicit RPO/RTO (e.g. warm standby, RPO < 1 min, RTO < 15 min)",
      ],
      solution: `| Dependency | Down | Slow | Mechanisms | Fallback |
|---|---|---|---|---|
| Inventory | Cannot reserve stock | Requests pile up | 300 ms timeout, 2 retries w/ jitter, breaker, own pool (bulkhead) | Fail fast with "try again", or accept for low-risk SKUs and reconcile |
| Payment (external) | Cannot charge | Checkout latency soars | 5 s timeout, idempotency key = order id, breaker | On timeout: query payment status by key before retrying; show "payment pending" |
| Order DB | Cannot persist order | Pool exhaustion | Multi-AZ sync standby, auto failover, pool limits, statement timeout | Return 503 + Retry-After; never charge before the order row exists |
| Email | No confirmation | n/a (async) | Outbox table -> queue -> worker with backoff, DLQ | Email sent later; order page shows confirmation |

Order DB: in-region RPO 0 / RTO ~2 min (synchronous standby failover). Cross-region: RPO < 1 min, RTO < 15 min -> warm standby with async replication to a scaled-down replica stack, Route 53 failover, quarterly game day. Backups: daily snapshots + continuous WAL archiving (PITR, 35 days) copied to a separate account (3-2-1, immutable).`,
      explanation: "The key insights are separating the critical path (inventory, payment, order DB) from work that can be deferred (email), never retrying a payment without idempotency, and isolating each dependency so one failure stays contained. DR targets differ per component; the order database justifies warm standby while, for example, a recommendations cache would not.",
    },
  ],

  quiz: [
    {
      id: "q-jitter",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What problem does jitter in retry backoff solve?",
      options: ["It makes retries faster", "It prevents many clients from retrying in synchronised waves", "It makes non-idempotent operations safe to retry", "It reduces the number of retry attempts"],
      answer: 1,
      explanation: "Clients that failed together would otherwise retry at the same instants. Randomising delays spreads the load over time.",
      optionNotes: ["On average jittered delays are shorter than the ceiling, but speed is not the goal.", null, "Idempotency is a separate requirement; jitter does not prevent duplicates.", "Attempt limits are separate from jitter."],
    },
    {
      id: "q-breaker-state",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A breaker has `failureThreshold: 2`, `cooldownMs: 500`. Calls fail at t=0 and t=100. A call arrives at t=400, then another at t=700. What happens to each?",
      options: ["Both pass through", "t=400 is rejected; t=700 is allowed as a half-open trial", "Both are rejected", "t=400 is a half-open trial; t=700 is rejected"],
      answer: 1,
      explanation: "The breaker opens at t=100. At t=400 only 300 ms have passed (< 500), so it fails fast. At t=700, 600 ms have passed, so it is half-open and lets a trial through.",
    },
    {
      id: "q-replica-backup",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A synchronous database replica in another availability zone protects you against an accidental `DELETE FROM orders` without a WHERE clause.",
      answer: false,
      explanation: "The delete is replicated to the standby immediately. Protection against logical errors needs point-in-time backups (or delayed replicas).",
    },
    {
      id: "q-rpo",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "The maximum acceptable amount of data loss, measured in time, is called the ___ (acronym).",
      accepted: ["RPO", "rpo", "Recovery Point Objective"],
      explanation: "RPO = Recovery Point Objective. RTO (Recovery Time Objective) is the maximum acceptable downtime.",
    },
    {
      id: "q-retry-bug",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "Four services call each other in a chain (A → B → C → D). Each makes up to 3 attempts on failure. D starts failing. Up to how many requests can reach D for one user request?",
      options: ["3", "12", "27", "81"],
      answer: 3,
      explanation: "Each layer multiplies attempts: 3 (A→B) × 3 (B→C) × 3 (C→D)… with four hops from the client's perspective, up to 3⁴ = 81 calls. Retry at one layer (usually the edge or the closest caller) and use retry budgets.",
    },
    {
      id: "q-dr-choice",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An internal reporting tool can tolerate losing a day of data and being down for a day. Which DR strategy is appropriate?",
      options: ["Multi-site active/active", "Warm standby", "Pilot light", "Backup and restore"],
      answer: 3,
      explanation: "With relaxed RPO and RTO, the cheapest option, restoring from backups into another region, is enough. More expensive strategies would waste money.",
    },
    {
      id: "q-degrade",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "The recommendations service on a product page is down. Which are good graceful-degradation responses? (Select all that apply)",
      options: ["Show a cached or default 'popular products' list", "Hide the recommendations widget", "Return HTTP 500 for the whole product page", "Retry the recommendations call 10 times before rendering"],
      answers: [0, 1],
      explanation: "Non-critical features should degrade without breaking the critical path. Failing the whole page or blocking it on long retries turns a minor fault into a user-visible failure.",
    },
  ],

  recap: [
    "Faults are inevitable at scale; fault tolerance stops them becoming user-visible failures.",
    "Every network call needs a timeout; propagate deadlines downstream.",
    "Retry only idempotent work, with few attempts, capped exponential backoff, full jitter and a retry budget.",
    "Circuit breakers: closed → open after failures → half-open trial after cooldown → closed on success.",
    "Bulkheads isolate failures; load shedding and graceful degradation protect critical paths under overload.",
    "RPO = acceptable data loss, RTO = acceptable downtime; they pick the DR strategy: backup & restore → pilot light → warm standby → active/active.",
    "Replication is not backup: keep 3-2-1 backups with PITR and test restores and failovers regularly (chaos engineering, game days).",
  ],

  flashcards: [
    { id: "fc-full-jitter", kind: "syntax", front: "Full jitter formula?", back: "`delay = random(0, min(cap, base × 2^attempt))`" },
    { id: "fc-breaker", kind: "concept", front: "Circuit breaker states?", back: "**Closed** (pass, count failures) → **Open** (fail fast) → after cooldown **Half-open** (trial) → Closed or Open." },
    { id: "fc-rpo-rto", kind: "definition", front: "RPO vs RTO?", back: "RPO: max data loss (time since last recoverable point). RTO: max time to restore service." },
    { id: "fc-dr-ladder", kind: "interview", front: "AWS DR strategies, cheapest to fastest?", back: "Backup & restore → pilot light → warm standby → multi-site active/active." },
    { id: "fc-replica", kind: "mistake", front: "Why isn't a replica a backup?", back: "It replicates deletes and corruption instantly. You need independent point-in-time backups." },
    { id: "fc-bulkhead", kind: "definition", front: "What is a bulkhead?", back: "Isolated resource pools (connections, threads, instances) per dependency or tenant, so one failure cannot exhaust everything." },
  ],

  references: [
    { label: "AWS Architecture Blog: Exponential Backoff and Jitter", url: "https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/" },
    { label: "AWS Whitepaper: Disaster Recovery of Workloads on AWS", url: "https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html" },
    { label: "Martin Fowler: Circuit Breaker", url: "https://martinfowler.com/bliki/CircuitBreaker.html" },
    { label: "Google SRE Book: Addressing Cascading Failures", url: "https://sre.google/sre-book/addressing-cascading-failures/" },
    { label: "Principles of Chaos Engineering", url: "https://principlesofchaos.org/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const reliabilityObservability: Module = {
  slug: "reliability-and-observability",
  title: "Observability, Fault Tolerance and Disaster Recovery",
  level: "advanced",
  introduction: `Production systems fail in partial, surprising ways. This module covers the two halves of operating them well: **seeing** what is happening (structured logs, metrics, distributed traces and SLO burn-rate alerts) and **surviving** what goes wrong (timeouts, retries with jitter, circuit breakers, bulkheads, load shedding, backups and disaster-recovery strategies sized to RPO and RTO).`,
  objectives: [
    "Instrument services with correlated logs, RED/USE metrics and distributed traces",
    "Design SLO-based, multi-window burn-rate alerts",
    "Apply timeouts, jittered retries, circuit breakers, bulkheads and load shedding",
    "Choose and test a disaster-recovery strategy from RPO and RTO requirements",
  ],
  lessons: [observability, faultTolerance],
  quiz: [
    {
      id: "m8-signal",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "p99 latency for `/checkout` doubled after a deploy, but averages look fine. Which signal most directly shows *where* the extra time is spent?",
      options: ["CPU utilisation graph", "Distributed traces of slow checkout requests", "Count of log lines per minute", "Disk usage"],
      answer: 1,
      explanation: "Traces break a slow request into timed spans, showing exactly which service, query or call grew. Metrics showed *that* it is slow; traces show *where*.",
    },
    {
      id: "m8-cardinality",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Request IDs are a good metric label because they make every time series unique.",
      answer: false,
      explanation: "Unique-per-request labels create unbounded cardinality and overwhelm the metrics backend. Request IDs belong in logs and traces.",
    },
    {
      id: "m8-retry",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which practices make retries safe? (Select all that apply)",
      options: ["Idempotency keys on writes", "Capped exponential backoff with jitter", "Retrying at every layer of the call chain", "A retry budget limiting extra load"],
      answers: [0, 1, 3],
      explanation: "Retrying at every layer multiplies load exponentially. Idempotency, jittered backoff and budgets make retries safe and bounded.",
    },
    {
      id: "m8-dr",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A payments ledger needs RPO ≈ 0 and RTO under 1 minute even if an entire region fails. Which approach fits?",
      options: ["Nightly snapshots copied to another region", "Pilot light with async replication", "Warm standby with DNS failover", "Multi-region active/active with synchronous or consensus-based replication"],
      answer: 3,
      explanation: "Near-zero RPO across regions requires writes to be acknowledged in more than one region (synchronous/consensus replication), and sub-minute RTO requires capacity already serving traffic. That is active/active, at the price of higher write latency and cost.",
    },
    {
      id: "m8-burn",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Why does a burn-rate alert check both a long and a short window?",
      options: ["To double the number of alerts", "Long window shows significance; short window shows the problem is still happening", "Short windows are cheaper to compute", "Prometheus requires two windows"],
      answer: 1,
      explanation: "The long window avoids paging for small blips; the short window makes the alert stop quickly once the incident is resolved.",
    },
  ],
  assignment: {
    title: "Make a small service observable and resilient",
    brief: "Take a Node.js API with two downstream dependencies (for example a database and an external HTTP API) and make it production-ready from an operations point of view.",
    requirements: [
      "Emit structured JSON logs with a request ID propagated to downstream calls and redaction of sensitive fields",
      "Expose RED metrics per route (counter + histogram) with bounded labels",
      "Instrument with OpenTelemetry and view a connected trace across both dependencies",
      "Wrap the external API in a timeout, full-jitter retries (max 3) and a circuit breaker with a fallback",
      "Write an SLO (availability and p99) and a multi-window burn-rate alert rule",
      "Document RPO/RTO for the database and the backup/restore procedure",
    ],
    acceptanceCriteria: [
      "Killing the external API makes the breaker open within the configured threshold and the endpoint returns the fallback quickly",
      "One request ID retrieves every log line for a request",
      "The trace shows spans for the route, the database query and the external call",
      "A timed restore test of the database meets the documented RTO",
    ],
    stretchGoals: ["Add tail-based sampling in an OpenTelemetry Collector that keeps all error traces", "Run a chaos experiment injecting 2 s latency into the dependency and record the result"],
  },
  summary: [
    "Observability = correlated logs, metrics and traces that let you answer new questions during incidents.",
    "Use RED for services, USE for resources, bounded label cardinality, and W3C trace context everywhere.",
    "Alert on SLO burn rate, not on causes; link every alert to a runbook.",
    "Timeouts, jittered retries with budgets, circuit breakers, bulkheads and load shedding contain failures.",
    "RPO and RTO choose the DR strategy; backups are only real once restores are tested.",
  ],
};

export default reliabilityObservability;
