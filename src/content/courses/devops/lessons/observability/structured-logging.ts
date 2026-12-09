import type { Lesson } from "@/types/content";

const structuredLogging: Lesson = {
  slug: "structured-logging",
  title: "Logging: Structured Logs, Levels, Aggregation and Retention",
  level: "intermediate",
  minutes: 40,
  summary: "Write logs machines can query: structured JSON events with levels and correlation IDs, shipped by an agent to a central store, with sensible retention, redaction and cost control.",
  objectives: [
    "Explain the role of logs among the three observability signals (logs, metrics, traces)",
    "Emit structured JSON logs with consistent fields, levels and correlation IDs",
    "Describe a log pipeline: stdout, collection agent, processing, central store and query",
    "Control log volume and cost with levels, sampling and retention, and keep secrets and personal data out of logs",
  ],
  keyConcepts: ["Observability", "Structured logging", "Log levels", "Correlation / request ID", "stdout and the 12-factor app", "journald and container logs", "Log shippers (Fluent Bit, Vector, OpenTelemetry Collector)", "Log aggregation (Loki, Elasticsearch/OpenSearch, CloudWatch Logs)", "Retention and sampling", "Redaction of secrets and PII"],

  what: `A **log** is a timestamped record of a discrete event that happened inside a program: "request handled", "payment declined", "connection to database lost". Logs are one of the three classic **observability signals**, together with **metrics** (numbers aggregated over time) and **traces** (the path of one request through many services).

**Structured logging** means writing each event as a set of named fields, usually one JSON object per line, instead of a free-form sentence. \`{"level":"error","msg":"payment declined","order_id":"o-981","reason":"insufficient_funds"}\` can be filtered, grouped and counted by a machine; \`Payment for o-981 failed!!\` can only be grepped.`,

  why: `When production breaks at 3 a.m., logs answer *what exactly happened to this request, for this user, at this moment*. Metrics tell you that the error rate jumped; logs tell you the stack trace and the input that triggered it.

Without discipline, logs become a liability:

- **Unsearchable:** every developer formats messages differently, so you cannot ask "show all errors for order o-981 across all services".
- **Expensive:** debug-level chatter at thousands of requests per second can cost more to store than the servers that produce it.
- **Dangerous:** passwords, tokens, card numbers and personal data in logs turn the logging system into a breach target and a compliance problem (GDPR, PCI DSS).
- **Lost:** logs written to a container's local disk vanish when the container is replaced.

A deliberate logging design makes logs cheap, queryable, safe and durable.`,

  how: `A modern log pipeline has four stages:

1. **Emit:** the application writes one structured event per line to **stdout/stderr** (the 12-factor approach). It does not manage files, rotation or shipping.
2. **Collect:** the runtime captures the stream. On a Linux host, **systemd-journald** stores it; with containers, the container runtime writes it to files under \`/var/log/containers/\` (Kubernetes) and an **agent** (Fluent Bit, Vector, the OpenTelemetry Collector, or the CloudWatch agent) tails them.
3. **Process:** the agent parses JSON, adds metadata (host, pod, namespace, region), drops noise, redacts sensitive fields and batches events.
4. **Store and query:** events land in a central backend: **Grafana Loki** (indexes only labels, stores compressed chunks cheaply), **Elasticsearch/OpenSearch** (full-text indexes every field, fast but costly), or a managed service such as **CloudWatch Logs**. Engineers query by fields and time range, and build alerts or dashboards on top.

Each event should carry a **correlation ID** (request ID or trace ID) so that every line produced while handling one request, in every service, can be retrieved together.`,

  subtopics: [
    {
      title: "Logs, metrics and traces: choosing the right signal",
      body: `| Signal | Shape | Best for | Cost driver |
|---|---|---|---|
| Logs | discrete events with context | debugging a specific failure, audit trails | volume (bytes per event × events) |
| Metrics | numeric time series | dashboards, alerting, trends | cardinality (number of label combinations) |
| Traces | tree of timed spans per request | latency across services, finding the slow hop | number of traced requests (sampling) |

Use **metrics to detect**, **traces to locate**, and **logs to explain**. A common anti-pattern is computing business metrics by counting log lines: it works, but it is far more expensive and slower than incrementing a counter. **Observability** is the property of a system that lets you answer new questions about its behaviour from these outputs without shipping new code.`,
    },
    {
      title: "Structured events and standard fields",
      body: `Agree on a schema across services so queries work everywhere. A practical baseline:

- \`timestamp\` in UTC, ISO 8601 or epoch with milliseconds
- \`level\` (\`debug\`, \`info\`, \`warn\`, \`error\`, \`fatal\`)
- \`msg\`: a **constant** message such as \`"payment declined"\`; put variable data in fields, not in the message, so identical events group together
- \`service\`, \`version\`, \`env\`: who emitted it
- \`trace_id\` / \`request_id\`: correlation
- event-specific fields: \`order_id\`, \`duration_ms\`, \`status\`, \`err\` (with \`err.message\` and \`err.stack\`)

Many organisations adopt an existing convention such as **OpenTelemetry semantic conventions** or **Elastic Common Schema (ECS)** instead of inventing one.`,
      code: {
        language: "json",
        code: `{"timestamp":"2026-03-14T09:26:53.589Z","level":"error","service":"checkout","version":"4.12.0","env":"prod","trace_id":"4bf92f3577b34da6a3ce929d0e0e4736","msg":"payment declined","order_id":"o-981","provider":"stripe","reason":"insufficient_funds","duration_ms":412}`,
      },
    },
    {
      title: "Log levels and what belongs in each",
      body: `- **debug**: detailed internals for developers; usually **off in production** or enabled temporarily per service.
- **info**: normal, noteworthy business or lifecycle events: server started, order placed, job finished.
- **warn**: something unexpected that the system handled (a retry succeeded, a deprecated API was called). Worth a look, not a page.
- **error**: an operation failed and a user or job was affected. Include the error and context.
- **fatal**: the process cannot continue and is about to exit.

Levels are a **volume control**: the logger drops events below the configured minimum level *before* formatting them, which is cheap. Make the level configurable at runtime (environment variable or config reload) so you can raise verbosity during an incident without redeploying.`,
    },
    {
      title: "Where logs go on Linux and in containers",
      body: `On a systemd host, a service's stdout and stderr go to **journald**. Query it with \`journalctl\`. Classic daemons still write to \`/var/log/*\` files, rotated by **logrotate**. In containers, write to stdout: Docker's default \`json-file\` driver (or the kubelet on Kubernetes) stores and rotates the stream, and a node-level agent ships it. Writing to files inside a container is a mistake: the file disappears with the container and fills its writable layer.`,
      code: {
        language: "bash",
        code: `journalctl -u checkout.service --since "10 min ago" -p err   # errors from one unit
journalctl -u checkout.service -f -o json | jq '.MESSAGE'        # follow, as JSON
docker logs --since 5m --tail 100 checkout                       # a container's stdout
kubectl logs deploy/checkout --since=10m | jq 'select(.level=="error")'`,
      },
    },
    {
      title: "Volume, retention, sampling and redaction",
      body: `Log cost grows linearly with traffic. Control it deliberately:

- **Retention tiers:** keep hot, searchable logs for 7–30 days; archive to object storage (S3 with lifecycle rules) for months if audits require it; delete the rest.
- **Sampling:** keep 100% of errors but only a percentage of successful request logs. Sample by **trace ID** so that all lines for a sampled request are kept together.
- **Drop noise at the agent:** health-check requests and chatty libraries.
- **Redaction:** never log passwords, tokens, API keys, full card numbers or session cookies. Use an allowlist of fields for request logging, and a deny-list redaction step in the logger and again in the agent as defence in depth.

> [!WARNING]
> Logs are copied to many places (agents, buffers, backups, third-party vendors). A secret that reaches a log line should be treated as leaked and rotated.`,
    },
  ],

  syntax: {
    body: "A minimal structured logger with levels, base fields and child loggers, the same shape as pino or Go's slog:",
    code: {
      language: "javascript",
      code: `const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, fatal: 50 };

function createLogger(base = {}, minLevel = "info") {
  const log = (level, msg, fields = {}) => {
    if (LEVELS[level] < LEVELS[minLevel]) return;     // cheap early exit
    console.log(JSON.stringify({ level, msg, ...base, ...fields }));
  };
  return {
    debug: (m, f) => log("debug", m, f),
    info: (m, f) => log("info", m, f),
    warn: (m, f) => log("warn", m, f),
    error: (m, f) => log("error", m, f),
    child: (extra) => createLogger({ ...base, ...extra }, minLevel),
  };
}`,
    },
  },

  examples: [
    {
      id: "unstructured-vs-structured",
      title: "Unstructured vs structured: answering a question",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const unstructured = [
  "2026-03-14 09:26:51 INFO order o-977 paid by ana in 120ms",
  "2026-03-14 09:26:52 ERROR Payment failed for order o-981 (insufficient funds)",
  "2026-03-14 09:26:53 ERROR could not charge o-982: card expired!",
];
const structured = [
  { level: "info", msg: "payment succeeded", order_id: "o-977", duration_ms: 120 },
  { level: "error", msg: "payment declined", order_id: "o-981", reason: "insufficient_funds" },
  { level: "error", msg: "payment declined", order_id: "o-982", reason: "card_expired" },
];

// Question: which orders were declined, and why?
console.log(unstructured.filter((l) => l.includes("ERROR")).length, "lines to read by hand");
const declined = structured
  .filter((e) => e.msg === "payment declined")
  .map((e) => e.order_id + ":" + e.reason);
console.log(declined);`,
      expectedOutput: `2 lines to read by hand
[ 'o-981:insufficient_funds', 'o-982:card_expired' ]`,
      explanation: "The unstructured lines use different wording for the same event, so a machine cannot reliably extract the order ID or the reason. The structured events share a constant `msg` and named fields, so the question becomes a filter and a map. A log backend does the same thing at scale with queries such as LogQL or OpenSearch DSL.",
    },
    {
      id: "child-logger-correlation",
      title: "Child loggers and request correlation",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function createLogger(base = {}) {
  const log = (level, msg, fields = {}) =>
    console.log(JSON.stringify({ level, msg, ...base, ...fields }));
  return {
    info: (m, f) => log("info", m, f),
    error: (m, f) => log("error", m, f),
    child: (extra) => createLogger({ ...base, ...extra }),
  };
}

const root = createLogger({ service: "checkout" });

function handleRequest(requestId, orderId) {
  const log = root.child({ request_id: requestId });   // every line gets the ID
  log.info("request received", { path: "/orders/" + orderId });
  log.error("payment declined", { order_id: orderId, reason: "card_expired" });
}

handleRequest("req-7f3a", "o-982");`,
      expectedOutput: `{"level":"info","msg":"request received","service":"checkout","request_id":"req-7f3a","path":"/orders/o-982"}
{"level":"error","msg":"payment declined","service":"checkout","request_id":"req-7f3a","order_id":"o-982","reason":"card_expired"}`,
      explanation: "A child logger carries context fields so the handler cannot forget them. In real Node.js services the request ID is usually propagated with `AsyncLocalStorage`, and with OpenTelemetry the active `trace_id` is injected into every log line automatically, linking logs to traces.",
    },
    {
      id: "redaction",
      title: "Redacting secrets before they leave the process",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const SENSITIVE = /^(password|token|authorization|cookie|api_?key|secret|card_number)$/i;

function redact(value) {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, SENSITIVE.test(k) ? "[REDACTED]" : redact(v)]),
    );
  }
  return value;
}

const event = {
  msg: "login attempt",
  user: { email: "ana@example.com", password: "hunter2" },
  headers: { Authorization: "Bearer eyJhbGciOi...", "user-agent": "curl/8.7" },
};
console.log(JSON.stringify(redact(event)));`,
      expectedOutput: `{"msg":"login attempt","user":{"email":"ana@example.com","password":"[REDACTED]"},"headers":{"Authorization":"[REDACTED]","user-agent":"curl/8.7"}}`,
      explanation: "Redaction walks the event recursively and replaces values of sensitive keys. Libraries such as pino offer a `redact` option with path patterns. Key-based redaction cannot catch a token embedded inside a free-text message, which is one more reason to keep variable data in fields and messages constant. Whether an email address may be logged depends on your privacy policy; many teams hash or omit it.",
    },
    {
      id: "fluent-bit-pipeline",
      title: "Real-world: a Fluent Bit pipeline to Loki",
      level: "real-world",
      language: "yaml",
      code: `# fluent-bit.yaml (YAML config format, Fluent Bit 3.x/4.x)
pipeline:
  inputs:
    - name: tail
      path: /var/log/containers/*.log
      parser: cri                      # container runtime line format
      tag: kube.*
  filters:
    - name: kubernetes                 # add pod, namespace, labels
      match: kube.*
      merge_log: on                    # parse the app's JSON into fields
    - name: grep                       # drop health checks
      match: kube.*
      exclude: path ^/healthz$
    - name: modify                     # defence-in-depth redaction
      match: kube.*
      remove: authorization
  outputs:
    - name: loki
      match: kube.*
      host: loki.monitoring.svc
      labels: job=fluent-bit, namespace=$kubernetes['namespace_name'], app=$kubernetes['labels']['app']`,
      explanation: "The agent runs as a DaemonSet (one per node), tails container log files, enriches each event with Kubernetes metadata, filters noise and ships batches. Note the **labels**: Loki indexes only labels, so they must be low-cardinality (namespace, app), never request or user IDs; those stay in the log body and are searched with filters such as `{app=\"checkout\"} | json | order_id=\"o-981\"`.",
    },
  ],

  visualization: {
    id: "http-request-lifecycle",
    caption: "Follow one request through the stages. Imagine each stage emitting a log line carrying the same request ID: that ID is what lets you reconstruct the whole lifecycle from a central log store.",
  },

  internals: `### Why loggers are fast (or slow)

Formatting and writing logs is synchronous work on the request path. Fast loggers (pino in Node.js, zap/slog in Go) check the level first and skip disabled calls before building strings, serialise JSON with precomputed field prefixes, and write to stdout in large chunks, sometimes from a worker thread. \`console.log\` with string concatenation performs the formatting even when nobody reads the output.

### Blocking and back-pressure

If stdout is a pipe and the reader (the container runtime or an agent) is slow, writes can block or buffer in memory. Agents therefore use bounded in-memory or on-disk buffers and retry with back-off when the backend is unavailable. When buffers fill, something must give: drop events, or apply back-pressure. Most production setups prefer **dropping** low-priority logs over slowing the application.

### How backends index

**Elasticsearch/OpenSearch** builds an inverted index over every field, so arbitrary full-text search is fast but storage and memory are expensive. **Loki** indexes only the label set of each stream and stores log lines in compressed chunks in object storage; queries select streams by label and then scan chunks, trading query speed for very low cost. This is why label cardinality matters so much in Loki: each unique label combination is a separate stream.

### Rotation

\`logrotate\` renames \`app.log\` to \`app.log.1\` and signals the process (or uses \`copytruncate\`) so it reopens the file. A process that keeps writing to a deleted file descriptor still consumes disk until it restarts, a classic cause of "disk full but du shows nothing".`,

  mistakes: [
    {
      title: "Putting variable data in the message",
      explanation: "Interpolating IDs into `msg` makes every line unique, so identical events cannot be grouped or counted, and backends cannot extract the values reliably.",
      wrong: { language: "javascript", code: `log.error(\`Payment failed for order \${orderId} after \${ms}ms\`);` },
      right: { language: "javascript", code: `log.error("payment failed", { order_id: orderId, duration_ms: ms });` },
    },
    {
      title: "Logging secrets and whole request bodies",
      explanation: "Dumping `req.headers` or `req.body` leaks bearer tokens, cookies and passwords into every system that stores logs. Log an allowlist of fields and redact by key.",
      wrong: { language: "javascript", code: `log.info("request", { headers: req.headers, body: req.body });` },
      right: { language: "javascript", code: `log.info("request", { method: req.method, path: req.path, user_agent: req.headers["user-agent"] });` },
    },
    {
      title: "Using high-cardinality values as index labels",
      explanation: "In Loki (and in metrics systems), labels like `user_id` or `request_id` create millions of streams and degrade or break the backend. Keep them in the log body and filter at query time.",
    },
    {
      title: "Logging the same error at every layer",
      explanation: "If the repository, service and controller each log and rethrow, one failure produces three error lines and inflates error counts. Log once, where the error is handled, with full context; lower layers wrap and rethrow with `cause`.",
    },
    {
      title: "Writing log files inside containers",
      explanation: "Files in the container's writable layer are lost on restart and invisible to the node's agent. Write to stdout/stderr and let the platform collect.",
    },
  ],

  bestPractices: [
    "Emit one JSON object per line to stdout with a shared schema: timestamp, level, msg, service, version, env, trace_id.",
    "Keep `msg` constant and put variable data in fields; log errors with message and stack.",
    "Run `info` in production, make the level changeable at runtime, and avoid logging inside hot loops.",
    "Propagate a request or trace ID through every service and include it in every line.",
    "Redact secrets in the application and again in the agent; never log tokens, passwords or full card numbers.",
    "Set explicit retention per environment and archive to cheap object storage only what audits require.",
    "Alert on metrics derived from events, not on raw log searches, wherever possible.",
  ],

  interview: [
    {
      question: "What is structured logging and why is it preferred?",
      answer: "Writing each log event as key-value fields (typically JSON) instead of free text. It lets backends filter, group and aggregate by field (all errors for order X, count by reason) without fragile regex parsing, keeps messages constant so identical events group, and allows consistent schemas across services.",
      level: "beginner",
    },
    {
      question: "How would you correlate logs for one user request across five microservices?",
      answer: "Generate (or accept) a correlation ID at the edge, ideally the W3C Trace Context trace ID, propagate it in headers (`traceparent`) on every outbound call and message, attach it to a request-scoped logger (AsyncLocalStorage, context.Context) so every line includes it, and query the central log store by that ID. With OpenTelemetry, logs automatically carry trace and span IDs and link to the trace view.",
      level: "intermediate",
    },
    {
      question: "Your logging bill doubled this month. How do you investigate and reduce it?",
      answer: "Break volume down by service, level and message to find the top producers. Typical fixes: drop health-check and debug logs, demote noisy info lines, deduplicate errors logged at several layers, sample successful request logs by trace ID while keeping all errors, shorten hot-tier retention and archive to object storage, and move counting use cases to metrics. Check index/label cardinality if the backend charges for indexing.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "parse-and-summarise-logs",
      title: "Summarise JSON log lines",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`summarise(lines)\` that takes an array of strings, each supposed to be one JSON log event with a \`level\` field. Return an object counting events per level, plus an \`invalid\` count for lines that are not valid JSON objects (including \`null\`, arrays and numbers) or that have no string \`level\`. Levels must be counted lower-cased (\`"ERROR"\` counts as \`"error"\`). Keys appear only for levels that occur; \`invalid\` is always present.`,
      requirements: ["Parse each line safely with try/catch", "Count by lower-cased level", "Count unparseable or level-less lines as invalid"],
      input: `summarise(['{"level":"info"}', '{"level":"ERROR"}', 'oops', '{"msg":"x"}'])`,
      expectedOutput: "{ info: 1, error: 1, invalid: 2 }",
      starter: `function summarise(lines) {
  const counts = {};
  for (const line of lines) {
    const event = JSON.parse(line);
    counts[event.level] = (counts[event.level] ?? 0) + 1;
  }
  return counts;
}
`,
      hints: [
        "Wrap `JSON.parse` in try/catch; a thrown error means the line is invalid.",
        "A valid event must be a non-null, non-array object whose `level` is a string.",
        "Initialise `{ invalid: 0 }` so the key is always present.",
      ],
      tests: [
        { description: "mixed lines", call: `summarise(['{"level":"info"}', '{"level":"ERROR"}', 'oops', '{"msg":"x"}'])`, expected: { invalid: 2, info: 1, error: 1 } },
        { description: "all valid", call: `summarise(['{"level":"warn"}', '{"level":"warn"}'])`, expected: { invalid: 0, warn: 2 } },
        { description: "empty input", call: "summarise([])", expected: { invalid: 0 } },
        { description: "null, arrays and numeric levels are invalid", call: `summarise(['null', '[1]', '{"level":3}', '42'])`, expected: { invalid: 4 }, hidden: true },
      ],
      solution: `function summarise(lines) {
  const counts = { invalid: 0 };
  for (const line of lines) {
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      counts.invalid++;
      continue;
    }
    if (!event || typeof event !== "object" || Array.isArray(event) || typeof event.level !== "string") {
      counts.invalid++;
      continue;
    }
    const level = event.level.toLowerCase();
    counts[level] = (counts[level] ?? 0) + 1;
  }
  return counts;
}`,
      explanation: "Log agents face exactly this: mixed output from applications, some JSON and some plain text (a panic trace, a library printing to stdout). Robust parsers never crash on a bad line; they classify it, often forwarding it as a raw `log` field, and expose a counter of parse failures so you notice when a service's format breaks.",
    },
    {
      kind: "code",
      id: "trace-sampler",
      title: "Sample request logs consistently by trace ID",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`shouldKeep(event, rate)\` for a log sampler:

- Always keep events whose \`level\` is \`"warn"\`, \`"error"\` or \`"fatal"\`.
- Otherwise keep the event if \`bucket(event.trace_id) < rate * 100\`, where \`bucket\` is provided below and maps a string to an integer 0–99 deterministically.
- If the event has no \`trace_id\`, keep it only when \`rate >= 1\`.

Because the decision depends only on the trace ID, all info lines of one request are either kept together or dropped together. Keep the provided \`bucket\` function in your solution.`,
      requirements: ["Errors and warnings are never dropped", "Deterministic per trace ID", "Events without a trace ID kept only at rate >= 1"],
      starter: `function bucket(id) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 100000;
  return h % 100;
}

function shouldKeep(event, rate) {
  return Math.random() < rate;
}
`,
      hints: [
        "Check the level first and return true for warn/error/fatal.",
        "Handle a missing `trace_id` before calling `bucket`.",
        "Compare `bucket(event.trace_id) < rate * 100`: with rate 0.1 buckets 0–9 are kept.",
      ],
      tests: [
        { description: "errors always kept at rate 0", call: `shouldKeep({ level: "error", trace_id: "abc" }, 0)`, expected: true },
        { description: "info dropped at rate 0", call: `shouldKeep({ level: "info", trace_id: "abc" }, 0)`, expected: false },
        { description: "info kept at rate 1", call: `shouldKeep({ level: "info", trace_id: "abc" }, 1)`, expected: true },
        { description: "same decision for all lines of a trace", call: `[1,2,3,4,5].map(() => shouldKeep({ level: "info", trace_id: "4bf92f35" }, 0.5)).every((v, _, a) => v === a[0])`, expected: true },
        { description: "bucket threshold respected", call: `shouldKeep({ level: "debug", trace_id: "a" }, 0.98) === (bucket("a") < 98)`, expected: true, hidden: true },
        { description: "no trace id at partial rate", call: `shouldKeep({ level: "info" }, 0.5)`, expected: false, hidden: true },
        { description: "roughly the right fraction", call: `Array.from({ length: 1000 }, (_, i) => shouldKeep({ level: "info", trace_id: "t" + i }, 0.2)).filter(Boolean).length > 120`, expected: true, hidden: true },
      ],
      solution: `function bucket(id) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 100000;
  return h % 100;
}

function shouldKeep(event, rate) {
  if (["warn", "error", "fatal"].includes(event.level)) return true;
  if (!event.trace_id) return rate >= 1;
  return bucket(event.trace_id) < rate * 100;
}`,
      explanation: "Random per-line sampling would keep some lines of a request and drop others, producing confusing partial stories. Hashing the trace ID gives a consistent decision for every service that sees the same ID, the same idea OpenTelemetry's `TraceIdRatioBased` sampler uses for traces. Severity-based exemptions guarantee that the events you need during an incident are never sampled away.",
    },
    {
      kind: "self-check",
      id: "logging-policy",
      title: "Write a logging standard for your team",
      difficulty: "medium",
      language: "text",
      prompt: "Write a one-page logging standard for a team running ten Node.js services on Kubernetes with Loki. Cover: required fields, level usage, correlation, what must never be logged, labels vs fields in Loki, retention, and how to change log level during an incident.",
      requirements: ["Concrete field list", "Rules for levels and sensitive data", "Labels vs body guidance and retention numbers"],
      hints: [
        "Start from the standard fields listed in this lesson.",
        "For Loki, list the few labels you allow (namespace, app, level?) and explain why request IDs are not labels.",
      ],
      checklist: [
        "Lists required fields including timestamp, level, msg, service, version, env and trace_id",
        "Defines when to use debug/info/warn/error and states that production runs at info",
        "Names forbidden data: passwords, tokens, cookies, API keys, full card numbers, and how redaction is enforced",
        "Restricts Loki labels to low-cardinality values and keeps IDs in the JSON body",
        "States hot retention (for example 14 days) and archive policy",
        "Describes a runtime mechanism (env var plus restart, config reload or admin endpoint) to raise log level temporarily",
      ],
      solution: `LOGGING STANDARD v1

1. Format: one JSON object per line on stdout. No files, no multi-line text (stack traces go in err.stack).
2. Required fields: timestamp (UTC ISO 8601), level, msg (constant string), service, version (git SHA or semver),
   env, trace_id, span_id (injected by OpenTelemetry). Errors: err.type, err.message, err.stack.
3. Levels: debug = developer detail, off in prod; info = lifecycle and business events; warn = handled anomaly;
   error = failed operation affecting a user or job, logged ONCE where handled; fatal = process exiting.
   Production default: info.
4. Never log: passwords, tokens, Authorization/Cookie headers, API keys, secrets, full PAN (card numbers), raw request
   bodies of auth/payment endpoints. Enforced by pino redact paths in our shared logger package AND a Fluent Bit
   modify filter. A secret found in logs is rotated and an incident ticket opened.
5. Loki labels (only): namespace, app, container, level. Everything else (trace_id, user_id, order_id) stays in the
   JSON body; query with | json | order_id="...".
6. Retention: 14 days hot in Loki for prod, 3 days for dev/staging; audit events archived to S3 (lifecycle: Glacier
   after 30 days, delete after 1 year).
7. Incident verbosity: LOG_LEVEL is read from a ConfigMap watched by the shared logger; changing it takes effect within
   30 s without a restart. Revert within 24 h.
8. Health-check and readiness probes are not logged.`,
      explanation: "A written standard turns good intentions into enforceable defaults, especially when the rules live in a shared logger package so each service gets them for free. The split between labels and body is specific to label-indexed stores like Loki, but the principle (index only low-cardinality dimensions) applies to every observability backend.",
    },
  ],

  quiz: [
    {
      id: "q-log-msg",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "Which log call follows structured-logging practice?",
      options: [
        "log.info(`user ${id} logged in from ${ip}`)",
        "log.info(\"user logged in\", { user_id: id, ip })",
        "console.log(\"LOGIN\", id, ip)",
        "log.info(JSON.stringify(req))",
      ],
      answer: 1,
      optionNotes: ["Variable data in the message prevents grouping.", null, "Positional values have no field names.", "Dumps the whole request, including secrets."],
      explanation: "A constant message plus named fields groups identical events and keeps values queryable.",
    },
    {
      id: "q-log-stdout",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In containerised applications, the recommended practice is to write logs to stdout/stderr and let the platform collect them.",
      answer: true,
      explanation: "The 12-factor approach: the app emits an event stream; the runtime stores and rotates it and an agent ships it.",
    },
    {
      id: "q-log-loki-label",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "After adding `request_id` as a Loki label, ingestion slows down and queries time out. Why?",
      options: [
        "Loki does not support string labels",
        "Each unique label combination is a separate stream, so a per-request label creates millions of tiny streams",
        "request_id must be numeric",
        "Labels are encrypted, which is slow",
      ],
      answer: 1,
      explanation: "High-cardinality labels explode the index and the number of streams. Keep IDs in the log body and filter with `| json`.",
    },
    {
      id: "q-log-signals",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about the three observability signals are correct?",
      options: [
        "Metrics are cheap to store per event and ideal for alerting",
        "Traces show how time is spent across services for one request",
        "Logs are the cheapest signal at high traffic",
        "Logs explain the details of a specific failure",
      ],
      answers: [0, 1, 3],
      explanation: "Logs grow with traffic and are usually the most expensive at volume; metrics aggregate, traces sample.",
    },
    {
      id: "q-log-journal",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the command to show only error-priority messages for the nginx unit: `journalctl -u nginx -p ____`",
      accepted: ["err", "3", "error"],
      explanation: "`-p err` (priority 3) shows err and more severe messages (crit, alert, emerg).",
    },
  ],

  recap: [
    "Logs explain, metrics detect, traces locate; use each for what it is good at.",
    "Structured logs: one JSON object per line, constant msg, variable data in fields, a shared schema.",
    "Write to stdout; journald or the container runtime collects; agents enrich, filter, redact and ship.",
    "Correlate with a request/trace ID in every line, across every service.",
    "Control cost with levels, trace-consistent sampling, low-cardinality labels and retention tiers; never log secrets.",
  ],

  flashcards: [
    { id: "fc-structured", kind: "definition", front: "Structured logging?", back: "Emitting log events as named fields (usually JSON per line) instead of free text, so they can be filtered and aggregated." },
    { id: "fc-correlation", kind: "concept", front: "Correlation ID?", back: "An ID (request or trace ID) attached to every log line for one request across all services." },
    { id: "fc-stdout", kind: "concept", front: "Where should a containerised app write logs?", back: "stdout/stderr; the runtime stores them and a node agent ships them." },
    { id: "fc-loki-labels", kind: "mistake", front: "Why not use user_id as a Loki label?", back: "High cardinality: each label combination is a stream, causing index explosion. Keep it in the body." },
    { id: "fc-msg", kind: "mistake", front: "What is wrong with interpolating an order ID into the log message?", back: "Variable data in the message makes each line unique; use a constant msg and an `id` field." },
  ],

  references: [
    { label: "The Twelve-Factor App: Logs", url: "https://12factor.net/logs" },
    { label: "OpenTelemetry: Logs", url: "https://opentelemetry.io/docs/concepts/signals/logs/" },
    { label: "Grafana Loki documentation", url: "https://grafana.com/docs/loki/latest/" },
    { label: "Fluent Bit documentation", url: "https://docs.fluentbit.io/manual" },
    { label: "journalctl manual", url: "https://www.freedesktop.org/software/systemd/man/latest/journalctl.html" },
  ],
};

export default structuredLogging;
