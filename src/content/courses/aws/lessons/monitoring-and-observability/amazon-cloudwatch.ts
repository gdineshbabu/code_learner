import type { Lesson } from "@/types/content";

const amazonCloudWatch: Lesson = {
  slug: "amazon-cloudwatch",
  title: "Amazon CloudWatch: Metrics, Alarms, Logs and Dashboards",
  level: "intermediate",
  minutes: 50,
  summary: "Observe AWS workloads with CloudWatch: metrics, dimensions and percentiles, custom metrics and Embedded Metric Format, M-of-N alarms and composite alarms, log groups, Logs Insights, metric and subscription filters, and dashboards.",
  objectives: [
    "Explain namespaces, metric names, dimensions, resolution and statistics, and choose percentiles over averages for latency",
    "Publish custom metrics cheaply from Lambda and containers with the Embedded Metric Format",
    "Configure alarms with period, evaluation periods, datapoints to alarm and missing-data treatment, and predict their state",
    "Use composite alarms and anomaly detection to reduce alert noise",
    "Organise logs with log groups and retention, query them with Logs Insights, and route them with metric and subscription filters",
  ],
  keyConcepts: ["Namespace", "Dimension", "Statistic and percentile", "High-resolution metric", "Embedded Metric Format", "Alarm states", "M out of N", "TreatMissingData", "Composite alarm", "Anomaly detection", "Log group and retention", "Logs Insights", "Metric filter", "Subscription filter", "Dashboard"],

  what: `**Amazon CloudWatch** is AWS's built-in monitoring service. It collects three kinds of telemetry:

- **Metrics:** time-ordered numeric datapoints such as \`CPUUtilization\` for an EC2 instance or \`Duration\` for a Lambda function. Most AWS services publish metrics automatically, at no extra charge for the basic set.
- **Logs:** text or JSON events grouped into **log groups** (one per application or function) and **log streams** (one per instance, container or Lambda execution environment).
- **Alarms and dashboards:** alarms watch a metric or expression and trigger actions (SNS notifications, Auto Scaling, EC2 recovery); dashboards plot metrics and log queries side by side.

CloudWatch is regional: each Region stores its own metrics and logs, although dashboards and cross-account observability can show several Regions and accounts in one place.`,

  why: `You cannot operate what you cannot see. Without monitoring, the first signal of an outage is an angry customer, and the first step of every incident is guessing. CloudWatch answers the operational questions every production system faces:

- **Is it healthy right now?** Error rates, latency percentiles and saturation metrics on a dashboard.
- **Wake someone up only when it matters:** alarms with sensible thresholds and noise reduction, wired to on-call paging through SNS.
- **What happened?** Centralised, searchable logs that outlive the instance or container that wrote them.
- **Scale automatically:** Auto Scaling target tracking and step scaling are driven by CloudWatch metrics and alarms.

Because it is already integrated with almost every AWS service, CloudWatch is the default starting point even for teams that later add a third-party observability platform.`,

  how: `### Metrics

A metric is identified by a **namespace** (\`AWS/EC2\`, \`AWS/Lambda\`, or your own like \`Shop/Checkout\`), a **metric name** and up to 30 **dimensions** (name/value pairs such as \`FunctionName=checkout\`). Each unique combination is a separate metric, billed separately when custom. Datapoints are aggregated into **periods** and summarised with **statistics**: \`SampleCount\`, \`Sum\`, \`Average\`, \`Minimum\`, \`Maximum\` and percentiles such as \`p99\`.

Standard resolution is 1 minute; **high-resolution** custom metrics go down to 1 second. Data is rolled up as it ages: sub-minute data is kept 3 hours, 1-minute data 15 days, 5-minute data 63 days and 1-hour data 455 days (15 months).

### Alarms

An alarm evaluates a metric every **period** and compares it with a **threshold**. It changes to \`ALARM\` when **M datapoints out of the last N** (\`DatapointsToAlarm\` out of \`EvaluationPeriods\`) breach. States are \`OK\`, \`ALARM\` and \`INSUFFICIENT_DATA\`; actions fire on state transitions.

### Logs

Applications write log events to a **log group**; each source writes its own **log stream**. You set a **retention** period per log group (the default is to keep logs forever). **Logs Insights** queries log groups with a pipe-based query language; **metric filters** turn matching log lines into metrics; **subscription filters** stream log events in real time to Lambda, Kinesis Data Streams, Amazon Data Firehose or OpenSearch.`,

  subtopics: [
    {
      title: "Namespaces, dimensions, resolution and statistics",
      body: `Every AWS service publishes into its own \`AWS/<Service>\` namespace. Dimensions slice a metric: \`AWS/ApplicationELB\` \`TargetResponseTime\` exists per \`LoadBalancer\`, per \`TargetGroup\` and per combination. CloudWatch does **not** aggregate across dimensions for you unless the service publishes that aggregate, so \`InstanceId=i-1\` and \`InstanceId=i-2\` are unrelated series; use **metric math** or **Metrics Insights** (\`SELECT AVG(CPUUtilization) FROM SCHEMA("AWS/EC2", InstanceId)\`) to combine them.

EC2 **basic monitoring** publishes every 5 minutes; **detailed monitoring** (paid) publishes every minute, which matters for fast Auto Scaling reactions. Memory and disk usage are *not* EC2 metrics at all, because the hypervisor cannot see inside the guest: install the **CloudWatch agent** to publish them.

For latency, prefer **percentiles** (\`p50\`, \`p90\`, \`p99\`) over \`Average\`: a few very slow requests disappear in an average but dominate the user experience. Percentiles can only be computed from raw values or distributions, so you cannot average percentiles across instances and get a correct result.`,
    },
    {
      title: "Custom metrics and the Embedded Metric Format",
      body: `You can publish your own metrics with the \`PutMetricData\` API, but calling it synchronously from a hot Lambda path adds latency and API cost. The **Embedded Metric Format (EMF)** is a JSON log line with an \`_aws\` metadata block: you just write it to stdout, and CloudWatch Logs extracts the metrics asynchronously. You get both the metric (for alarms and dashboards) and the full log event (for investigating individual requests) from one write.

Keep dimension values **low-cardinality** (Region, operation, status class). Putting a user ID or request ID in a dimension creates one billed custom metric per value; put high-cardinality fields in the log body instead, where Logs Insights can query them.`,
      code: {
        language: "json",
        filename: "emf-log-line.json",
        code: `{
  "_aws": {
    "Timestamp": 1767225600000,
    "CloudWatchMetrics": [
      {
        "Namespace": "Shop/Checkout",
        "Dimensions": [["Service", "Operation"]],
        "Metrics": [
          { "Name": "Latency", "Unit": "Milliseconds" },
          { "Name": "OrderValue", "Unit": "None" }
        ]
      }
    ]
  },
  "Service": "checkout",
  "Operation": "PlaceOrder",
  "Latency": 182,
  "OrderValue": 59.9,
  "orderId": "o-81723",
  "customerTier": "gold"
}`,
      },
    },
    {
      title: "Alarms: M out of N, missing data, composite alarms and anomaly detection",
      body: `With \`Period=60\`, \`EvaluationPeriods=5\` and \`DatapointsToAlarm=3\`, the alarm goes to \`ALARM\` when at least 3 of the last 5 one-minute datapoints breach. This "M out of N" setting filters single spikes without waiting for 5 consecutive bad minutes.

**TreatMissingData** decides what a gap means: \`missing\` (default; the alarm looks further back and may go to \`INSUFFICIENT_DATA\`), \`notBreaching\` (gaps count as good, ideal for error counts that are only published when errors happen), \`breaching\` (gaps count as bad, ideal for heartbeats) and \`ignore\` (keep the current state).

**Composite alarms** combine other alarms with a rule such as \`ALARM("api-5xx-high") AND ALARM("api-p99-high")\` so on-call is paged once for a real incident instead of ten times for symptoms. **Anomaly detection** trains a model on up to two weeks of history (including daily and weekly seasonality) and alarms when the metric leaves a band, which works better than a static threshold for traffic-shaped metrics.`,
    },
    {
      title: "CloudWatch Logs: groups, retention, Logs Insights, metric and subscription filters",
      body: `Lambda writes to \`/aws/lambda/<function-name>\` automatically; ECS uses the \`awslogs\` driver or FireLens; EC2 uses the CloudWatch agent. Set **retention** on every log group (for example 30 days for debug logs, longer for audit) because the default is *never expire* and ingestion plus storage is a common surprise on the bill. The **Infrequent Access** log class lowers ingestion cost for logs you rarely query.

**Logs Insights** queries are composed of commands joined by \`|\`: \`fields\`, \`filter\`, \`stats\`, \`sort\`, \`limit\`, \`parse\`. JSON logs are auto-discovered, so \`filter level = "ERROR"\` works without parsing. You pay per GB scanned, so narrow the time range and log groups.

A **metric filter** matches a pattern (for example \`{ $.level = "ERROR" }\`) and increments a metric, letting you alarm on log content. A **subscription filter** forwards matching events in near real time to another service, e.g. to a central logging account or a SIEM; each log group supports up to two subscription filters.`,
      code: {
        language: "text",
        filename: "logs-insights.query",
        code: `fields @timestamp, route, status, durationMs
| filter status >= 500
| stats count(*) as errors, pct(durationMs, 99) as p99 by route, bin(5m)
| sort errors desc
| limit 20`,
      },
    },
    {
      title: "Dashboards and structured logging from Lambda and Node.js",
      body: `**Dashboards** are JSON documents of widgets (metric graphs, single values, alarm status, Logs Insights tables, text). Keep one service dashboard per team built around the **golden signals**: traffic, errors, latency (p50/p99) and saturation (CPU, memory, concurrency, queue depth). Define dashboards in infrastructure as code so they are versioned with the service.

Lambda supports **advanced logging controls**: set the log format to **JSON** and \`console.log\`, \`console.error\` and friends emit structured records with \`timestamp\`, \`level\` and \`requestId\`, and you can filter by application and system log level without changing code. In Node.js containers, use a JSON logger (such as pino) and always include a correlation ID (request ID or trace ID) so that a single request can be followed across services.`,
      code: {
        language: "javascript",
        filename: "handler.mjs",
        code: `// Lambda (Node.js 24) with LoggingConfig: { LogFormat: "JSON", ApplicationLogLevel: "INFO" }
export const handler = async (event, context) => {
  const started = Date.now();
  // Emitted as {"timestamp":"...","level":"INFO","requestId":"...","message":{...}}
  console.info({ msg: "order received", orderId: event.orderId });
  try {
    // ... business logic ...
    return { statusCode: 201 };
  } catch (err) {
    console.error({ msg: "order failed", orderId: event.orderId, error: err.message });
    throw err;
  } finally {
    console.info({ msg: "done", durationMs: Date.now() - started });
  }
};`,
      },
    },
  ],

  syntax: {
    body: "Common CloudWatch operations with the AWS CLI (non-runnable; outputs abbreviated):",
    code: {
      language: "bash",
      code: `# Publish a custom metric datapoint
aws cloudwatch put-metric-data --namespace Shop/Checkout \\
  --metric-name OrdersPlaced --dimensions Service=checkout --value 1 --unit Count

# Alarm: 3 of the last 5 one-minute p99 latency datapoints above 800 ms
aws cloudwatch put-metric-alarm --alarm-name checkout-p99-high \\
  --namespace AWS/ApplicationELB --metric-name TargetResponseTime \\
  --dimensions Name=LoadBalancer,Value=app/shop-alb/50dc6c495c0c9188 \\
  --extended-statistic p99 --period 60 --evaluation-periods 5 --datapoints-to-alarm 3 \\
  --threshold 0.8 --comparison-operator GreaterThanThreshold \\
  --treat-missing-data notBreaching \\
  --alarm-actions arn:aws:sns:eu-west-1:111122223333:oncall

# Keep Lambda logs for 30 days
aws logs put-retention-policy --log-group-name /aws/lambda/checkout --retention-in-days 30

# Turn ERROR log lines into a metric
aws logs put-metric-filter --log-group-name /aws/lambda/checkout \\
  --filter-name errors --filter-pattern '{ $.level = "ERROR" }' \\
  --metric-transformations metricName=CheckoutErrors,metricNamespace=Shop/Checkout,metricValue=1,defaultValue=0

# Run a Logs Insights query (returns a queryId; fetch results with get-query-results)
aws logs start-query --log-group-names /aws/lambda/checkout \\
  --start-time 1767225600 --end-time 1767229200 \\
  --query-string 'filter level = "ERROR" | stats count(*) by bin(5m)'`,
    },
  },

  examples: [
    {
      id: "statistics-vs-percentiles",
      title: "Why p99 beats Average for latency",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// One minute of request latencies (ms) on an API
const latencies = [];
for (let i = 0; i < 97; i++) latencies.push(80 + (i % 10) * 4); // healthy requests 80-116 ms
latencies.push(2400, 2600, 3100);                             // three very slow requests

function statistics(values) {
  const sorted = [...values].sort((a, b) => a - b);
  // Nearest-rank percentile
  const pct = (p) => sorted[Math.ceil((p / 100) * sorted.length) - 1];
  const sum = values.reduce((a, b) => a + b, 0);
  return {
    SampleCount: values.length,
    Sum: sum,
    Average: Math.round(sum / values.length),
    Minimum: sorted[0],
    Maximum: sorted[sorted.length - 1],
    p50: pct(50),
    p99: pct(99),
  };
}

console.log(statistics(latencies));`,
      expectedOutput: `{ SampleCount: 100, Sum: 17564, Average: 176, Minimum: 80, Maximum: 3100, p50: 96, p99: 2600 }`,
      explanation: "The average (176 ms) looks fine and the median is fast, but p99 shows that 1 in 100 users waits over 2.5 seconds. CloudWatch computes the same statistics per period; alarm on p99 (or p90) for user-facing latency and on Sum or SampleCount for counts.",
    },
    {
      id: "alarm-m-of-n",
      title: "Simulating alarm evaluation: M out of N with missing data",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Error count per minute; null = no datapoint published that minute
const errors = [0, 2, 9, 12, 11, 3, 0, 0, null, null, null];

function evaluate(series, { threshold, n, m, treatMissing }) {
  const states = [];
  for (let i = n - 1; i < series.length; i++) {
    const window = series.slice(i - n + 1, i + 1);
    let breaching = 0;
    let present = 0;
    for (const v of window) {
      if (v === null) {
        if (treatMissing === "breaching") breaching++;
        if (treatMissing === "breaching" || treatMissing === "notBreaching") present++;
      } else {
        present++;
        if (v > threshold) breaching++;
      }
    }
    if (breaching >= m) states.push("ALARM");
    else if (present === 0) states.push("INSUFFICIENT_DATA");
    else states.push("OK");
  }
  return states.join(" ");
}

const cfg = { threshold: 5, n: 5, m: 3 };
console.log("notBreaching:", evaluate(errors, { ...cfg, treatMissing: "notBreaching" }));
console.log("breaching:   ", evaluate(errors, { ...cfg, treatMissing: "breaching" }));`,
      expectedOutput: `notBreaching: ALARM ALARM ALARM OK OK OK OK
breaching:    ALARM ALARM ALARM OK OK OK ALARM`,
      explanation: "Each output column is one evaluation of the last 5 minutes. With 3-of-5, the alarm fires once three minutes breach and recovers when fewer than three remain in the window. Treating gaps as breaching makes the alarm fire again at the end, when the service simply stopped publishing: right for a heartbeat metric, wrong for an error count that is only emitted when errors occur. (This is a simplified model: real CloudWatch with `missing` looks back further for enough datapoints.)",
    },
    {
      id: "emf-builder",
      title: "Emitting custom metrics with Embedded Metric Format",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function emf(namespace, dimensions, metrics, properties, timestamp) {
  return JSON.stringify({
    _aws: {
      Timestamp: timestamp,
      CloudWatchMetrics: [{
        Namespace: namespace,
        Dimensions: [Object.keys(dimensions)],
        Metrics: Object.entries(metrics).map(([Name, { unit }]) => ({ Name, Unit: unit })),
      }],
    },
    ...dimensions,
    ...Object.fromEntries(Object.entries(metrics).map(([k, { value }]) => [k, value])),
    ...properties, // high-cardinality fields: searchable in logs, NOT metric dimensions
  });
}

const line = emf(
  "Shop/Checkout",
  { Service: "checkout", Operation: "PlaceOrder" },
  { Latency: { value: 182, unit: "Milliseconds" } },
  { orderId: "o-81723" },
  1767225600000,
);
console.log(line); // in Lambda, writing this line to stdout is all you need
const parsed = JSON.parse(line);
console.log(parsed._aws.CloudWatchMetrics[0].Dimensions, parsed.Latency);`,
      expectedOutput: `{"_aws":{"Timestamp":1767225600000,"CloudWatchMetrics":[{"Namespace":"Shop/Checkout","Dimensions":[["Service","Operation"]],"Metrics":[{"Name":"Latency","Unit":"Milliseconds"}]}]},"Service":"checkout","Operation":"PlaceOrder","Latency":182,"orderId":"o-81723"}
[ [ 'Service', 'Operation' ] ] 182`,
      explanation: "CloudWatch Logs recognises the `_aws` block and creates a `Latency` datapoint in `Shop/Checkout` with dimensions Service and Operation. The `orderId` stays in the log event only, so it costs nothing as a metric but can still be found with Logs Insights. Libraries such as `aws-embedded-metrics` and Powertools for AWS Lambda (TypeScript) Metrics produce this format for you.",
    },
    {
      id: "insights-stats",
      title: "Real-world: what a Logs Insights stats query computes",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Structured JSON log events from an API (already parsed)
const events = [
  { t: "10:00:12", route: "/orders", status: 201, durationMs: 140 },
  { t: "10:01:40", route: "/orders", status: 500, durationMs: 2900 },
  { t: "10:02:05", route: "/cart", status: 200, durationMs: 35 },
  { t: "10:04:59", route: "/orders", status: 503, durationMs: 3000 },
  { t: "10:06:30", route: "/cart", status: 502, durationMs: 1200 },
  { t: "10:07:01", route: "/orders", status: 500, durationMs: 2500 },
];

// filter status >= 500 | stats count(*) as errors, max(durationMs) as worst by route, bin(5m)
function bin5m(t) {
  const [h, m] = t.split(":").map(Number);
  const start = m - (m % 5);
  return h + ":" + String(start).padStart(2, "0");
}

const groups = new Map();
for (const e of events.filter((e) => e.status >= 500)) {
  const key = e.route + " @ " + bin5m(e.t);
  const g = groups.get(key) || { errors: 0, worst: 0 };
  g.errors++;
  g.worst = Math.max(g.worst, e.durationMs);
  groups.set(key, g);
}
const rows = [...groups].sort((a, b) => b[1].errors - a[1].errors);
for (const [key, g] of rows) console.log(key, g);`,
      expectedOutput: `/orders @ 10:00 { errors: 2, worst: 3000 }
/cart @ 10:05 { errors: 1, worst: 1200 }
/orders @ 10:05 { errors: 1, worst: 2500 }`,
      explanation: "Logs Insights runs this filter → group → aggregate pipeline over every event in the selected log groups and time range, in parallel. Because you pay per GB scanned, the time range and the log group selection are the main cost controls. The `bin(5m)` buckets are the same idea as metric periods.",
    },
  ],

  visualization: {
    id: "aws-architecture",
    caption: "Every box in the architecture publishes CloudWatch metrics (ALB request counts and latency, EC2 CPU, Lambda duration and errors, RDS connections). Pick one request path and list which metric would first show a problem at each hop: that list is your dashboard.",
  },

  internals: `### How metrics are stored and aggregated

When a datapoint arrives (from a service, \`PutMetricData\` or EMF extraction), CloudWatch stores it against the unique identity *namespace + metric name + dimensions*. Raw values are kept as **statistic sets** and value distributions, which is how percentiles can be computed per period without keeping every raw value forever. As data ages it is **rolled up** to coarser periods (1 minute → 5 minutes → 1 hour), which is why you cannot query 1-second data from last week.

### How alarms evaluate

An alarm is evaluated on a fixed schedule (each period, for standard alarms). The service queries the last *N* periods of the metric, applies the missing-data policy, counts breaching datapoints and, if the state changes, records a state-change history entry and runs the actions for the new state. Because AWS services may publish metrics a little late, alarms evaluate slightly after the period ends; very short periods with \`breaching\` missing-data treatment can therefore flap.

### How logs flow

Agents and runtimes batch log events and call \`PutLogEvents\`; Lambda's platform does this for you from stdout/stderr. CloudWatch Logs indexes events by log group, stream and time. Metric filters and EMF extraction run on ingestion, so they only affect events written *after* the filter is created. Subscription filters push batches of (compressed) events to their destination as they arrive.

> [!NOTE]
> Cost drivers: custom metric count (each dimension combination), API calls such as \`GetMetricData\`, alarms (high-resolution and anomaly alarms cost more), log **ingestion** per GB, log storage per GB-month, and Logs Insights per GB scanned. Ingestion usually dominates, which is why log levels and retention matter.`,

  mistakes: [
    {
      title: "Alarming on Average latency",
      explanation: "An average hides the slow tail that users notice. A service can have a 120 ms average while 2% of requests time out. Alarm on p99 or p90 with an `ExtendedStatistic`, and keep the average on dashboards only for context.",
      wrong: { language: "bash", code: `aws cloudwatch put-metric-alarm --alarm-name api-latency --statistic Average --threshold 0.5 ...` },
      right: { language: "bash", code: `aws cloudwatch put-metric-alarm --alarm-name api-latency --extended-statistic p99 --threshold 0.8 \\\n  --evaluation-periods 5 --datapoints-to-alarm 3 ...` },
    },
    {
      title: "High-cardinality dimensions",
      explanation: "Every unique dimension combination is a separate custom metric with its own monthly charge. Using `UserId` or `RequestId` as a dimension can create millions of metrics. Keep dimensions to a handful of values each and put identifiers in the log body (EMF properties).",
      wrong: { language: "json", code: `"Dimensions": [["Service", "UserId"]]` },
      right: { language: "json", code: `"Dimensions": [["Service", "Operation"]],\n"userId": "u-123"` },
    },
    {
      title: "Leaving log retention at 'Never expire'",
      explanation: "New log groups keep data forever by default. Debug logs from busy services accumulate into terabytes of storage charges. Set retention on every log group, ideally enforced by infrastructure as code or an automated rule.",
    },
    {
      title: "Error-count alarms with the wrong missing-data policy",
      explanation: "Many error metrics are only published when an error happens. With the default `missing` treatment, a healthy service shows `INSUFFICIENT_DATA` and an alarm may stay stuck in `ALARM` after errors stop. Use `notBreaching` for sparse error counts and `breaching` only for heartbeats.",
    },
    {
      title: "Paging on every symptom",
      explanation: "Ten alarms on the same incident (5xx, latency, queue depth, CPU) wake on-call ten times and train people to ignore pages. Page on customer-facing symptoms via a composite alarm; route lower-level alarms to a ticket or chat channel.",
    },
  ],

  bestPractices: [
    "Build each service dashboard around the golden signals: traffic, errors, latency percentiles and saturation.",
    "Alarm on symptoms users feel (error rate, p99 latency, queue age), use M-out-of-N to filter spikes, and combine them with composite alarms before paging.",
    "Choose `TreatMissingData` deliberately: `notBreaching` for sparse error counts, `breaching` for heartbeats.",
    "Emit custom metrics with EMF from Lambda and containers instead of synchronous `PutMetricData` calls; keep dimensions low-cardinality.",
    "Log structured JSON with a correlation ID, set retention on every log group, and use Infrequent Access log class for rarely queried logs.",
    "Install the CloudWatch agent on EC2 for memory and disk metrics; enable detailed monitoring where Auto Scaling needs fast signals.",
    "Define alarms, dashboards, metric filters and retention in infrastructure as code alongside the service.",
  ],

  interview: [
    {
      question: "Explain EvaluationPeriods, DatapointsToAlarm and TreatMissingData on a CloudWatch alarm.",
      answer: "EvaluationPeriods (N) is how many recent periods the alarm looks at; DatapointsToAlarm (M) is how many of those must breach to go to ALARM, so 3-of-5 tolerates isolated spikes. TreatMissingData defines what a gap means: `missing` (default) ignores it and may lead to INSUFFICIENT_DATA, `notBreaching` treats it as good (sparse error counts), `breaching` as bad (heartbeats), and `ignore` keeps the current state.",
      level: "intermediate",
    },
    {
      question: "Why are there no memory metrics for EC2 in CloudWatch by default?",
      answer: "EC2 metrics come from the hypervisor (Nitro), which sees CPU, network and disk I/O but not how the guest OS uses its memory or file systems. To get memory and disk-space utilisation you install the CloudWatch agent inside the instance, which publishes them as custom metrics (namespace `CWAgent` by default).",
      level: "beginner",
    },
    {
      question: "How would you publish per-request business metrics from a Lambda function handling 2,000 requests per second?",
      answer: "Use the Embedded Metric Format: write one structured JSON log line per request (or per batch) containing the `_aws` metadata, with a few low-cardinality dimensions such as Service and Operation. CloudWatch Logs extracts the metrics asynchronously, so there is no extra API call or latency on the request path, and the full event remains queryable in Logs Insights. Synchronous `PutMetricData` per request would add latency, API cost and throttling risk.",
      level: "advanced",
    },
    {
      question: "You need all application logs from 40 accounts in a central security account in near real time. How?",
      answer: "Create subscription filters (or an account-level subscription filter policy) on the source log groups that send events to a cross-account destination, typically Amazon Data Firehose or Kinesis Data Streams in the central account, delivering into S3 or OpenSearch. Alternatively, use CloudWatch cross-account observability for viewing, but that does not copy data. Combine with organization-level CloudTrail for API audit.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "alarm-evaluator",
      title: "Implement M-out-of-N alarm evaluation",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `alarmStates(values, { threshold, evaluationPeriods, datapointsToAlarm, treatMissing })`. `values` is an array of numbers or `null` (missing). For each index `i` from `evaluationPeriods - 1` to the end, look at the window of the last `evaluationPeriods` values. A value **breaches** if it is greater than `threshold`. A `null` counts as breaching when `treatMissing` is `\"breaching\"`, as a non-breaching present datapoint when it is `\"notBreaching\"`, and is skipped otherwise (`\"missing\"`). Return an array of states: `\"ALARM\"` if breaches ≥ `datapointsToAlarm`, else `\"INSUFFICIENT_DATA\"` if the window has no present datapoints, else `\"OK\"`.",
      requirements: ["Slide a window of evaluationPeriods values", "Greater-than comparison with the threshold", "Apply the three missing-data policies", "Return one state per full window"],
      input: `alarmStates([1, 9, 9, 1], { threshold: 5, evaluationPeriods: 3, datapointsToAlarm: 2, treatMissing: "missing" })`,
      expectedOutput: `[ 'ALARM', 'ALARM' ]`,
      starter: `function alarmStates(values, { threshold, evaluationPeriods, datapointsToAlarm, treatMissing }) {
  // Only checks the latest value: not M out of N yet
  return values.slice(evaluationPeriods - 1).map((v) => (v > threshold ? "ALARM" : "OK"));
}
`,
      hints: [
        "Use `values.slice(i - evaluationPeriods + 1, i + 1)` to get each window.",
        "Count two things per window: breaching datapoints and present datapoints.",
        "A null is 'present' for both `breaching` and `notBreaching`, but only breaches for `breaching`.",
      ],
      tests: [
        { description: "2 of 3 breaching", call: `alarmStates([1, 9, 9, 1], { threshold: 5, evaluationPeriods: 3, datapointsToAlarm: 2, treatMissing: "missing" })`, expected: ["ALARM", "ALARM"] },
        { description: "single spike is filtered", call: `alarmStates([1, 9, 1, 1], { threshold: 5, evaluationPeriods: 3, datapointsToAlarm: 2, treatMissing: "missing" })`, expected: ["OK", "OK"] },
        { description: "all missing is insufficient data", call: `alarmStates([null, null, null], { threshold: 5, evaluationPeriods: 3, datapointsToAlarm: 2, treatMissing: "missing" })`, expected: ["INSUFFICIENT_DATA"] },
        { description: "missing as breaching (heartbeat)", call: `alarmStates([1, null, null, 1], { threshold: 5, evaluationPeriods: 3, datapointsToAlarm: 2, treatMissing: "breaching" })`, expected: ["ALARM", "ALARM"] },
        { description: "missing as notBreaching", call: `alarmStates([null, null, null, 9], { threshold: 5, evaluationPeriods: 2, datapointsToAlarm: 1, treatMissing: "notBreaching" })`, expected: ["OK", "OK", "ALARM"], hidden: true },
        { description: "threshold is exclusive", call: `alarmStates([5, 5, 5], { threshold: 5, evaluationPeriods: 3, datapointsToAlarm: 1, treatMissing: "missing" })`, expected: ["OK"], hidden: true },
      ],
      solution: `function alarmStates(values, { threshold, evaluationPeriods, datapointsToAlarm, treatMissing }) {
  const states = [];
  for (let i = evaluationPeriods - 1; i < values.length; i++) {
    const window = values.slice(i - evaluationPeriods + 1, i + 1);
    let breaching = 0;
    let present = 0;
    for (const v of window) {
      if (v === null) {
        if (treatMissing === "breaching") { breaching++; present++; }
        else if (treatMissing === "notBreaching") present++;
      } else {
        present++;
        if (v > threshold) breaching++;
      }
    }
    if (breaching >= datapointsToAlarm) states.push("ALARM");
    else if (present === 0) states.push("INSUFFICIENT_DATA");
    else states.push("OK");
  }
  return states;
}`,
      explanation: "This is the core of CloudWatch alarm evaluation: a sliding window of N periods, a count of breaching datapoints compared with M, and a policy that decides what a gap means. Real CloudWatch also looks further back for datapoints when treatment is `missing`, but the M-of-N behaviour is the same.",
    },
    {
      kind: "code",
      id: "nearest-rank-percentile",
      title: "Compute a percentile statistic",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `percentile(values, p)` using the **nearest-rank** method: sort ascending, then return the value at 1-based rank `ceil(p / 100 × count)`. Return `null` for an empty array. Do not mutate the input array.",
      requirements: ["Numeric ascending sort", "Nearest-rank index", "Empty input returns null", "Input array is not mutated"],
      input: `percentile([5, 1, 3, 2, 4], 50)`,
      expectedOutput: `3`,
      starter: `function percentile(values, p) {
  const sorted = values.sort();
  return sorted[Math.floor((p / 100) * sorted.length)];
}
`,
      hints: [
        "`sort()` without a comparator sorts as strings: `[10, 9].sort()` gives `[10, 9]`.",
        "Copy with `[...values]`, sort with `(a, b) => a - b`, then index with `Math.ceil(p / 100 * n) - 1`.",
      ],
      tests: [
        { description: "median of 5", call: `percentile([5, 1, 3, 2, 4], 50)`, expected: 3 },
        { description: "p99 of 100 values is the 99th", call: `percentile(Array.from({ length: 100 }, (_, i) => i + 1), 99)`, expected: 99 },
        { description: "numeric sort", call: `percentile([100, 9, 20], 100)`, expected: 100 },
        { description: "empty", call: `percentile([], 90)`, expected: null },
        { description: "does not mutate", call: `(() => { const a = [3, 1, 2]; percentile(a, 50); return a; })()`, expected: [3, 1, 2], hidden: true },
      ],
      solution: `function percentile(values, p) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.max(1, Math.ceil((p / 100) * sorted.length));
  return sorted[rank - 1];
}`,
      explanation: "Percentiles need the full distribution of values in a period, which is why CloudWatch stores value distributions and why you cannot correctly average p99s from several instances; you must compute the percentile over the combined data.",
    },
    {
      kind: "self-check",
      id: "checkout-observability",
      title: "Design alarms and queries for a checkout service",
      difficulty: "hard",
      language: "bash",
      prompt: "A checkout API runs on Lambda behind API Gateway and writes JSON logs (`level`, `route`, `status`, `durationMs`, `orderId`). Write: (1) a metric filter that counts `ERROR` log lines; (2) an alarm on that metric that fires when 3 of the last 5 minutes have more than 5 errors, treating missing data correctly; (3) an alarm on API Gateway p99 `Latency` above 1,000 ms; (4) a composite alarm that pages only when both are in ALARM; (5) a Logs Insights query listing the 10 slowest failed orders in the last hour; (6) a 30-day retention policy.",
      requirements: ["Metric filter with JSON pattern", "Error alarm with M-of-N and notBreaching", "p99 latency alarm", "Composite alarm with AND rule and SNS action", "Logs Insights query with filter, sort and limit", "Retention policy"],
      hints: [
        "Metric filter JSON patterns look like `{ $.level = \"ERROR\" }`.",
        "Composite alarms use `--alarm-rule 'ALARM(\"a\") AND ALARM(\"b\")'`; only the composite needs the paging action.",
      ],
      checklist: [
        "Metric filter uses `{ $.level = \"ERROR\" }` with metricValue 1 and defaultValue 0",
        "Error alarm uses Sum, period 60, evaluation-periods 5, datapoints-to-alarm 3, threshold 5, GreaterThanThreshold",
        "Error alarm sets treat-missing-data notBreaching",
        "Latency alarm uses extended-statistic p99 on AWS/ApiGateway Latency with threshold 1000",
        "Composite alarm rule combines both alarms with AND and has the SNS paging topic as its action",
        "Query filters `level = \"ERROR\"`, sorts by durationMs desc and limits to 10",
        "Retention set to 30 days on /aws/lambda/checkout",
      ],
      solution: `aws logs put-metric-filter --log-group-name /aws/lambda/checkout --filter-name errors \\
  --filter-pattern '{ $.level = "ERROR" }' \\
  --metric-transformations metricName=CheckoutErrors,metricNamespace=Shop/Checkout,metricValue=1,defaultValue=0

aws cloudwatch put-metric-alarm --alarm-name checkout-errors --namespace Shop/Checkout \\
  --metric-name CheckoutErrors --statistic Sum --period 60 --evaluation-periods 5 \\
  --datapoints-to-alarm 3 --threshold 5 --comparison-operator GreaterThanThreshold \\
  --treat-missing-data notBreaching

aws cloudwatch put-metric-alarm --alarm-name checkout-p99 --namespace AWS/ApiGateway \\
  --metric-name Latency --dimensions Name=ApiName,Value=checkout-api --extended-statistic p99 \\
  --period 60 --evaluation-periods 5 --datapoints-to-alarm 3 --threshold 1000 \\
  --comparison-operator GreaterThanThreshold --treat-missing-data notBreaching

aws cloudwatch put-composite-alarm --alarm-name checkout-degraded \\
  --alarm-rule 'ALARM("checkout-errors") AND ALARM("checkout-p99")' \\
  --alarm-actions arn:aws:sns:eu-west-1:111122223333:oncall-page

# Logs Insights (last 1 hour)
# fields @timestamp, orderId, route, durationMs
# | filter level = "ERROR"
# | sort durationMs desc
# | limit 10

aws logs put-retention-policy --log-group-name /aws/lambda/checkout --retention-in-days 30`,
      explanation: "The metric filter turns log content into an alarmable metric; M-of-N with notBreaching avoids flapping on sparse errors; the composite alarm pages only for a real customer-facing incident while the component alarms can still notify a chat channel; retention keeps the bill under control.",
    },
  ],

  quiz: [
    {
      id: "q-ec2-memory",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "EC2 publishes memory utilisation to CloudWatch automatically for every instance.",
      answer: false,
      explanation: "The hypervisor cannot see guest memory usage. Install the CloudWatch agent to publish memory and disk-space metrics.",
    },
    {
      id: "q-m-of-n",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "An alarm has threshold > 100, EvaluationPeriods 4, DatapointsToAlarm 2. The last four datapoints are `[150, 80, 90, 120]`. What is the state?",
      options: ["OK", "ALARM", "INSUFFICIENT_DATA", "It depends on TreatMissingData"],
      answer: 1,
      optionNotes: ["Two of four datapoints breach, which meets M = 2.", null, "All four datapoints are present.", "No datapoints are missing, so the policy does not matter."],
      explanation: "150 and 120 breach: 2 of 4 ≥ DatapointsToAlarm 2, so the alarm is in ALARM. They do not need to be consecutive.",
    },
    {
      id: "q-missing-heartbeat",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A batch job publishes a `Heartbeat` metric every minute while it is alive. You want to be alerted if it stops publishing. Which TreatMissingData value fits?",
      options: ["missing", "notBreaching", "breaching", "ignore"],
      answer: 2,
      explanation: "When the job dies, datapoints stop arriving. Treating gaps as breaching turns the silence itself into the alarm signal.",
    },
    {
      id: "q-emf",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about the Embedded Metric Format are true? (Select all that apply)",
      options: ["Metrics are extracted asynchronously from log events written to CloudWatch Logs", "It requires a synchronous PutMetricData call per request", "Properties not listed as dimensions or metrics remain searchable in the log event", "Every property in the JSON becomes a metric dimension"],
      answers: [0, 2],
      explanation: "EMF is just a structured log line; CloudWatch extracts the declared metrics. Only the declared dimension sets become dimensions; other fields stay in the log.",
    },
    {
      id: "q-subscription",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You need every log event from a log group streamed in near real time to a central account's Firehose stream for a SIEM. What do you configure?",
      options: ["A metric filter", "A subscription filter", "A Logs Insights scheduled query", "A longer retention period"],
      answer: 1,
      explanation: "Subscription filters stream matching log events to Lambda, Kinesis Data Streams, Firehose or OpenSearch, including cross-account destinations.",
    },
    {
      id: "q-insights-cmd",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Complete the Logs Insights query to count errors per 5-minute bucket: `filter level = \"ERROR\" | stats count(*) by ____(5m)`",
      accepted: ["bin"],
      explanation: "`bin(5m)` groups events into 5-minute time buckets, similar to a metric period.",
    },
    {
      id: "q-default-retention",
      format: "boolean",
      category: "bug",
      difficulty: "easy",
      prompt: "A newly created CloudWatch Logs log group deletes events after 30 days by default.",
      answer: false,
      explanation: "The default retention is *never expire*. You must set retention explicitly to control cost.",
    },
  ],

  recap: [
    "Metrics are identified by namespace, name and dimensions; every unique dimension combination is a separate metric.",
    "Use percentiles (p90, p99) for latency; data rolls up from 1-second/1-minute resolution to 5-minute and 1-hour over 15 months.",
    "Alarms use M out of N datapoints, an explicit missing-data policy, composite rules and anomaly detection to page only on real problems.",
    "EMF publishes custom metrics from structured logs without API calls; keep dimensions low-cardinality.",
    "Log groups need explicit retention; Logs Insights queries them, metric filters create metrics from them, subscription filters stream them elsewhere.",
    "Dashboards should show the golden signals for each service and be defined as code.",
  ],

  flashcards: [
    { id: "fc-dimension", kind: "definition", front: "What is a CloudWatch dimension?", back: "A name/value pair that is part of a metric's identity, e.g. `FunctionName=checkout`. Each unique combination of dimensions is a separate metric." },
    { id: "fc-m-of-n", kind: "concept", front: "DatapointsToAlarm vs EvaluationPeriods", back: "EvaluationPeriods (N) is the window size; DatapointsToAlarm (M) is how many datapoints in that window must breach to enter ALARM." },
    { id: "fc-missing", kind: "concept", front: "Four TreatMissingData options", back: "`missing` (default), `notBreaching` (gaps are good), `breaching` (gaps are bad: heartbeats), `ignore` (keep current state)." },
    { id: "fc-emf", kind: "definition", front: "Embedded Metric Format", back: "A JSON log line with an `_aws.CloudWatchMetrics` block; CloudWatch Logs extracts metrics from it asynchronously." },
    { id: "fc-retention", kind: "mistake", front: "Default retention of a new log group?", back: "Never expire. Always set a retention policy." },
    { id: "fc-mem", kind: "interview", front: "How do you get EC2 memory metrics?", back: "Install the CloudWatch agent in the instance; the hypervisor cannot see guest memory." },
  ],

  references: [
    { label: "Amazon CloudWatch User Guide", url: "https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/WhatIsCloudWatch.html" },
    { label: "Using Amazon CloudWatch alarms", url: "https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/AlarmThatSendsEmail.html" },
    { label: "Embedded metric format specification", url: "https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Embedded_Metric_Format_Specification.html" },
    { label: "CloudWatch Logs Insights query syntax", url: "https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/CWL_QuerySyntax.html" },
    { label: "Real-time processing of log data with subscriptions", url: "https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/Subscriptions.html" },
    { label: "Configuring advanced logging controls for Lambda", url: "https://docs.aws.amazon.com/lambda/latest/dg/monitoring-logs.html" },
  ],
};

export default amazonCloudWatch;
