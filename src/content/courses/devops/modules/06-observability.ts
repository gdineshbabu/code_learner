import type { Module } from "@/types/content";
import structuredLogging from "../lessons/observability/structured-logging";
import metricsAlerting from "../lessons/observability/metrics-alerting";
import distributedTracing from "../lessons/observability/distributed-tracing";

const observability: Module = {
  slug: "observability",
  title: "Observability: Logging, Monitoring, Alerting and Tracing",
  level: "intermediate",
  introduction: "Once infrastructure is provisioned and services are running, you need to know whether they are healthy and, when they are not, why. This module covers the three observability signals: structured **logs** that explain individual events, **metrics** with Prometheus for dashboards and alerting, and **distributed traces** with OpenTelemetry that follow one request across services. It builds on the Linux module (journald, processes) and the HTTP lesson, and prepares you for SLOs and incident response in the next module.",
  objectives: [
    "Emit structured, correlated logs and design a cost-aware log pipeline",
    "Instrument services with counters, gauges and histograms and query them with PromQL",
    "Apply the four golden signals, RED and USE to dashboards and write actionable alerts",
    "Trace requests across services with OpenTelemetry, W3C Trace Context and sampling",
    "Correlate logs, metrics and traces during an investigation",
  ],
  lessons: [structuredLogging, metricsAlerting, distributedTracing],
  quiz: [
    {
      id: "m6-signal-choice",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "p99 latency of the checkout API doubled after a deploy. Which signal most directly shows *which downstream call* got slower for an affected request?",
      options: ["A CPU utilisation graph", "A distributed trace of a slow request", "The count of info log lines", "The uptime of the pods"],
      answer: 1,
      explanation: "Metrics detect the regression; a trace shows the waterfall of one slow request and the span that grew.",
    },
    {
      id: "m6-cardinality",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Where is it fine to record a user ID?",
      options: ["As a Prometheus metric label", "As a field in a structured log event", "As a span attribute", "As a Loki stream label"],
      answers: [1, 2],
      explanation: "Log bodies and span attributes tolerate high cardinality; metric labels and Loki labels create a series or stream per unique value.",
    },
    {
      id: "m6-rate",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "You should wrap Prometheus counters in rate() or increase() rather than graphing their raw values.",
      answer: true,
      explanation: "Counters only rise and reset on restart; rate() turns them into per-second throughput and handles resets.",
    },
    {
      id: "m6-alert",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which alert is the best candidate to page someone at night?",
      options: [
        "Memory usage on one pod above 70%",
        "More than 3% of checkout requests returning 5xx for 10 minutes",
        "A new version was deployed",
        "Log volume increased by 20%",
      ],
      answer: 1,
      explanation: "It is a user-facing symptom, sustained (`for: 10m`) and urgent. The others are causes or informational events.",
    },
    {
      id: "m6-traceparent",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which HTTP header defined by W3C Trace Context carries the trace ID and parent span ID between services?",
      accepted: ["traceparent"],
      explanation: "`traceparent: 00-<trace-id>-<parent-span-id>-<flags>`.",
    },
    {
      id: "m6-stdout",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "A containerised service writes logs to `/app/logs/app.log`. After each redeploy, the previous logs are gone and the node's log agent never saw them. What is the fix?",
      options: ["Increase the container's disk size", "Write logs to stdout/stderr and let the runtime and agent collect them", "Use logrotate inside the container", "Log less"],
      answer: 1,
      explanation: "Container filesystems are ephemeral and agents tail the runtime's stdout logs. Emit to stdout.",
    },
  ],
  assignment: {
    title: "Make a small service observable end to end",
    brief: "Take a small HTTP service (for example an Express or NestJS API with a PostgreSQL dependency) and run it locally with Docker Compose alongside Prometheus, Grafana, Loki and Tempo (or Jaeger) and an OpenTelemetry Collector. Instrument it so an on-call engineer could detect, locate and explain a failure using only the dashboards.",
    requirements: [
      "Structured JSON logs to stdout with level, msg, service, version and trace_id fields, and redaction of authorization headers",
      "RED metrics per route template exposed at /metrics (counter plus latency histogram) and scraped by Prometheus",
      "OpenTelemetry tracing with auto-instrumentation for HTTP and the database client, exported via the Collector",
      "A Grafana dashboard with request rate, error ratio, p50/p95/p99 latency and a logs panel filtered by service",
      "Two Prometheus alert rules: one critical symptom alert with a for duration and runbook link, one warning",
    ],
    acceptanceCriteria: [
      "Injecting a failure (e.g. stopping the database) makes the error-ratio panel rise and the critical alert move from pending to firing",
      "From an error log line you can open the corresponding trace by its trace_id",
      "No metric has a label containing user, order or request IDs",
      "A request with an `Authorization` header never shows the token in Loki",
    ],
    stretchGoals: [
      "Add tail sampling in the Collector that keeps all error traces and 10% of others",
      "Enable exemplars on the latency histogram and link them to traces in Grafana",
      "Add a blackbox_exporter probe and a dead-man's-switch alert for the monitoring stack itself",
    ],
  },
  summary: [
    "Logs explain, metrics detect, traces locate: use all three and link them with trace IDs.",
    "Structured JSON logs to stdout, collected by agents, with redaction, sampling and retention to control risk and cost.",
    "Prometheus metrics: counters, gauges and histograms with bounded labels, queried with PromQL; RED and USE guide what to measure.",
    "Alert on user-facing symptoms with `for` durations, severities and runbooks; keep causes on dashboards.",
    "OpenTelemetry and W3C Trace Context make traces portable; sampling strategy decides which traces you can debug.",
  ],
};

export default observability;
