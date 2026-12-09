import type { Lesson } from "@/types/content";

const cloudTrailAndXRay: Lesson = {
  slug: "cloudtrail-and-x-ray",
  title: "Auditing and Tracing: AWS CloudTrail and AWS X-Ray (with OpenTelemetry)",
  level: "advanced",
  minutes: 50,
  summary: "Answer 'who changed what, when and from where' with CloudTrail management and data events, trails, organization trails and log file integrity validation; follow a single request across services with X-Ray traces, sampling and trace header propagation, and see how AWS tracing is moving to OpenTelemetry.",
  objectives: [
    "Distinguish CloudTrail event history, trails, management events, data events and Insights events",
    "Design an organization-wide, tamper-evident audit trail and query it to investigate an incident",
    "Read a CloudTrail record and identify the real principal behind an assumed role",
    "Explain X-Ray traces, segments, subsegments, annotations and sampling rules",
    "Propagate trace context between services and choose between the X-Ray SDKs and OpenTelemetry (ADOT, Application Signals)",
  ],
  keyConcepts: ["Management events", "Data events", "Event history (90 days)", "Trail", "Organization trail", "Log file integrity validation", "CloudTrail Lake", "CloudTrail Insights", "Trace and segment", "Subsegment", "Annotation vs metadata", "Sampling rule", "X-Amzn-Trace-Id", "OpenTelemetry / ADOT", "Application Signals"],

  what: `Two services answer two different "what happened?" questions:

- **AWS CloudTrail** records **API activity** in your account: every console click, CLI command, SDK call and action by an AWS service on your behalf becomes an event with *who* (the identity), *what* (the API, e.g. \`DeleteBucket\`), *when*, *from where* (source IP, user agent) and *with what result*. It is the audit log of the **control plane** and, optionally, of data access.
- **AWS X-Ray** records **distributed traces** of your application: one trace follows a single request as it passes through API Gateway, Lambda, containers, DynamoDB and HTTP calls, showing the time spent in each hop and where errors happened.

CloudWatch (previous lesson) tells you *that* something is wrong; CloudTrail tells you *who changed something*; tracing tells you *where in the request path* the time or error is.`,

  why: `Two of the most common production questions have nothing to do with CPU graphs:

- **"Who opened port 22 to the internet / deleted that table / disabled MFA?"** Security incidents, compliance audits (PCI DSS, SOC 2, ISO 27001) and plain operational mistakes all require a trustworthy, complete record of API calls. Without CloudTrail stored somewhere tamper-evident, you cannot prove what happened.
- **"Why is checkout slow?"** In a microservice or serverless architecture one user request may touch ten components. Per-service metrics show each is "a bit slow"; only a trace shows that 1.8 s of a 2 s request is spent waiting on one downstream call that is executed sequentially in a loop.

Both are also required by the AWS Well-Architected Framework's security and operational excellence pillars.`,

  how: `### CloudTrail

CloudTrail is **on by default**: **Event history** shows the last **90 days of management events** per Region, free, viewable in the console or via \`lookup-events\`. For anything beyond that you create a **trail**, which continuously delivers events as gzipped JSON files to an **S3 bucket** (typically within about 5 minutes of the API call), and optionally to **CloudWatch Logs** for metric filters and alarms. A trail can apply to all Regions and, created from the management account (or a delegated administrator), to **every account in an AWS Organization**.

Event types:

- **Management events** (control plane): \`CreateBucket\`, \`RunInstances\`, \`AttachRolePolicy\`, \`ConsoleLogin\`. Logged by default; the first copy in a trail is free.
- **Data events** (data plane): S3 \`GetObject\`/\`PutObject\`, Lambda \`Invoke\`, DynamoDB item operations and more. High volume, **not logged unless you enable them**, charged per event. Use advanced event selectors to limit them to sensitive buckets or tables.
- **Insights events**: CloudTrail learns the normal rate of write API calls and error rates and records an event when activity is unusual.

### X-Ray

When a request enters a traced service, it gets a **trace ID** and the service records a **segment** (its name, start/end time, HTTP status, errors). Work inside the service, such as a DynamoDB query or an outgoing HTTP call, is a **subsegment**. Trace context travels to downstream services in the \`X-Amzn-Trace-Id\` HTTP header, so all segments share the same trace ID. Segments are sent (by the SDK through the X-Ray daemon, or today usually by an OpenTelemetry collector) to the X-Ray API, which assembles them into traces and a **trace map** (formerly service map). **Sampling rules** decide which requests are recorded, to control overhead and cost.`,

  subtopics: [
    {
      title: "Anatomy of a CloudTrail event and finding the real person",
      body: `Every record contains \`eventTime\`, \`eventSource\` (\`iam.amazonaws.com\`), \`eventName\`, \`awsRegion\`, \`sourceIPAddress\`, \`userAgent\`, \`requestParameters\`, \`responseElements\`, optional \`errorCode\`/\`errorMessage\`, and the all-important **\`userIdentity\`**.

For human access through IAM Identity Center or federation, the identity is usually an **assumed role**: the ARN looks like \`arn:aws:sts::111122223333:assumed-role/AdminAccess/alice@example.com\`. The part after the role name is the **role session name**; \`sessionContext.sessionIssuer\` names the role. To follow a chain of role assumptions back to the original person, look for the earlier \`AssumeRole\`/\`AssumeRoleWithSAML\` event, or require a **source identity** (\`sts:SourceIdentity\`), which is carried through every subsequent role assumption and logged in each event.

A failed call is still logged with an \`errorCode\` such as \`AccessDenied\`, which makes CloudTrail the best tool for debugging IAM permissions and for detecting someone probing your account.`,
      code: {
        language: "json",
        filename: "cloudtrail-event.json",
        code: `{
  "eventVersion": "1.11",
  "eventTime": "2026-11-03T09:12:44Z",
  "eventSource": "ec2.amazonaws.com",
  "eventName": "AuthorizeSecurityGroupIngress",
  "awsRegion": "eu-west-1",
  "sourceIPAddress": "203.0.113.24",
  "userAgent": "aws-cli/2.27.0 md/command#ec2.authorize-security-group-ingress",
  "userIdentity": {
    "type": "AssumedRole",
    "arn": "arn:aws:sts::111122223333:assumed-role/DevOps/alice",
    "accountId": "111122223333",
    "sessionContext": {
      "sessionIssuer": { "type": "Role", "arn": "arn:aws:iam::111122223333:role/DevOps", "userName": "DevOps" },
      "attributes": { "mfaAuthenticated": "true", "creationDate": "2026-11-03T08:55:10Z" }
    }
  },
  "requestParameters": {
    "groupId": "sg-0a1b2c3d4e5f",
    "ipPermissions": { "items": [{ "ipProtocol": "tcp", "fromPort": 22, "toPort": 22,
      "ipRanges": { "items": [{ "cidrIp": "0.0.0.0/0" }] } }] }
  },
  "responseElements": { "_return": true },
  "readOnly": false,
  "eventType": "AwsApiCall",
  "recipientAccountId": "111122223333"
}`,
      },
    },
    {
      title: "Organization trails, protected storage and log file integrity validation",
      body: `The production pattern is one **organization trail**, multi-Region, delivering to an S3 bucket in a dedicated **log archive account** that application teams cannot administer. Harden that bucket: Block Public Access, SSE-KMS with a dedicated key, a bucket policy allowing only the CloudTrail service principal to write (with an \`aws:SourceArn\` condition), versioning and **S3 Object Lock** for retention, and lifecycle rules to move old logs to Glacier classes. Use an SCP to deny \`cloudtrail:StopLogging\` and \`cloudtrail:DeleteTrail\` in member accounts.

**Log file integrity validation** makes tampering detectable. Every hour CloudTrail writes a **digest file** containing the SHA-256 hash of each log file delivered in that hour, and signs the digest with a private key (SHA-256 with RSA). Each digest also contains the signature of the previous digest, forming a chain. \`aws cloudtrail validate-logs\` verifies the chain and hashes and reports any log file that was modified, deleted or added.`,
    },
    {
      title: "Querying the audit trail: Event history, Athena, CloudTrail Lake and alarms",
      body: `For a quick look at the last 90 days of management events in one Region, use **Event history** (filter by user name, event name or resource). For longer periods or data events, query the trail's S3 files with **Amazon Athena** (CloudTrail can generate the table definition), or use **CloudTrail Lake**, a managed store where events are kept in *event data stores* with configurable long retention and queried with SQL, including events from multiple accounts and Regions. Check the current CloudTrail Lake pricing and availability in the AWS documentation before standardising on it; the Athena-on-S3 approach works with any trail.

For real-time detection, send the trail to CloudWatch Logs and create metric filters and alarms for high-risk events (root login, IAM policy changes, security group changes, \`StopLogging\`), or use Amazon EventBridge rules on CloudTrail events and Amazon GuardDuty, which analyses CloudTrail for threats.`,
      code: {
        language: "sql",
        filename: "athena-who-opened-ssh.sql",
        code: `-- Athena over the CloudTrail table: who opened port 22 in November?
SELECT eventtime, useridentity.arn, sourceipaddress, requestparameters
FROM cloudtrail_logs
WHERE eventname = 'AuthorizeSecurityGroupIngress'
  AND errorcode IS NULL
  AND requestparameters LIKE '%"fromPort":22%'
  AND eventtime BETWEEN '2026-11-01T00:00:00Z' AND '2026-11-30T23:59:59Z'
ORDER BY eventtime;`,
      },
    },
    {
      title: "X-Ray traces, segments, subsegments, annotations and the trace map",
      body: `A **trace ID** looks like \`1-67891233-abcdef012345678912345678\`: version \`1\`, the start time as 8 hex digits of epoch seconds, and 96 random bits. Each service adds a **segment**; outgoing calls become **subsegments**, which X-Ray can turn into *inferred* nodes for services that do not send their own segments (such as DynamoDB or a third-party API).

Add **annotations** (indexed key/value pairs such as \`customerTier = "gold"\`, up to 50 per trace) to search traces with filter expressions like \`annotation.customerTier = "gold" AND responsetime > 2\`. **Metadata** holds larger, non-indexed objects for debugging. The **trace map** draws nodes for each service with latency, request and error/fault rates, so you can click from a red node to its slowest traces. Traces are retained for 30 days.`,
    },
    {
      title: "Sampling rules and trace header propagation",
      body: `Tracing every request is expensive at scale, so X-Ray uses **sampling rules**. The default rule records the **first request each second** (the *reservoir*) and **5% of additional requests** (the *fixed rate*). Custom rules match on service name, host, HTTP method and URL path and are evaluated by **priority**; for example, sample 0% of \`/health\` and 50% of \`/checkout\`. The reservoir is coordinated by the X-Ray service across your fleet, so ten instances do not each take one trace per second.

The sampling decision is made once, at the edge, and travels downstream in the header so that a trace is either complete or absent:

\`X-Amzn-Trace-Id: Root=1-67891233-abcdef012345678912345678;Parent=53995c3f42cd8ad8;Sampled=1\`

Each service keeps \`Root\`, replaces \`Parent\` with its own segment ID before calling the next service, and forwards \`Sampled\`. Application Load Balancer and API Gateway add or update this header automatically. OpenTelemetry uses the W3C \`traceparent\` header instead, and X-Ray accepts W3C-format trace IDs, so both can coexist during a migration.`,
    },
    {
      title: "From X-Ray SDKs to OpenTelemetry: ADOT and CloudWatch Application Signals",
      body: `AWS now recommends **OpenTelemetry (OTel)** for new instrumentation. The **AWS X-Ray SDKs and X-Ray daemon entered maintenance mode in February 2026** (security and critical fixes only), with end of support announced for February 2027, and AWS provides migration guides to OpenTelemetry. The X-Ray *service* (trace storage, trace map, analytics in the CloudWatch console) continues; what changes is how you instrument and ship spans.

The usual building blocks:

- **AWS Distro for OpenTelemetry (ADOT):** AWS-supported OTel SDK distributions, auto-instrumentation agents and a collector; for Lambda, an ADOT layer.
- **The CloudWatch agent** or ADOT collector receiving OTLP and exporting traces to X-Ray and metrics to CloudWatch.
- **CloudWatch Application Signals:** APM built on OTel auto-instrumentation that discovers services, computes standard request, latency and error metrics, and lets you define **SLOs**; it links metrics, traces and logs per service.
- **Transaction Search:** ingests spans into CloudWatch Logs so they can be searched and analysed like logs, with the X-Ray trace views on top.

Because OTel is vendor-neutral, the same instrumentation can export to X-Ray, to an open-source backend or to a commercial APM tool without code changes.`,
      code: {
        language: "javascript",
        filename: "instrumentation.mjs",
        code: `// Node.js 24 service instrumented with OpenTelemetry (exporting OTLP to a local
// ADOT collector or CloudWatch agent, which forwards spans to AWS X-Ray).
// Load before the app: node --import ./instrumentation.mjs server.mjs
import { NodeSDK } from "@opentelemetry/sdk-node";
import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { AWSXRayIdGenerator } from "@opentelemetry/id-generator-aws-xray";
import { AWSXRayPropagator } from "@opentelemetry/propagator-aws-xray";

const sdk = new NodeSDK({
  serviceName: "checkout",
  traceExporter: new OTLPTraceExporter({ url: "http://localhost:4318/v1/traces" }),
  idGenerator: new AWSXRayIdGenerator(),      // trace IDs start with an epoch timestamp
  textMapPropagator: new AWSXRayPropagator(), // read/write X-Amzn-Trace-Id
  instrumentations: [getNodeAutoInstrumentations()], // http, express, aws-sdk, pg...
});
sdk.start();`,
      },
    },
  ],

  syntax: {
    body: "CloudTrail and X-Ray from the CLI (non-runnable; outputs abbreviated):",
    code: {
      language: "bash",
      code: `# Last 90 days of management events: who deleted a bucket?
aws cloudtrail lookup-events --region eu-west-1 \\
  --lookup-attributes AttributeKey=EventName,AttributeValue=DeleteBucket --max-results 5

# Organization-wide, multi-Region trail with integrity validation and KMS encryption
aws cloudtrail create-trail --name org-trail --s3-bucket-name acme-log-archive-cloudtrail \\
  --is-multi-region-trail --is-organization-trail --enable-log-file-validation \\
  --kms-key-id arn:aws:kms:eu-west-1:999988887777:key/1234abcd-12ab-34cd-56ef-1234567890ab \\
  --cloud-watch-logs-log-group-arn arn:aws:logs:eu-west-1:999988887777:log-group:org-trail:* \\
  --cloud-watch-logs-role-arn arn:aws:iam::999988887777:role/CloudTrailToLogs
aws cloudtrail start-logging --name org-trail

# Log S3 data events only for the sensitive bucket
aws cloudtrail put-event-selectors --trail-name org-trail --advanced-event-selectors '[{
  "Name": "PII bucket object access",
  "FieldSelectors": [
    { "Field": "eventCategory", "Equals": ["Data"] },
    { "Field": "resources.type", "Equals": ["AWS::S3::Object"] },
    { "Field": "resources.ARN", "StartsWith": ["arn:aws:s3:::acme-pii/"] }
  ]}]'

# Verify that no log file was modified or deleted
aws cloudtrail validate-logs --trail-arn arn:aws:cloudtrail:eu-west-1:999988887777:trail/org-trail \\
  --start-time 2026-11-01T00:00:00Z
# Results: 720/720 digest files valid, 8412/8412 log files valid

# X-Ray: find slow checkout traces for gold customers in the last hour
aws xray get-trace-summaries --start-time 1767225600 --end-time 1767229200 \\
  --filter-expression 'service("checkout") AND responsetime > 2 AND annotation.customerTier = "gold"'

# X-Ray sampling rule: 50% of /checkout, reservoir 2 per second
aws xray create-sampling-rule --sampling-rule '{"RuleName":"checkout","Priority":10,
  "FixedRate":0.5,"ReservoirSize":2,"ServiceName":"checkout","ServiceType":"*","Host":"*",
  "HTTPMethod":"*","URLPath":"/checkout*","ResourceARN":"*","Version":1}'`,
    },
  },

  examples: [
    {
      id: "who-opened-ssh",
      title: "Investigating 'who did this?' from CloudTrail records",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const events = [
  { eventTime: "2026-11-03T09:12:44Z", eventSource: "ec2.amazonaws.com", eventName: "AuthorizeSecurityGroupIngress",
    userIdentity: { type: "AssumedRole", arn: "arn:aws:sts::111122223333:assumed-role/DevOps/alice" },
    sourceIPAddress: "203.0.113.24", requestParameters: { groupId: "sg-0a1b", ipPermissions: { fromPort: 22, cidrIp: "0.0.0.0/0" } } },
  { eventTime: "2026-11-03T09:13:02Z", eventSource: "ec2.amazonaws.com", eventName: "DescribeSecurityGroups",
    userIdentity: { type: "AssumedRole", arn: "arn:aws:sts::111122223333:assumed-role/ReadOnly/bob" },
    sourceIPAddress: "198.51.100.7", requestParameters: { groupId: "sg-0a1b" } },
  { eventTime: "2026-11-03T10:40:19Z", eventSource: "ec2.amazonaws.com", eventName: "AuthorizeSecurityGroupIngress",
    userIdentity: { type: "IAMUser", arn: "arn:aws:iam::111122223333:user/ci-legacy" },
    sourceIPAddress: "192.0.2.50", errorCode: "Client.UnauthorizedOperation", requestParameters: { groupId: "sg-0a1b" } },
];

// "Who opened sg-0a1b?" = successful write events on that resource
const culprits = events
  .filter((e) => e.requestParameters?.groupId === "sg-0a1b")
  .filter((e) => !e.eventName.startsWith("Describe"))
  .filter((e) => !e.errorCode)
  .map((e) => ({ when: e.eventTime, who: e.userIdentity.arn.split("/").slice(1).join("/"), from: e.sourceIPAddress, what: e.eventName }));

console.log(culprits);
console.log("denied attempts:", events.filter((e) => e.errorCode).map((e) => e.userIdentity.arn));`,
      expectedOutput: `[ { when: '2026-11-03T09:12:44Z', who: 'DevOps/alice', from: '203.0.113.24', what: 'AuthorizeSecurityGroupIngress' } ]
denied attempts: [ 'arn:aws:iam::111122223333:user/ci-legacy' ]`,
      explanation: "An investigation narrows by resource, drops read-only calls (`Describe*`, `List*`, `Get*`, or `readOnly: true`) and separates successful calls from denied ones. The assumed-role ARN reveals both the role (`DevOps`) and the session name (`alice`). The denied attempt from a legacy IAM user is a second finding: either a broken pipeline or someone probing.",
    },
    {
      id: "digest-chain",
      title: "How log file integrity validation detects tampering",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// FNV-1a: a tiny non-cryptographic hash, standing in for SHA-256 in this simulation
function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

// Each hourly digest lists the hashes of that hour's log files AND the previous digest's hash
function buildDigests(hours) {
  const digests = [];
  let previous = "none";
  for (const files of hours) {
    const digest = { logHashes: files.map(hash), previousDigestHash: previous };
    digests.push(digest);
    previous = hash(JSON.stringify(digest));
  }
  return digests;
}

function validate(hours, digests) {
  let previous = "none";
  for (let i = 0; i < digests.length; i++) {
    const d = digests[i];
    if (d.previousDigestHash !== previous) return "hour " + i + ": digest chain broken";
    for (let j = 0; j < hours[i].length; j++) {
      if (hash(hours[i][j]) !== d.logHashes[j]) return "hour " + i + ": log file " + j + " modified";
    }
    previous = hash(JSON.stringify(d));
  }
  return "valid";
}

const hours = [
  ['{"eventName":"CreateUser","userName":"temp-admin"}'],
  ['{"eventName":"AttachUserPolicy","policy":"AdministratorAccess"}', '{"eventName":"RunInstances"}'],
];
const digests = buildDigests(hours);
console.log(validate(hours, digests));

// An attacker edits a log file to hide the policy attachment...
const tampered = [hours[0], ['{"eventName":"ListUsers"}', hours[1][1]]];
console.log(validate(tampered, digests));

// ...and if they also rewrite that hour's digest, the chain from the next digest breaks
const forged = [...digests, { logHashes: [], previousDigestHash: hash(JSON.stringify(digests[1])) }];
forged[1] = { ...digests[1], logHashes: tampered[1].map(hash) };
console.log(validate([...tampered, []], forged));`,
      expectedOutput: `valid
hour 1: log file 0 modified
hour 2: digest chain broken`,
      explanation: "Editing a log file changes its hash, so it no longer matches the digest. Rewriting the digest too breaks the link stored in the next digest. In real CloudTrail each digest is additionally **signed** with an AWS private key, so an attacker cannot forge a whole new chain either; that is why `validate-logs` can prove the logs are complete and unmodified.",
    },
    {
      id: "sampling-rules",
      title: "Sampling rules: reservoir plus fixed rate",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Simplified X-Ray sampling: rules are checked in priority order; each has a
// reservoir (traces per second always sampled) plus a fixed rate for the rest.
// To keep the output deterministic, a fixed rate is modelled as "every Nth extra request".
const rules = [
  { name: "health-checks", priority: 1, path: "/health", reservoir: 0, every: 0 }, // 0%
  { name: "checkout", priority: 10, path: "/checkout", reservoir: 2, every: 10 },  // 10%
  { name: "Default", priority: 10000, path: "*", reservoir: 1, every: 20 },        // 5%
];

function makeSampler(rules) {
  const state = new Map();
  return function sample(req) {
    const rule = rules.find((r) => r.path === "*" || r.path === req.path);
    const s = state.get(rule.name) || { second: -1, used: 0, extra: 0 };
    if (s.second !== req.second) { s.second = req.second; s.used = 0; }
    let sampled = false;
    if (s.used < rule.reservoir) { s.used++; sampled = true; }
    else if (rule.every > 0) { s.extra++; sampled = s.extra % rule.every === 0; }
    state.set(rule.name, s);
    return { rule: rule.name, sampled };
  };
}

const sample = makeSampler(rules);
const counts = {};
// 3 seconds of traffic: 40 /checkout, 100 /products and 50 /health requests per second
for (let second = 0; second < 3; second++) {
  for (const [path, n] of [["/checkout", 40], ["/products", 100], ["/health", 50]]) {
    for (let i = 0; i < n; i++) {
      const { rule, sampled } = sample({ path, second });
      counts[rule] = (counts[rule] || 0) + (sampled ? 1 : 0);
    }
  }
}
console.log(counts, "traces out of", 3 * 190, "requests");`,
      expectedOutput: `{ checkout: 17, Default: 17, 'health-checks': 0 } traces out of 570 requests`,
      explanation: "Rules are sorted by priority, so `/health` never reaches the default rule and is never traced. Each rule's reservoir guarantees a few traces per second even for low-traffic paths, and the fixed rate keeps volume proportional to traffic. 34 traces out of 570 requests is enough to see latency patterns at a fraction of the cost. Real X-Ray uses a random draw for the fixed rate and shares the reservoir across all hosts.",
    },
    {
      id: "trace-header",
      title: "Real-world: propagating the trace header (and its W3C equivalent)",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function parseTraceHeader(header) {
  const out = {};
  for (const part of header.split(";")) {
    const [k, v] = part.trim().split("=");
    out[k] = v;
  }
  return out;
}

// A service receives a request, creates its own segment, and calls a downstream service
function childHeader(incoming, newSegmentId) {
  const h = parseTraceHeader(incoming);
  return "Root=" + h.Root + ";Parent=" + newSegmentId + ";Sampled=" + h.Sampled;
}

const fromAlb = "Root=1-67891233-abcdef012345678912345678;Parent=53995c3f42cd8ad8;Sampled=1";
const parsed = parseTraceHeader(fromAlb);
console.log(parsed);

const epochHex = parsed.Root.split("-")[1];
console.log("trace started at", new Date(parseInt(epochHex, 16) * 1000).toISOString());

console.log(childHeader(fromAlb, "f3c2a1b0e9d8c7b6"));

// The same trace as a W3C traceparent (OpenTelemetry): version-traceid-parentid-flags
const [, time, random] = parsed.Root.split("-");
console.log("00-" + time + random + "-f3c2a1b0e9d8c7b6-0" + parsed.Sampled);`,
      expectedOutput: `{ Root: '1-67891233-abcdef012345678912345678', Parent: '53995c3f42cd8ad8', Sampled: '1' }
trace started at 2025-01-16T14:05:39.000Z
Root=1-67891233-abcdef012345678912345678;Parent=f3c2a1b0e9d8c7b6;Sampled=1
00-67891233abcdef012345678912345678-f3c2a1b0e9d8c7b6-01`,
      explanation: "The `Root` never changes along the request path; `Parent` is replaced at each hop so X-Ray can draw the parent-child tree; `Sampled` is decided once at the entry point. The X-Ray trace ID embeds the start time, and the same 128 bits fit a W3C `traceparent`, which is how OpenTelemetry with the AWS X-Ray ID generator and propagator interoperates with X-Ray. In practice instrumentation libraries do this for you; bugs appear when a custom HTTP client or a queue hop drops the header.",
    },
  ],

  visualization: {
    id: "aws-architecture",
    caption: "Trace one request through the architecture: each component it touches becomes a segment or subsegment in a single trace. Then imagine an operator changing a security group on that path: that action appears in CloudTrail, not in the trace.",
  },

  internals: `### How CloudTrail captures events

AWS service endpoints emit an event for each API request after authentication and authorisation, whether it succeeds or fails. CloudTrail aggregates these per account and Region, makes management events available in Event history, and for each trail batches events into gzipped JSON files written to S3 under \`AWSLogs/<account-id>/CloudTrail/<region>/YYYY/MM/DD/\`. Delivery is near real time but not instantaneous (typically minutes), so for automated reactions EventBridge (which receives CloudTrail management events as they happen) is the better trigger. Some global services (IAM, STS, CloudFront) log to us-east-1, which is why multi-Region trails matter.

Digest files are produced hourly per Region, signed with a Region-specific private key; the public key is retrievable with \`list-public-keys\`, which is how \`validate-logs\` verifies signatures independently.

### How X-Ray assembles traces

Instrumentation records spans (segments) in memory and flushes them asynchronously in batches, historically over UDP port 2000 to the X-Ray daemon, today usually over OTLP to an ADOT collector or the CloudWatch agent, which then calls the X-Ray APIs. The service indexes segments by trace ID, joins them into a tree using parent IDs, derives inferred nodes from subsegments for uninstrumented downstream services, and builds the trace map from edges between services. Because segments arrive independently, a trace is "eventually complete": very recent traces may show missing pieces for a few seconds.

> [!NOTE]
> Sampling is a *head-based* decision: made at the first service before anyone knows whether the request will be slow or fail. That keeps traces complete and cheap, but rare errors may not be sampled. OpenTelemetry collectors can do *tail-based* sampling (decide after the trace completes), at the cost of buffering whole traces.`,

  mistakes: [
    {
      title: "Relying on Event history instead of a trail",
      explanation: "Event history keeps only 90 days of management events in each Region, has no data events, and can't be protected or exported for compliance. Incidents are often discovered months later. Create a multi-Region organization trail to a locked-down S3 bucket from day one.",
    },
    {
      title: "Storing the trail in the same account an attacker can control",
      explanation: "If the trail's bucket lives in the workload account, anyone with admin there can stop logging and delete the evidence. Deliver to a separate log archive account, enable integrity validation, versioning and Object Lock, and deny `StopLogging`/`DeleteTrail` with an SCP.",
      wrong: { language: "bash", code: `aws cloudtrail create-trail --name trail --s3-bucket-name app-account-logs` },
      right: { language: "bash", code: `aws cloudtrail create-trail --name org-trail --is-organization-trail --is-multi-region-trail \\\n  --enable-log-file-validation --s3-bucket-name log-archive-account-cloudtrail --kms-key-id <key-arn>` },
    },
    {
      title: "Enabling all S3 data events on every bucket",
      explanation: "Data events are billed per event; logging every GetObject on a busy static-asset bucket can cost more than the bucket itself. Use advanced event selectors to log data events only for sensitive buckets, tables or functions.",
    },
    {
      title: "Dropping trace context at asynchronous hops",
      explanation: "Traces end abruptly when a service calls another through a custom HTTP client, a queue or a scheduled job without forwarding the trace header. Use instrumented clients (OTel auto-instrumentation covers the AWS SDK, HTTP and many frameworks) and pass trace context in message attributes for SQS/SNS.",
    },
    {
      title: "Starting new tracing work on the X-Ray SDKs",
      explanation: "The X-Ray SDKs and daemon are in maintenance mode. New services should use OpenTelemetry (ADOT or upstream OTel with the X-Ray ID generator/propagator, or Application Signals auto-instrumentation) so instrumentation stays supported and portable.",
      wrong: { language: "javascript", code: `import AWSXRay from "aws-xray-sdk-core";\nconst s3 = AWSXRay.captureAWSv3Client(new S3Client({}));` },
      right: { language: "javascript", code: `// node --import ./instrumentation.mjs server.mjs\n// OpenTelemetry auto-instrumentation traces AWS SDK v3 calls automatically\nconst s3 = new S3Client({});` },
    },
  ],

  bestPractices: [
    "Create one multi-Region organization trail with log file validation, SSE-KMS and delivery to a separate log archive account protected by Object Lock.",
    "Prevent tampering with SCPs that deny `cloudtrail:StopLogging`, `DeleteTrail` and `UpdateTrail` in member accounts.",
    "Enable data events selectively with advanced event selectors for sensitive S3 buckets, DynamoDB tables and Lambda functions.",
    "Alert on high-risk API calls (root sign-in, IAM policy changes, security group opens, trail changes) with EventBridge rules or CloudWatch metric filters, and enable GuardDuty.",
    "Require source identity or meaningful role session names so assumed-role events identify the real person.",
    "Instrument new services with OpenTelemetry (ADOT or Application Signals), use sampling rules to drop health checks and oversample critical paths, and add annotations for business keys.",
    "Correlate signals: log the trace ID in every log line so you can jump from a log to its trace and from an alarm to example traces.",
  ],

  interview: [
    {
      question: "What is the difference between CloudTrail management events and data events?",
      answer: "Management events are control-plane operations on resources (create, configure, delete: `RunInstances`, `PutBucketPolicy`, `CreateUser`, `ConsoleLogin`). They are logged by default and visible in 90-day Event history. Data events are data-plane operations on or in resources (S3 `GetObject`/`PutObject`, Lambda `Invoke`, DynamoDB item reads/writes); they are high-volume, not logged unless you configure event selectors on a trail or event data store, and charged per event.",
      level: "intermediate",
    },
    {
      question: "How do you prove to an auditor that CloudTrail logs have not been altered?",
      answer: "Enable log file integrity validation. CloudTrail writes hourly digest files containing SHA-256 hashes of every log file delivered and the previous digest's signature, and signs each digest with a private key. Running `aws cloudtrail validate-logs` verifies signatures and hashes and reports modified, deleted or missing files. Store logs in a separate account with Object Lock and restricted access as defence in depth.",
      level: "advanced",
    },
    {
      question: "Explain how a request is traced across API Gateway, Lambda and DynamoDB.",
      answer: "API Gateway (with tracing enabled) starts or continues a trace and makes the sampling decision, passing context in `X-Amzn-Trace-Id`. Lambda with active tracing records a segment for the invocation, and the function's instrumentation (OTel/ADOT or the X-Ray SDK) records subsegments for AWS SDK calls such as the DynamoDB `GetItem`, which appears as an inferred node. All segments share the trace ID; X-Ray joins them into one trace using parent IDs and shows them on the trace map.",
      level: "intermediate",
    },
    {
      question: "Why do tracing systems sample, and what is the trade-off of head-based sampling?",
      answer: "Recording every request adds overhead and cost and is rarely needed to understand latency patterns. Head-based sampling decides at the first hop, so traces are complete and cheap, but the decision is made before knowing if the request is slow or fails, so rare errors may be missed. Mitigations: reservoir per second per rule, higher rates for critical paths, or tail-based sampling in an OpenTelemetry collector that keeps all error or slow traces.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "who-did-it",
      title: "Find who performed an action on a resource",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `whoDidIt(events, { eventName, resourceId })`. Return an array of strings `\"<principal> @ <eventTime>\"` for every **successful** event (no `errorCode`) with that `eventName` whose `requestParameters` has any top-level value equal to `resourceId`, sorted by `eventTime` ascending. The principal is `\"root\"` when `userIdentity.type` is `\"Root\"`; otherwise it is everything after the first `/` in `userIdentity.arn` (so `arn:aws:sts::1:assumed-role/Admin/alice` → `Admin/alice` and `arn:aws:iam::1:user/ci` → `ci`).",
      requirements: ["Filter by eventName and resource", "Ignore failed calls", "Derive the principal from userIdentity", "Sort by eventTime ascending"],
      input: `whoDidIt([{ eventTime: "2026-01-01T10:00:00Z", eventName: "DeleteBucket", userIdentity: { type: "IAMUser", arn: "arn:aws:iam::1:user/ci" }, requestParameters: { bucketName: "logs" } }], { eventName: "DeleteBucket", resourceId: "logs" })`,
      expectedOutput: `[ 'ci @ 2026-01-01T10:00:00Z' ]`,
      starter: `function whoDidIt(events, { eventName, resourceId }) {
  return events
    .filter((e) => e.eventName === eventName)
    .map((e) => e.userIdentity.arn + " @ " + e.eventTime);
}
`,
      hints: [
        "`Object.values(e.requestParameters || {}).includes(resourceId)` checks the resource.",
        "Skip events where `e.errorCode` is set: denied calls changed nothing.",
        "`arn.slice(arn.indexOf(\"/\") + 1)` gives everything after the first slash; ISO timestamps sort correctly as strings.",
      ],
      tests: [
        {
          description: "single IAM user event",
          call: `whoDidIt([{ eventTime: "2026-01-01T10:00:00Z", eventName: "DeleteBucket", userIdentity: { type: "IAMUser", arn: "arn:aws:iam::1:user/ci" }, requestParameters: { bucketName: "logs" } }], { eventName: "DeleteBucket", resourceId: "logs" })`,
          expected: ["ci @ 2026-01-01T10:00:00Z"],
        },
        {
          description: "assumed role, failed call ignored, sorted",
          call: `whoDidIt([
  { eventTime: "2026-01-02T09:00:00Z", eventName: "DeleteTable", userIdentity: { type: "AssumedRole", arn: "arn:aws:sts::1:assumed-role/Admin/alice" }, requestParameters: { tableName: "orders" } },
  { eventTime: "2026-01-01T09:00:00Z", eventName: "DeleteTable", userIdentity: { type: "AssumedRole", arn: "arn:aws:sts::1:assumed-role/Dev/bob" }, requestParameters: { tableName: "orders" }, errorCode: "AccessDenied" },
  { eventTime: "2026-01-01T08:00:00Z", eventName: "DeleteTable", userIdentity: { type: "Root", arn: "arn:aws:iam::1:root" }, requestParameters: { tableName: "orders" } }
], { eventName: "DeleteTable", resourceId: "orders" })`,
          expected: ["root @ 2026-01-01T08:00:00Z", "Admin/alice @ 2026-01-02T09:00:00Z"],
        },
        {
          description: "other resources and events are excluded",
          call: `whoDidIt([
  { eventTime: "2026-01-01T08:00:00Z", eventName: "DeleteTable", userIdentity: { type: "IAMUser", arn: "arn:aws:iam::1:user/x" }, requestParameters: { tableName: "carts" } },
  { eventTime: "2026-01-01T08:01:00Z", eventName: "DescribeTable", userIdentity: { type: "IAMUser", arn: "arn:aws:iam::1:user/y" }, requestParameters: { tableName: "orders" } }
], { eventName: "DeleteTable", resourceId: "orders" })`,
          expected: [],
          hidden: true,
        },
      ],
      solution: `function whoDidIt(events, { eventName, resourceId }) {
  return events
    .filter((e) => e.eventName === eventName && !e.errorCode)
    .filter((e) => Object.values(e.requestParameters || {}).includes(resourceId))
    .sort((a, b) => a.eventTime.localeCompare(b.eventTime))
    .map((e) => {
      const id = e.userIdentity;
      const principal = id.type === "Root" ? "root" : id.arn.slice(id.arn.indexOf("/") + 1);
      return principal + " @ " + e.eventTime;
    });
}`,
      explanation: "This is the core of every CloudTrail investigation, whether you write it in JavaScript, Athena SQL or CloudTrail Lake: filter by action and resource, separate successes from denials, and translate `userIdentity` into a human-meaningful principal (role plus session name for assumed roles).",
    },
    {
      kind: "code",
      id: "propagate-trace",
      title: "Propagate an X-Amzn-Trace-Id header",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `propagate(header, segmentId)`. Parse the incoming `X-Amzn-Trace-Id` value (fields separated by `;`, each `Key=Value`, possibly with spaces, in any order). If `Root` is missing or does not match `1-` + 8 lowercase hex digits + `-` + 24 lowercase hex digits, return `null`. Otherwise return the header for the downstream call: `Root=<root>;Parent=<segmentId>` followed by `;Sampled=<value>` only if the incoming header had a `Sampled` field.",
      requirements: ["Tolerate spaces and any field order", "Validate the Root format", "Replace Parent with the new segment ID", "Forward Sampled only when present"],
      input: `propagate("Root=1-67891233-abcdef012345678912345678;Parent=53995c3f42cd8ad8;Sampled=1", "f3c2a1b0e9d8c7b6")`,
      expectedOutput: `'Root=1-67891233-abcdef012345678912345678;Parent=f3c2a1b0e9d8c7b6;Sampled=1'`,
      starter: `function propagate(header, segmentId) {
  return header + ";Parent=" + segmentId;
}
`,
      hints: [
        "Split on `;`, trim each part, then split each on the first `=`.",
        "Validate with `/^1-[0-9a-f]{8}-[0-9a-f]{24}$/`.",
        "Build the result from Root and the new Parent, then append Sampled if it was defined.",
      ],
      tests: [
        { description: "standard header", call: `propagate("Root=1-67891233-abcdef012345678912345678;Parent=53995c3f42cd8ad8;Sampled=1", "f3c2a1b0e9d8c7b6")`, expected: "Root=1-67891233-abcdef012345678912345678;Parent=f3c2a1b0e9d8c7b6;Sampled=1" },
        { description: "spaces and different order", call: `propagate("Sampled=0; Root=1-67891233-abcdef012345678912345678", "aaaaaaaaaaaaaaaa")`, expected: "Root=1-67891233-abcdef012345678912345678;Parent=aaaaaaaaaaaaaaaa;Sampled=0" },
        { description: "no Sampled field", call: `propagate("Root=1-67891233-abcdef012345678912345678", "bbbbbbbbbbbbbbbb")`, expected: "Root=1-67891233-abcdef012345678912345678;Parent=bbbbbbbbbbbbbbbb" },
        { description: "missing Root", call: `propagate("Parent=53995c3f42cd8ad8;Sampled=1", "cccccccccccccccc")`, expected: null, hidden: true },
        { description: "malformed Root", call: `propagate("Root=1-xyz-123;Sampled=1", "cccccccccccccccc")`, expected: null, hidden: true },
      ],
      solution: `function propagate(header, segmentId) {
  const fields = {};
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    fields[trimmed.slice(0, eq)] = trimmed.slice(eq + 1);
  }
  if (!fields.Root || !/^1-[0-9a-f]{8}-[0-9a-f]{24}$/.test(fields.Root)) return null;
  let out = "Root=" + fields.Root + ";Parent=" + segmentId;
  if (fields.Sampled !== undefined) out += ";Sampled=" + fields.Sampled;
  return out;
}`,
      explanation: "Keeping `Root` ties every segment to one trace, replacing `Parent` builds the call tree, and forwarding `Sampled` keeps the head-based sampling decision consistent so traces are never half-recorded. Rejecting malformed headers prevents a client from injecting junk trace IDs into your tracing data.",
    },
    {
      kind: "self-check",
      id: "audit-and-tracing-plan",
      title: "Design the audit and tracing setup for a regulated workload",
      difficulty: "hard",
      language: "yaml",
      prompt: "A fintech runs 12 AWS accounts in an Organization. Auditors require 7 years of tamper-evident API logs, including every read of the `customer-documents` S3 bucket. Engineers need end-to-end latency analysis of the payment flow (API Gateway → Lambda → SQS → ECS → Aurora). Write a short design (YAML or bullet notes) covering the trail, storage, protection, data-event scope, alerting, and the tracing approach including propagation across SQS and sampling.",
      requirements: ["Organization, multi-Region trail with integrity validation", "Log archive account bucket with KMS, Object Lock and lifecycle", "Data events limited to the sensitive bucket", "Tamper prevention and alerting", "OpenTelemetry-based tracing with SQS context propagation and sampling rules"],
      hints: [
        "Think about who must *not* be able to delete logs, and which control enforces that across accounts.",
        "SQS does not forward HTTP headers: trace context has to travel in a message attribute (the `AWSTraceHeader` system attribute or OTel propagation in message attributes).",
      ],
      checklist: [
        "Organization trail, multi-Region, created from the management account or delegated admin, with log file validation enabled",
        "S3 bucket in a separate log archive account, SSE-KMS, versioning, Object Lock (compliance mode) with 7-year retention and lifecycle to Glacier Deep Archive",
        "Advanced event selector logging S3 data events only for `arn:aws:s3:::customer-documents/`",
        "SCP denying cloudtrail:StopLogging, DeleteTrail and UpdateTrail; EventBridge or metric-filter alarms on those calls and on root login",
        "Tracing via OpenTelemetry/ADOT (or Application Signals) exporting to X-Ray, not new X-Ray SDK code",
        "Trace context propagated through SQS message attributes and continued by the ECS consumer",
        "Sampling rules that exclude health checks and sample the payment path at a higher rate",
      ],
      solution: `audit:
  trail:
    name: org-trail
    organization: true
    multiRegion: true
    logFileValidation: true
    managementEvents: { readWrite: All }
    dataEvents:            # advanced event selector
      - eventCategory: Data
        resources.type: AWS::S3::Object
        resources.ARN.startsWith: arn:aws:s3:::customer-documents/
    cloudWatchLogs: org-trail (in security tooling account, 90-day retention)
  storage:
    account: log-archive
    bucket: fintech-org-cloudtrail
    encryption: SSE-KMS (dedicated CMK, key policy allows CloudTrail encrypt + auditors decrypt)
    versioning: Enabled
    objectLock: { mode: COMPLIANCE, retention: 7 years }
    lifecycle: Standard -> Glacier Flexible Retrieval after 90 days -> Deep Archive after 1 year
    bucketPolicy: allow cloudtrail.amazonaws.com PutObject with aws:SourceArn = org trail; deny non-TLS
  protection:
    scp: Deny cloudtrail:StopLogging, cloudtrail:DeleteTrail, cloudtrail:UpdateTrail, cloudtrail:PutEventSelectors
    alerts: EventBridge rules -> SNS for StopLogging attempts, root ConsoleLogin, IAM policy changes
    guardDuty: enabled organization-wide
    verification: monthly 'aws cloudtrail validate-logs' job, results stored as audit evidence
tracing:
  instrumentation: OpenTelemetry via ADOT (Lambda layer, ECS sidecar collector); Application Signals for SLOs
  idsAndPropagation: AWS X-Ray ID generator + X-Ray propagator (W3C also accepted)
  apiGateway: tracing enabled (sampling decision at the edge)
  sqs: producer injects context into message attributes (AWSTraceHeader); ECS consumer extracts it and links the span
  sampling:
    - { name: health, path: /health*, fixedRate: 0, reservoir: 0, priority: 1 }
    - { name: payments, path: /payments*, fixedRate: 0.25, reservoir: 5, priority: 10 }
    - { name: default, fixedRate: 0.05, reservoir: 1 }
  correlation: trace ID written into every structured log line`,
      explanation: "The audit design separates duties (logs live where workload admins cannot touch them), makes tampering both preventable (SCP, Object Lock) and detectable (digest validation), and keeps data-event cost bounded. The tracing design uses the supported OpenTelemetry path, explicitly handles the asynchronous SQS hop where context is most often lost, and uses sampling to focus on the payment flow.",
    },
  ],

  quiz: [
    {
      id: "q-event-history",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Without creating any trail, what can you see in CloudTrail?",
      options: ["Nothing: CloudTrail is off by default", "The last 90 days of management events per Region in Event history", "All data events for the last 7 days", "All events since the account was created"],
      answer: 1,
      optionNotes: ["CloudTrail Event history is always on.", null, "Data events require explicit configuration.", "Event history only covers 90 days."],
      explanation: "Event history is free and always on but limited to 90 days of management events. Trails or event data stores are needed for longer retention and data events.",
    },
    {
      id: "q-data-event",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these are CloudTrail **data events**? (Select all that apply)",
      options: ["S3 GetObject", "S3 PutBucketPolicy", "Lambda Invoke", "EC2 RunInstances", "DynamoDB PutItem"],
      answers: [0, 2, 4],
      explanation: "Object-level and item-level operations and function invocations are data-plane events. Bucket policy changes and launching instances are management (control-plane) events.",
    },
    {
      id: "q-integrity",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "With log file integrity validation enabled, CloudTrail prevents anyone from deleting log files from the S3 bucket.",
      answer: false,
      explanation: "Validation makes tampering *detectable* (digests with hashes and signatures), not impossible. Prevention comes from bucket policies, separate accounts, SCPs and S3 Object Lock.",
    },
    {
      id: "q-annotation",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You want to search for X-Ray traces of requests made by customers on the `gold` tier. Where should the tier be recorded?",
      options: ["In segment metadata", "As an annotation", "As a CloudWatch metric dimension", "In the trace ID"],
      answer: 1,
      optionNotes: ["Metadata is not indexed, so it cannot be used in filter expressions.", null, "That creates a metric, not searchable traces.", "Trace IDs are random and must not carry data."],
      explanation: "Annotations are indexed key/value pairs usable in filter expressions such as `annotation.customerTier = \"gold\"`.",
    },
    {
      id: "q-default-sampling",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "A single host receives exactly 101 requests in one second and only the default X-Ray sampling rule applies. Approximately how many are traced?",
      options: ["1", "6", "101", "5"],
      answer: 1,
      explanation: "The reservoir takes the first request in the second (1), then 5% of the remaining 100 (≈5): about 6.",
    },
    {
      id: "q-header",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Name the HTTP header X-Ray uses to propagate trace context between services.",
      accepted: ["X-Amzn-Trace-Id", "x-amzn-trace-id"],
      explanation: "`X-Amzn-Trace-Id: Root=...;Parent=...;Sampled=...`. OpenTelemetry's W3C equivalent is `traceparent`.",
    },
    {
      id: "q-otel",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A team is instrumenting a new Node.js 24 service on ECS for tracing in AWS today. What is the recommended approach?",
      options: ["The AWS X-Ray SDK for Node.js with the X-Ray daemon sidecar", "OpenTelemetry (ADOT or Application Signals auto-instrumentation) exporting to X-Ray", "Write CloudTrail data events for every request", "Log request durations and compute traces with Logs Insights"],
      answer: 1,
      optionNotes: ["The X-Ray SDKs and daemon are in maintenance mode; AWS recommends migrating to OpenTelemetry.", null, "CloudTrail audits AWS API calls, not application requests.", "Logs alone cannot reconstruct cross-service call trees."],
      explanation: "OpenTelemetry is AWS's recommended instrumentation path and remains vendor-neutral; X-Ray remains the trace backend.",
    },
  ],

  recap: [
    "CloudTrail records who called which AWS API, when, from where and with what result; Event history keeps 90 days of management events for free.",
    "Trails deliver events to S3 (and optionally CloudWatch Logs); use one multi-Region organization trail in a protected log archive account.",
    "Data events (S3 objects, Lambda Invoke, DynamoDB items) must be enabled explicitly and scoped to control cost; Insights events flag unusual activity.",
    "Log file integrity validation uses hashed, signed, chained digest files; Object Lock and SCPs prevent deletion.",
    "X-Ray traces link segments and subsegments by trace ID; annotations are indexed, metadata is not; sampling rules control volume.",
    "Trace context travels in `X-Amzn-Trace-Id` (or W3C `traceparent`); new instrumentation should use OpenTelemetry via ADOT or Application Signals, as the X-Ray SDKs are in maintenance mode.",
  ],

  flashcards: [
    { id: "fc-mgmt-data", kind: "definition", front: "Management vs data events", back: "Management: control-plane calls on resources (logged by default). Data: operations on data in resources such as S3 objects, Lambda Invoke, DynamoDB items (opt-in, billed per event)." },
    { id: "fc-90", kind: "concept", front: "What does CloudTrail Event history contain?", back: "The last 90 days of management events in a Region, free and always on." },
    { id: "fc-digest", kind: "concept", front: "How does CloudTrail log file integrity validation work?", back: "Hourly digest files list SHA-256 hashes of delivered log files and the previous digest's signature, and are signed by AWS. `validate-logs` verifies the chain." },
    { id: "fc-segment", kind: "definition", front: "Segment vs subsegment", back: "A segment is one service's work for a request; subsegments are finer units inside it, typically downstream calls (AWS SDK, HTTP, SQL)." },
    { id: "fc-sampling", kind: "concept", front: "Default X-Ray sampling rule", back: "Reservoir of 1 request per second, then 5% of additional requests." },
    { id: "fc-otel", kind: "interview", front: "Status of the X-Ray SDKs?", back: "In maintenance mode since February 2026; AWS recommends OpenTelemetry (ADOT, Application Signals) for instrumentation, with X-Ray still the trace backend." },
  ],

  references: [
    { label: "AWS CloudTrail User Guide", url: "https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-user-guide.html" },
    { label: "CloudTrail log file integrity validation", url: "https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-log-file-validation-intro.html" },
    { label: "Logging data events", url: "https://docs.aws.amazon.com/awscloudtrail/latest/userguide/logging-data-events-with-cloudtrail.html" },
    { label: "Creating a trail for an organization", url: "https://docs.aws.amazon.com/awscloudtrail/latest/userguide/creating-trail-organization.html" },
    { label: "AWS X-Ray Developer Guide", url: "https://docs.aws.amazon.com/xray/latest/devguide/aws-xray.html" },
    { label: "X-Ray sampling rules", url: "https://docs.aws.amazon.com/xray/latest/devguide/xray-console-sampling.html" },
    { label: "AWS Distro for OpenTelemetry", url: "https://aws-otel.github.io/docs/introduction" },
    { label: "CloudWatch Application Signals", url: "https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch-Application-Monitoring-Sections.html" },
  ],
};

export default cloudTrailAndXRay;
