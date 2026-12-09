import type { Lesson } from "@/types/content";

const elasticLoadBalancing: Lesson = {
  slug: "elastic-load-balancing",
  title: "Elastic Load Balancing: ALB, NLB and Gateway Load Balancer",
  level: "intermediate",
  minutes: 40,
  summary: "Distribute traffic across healthy targets in several AZs with Application, Network and Gateway Load Balancers: listeners, rules, target groups, health checks, TLS termination, stickiness and connection draining.",
  objectives: [
    "Choose between ALB, NLB and GWLB for a workload",
    "Configure listeners, rules and target groups for path- and host-based routing",
    "Tune health checks and deregistration delay to avoid failed requests during deployments",
    "Explain cross-zone load balancing and how it affects distribution and cost",
  ],
  keyConcepts: ["Application Load Balancer", "Network Load Balancer", "Gateway Load Balancer", "Listener", "Listener rule", "Target group", "Health check", "Deregistration delay", "Cross-zone load balancing", "TLS termination"],

  what: `**Elastic Load Balancing (ELB)** is a managed service that receives client traffic and spreads it across **targets** (EC2 instances, IP addresses such as ECS tasks, Lambda functions, or another ALB) registered in **target groups**, sending requests only to targets that pass **health checks**. The current types are:

- **Application Load Balancer (ALB):** layer 7 (HTTP/HTTPS, HTTP/2, gRPC, WebSockets). Routes by host, path, headers, query string and method.
- **Network Load Balancer (NLB):** layer 4 (TCP, UDP, TLS). Ultra-low latency, millions of requests per second, static IPs per AZ, preserves client IPs.
- **Gateway Load Balancer (GWLB):** layer 3, transparently inserts fleets of third-party firewalls and inspection appliances using GENEVE.

(The Classic Load Balancer is a previous-generation service; do not use it for new workloads.)`,

  why: `A single server is a single point of failure and a ceiling on capacity. A load balancer:

- gives clients **one stable endpoint** (a DNS name) while targets come and go with Auto Scaling and deployments;
- spreads load across **multiple AZs**, so an AZ failure only removes some targets;
- removes **unhealthy** targets automatically and drains connections before instances are terminated;
- offloads **TLS** using certificates from AWS Certificate Manager (ACM), which renews them automatically;
- lets one entry point serve many services, e.g. \`/api/*\` to an ECS service and \`/*\` to a web frontend.`,

  how: `### Building blocks

1. The load balancer has **nodes** in each enabled AZ's subnet (public subnets for internet-facing, private for internal).
2. A **listener** checks for connections on a protocol and port (e.g. HTTPS:443) and has a default action.
3. **Rules** (ALB) are evaluated in priority order; conditions on host, path, headers etc. forward to a **target group**, redirect, or return a fixed response.
4. The **target group** holds targets, the routing algorithm, health check settings, stickiness and deregistration delay.

### Health checks

Each node probes each target (e.g. \`GET /health\` every 30 s). After *healthy threshold* consecutive successes a target receives traffic; after *unhealthy threshold* failures it is removed. If **all** targets are unhealthy the ALB **fails open** and sends traffic to all of them, on the theory that partial service beats none.

### Algorithms

ALB uses **round robin** by default, with **least outstanding requests** and **weighted random** (with automatic target weights anomaly mitigation) available. NLB uses a **flow hash** on protocol, source/destination IP and port, so one TCP connection always goes to the same target.`,

  subtopics: [
    {
      title: "ALB vs NLB vs GWLB",
      body: `| | ALB | NLB | GWLB |
|---|---|---|---|
| Layer | 7 (HTTP/S, gRPC) | 4 (TCP/UDP/TLS) | 3 (IP packets) |
| Routing | host, path, header, query, method | port, flow hash | flow hash to appliances |
| Static IP | no (use Global Accelerator) | yes, one per AZ (Elastic IP optional) | n/a |
| Security groups | yes | yes (since 2023) | no |
| Typical use | web apps, APIs, microservices | non-HTTP protocols, extreme throughput, PrivateLink | firewalls, IDS/IPS |

ALB integrates with AWS WAF, Cognito/OIDC authentication and Lambda targets; NLB is the front end for PrivateLink endpoint services.`,
    },
    {
      title: "Listener rules and routing",
      body: `ALB rules have a priority (1–50,000, lowest first) and up to five conditions. A typical setup redirects HTTP to HTTPS on port 80, and on 443 sends \`api.example.com\` to the API target group and everything else to the web target group. **Weighted target groups** in one forward action enable blue/green and canary releases (for example 90% blue, 10% green).`,
      code: {
        language: "json",
        filename: "alb-rules.json",
        code: `[
  { "Priority": 10, "Conditions": [{ "Field": "host-header", "Values": ["api.example.com"] }],
    "Actions": [{ "Type": "forward", "TargetGroupArn": "arn:...:targetgroup/api/1a" }] },
  { "Priority": 20, "Conditions": [{ "Field": "path-pattern", "Values": ["/static/*"] }],
    "Actions": [{ "Type": "forward", "ForwardConfig": { "TargetGroups": [
      { "TargetGroupArn": "arn:...:targetgroup/web-blue/2b", "Weight": 90 },
      { "TargetGroupArn": "arn:...:targetgroup/web-green/3c", "Weight": 10 } ] } }] }
]`,
      },
    },
    {
      title: "Deregistration delay, slow start and stickiness",
      body: `When a target is deregistered (scale-in, deployment), the load balancer stops sending it **new** requests but lets in-flight requests finish for the **deregistration delay** (default 300 s; often lowered to 30–60 s for short HTTP requests to speed deployments). **Slow start** ramps traffic to new targets gradually so JIT-warming services are not overwhelmed. **Stickiness** (duration-based or application cookies) pins a client to a target; it is convenient for legacy session state but unbalances load, so prefer external session stores.`,
    },
    {
      title: "Cross-zone load balancing",
      body: `Each load balancer node normally receives roughly equal traffic via DNS. With **cross-zone** enabled, each node spreads requests over all healthy targets in all AZs; without it, only over targets in its own AZ. It is **always on for ALB** (can be disabled per target group) and **off by default for NLB and GWLB**, where enabling it incurs inter-AZ data charges. If AZs have unequal target counts and cross-zone is off, targets in the smaller AZ get overloaded.`,
    },
  ],

  syntax: {
    body: "A minimal ALB in CloudFormation YAML (display-only, abbreviated):",
    code: {
      language: "yaml",
      code: `Resources:
  WebAlb:
    Type: AWS::ElasticLoadBalancingV2::LoadBalancer
    Properties:
      Scheme: internet-facing
      Subnets: [!Ref PublicA, !Ref PublicB, !Ref PublicC]
      SecurityGroups: [!Ref AlbSg]
  ApiTargetGroup:
    Type: AWS::ElasticLoadBalancingV2::TargetGroup
    Properties:
      VpcId: !Ref Vpc
      TargetType: ip              # ECS awsvpc tasks
      Protocol: HTTP
      Port: 8080
      HealthCheckPath: /health
      HealthCheckIntervalSeconds: 15
      HealthyThresholdCount: 2
      UnhealthyThresholdCount: 3
      TargetGroupAttributes:
        - { Key: deregistration_delay.timeout_seconds, Value: "30" }
  HttpsListener:
    Type: AWS::ElasticLoadBalancingV2::Listener
    Properties:
      LoadBalancerArn: !Ref WebAlb
      Port: 443
      Protocol: HTTPS
      SslPolicy: ELBSecurityPolicy-TLS13-1-2-2021-06
      Certificates: [{ CertificateArn: !Ref Certificate }]
      DefaultActions: [{ Type: forward, TargetGroupArn: !Ref ApiTargetGroup }]`,
    },
  },

  examples: [
    {
      id: "rule-matching",
      title: "ALB listener rule evaluation",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const rules = [
  { priority: 30, host: null, path: "/api/*", target: "tg-api-v1" },
  { priority: 10, host: "admin.example.com", path: null, target: "tg-admin" },
  { priority: 20, host: null, path: "/api/v2/*", target: "tg-api-v2" },
];
const DEFAULT = "tg-web";

// Simplified path pattern: a trailing "*" matches any suffix
const pathMatches = (pattern, path) =>
  pattern.endsWith("*") ? path.startsWith(pattern.slice(0, -1)) : path === pattern;

function routeRequest(req) {
  for (const r of [...rules].sort((a, b) => a.priority - b.priority)) {
    if (r.host && r.host !== req.host) continue;
    if (r.path && !pathMatches(r.path, req.path)) continue;
    return r.target;
  }
  return DEFAULT;
}

console.log(routeRequest({ host: "admin.example.com", path: "/api/users" }));
console.log(routeRequest({ host: "www.example.com", path: "/api/v2/orders" }));
console.log(routeRequest({ host: "www.example.com", path: "/api/v1/orders" }));
console.log(routeRequest({ host: "www.example.com", path: "/pricing" }));`,
      expectedOutput: `tg-admin
tg-api-v2
tg-api-v1
tg-web`,
      explanation: "Rules are evaluated by priority, not definition order, and the first match wins. The more specific `/api/v2/*` rule must have a lower priority number than `/api/*`, otherwise v2 traffic would go to v1. Anything unmatched falls through to the listener's default action.",
    },
    {
      id: "health-check-sim",
      title: "Health check thresholds over time",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function simulateHealth(results, { healthy = 2, unhealthy = 3 } = {}) {
  let state = "initial", okStreak = 0, failStreak = 0;
  const timeline = [];
  for (const ok of results) {
    if (ok) { okStreak++; failStreak = 0; } else { failStreak++; okStreak = 0; }
    if (state !== "healthy" && okStreak >= healthy) state = "healthy";
    if (state !== "unhealthy" && failStreak >= unhealthy) state = "unhealthy";
    timeline.push(state);
  }
  return timeline.join(" ");
}

// Each entry is one health check (interval 15s): app boots, serves, then hangs, then recovers
const probes = [false, true, true, true, false, false, false, false, true, true];
console.log(simulateHealth(probes));
console.log("Time to mark unhealthy after first failure:", 3 * 15, "s");`,
      expectedOutput: `initial initial healthy healthy healthy healthy unhealthy unhealthy unhealthy healthy
Time to mark unhealthy after first failure: 45 s`,
      explanation: "A target only receives traffic after `healthy` consecutive successes and is removed after `unhealthy` consecutive failures. Detection time is roughly interval × unhealthy threshold, so tighter settings react faster but risk flapping on a single slow response.",
    },
    {
      id: "cross-zone",
      title: "Why cross-zone load balancing matters with uneven AZs",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// 3 AZs; DNS spreads clients evenly across the 3 load balancer nodes
const targetsPerAz = { a: 4, b: 4, c: 1 };
const totalRps = 900;

function perTargetLoad(crossZone) {
  const result = {};
  const totalTargets = Object.values(targetsPerAz).reduce((x, y) => x + y, 0);
  for (const [az, n] of Object.entries(targetsPerAz)) {
    const rps = crossZone ? totalRps / totalTargets : totalRps / 3 / n;
    result[az] = Math.round(rps);
  }
  return result;
}

console.log("cross-zone off:", perTargetLoad(false));
console.log("cross-zone on: ", perTargetLoad(true));`,
      expectedOutput: `cross-zone off: { a: 75, b: 75, c: 300 }
cross-zone on:  { a: 100, b: 100, c: 100 }`,
      explanation: "Without cross-zone, each node only uses targets in its own AZ, so the lone target in AZ c receives a third of all traffic. ALB has cross-zone on by default; for NLB you either enable it (paying inter-AZ data transfer) or keep target counts balanced per AZ.",
    },
    {
      id: "canary-weights",
      title: "Real-world: canary release with weighted target groups",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Deterministic weighted choice over a sequence of request ids
function pickTarget(groups, requestId) {
  const total = groups.reduce((s, g) => s + g.weight, 0);
  let point = (requestId * 7919) % total; // spread ids across the weight range
  for (const g of groups) {
    if (point < g.weight) return g.name;
    point -= g.weight;
  }
}

function runCanary(stages, requestsPerStage) {
  for (const weights of stages) {
    const groups = [{ name: "blue", weight: weights[0] }, { name: "green", weight: weights[1] }];
    const counts = { blue: 0, green: 0 };
    for (let id = 0; id < requestsPerStage; id++) counts[pickTarget(groups, id)]++;
    console.log(weights.join("/"), counts);
  }
}

runCanary([[100, 0], [90, 10], [50, 50], [0, 100]], 1000);`,
      expectedOutput: `100/0 { blue: 1000, green: 0 }
90/10 { blue: 900, green: 100 }
50/50 { blue: 500, green: 500 }
0/100 { blue: 0, green: 1000 }`,
      explanation: "Weighted target groups shift a percentage of requests to the new version (CodeDeploy automates these steps for ECS). Between stages you watch CloudWatch metrics such as `HTTPCode_Target_5XX_Count` and `TargetResponseTime` per target group and roll back by setting the weight to 0.",
    },
  ],

  visualization: {
    id: "sd-load-balancer",
    caption: "Send requests through the load balancer and switch algorithms (round robin vs least connections). Mark a server unhealthy to see health checks remove it from rotation, which is exactly what an ALB target group does.",
  },

  internals: `### Nodes and DNS

An ALB or NLB is a fleet of load balancer nodes, at least one per enabled AZ. The load balancer's DNS name (\`my-alb-123.eu-west-1.elb.amazonaws.com\`) resolves to the IPs of the nodes, with a 60-second TTL. ALB scales by adding and replacing nodes, so its IP addresses change: **always use the DNS name** (Route 53 alias records), never hard-code IPs. NLB keeps one static IP per AZ.

### Connections

ALB terminates the client connection and opens separate connections to targets (connection pooling, HTTP/2 to clients even if targets speak HTTP/1.1). The client IP is passed in \`X-Forwarded-For\`, with \`X-Forwarded-Proto\` and \`X-Forwarded-Port\`. NLB forwards the flow and preserves the source IP for instance targets (and can use Proxy Protocol v2 otherwise).

### Idle timeout and keep-alive

ALB's default **idle timeout** is 60 s. If your application's keep-alive timeout is *shorter* than the ALB's, the app may close a connection just as the ALB reuses it, producing sporadic 502s. Set server keep-alive longer than the ALB idle timeout (for Node.js, \`server.keepAliveTimeout = 65_000\`).

> [!NOTE]
> ALB pricing combines an hourly charge with **Load Balancer Capacity Units (LCUs)**, measured on new connections, active connections, processed bytes and rule evaluations; you pay for the dimension with the highest usage.`,

  mistakes: [
    {
      title: "Health checks that test dependencies",
      explanation: "If `/health` queries the database, a database blip makes every target fail its health check at once; the ALB fails open or Auto Scaling replaces healthy instances in a loop. Keep load balancer health checks shallow (the process can serve requests) and monitor dependencies separately.",
      wrong: { language: "javascript", code: `app.get("/health", async (req, res) => {\n  await db.query("SELECT 1");      // couples health to the DB\n  res.send("ok");\n});` },
      right: { language: "javascript", code: `app.get("/health", (req, res) => res.send("ok")); // liveness only\napp.get("/ready", async (req, res) => { /* deep check for dashboards */ });` },
    },
    {
      title: "App keep-alive shorter than the ALB idle timeout",
      explanation: "Node.js's default `keepAliveTimeout` is 5 seconds, shorter than ALB's 60-second idle timeout. The server closes idle connections that the ALB still considers usable, causing intermittent 502 Bad Gateway errors.",
      wrong: { language: "javascript", code: `const server = app.listen(8080); // keepAliveTimeout defaults to 5s` },
      right: { language: "javascript", code: `const server = app.listen(8080);\nserver.keepAliveTimeout = 65_000;\nserver.headersTimeout = 66_000;` },
    },
    {
      title: "Hard-coding load balancer IPs",
      explanation: "ALB node IPs change as it scales. Point DNS at the load balancer with a Route 53 alias record or a CNAME. If a partner requires fixed IPs, use an NLB (static IPs) or AWS Global Accelerator in front of the ALB.",
    },
    {
      title: "Leaving the default 300-second deregistration delay for fast APIs",
      explanation: "Every deployment or scale-in waits up to five minutes per batch for connections that finish in milliseconds. Lower it to match your longest expected request (often 30–60 s).",
    },
  ],

  bestPractices: [
    "Use ALB for HTTP/gRPC workloads and NLB for TCP/UDP, static IPs, PrivateLink or extreme throughput.",
    "Terminate TLS at the load balancer with ACM certificates and a modern TLS policy; redirect HTTP to HTTPS.",
    "Enable the load balancer in at least two (preferably three) AZs and keep targets balanced across them.",
    "Keep health checks shallow and fast, and tune deregistration delay to your request durations.",
    "Restrict target security groups to the load balancer's security group.",
    "Attach AWS WAF to internet-facing ALBs and enable access logs to S3.",
    "Monitor `HTTPCode_ELB_5XX_Count`, `HTTPCode_Target_5XX_Count`, `TargetResponseTime` and `UnHealthyHostCount`.",
  ],

  interview: [
    {
      question: "When would you choose an NLB over an ALB?",
      answer: "When the protocol is not HTTP (TCP/UDP such as MQTT, gaming, databases), when clients need static IP addresses or Elastic IPs, when you need extreme throughput with very low latency, when the backend must see client IPs without X-Forwarded-For, or when exposing a service through AWS PrivateLink. Choose ALB when you need HTTP-aware routing, WAF, authentication or Lambda targets.",
      level: "intermediate",
    },
    {
      question: "Users see sporadic 502 errors from an ALB in front of Node.js services. What do you check?",
      answer: "502 means the ALB got an invalid or no response from the target. Classic causes: the target closed the keep-alive connection (Node's 5 s keepAliveTimeout vs ALB's 60 s idle timeout; fix by raising keepAliveTimeout above it), the process crashed or was killed mid-request (check deregistration delay and graceful shutdown on SIGTERM), or responses with malformed headers. Correlate ALB access logs (elb_status_code 502, target_status_code '-') with target logs.",
      level: "advanced",
    },
    {
      question: "What happens when every target in a target group is unhealthy?",
      answer: "The ALB fails open: it routes requests to all targets regardless of health, because sending traffic to possibly broken targets is better than returning errors for every request. It also illustrates why health checks should not depend on shared downstreams.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "alb-router",
      title: "Implement ALB rule routing",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `routeRequest(rules, defaultTarget, req)`. Each rule is `{ priority, host?, pathPrefix?, target }`. A rule matches if its `host` (when present) equals `req.host` and `req.path` starts with its `pathPrefix` (when present). Evaluate rules by ascending priority and return the first match's target, else `defaultTarget`.",
      requirements: ["Sort by priority", "Both conditions must match when present", "Fall back to the default action"],
      input: `routeRequest([{ priority: 5, pathPrefix: "/api", target: "api" }], "web", { host: "x.com", path: "/api/users" })`,
      expectedOutput: `'api'`,
      starter: `function routeRequest(rules, defaultTarget, req) {
  const hit = rules.find((r) => req.path.startsWith(r.pathPrefix || ""));
  return hit ? hit.target : defaultTarget;
}
`,
      hints: [
        "Sort a copy of the rules by `priority`.",
        "Treat a missing condition as matching everything, but check `host` too when it is present.",
      ],
      tests: [
        { description: "path rule", call: `routeRequest([{ priority: 5, pathPrefix: "/api", target: "api" }], "web", { host: "x.com", path: "/api/users" })`, expected: "api" },
        { description: "priority order, not array order", call: `routeRequest([{ priority: 20, pathPrefix: "/api", target: "v1" }, { priority: 10, pathPrefix: "/api/v2", target: "v2" }], "web", { host: "x.com", path: "/api/v2/x" })`, expected: "v2" },
        { description: "host must match", call: `routeRequest([{ priority: 1, host: "admin.x.com", target: "admin" }], "web", { host: "www.x.com", path: "/" })`, expected: "web" },
        { description: "host and path together", call: `routeRequest([{ priority: 1, host: "a.x.com", pathPrefix: "/r", target: "r" }, { priority: 2, host: "a.x.com", target: "a" }], "web", { host: "a.x.com", path: "/s" })`, expected: "a", hidden: true },
      ],
      solution: `function routeRequest(rules, defaultTarget, req) {
  const ordered = [...rules].sort((a, b) => a.priority - b.priority);
  for (const r of ordered) {
    if (r.host && r.host !== req.host) continue;
    if (r.pathPrefix && !req.path.startsWith(r.pathPrefix)) continue;
    return r.target;
  }
  return defaultTarget;
}`,
      explanation: "ALB rules are an ordered, first-match list with AND semantics across conditions; the default action catches everything else. Real ALBs support wildcards and more condition types, but the evaluation order is the same.",
    },
    {
      kind: "code",
      id: "healthy-after",
      title: "When does a target become healthy?",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `secondsUntilHealthy(probes, interval, threshold)`. `probes` is an array of booleans (one per health check, the first at `interval` seconds). Return the number of seconds after which the target has had `threshold` consecutive successes, or `-1` if it never does.",
      requirements: ["Count consecutive successes", "Reset the streak on failure", "Return elapsed seconds or -1"],
      input: "secondsUntilHealthy([false, true, true], 10, 2)",
      expectedOutput: "30",
      starter: `function secondsUntilHealthy(probes, interval, threshold) {
  const successes = probes.filter(Boolean).length;
  return successes >= threshold ? successes * interval : -1;
}
`,
      hints: ["Loop with an index so you know how many intervals have elapsed.", "Elapsed time after probe i (0-based) is `(i + 1) * interval`."],
      tests: [
        { description: "fails first then succeeds", call: "secondsUntilHealthy([false, true, true], 10, 2)", expected: 30 },
        { description: "streak broken", call: "secondsUntilHealthy([true, false, true, true, true], 5, 3)", expected: 25 },
        { description: "never healthy", call: "secondsUntilHealthy([true, false, true], 10, 2)", expected: -1 },
        { description: "healthy immediately with threshold 1", call: "secondsUntilHealthy([true], 30, 1)", expected: 30, hidden: true },
      ],
      solution: `function secondsUntilHealthy(probes, interval, threshold) {
  let streak = 0;
  for (let i = 0; i < probes.length; i++) {
    streak = probes[i] ? streak + 1 : 0;
    if (streak >= threshold) return (i + 1) * interval;
  }
  return -1;
}`,
      explanation: "Thresholds count consecutive results, so a single failure resets progress. This is why a slow-booting container with aggressive health checks can be killed before it ever becomes healthy; ECS offers a health check grace period for that reason.",
    },
    {
      kind: "self-check",
      id: "choose-lb",
      title: "Pick and configure load balancers for a platform",
      difficulty: "hard",
      language: "text",
      prompt: "A company runs (1) a public web app and REST API on ECS Fargate, (2) an MQTT broker for IoT devices on TCP 8883 whose devices' firewalls only allow fixed IPs, and (3) an internal gRPC service consumed by other VPCs in partner accounts. Choose a load balancer type for each and describe listeners, target groups, health checks and security group rules.",
      requirements: ["One choice per workload with justification", "Listener/target group details", "Health check settings", "Security group chain"],
      hints: ["Fixed IPs suggest one load balancer type.", "Exposing a service privately to other accounts uses PrivateLink, which needs a particular load balancer in front."],
      checklist: [
        "Web/API: internet-facing ALB, HTTPS:443 with ACM cert, HTTP→HTTPS redirect, host/path rules, IP target groups",
        "MQTT: NLB with Elastic IPs per AZ, TLS or TCP listener on 8883, TCP health checks",
        "gRPC for partners: internal NLB fronting an endpoint service (PrivateLink); may chain to an internal ALB with gRPC target groups",
        "Target security groups only allow traffic from the load balancer security group",
        "Deregistration delay and health check paths are specified",
      ],
      solution: `1. Web + API: internet-facing ALB in 3 public subnets. Listener 80 -> redirect to 443. Listener 443 (ACM cert, TLS 1.3 policy): host api.example.com -> tg-api (ip, port 8080, /health, 15s, 2/3 thresholds, deregistration 30s); default -> tg-web. WAF attached. sg-alb allows 443 from 0.0.0.0/0; sg-tasks allows 8080 from sg-alb.

2. MQTT: internet-facing NLB with an Elastic IP per AZ (devices allowlist these). TLS listener 8883 with ACM cert (or TCP passthrough if the broker terminates TLS) -> tg-mqtt (TCP health check on 8883). Cross-zone enabled if target counts differ per AZ.

3. Partner gRPC: internal NLB registered as a VPC endpoint service (PrivateLink); partners create interface endpoints in their VPCs. The NLB can target an internal ALB (ALB-type target group) that has a gRPC protocol-version target group with gRPC health checks (grpc.health.v1).`,
      explanation: "Protocol, IP requirements and connectivity model drive the choice: ALB for HTTP features, NLB for raw TCP, static IPs and PrivateLink. Security groups chained from the load balancer keep targets unreachable directly.",
    },
  ],

  quiz: [
    {
      id: "q-layer",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which load balancer can route requests based on the URL path?",
      options: ["Network Load Balancer", "Application Load Balancer", "Gateway Load Balancer", "None of them"],
      answer: 1,
      explanation: "Only the ALB understands HTTP and can match host, path, headers, query strings and methods.",
    },
    {
      id: "q-static-ip",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A customer must allowlist your service's IP addresses in their firewall. Which option provides static IPs?",
      options: ["ALB", "NLB with Elastic IPs", "Classic Load Balancer", "Route 53 latency routing"],
      answer: 1,
      explanation: "NLB provides one static IP per AZ, optionally your own Elastic IPs. For an ALB you would put Global Accelerator in front.",
    },
    {
      id: "q-fail-open",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "If all targets in an ALB target group are unhealthy, the ALB returns 503 for every request.",
      answer: false,
      explanation: "The ALB fails open and routes to all targets. A 503 is returned when the target group has no registered targets at all.",
    },
    {
      id: "q-502",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "A Node.js API behind an ALB returns occasional 502s under low traffic. Which change most likely fixes it?",
      code: { language: "javascript", code: `const server = app.listen(8080);\n// ALB idle timeout: 60 s` },
      options: ["Increase the target group's deregistration delay", "Set server.keepAliveTimeout to 65000 ms", "Enable stickiness", "Switch to round robin"],
      answer: 1,
      explanation: "Node's default keepAliveTimeout (5 s) is shorter than the ALB idle timeout, so the server closes connections the ALB is about to reuse.",
    },
    {
      id: "q-deregistration",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "The target group setting that lets in-flight requests finish before a target is removed is called the ____ delay. (one word)",
      accepted: ["deregistration"],
      explanation: "Deregistration delay (connection draining) defaults to 300 seconds.",
    },
  ],

  recap: [
    "ALB = layer 7 routing (host, path, headers), WAF, auth, Lambda targets; NLB = layer 4, static IPs, PrivateLink; GWLB = inline appliances.",
    "Listeners accept traffic; rules (by priority) forward to target groups; target groups own health checks and draining.",
    "Health checks use consecutive thresholds; keep them shallow. ALBs fail open when everything is unhealthy.",
    "Cross-zone load balancing balances across AZs: always on for ALB, optional (and billed) for NLB.",
    "Weighted target groups enable canary and blue/green releases; match keep-alive and idle timeouts to avoid 502s.",
  ],

  flashcards: [
    { id: "fc-alb-nlb", kind: "concept", front: "ALB vs NLB in one line", back: "ALB: HTTP-aware layer 7 routing. NLB: layer 4 TCP/UDP, static IPs, ultra-low latency, PrivateLink." },
    { id: "fc-tg", kind: "definition", front: "Target group", back: "A set of targets (instances, IPs, Lambda, ALB) with a protocol/port, health check, algorithm, stickiness and deregistration delay." },
    { id: "fc-keepalive", kind: "mistake", front: "Cause of random ALB 502s with Node.js", back: "Server keepAliveTimeout (5 s default) shorter than the ALB idle timeout (60 s). Set it above 60 s." },
    { id: "fc-crosszone", kind: "concept", front: "Cross-zone load balancing defaults", back: "On for ALB (no extra charge); off by default for NLB/GWLB (inter-AZ data charges when enabled)." },
  ],

  references: [
    { label: "Elastic Load Balancing documentation", url: "https://docs.aws.amazon.com/elasticloadbalancing/" },
    { label: "Application Load Balancer listeners and rules", url: "https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-listeners.html" },
    { label: "Target group health checks", url: "https://docs.aws.amazon.com/elasticloadbalancing/latest/application/target-group-health-checks.html" },
    { label: "Network Load Balancers", url: "https://docs.aws.amazon.com/elasticloadbalancing/latest/network/introduction.html" },
    { label: "Cross-zone load balancing", url: "https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html#cross-zone-load-balancing" },
  ],
};

export default elasticLoadBalancing;
