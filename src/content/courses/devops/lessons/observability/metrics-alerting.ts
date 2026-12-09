import type { Lesson } from "@/types/content";

const metricsAlerting: Lesson = {
  slug: "metrics-monitoring-alerting",
  title: "Monitoring with Metrics: Prometheus, Golden Signals, Dashboards and Alerting",
  level: "intermediate",
  minutes: 50,
  summary: "Instrument services with counters, gauges and histograms, scrape them with Prometheus, query them with PromQL, apply the RED, USE and four-golden-signals methods, and write alerts that page on symptoms rather than noise.",
  objectives: [
    "Distinguish counters, gauges and histograms and choose the right type for a measurement",
    "Explain Prometheus's pull model, labels and the cardinality problem",
    "Write basic PromQL with rate(), sum by and histogram_quantile()",
    "Apply RED, USE and the four golden signals to decide what to monitor",
    "Design actionable alerts with thresholds, `for` durations, severities and runbooks",
  ],
  keyConcepts: ["Time series", "Counter, gauge, histogram, summary", "Labels and cardinality", "Prometheus pull model / scraping", "Exporters (node_exporter)", "PromQL: rate, sum by, histogram_quantile", "Percentiles (p50, p95, p99)", "RED and USE methods", "Four golden signals", "Alertmanager: routing, grouping, silencing", "Symptom-based alerting", "Grafana dashboards"],

  what: `A **metric** is a number measured repeatedly over time: requests per second, error ratio, p99 latency, CPU utilisation, queue depth. Each metric is stored as a **time series**: a name plus a set of **labels** (key-value dimensions such as \`method="GET"\`, \`status="500"\`) and a sequence of (timestamp, value) samples.

**Monitoring** is collecting these series, visualising them on dashboards, and **alerting** when they indicate a problem. **Prometheus** (a CNCF graduated project) is the de facto open-source standard: it scrapes metrics over HTTP, stores them in a local time-series database, and evaluates queries and alert rules written in **PromQL**. **Grafana** draws dashboards on top; **Alertmanager** routes alerts to on-call tools. Managed equivalents include Amazon CloudWatch, Amazon Managed Service for Prometheus, Grafana Cloud and Datadog.`,

  why: `Metrics are the cheapest way to know, continuously, whether a system is healthy. A single counter increment costs nanoseconds and a few bytes per scrape, regardless of traffic, whereas logging every request grows linearly with load.

Monitoring answers the questions you need *before* users complain:

- Is the service up and serving successfully right now? (availability, error ratio)
- Is it fast enough? (latency percentiles)
- Are we about to run out of something? (disk, memory, connection pool, quota)
- Did the deploy ten minutes ago make anything worse? (before/after comparison)

Good alerting turns these answers into a human response only when needed. Bad alerting (too many pages, pages for things nobody can act on) burns out on-call engineers until real alerts get ignored.`,

  how: `1. **Instrument:** the application uses a client library (\`prom-client\` for Node.js, the official Go/Java/Python clients, or OpenTelemetry metrics with a Prometheus exporter) to keep counters, gauges and histograms **in memory**, and exposes their current values as text at \`/metrics\`. Infrastructure is covered by **exporters**: \`node_exporter\` for Linux host metrics, \`postgres_exporter\`, \`blackbox_exporter\` for probing endpoints.
2. **Scrape:** Prometheus discovers targets (static lists, Kubernetes service discovery, EC2 tags) and **pulls** \`/metrics\` from each every 15–60 seconds, attaching target labels such as \`job\` and \`instance\`. A failed scrape sets the synthetic metric \`up\` to 0.
3. **Store:** samples are appended to the TSDB: in-memory head block plus write-ahead log, compacted into 2-hour blocks on disk. Long-term storage and global views use remote-write to Thanos, Mimir, Cortex or a managed service.
4. **Query and alert:** PromQL turns raw counters into rates and ratios. **Recording rules** precompute expensive queries; **alerting rules** fire when an expression stays true for a \`for\` duration and send alerts to **Alertmanager**, which deduplicates, groups, silences and routes them to Slack, PagerDuty or email.`,

  subtopics: [
    {
      title: "Metric types: counter, gauge, histogram, summary",
      body: `- **Counter:** only goes up (and resets to 0 when the process restarts). Use for things that happen: requests, errors, bytes sent. You almost never graph a counter directly; you graph its **rate**. Name it with a \`_total\` suffix.
- **Gauge:** a value that goes up and down: memory in use, queue depth, temperature, in-flight requests.
- **Histogram:** counts observations into configurable **buckets** (\`le\` = "less than or equal") and also tracks \`_sum\` and \`_count\`. Use for latency and sizes. Because buckets are counters, histograms can be **aggregated across instances** and percentiles computed server-side.
- **Summary:** computes quantiles inside the client. Cheap to query but **cannot be aggregated** across instances (you cannot average p99s), so histograms are usually preferred.

Prometheus 3 also supports **native histograms** with exponential buckets, which give better precision without choosing bucket boundaries by hand.`,
      code: {
        language: "text",
        code: `# HELP http_requests_total Total HTTP requests.
# TYPE http_requests_total counter
http_requests_total{method="GET",route="/orders",status="200"} 10432
http_requests_total{method="GET",route="/orders",status="500"} 17
# HELP http_request_duration_seconds Request latency.
# TYPE http_request_duration_seconds histogram
http_request_duration_seconds_bucket{route="/orders",le="0.1"} 8120
http_request_duration_seconds_bucket{route="/orders",le="0.3"} 10150
http_request_duration_seconds_bucket{route="/orders",le="1"} 10440
http_request_duration_seconds_bucket{route="/orders",le="+Inf"} 10449
http_request_duration_seconds_sum{route="/orders"} 1187.4
http_request_duration_seconds_count{route="/orders"} 10449
# TYPE process_resident_memory_bytes gauge
process_resident_memory_bytes 1.43e+08`,
      },
    },
    {
      title: "Labels and the cardinality problem",
      body: `Every unique combination of metric name and label values is a separate time series, held in memory by Prometheus. \`http_requests_total\` with 5 methods × 30 routes × 10 status codes × 20 pods is already 30,000 series. Adding a \`user_id\` label with a million users multiplies that by a million and will take the server down.

Rules of thumb:

- Labels must have a **small, bounded** set of values: method, status class, route **template** (\`/orders/:id\`, never \`/orders/981\`), region.
- Put unbounded identifiers (user, order, request ID) in **logs and traces**, not metric labels.
- Watch \`prometheus_tsdb_head_series\` and use \`topk(10, count by (__name__)({__name__=~".+"}))\` to find the largest metrics.`,
    },
    {
      title: "PromQL essentials",
      body: `- \`rate(counter[5m])\`: per-second average increase over the last 5 minutes, handling counter resets.
- \`sum by (label) (...)\`: aggregate across instances, keeping only the listed labels.
- Ratios: divide two aggregated rates to get an error ratio.
- \`histogram_quantile(0.99, sum by (le) (rate(..._bucket[5m])))\`: estimate p99 from buckets, aggregating across pods first.
- \`increase(counter[1h])\`: total increase over an hour (rate × seconds).
- Use a range at least **four times the scrape interval** so \`rate()\` always has enough samples.`,
      code: {
        language: "text",
        code: `# Requests per second by route
sum by (route) (rate(http_requests_total[5m]))

# Error ratio (5xx / all) for the checkout job
sum(rate(http_requests_total{job="checkout",status=~"5.."}[5m]))
  /
sum(rate(http_requests_total{job="checkout"}[5m]))

# p99 latency across all pods
histogram_quantile(0.99, sum by (le) (rate(http_request_duration_seconds_bucket{job="checkout"}[5m])))

# Disk will be full within 4 hours (linear prediction)
predict_linear(node_filesystem_avail_bytes{mountpoint="/"}[6h], 4 * 3600) < 0`,
      },
    },
    {
      title: "What to monitor: golden signals, RED and USE",
      body: `Google's SRE book proposes the **four golden signals** for any user-facing system: **latency** (of successful *and* failed requests, separately), **traffic**, **errors** and **saturation** (how full the most constrained resource is).

Two practical specialisations:

| Method | Applies to | Measure |
|---|---|---|
| **RED** (Tom Wilkie) | request-driven services | **R**ate, **E**rrors, **D**uration |
| **USE** (Brendan Gregg) | resources: CPU, disk, network, pools | **U**tilisation, **S**aturation, **E**rrors |

Start every service dashboard with RED for its endpoints, then USE for its key resources (CPU, memory, DB connection pool, queue). Look at **percentiles**, not averages: an average of 120 ms can hide 2% of users waiting 4 seconds. p50 shows the typical experience; p99 shows the tail that heavy users hit most often.`,
    },
    {
      title: "Alerting that people trust",
      body: `- **Alert on symptoms, not causes.** Page when users are affected (error ratio high, latency SLO at risk, site unreachable). High CPU by itself is not a page: it may be perfectly fine. Cause-based signals belong on dashboards or in low-urgency tickets.
- **Every page must be actionable and urgent.** If the right response is "wait and see", it should not wake anyone.
- **Use \`for\`** so a single bad scrape does not page; use sensible windows.
- **Severity routing:** \`critical\` pages the on-call; \`warning\` goes to a channel or ticket queue.
- **Attach a runbook URL** and a dashboard link in annotations.
- **Group and inhibit** in Alertmanager: one "cluster down" alert, not 200 "pod down" alerts; inhibit downstream alerts while the root alert fires.
- Review alerts after incidents and delete ones that never led to action. The most mature approach is alerting on **SLO burn rate**, covered in the reliability module.`,
      code: {
        language: "yaml",
        code: `groups:
  - name: checkout
    rules:
      - alert: CheckoutHighErrorRatio
        expr: |
          sum(rate(http_requests_total{job="checkout",status=~"5.."}[5m]))
            / sum(rate(http_requests_total{job="checkout"}[5m])) > 0.02
        for: 10m
        labels:
          severity: critical
        annotations:
          summary: "Checkout 5xx ratio above 2% for 10 minutes"
          runbook_url: "https://runbooks.example.com/checkout/high-error-ratio"
          dashboard: "https://grafana.example.com/d/checkout"`,
      },
    },
  ],

  syntax: {
    body: "Instrumenting a Node.js service with prom-client (display-only; it needs Node.js and an HTTP server):",
    code: {
      language: "javascript",
      code: `import client from "prom-client";

client.collectDefaultMetrics();                    // process CPU, memory, event-loop lag

const requests = new client.Counter({
  name: "http_requests_total",
  help: "Total HTTP requests",
  labelNames: ["method", "route", "status"],
});
const duration = new client.Histogram({
  name: "http_request_duration_seconds",
  help: "Request latency",
  labelNames: ["route"],
  buckets: [0.05, 0.1, 0.3, 0.5, 1, 2.5],
});

app.use((req, res, next) => {
  const end = duration.startTimer();
  res.on("finish", () => {
    const route = req.route?.path ?? "unmatched";   // template, not the raw URL
    requests.inc({ method: req.method, route, status: String(res.statusCode) });
    end({ route });
  });
  next();
});

app.get("/metrics", async (_req, res) => {
  res.type(client.register.contentType).send(await client.register.metrics());
});`,
    },
  },

  examples: [
    {
      id: "counter-rate",
      title: "From counter samples to a rate (with a restart)",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Scraped every 15 s: [secondsSinceStart, counterValue]
const samples = [[0, 1000], [15, 1150], [30, 1300], [45, 150], [60, 300]];

function rate(samples) {
  let increase = 0;
  for (let i = 1; i < samples.length; i++) {
    const delta = samples[i][1] - samples[i - 1][1];
    increase += delta >= 0 ? delta : samples[i][1];   // reset: counter started again at 0
  }
  const seconds = samples.at(-1)[0] - samples[0][0];
  return increase / seconds;
}

console.log("increase-aware rate:", rate(samples), "req/s");
console.log("naive (last - first):", (300 - 1000) / 60, "req/s");`,
      expectedOutput: `increase-aware rate: 10 req/s
naive (last - first): -11.666666666666666 req/s`,
      explanation: "Counters reset to zero when a process restarts. Prometheus's `rate()` detects a decrease and treats the new value as the increase since the reset, which is why you always wrap counters in `rate()` or `increase()` instead of subtracting raw values. (The real function also extrapolates to the window edges.)",
    },
    {
      id: "histogram-quantile",
      title: "Estimating p95 from histogram buckets",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Cumulative buckets: le (upper bound, seconds) -> count of observations <= le
const buckets = [[0.1, 800], [0.3, 950], [1, 990], [Infinity, 1000]];

function histogramQuantile(q, buckets) {
  const total = buckets.at(-1)[1];
  const rank = q * total;
  let prevLe = 0, prevCount = 0;
  for (const [le, count] of buckets) {
    if (count >= rank) {
      if (le === Infinity) return prevLe;              // cannot interpolate into +Inf
      return prevLe + (le - prevLe) * ((rank - prevCount) / (count - prevCount));
    }
    [prevLe, prevCount] = [le, count];
  }
}

console.log("p50:", histogramQuantile(0.5, buckets).toFixed(3), "s");
console.log("p95:", histogramQuantile(0.95, buckets).toFixed(3), "s");
console.log("p99:", histogramQuantile(0.99, buckets).toFixed(3), "s");`,
      expectedOutput: `p50: 0.063 s
p95: 0.300 s
p99: 1.000 s`,
      explanation: "This is the algorithm behind PromQL's `histogram_quantile()`: find the bucket containing the target rank and interpolate linearly inside it. The result is only as precise as the bucket boundaries: p99 here can only say \"somewhere up to 1 s\". Choose buckets around your SLO threshold (e.g. 0.3 s) so the important question, \"are we under 300 ms?\", is answered exactly.",
    },
    {
      id: "averages-lie",
      title: "Why averages hide the tail",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const latenciesMs = [...Array(97).fill(80), 3000, 3200, 4100];

const avg = latenciesMs.reduce((a, b) => a + b, 0) / latenciesMs.length;
const sorted = [...latenciesMs].sort((a, b) => a - b);
const pct = (p) => sorted[Math.ceil((p / 100) * sorted.length) - 1];

console.log("average:", Math.round(avg), "ms");
console.log("p50:", pct(50), "ms  p95:", pct(95), "ms  p99:", pct(99), "ms");`,
      expectedOutput: `average: 181 ms
p50: 80 ms  p95: 80 ms  p99: 3200 ms`,
      explanation: "An average of 181 ms looks healthy, yet 3% of requests take over 3 seconds. A user who loads a page making 30 API calls is likely to hit the tail at least once, so tail percentiles predict the experience of your most active users. Track p50 for typical behaviour and p95/p99 for the tail.",
    },
    {
      id: "prometheus-stack",
      title: "Real-world: scrape config, recording rule and Alertmanager route",
      level: "real-world",
      language: "yaml",
      code: `# prometheus.yml
global:
  scrape_interval: 30s
  evaluation_interval: 30s
scrape_configs:
  - job_name: node
    static_configs:
      - targets: ["10.0.1.10:9100", "10.0.1.11:9100"]    # node_exporter
  - job_name: kubernetes-pods
    kubernetes_sd_configs: [{ role: pod }]
    relabel_configs:
      - source_labels: [__meta_kubernetes_pod_annotation_prometheus_io_scrape]
        action: keep
        regex: "true"
rule_files: ["rules/*.yml"]
alerting:
  alertmanagers: [{ static_configs: [{ targets: ["alertmanager:9093"] }] }]
---
# rules/recording.yml
groups:
  - name: checkout-recording
    rules:
      - record: job:http_requests:rate5m
        expr: sum by (job) (rate(http_requests_total[5m]))
---
# alertmanager.yml
route:
  receiver: slack-warnings
  group_by: [alertname, job]
  group_wait: 30s
  repeat_interval: 4h
  routes:
    - matchers: [severity="critical"]
      receiver: pagerduty-oncall
receivers:
  - name: pagerduty-oncall
    pagerduty_configs: [{ routing_key_file: /etc/alertmanager/pd-key }]
  - name: slack-warnings
    slack_configs: [{ api_url_file: /etc/alertmanager/slack-url, channel: "#alerts" }]`,
      explanation: "Prometheus discovers and scrapes targets, evaluates recording rules (precomputed series named `level:metric:operation`) and alerting rules, then pushes firing alerts to Alertmanager. Alertmanager groups alerts by name and job so a 20-pod failure becomes one notification, routes `critical` to the pager and everything else to Slack, and reads secrets from files rather than inline values.",
    },
  ],

  visualization: {
    id: "sd-load-balancer",
    caption: "Watch traffic spread across instances. Each instance exposes its own counters; Prometheus scrapes them all and `sum by (job)` adds them up, which is why histograms (aggregatable) beat summaries (per-instance quantiles) for fleet-wide latency.",
  },

  internals: `### Pull vs push

Prometheus **pulls**: it knows the list of targets, so a target that stops responding is immediately visible as \`up == 0\`, and the monitoring system controls load. Push-based systems (StatsD, CloudWatch PutMetricData, OTLP push) suit short-lived jobs and environments where the monitor cannot reach targets. For batch jobs Prometheus offers the **Pushgateway**, which should only hold the last result of service-level batch jobs, not per-instance metrics.

### The TSDB

Incoming samples go to an in-memory **head block** and a write-ahead log. Every two hours the head is compacted into an immutable block on disk with an index from label pairs to series (a posting-list inverted index, similar to a search engine) and chunks compressed with Gorilla-style delta-of-delta timestamps and XOR-encoded values, typically about 1.3 bytes per sample. Memory use is dominated by the number of **active series**, which is why cardinality is the operational limit.

### Staleness and rate extrapolation

When a series disappears (pod deleted), Prometheus writes a staleness marker so queries stop returning it after one scrape. \`rate()\` extrapolates the increase to the edges of the range window, which is why \`increase()\` can return non-integer values for integer counters.

### Alert lifecycle

An alerting rule is evaluated every \`evaluation_interval\`. When the expression returns series, each becomes a **pending** alert; if it stays true for the \`for\` duration it becomes **firing** and is sent to Alertmanager repeatedly. Alertmanager deduplicates identical alerts from HA Prometheus pairs, waits \`group_wait\` to batch related alerts, applies silences and inhibitions, and notifies; when the alert stops being sent, it is **resolved**.`,

  mistakes: [
    {
      title: "Using raw URLs or IDs as label values",
      explanation: "A label like `path=\"/orders/981\"` creates a series per order and eventually exhausts Prometheus memory. Use the route template.",
      wrong: { language: "javascript", code: `requests.inc({ path: req.originalUrl, user: req.user.id });` },
      right: { language: "javascript", code: `requests.inc({ route: req.route?.path ?? "unmatched", status: String(res.statusCode) });` },
    },
    {
      title: "Graphing a counter without rate()",
      explanation: "A raw counter is a line that only goes up and drops on restarts; it tells you nothing about current load. Always use `rate()` or `increase()`.",
      wrong: { language: "text", code: `http_requests_total{job="checkout"}` },
      right: { language: "text", code: `sum(rate(http_requests_total{job="checkout"}[5m]))` },
    },
    {
      title: "Averaging percentiles across instances",
      explanation: "`avg(p99_per_pod)` is mathematically meaningless. Aggregate histogram buckets first, then compute the quantile.",
      wrong: { language: "text", code: `avg(histogram_quantile(0.99, rate(http_request_duration_seconds_bucket[5m])))` },
      right: { language: "text", code: `histogram_quantile(0.99, sum by (le) (rate(http_request_duration_seconds_bucket[5m])))` },
    },
    {
      title: "Paging on causes such as CPU > 80%",
      explanation: "High CPU may be harmless (a batch job) and low CPU does not mean users are happy. Page on user-facing symptoms; keep resource metrics for dashboards and capacity planning.",
    },
    {
      title: "Alerts without `for` or runbooks",
      explanation: "Without `for`, a single noisy evaluation pages someone. Without a runbook link, the responder at 3 a.m. has to guess what the alert means.",
    },
  ],

  bestPractices: [
    "Instrument every service with RED metrics per route template, plus default process metrics.",
    "Use histograms for latency, with bucket boundaries around your SLO thresholds.",
    "Keep label values bounded; put IDs in logs and traces.",
    "Build one dashboard per service: RED at the top, USE for key resources below, and deploy annotations.",
    "Page only on user-visible symptoms with `for` durations; route warnings to tickets or chat.",
    "Give every alert a summary, a runbook URL and a dashboard link; review noisy alerts regularly.",
    "Monitor the monitoring: alert if Prometheus or Alertmanager is down, using an external dead-man's-switch (an always-firing Watchdog alert).",
  ],

  interview: [
    {
      question: "What is the difference between a counter, a gauge and a histogram?",
      answer: "A counter only increases (resetting on restart) and is used for counts of events; you query its rate. A gauge is a current value that can go up or down, such as memory or queue depth. A histogram counts observations into cumulative buckets plus sum and count, enabling percentile estimates that can be aggregated across instances.",
      level: "beginner",
    },
    {
      question: "Explain the RED and USE methods.",
      answer: "RED is for request-driven services: Rate (requests per second), Errors (failed requests per second or ratio) and Duration (latency distribution). USE is for resources: Utilisation (busy fraction), Saturation (queued work, e.g. run queue or pool waiters) and Errors (device or resource errors). Together they cover the user-facing behaviour and the resources behind it.",
      level: "intermediate",
    },
    {
      question: "Why should you avoid high-cardinality labels in Prometheus?",
      answer: "Each unique label combination is a separate in-memory time series with its own index entries. Unbounded labels (user IDs, URLs with IDs) create millions of series, exhausting memory, slowing queries and compaction, and inflating cost in managed backends. Keep labels bounded and put identifiers in logs or traces.",
      level: "intermediate",
    },
    {
      question: "What makes an alert good?",
      answer: "It fires on a symptom users feel, it is urgent and actionable, it has a `for` duration to avoid flapping, a severity that routes it correctly, and annotations with a clear summary, runbook and dashboard link. Its rate of false positives is low enough that on-call trusts it; alerts that never lead to action are deleted or downgraded.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "error-ratio",
      title: "Compute a per-route error ratio",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`errorRatios(series)\` where \`series\` is an array of \`{ route, status, rate }\` (requests per second, already a rate). Return an object mapping each route to its 5xx ratio (5xx rate divided by total rate), **rounded to 4 decimal places**. A status counts as 5xx when it is a string starting with \`"5"\`. Routes with total rate 0 map to 0.`,
      requirements: ["Group by route", "Sum 5xx and total rates", "Round to 4 decimals; zero traffic gives 0"],
      input: `errorRatios([{ route: "/a", status: "200", rate: 9 }, { route: "/a", status: "503", rate: 1 }])`,
      expectedOutput: "{ '/a': 0.1 }",
      starter: `function errorRatios(series) {
  const out = {};
  for (const s of series) {
    if (s.status === "500") out[s.route] = s.rate;
  }
  return out;
}
`,
      hints: [
        "Accumulate `{ errors, total }` per route in a map.",
        "`status.startsWith(\"5\")` catches 500, 502, 503 and 504.",
        "Round with `Math.round(x * 10000) / 10000`.",
      ],
      tests: [
        { description: "single route", call: `errorRatios([{ route: "/a", status: "200", rate: 9 }, { route: "/a", status: "503", rate: 1 }])`, expected: { "/a": 0.1 } },
        { description: "several routes and codes", call: `errorRatios([{ route: "/a", status: "200", rate: 97 }, { route: "/a", status: "500", rate: 2 }, { route: "/a", status: "502", rate: 1 }, { route: "/b", status: "404", rate: 5 }, { route: "/b", status: "200", rate: 5 }])`, expected: { "/a": 0.03, "/b": 0 } },
        { description: "zero traffic", call: `errorRatios([{ route: "/idle", status: "200", rate: 0 }])`, expected: { "/idle": 0 }, hidden: true },
        { description: "rounding", call: `errorRatios([{ route: "/x", status: "200", rate: 2 }, { route: "/x", status: "500", rate: 1 }])`, expected: { "/x": 0.3333 }, hidden: true },
      ],
      solution: `function errorRatios(series) {
  const acc = {};
  for (const { route, status, rate } of series) {
    acc[route] ??= { errors: 0, total: 0 };
    acc[route].total += rate;
    if (String(status).startsWith("5")) acc[route].errors += rate;
  }
  const out = {};
  for (const [route, { errors, total }] of Object.entries(acc)) {
    out[route] = total === 0 ? 0 : Math.round((errors / total) * 10000) / 10000;
  }
  return out;
}`,
      explanation: "This is the JavaScript equivalent of `sum by (route) (rate(..{status=~\"5..\"}[5m])) / sum by (route) (rate(..[5m]))`. Note that 4xx responses are excluded from the numerator: a 404 is usually the client's mistake, not a server failure, although some teams count specific 4xx codes (429 from your own rate limiter) as errors.",
    },
    {
      kind: "code",
      id: "alert-evaluator",
      title: "Simulate an alert rule with a `for` duration",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`alertStates(values, threshold, forSteps)\` that simulates one Prometheus alerting rule evaluated once per step. \`values\` is the expression's value at each evaluation. For each step return the state:

- \`"inactive"\` when \`value <= threshold\`
- \`"pending"\` when \`value > threshold\` but it has been above for fewer than \`forSteps\` consecutive evaluations **after** the first (i.e. the alert fires on the evaluation where it has been continuously above for \`forSteps\` further steps)
- \`"firing"\` once it has been above for the first evaluation plus \`forSteps\` more consecutive evaluations

With \`forSteps = 0\` an alert fires immediately. Any value at or below the threshold resets the state to inactive.`,
      requirements: ["Return one state per input value", "Pending until the for duration has elapsed", "Reset on recovery"],
      input: "alertStates([1, 5, 5, 5, 1], 2, 2)",
      expectedOutput: "[ 'inactive', 'pending', 'pending', 'firing', 'inactive' ]",
      starter: `function alertStates(values, threshold, forSteps) {
  return values.map((v) => (v > threshold ? "firing" : "inactive"));
}
`,
      hints: [
        "Track how many consecutive evaluations have been above the threshold.",
        "If the streak is `n` (1 on the first breaching evaluation), the alert is firing when `n - 1 >= forSteps`.",
        "Reset the streak to 0 whenever the value is not above the threshold.",
      ],
      tests: [
        { description: "fires after the for duration", call: "alertStates([1, 5, 5, 5, 1], 2, 2)", expected: ["inactive", "pending", "pending", "firing", "inactive"] },
        { description: "flapping never fires", call: "alertStates([5, 1, 5, 1, 5], 2, 1)", expected: ["pending", "inactive", "pending", "inactive", "pending"] },
        { description: "for 0 fires immediately", call: "alertStates([3, 3, 0], 2, 0)", expected: ["firing", "firing", "inactive"] },
        { description: "equal to threshold is not a breach", call: "alertStates([2, 2], 2, 0)", expected: ["inactive", "inactive"], hidden: true },
        { description: "stays firing", call: "alertStates([9, 9, 9, 9], 1, 1)", expected: ["pending", "firing", "firing", "firing"], hidden: true },
      ],
      solution: `function alertStates(values, threshold, forSteps) {
  let streak = 0;
  return values.map((v) => {
    if (v <= threshold) {
      streak = 0;
      return "inactive";
    }
    streak++;
    return streak - 1 >= forSteps ? "firing" : "pending";
  });
}`,
      explanation: "The `for` clause is the simplest anti-flapping mechanism: a brief spike that recovers before the duration elapses stays pending and never notifies anyone. The cost is detection delay, so `for` is a trade-off between noise and time to page; burn-rate alerts with multiple windows (covered in the reliability module) handle that trade-off more precisely.",
    },
    {
      kind: "self-check",
      id: "design-service-dashboard",
      title: "Design monitoring for a checkout service",
      difficulty: "hard",
      language: "text",
      prompt: "A checkout API runs 6 pods behind a load balancer and depends on PostgreSQL and a payment provider. Write: (1) the metrics it should expose (names, types, labels), (2) five dashboard panels with PromQL, and (3) two alerts, one critical page and one warning, as Prometheus rules.",
      requirements: ["Metrics with correct types and bounded labels", "RED and USE panels in PromQL", "One symptom-based page and one warning, with for and runbook"],
      hints: [
        "RED for the API, USE for the DB connection pool, plus the payment dependency's error rate and latency.",
        "The page should be about what users feel: error ratio or latency of checkout.",
      ],
      checklist: [
        "Defines http_requests_total (counter) and http_request_duration_seconds (histogram) with route/method/status labels only",
        "Includes a gauge for DB pool in-use/waiting connections and a counter or histogram for payment-provider calls",
        "Panels use rate() for counters and histogram_quantile over sum by (le) for latency",
        "The critical alert is on a user-facing symptom (error ratio or latency) with a for duration and runbook_url",
        "The warning alert targets a cause or saturation signal (pool saturation, payment-provider errors) and does not page",
        "No label uses user, order or request IDs",
      ],
      solution: `METRICS
- http_requests_total{route,method,status}                counter
- http_request_duration_seconds{route}  buckets .05,.1,.25,.5,1,2.5   histogram
- db_pool_connections{state="idle|in_use"} gauge; db_pool_waiting_requests gauge
- payment_requests_total{provider,outcome}               counter
- payment_request_duration_seconds{provider}             histogram

PANELS
1. RPS:       sum by (route) (rate(http_requests_total{job="checkout"}[5m]))
2. Errors:    sum(rate(http_requests_total{job="checkout",status=~"5.."}[5m])) / sum(rate(http_requests_total{job="checkout"}[5m]))
3. p95/p99:   histogram_quantile(0.99, sum by (le) (rate(http_request_duration_seconds_bucket{job="checkout"}[5m])))
4. DB pool:   sum(db_pool_connections{state="in_use"}) / sum(db_pool_connections), and sum(db_pool_waiting_requests)
5. Payments:  sum by (outcome) (rate(payment_requests_total[5m])) and p99 of payment_request_duration_seconds

ALERTS
groups:
  - name: checkout
    rules:
      - alert: CheckoutErrorsHigh
        expr: sum(rate(http_requests_total{job="checkout",status=~"5.."}[5m])) / sum(rate(http_requests_total{job="checkout"}[5m])) > 0.02
        for: 10m
        labels: { severity: critical }
        annotations:
          summary: "More than 2% of checkout requests failing"
          runbook_url: https://runbooks.example.com/checkout/errors
      - alert: CheckoutDbPoolSaturated
        expr: sum(db_pool_waiting_requests{job="checkout"}) > 5
        for: 15m
        labels: { severity: warning }
        annotations:
          summary: "Requests are queueing for DB connections"
          runbook_url: https://runbooks.example.com/checkout/db-pool`,
      explanation: "The design pairs RED (what users experience) with USE for the most likely bottleneck (the connection pool) and the external dependency. Only the user-facing symptom pages; pool saturation is a leading indicator worth investigating during working hours, and if it does hurt users the error/latency alert will catch it anyway.",
    },
  ],

  quiz: [
    {
      id: "q-met-type",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which metric type fits \"number of jobs currently waiting in the queue\"?",
      options: ["Counter", "Gauge", "Histogram", "Summary"],
      answer: 1,
      explanation: "Queue depth goes up and down, so it is a gauge. The number of jobs *enqueued over time* would be a counter.",
    },
    {
      id: "q-met-rate",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A counter is 500 at t=0s and 800 at t=60s, with no restarts. What does `rate(x[1m])` approximately return?",
      options: ["300", "5", "800", "13.3"],
      answer: 1,
      explanation: "rate() is per second: (800 − 500) / 60 = 5. `increase()` would return about 300.",
    },
    {
      id: "q-met-summary",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "You can compute an accurate fleet-wide p99 by averaging the p99 values reported by each instance's summary metric.",
      answer: false,
      explanation: "Quantiles are not additive. Use histograms, sum their buckets across instances, then apply histogram_quantile().",
    },
    {
      id: "q-met-page",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which of these should page the on-call engineer at night?",
      options: [
        "Checkout error ratio above 5% for 10 minutes",
        "CPU at 85% on one node for 10 minutes, with no user impact",
        "The public site fails blackbox probes from three regions",
        "A disk will be full in 3 weeks",
      ],
      answers: [0, 2],
      explanation: "Pages are for urgent, user-affecting symptoms. CPU without impact belongs on a dashboard; a disk filling in weeks is a ticket.",
    },
    {
      id: "q-met-cardinality",
      format: "text",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the term for the number of unique label combinations (time series) of a metric?",
      accepted: ["cardinality"],
      explanation: "High cardinality is the main scaling risk of Prometheus-style metrics systems.",
    },
  ],

  recap: [
    "Metrics are cheap numeric time series identified by name + labels; keep labels bounded.",
    "Counters (rate them), gauges (current values), histograms (aggregatable percentiles).",
    "Prometheus pulls /metrics, stores a TSDB, evaluates PromQL rules and hands alerts to Alertmanager.",
    "Monitor golden signals: RED for services, USE for resources; prefer percentiles to averages.",
    "Page on symptoms with `for`, severity and a runbook; route causes and warnings to tickets.",
  ],

  flashcards: [
    { id: "fc-counter", kind: "definition", front: "Counter metric?", back: "A monotonically increasing value (resets on restart); query it with rate() or increase()." },
    { id: "fc-red", kind: "concept", front: "RED method?", back: "Rate, Errors, Duration: the key metrics for request-driven services." },
    { id: "fc-use", kind: "concept", front: "USE method?", back: "Utilisation, Saturation, Errors for every resource (CPU, disk, pools)." },
    { id: "fc-p99", kind: "syntax", front: "PromQL for fleet-wide p99 latency?", back: "`histogram_quantile(0.99, sum by (le) (rate(x_bucket[5m])))`" },
    { id: "fc-golden", kind: "concept", front: "Four golden signals?", back: "Latency, traffic, errors, saturation." },
  ],

  references: [
    { label: "Prometheus documentation", url: "https://prometheus.io/docs/introduction/overview/" },
    { label: "Prometheus: metric types", url: "https://prometheus.io/docs/concepts/metric_types/" },
    { label: "PromQL basics", url: "https://prometheus.io/docs/prometheus/latest/querying/basics/" },
    { label: "Alertmanager", url: "https://prometheus.io/docs/alerting/latest/alertmanager/" },
    { label: "Google SRE book: Monitoring Distributed Systems", url: "https://sre.google/sre-book/monitoring-distributed-systems/" },
    { label: "Grafana documentation", url: "https://grafana.com/docs/grafana/latest/" },
  ],
};

export default metricsAlerting;
