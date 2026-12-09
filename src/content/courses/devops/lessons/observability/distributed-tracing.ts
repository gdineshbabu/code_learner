import type { Lesson } from "@/types/content";

const distributedTracing: Lesson = {
  slug: "distributed-tracing-opentelemetry",
  title: "Distributed Tracing and OpenTelemetry",
  level: "advanced",
  minutes: 45,
  summary: "Follow a single request across services with traces and spans, propagate context with W3C Trace Context, instrument with OpenTelemetry, route telemetry through the Collector, and choose head or tail sampling.",
  objectives: [
    "Explain traces, spans, parent/child relationships, attributes, events and span status",
    "Describe how context propagates across HTTP calls and message queues with the `traceparent` header",
    "Instrument a service with OpenTelemetry and export through the OpenTelemetry Collector",
    "Compare head-based and tail-based sampling and their trade-offs",
    "Use traces together with logs and metrics to find the cause of latency or errors",
  ],
  keyConcepts: ["Trace and span", "Trace ID / span ID", "Parent and root spans", "Span kind, attributes, events, status", "Context propagation", "W3C Trace Context (traceparent)", "OpenTelemetry API, SDK and auto-instrumentation", "OTLP", "OpenTelemetry Collector (receivers, processors, exporters)", "Head and tail sampling", "Critical path", "Exemplars and trace-log correlation"],

  what: `A **trace** records the full journey of one request through a distributed system. It is a tree of **spans**: each span is one timed operation (an incoming HTTP request, a database query, a call to another service, a message being processed) with a start time, a duration, a name, **attributes** (key-value details such as \`http.route\` or \`db.system\`), optional **events** (timestamped notes such as an exception) and a **status** (unset, ok or error).

All spans in a trace share a 16-byte **trace ID**; each span has its own 8-byte **span ID** and records its **parent span ID**. The span with no parent is the **root span**, usually the request entering your system.

**OpenTelemetry (OTel)** is the vendor-neutral CNCF standard for producing traces, metrics and logs: an API, language SDKs, automatic instrumentation for common libraries, the **OTLP** wire protocol, and the **Collector**. Backends that store and visualise traces include Jaeger, Grafana Tempo, Zipkin, AWS X-Ray and commercial APM tools.`,

  why: `In a monolith, a profiler or a stack trace shows where time went. In a system where one checkout request touches an API gateway, four services, a cache, a database and a queue, no single process sees the whole picture. Metrics tell you that p99 latency rose from 300 ms to 2 s; logs from each service tell you fragments. Only a trace shows that the time is spent in **the third call to the inventory service, which waits 1.6 s for a lock in PostgreSQL**.

Tracing answers questions that are otherwise very hard:

- Which downstream dependency is responsible for this slow or failed request?
- Are calls made sequentially that could run in parallel? Is there an N+1 query pattern across services?
- What is the actual dependency graph of our services (service maps are generated from traces)?
- Which requests hit the code path behind a new feature flag, and how did they behave?`,

  how: `1. **Start or continue a trace.** When a request arrives, the instrumentation looks for an incoming \`traceparent\` header. If present, the new server span becomes a child of the caller's span in the same trace; if not, a new trace ID is generated and this is the root span.
2. **Create child spans.** Work done while handling the request (DB queries, outbound HTTP calls, cache lookups) creates child spans. The "current span" is tracked in a context object (AsyncLocalStorage in Node.js, \`context.Context\` in Go, thread-locals in Java) so libraries find their parent automatically.
3. **Propagate.** On every outbound call, a **propagator** injects the current trace ID and span ID into headers (\`traceparent\`, optionally \`tracestate\` and \`baggage\`) or message metadata. The next service extracts them and continues the trace.
4. **Export.** Finished spans are batched by the SDK and sent with **OTLP** (gRPC on port 4317 or HTTP on 4318) to an **OpenTelemetry Collector**, which can sample, enrich, filter and forward them to one or more backends.
5. **Assemble and analyse.** The backend groups spans by trace ID and reconstructs the tree using parent IDs, displaying a waterfall (Gantt chart) of the request.`,

  subtopics: [
    {
      title: "Anatomy of a span",
      body: `Important span fields:

- **name**: low-cardinality operation name, such as \`GET /orders/{id}\` or \`SELECT orders\`, never with IDs embedded.
- **kind**: \`SERVER\` (handling an incoming request), \`CLIENT\` (outgoing call), \`PRODUCER\`/\`CONSUMER\` (messaging), \`INTERNAL\`.
- **attributes**: follow **semantic conventions** so every backend understands them: \`http.request.method\`, \`http.route\`, \`http.response.status_code\`, \`server.address\`, \`db.system.name\`, \`db.operation.name\`, \`messaging.system\`. High-cardinality values (order IDs, user IDs) are fine here, unlike metric labels.
- **events**: timestamped annotations, notably the \`exception\` event with type, message and stack.
- **status**: \`ERROR\` marks a failed operation; by convention a server span gets ERROR for 5xx but not for 4xx.
- **links**: references to spans in *other* traces, for example a batch consumer span linking to the producer spans of the messages it processed.
- **resource**: attributes of the emitting entity: \`service.name\`, \`service.version\`, \`deployment.environment.name\`, \`k8s.pod.name\`.`,
    },
    {
      title: "Context propagation and W3C Trace Context",
      body: `The **W3C Trace Context** standard defines the \`traceparent\` header used by OpenTelemetry and most vendors:

\`traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01\`

| Part | Meaning |
|---|---|
| \`00\` | version |
| 32 hex chars | trace ID (16 bytes) |
| 16 hex chars | parent span ID (8 bytes): the caller's span |
| \`01\` | trace flags; bit 0 = **sampled** |

\`tracestate\` carries vendor-specific data, and **baggage** (\`baggage: tenant=acme,plan=pro\`) carries application key-values to all downstream services, which is useful but must never contain secrets because it is sent everywhere, possibly to third parties. For queues (Kafka, SQS, RabbitMQ), the same fields go into message headers/attributes. Any hop that drops the headers (a proxy, a hand-written HTTP client, a queue without header support) **breaks the trace** into disconnected pieces.`,
    },
    {
      title: "OpenTelemetry: API, SDK, auto-instrumentation and the Collector",
      body: `- The **API** is what libraries and application code call (\`tracer.startActiveSpan\`). Without an SDK it is a no-op, so libraries can instrument themselves safely.
- The **SDK** configures sampling, resource attributes, processors (\`BatchSpanProcessor\`) and exporters.
- **Auto-instrumentation** patches popular libraries (HTTP, Express, gRPC, pg, Redis, Kafka clients) so you get useful traces without changing code. In Kubernetes, the OpenTelemetry Operator can inject it.
- The **Collector** is a standalone pipeline of **receivers** (OTLP, Jaeger, Prometheus), **processors** (batch, memory_limiter, attributes, tail_sampling, k8sattributes) and **exporters** (OTLP to Tempo/Jaeger, vendor exporters). Running it as an agent per node and/or a gateway decouples applications from backends: switching vendors becomes a config change.`,
      code: {
        language: "yaml",
        code: `# otel-collector.yaml
receivers:
  otlp:
    protocols:
      grpc: { endpoint: 0.0.0.0:4317 }
      http: { endpoint: 0.0.0.0:4318 }
processors:
  memory_limiter: { check_interval: 1s, limit_percentage: 80, spike_limit_percentage: 20 }
  k8sattributes: {}
  batch: {}
exporters:
  otlp/tempo:
    endpoint: tempo.monitoring.svc:4317
    tls: { insecure: true }        # inside the cluster network only
service:
  pipelines:
    traces:
      receivers: [otlp]
      processors: [memory_limiter, k8sattributes, batch]
      exporters: [otlp/tempo]`,
      },
    },
    {
      title: "Sampling: head-based and tail-based",
      body: `Tracing every request at high traffic is expensive, so traces are sampled.

- **Head-based sampling** decides at the root span, before anything is known about the request. \`ParentBased(TraceIdRatioBased(0.1))\` keeps 10% of traces, decided deterministically from the trace ID, and every downstream service follows the parent's sampled flag so traces stay complete. Cheap and simple, but it drops 90% of the rare slow or failing requests too.
- **Tail-based sampling** buffers all spans of a trace in the Collector until the trace completes (for example 10 seconds), then decides: keep all traces with errors, all traces slower than 1 s, and 5% of the rest. Far more useful data, at the cost of a stateful Collector tier that must receive every span of a trace on the same instance (load-balancing exporter keyed by trace ID) and enough memory for the buffer.

Many teams combine them: a modest head-sampling rate in the SDK, plus tail sampling in a gateway Collector.`,
      code: {
        language: "yaml",
        code: `processors:
  tail_sampling:
    decision_wait: 10s
    policies:
      - name: errors
        type: status_code
        status_code: { status_codes: [ERROR] }
      - name: slow
        type: latency
        latency: { threshold_ms: 1000 }
      - name: baseline
        type: probabilistic
        probabilistic: { sampling_percentage: 5 }`,
      },
    },
    {
      title: "Connecting the three signals",
      body: `Observability works best when you can jump between signals:

- **Logs → traces:** inject \`trace_id\` and \`span_id\` into every log line (OTel log bridges do this for pino, winston, log4j, slog). From an error log, open the full trace.
- **Metrics → traces:** **exemplars** attach a sample trace ID to a histogram bucket, so a spike in the p99 panel links directly to a slow trace.
- **Traces → metrics:** the Collector's \`spanmetrics\` connector derives RED metrics (rate, errors, duration per service and operation) from spans.

A typical investigation: the error-ratio alert fires (metrics) → the dashboard exemplar links to a failing trace (traces) → the failing span's logs show the exception and input (logs).`,
    },
  ],

  syntax: {
    body: "Manual spans with the OpenTelemetry JavaScript API (display-only; requires Node.js and the SDK configured at startup):",
    code: {
      language: "javascript",
      code: `import { trace, SpanStatusCode } from "@opentelemetry/api";

const tracer = trace.getTracer("checkout", "4.12.0");

export async function chargeOrder(order) {
  return tracer.startActiveSpan("charge order", async (span) => {
    span.setAttribute("order.id", order.id);
    span.setAttribute("order.amount_cents", order.amountCents);
    try {
      const result = await paymentClient.charge(order);   // auto-instrumented HTTP span is a child
      span.addEvent("payment authorised", { "payment.provider": result.provider });
      return result;
    } catch (err) {
      span.recordException(err);
      span.setStatus({ code: SpanStatusCode.ERROR, message: err.message });
      throw err;
    } finally {
      span.end();                                          // always end the span
    }
  });
}

// Started before the app, e.g. node --import ./instrumentation.mjs server.mjs
// with NodeSDK({ traceExporter: new OTLPTraceExporter(), instrumentations: [getNodeAutoInstrumentations()] })`,
    },
  },

  examples: [
    {
      id: "parse-traceparent",
      title: "Parsing and continuing a traceparent header",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function parseTraceparent(header) {
  const m = /^([0-9a-f]{2})-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/.exec(header);
  if (!m || m[2] === "0".repeat(32) || m[3] === "0".repeat(16)) return null;
  return { traceId: m[2], parentSpanId: m[3], sampled: (parseInt(m[4], 16) & 1) === 1 };
}

const incoming = "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01";
const ctx = parseTraceparent(incoming);
console.log(ctx);

// Our new server span gets its own ID; downstream calls carry it as the parent
const mySpanId = "b7ad6b7169203331";
console.log("outgoing:", ["00", ctx.traceId, mySpanId, ctx.sampled ? "01" : "00"].join("-"));
console.log(parseTraceparent("00-00000000000000000000000000000000-00f067aa0ba902b7-01"));`,
      expectedOutput: `{ traceId: '4bf92f3577b34da6a3ce929d0e0e4736', parentSpanId: '00f067aa0ba902b7', sampled: true }
outgoing: 00-4bf92f3577b34da6a3ce929d0e0e4736-b7ad6b7169203331-01
null`,
      explanation: "The trace ID is copied unchanged through every hop; only the span ID changes, becoming the parent for the next service. The sampled flag is propagated too, so a parent-based sampler downstream makes the same keep/drop decision. All-zero IDs are invalid by the specification, and an invalid header means \"start a new trace\".",
    },
    {
      id: "build-span-tree",
      title: "Reassembling a trace waterfall from spans",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const spans = [
  { id: "a", parent: null, name: "GET /checkout", service: "gateway", start: 0, end: 820 },
  { id: "b", parent: "a", name: "POST /orders", service: "orders", start: 10, end: 800 },
  { id: "c", parent: "b", name: "SELECT cart", service: "orders", start: 15, end: 40 },
  { id: "d", parent: "b", name: "GET /inventory", service: "inventory", start: 45, end: 690 },
  { id: "e", parent: "d", name: "UPDATE stock", service: "inventory", start: 50, end: 680 },
  { id: "f", parent: "b", name: "POST /payments", service: "payments", start: 695, end: 790 },
];

function print(parentId, depth) {
  for (const s of spans.filter((x) => x.parent === parentId).sort((x, y) => x.start - y.start)) {
    console.log("  ".repeat(depth) + s.name + " [" + s.service + "] " + (s.end - s.start) + "ms");
    print(s.id, depth + 1);
  }
}
print(null, 0);`,
      expectedOutput: `GET /checkout [gateway] 820ms
  POST /orders [orders] 790ms
    SELECT cart [orders] 25ms
    GET /inventory [inventory] 645ms
      UPDATE stock [inventory] 630ms
    POST /payments [payments] 95ms`,
      explanation: "Backends do exactly this: group spans by trace ID and nest them by parent ID. The tree immediately shows that 630 of the 820 ms are spent in one `UPDATE stock` statement, and that inventory and payments are called sequentially. That is information neither per-service metrics nor logs make obvious.",
    },
    {
      id: "self-time",
      title: "Finding where time is really spent: self time",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const spans = [
  { id: "a", parent: null, name: "GET /report", start: 0, end: 1000 },
  { id: "b", parent: "a", name: "load users", start: 10, end: 210 },
  { id: "c", parent: "a", name: "load orders", start: 220, end: 420 },
  { id: "d", parent: "a", name: "render pdf", start: 430, end: 990 },
  { id: "e", parent: "d", name: "fetch fonts", start: 440, end: 520 },
];

// Self time = own duration minus time covered by direct children (assumes children do not overlap)
const selfTime = spans.map((s) => {
  const childTime = spans
    .filter((c) => c.parent === s.id)
    .reduce((sum, c) => sum + (c.end - c.start), 0);
  return [s.name, s.end - s.start - childTime];
});
selfTime.sort((x, y) => y[1] - x[1]);
console.log(selfTime.slice(0, 3));`,
      expectedOutput: `[ [ 'render pdf', 480 ], [ 'load users', 200 ], [ 'load orders', 200 ] ]`,
      explanation: "A span's total duration includes its children; its **self time** is the work done in the span itself. Sorting by self time points at the real hotspot (PDF rendering CPU work) rather than the root span, which is always the longest. Real tools also handle overlapping (parallel) children by merging intervals, and compute the **critical path**: the chain of spans that actually determined the end-to-end latency.",
    },
    {
      id: "kafka-propagation",
      title: "Real-world: propagating context through a message queue",
      level: "real-world",
      language: "javascript",
      code: `import { context, propagation, trace, SpanKind } from "@opentelemetry/api";
const tracer = trace.getTracer("orders");

// Producer: inject the current context into message headers
async function publishOrderPlaced(order) {
  await tracer.startActiveSpan("orders publish", { kind: SpanKind.PRODUCER }, async (span) => {
    const headers = {};
    propagation.inject(context.active(), headers);       // adds traceparent (and baggage)
    await producer.send({ topic: "orders", messages: [{ key: order.id, value: JSON.stringify(order), headers }] });
    span.end();
  });
}

// Consumer: extract it and continue the trace
async function onMessage({ message }) {
  const parent = propagation.extract(context.active(), headersToStrings(message.headers));
  await context.with(parent, () =>
    tracer.startActiveSpan("orders process", { kind: SpanKind.CONSUMER }, async (span) => {
      try { await sendConfirmationEmail(JSON.parse(message.value)); }
      finally { span.end(); }
    }),
  );
}`,
      explanation: "HTTP auto-instrumentation handles headers for you, but asynchronous hops must carry the context in message metadata. Many Kafka and SQS instrumentations do this automatically; when they do not, `propagation.inject` / `extract` with the globally configured W3C propagator is the portable way. For batch consumers processing many messages, use span **links** to each producer context instead of a single parent.",
    },
  ],

  visualization: {
    id: "http-request-lifecycle",
    caption: "Each stage of the request lifecycle corresponds to a span. Imagine the stages spread over several services: the `traceparent` header carried between them is what lets the backend stitch the stages back into one waterfall.",
  },

  internals: `### Context management

The SDK keeps the "active" context (current span plus baggage) in a context manager. In Node.js it is built on \`AsyncLocalStorage\`, so the context survives across \`await\`, timers and callbacks without being passed explicitly. Starting an active span pushes a new context; ending the span does not pop it, leaving the callback does. Code that escapes the async chain (some connection pools, custom event emitters) can lose the context, producing orphaned root spans.

### Span lifecycle and export

A span is a mutable in-memory object until \`end()\` is called. Ended spans go to a **span processor**: \`BatchSpanProcessor\` queues them (default max queue 2048) and exports batches every few seconds or when full, off the request path; if the queue overflows, spans are dropped and counted. On shutdown the SDK must be flushed (\`sdk.shutdown()\`), or the last spans are lost, which matters for short-lived processes such as serverless functions.

### Sampling decisions

The sampler runs when a span starts. It returns *drop*, *record only* or *record and sample*. A non-sampled span still propagates its context (with the sampled flag 0) so downstream services make a consistent decision, but costs almost nothing. \`TraceIdRatioBased\` compares part of the trace ID with the ratio, so independent services reach the same decision for the same trace without coordination.

### Clock skew

Span timestamps come from each host's clock. If clocks differ, a child can appear to start before its parent. Backends partially correct for skew, but NTP or chrony on every host remains essential, which links tracing back to basic Linux operations.`,

  mistakes: [
    {
      title: "Forgetting to end spans (or ending them on only the happy path)",
      explanation: "A span that is never ended is never exported, and errors thrown before `end()` leave holes in the trace. End spans in `finally`.",
      wrong: { language: "javascript", code: `const span = tracer.startSpan("charge");\nconst r = await charge(order);\nspan.end();\nreturn r;` },
      right: { language: "javascript", code: `const span = tracer.startSpan("charge");\ntry {\n  return await charge(order);\n} catch (e) {\n  span.recordException(e);\n  span.setStatus({ code: SpanStatusCode.ERROR });\n  throw e;\n} finally {\n  span.end();\n}` },
    },
    {
      title: "High-cardinality span names",
      explanation: "Span names like `GET /orders/981` make it impossible to aggregate by operation and explode derived metrics. Use the route template as the name and put the ID in an attribute.",
      wrong: { language: "javascript", code: `tracer.startActiveSpan("GET /orders/" + id, fn);` },
      right: { language: "javascript", code: `tracer.startActiveSpan("GET /orders/{id}", { attributes: { "order.id": id } }, fn);` },
    },
    {
      title: "Initialising the SDK after the libraries are loaded",
      explanation: "Auto-instrumentation patches modules when they are first required/imported. If `express` or `pg` is loaded before the SDK starts, no spans appear. Load instrumentation first, e.g. with `node --import ./instrumentation.mjs`.",
    },
    {
      title: "Putting secrets or personal data in baggage or attributes",
      explanation: "Baggage is forwarded to every downstream service, including third-party APIs, and attributes are stored in the tracing backend. Never put tokens, passwords or unnecessary personal data in either.",
    },
    {
      title: "Head-sampling at 1% and expecting to debug rare errors",
      explanation: "With pure head sampling, 99% of failing traces are dropped before anyone knows they failed. Keep errors and slow requests with tail sampling, or raise the rate for critical endpoints.",
    },
  ],

  bestPractices: [
    "Adopt OpenTelemetry with auto-instrumentation first, then add manual spans around important business operations.",
    "Set `service.name`, `service.version` and `deployment.environment.name` resource attributes on every service.",
    "Use W3C Trace Context everywhere, including message queues, and verify no proxy strips the headers.",
    "Send telemetry to a Collector rather than directly to a vendor, so sampling and routing are configuration.",
    "Use tail sampling to keep all errors and slow traces; keep a small random baseline for normal traffic.",
    "Inject trace IDs into logs and enable exemplars so you can jump between signals.",
    "Follow semantic conventions for attribute names and keep span names low-cardinality.",
  ],

  interview: [
    {
      question: "What is the difference between a trace and a span?",
      answer: "A span is one timed operation with a name, start/end, attributes, events and status. A trace is the set of all spans for one request, sharing a trace ID and forming a tree via parent span IDs, with the root span representing the request entering the system.",
      level: "beginner",
    },
    {
      question: "How does a trace continue from one service to another?",
      answer: "Through context propagation. The caller's instrumentation injects the trace ID, its current span ID and the sampled flag into the outgoing request, typically the W3C `traceparent` header (or message headers for queues). The callee extracts it and creates its server span as a child of the caller's span, reusing the trace ID.",
      level: "intermediate",
    },
    {
      question: "Compare head-based and tail-based sampling.",
      answer: "Head-based sampling decides at trace start, usually by trace-ID ratio, and downstream services follow the parent decision: cheap and stateless, but blind to outcome, so rare errors are mostly dropped. Tail-based sampling buffers complete traces in a Collector and decides afterwards using policies such as errors, latency or attributes: much more useful retained data, but it needs a stateful, memory-hungry tier with trace-ID-aware load balancing and adds delay before traces are available.",
      level: "advanced",
    },
    {
      question: "Why use an OpenTelemetry Collector instead of exporting directly from applications?",
      answer: "It decouples apps from backends (change vendors with config), centralises processing (batching, retries, memory limits, enrichment with Kubernetes metadata, redaction, tail sampling), reduces per-app configuration and credentials, and can fan out to several backends. Apps simply send OTLP to a local agent.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "trace-summary",
      title: "Summarise a trace: duration, services and errors",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`summariseTrace(spans)\`. Each span is \`{ id, parent, service, name, start, end, error }\` (times in ms; \`parent\` is \`null\` for the root; \`error\` is a boolean). Return:

\`\`\`js
{ root: "<root span name>", durationMs: <root end - root start>, services: [<unique services, sorted>], errorPath: [<names from root to the deepest error span>] }
\`\`\`

\`errorPath\` is the chain of span names from the root down to the **deepest** span with \`error: true\` (deepest = most ancestors; on a tie choose the one that starts first). If no span has an error, \`errorPath\` is an empty array. Spans may arrive in any order.`,
      requirements: ["Find the root span", "Unique sorted services", "Walk parent links to build the error path"],
      starter: `function summariseTrace(spans) {
  const root = spans[0];
  return { root: root.name, durationMs: root.end - root.start, services: [], errorPath: [] };
}
`,
      hints: [
        "Index spans by id in a Map, and find the root with `parent === null`.",
        "Depth of a span: follow `parent` links until null, counting steps.",
        "Build the path from the error span upwards, then reverse it.",
      ],
      tests: [
        {
          description: "error two levels deep",
          call: `summariseTrace([{ id: "b", parent: "a", service: "orders", name: "POST /orders", start: 5, end: 300, error: true }, { id: "a", parent: null, service: "gateway", name: "GET /checkout", start: 0, end: 310, error: true }, { id: "c", parent: "b", service: "db", name: "INSERT order", start: 10, end: 290, error: true }])`,
          expected: { root: "GET /checkout", durationMs: 310, services: ["db", "gateway", "orders"], errorPath: ["GET /checkout", "POST /orders", "INSERT order"] },
        },
        {
          description: "no errors",
          call: `summariseTrace([{ id: "a", parent: null, service: "web", name: "GET /", start: 0, end: 50, error: false }, { id: "b", parent: "a", service: "web", name: "render", start: 1, end: 40, error: false }])`,
          expected: { root: "GET /", durationMs: 50, services: ["web"], errorPath: [] },
        },
        {
          description: "tie on depth picks earliest start",
          call: `summariseTrace([{ id: "r", parent: null, service: "api", name: "root", start: 0, end: 100, error: false }, { id: "x", parent: "r", service: "s1", name: "late", start: 50, end: 60, error: true }, { id: "y", parent: "r", service: "s2", name: "early", start: 10, end: 20, error: true }]).errorPath`,
          expected: ["root", "early"],
          hidden: true,
        },
      ],
      solution: `function summariseTrace(spans) {
  const byId = new Map(spans.map((s) => [s.id, s]));
  const root = spans.find((s) => s.parent === null);
  const services = [...new Set(spans.map((s) => s.service))].sort();

  const depth = (s) => {
    let d = 0;
    while (s.parent !== null) { s = byId.get(s.parent); d++; }
    return d;
  };

  let deepest = null;
  for (const s of spans.filter((x) => x.error)) {
    if (!deepest || depth(s) > depth(deepest) || (depth(s) === depth(deepest) && s.start < deepest.start)) deepest = s;
  }

  const errorPath = [];
  for (let s = deepest; s; s = s.parent === null ? null : byId.get(s.parent)) errorPath.push(s.name);
  errorPath.reverse();

  return { root: root.name, durationMs: root.end - root.start, services, errorPath };
}`,
      explanation: "Errors usually propagate upwards: the database span fails, so the orders span fails, so the gateway returns 500. The **deepest** error is typically the origin, and the path from the root shows how it surfaced. Trace UIs highlight this chain, and tail-sampling policies use the same per-trace information (any span with status ERROR) to decide what to keep.",
    },
    {
      kind: "code",
      id: "tail-sampler",
      title: "Implement a tail-sampling policy",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`tailSample(traces, { latencyMs, baselinePercent })\`. \`traces\` is an array of \`{ traceId, spans }\` where each span has \`{ start, end, error }\`. Keep a trace (return its \`traceId\`) if **any** of these holds:

1. any span has \`error: true\`
2. the trace's duration (latest \`end\` minus earliest \`start\` across its spans) is **at least** \`latencyMs\`
3. \`parseInt(traceId.slice(-4), 16) % 100 < baselinePercent\` (deterministic baseline)

Return the kept trace IDs in input order.`,
      requirements: ["Error policy", "Latency policy using whole-trace duration", "Deterministic probabilistic baseline", "Preserve input order"],
      starter: `function tailSample(traces, { latencyMs, baselinePercent }) {
  return traces.filter((t) => t.spans.some((s) => s.error)).map((t) => t.traceId);
}
`,
      hints: [
        "Compute duration as `Math.max(...ends) - Math.min(...starts)`.",
        "The baseline uses the last 4 hex characters of the trace ID.",
        "Combine the three checks with `||` inside a single filter.",
      ],
      tests: [
        {
          description: "keeps errors and slow traces",
          call: `tailSample([{ traceId: "aaaa0063", spans: [{ start: 0, end: 50, error: false }] }, { traceId: "bbbb0064", spans: [{ start: 0, end: 20, error: true }] }, { traceId: "cccc0065", spans: [{ start: 0, end: 600, error: false }, { start: 900, end: 1300, error: false }] }], { latencyMs: 1000, baselinePercent: 0 })`,
          expected: ["bbbb0064", "cccc0065"],
        },
        {
          description: "baseline is deterministic on the trace ID",
          call: `tailSample([{ traceId: "x0001", spans: [{ start: 0, end: 5, error: false }] }, { traceId: "x0063", spans: [{ start: 0, end: 5, error: false }] }], { latencyMs: 1000, baselinePercent: 5 })`,
          expected: ["x0001"],
        },
        {
          description: "exact threshold counts as slow",
          call: `tailSample([{ traceId: "t0063", spans: [{ start: 100, end: 1100, error: false }] }], { latencyMs: 1000, baselinePercent: 0 })`,
          expected: ["t0063"],
          hidden: true,
        },
      ],
      solution: `function tailSample(traces, { latencyMs, baselinePercent }) {
  return traces
    .filter(({ traceId, spans }) => {
      const hasError = spans.some((s) => s.error);
      const duration = Math.max(...spans.map((s) => s.end)) - Math.min(...spans.map((s) => s.start));
      const baseline = parseInt(traceId.slice(-4), 16) % 100 < baselinePercent;
      return hasError || duration >= latencyMs || baseline;
    })
    .map((t) => t.traceId);
}`,
      explanation: "This mirrors the Collector's `tail_sampling` processor with `status_code`, `latency` and `probabilistic` policies, where a trace is kept if any policy says so. It can only work after the whole trace is assembled, which is why the Collector waits `decision_wait` and why all spans of a trace must reach the same Collector instance. Note the latency is measured across the whole trace (0 to 1300 ms in the first test), not per span.",
    },
    {
      kind: "self-check",
      id: "instrument-plan",
      title: "Plan tracing for a three-service system",
      difficulty: "medium",
      language: "text",
      prompt: "A Node.js API gateway calls an orders service (Node.js, PostgreSQL) over HTTP, which publishes to Kafka; a Go notifications service consumes the events. Write a tracing rollout plan: instrumentation per service, propagation across Kafka, Collector topology, sampling policy, and how logs and metrics link to traces.",
      requirements: ["Covers every hop including Kafka", "Collector topology and sampling", "Signal correlation"],
      hints: [
        "Auto-instrumentation covers HTTP and pg; check whether your Kafka client library is instrumented.",
        "Tail sampling needs all spans of a trace on one Collector: think about a load-balancing tier.",
      ],
      checklist: [
        "Each service sets service.name/version/environment and uses OpenTelemetry auto-instrumentation started before app code",
        "W3C traceparent is propagated over HTTP and injected/extracted in Kafka message headers (PRODUCER/CONSUMER spans)",
        "Apps export OTLP to a node-level Collector agent, which forwards to a gateway tier",
        "Gateway uses trace-ID-aware load balancing and tail sampling keeping errors, slow traces and a small baseline",
        "Logs include trace_id/span_id and latency histograms expose exemplars",
        "No secrets or unnecessary personal data in attributes or baggage",
      ],
      solution: `1. Instrumentation
   - gateway & orders (Node.js 24): @opentelemetry/sdk-node + auto-instrumentations-node, loaded with
     node --import ./instrumentation.mjs. Resource: service.name, service.version=$GIT_SHA, deployment.environment.name.
     Manual spans around "reserve stock" and "charge payment".
   - notifications (Go): otel SDK + otelhttp, and the Kafka client's otel instrumentation.
2. Propagation
   - HTTP: W3C traceparent via the default propagator (verify the ingress controller does not strip it).
   - Kafka: orders injects context into message headers in a PRODUCER span; notifications extracts it and starts a
     CONSUMER span as child (or with links when processing batches).
3. Collector topology
   - DaemonSet agent per node: OTLP receiver, memory_limiter, k8sattributes, batch -> loadbalancing exporter keyed by traceID.
   - Gateway Deployment (3 replicas): tail_sampling -> otlp exporter to Tempo.
4. Sampling
   - SDK: ParentBased(AlwaysOn) so the gateway Collector sees everything (volume permitting; otherwise 50% head ratio).
   - tail_sampling: keep status ERROR, latency >= 800 ms, 5% probabilistic baseline. decision_wait 10s.
5. Correlation
   - pino/slog log bridges add trace_id and span_id to every log line; Loki derived field links to Tempo.
   - prom-client histograms with exemplars enabled; Grafana panels link exemplars to traces.
   - spanmetrics connector produces RED metrics per service/operation for the service map.
6. Hygiene: attribute allowlist processor removes http.request.header.authorization; no PII in baggage.`,
      explanation: "The plan covers every hop where context could be lost, places sampling where the full trace is known, and wires the three signals together so an on-call engineer can move from an alert to a trace to the relevant logs in a couple of clicks.",
    },
  ],

  quiz: [
    {
      id: "q-tr-ids",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which value stays the same across every service a request passes through?",
      options: ["The span ID", "The trace ID", "The parent span ID", "The span name"],
      answer: 1,
      explanation: "All spans in one trace share the trace ID; each span has its own span ID and points to its parent.",
    },
    {
      id: "q-tr-traceparent",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "In `traceparent: 00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-00`, what does the final `00` mean?",
      options: ["Version 0", "The trace was not sampled", "The span had an error", "The parent is the root span"],
      answer: 1,
      explanation: "The last field is trace flags; bit 0 is the sampled flag. `00` means not sampled, so downstream parent-based samplers will not record it either.",
    },
    {
      id: "q-tr-tail",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Tail-based sampling can keep 100% of failed traces while discarding most successful ones.",
      answer: true,
      explanation: "Because the decision is made after the trace completes, policies can inspect span status and latency.",
    },
    {
      id: "q-tr-broken",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "Traces from the orders service and the notifications service appear as two separate traces, although notifications processes events from orders through a queue. Most likely cause?",
      options: [
        "The services use different programming languages",
        "Trace context is not injected into / extracted from the message headers",
        "The tracing backend is out of disk",
        "Sampling is set to 100%",
      ],
      answer: 1,
      explanation: "Different languages interoperate fine through W3C Trace Context. Asynchronous hops need the context carried in message metadata.",
    },
    {
      id: "q-tr-protocol",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "What is the name of OpenTelemetry's native wire protocol for sending telemetry (four letters)?",
      accepted: ["otlp"],
      explanation: "OTLP, over gRPC (port 4317) or HTTP (port 4318).",
    },
  ],

  recap: [
    "A trace is a tree of spans sharing a trace ID; each span has timing, attributes, events and status.",
    "Context propagates via W3C `traceparent` in HTTP headers and message metadata; any dropped hop breaks the trace.",
    "OpenTelemetry provides the API, SDKs, auto-instrumentation, OTLP and the Collector pipeline.",
    "Head sampling is cheap but outcome-blind; tail sampling keeps errors and slow traces at the cost of a stateful tier.",
    "Link signals: trace IDs in logs, exemplars on metrics, span-derived RED metrics.",
  ],

  flashcards: [
    { id: "fc-span", kind: "definition", front: "Span?", back: "One timed operation in a trace, with name, kind, start/end, attributes, events, status and a parent span ID." },
    { id: "fc-traceparent", kind: "syntax", front: "traceparent format?", back: "`version-traceid(32 hex)-parentspanid(16 hex)-flags`, e.g. `00-4bf9...4736-00f0...02b7-01`" },
    { id: "fc-tail", kind: "concept", front: "Tail-based sampling?", back: "Deciding which traces to keep after they complete, e.g. keep all errors and slow traces." },
    { id: "fc-collector", kind: "concept", front: "OpenTelemetry Collector pipeline stages?", back: "Receivers → processors → exporters." },
    { id: "fc-end", kind: "mistake", front: "Where should span.end() be called?", back: "In a `finally` block, so spans end on errors too." },
  ],

  references: [
    { label: "OpenTelemetry: Traces", url: "https://opentelemetry.io/docs/concepts/signals/traces/" },
    { label: "OpenTelemetry JavaScript", url: "https://opentelemetry.io/docs/languages/js/" },
    { label: "OpenTelemetry Collector", url: "https://opentelemetry.io/docs/collector/" },
    { label: "W3C Trace Context", url: "https://www.w3.org/TR/trace-context/" },
    { label: "OpenTelemetry semantic conventions", url: "https://opentelemetry.io/docs/specs/semconv/" },
    { label: "Jaeger documentation", url: "https://www.jaegertracing.io/docs/" },
  ],
};

export default distributedTracing;
