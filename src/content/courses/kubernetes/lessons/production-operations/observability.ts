import type { Lesson } from "@/types/content";

const observability: Lesson = {
  slug: "observability",
  title: "Observability: Logs, Events, Metrics, Prometheus, SLO Alerts and Tracing",
  level: "advanced",
  minutes: 50,
  summary: "How logs, events, metrics and traces are produced and collected in a Kubernetes cluster: container log files and node agents, the Metrics API and metrics-server, cAdvisor and kube-state-metrics, Prometheus with ServiceMonitors, RED/USE dashboards, SLO burn-rate alerts and OpenTelemetry tracing.",
  objectives: [
    "Explain where container logs live on a node, how `kubectl logs` reads them and why a node-level agent is needed",
    "Use and interpret Kubernetes Events",
    "Distinguish metrics-server, cAdvisor, kube-state-metrics and application metrics, and what each is for",
    "Configure Prometheus scraping with the Prometheus Operator's ServiceMonitor and write RED queries",
    "Design SLO-based, multi-window burn-rate alerts",
    "Describe how the OpenTelemetry Collector gathers traces, metrics and logs with Kubernetes metadata",
  ],
  keyConcepts: ["Container log files", "Log rotation", "Node logging agent", "Events", "Metrics API (metrics.k8s.io)", "metrics-server", "cAdvisor", "kube-state-metrics", "Prometheus", "ServiceMonitor", "RED / USE", "SLO and error budget", "Burn rate", "OpenTelemetry Collector"],

  what: `**Observability** is the ability to answer "what is happening and why?" about a running system from the signals it emits. In Kubernetes those signals come from several layers:

- **Logs**: what each container writes to stdout/stderr, captured by the container runtime into files on the node.
- **Events**: short-lived Kubernetes objects recording what controllers and the kubelet did (scheduled, pulled, killed, failed).
- **Metrics**: numeric time series. *Resource metrics* (CPU, memory) from the kubelet, *object state* metrics from kube-state-metrics, *application metrics* exposed by your code, all usually scraped by **Prometheus**.
- **Traces**: the path of a single request across services, usually collected with **OpenTelemetry**.

Kubernetes itself provides only the plumbing for short-term debugging (\`kubectl logs\`, \`kubectl events\`, \`kubectl top\`). Durable storage, dashboards and alerting are add-ons you install: a log agent and backend, Prometheus (or a compatible system) and a tracing backend.`,

  why: `Pods are ephemeral. When a Pod is rescheduled, its logs on the old node are gone; when a node is replaced, everything on it is gone. Events expire after an hour by default. Without central collection, the evidence of last night's incident disappears before anyone looks at it.

At scale, "SSH in and look" does not work either: a request may touch ten services running in hundreds of Pods. You need aggregated metrics to see *that* something is wrong (error rate up in checkout), traces to see *where* (the call to payments is slow), and logs to see *why* (a specific exception). SLO-based alerting ties all of this to user impact, so on-call engineers are paged for real problems, not for every CPU spike.`,

  how: `**Logs.** The application writes to stdout/stderr. The container runtime (containerd, CRI-O) writes each line, with a timestamp and stream tag, to \`/var/log/pods/<namespace>_<pod>_<uid>/<container>/<restart>.log\` (symlinked from \`/var/log/containers/\`). The **kubelet rotates** these files (\`containerLogMaxSize\`, default 10Mi; \`containerLogMaxFiles\`, default 5). \`kubectl logs\` asks the API server, which proxies to the kubelet, which reads the files: only the current and the **previous** container instance are available. A **DaemonSet agent** (Fluent Bit, Vector, the OpenTelemetry Collector, Grafana Alloy) tails the files on every node, enriches lines with Pod metadata and ships them to a backend (Loki, Elasticsearch/OpenSearch, a cloud logging service).

**Metrics.** The kubelet embeds **cAdvisor**, exposing per-container CPU, memory, filesystem and network usage at \`/metrics/cadvisor\`, plus a compact \`/metrics/resource\` endpoint. **metrics-server** scrapes \`/metrics/resource\` from every kubelet (every 15 s by default), keeps only the latest values in memory and serves the **Metrics API** (\`metrics.k8s.io\`) used by \`kubectl top\`, the HPA and the VPA. It is not a monitoring system. **Prometheus** discovers targets through the Kubernetes API (\`kubernetes_sd_configs\`), scrapes \`/metrics\` endpoints over HTTP in the text exposition format, stores time series with labels, evaluates alerting rules and sends alerts to **Alertmanager**.

**Traces.** Services propagate a W3C \`traceparent\` header and export spans via OTLP to an **OpenTelemetry Collector**, which adds Kubernetes attributes, samples, batches and forwards to a backend such as Jaeger, Tempo or a vendor.`,

  subtopics: [
    {
      title: "Logging architecture and kubectl logs",
      body: `Kubernetes recommends the **node-level agent** pattern: applications log to stdout/stderr, a DaemonSet agent tails \`/var/log/pods\` on each node and ships logs off the node. Alternatives are a **sidecar** that streams a file to its own stdout (for legacy apps that can only log to files) or the app shipping logs directly to a backend (couples the app to the backend; avoid).

\`\`\`bash
kubectl logs deploy/checkout -c app --since=15m --timestamps   # one Pod of the Deployment
kubectl logs -l app=checkout --prefix --max-log-requests=10     # many Pods at once
kubectl logs checkout-7d9f-abc12 --previous                     # the crashed instance
kubectl logs -f job/migrate                                     # follow a Job
\`\`\`

Log **structured JSON** with consistent fields (\`level\`, \`msg\`, \`trace_id\`, \`request_id\`) so the backend can index and correlate them. Node-level logs (kubelet, container runtime) live in the systemd journal: \`journalctl -u kubelet\`, or \`kubectl get --raw "/api/v1/nodes/<node>/proxy/logs/?query=kubelet"\` where the node log query feature is enabled.`,
    },
    {
      title: "Events as an observability signal",
      body: `Reading events for a single Pod during triage (\`kubectl events --for pod/...\`) is covered in [Helm, Kustomize and debugging](/learn/kubernetes/operations/helm-kustomize-debugging). For observability the question is different: how do you keep events and act on them cluster-wide?

Events (\`events.k8s.io/v1\`) are emitted by the scheduler, controllers and kubelet (\`FailedScheduling\`, \`BackOff\`, \`Unhealthy\`, \`Evicted\`, \`ScalingReplicaSet\`) and repeated ones are deduplicated into a series with a count. The API server keeps them for only **1 hour** (\`--event-ttl\`), so after an overnight incident they are gone.

\`\`\`bash
kubectl events -A --types=Warning --watch        # live stream of every Warning in the cluster
\`\`\`

Ship them off the cluster with an event exporter or the OpenTelemetry Collector's \`k8sobjects\` receiver (watch mode on \`events\`), store them next to your logs, and alert on high-signal reasons (\`FailedScheduling\` lasting minutes, \`Evicted\`, \`FailedMount\`) rather than on every Warning.`,
    },
    {
      title: "The metrics landscape: who exposes what",
      body: `| Source | What it measures | Consumed by |
|---|---|---|
| kubelet \`/metrics/resource\` → **metrics-server** | Current CPU/memory per Pod and node | \`kubectl top\`, HPA, VPA (Metrics API) |
| kubelet \`/metrics/cadvisor\` | Per-container CPU, memory, throttling, network, filesystem | Prometheus (\`container_cpu_usage_seconds_total\`, \`container_memory_working_set_bytes\`) |
| **kube-state-metrics** | Object state from the API: desired vs available replicas, restarts, Pod phase, resource requests | Prometheus (\`kube_deployment_status_replicas_available\`, \`kube_pod_container_status_restarts_total\`) |
| **node-exporter** (DaemonSet) | Host CPU, memory, disk, network | Prometheus (USE dashboards) |
| Control plane \`/metrics\` | API server latency, etcd, scheduler queue | Prometheus |
| Your application \`/metrics\` | Requests, errors, latency, business counters | Prometheus, custom-metrics HPA |

A common confusion: \`kubectl top\` showing data proves only that metrics-server works, not that you have monitoring. History, alerting and dashboards need Prometheus (or a managed equivalent).`,
    },
    {
      title: "Prometheus on Kubernetes and the ServiceMonitor",
      body: `Most clusters run Prometheus via the **Prometheus Operator** (often installed with the \`kube-prometheus-stack\` Helm chart). Instead of editing scrape configs, you declare custom resources:

- **ServiceMonitor**: scrape the endpoints behind Services matching a label selector, on a named port.
- **PodMonitor**: scrape Pods directly (no Service needed).
- **PrometheusRule**: recording and alerting rules.

The \`Prometheus\` resource selects which ServiceMonitors it watches (often by a \`release: <name>\` label, a frequent "why is my target missing?" cause). Every scraped series gets target labels such as \`namespace\`, \`pod\`, \`service\` and \`job\`.

Keep **label cardinality** bounded: never put user IDs, full URLs or request IDs in metric labels, because each unique combination is a separate series in memory.`,
      code: {
        language: "yaml",
        code: `apiVersion: monitoring.coreos.com/v1
kind: ServiceMonitor
metadata:
  name: checkout
  namespace: shop
  labels: { release: kube-prometheus-stack }
spec:
  selector:
    matchLabels: { app: checkout }
  endpoints:
    - port: metrics        # the named port on the Service
      path: /metrics
      interval: 30s`,
      },
    },
    {
      title: "RED, USE and SLO burn-rate alerting",
      body: `Two checklists cover most dashboards:

- **RED** for request-driven services: **R**ate (requests/s), **E**rrors (failed requests/s or ratio), **D**uration (latency histograms, p50/p95/p99).
- **USE** for resources (nodes, disks, CPU): **U**tilisation, **S**aturation (queueing, CPU throttling, memory pressure), **E**rrors.

\`\`\`text
# RED in PromQL
sum by (service) (rate(http_requests_total[5m]))
sum by (service) (rate(http_requests_total{code=~"5.."}[5m])) / sum by (service) (rate(http_requests_total[5m]))
histogram_quantile(0.99, sum by (le, service) (rate(http_request_duration_seconds_bucket[5m])))
\`\`\`

An **SLO** such as "99.9% of requests succeed over 30 days" gives an **error budget** of 0.1%. The **burn rate** is \`errorRatio / (1 − SLO)\`: a burn rate of 1 spends exactly the budget in 30 days; 14.4 spends 2% of it in one hour. The standard **multi-window, multi-burn-rate** alert pages when both a long and a short window exceed the threshold (e.g. 1 h and 5 m above 14.4×, or 6 h and 30 m above 6×), and opens a ticket for slower burns (e.g. 3 d and 6 h above 1×). The long window proves significance; the short window makes the alert reset quickly once fixed.`,
    },
    {
      title: "Tracing with the OpenTelemetry Collector",
      body: `**OpenTelemetry (OTel)** provides SDKs, a wire protocol (**OTLP**) and the **Collector**. A Collector pipeline has **receivers** (otlp, prometheus, filelog, k8s_cluster, kubeletstats), **processors** (\`k8sattributes\` adds Pod, namespace and Deployment names; \`memory_limiter\`; \`batch\`; tail sampling) and **exporters** (otlp to Tempo/Jaeger/a vendor, prometheusremotewrite, loki).

Typical deployment on Kubernetes:

- **Agent** mode: a DaemonSet, one Collector per node. Apps send OTLP to the node-local Collector (via \`status.hostIP\` or a Service with internal traffic policy Local), which also tails logs.
- **Gateway** mode: a Deployment behind a Service, for central processing such as tail-based sampling.

The **OpenTelemetry Operator** adds an \`Instrumentation\` custom resource that injects auto-instrumentation into Pods via annotations (Java, Node.js, Python, .NET, Go). Put the \`trace_id\` into every log line so you can jump from a slow trace to the exact logs.`,
    },
  ],

  syntax: {
    body: "A minimal OpenTelemetry Collector configuration for an agent DaemonSet: receive OTLP from apps, add Kubernetes metadata, batch and export.",
    code: {
      language: "yaml",
      code: `receivers:
  otlp:
    protocols:
      grpc: { endpoint: 0.0.0.0:4317 }
      http: { endpoint: 0.0.0.0:4318 }
processors:
  memory_limiter: { check_interval: 1s, limit_percentage: 80, spike_limit_percentage: 20 }
  k8sattributes:
    extract:
      metadata: [k8s.namespace.name, k8s.pod.name, k8s.deployment.name, k8s.node.name]
  batch: {}
exporters:
  otlp:
    endpoint: tempo.observability.svc:4317
    tls: { insecure: true }
service:
  pipelines:
    traces:
      receivers: [otlp]
      processors: [memory_limiter, k8sattributes, batch]
      exporters: [otlp]`,
    },
  },

  examples: [
    {
      id: "burn-rate",
      title: "Computing error budget burn rates",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const slo = 0.999;
const budget = 1 - slo;

const windows = {
  "1h": { errors: 720, total: 50000 },
  "5m": { errors: 80, total: 4000 },
};

for (const [name, w] of Object.entries(windows)) {
  const ratio = w.errors / w.total;
  const burn = ratio / budget;
  console.log(name, "error ratio", (ratio * 100).toFixed(2) + "%", "burn", burn.toFixed(1));
}`,
      expectedOutput: `1h error ratio 1.44% burn 14.4
5m error ratio 2.00% burn 20.0`,
      explanation: "With a 99.9% SLO the budget is 0.1%. A 1.44% error ratio burns the budget 14.4 times faster than sustainable; at that pace 2% of the monthly budget is gone in an hour. Both windows exceed 14.4, so a fast-burn page fires.",
    },
    {
      id: "logs-on-node",
      title: "Where kubectl logs actually come from",
      level: "intermediate",
      language: "bash",
      code: `# On the node running the Pod
$ ls /var/log/pods/shop_checkout-7d9f-abc12_5f1c.../app/
0.log  1.log  1.log.20261201-101500.gz

$ head -n 2 /var/log/pods/shop_checkout-7d9f-abc12_5f1c.../app/1.log
2026-12-01T10:15:02.114Z stdout F {"level":"info","msg":"listening","port":8080}
2026-12-01T10:15:07.903Z stderr F {"level":"error","msg":"db timeout","trace_id":"4bf92f35..."}

# 0.log = previous container instance (kubectl logs --previous)
# 1.log = current instance (restart count 1); rotated files are compressed`,
      explanation: "The runtime writes the CRI log format: timestamp, stream, a tag (`F` full line, `P` partial line) and the message. The file name is the restart count, which is why only the previous instance is still available after a crash. Node agents tail these files and parse this format.",
    },
    {
      id: "promql-red",
      title: "Alerting on SLO burn with a PrometheusRule",
      level: "advanced",
      language: "yaml",
      code: `apiVersion: monitoring.coreos.com/v1
kind: PrometheusRule
metadata:
  name: checkout-slo
  namespace: shop
  labels: { release: kube-prometheus-stack }
spec:
  groups:
    - name: checkout-slo
      rules:
        - record: service:error_ratio:rate5m
          expr: |
            sum by (service) (rate(http_requests_total{service="checkout",code=~"5.."}[5m]))
            / sum by (service) (rate(http_requests_total{service="checkout"}[5m]))
        - record: service:error_ratio:rate1h
          expr: |
            sum by (service) (rate(http_requests_total{service="checkout",code=~"5.."}[1h]))
            / sum by (service) (rate(http_requests_total{service="checkout"}[1h]))
        - alert: CheckoutErrorBudgetFastBurn
          expr: |
            service:error_ratio:rate1h > (14.4 * 0.001)
            and service:error_ratio:rate5m > (14.4 * 0.001)
          labels: { severity: page }
          annotations:
            summary: "checkout is burning its 99.9% error budget 14x too fast"
            runbook_url: https://runbooks.example.com/checkout-slo`,
      explanation: "Recording rules precompute the error ratios; the alert requires both windows to exceed the 14.4× burn threshold. Compared with \"5xx > 1% for 5m\", this fires only for significant, sustained budget burn, and resolves within minutes of a fix because of the short window.",
    },
    {
      id: "oom-investigation",
      title: "Real-world: correlating signals during an OOM incident",
      level: "real-world",
      language: "bash",
      code: `# 1. Alert: kube_pod_container_status_restarts_total increasing for checkout
$ kubectl events -n shop --for pod/checkout-7d9f-abc12 --types=Warning
LAST SEEN  TYPE     REASON   OBJECT                     MESSAGE
2m         Warning  BackOff  pod/checkout-7d9f-abc12    Back-off restarting failed container app

$ kubectl get pod checkout-7d9f-abc12 -n shop \\
    -o jsonpath='{.status.containerStatuses[0].lastState.terminated.reason}'
OOMKilled

# 2. Metrics: memory working set vs limit over the last 6 h (PromQL)
#   max by (pod) (container_memory_working_set_bytes{namespace="shop",container="app"})
#   / on (pod) group_left max by (pod) (kube_pod_container_resource_limits{resource="memory",namespace="shop",container="app"})
#   -> climbs steadily from 0.4 to 1.0 after the 14:00 deploy: a leak, not a spike

# 3. Logs of the killed instance, and traces of the slowest requests just before it
$ kubectl logs checkout-7d9f-abc12 -n shop --previous --tail=50`,
      explanation: "Events and the container's last state tell you *what* happened (OOMKilled). cAdvisor and kube-state-metrics joined in PromQL show *how* (memory growing since a deploy). Logs and traces of the previous instance narrow down *why*. Each signal alone is ambiguous; together they point to a memory leak introduced by a release.",
    },
  ],

  internals: `### The resource metrics pipeline

The kubelet gathers container stats from the container runtime through CRI (\`ListContainerStats\`, and increasingly from cgroups directly). metrics-server registers itself as an **aggregated API** (\`APIService v1beta1.metrics.k8s.io\`): the kube-apiserver proxies \`/apis/metrics.k8s.io/...\` requests to it. That is why "\`kubectl top\` → error: Metrics API not available" usually means the APIService is unavailable, not that Prometheus is down. Custom and external metrics for the HPA use the same aggregation mechanism (\`custom.metrics.k8s.io\`, \`external.metrics.k8s.io\`) through adapters such as Prometheus Adapter or KEDA.

### How Prometheus finds Pods

\`kubernetes_sd_configs\` watches Endpoints/EndpointSlices, Pods, Services or Nodes through the API server and turns each into a target with \`__meta_kubernetes_*\` labels. Relabelling rules (generated by the Prometheus Operator from ServiceMonitors) keep, drop and rename those labels. Prometheus then pulls \`/metrics\` every interval; a failed scrape sets \`up{job=...} = 0\`, the first metric to alert on.

### Counters, rates and histograms

Counters only go up and reset to 0 on process restart. \`rate()\` computes a per-second average over a window and **handles resets** by detecting decreases. Latency is recorded as a **histogram** of cumulative buckets (\`le\` label); \`histogram_quantile\` interpolates percentiles from bucket rates, so percentiles are only as accurate as the bucket boundaries. Native histograms in recent Prometheus versions remove the fixed-bucket limitation.

### Log rotation and loss

The kubelet rotates container logs by size, not by time. If an agent falls behind and a file is rotated and compressed before it is read, lines can be lost; agents track offsets in a position database on the node (a hostPath) so restarts do not re-read or skip data.`,

  mistakes: [
    {
      title: "Treating metrics-server as monitoring",
      explanation: "metrics-server keeps only the latest sample in memory for autoscaling and `kubectl top`. It has no history, no alerting and no application metrics. Install Prometheus (or a managed service) for monitoring.",
    },
    {
      title: "Relying on kubectl logs for incident history",
      explanation: "`kubectl logs` reads the files on the node, which hold only the current and previous container instance and are rotated at `containerLogMaxSize`. Once a Pod is deleted, rescheduled or its node replaced, the logs are gone. Run a node-level agent that ships logs to a backend before you need them.",
      wrong: { language: "bash", code: `# The morning after: the Pod was rescheduled at 03:10
kubectl logs checkout-7d9f-abc12
# Error from server (NotFound): pods "checkout-7d9f-abc12" not found` },
      right: { language: "text", code: `# Query the log backend instead (Loki LogQL), filtered by Pod metadata the agent added
{namespace="shop", app="checkout"} |= "error" | json | level="error"` },
    },
    {
      title: "High-cardinality metric labels",
      explanation: "Labels like `user_id`, `path=\"/orders/12345\"` or `request_id` create a new time series per value, exhausting Prometheus memory. Use bounded labels (route templates, status classes) and put per-request details in logs and traces.",
      wrong: { language: "text", code: `http_requests_total{path="/orders/12345",user_id="u-991"} 1` },
      right: { language: "text", code: `http_requests_total{route="/orders/:id",method="GET",code="200"} 1027` },
    },
    {
      title: "Alerting on causes instead of symptoms",
      explanation: "Paging on \"CPU > 80%\" or a single Pod restart produces noise and still misses user-facing failures. Page on SLO burn (symptoms users feel) and use cause metrics on dashboards and tickets.",
    },
  ],

  bestPractices: [
    "Log structured JSON to stdout/stderr, include a `trace_id`, and ship logs with a node-level DaemonSet agent.",
    "Install metrics-server for autoscaling and Prometheus (with kube-state-metrics and node-exporter) for monitoring; they serve different purposes.",
    "Declare scrape targets with ServiceMonitor/PodMonitor resources next to each application's manifests.",
    "Build RED dashboards per service and USE dashboards per node pool; keep label cardinality bounded.",
    "Page on multi-window SLO burn rates; send slow burns and cause-based alerts to tickets.",
    "Export Events to long-term storage; they expire after an hour in the API server.",
    "Run the OpenTelemetry Collector as an agent DaemonSet with `k8sattributes`, `memory_limiter` and `batch` processors.",
  ],

  interview: [
    {
      question: "What is the difference between metrics-server and Prometheus in Kubernetes?",
      answer: "metrics-server scrapes the kubelets' resource metrics and serves only current CPU and memory via the aggregated Metrics API (`metrics.k8s.io`), consumed by `kubectl top`, the HPA and the VPA. It stores no history. Prometheus is a full monitoring system: it discovers and scrapes many targets (cAdvisor, kube-state-metrics, node-exporter, applications), stores time series, evaluates PromQL rules and sends alerts through Alertmanager. Prometheus can also feed the HPA via Prometheus Adapter.",
      level: "intermediate",
    },
    {
      question: "How do logs get from a container to a central logging system in Kubernetes?",
      answer: "The app writes to stdout/stderr; the container runtime writes each line to a file under `/var/log/pods` on the node, which the kubelet rotates. A DaemonSet agent such as Fluent Bit or the OpenTelemetry Collector tails those files, parses the CRI format, enriches entries with Pod metadata from the API, buffers and ships them to a backend like Loki or Elasticsearch. `kubectl logs` reads the same files via the kubelet but only for the current and previous container instance.",
      level: "intermediate",
    },
    {
      question: "Explain burn-rate alerting and why it uses two windows.",
      answer: "The burn rate is the observed error ratio divided by the error budget (1 − SLO); 1× spends exactly the budget over the SLO period. A fast-burn alert (for example 14.4×) pages when both a long window (1 h) and a short window (5 m) exceed the threshold. The long window ensures enough budget has really been consumed to justify a page, the short window ensures the alert stops quickly after recovery. Slower burns over longer windows create tickets instead.",
      level: "advanced",
    },
    {
      question: "What does kube-state-metrics provide that cAdvisor does not?",
      answer: "cAdvisor measures resource usage of running containers (CPU, memory, I/O). kube-state-metrics turns the state of API objects into metrics: desired vs available replicas, Pod phases, container restarts and last termination reasons, resource requests and limits, Job completions, HPA status. You need both: usage from cAdvisor, intent and status from kube-state-metrics, for example to compute memory usage as a fraction of the limit.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "parse-exposition",
      title: "Parse the Prometheus text exposition format",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`parseMetrics(text)\` that parses Prometheus text format into an array of samples \`{ name, labels, value }\`.

- Skip empty lines and lines starting with \`#\` (HELP and TYPE comments).
- A sample line is \`name{label="value",...} value [timestamp]\`; the \`{...}\` part is optional (then \`labels\` is \`{}\`). Ignore the optional timestamp.
- Label values are quoted and contain no commas or quotes. \`value\` must be a number.
- Keep the order of samples and of labels as written.`,
      requirements: ["Ignore comments and blank lines", "Support samples with and without labels", "Convert values to numbers", "Ignore timestamps"],
      input: `parseMetrics('# TYPE up gauge\\nup{job="api"} 1')`,
      expectedOutput: `[{ name: "up", labels: { job: "api" }, value: 1 }]`,
      starter: `function parseMetrics(text) {
  return text.split("\\n").map((line) => ({ name: line, labels: {}, value: 0 }));
}
`,
      hints: [
        "Use a regular expression with three groups: the name, the optional label block, and the value: `/^([a-zA-Z_:][a-zA-Z0-9_:]*)(?:\\{(.*)\\})?\\s+(\\S+)/`.",
        "Split the label block on commas, then split each pair at the first `=` and strip the surrounding quotes.",
        "Convert the value with `Number(...)`.",
      ],
      tests: [
        { description: "single labelled sample", call: `parseMetrics('# TYPE up gauge\\nup{job="api"} 1')`, expected: [{ name: "up", labels: { job: "api" }, value: 1 }] },
        { description: "multiple labels and samples", call: `parseMetrics('# HELP http_requests_total Requests\\nhttp_requests_total{method="GET",code="200"} 1027\\nhttp_requests_total{method="POST",code="500"} 3')`, expected: [{ name: "http_requests_total", labels: { method: "GET", code: "200" }, value: 1027 }, { name: "http_requests_total", labels: { method: "POST", code: "500" }, value: 3 }] },
        { description: "no labels, float value", call: `parseMetrics('process_resident_memory_bytes 1.5e+07')`, expected: [{ name: "process_resident_memory_bytes", labels: {}, value: 15000000 }] },
        { description: "timestamp ignored, blank lines skipped", call: `parseMetrics('\\nqueue_depth{queue="emails"} 42 1733050000000\\n\\n')`, expected: [{ name: "queue_depth", labels: { queue: "emails" }, value: 42 }], hidden: true },
        { description: "only comments", call: `parseMetrics('# HELP x y\\n# TYPE x counter')`, expected: [], hidden: true },
      ],
      solution: `function parseMetrics(text) {
  const samples = [];
  for (const raw of text.split("\\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const m = line.match(/^([a-zA-Z_:][a-zA-Z0-9_:]*)(?:\\{(.*)\\})?\\s+(\\S+)/);
    if (!m) continue;
    const labels = {};
    if (m[2]) {
      for (const pair of m[2].split(",")) {
        if (!pair.trim()) continue;
        const eq = pair.indexOf("=");
        labels[pair.slice(0, eq).trim()] = pair.slice(eq + 1).trim().replace(/^"|"$/g, "");
      }
    }
    samples.push({ name: m[1], labels, value: Number(m[3]) });
  }
  return samples;
}`,
      explanation: "Prometheus scrapes exactly this plain-text format from every target. Each unique combination of name and label values is one time series, which is why label cardinality matters. The real format also allows escaped quotes and commas in label values and special values such as `+Inf` and `NaN`; production parsers handle those cases.",
    },
    {
      kind: "code",
      id: "burn-alert",
      title: "Multi-window burn-rate alert decision",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`evaluateSlo(windows, slo)\` returning \`"page"\`, \`"ticket"\` or \`"ok"\`.

- \`windows\` maps window names (\`"5m"\`, \`"30m"\`, \`"1h"\`, \`"6h"\`) to \`{ errors, total }\`. A window with \`total === 0\` has error ratio 0.
- burn rate = (errors / total) / (1 − slo).
- \`"page"\` if both \`1h\` and \`5m\` burn rates are **≥ 14.4**.
- Otherwise \`"ticket"\` if both \`6h\` and \`30m\` burn rates are **≥ 6**.
- Otherwise \`"ok"\`. Treat a missing window as burn rate 0.`,
      requirements: ["Handle total of 0 and missing windows", "Both windows of a pair must exceed the threshold", "Page takes precedence over ticket"],
      input: `evaluateSlo({ "5m": { errors: 80, total: 4000 }, "1h": { errors: 800, total: 50000 } }, 0.999)`,
      expectedOutput: `"page"`,
      starter: `function evaluateSlo(windows, slo) {
  const r = windows["5m"].errors / windows["5m"].total;
  return r > 0.01 ? "page" : "ok";
}
`,
      hints: [
        "Write `burn(name)` that returns 0 when the window is missing or `total` is 0.",
        "Floating-point: compute `(errors / total) / (1 - slo)` and compare with `>=`; the tests avoid values exactly on the boundary.",
      ],
      tests: [
        { description: "fast burn pages", call: `evaluateSlo({ "5m": { errors: 80, total: 4000 }, "1h": { errors: 800, total: 50000 } }, 0.999)`, expected: "page" },
        { description: "short spike alone does not page", call: `evaluateSlo({ "5m": { errors: 400, total: 4000 }, "1h": { errors: 100, total: 50000 } }, 0.999)`, expected: "ok" },
        { description: "slow burn opens a ticket", call: `evaluateSlo({ "5m": { errors: 1, total: 4000 }, "1h": { errors: 300, total: 50000 }, "30m": { errors: 200, total: 25000 }, "6h": { errors: 2000, total: 300000 } }, 0.999)`, expected: "ticket" },
        { description: "zero traffic is ok", call: `evaluateSlo({ "5m": { errors: 0, total: 0 }, "1h": { errors: 0, total: 0 } }, 0.999)`, expected: "ok", hidden: true },
        { description: "page wins over ticket", call: `evaluateSlo({ "5m": { errors: 200, total: 1000 }, "1h": { errors: 2000, total: 10000 }, "30m": { errors: 500, total: 5000 }, "6h": { errors: 6000, total: 60000 } }, 0.99)`, expected: "page", hidden: true },
      ],
      solution: `function evaluateSlo(windows, slo) {
  const budget = 1 - slo;
  const burn = (name) => {
    const w = windows[name];
    if (!w || w.total === 0) return 0;
    return w.errors / w.total / budget;
  };
  if (burn("1h") >= 14.4 && burn("5m") >= 14.4) return "page";
  if (burn("6h") >= 6 && burn("30m") >= 6) return "ticket";
  return "ok";
}`,
      explanation: "This is the decision Alertmanager-routed PrometheusRules make with recording rules per window. Requiring both windows filters out short spikes (high 5m, low 1h) and makes alerts clear soon after recovery (1h still high, 5m back to normal). Severity routing sends pages to on-call and tickets to the team queue.",
    },
  ],

  quiz: [
    {
      id: "q-top-source",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "`kubectl top pods` returns \"Metrics API not available\". What is missing or broken?",
      options: ["Prometheus", "metrics-server (the `metrics.k8s.io` APIService)", "kube-state-metrics", "The logging agent"],
      answer: 1,
      optionNotes: ["`kubectl top` does not query Prometheus.", null, "kube-state-metrics exposes object state for Prometheus, not the Metrics API.", "Unrelated to metrics."],
      explanation: "`kubectl top` reads the aggregated Metrics API, served by metrics-server.",
    },
    {
      id: "q-rotation",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A chatty Pod writes 50 MiB of logs per minute. With default kubelet settings, why can `kubectl logs` only show the last few minutes even though the Pod has been running for hours?",
      options: [
        "The API server truncates responses larger than 10 MiB",
        "The kubelet rotates container log files at containerLogMaxSize (10Mi) and keeps containerLogMaxFiles (5), and kubectl logs reads only the current file",
        "containerd deletes log lines after they are read",
        "Events have a one-hour TTL",
      ],
      answer: 1,
      explanation: "Rotation bounds disk use on the node. Older lines exist only if a node agent shipped them to a backend before rotation.",
    },
    {
      id: "q-events-ttl",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "By default, Kubernetes Events are kept by the API server for 30 days.",
      answer: false,
      explanation: "The default `--event-ttl` is 1 hour. Export events if you need them for post-incident analysis.",
    },
    {
      id: "q-ksm",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You want an alert when a Deployment has fewer available replicas than desired for 10 minutes. Which source provides the needed metrics?",
      options: ["cAdvisor", "metrics-server", "kube-state-metrics", "node-exporter"],
      answer: 2,
      explanation: "`kube_deployment_status_replicas_available` and `kube_deployment_spec_replicas` come from kube-state-metrics, which converts object state into metrics.",
    },
    {
      id: "q-burn",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "SLO 99.9%. In the last hour 0.5% of requests failed. What is the burn rate?",
      options: ["0.5", "5", "50", "0.005"],
      answer: 1,
      explanation: "Budget = 0.1%. Burn rate = 0.5% / 0.1% = 5: at this pace a 30-day budget lasts 6 days.",
    },
    {
      id: "q-cardinality",
      format: "multiple",
      category: "bug",
      difficulty: "hard",
      prompt: "Which metric labels are likely to cause a cardinality explosion? (Select all that apply)",
      options: ["`user_id`", "`route=\"/orders/:id\"`", "`request_id`", "`path` containing raw URLs with IDs", "`code=\"5xx\"`"],
      answers: [0, 2, 3],
      explanation: "Unbounded values create one time series per value. Route templates and status classes are bounded; put per-request identifiers in logs and traces.",
    },
  ],

  recap: [
    "Containers log to stdout/stderr; the runtime writes files under `/var/log/pods`, the kubelet rotates them, a DaemonSet agent ships them.",
    "`kubectl logs` sees only the current and previous instance; Events expire after an hour.",
    "metrics-server → Metrics API → `kubectl top`/HPA; cAdvisor, kube-state-metrics, node-exporter and apps → Prometheus.",
    "The Prometheus Operator uses ServiceMonitor, PodMonitor and PrometheusRule resources.",
    "RED for services, USE for resources; page on multi-window SLO burn rates (`errorRatio / (1 − SLO)`).",
    "The OpenTelemetry Collector receives OTLP, adds Kubernetes metadata and exports traces, metrics and logs.",
  ],

  flashcards: [
    { id: "fc-logpath", kind: "concept", front: "Where are container logs stored on a node?", back: "`/var/log/pods/<ns>_<pod>_<uid>/<container>/<restart>.log`, symlinked from `/var/log/containers/`, rotated by the kubelet." },
    { id: "fc-ms-vs-prom", kind: "concept", front: "metrics-server vs Prometheus?", back: "metrics-server: latest CPU/memory only, for `kubectl top`/HPA/VPA. Prometheus: history, any metric, PromQL, alerting." },
    { id: "fc-ksm", kind: "definition", front: "kube-state-metrics?", back: "Exposes Kubernetes object state (replicas, restarts, phases, requests/limits) as Prometheus metrics." },
    { id: "fc-burn", kind: "syntax", front: "Burn rate formula?", back: "`error ratio / (1 − SLO)`. 1 = spends the budget exactly over the SLO period." },
    { id: "fc-red", kind: "definition", front: "RED and USE?", back: "RED: Rate, Errors, Duration (services). USE: Utilisation, Saturation, Errors (resources)." },
    { id: "fc-servicemonitor", kind: "mistake", front: "Why does Prometheus ignore my ServiceMonitor?", back: "Usually its labels do not match the Prometheus resource's `serviceMonitorSelector` (e.g. missing `release: ...`), or the port name does not match the Service." },
  ],

  references: [
    { label: "Kubernetes Docs: Logging Architecture", url: "https://kubernetes.io/docs/concepts/cluster-administration/logging/" },
    { label: "Kubernetes Docs: Resource metrics pipeline", url: "https://kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/" },
    { label: "Kubernetes Docs: Metrics for Kubernetes object states", url: "https://kubernetes.io/docs/concepts/cluster-administration/kube-state-metrics/" },
    { label: "Prometheus Operator: API reference", url: "https://prometheus-operator.dev/docs/api-reference/api/" },
    { label: "Google SRE Workbook: Alerting on SLOs", url: "https://sre.google/workbook/alerting-on-slos/" },
    { label: "OpenTelemetry: Collector", url: "https://opentelemetry.io/docs/collector/" },
  ],
};

export default observability;
