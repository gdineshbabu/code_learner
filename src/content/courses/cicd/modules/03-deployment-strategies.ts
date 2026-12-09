import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 5: Deployment strategies                                            */
/* -------------------------------------------------------------------------- */

const deploymentStrategies: Lesson = {
  slug: "deployment-strategies",
  title: "Deployment Strategies: Recreate, Rolling, Blue-Green and Canary",
  level: "intermediate",
  minutes: 40,
  summary: "Compare the four core ways of replacing a running version with a new one, what each costs in capacity and risk, and how automated canary analysis decides whether to promote or roll back.",
  objectives: [
    "Describe recreate, rolling, blue-green and canary deployments and their trade-offs",
    "Explain why deploy and release are different events",
    "Choose a strategy based on downtime tolerance, cost, compatibility and risk",
    "Implement automated canary analysis that promotes or rolls back based on metrics",
  ],
  keyConcepts: ["Recreate", "Rolling update", "Blue-green", "Canary", "Traffic shifting", "Automated canary analysis", "Blast radius", "Deploy vs release", "Version skew"],

  what: `A **deployment strategy** is the procedure for replacing version N of a running service with version N+1. The four foundational strategies are:

- **Recreate**: stop every old instance, then start the new ones. Simple, but causes downtime.
- **Rolling update**: replace instances in small batches so some capacity is always serving. Old and new versions run side by side during the rollout.
- **Blue-green**: run a complete second environment (green) with the new version alongside the live one (blue), test it, then switch all traffic at once by flipping the router. Switching back is instant.
- **Canary**: send a small percentage of real traffic (1%, 5%, 25% …) to the new version, compare its metrics with the stable version, and increase the share step by step only while it stays healthy.

**Feature flags** and **dark launches** (next lesson) complement these by separating *deploying* code from *releasing* behaviour.`,

  why: `Most production incidents are caused by changes. The strategy you choose decides how many users a bad change can hurt (**blast radius**), how quickly you can undo it (**time to recover**), and what it costs.

- A recreate deploy of a broken build takes **100% of users** down until you redeploy the old version.
- A rolling update limits impact to the share of instances already replaced, but rolling back is another rollout.
- Blue-green makes rollback a single router change, at the cost of double capacity during the switch.
- A canary exposes only a few percent of traffic, and automated analysis can abort before most users ever see the problem.

Choosing deliberately lets teams deploy many times a day without each deployment being a gamble.`,

  how: `Every strategy manipulates two things: **which instances run which version** and **how traffic is routed** to them.

1. **Recreate**: scale old to 0 → start new → health checks pass → traffic resumes.
2. **Rolling**: repeatedly start a batch of new instances, wait for readiness probes, then stop the same number of old ones. Parameters such as Kubernetes \`maxSurge\` (extra instances allowed) and \`maxUnavailable\` (instances allowed to be down) bound capacity during the rollout.
3. **Blue-green**: deploy green beside blue → run smoke tests against green's private endpoint → switch the load balancer, DNS record or Kubernetes Service selector from blue to green → keep blue idle for fast rollback → tear it down later.
4. **Canary**: deploy a small canary set → a traffic router (service mesh, ingress controller, load balancer weights) sends X% of requests to it → an **analysis** step compares canary metrics (error rate, latency, saturation, business KPIs) against the baseline → **promote** to the next step, **continue** waiting if there is not yet enough data, or **roll back** automatically.

Tools such as Argo Rollouts, Flagger, Spinnaker (Kayenta), AWS CodeDeploy and cloud load balancers implement these state machines.`,

  subtopics: [
    {
      title: "Recreate and rolling updates",
      body: `**Recreate** is acceptable when downtime is tolerable (internal batch tools, dev environments) or when two versions **must not** run at the same time, for example a singleton consumer that would double-process a queue, or an incompatible schema change.

**Rolling** is the default for stateless services (it is the default \`Deployment\` strategy in Kubernetes). Its key consequence is **version skew**: for several minutes, requests are served by both versions, and a user can hit v2 then v1 on consecutive requests. Every change must therefore be **backward and forward compatible** with the version next to it: API responses, message formats, cache entries and database schema.

Rolling back a rolling update is simply another rolling update to the previous version, which takes as long as the original rollout.`,
    },
    {
      title: "Blue-green deployments",
      body: `Two production-grade environments exist; only one receives live traffic. The idle one receives the new version and is verified with smoke tests **in production conditions** (same network, same database) before the switch.

Advantages: atomic cutover, instant rollback (switch back), no version skew for user traffic.

Costs and caveats:

- Double the compute during the switch (cheap in the cloud if green is created on demand).
- **Shared state**: both colours usually share one database, so the schema must work for both versions (see *Rollbacks and Database Migrations*).
- In-flight requests and long-lived connections (WebSockets) on blue must drain gracefully.
- DNS-based switching is slow and uneven because of client caching; prefer switching at a load balancer or service selector.`,
    },
    {
      title: "Canary releases and automated analysis",
      body: `A canary takes its name from the canaries miners carried to detect gas: a small exposure that warns you before everyone is affected. A typical progression is 1% → 5% → 25% → 50% → 100%, with an analysis window (for example 10 minutes) at each step.

Good canary analysis:

- Compares the canary with a **baseline running the old version at the same time**, not with yesterday's numbers, so traffic patterns are identical.
- Uses **ratios and relative thresholds** (error rate, p95/p99 latency, CPU) plus key business metrics (checkout conversions).
- Requires a **minimum sample size** before deciding; with 40 requests, one error is 2.5%.
- Is **automated**, so rollback happens in seconds without a human reading dashboards.

Canaries need enough traffic to be statistically meaningful; low-traffic services may need longer windows or synthetic traffic.`,
    },
    {
      title: "Choosing a strategy",
      body: `| Strategy | Downtime | Extra capacity | Rollback speed | Version skew | Best for |
|---|---|---|---|---|---|
| Recreate | Yes | None | Slow (redeploy) | None | Dev, singletons, incompatible changes |
| Rolling | No | Small (surge) | Slow (roll back) | Yes | Default for stateless services |
| Blue-green | No | Up to 2× | Instant (switch) | Brief | Critical services, strict cutovers |
| Canary | No | Small | Fast (shift traffic) | Yes, controlled | High-traffic services where real-user signal matters |

Strategies combine: a canary step followed by a rolling rollout, or blue-green environments with a gradual weighted shift.`,
    },
  ],

  syntax: {
    body: "A canary rollout declared with Argo Rollouts (a Kubernetes controller). Each `setWeight` shifts traffic; `analysis` runs metric queries; failure aborts and restores the stable version.",
    code: {
      language: "yaml",
      filename: "rollout.yaml",
      code: `apiVersion: argoproj.io/v1alpha1
kind: Rollout
metadata:
  name: checkout
spec:
  replicas: 10
  strategy:
    canary:
      canaryService: checkout-canary
      stableService: checkout-stable
      trafficRouting:
        nginx:
          stableIngress: checkout
      steps:
        - setWeight: 5
        - pause: { duration: 10m }
        - analysis:
            templates:
              - templateName: error-rate-and-latency
        - setWeight: 25
        - pause: { duration: 10m }
        - setWeight: 50
        - pause: { duration: 10m }
        # after the last step the rollout is fully promoted
  selector:
    matchLabels: { app: checkout }
  template:
    metadata:
      labels: { app: checkout }
    spec:
      containers:
        - name: checkout
          image: ghcr.io/acme/checkout:2.4.0`,
    },
  },

  examples: [
    {
      id: "blue-green-switch",
      title: "Blue-green cutover by switching a Service selector",
      level: "basic",
      language: "bash",
      code: `# Blue (v1) is live; green (v2) has been deployed alongside it.
kubectl get deploy -l app=shop
# shop-blue    10/10   ghcr.io/acme/shop:1.8.0
# shop-green   10/10   ghcr.io/acme/shop:1.9.0

# Smoke-test green through its private Service
curl -fsS http://shop-green.internal/healthz

# Cut over: the public Service now selects green pods
kubectl patch service shop -p '{"spec":{"selector":{"app":"shop","color":"green"}}}'

# Rollback is the same command with "blue"
# kubectl patch service shop -p '{"spec":{"selector":{"app":"shop","color":"blue"}}}'`,
      explanation: "Both colours run at full capacity. The switch is a single, atomic API change: new connections go to green immediately. Blue keeps running untouched, so rolling back is the same one-line operation. Once green is confirmed healthy, blue is scaled down or reused for the next release.",
    },
    {
      id: "rolling-timeline",
      title: "Version mix during a rolling update",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// 4 replicas, replace one at a time (maxSurge 1, maxUnavailable 0)
let oldCount = 4;
let newCount = 0;
let step = 0;
console.log("step 0: v1=" + oldCount + " v2=" + newCount);
while (oldCount > 0) {
  newCount += 1;                    // surge: start one new pod
  oldCount -= 1;                    // once it is ready, stop one old pod
  step += 1;
  const share = Math.round((newCount / (oldCount + newCount)) * 100);
  console.log("step " + step + ": v1=" + oldCount + " v2=" + newCount + " (" + share + "% of traffic on v2)");
}`,
      expectedOutput: `step 0: v1=4 v2=0
step 1: v1=3 v2=1 (25% of traffic on v2)
step 2: v1=2 v2=2 (50% of traffic on v2)
step 3: v1=1 v2=3 (75% of traffic on v2)
step 4: v1=0 v2=4 (100% of traffic on v2)`,
      explanation: "During steps 1 to 3, both versions serve traffic: that is version skew. If v2 changed an API response shape, clients load-balanced across both versions would see inconsistent results. A rolling update is a coarse canary whose traffic share is tied to replica count, which is why dedicated canary tools decouple traffic weight from replica count.",
    },
    {
      id: "canary-analysis",
      title: "Automated canary analysis",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function analyse(baseline, canary) {
  const rate = (m) => m.errors / m.requests;
  if (canary.requests < 500) return "continue (not enough data)";
  if (rate(canary) - rate(baseline) > 0.01) return "rollback (error rate)";
  if (canary.p95Ms > baseline.p95Ms * 1.2) return "rollback (latency)";
  return "promote";
}

const baseline = { requests: 20000, errors: 40, p95Ms: 180 }; // 0.2% errors
console.log(analyse(baseline, { requests: 120, errors: 0, p95Ms: 175 }));
console.log(analyse(baseline, { requests: 1000, errors: 3, p95Ms: 190 }));
console.log(analyse(baseline, { requests: 1000, errors: 25, p95Ms: 182 }));
console.log(analyse(baseline, { requests: 1000, errors: 2, p95Ms: 260 }));`,
      expectedOutput: `continue (not enough data)
promote
rollback (error rate)
rollback (latency)`,
      explanation: "The canary is compared with a baseline measured over the same window. The first call has too few requests to judge. The second is within tolerance (0.3% vs 0.2% errors, 190ms vs a 216ms limit). The third has 2.5% errors (more than one percentage point worse), and the fourth is 44% slower at p95. Real systems run this check repeatedly and use statistical tests (for example Mann-Whitney in Kayenta) rather than a single comparison.",
    },
    {
      id: "progressive-steps",
      title: "Real-world: a progressive delivery state machine",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const steps = [5, 25, 50, 100];

function runRollout(results) {           // one analysis result per step
  const history = [];
  for (let i = 0; i < steps.length; i++) {
    history.push(steps[i]);
    if (results[i] === "fail") {
      history.push(0);                    // abort: all traffic back to stable
      return { outcome: "rolled back at " + steps[i] + "%", history };
    }
  }
  return { outcome: "promoted", history };
}

console.log(runRollout(["pass", "pass", "pass", "pass"]));
console.log(runRollout(["pass", "fail"]));`,
      expectedOutput: `{ outcome: 'promoted', history: [ 5, 25, 50, 100 ] }
{ outcome: 'rolled back at 25%', history: [ 5, 25, 0 ] }`,
      explanation: "This is the core loop of tools such as Argo Rollouts and Flagger: shift weight, wait, analyse, then advance or abort. In the second run, only 25% of users were ever exposed to the faulty version, and for a single analysis window. With a recreate deployment the same bug would have hit everyone.",
    },
  ],

  visualization: {
    id: "cicd-pipeline",
    caption: "Follow a release through the deploy stage. Switch between strategies and notice where traffic moves gradually (canary, rolling) and where it flips at once (blue-green). Inject a failure during the canary step and watch traffic return to the stable version.",
  },

  internals: `### Where traffic is actually shifted

- **Replica-based** (plain Kubernetes rolling update): the Service load-balances across all ready pods, so the traffic share equals the ratio of new to total ready pods. You cannot send 1% to a canary without running 100 pods.
- **Weight-based**: a proxy (Envoy in Istio/Linkerd-style meshes, NGINX ingress canary annotations, Gateway API \`HTTPRoute\` backend weights, AWS ALB weighted target groups) splits requests by percentage independently of replica count.
- **Header/cookie-based**: route only internal users or a specific header (\`x-canary: always\`) to the canary for testing before any public exposure.

### What a canary controller does each step

1. Updates the router weight.
2. Starts an *AnalysisRun* that executes metric queries (for example PromQL) every interval.
3. Each measurement is compared with success/failure conditions; too many failures mark the analysis failed.
4. On failure, the controller sets the weight back to 0, scales the canary down and marks the rollout *Degraded*; on success it proceeds.

### Sticky sessions

With weighted routing a user can bounce between versions on every request. If that matters (UI changes), use consistent hashing on a user id or cookie so each user sticks to one version.`,

  mistakes: [
    {
      title: "Treating a rolling update as risk-free",
      explanation: "A rolling update still exposes every user to the new version within minutes, and rollback is another full rollout. Without readiness probes and automated health gates, a broken version rolls out completely. Use canary analysis for risky changes.",
    },
    {
      title: "Canary decisions on too little data",
      explanation: "Promoting after 50 requests with zero errors means nothing statistically; rolling back after 1 error in 30 requests is noise. Set a minimum sample size and compare against a concurrent baseline.",
      wrong: { language: "javascript", code: `if (canary.errors === 0) promote(); // after 2 minutes, 37 requests` },
      right: { language: "javascript", code: `if (canary.requests < 500) waitLonger();
else if (errorRate(canary) - errorRate(baseline) > 0.01) rollback();
else promote();` },
    },
    {
      title: "Blue-green with an incompatible schema change",
      explanation: "Both colours share the database. If green's migration renames a column, blue breaks the moment the migration runs, and switching back no longer helps. Use expand/contract migrations so the schema works for both versions.",
    },
    {
      title: "Comparing the canary with historical metrics",
      explanation: "Traffic at 3 a.m. differs from traffic at noon. Comparing canary metrics with yesterday's numbers produces false alarms and missed regressions. Compare canary and baseline over the same window.",
    },
  ],

  bestPractices: [
    "Default to rolling updates with readiness probes for stateless services; escalate to canary for high-risk or high-traffic changes.",
    "Automate canary analysis with a concurrent baseline, minimum sample sizes and both technical and business metrics.",
    "Keep every release backward compatible with the previous version (APIs, messages, schema) because versions overlap.",
    "Make rollback a rehearsed, one-command (or automatic) operation and test it regularly.",
    "Drain connections gracefully: respect termination grace periods and stop accepting new requests before shutting down.",
    "Separate deploy from release with feature flags so a deployment never has to carry a risky behaviour change alone.",
  ],

  interview: [
    {
      question: "Compare blue-green and canary deployments.",
      answer: "Blue-green runs two complete environments and switches 100% of traffic at once; rollback is instant but costs double capacity and every user sees the new version immediately after the switch. Canary sends a small share of real traffic to the new version and increases it gradually based on metrics; the blast radius is small and analysis can be automated, but it needs weighted routing, enough traffic for statistics and tolerance for version skew.",
      level: "intermediate",
    },
    {
      question: "What is version skew and how do you deal with it?",
      answer: "During rolling and canary deployments two versions serve traffic simultaneously, and clients, caches, queues and databases see both. Every change must be backward and forward compatible across adjacent versions: additive API changes, tolerant readers, versioned messages and expand/contract schema migrations. Sticky routing can keep a given user on one version.",
      level: "advanced",
    },
    {
      question: "When would you deliberately choose a recreate deployment?",
      answer: "When downtime is acceptable and simplicity matters (dev environments, internal batch tools), or when two versions must never run concurrently, for example a singleton worker, a license-limited process or a change that is not compatible with the previous version and cannot be made so.",
      level: "beginner",
    },
    {
      question: "How would you design automated canary analysis?",
      answer: "Run a baseline (old version) and canary side by side with equal small traffic shares, collect metrics over the same window, require a minimum sample, and compare relative error rate, latency percentiles, saturation and key business metrics against thresholds or statistical tests. Evaluate repeatedly at each weight step; on failure, set weight to zero automatically and alert. Tools like Argo Rollouts, Flagger and Kayenta implement this.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "canary-decision",
      title: "Canary analysis: promote, continue or roll back",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`canaryDecision(baseline, canary, policy)\`. \`baseline\` and \`canary\` are \`{ requests, errors, p95Ms }\`. \`policy\` is \`{ minRequests, maxErrorRateDelta, maxLatencyRatio }\`. Return:

- \`"continue"\` if \`canary.requests < policy.minRequests\`;
- \`"rollback"\` if the canary error rate minus the baseline error rate is **greater than** \`maxErrorRateDelta\` (rates are errors / requests);
- \`"rollback"\` if \`canary.p95Ms\` is **greater than** \`baseline.p95Ms * maxLatencyRatio\`;
- otherwise \`"promote"\`.

Treat a baseline with 0 requests as a 0 error rate.`,
      requirements: ["Check sample size first", "Compare error rates as a difference", "Compare latency as a ratio", "Handle 0 baseline requests"],
      input: `canaryDecision({ requests: 10000, errors: 20, p95Ms: 200 }, { requests: 800, errors: 2, p95Ms: 210 }, { minRequests: 500, maxErrorRateDelta: 0.01, maxLatencyRatio: 1.2 })`,
      expectedOutput: `"promote"`,
      starter: `function canaryDecision(baseline, canary, policy) {
  return canary.errors === 0 ? "promote" : "rollback";
}
`,
      hints: [
        "Write a helper `rate(m)` that returns `m.requests === 0 ? 0 : m.errors / m.requests`.",
        "Return early in the order: sample size, error rate, latency.",
        "Use strict `>` comparisons, so values exactly at the threshold still promote.",
      ],
      tests: [
        { description: "healthy canary is promoted", call: `canaryDecision({ requests: 10000, errors: 20, p95Ms: 200 }, { requests: 800, errors: 2, p95Ms: 210 }, { minRequests: 500, maxErrorRateDelta: 0.01, maxLatencyRatio: 1.2 })`, expected: "promote" },
        { description: "too few requests", call: `canaryDecision({ requests: 10000, errors: 20, p95Ms: 200 }, { requests: 100, errors: 0, p95Ms: 150 }, { minRequests: 500, maxErrorRateDelta: 0.01, maxLatencyRatio: 1.2 })`, expected: "continue" },
        { description: "error rate regression", call: `canaryDecision({ requests: 10000, errors: 20, p95Ms: 200 }, { requests: 1000, errors: 40, p95Ms: 190 }, { minRequests: 500, maxErrorRateDelta: 0.01, maxLatencyRatio: 1.2 })`, expected: "rollback" },
        { description: "latency regression", call: `canaryDecision({ requests: 10000, errors: 20, p95Ms: 200 }, { requests: 1000, errors: 1, p95Ms: 300 }, { minRequests: 500, maxErrorRateDelta: 0.01, maxLatencyRatio: 1.2 })`, expected: "rollback" },
        { description: "latency exactly at the limit promotes", call: `canaryDecision({ requests: 1000, errors: 0, p95Ms: 100 }, { requests: 1000, errors: 0, p95Ms: 150 }, { minRequests: 10, maxErrorRateDelta: 0.01, maxLatencyRatio: 1.5 })`, expected: "promote", hidden: true },
        { description: "empty baseline treated as 0% errors", call: `canaryDecision({ requests: 0, errors: 0, p95Ms: 100 }, { requests: 1000, errors: 50, p95Ms: 90 }, { minRequests: 10, maxErrorRateDelta: 0.01, maxLatencyRatio: 1.5 })`, expected: "rollback", hidden: true },
      ],
      solution: `function canaryDecision(baseline, canary, policy) {
  const rate = (m) => (m.requests === 0 ? 0 : m.errors / m.requests);
  if (canary.requests < policy.minRequests) return "continue";
  if (rate(canary) - rate(baseline) > policy.maxErrorRateDelta) return "rollback";
  if (canary.p95Ms > baseline.p95Ms * policy.maxLatencyRatio) return "rollback";
  return "promote";
}`,
      explanation: "The order matters: without enough data any decision is noise, so the function waits. Error rates are compared as an absolute difference because a baseline near 0% would make ratios explode; latency is compared as a ratio because absolute milliseconds mean different things for different services. Production tools add repeated measurements, statistical tests and business metrics on top of this skeleton.",
    },
    {
      kind: "code",
      id: "progressive-rollout",
      title: "Progressive rollout with a failure budget",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`progressiveRollout(weights, measurements, maxFailures)\`. \`weights\` is the list of traffic percentages (e.g. \`[5, 25, 50, 100]\`). \`measurements[i]\` is an array of booleans for step \`i\` (true = a passing analysis measurement). A step **fails** when the number of \`false\` measurements in it is **greater than** \`maxFailures\`.

Return \`{ status, history }\`: \`history\` lists each weight that was applied in order; if a step fails, append \`0\` and set \`status\` to \`"aborted"\`, stopping immediately. If all steps pass, \`status\` is \`"promoted"\`. A step with no measurements array counts as passing.`,
      requirements: ["Apply weights in order", "Count failing measurements per step", "Abort by appending 0", "Missing measurements pass"],
      input: `progressiveRollout([5, 25, 100], [[true, true], [true, false, false], [true]], 1)`,
      expectedOutput: `{ status: "aborted", history: [5, 25, 0] }`,
      starter: `function progressiveRollout(weights, measurements, maxFailures) {
  return { status: "promoted", history: weights };
}
`,
      hints: [
        "Loop over weights with an index; push the weight into history first.",
        "`(measurements[i] || []).filter((m) => !m).length` counts failures.",
        "When failures exceed the budget, push 0 and return immediately.",
      ],
      tests: [
        { description: "aborts on the second step", call: `progressiveRollout([5, 25, 100], [[true, true], [true, false, false], [true]], 1)`, expected: { status: "aborted", history: [5, 25, 0] } },
        { description: "promotes when all steps pass", call: `progressiveRollout([10, 50, 100], [[true], [true, false], [true]], 1)`, expected: { status: "promoted", history: [10, 50, 100] } },
        { description: "zero tolerance aborts on first failure", call: `progressiveRollout([1, 100], [[false]], 0)`, expected: { status: "aborted", history: [1, 0] } },
        { description: "missing measurements pass", call: `progressiveRollout([20, 100], [], 0)`, expected: { status: "promoted", history: [20, 100] }, hidden: true },
      ],
      solution: `function progressiveRollout(weights, measurements, maxFailures) {
  const history = [];
  for (let i = 0; i < weights.length; i++) {
    history.push(weights[i]);
    const failures = (measurements[i] || []).filter((m) => !m).length;
    if (failures > maxFailures) {
      history.push(0);
      return { status: "aborted", history };
    }
  }
  return { status: "promoted", history };
}`,
      explanation: "Each step is exposed first and judged afterwards, which is why the failing weight still appears in the history: those users really did see the new version during the analysis window. A small failure budget (Argo Rollouts calls it `failureLimit`) tolerates a single noisy measurement without letting a real regression through.",
    },
    {
      kind: "self-check",
      id: "choose-strategy",
      title: "Pick a strategy for each scenario",
      difficulty: "medium",
      language: "text",
      prompt: `For each scenario, choose recreate, rolling, blue-green or canary and justify it in one or two sentences:

1. A payment API serving 3,000 requests per second; a new fraud-scoring library is being introduced.
2. A nightly batch job that must never run twice at the same time.
3. A government tax portal where a release must switch at exactly 09:00 on filing day and must be reversible instantly.
4. An internal admin dashboard with 15 users, stateless, behind a Kubernetes Deployment.`,
      requirements: ["One strategy per scenario", "Justification mentions risk, capacity or compatibility"],
      hints: ["High traffic plus risky change suggests measuring on real users.", "'Never two versions at once' rules out overlapping strategies."],
      checklist: [
        "1 → canary: high traffic gives statistically meaningful signal quickly and limits the blast radius of a risky change",
        "2 → recreate: it guarantees no overlap between old and new versions",
        "3 → blue-green: the switch is atomic and can be scheduled; switching back is instant",
        "4 → rolling: zero downtime at negligible cost; canary analysis would lack traffic",
        "Each answer mentions a trade-off (cost, version skew, downtime or data needs)",
      ],
      solution: `1. Canary. 3,000 rps gives enough data within minutes to compare error rate and latency against a baseline, and a fraud-scoring bug would hurt only a few percent of payments before automatic rollback.
2. Recreate. Stopping the old version before starting the new one guarantees the job never runs concurrently; brief unavailability is irrelevant for a nightly batch.
3. Blue-green. Green is deployed and verified ahead of time; at 09:00 the router flips atomically, and flipping back restores the old version instantly. Requires double capacity for the day.
4. Rolling. Zero downtime with no extra infrastructure; 15 users do not produce enough traffic for meaningful canary analysis.`,
      explanation: "Strategy choice follows from three questions: can two versions overlap, how much traffic is there to measure, and how fast must rollback be? Matching those answers to each strategy's trade-offs gives the choices above.",
    },
  ],

  quiz: [
    {
      id: "q-instant-rollback",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which strategy offers the fastest rollback by switching traffic back to an environment that is still running the previous version?",
      options: ["Recreate", "Rolling", "Blue-green", "Big bang"],
      answer: 2,
      explanation: "In blue-green, the previous environment keeps running after the switch, so rollback is a router change.",
    },
    {
      id: "q-skew",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "During a rolling update, users can be served by both the old and the new version within the same session.",
      answer: true,
      explanation: "Requests are load-balanced across all ready pods, old and new, unless sticky routing is used. Changes must be compatible across adjacent versions.",
    },
    {
      id: "q-canary-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const base = { requests: 10000, errors: 10 };
const canary = { requests: 2000, errors: 30 };
const delta = canary.errors / canary.requests - base.errors / base.requests;
console.log(delta > 0.01 ? "rollback" : "promote");` },
      options: ["rollback", "promote"],
      answer: 0,
      explanation: "The canary error rate is 30 / 2000 = 0.015 (1.5%) and the baseline is 10 / 10000 = 0.001 (0.1%). The difference, 0.014 (1.4 percentage points), exceeds the 0.01 threshold, so it prints `rollback`.",
    },
    {
      id: "q-recreate-when",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A queue consumer must never have two versions processing messages at the same time. Which strategy fits?",
      options: ["Canary", "Rolling", "Recreate", "Blue-green with gradual traffic shift"],
      answer: 2,
      explanation: "Only recreate guarantees the old version is fully stopped before the new version starts.",
    },
    {
      id: "q-canary-requirements",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "What does reliable automated canary analysis need? (Select all that apply)",
      options: ["A baseline measured over the same time window", "A minimum number of requests before deciding", "A full second copy of production", "Automatic traffic rollback on failure"],
      answers: [0, 1, 3],
      explanation: "Canaries need concurrent baselines, enough data and automated action. A full second environment is a blue-green requirement, not a canary one.",
    },
  ],

  recap: [
    "Recreate: simple, downtime, no overlap. Rolling: no downtime, version skew, slow rollback.",
    "Blue-green: two environments, atomic switch, instant rollback, double capacity, shared database caveats.",
    "Canary: small real-traffic exposure, automated analysis against a concurrent baseline, gradual promotion.",
    "Every overlapping strategy requires backward/forward compatible changes.",
    "Weighted routing decouples traffic share from replica count.",
    "Choose by downtime tolerance, overlap constraints, traffic volume and rollback speed.",
  ],

  flashcards: [
    { id: "fc-blue-green", kind: "definition", front: "Blue-green deployment", back: "Run the new version in a full parallel environment, switch all traffic at once, keep the old one for instant rollback." },
    { id: "fc-canary", kind: "definition", front: "Canary release", back: "Send a small share of real traffic to the new version, compare its metrics with a baseline, increase gradually or roll back." },
    { id: "fc-skew", kind: "concept", front: "Version skew", back: "Two versions serving traffic at the same time during a rollout; requires compatible changes." },
    { id: "fc-blast", kind: "concept", front: "Blast radius", back: "The share of users or systems affected if a change is bad; canaries minimise it." },
    { id: "fc-canary-mistake", kind: "mistake", front: "Canary promoted after 40 requests with 0 errors. Problem?", back: "No statistical significance; require a minimum sample and compare against a concurrent baseline." },
  ],

  references: [
    { label: "Martin Fowler: BlueGreenDeployment", url: "https://martinfowler.com/bliki/BlueGreenDeployment.html" },
    { label: "Martin Fowler: CanaryRelease", url: "https://martinfowler.com/bliki/CanaryRelease.html" },
    { label: "Kubernetes: Deployments (rolling update)", url: "https://kubernetes.io/docs/concepts/workloads/controllers/deployment/" },
    { label: "Argo Rollouts documentation", url: "https://argoproj.github.io/argo-rollouts/" },
    { label: "Google SRE Workbook: Canarying Releases", url: "https://sre.google/workbook/canarying-releases/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 6: Feature flags and dark launches                                  */
/* -------------------------------------------------------------------------- */

const featureFlags: Lesson = {
  slug: "feature-flags-dark-launches",
  title: "Feature Flags and Dark Launches: Separating Deploy from Release",
  level: "intermediate",
  minutes: 35,
  summary: "Use feature flags to ship code dark, roll features out by percentage with stable hashing, switch them off instantly, test new paths with shadow traffic, and keep flag debt under control.",
  objectives: [
    "Explain the difference between deploying code and releasing a feature",
    "Classify flags (release, experiment, ops/kill switch, permission) and their lifetimes",
    "Implement deterministic percentage rollouts with consistent hashing",
    "Run a dark launch with shadow traffic and compare results",
    "Prevent flag debt with ownership and expiry",
  ],
  keyConcepts: ["Deploy vs release", "Feature flag / toggle", "Release toggle", "Experiment toggle", "Ops toggle / kill switch", "Permission toggle", "Percentage rollout", "Consistent hashing / bucketing", "Dark launch", "Shadow traffic", "Flag debt", "OpenFeature"],

  what: `A **feature flag** (feature toggle) is a runtime condition that chooses between code paths without redeploying:

\`\`\`js
if (flags.isEnabled("new-checkout", user)) renderNewCheckout();
else renderOldCheckout();
\`\`\`

Flags decouple two events that used to be the same:

- **Deploy**: putting new code on production servers (a technical event, owned by engineering).
- **Release**: exposing behaviour to users (a business event that can be gradual, targeted and reversible).

A **dark launch** goes one step further: the new code path runs in production on real traffic, but its results are **not shown to users**. It is used to test performance and correctness under real load before anyone depends on it.`,

  why: `Without flags, every merge to trunk that contains half-finished work is a risk, which pushes teams back to long-lived branches. Every release is also all-or-nothing: if the new checkout has a bug, the only fix is a rollback or hotfix deployment, which takes minutes to hours.

Flags enable:

- **Trunk-based development** with incomplete features merged but switched off.
- **Progressive delivery**: internal users → 1% → 10% → 100%, independently of deployments.
- **Instant mitigation**: a **kill switch** disables a misbehaving feature in seconds, without a deploy.
- **Experimentation**: A/B tests that measure the business impact of a change.
- **Targeting**: beta customers, specific regions or paid tiers.`,

  how: `A flag system has three parts:

1. **Flag definitions** in a store (a SaaS such as LaunchDarkly or Unleash, an internal service, or a config file): key, variations, default, targeting rules and rollout percentages.
2. An **SDK** in each service that keeps the definitions in memory (fetched at start-up and updated by streaming or polling) and evaluates flags **locally** in microseconds, with a safe fallback value if the store is unreachable.
3. An **evaluation context**: user id, tenant, country, app version … used by targeting rules.

**Evaluation order** is typically: flag off → default; individual targets → their variation; rules in order (for example \`country == "DE"\`); otherwise the percentage rollout. A percentage rollout is computed by **hashing** a stable key (\`flagKey + ":" + userId\`) to a bucket from 0 to 99 and enabling the flag when \`bucket < percentage\`. The same user always lands in the same bucket, so their experience is stable, and raising the percentage only *adds* users.`,

  subtopics: [
    {
      title: "Types of flags and their lifetimes",
      body: `Pete Hodgson's classification (published on martinfowler.com) is the standard vocabulary:

| Type | Purpose | Lifetime | Changes |
|---|---|---|---|
| **Release toggle** | Hide incomplete or untested features | Days to weeks, then delete | Per deployment / rollout |
| **Experiment toggle** | A/B and multivariate tests | Weeks (length of the experiment) | Per request, by cohort |
| **Ops toggle / kill switch** | Disable expensive or risky features under load or failure | Short-lived, or long-lived for kill switches | Instantly, by operators |
| **Permission toggle** | Entitlements: premium features, beta programmes | Long-lived (part of the product) | Per user/tenant |

The type determines where the flag should live, who may change it and when it must be removed.`,
    },
    {
      title: "Percentage rollouts with stable bucketing",
      body: `Choosing randomly per request (\`Math.random() < 0.1\`) makes a user flip between old and new UI on every page load and makes experiment data meaningless. Instead, hash a stable identifier:

\`\`\`text
bucket = hash(flagKey + ":" + userId) mod 100
enabled = bucket < rolloutPercentage
\`\`\`

Properties:

- **Deterministic**: same user, same flag → same bucket, across servers and restarts, with no stored state.
- **Monotonic**: users enabled at 10% stay enabled at 20% (their bucket is still below the threshold).
- **Independent per flag**: including the flag key in the hash means the 10% for one flag is a different 10% from another, so the same unlucky users are not always the guinea pigs.

Bucket by the unit that should see a consistent experience: user id for UI features, tenant/account id for B2B features, device id for logged-out users.`,
    },
    {
      title: "Kill switches and operational flags",
      body: `A **kill switch** turns off a feature or dependency instantly when it misbehaves: disable recommendations when the recommendation service is slow, disable a new payment provider when its error rate spikes. Good kill switches:

- Default to the **safe** state if the flag service is unreachable.
- Are tested regularly (flip them in staging and in game days).
- Are documented in runbooks so on-call engineers know they exist.

Kill switches are one of the fastest mitigations available, often faster than any rollback, which directly improves failed deployment recovery time.`,
    },
    {
      title: "Dark launches and shadow traffic",
      body: `In a **dark launch**, production requests also exercise the new path, but users only see the old result:

- **In-process**: call both implementations, return the old result, compare and log differences (GitHub's open-source \`Scientist\` library popularised this "experiment" pattern).
- **Shadow (mirrored) traffic**: a proxy or service mesh copies requests to the new service and discards its responses (Istio \`mirror\`, NGINX \`mirror\`).

Dark launches reveal performance problems, mismatched results and capacity needs under real load. Caveats: shadowed requests must not cause **side effects** (double charges, duplicate emails, writes to shared data), and they double the load on downstream dependencies.`,
    },
    {
      title: "Flag debt and lifecycle",
      body: `Every flag doubles the number of code paths it touches; ten interacting flags create 1,024 combinations nobody has tested. Stale flags also become dangerous: Knight Capital's 2012 incident, which lost about 440 million dollars in 45 minutes, involved repurposing an old flag that reactivated dead code on a server that had not been updated.

Controls:

- Every release flag gets an **owner** and an **expiry date** when created.
- Track flags in code and in the flag store; CI can fail when a flag is past expiry or when code references a deleted flag.
- Remove the flag and the losing code path as part of finishing the feature ("definition of done").
- Use a vendor-neutral API such as **OpenFeature** (a CNCF project) to avoid locking code to one provider.`,
    },
  ],

  syntax: {
    body: "Evaluating a flag through the OpenFeature server SDK for Node.js. The provider (vendor or in-house) is configured once; application code only uses the neutral client API with a safe default.",
    code: {
      language: "typescript",
      code: `import { OpenFeature } from "@openfeature/server-sdk";

await OpenFeature.setProviderAndWait(new MyFlagProvider());
const flags = OpenFeature.getClient("checkout-service");

export async function checkout(req: Request, user: { id: string; country: string }) {
  const context = { targetingKey: user.id, country: user.country };

  // false is the safe default if the provider is unreachable
  const useNewCheckout = await flags.getBooleanValue("new-checkout", false, context);

  return useNewCheckout ? newCheckout(req) : legacyCheckout(req);
}`,
    },
  },

  examples: [
    {
      id: "bucketing",
      title: "Deterministic bucketing with a hash",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// FNV-1a 32-bit: a small, fast, well-distributed string hash
function fnv1a(str) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

const bucket = (flag, userId) => fnv1a(flag + ":" + userId) % 100;

for (const user of ["alice", "bob", "carol", "dave"]) {
  const b = bucket("new-checkout", user);
  console.log(user + " -> bucket " + b + ", enabled at 10%: " + (b < 10));
}`,
      expectedOutput: `alice -> bucket 2, enabled at 10%: true
bob -> bucket 93, enabled at 10%: false
carol -> bucket 99, enabled at 10%: false
dave -> bucket 4, enabled at 10%: true`,
      explanation: "Every server computes the same bucket for the same user with no shared state. `Math.imul` performs 32-bit multiplication, and `>>> 0` keeps the result an unsigned 32-bit integer. Production SDKs use the same idea with hashes such as MurmurHash3 or SHA-1.",
    },
    {
      id: "rollout-distribution",
      title: "Distribution and monotonicity of a percentage rollout",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function fnv1a(str) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}
const bucket = (flag, id) => fnv1a(flag + ":" + id) % 100;

const users = Array.from({ length: 10000 }, (_, i) => "user-" + i);
for (const pct of [10, 25, 50]) {
  const enabled = users.filter((u) => bucket("new-checkout", u) < pct).length;
  console.log(pct + "% rollout -> " + enabled + " of 10000 users");
}

// Raising 10% -> 20% never removes anyone who already had the feature
const stays = users
  .filter((u) => bucket("new-checkout", u) < 10)
  .every((u) => bucket("new-checkout", u) < 20);
console.log("monotonic:", stays);`,
      expectedOutput: `10% rollout -> 1002 of 10000 users
25% rollout -> 2495 of 10000 users
50% rollout -> 5002 of 10000 users
monotonic: true`,
      explanation: "The hash spreads users evenly, so each percentage enables almost exactly that share of users. Because the threshold only grows, a user's bucket that was below 10 is also below 20: nobody loses the feature as the rollout expands. That stability is essential for user experience and for clean experiment data.",
    },
    {
      id: "targeting-rules",
      title: "Evaluation order: kill switch, targets, rules, rollout",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function evaluate(flag, ctx, bucketOf) {
  if (!flag.on) return { value: flag.offValue, reason: "OFF" };
  if (flag.targets[ctx.userId] !== undefined) {
    return { value: flag.targets[ctx.userId], reason: "TARGET" };
  }
  for (const rule of flag.rules) {
    if (ctx[rule.attribute] === rule.equals) return { value: rule.value, reason: "RULE" };
  }
  const enabled = bucketOf(ctx.userId) < flag.rolloutPercent;
  return { value: enabled, reason: "ROLLOUT" };
}

const flag = {
  on: true,
  offValue: false,
  targets: { "qa-bot": true, "vip-42": false },
  rules: [{ attribute: "plan", equals: "internal", value: true }],
  rolloutPercent: 20,
};
const fakeBucket = (id) => ({ "u-1": 7, "u-2": 64 })[id] ?? 50;

console.log(evaluate(flag, { userId: "qa-bot", plan: "free" }, fakeBucket));
console.log(evaluate(flag, { userId: "u-9", plan: "internal" }, fakeBucket));
console.log(evaluate(flag, { userId: "u-1", plan: "free" }, fakeBucket));
console.log(evaluate(flag, { userId: "u-2", plan: "free" }, fakeBucket));
console.log(evaluate({ ...flag, on: false }, { userId: "qa-bot" }, fakeBucket));`,
      expectedOutput: `{ value: true, reason: 'TARGET' }
{ value: true, reason: 'RULE' }
{ value: true, reason: 'ROLLOUT' }
{ value: false, reason: 'ROLLOUT' }
{ value: false, reason: 'OFF' }`,
      explanation: "Turning the flag off overrides everything, which is what makes it a kill switch. Explicit targets beat rules, and rules beat the percentage rollout. Returning a *reason* alongside the value (as OpenFeature does) makes evaluations debuggable and lets analytics separate experiment users from targeted ones.",
    },
    {
      id: "dark-launch",
      title: "Real-world: a dark launch comparing two implementations",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Old and new tax calculators; users always get the old result.
const oldTax = (order) => Math.round(order.total * 0.2 * 100) / 100;
const newTax = (order) =>
  order.country === "DE" ? Math.round(order.total * 0.19 * 100) / 100 : oldTax(order);

const mismatches = [];
function taxFor(order) {
  const control = oldTax(order);
  try {
    const candidate = newTax(order);          // dark: computed, never returned
    if (candidate !== control) mismatches.push({ id: order.id, control, candidate });
  } catch (err) {
    mismatches.push({ id: order.id, error: err.message });
  }
  return control;
}

const orders = [
  { id: 1, total: 100, country: "FR" },
  { id: 2, total: 50, country: "DE" },
  { id: 3, total: 10, country: "IT" },
];
console.log(orders.map(taxFor));
console.log(mismatches);`,
      expectedOutput: `[ 20, 10, 2 ]
[ { id: 2, control: 10, candidate: 9.5 } ]`,
      explanation: "Users always receive the control result, so behaviour is unchanged, while every real order also exercises the candidate. The mismatch log shows where the new implementation differs (here, intentionally, for Germany's 19% VAT), letting the team confirm differences are expected before releasing. Exceptions in the candidate are caught so a dark launch can never break the user's request.",
    },
  ],

  internals: `### How SDKs evaluate flags quickly

Server-side SDKs download the full ruleset at start-up and keep it in memory. Updates arrive through **server-sent events** or polling, typically within seconds. Evaluation is a local function call (microseconds), so flags can be checked on hot paths. If the flag service is unreachable, the SDK keeps the last known ruleset; if it never received one, it returns the **default value passed in code**, which is why defaults must be the safe choice.

Client-side (browser/mobile) SDKs usually receive **pre-evaluated** values for one user instead of the full rules, so targeting rules and other users' data are not exposed to the client.

### Hash-based bucketing details

Vendors hash a combination such as \`flagKey.salt.userId\` (the salt lets you re-randomise cohorts for a new experiment), map the hash to a large integer range (for example 0 to 99,999 for 0.001% granularity) and compare it with cumulative variation weights. Multivariate flags split the range: variation A for 0 to 33,333, B for 33,334 to 66,666, and so on.

### Shadow traffic in a service mesh

Istio's \`VirtualService\` \`mirror\` field sends a copy of each request to another destination asynchronously; the mirror's response is discarded and the \`Host\` header gets a \`-shadow\` suffix so the receiving service can detect shadow traffic and suppress side effects.`,

  mistakes: [
    {
      title: "Random per-request rollout",
      explanation: "Using `Math.random()` flips users between experiences on every request and corrupts experiment results. Hash a stable identifier instead.",
      wrong: { language: "javascript", code: `if (Math.random() < 0.1) showNewCheckout();` },
      right: { language: "javascript", code: `if (fnv1a("new-checkout:" + user.id) % 100 < 10) showNewCheckout();` },
    },
    {
      title: "Unsafe defaults",
      explanation: "If the flag service is unreachable, the SDK returns the default from code. A default of `true` for an unfinished feature releases it to everyone during an outage.",
      wrong: { language: "typescript", code: `const enabled = await flags.getBooleanValue("beta-billing", true, ctx);` },
      right: { language: "typescript", code: `const enabled = await flags.getBooleanValue("beta-billing", false, ctx);` },
    },
    {
      title: "Never removing release flags",
      explanation: "Stale flags multiply code paths, confuse readers and can be re-enabled by accident. Give each flag an owner and expiry, and delete it plus the dead branch once the rollout reaches 100%.",
    },
    {
      title: "Dark launches with side effects",
      explanation: "Mirrored requests that send emails, charge cards or write to shared tables cause real damage. Strip side effects in shadow mode or point shadow traffic at isolated dependencies.",
    },
  ],

  bestPractices: [
    "Separate deploy from release: merge and deploy behind a flag, then release progressively.",
    "Bucket by a stable identifier that matches the experience unit (user, account, device) and include the flag key in the hash.",
    "Default every flag to the safe value in code and test the behaviour when the flag service is unreachable.",
    "Classify flags by type; give release flags an owner and expiry date and remove them promptly.",
    "Provide documented, regularly tested kill switches for risky dependencies.",
    "Use a vendor-neutral API (OpenFeature) and record evaluation reasons for debugging and analytics.",
  ],

  interview: [
    {
      question: "What is the difference between deploying and releasing?",
      answer: "Deploying installs a new version of code in an environment; releasing makes a behaviour available to users. Feature flags decouple them: code can be deployed dark and released later, gradually or to specific users, and unreleased without a deploy.",
      level: "beginner",
    },
    {
      question: "How do you implement a stable percentage rollout?",
      answer: "Hash a stable key such as `flagKey + userId` to a bucket in a fixed range (0–99 or larger), and enable when the bucket is below the percentage. It is deterministic across servers, needs no state, and is monotonic: increasing the percentage only adds users. Including the flag key decorrelates cohorts between flags.",
      level: "intermediate",
    },
    {
      question: "What is a dark launch and what are its risks?",
      answer: "Running a new code path on real production traffic without exposing its results to users, either in-process (compute both, return the old one) or via mirrored traffic. It validates performance and correctness under real load. Risks: side effects from duplicated requests (writes, payments, emails), extra load on dependencies, and leaking data to a service that is not production-ready.",
      level: "intermediate",
    },
    {
      question: "How do feature flags create technical debt and how do you manage it?",
      answer: "Each flag adds branches and untested combinations; stale flags confuse readers and can be accidentally re-enabled. Manage with flag types and expected lifetimes, owners and expiry dates, automated reports or CI checks for expired flags, and removing the flag and dead code as part of finishing a feature.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "percentage-rollout",
      title: "Implement a deterministic percentage rollout",
      difficulty: "medium",
      language: "javascript",
      prompt: "Using the provided `fnv1a` hash, write `isEnabled(flagKey, userId, percentage)` that returns `true` when `fnv1a(flagKey + \":\" + userId) % 100` is **less than** `percentage`. Percentages are integers 0–100: 0 must never enable anyone and 100 must enable everyone.",
      requirements: ["Use the hash of `flagKey + \":\" + userId`", "Bucket in the range 0–99", "Enabled when bucket < percentage", "Same inputs always give the same result"],
      input: `isEnabled("new-checkout", "alice", 10)`,
      expectedOutput: "true",
      starter: `function fnv1a(str) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function isEnabled(flagKey, userId, percentage) {
  // Random choice: not stable between calls
  return Math.random() * 100 < percentage && false;
}
`,
      hints: [
        "Compute `const bucket = fnv1a(flagKey + \":\" + userId) % 100;`.",
        "Return `bucket < percentage`.",
        "With buckets 0–99, `< 0` is never true and `< 100` is always true.",
      ],
      tests: [
        { description: "alice is in bucket 2 for new-checkout", call: `isEnabled("new-checkout", "alice", 10)`, expected: true },
        { description: "bob is in bucket 93", call: `isEnabled("new-checkout", "bob", 50)`, expected: false },
        { description: "100% enables everyone", call: `["a", "b", "c", "d", "e"].every((u) => isEnabled("x", u, 100))`, expected: true },
        { description: "0% enables nobody", call: `["a", "b", "c", "d", "e"].some((u) => isEnabled("x", u, 0))`, expected: false },
        { description: "about 25% of 10,000 users", call: `(() => { let n = 0; for (let i = 0; i < 10000; i++) if (isEnabled("search-v2", "u" + i, 25)) n++; return n > 2300 && n < 2700; })()`, expected: true, hidden: true },
        { description: "monotonic when raising 10% to 20%", call: `Array.from({ length: 2000 }, (_, i) => "u" + i).filter((u) => isEnabled("f", u, 10)).every((u) => isEnabled("f", u, 20))`, expected: true, hidden: true },
      ],
      solution: `function fnv1a(str) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function isEnabled(flagKey, userId, percentage) {
  const bucket = fnv1a(flagKey + ":" + userId) % 100;
  return bucket < percentage;
}`,
      explanation: "Hashing makes the decision a pure function of flag and user, so it is identical on every server and every request, with no storage. The modulo maps the 32-bit hash into 100 roughly equal buckets, so `percentage` buckets enable roughly that share of users. Because the comparison threshold only increases during a rollout, users who already had the feature keep it.",
    },
    {
      kind: "code",
      id: "expired-flags",
      title: "Flag debt report",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `staleFlags(flags, today)` where each flag is `{ key, type, expires }` (`expires` is an ISO date string `YYYY-MM-DD`, or `null`) and `today` is an ISO date string. Return the keys of flags of type `\"release\"` or `\"experiment\"` whose `expires` date is **before** `today`, sorted alphabetically. Ops and permission flags are never reported, and flags with `null` expiry of type release/experiment **are** reported (they should have had an expiry).",
      requirements: ["Only release and experiment flags", "Expired means expires < today", "Missing expiry counts as stale", "Sort the result"],
      input: `staleFlags([{ key: "new-nav", type: "release", expires: "2026-01-01" }, { key: "kill-recs", type: "ops", expires: null }], "2026-03-01")`,
      expectedOutput: `["new-nav"]`,
      starter: `function staleFlags(flags, today) {
  return flags.filter((f) => f.expires !== null && f.expires < today).map((f) => f.key);
}
`,
      hints: [
        "ISO dates in `YYYY-MM-DD` form compare correctly as strings.",
        "Filter by type first, then by `expires === null || expires < today`.",
      ],
      tests: [
        { description: "reports an expired release flag, ignores ops", call: `staleFlags([{ key: "new-nav", type: "release", expires: "2026-01-01" }, { key: "kill-recs", type: "ops", expires: null }], "2026-03-01")`, expected: ["new-nav"] },
        { description: "missing expiry on a release flag is stale", call: `staleFlags([{ key: "b", type: "release", expires: null }, { key: "a", type: "experiment", expires: "2025-12-31" }], "2026-01-01")`, expected: ["a", "b"] },
        { description: "not yet expired", call: `staleFlags([{ key: "x", type: "experiment", expires: "2026-05-01" }], "2026-05-01")`, expected: [] },
        { description: "permission flags never reported", call: `staleFlags([{ key: "premium", type: "permission", expires: "2020-01-01" }], "2026-01-01")`, expected: [], hidden: true },
      ],
      solution: `function staleFlags(flags, today) {
  return flags
    .filter((f) => f.type === "release" || f.type === "experiment")
    .filter((f) => f.expires === null || f.expires < today)
    .map((f) => f.key)
    .sort();
}`,
      explanation: "Short-lived flag types must have a planned end; long-lived kill switches and entitlements are part of the product. Running a check like this in CI (or a weekly report) turns flag clean-up from good intentions into a visible, owned task.",
    },
    {
      kind: "self-check",
      id: "rollout-plan",
      title: "Plan a flag-driven release",
      difficulty: "medium",
      language: "text",
      prompt: "Your team is replacing the search backend. Write a release plan using flags and a dark launch: phases, who sees what, which metrics gate each phase, how to abort, and when the flag is deleted.",
      requirements: ["Phases from dark launch to 100%", "Gating metrics", "Abort mechanism", "Clean-up"],
      hints: ["Start with no user seeing results from the new backend.", "Internal users are a cheap first audience."],
      checklist: [
        "Phase 1 is a dark launch (shadow or in-process comparison) with no user-visible change and no side effects",
        "Mismatch rate and latency of the new backend are measured before exposing users",
        "Exposure grows through internal users, then small percentages with stable bucketing by user id",
        "Each phase has explicit gating metrics (error rate, p95 latency, search click-through or conversion)",
        "Abort = turning the flag off (kill switch), documented in the runbook",
        "The flag has an owner and expiry; the old backend code and flag are removed after 100% plus a soak period",
      ],
      solution: `Phase 0: deploy search-v2 code behind flag "search-v2" (default false). Owner: search team, expiry: 6 weeks.
Phase 1 (dark launch, 1 week): every query also calls v2 asynchronously; results are compared and logged, never shown. Gate: < 2% result mismatch after fixes, v2 p95 < 300ms at full shadow load.
Phase 2: enable for employees (rule plan == "internal"). Gate: no P1 bugs for 3 days.
Phase 3: 5% → 25% → 50% rollout bucketed by user id, 2 days each. Gate: error rate not worse than v1 by more than 0.5 pp, p95 within 10%, search click-through not lower than v1 by more than 1%.
Abort: flip "search-v2" off (kill switch); runbook link in the on-call doc; takes effect within seconds.
Phase 4: 100% for 1 week soak, then delete the flag, the v1 client code and the comparison logging.`,
      explanation: "A good plan proves the new system under real load before anyone depends on it, expands exposure only when metrics allow, keeps a one-step abort, and ends with deleting the flag so it does not become debt.",
    },
  ],

  quiz: [
    {
      id: "q-deploy-release",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "With feature flags, code can be deployed to production without being released to users.",
      answer: true,
      explanation: "The flag keeps the new path disabled; releasing becomes a configuration change rather than a deployment.",
    },
    {
      id: "q-flag-type",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which flag type is expected to be long-lived?",
      options: ["Release toggle", "Experiment toggle", "Permission toggle", "Dark-launch toggle"],
      answer: 2,
      explanation: "Permission toggles implement entitlements (premium features, beta programmes) and are part of the product. Release and experiment toggles should be removed after the rollout or experiment.",
    },
    {
      id: "q-random-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Users complain that the new checkout appears and disappears between page loads. What is the bug?",
      code: { language: "javascript", code: `const showNew = Math.random() * 100 < rolloutPercent;` },
      options: ["rolloutPercent is too low", "The decision is random per request instead of based on a stable hash of the user", "Math.random is not available on servers", "The flag should default to true"],
      answer: 1,
      explanation: "Bucket by hashing a stable identifier so each user gets a consistent experience.",
    },
    {
      id: "q-default",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "The flag service is down when a new server starts. What value does an SDK typically return for a flag?",
      options: ["true", "The default value passed in code", "It throws and the request fails", "The value from a random other flag"],
      answer: 1,
      explanation: "SDKs fall back to the last known ruleset or, if none, the default given in code. That is why defaults must be the safe choice.",
    },
    {
      id: "q-shadow",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Copying production requests to a new service and discarding its responses is called ______ traffic (one word).",
      accepted: ["shadow", "mirrored", "mirror"],
      explanation: "Shadow (mirrored) traffic exercises a new service under real load without affecting users.",
    },
  ],

  recap: [
    "Feature flags separate deploy (technical) from release (business).",
    "Flag types: release, experiment, ops/kill switch, permission; each has a different lifetime.",
    "Percentage rollouts hash `flagKey:userId` into buckets: deterministic, stateless and monotonic.",
    "SDKs evaluate locally from cached rules; code defaults must be safe.",
    "Dark launches test new paths on real traffic without exposing results; avoid side effects.",
    "Flags are debt: owners, expiry dates and prompt removal.",
  ],

  flashcards: [
    { id: "fc-flag", kind: "definition", front: "Feature flag", back: "A runtime condition that switches code paths without a deployment." },
    { id: "fc-bucket", kind: "syntax", front: "Stable percentage rollout formula", back: "`hash(flagKey + \":\" + userId) % 100 < percentage`" },
    { id: "fc-kill", kind: "concept", front: "Kill switch", back: "An ops flag that disables a feature or dependency instantly when it misbehaves; defaults to the safe state." },
    { id: "fc-dark", kind: "definition", front: "Dark launch", back: "Running new code on real traffic without showing its results to users, to validate correctness and performance." },
    { id: "fc-flag-debt", kind: "mistake", front: "Why delete release flags after rollout?", back: "They multiply untested code paths and can be re-enabled by accident (see Knight Capital, 2012)." },
  ],

  references: [
    { label: "Pete Hodgson: Feature Toggles (martinfowler.com)", url: "https://martinfowler.com/articles/feature-toggles.html" },
    { label: "OpenFeature specification", url: "https://openfeature.dev/specification/" },
    { label: "Martin Fowler: DarkLaunching", url: "https://martinfowler.com/bliki/DarkLaunching.html" },
    { label: "Istio: Traffic mirroring", url: "https://istio.io/latest/docs/tasks/traffic-management/mirroring/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 7: Rollbacks and database migrations                                */
/* -------------------------------------------------------------------------- */

const rollbacksAndMigrations: Lesson = {
  slug: "rollbacks-and-migrations",
  title: "Rollbacks, Roll-Forwards and Database Migrations in Pipelines",
  level: "advanced",
  minutes: 40,
  summary: "Recover from bad releases quickly by redeploying immutable artefacts, decide between rolling back and rolling forward, and change database schemas without downtime using the expand/contract pattern.",
  objectives: [
    "Distinguish rollback, roll-forward and feature-flag mitigation, and pick the right one",
    "Explain why immutable, versioned artefacts make rollbacks reliable",
    "Apply the expand/contract (parallel change) pattern to schema changes",
    "Run migrations safely in a pipeline: ordering, locking and backward compatibility",
    "Identify migration operations that are unsafe during zero-downtime deploys",
  ],
  keyConcepts: ["Rollback", "Roll forward", "Immutable artefacts", "Expand/contract", "Parallel change", "Backward-compatible schema", "Online migrations", "Lock timeouts", "Backfill", "Migration ordering"],

  what: `A **rollback** returns production to a previous known-good version. A **roll-forward** fixes the problem by deploying a new version (a revert commit or hotfix) through the normal pipeline. Turning off a **feature flag** is a third option that changes behaviour without any deployment.

Code is easy to roll back because it is stateless: redeploy the previous artefact. **Data is not**: once a migration has dropped a column or rewritten values, the previous code version may no longer work, and the data may be gone. The **expand/contract** pattern (also called *parallel change*) splits every breaking schema change into backward-compatible steps, so at every moment both the current and the previous application version work with the schema, and rollbacks stay safe.`,

  why: `Teams that deploy frequently must be able to undo a deployment in minutes. Two things usually stand in the way:

1. **Non-reproducible artefacts**: if "the previous version" means rebuilding last week's commit, the rebuild may pull different dependencies or fail entirely.
2. **Coupled schema changes**: a release that renames a column and updates the code in one step cannot be rolled back. The old code expects the old column name, and with rolling deployments old and new code even run *at the same time* against the same database.

Many serious outages are caused by migrations: a table lock on a large table blocks all writes for minutes, or a destructive change makes rollback impossible. Pipeline design and migration discipline turn these into routine, reversible steps.`,

  how: `**Rollback mechanics.** Every build produces an immutable artefact (an image tagged with the commit SHA and identified by digest). The deployment system records which artefact is live. Rolling back means re-pointing the environment at the previous artefact: \`kubectl rollout undo\`, re-running the deploy job with an older digest, or switching blue-green colours. No rebuild happens.

**Expand/contract for a column rename** (\`users.name\` → \`users.full_name\`):

1. **Expand**: add \`full_name\` (nullable). Deploy code that writes to **both** columns and reads from \`name\`.
2. **Migrate**: backfill \`full_name\` from \`name\` in small batches.
3. **Switch reads**: deploy code that reads \`full_name\` (still writing both).
4. **Stop old writes**: deploy code that only uses \`full_name\`.
5. **Contract**: in a later release, drop \`name\`.

Each step is a separate deployment that is compatible with the version before it, so any single step can be rolled back.

**In the pipeline**, migrations run as their own step *before* the new code rolls out (expand migrations are compatible with the old code), with lock timeouts, and contract migrations run only once no running version needs the old structure.`,

  subtopics: [
    {
      title: "Rollback vs roll forward vs flag off",
      body: `| Option | Speed | When to use | Watch out for |
|---|---|---|---|
| **Flag off** | Seconds | Bug is inside a flagged feature | Only works if the change was flagged |
| **Rollback** (redeploy previous artefact) | Minutes | Bad release, previous version known good, schema compatible | Data written by the new version must be readable by the old one |
| **Roll forward** (revert commit or hotfix through the pipeline) | Pipeline duration | Schema already changed, fix is small and obvious, or rollback is unsafe | Pressure to skip tests; keep the pipeline fast so this is viable |

A good default: **mitigate first** (flag off or rollback) to stop user impact, then **fix forward** calmly. Teams with fast, trusted pipelines roll forward more often because a revert commit reaches production in minutes.`,
    },
    {
      title: "Immutable, versioned artefacts",
      body: `Rollback is only as reliable as your ability to reproduce the previous release exactly:

- Tag images with the **commit SHA** and deploy by **digest** (\`app@sha256:...\`), never by a mutable tag such as \`latest\`.
- Keep enough previous artefacts in the registry (retention policies must not delete the last N production releases).
- Record each deployment (environment, artefact digest, commit, time, who/what triggered it); GitHub environments and Kubernetes \`Deployment\` revision history both provide this.
- Keep configuration versioned alongside artefacts, so rolling back the code also restores matching configuration.`,
    },
    {
      title: "Expand/contract (parallel change)",
      body: `The pattern applies to any breaking change of a shared contract: database columns, API fields, message schemas, cache formats.

- **Expand**: add the new structure next to the old one; nothing is removed.
- **Migrate**: move data and clients to the new structure gradually; write to both where needed.
- **Contract**: remove the old structure once nothing uses it.

Unsafe vs safe equivalents:

| Unsafe in one step | Safe sequence |
|---|---|
| Rename column | Add new column → dual-write → backfill → switch reads → stop old writes → drop old |
| Change column type | Add new typed column → dual-write/backfill → switch → drop old |
| Add \`NOT NULL\` column without default | Add nullable (or with default) → backfill → add constraint (validate separately) |
| Drop column still read by the previous version | Stop reading it in release N → drop it in release N+1 |`,
    },
    {
      title: "Running migrations in the pipeline",
      body: `Practical rules for automated migrations (examples use PostgreSQL 17):

- **Run migrations as a dedicated step or job** before rolling out new code (for example a Kubernetes \`Job\` or a pipeline step using the release artefact), not on every application start, where many replicas would race.
- **Serialise**: migration tools (Flyway, Liquibase, Prisma Migrate, Rails/Django migrations) take a lock on their history table so only one runner applies migrations.
- **Set timeouts**: \`SET lock_timeout = '5s'\` so a migration that cannot get its lock fails fast instead of queueing behind a long query while blocking every other query behind it.
- **Avoid long locks**: \`CREATE INDEX CONCURRENTLY\` instead of \`CREATE INDEX\` (which blocks writes); add foreign keys and check constraints as \`NOT VALID\` and \`VALIDATE\` them separately.
- **Backfill in batches** with small transactions, outside the deploy critical path.
- **Lint migrations in CI**: tools such as \`squawk\` (PostgreSQL) or \`strong_migrations\` (Rails) flag dangerous operations in pull requests.`,
    },
  ],

  syntax: {
    body: "A deploy job that runs migrations with a lock timeout before rolling out the already-built image, and a manual rollback workflow that redeploys a chosen digest.",
    code: {
      language: "yaml",
      filename: ".github/workflows/deploy.yml",
      code: `jobs:
  migrate:
    runs-on: ubuntu-latest
    environment: production
    steps:
      - name: Apply expand migrations (compatible with the running version)
        run: |
          docker run --rm -e DATABASE_URL -e PGOPTIONS="-c lock_timeout=5s" \\
            "$IMAGE" npx prisma migrate deploy
        env:
          IMAGE: \${{ needs.build.outputs.image }}   # same digest as the app
          DATABASE_URL: \${{ secrets.DATABASE_URL }}
  rollout:
    needs: migrate
    runs-on: ubuntu-latest
    environment: production
    steps:
      - run: kubectl set image deploy/shop shop="$IMAGE" && kubectl rollout status deploy/shop --timeout=5m
        env:
          IMAGE: \${{ needs.build.outputs.image }}

# .github/workflows/rollback.yml
# on:
#   workflow_dispatch:
#     inputs:
#       digest: { description: "Image digest to restore (sha256:...)", required: true }
# jobs:
#   rollback:
#     runs-on: ubuntu-latest
#     environment: production
#     steps:
#       - run: kubectl set image deploy/shop shop="ghcr.io/acme/shop@$DIGEST"
#         env: { DIGEST: "\${{ inputs.digest }}" }`,
    },
  },

  examples: [
    {
      id: "rename-expand-contract",
      title: "A column rename split into expand and contract migrations",
      level: "basic",
      language: "sql",
      code: `-- Release 1 (expand): add the new column; old code ignores it
ALTER TABLE users ADD COLUMN full_name text;

-- Release 1 code writes both name and full_name.
-- Backfill job, in batches of 10,000 rows:
UPDATE users SET full_name = name
WHERE id IN (
  SELECT id FROM users WHERE full_name IS NULL AND name IS NOT NULL LIMIT 10000
);

-- Release 2: code reads full_name, still writes both.
-- Release 3: code writes only full_name.

-- Release 4 (contract): nothing reads name any more
ALTER TABLE users DROP COLUMN name;`,
      explanation: "At every point, the version currently running and the version before it both work with the schema. If release 2 misbehaves, rolling back to release 1 is safe because `name` is still populated. The destructive `DROP COLUMN` happens only after two releases have proven that nothing depends on the old column.",
    },
    {
      id: "rollback-commands",
      title: "Rolling back without rebuilding",
      level: "intermediate",
      language: "bash",
      code: `# Kubernetes keeps ReplicaSet history for Deployments
kubectl rollout history deployment/shop
# REVISION  CHANGE-CAUSE
# 14        image ghcr.io/acme/shop@sha256:4be1... (commit 9f2c1ab)
# 15        image ghcr.io/acme/shop@sha256:a07d... (commit 3e81d0c)

kubectl rollout undo deployment/shop              # back to revision 14
kubectl rollout undo deployment/shop --to-revision=12
kubectl rollout status deployment/shop --timeout=5m

# Roll forward instead: revert the bad commit and let the pipeline ship it
git revert --no-edit 3e81d0c && git push origin main`,
      explanation: "`rollout undo` re-applies the pod template of an earlier revision, which references an existing image digest, so nothing is rebuilt. The roll-forward path goes through the normal pipeline, which keeps the history linear and tested, but takes as long as the pipeline does.",
    },
    {
      id: "compat-check",
      title: "Checking which versions can run against a schema",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Each release declares the schema versions it works with.
const releases = [
  { id: "r40", schemaMin: 10, schemaMax: 11 },
  { id: "r41", schemaMin: 11, schemaMax: 12 }, // expand: adds full_name (schema 12)
  { id: "r42", schemaMin: 12, schemaMax: 13 }, // contract: drops name (schema 13)
];

function compatible(release, schema) {
  return schema >= release.schemaMin && schema <= release.schemaMax;
}

for (const schema of [11, 12, 13]) {
  const ok = releases.filter((r) => compatible(r, schema)).map((r) => r.id);
  console.log("schema " + schema + ": " + ok.join(", "));
}`,
      expectedOutput: `schema 11: r40, r41
schema 12: r41, r42
schema 13: r42`,
      explanation: "With expand/contract, every schema version is compatible with two consecutive releases, so a rolling deployment (old and new running together) works and rolling back one release is always possible. After the contract migration to schema 13, rolling back to r41 is no longer safe: that is exactly when the old column has to be truly unused.",
    },
    {
      id: "pipeline-order",
      title: "Real-world: ordering migrations around a deploy",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Expand migrations run before the rollout, contract migrations after
// the previous version is fully gone (often in the next release).
const migrations = [
  { id: "0042_add_full_name", phase: "expand" },
  { id: "0043_index_full_name_concurrently", phase: "expand" },
  { id: "0039_drop_legacy_flags", phase: "contract" },
];

const plan = [
  ...migrations.filter((m) => m.phase === "expand").map((m) => "migrate " + m.id),
  "rollout new version (old + new run together)",
  "verify health and wait for old pods to terminate",
  ...migrations.filter((m) => m.phase === "contract").map((m) => "migrate " + m.id),
];
plan.forEach((step, i) => console.log(i + 1 + ". " + step));`,
      expectedOutput: `1. migrate 0042_add_full_name
2. migrate 0043_index_full_name_concurrently
3. rollout new version (old + new run together)
4. verify health and wait for old pods to terminate
5. migrate 0039_drop_legacy_flags`,
      explanation: "Expand migrations are safe for the currently running version, so they go first. Contract migrations remove things only the old version used, so they must wait until no old instance is left, and only if the team accepts that rolling back past this point is no longer possible.",
    },
  ],

  internals: `### Why some DDL is dangerous in PostgreSQL

Most \`ALTER TABLE\` forms take an **ACCESS EXCLUSIVE** lock, which conflicts with every other lock, including plain \`SELECT\`. The statement itself may be fast, but it must first **wait** for running transactions on the table to finish, and while it waits, every new query on that table queues behind it. A migration stuck behind one slow analytics query can therefore block all traffic. \`lock_timeout\` bounds that wait.

- Since PostgreSQL 11, \`ADD COLUMN ... DEFAULT <constant>\` no longer rewrites the table; the default is stored in the catalog. Volatile defaults (\`DEFAULT gen_random_uuid()\`) still rewrite it.
- \`CREATE INDEX\` blocks writes for the whole build; \`CREATE INDEX CONCURRENTLY\` does not, but cannot run inside a transaction block and can leave an \`INVALID\` index if it fails.
- \`ALTER COLUMN TYPE\` usually rewrites the table under an exclusive lock.
- Adding \`NOT NULL\` scans the table; on PostgreSQL 12+ an existing validated \`CHECK (col IS NOT NULL)\` constraint lets it skip the scan.

### How migration tools track state

Tools keep a history table (\`flyway_schema_history\`, \`_prisma_migrations\`, \`django_migrations\`) recording each applied migration and checksum, and take an advisory or table lock while running, so concurrent pipeline runs cannot apply the same migration twice.

### What Kubernetes keeps for rollback

Each change to a Deployment's pod template creates a new ReplicaSet; old ReplicaSets are kept (scaled to zero) up to \`revisionHistoryLimit\` (default 10). \`rollout undo\` scales an old ReplicaSet back up using the normal rolling update.`,

  mistakes: [
    {
      title: "Renaming a column in one release",
      explanation: "Old pods (during a rolling update) and the previous version (after a rollback) query the old name and fail. Use expand/contract across several releases.",
      wrong: { language: "sql", code: `ALTER TABLE users RENAME COLUMN name TO full_name;` },
      right: { language: "sql", code: `ALTER TABLE users ADD COLUMN full_name text;
-- dual-write, backfill, switch reads ... drop name in a later release` },
    },
    {
      title: "Creating an index on a large table without CONCURRENTLY",
      explanation: "A plain `CREATE INDEX` blocks inserts, updates and deletes for the duration of the build, which on a large table can be many minutes.",
      wrong: { language: "sql", code: `CREATE INDEX orders_customer_idx ON orders (customer_id);` },
      right: { language: "sql", code: `SET lock_timeout = '5s';
CREATE INDEX CONCURRENTLY orders_customer_idx ON orders (customer_id);` },
    },
    {
      title: "Running migrations on application start-up",
      explanation: "With 20 replicas starting at once, every pod races to migrate, start-up becomes slow and a failing migration crash-loops the whole fleet. Run migrations once, as a pipeline step or a dedicated job, before the rollout.",
    },
    {
      title: "Rolling back by rebuilding an old commit",
      explanation: "Rebuilding can resolve different dependency versions or fail because a base image or package disappeared. Redeploy the stored artefact by digest.",
    },
  ],

  bestPractices: [
    "Deploy immutable artefacts by digest and keep the last several production releases in the registry.",
    "Mitigate first (flag off or rollback), then fix forward through the normal pipeline.",
    "Make every schema change backward compatible with the currently running version; use expand/contract for breaking changes.",
    "Run migrations once per deploy, in a dedicated step, with `lock_timeout` and statement timeouts.",
    "Lint migrations in CI for dangerous operations (non-concurrent index builds, renames, type changes, `NOT NULL` without default).",
    "Rehearse rollback regularly so the procedure is known to work under pressure.",
  ],

  interview: [
    {
      question: "When would you roll forward instead of rolling back?",
      answer: "When rolling back is unsafe or slower: the release included a migration the old version cannot handle, data written by the new version would break the old one, or the fix is tiny and the pipeline is fast. Even then, first mitigate (feature flag off, traffic shift) if possible, then ship the fix through the normal tested pipeline.",
      level: "intermediate",
    },
    {
      question: "How do you rename a database column with zero downtime?",
      answer: "Expand/contract: add the new column; deploy code that writes both and reads the old; backfill in batches; deploy code that reads the new column; deploy code that writes only the new column; finally drop the old column in a later release. Each step is compatible with the previous version, so rolling updates and rollbacks keep working.",
      level: "advanced",
    },
    {
      question: "Why is `lock_timeout` important for migrations in PostgreSQL?",
      answer: "DDL usually needs an ACCESS EXCLUSIVE lock. If a long transaction holds a conflicting lock, the DDL waits, and every new query on the table queues behind the waiting DDL, causing an outage. `lock_timeout` makes the migration give up quickly so it can be retried later instead of blocking traffic.",
      level: "advanced",
    },
    {
      question: "What makes a rollback reliable?",
      answer: "Immutable, retained artefacts deployed by digest; recorded deployment history; versioned configuration; backward-compatible schema; and a rehearsed, ideally one-command or automated procedure.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "migration-linter",
      title: "Migration safety linter",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`unsafeOperations(ops)\` that returns the **indexes** of operations that are unsafe during a zero-downtime rolling deploy. Each op has a \`type\` and extra fields:

- \`addTable\`: always safe.
- \`addColumn\` \`{ nullable, hasDefault }\`: unsafe only if \`nullable\` is false **and** \`hasDefault\` is false.
- \`createIndex\` \`{ concurrently }\`: unsafe unless \`concurrently\` is true.
- \`dropColumn\` and \`dropTable\` \`{ contract }\`: unsafe unless \`contract\` is true (explicitly part of a contract release).
- \`renameColumn\` and \`changeColumnType\`: always unsafe.
- Any other type: unsafe (unknown operations need review).`,
      requirements: ["Return indexes in ascending order", "Apply each rule exactly", "Unknown types are unsafe"],
      input: `unsafeOperations([
  { type: "addTable" },
  { type: "addColumn", nullable: false, hasDefault: false },
  { type: "createIndex", concurrently: true },
  { type: "renameColumn" },
])`,
      expectedOutput: "[1, 3]",
      starter: `function unsafeOperations(ops) {
  const result = [];
  ops.forEach((op, i) => {
    if (op.type.startsWith("drop")) result.push(i);
  });
  return result;
}
`,
      hints: [
        "Write an `isSafe(op)` function with a `switch (op.type)`.",
        "Return the index when `!isSafe(op)`.",
        "Remember the default branch for unknown types.",
      ],
      tests: [
        { description: "mixed operations", call: `unsafeOperations([{ type: "addTable" }, { type: "addColumn", nullable: false, hasDefault: false }, { type: "createIndex", concurrently: true }, { type: "renameColumn" }])`, expected: [1, 3] },
        { description: "NOT NULL with default is safe", call: `unsafeOperations([{ type: "addColumn", nullable: false, hasDefault: true }, { type: "addColumn", nullable: true, hasDefault: false }])`, expected: [] },
        { description: "drops need a contract release", call: `unsafeOperations([{ type: "dropColumn", contract: false }, { type: "dropTable", contract: true }, { type: "dropColumn" }])`, expected: [0, 2] },
        { description: "non-concurrent index and type change", call: `unsafeOperations([{ type: "createIndex", concurrently: false }, { type: "changeColumnType" }])`, expected: [0, 1] },
        { description: "unknown operations are unsafe", call: `unsafeOperations([{ type: "truncateTable" }, { type: "addTable" }])`, expected: [0], hidden: true },
      ],
      solution: `function unsafeOperations(ops) {
  function isSafe(op) {
    switch (op.type) {
      case "addTable":
        return true;
      case "addColumn":
        return op.nullable === true || op.hasDefault === true;
      case "createIndex":
        return op.concurrently === true;
      case "dropColumn":
      case "dropTable":
        return op.contract === true;
      case "renameColumn":
      case "changeColumnType":
        return false;
      default:
        return false;
    }
  }
  const result = [];
  ops.forEach((op, i) => {
    if (!isSafe(op)) result.push(i);
  });
  return result;
}`,
      explanation: "Each rule encodes a compatibility or locking concern: renames and type changes break the running version; `NOT NULL` without a default breaks inserts from old code that does not know the column; non-concurrent index builds block writes; drops are only safe once nothing uses the object. Defaulting unknown operations to unsafe is the conservative choice a CI gate should make. Tools like squawk apply the same idea to real SQL.",
    },
    {
      kind: "code",
      id: "rollback-target",
      title: "Pick a safe rollback target",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`rollbackTarget(releases, currentId, schema)\`. \`releases\` is ordered **oldest to newest**: \`{ id, healthy, schemaMin, schemaMax }\`. Return the \`id\` of the **newest** release that is **older than** \`currentId\`, is \`healthy\`, and is compatible with the current database \`schema\` (\`schemaMin <= schema <= schemaMax\`). Return \`null\` if there is none or if \`currentId\` is not found.`,
      requirements: ["Only consider releases before the current one", "Skip unhealthy releases", "Respect schema compatibility", "Prefer the newest candidate"],
      input: `rollbackTarget([
  { id: "r1", healthy: true, schemaMin: 1, schemaMax: 2 },
  { id: "r2", healthy: false, schemaMin: 2, schemaMax: 3 },
  { id: "r3", healthy: true, schemaMin: 3, schemaMax: 3 },
], "r3", 2)`,
      expectedOutput: `"r1"`,
      starter: `function rollbackTarget(releases, currentId, schema) {
  const i = releases.findIndex((r) => r.id === currentId);
  return i > 0 ? releases[i - 1].id : null;
}
`,
      hints: [
        "Find the index of the current release first.",
        "Walk backwards from `index - 1` to 0.",
        "Return the first release that is healthy and schema-compatible.",
      ],
      tests: [
        { description: "skips an unhealthy release", call: `rollbackTarget([{ id: "r1", healthy: true, schemaMin: 1, schemaMax: 2 }, { id: "r2", healthy: false, schemaMin: 2, schemaMax: 3 }, { id: "r3", healthy: true, schemaMin: 3, schemaMax: 3 }], "r3", 2)`, expected: "r1" },
        { description: "previous release is fine", call: `rollbackTarget([{ id: "a", healthy: true, schemaMin: 5, schemaMax: 6 }, { id: "b", healthy: true, schemaMin: 6, schemaMax: 7 }], "b", 6)`, expected: "a" },
        { description: "schema already contracted: nothing compatible", call: `rollbackTarget([{ id: "a", healthy: true, schemaMin: 5, schemaMax: 6 }, { id: "b", healthy: true, schemaMin: 7, schemaMax: 7 }], "b", 7)`, expected: null },
        { description: "unknown current release", call: `rollbackTarget([{ id: "a", healthy: true, schemaMin: 1, schemaMax: 1 }], "zzz", 1)`, expected: null },
        { description: "never returns a newer release", call: `rollbackTarget([{ id: "a", healthy: true, schemaMin: 1, schemaMax: 1 }, { id: "b", healthy: true, schemaMin: 1, schemaMax: 1 }, { id: "c", healthy: true, schemaMin: 1, schemaMax: 1 }], "a", 1)`, expected: null, hidden: true },
      ],
      solution: `function rollbackTarget(releases, currentId, schema) {
  const index = releases.findIndex((r) => r.id === currentId);
  if (index === -1) return null;
  for (let i = index - 1; i >= 0; i--) {
    const r = releases[i];
    if (r.healthy && schema >= r.schemaMin && schema <= r.schemaMax) return r.id;
  }
  return null;
}`,
      explanation: "Walking backwards finds the newest acceptable candidate, which minimises the amount of good change you throw away. The schema check encodes the core lesson of expand/contract: a rollback is only safe if the old code can run against the database as it is now. When nothing qualifies, the right answer is to roll forward.",
    },
    {
      kind: "self-check",
      id: "type-change-plan",
      title: "Plan a zero-downtime column type change",
      difficulty: "hard",
      language: "sql",
      prompt: "`orders.amount` is an `integer` holding cents. The business needs `numeric(12,2)` in currency units in a new column `amount_decimal`, and the old column must eventually disappear. The table has 80 million rows and receives writes constantly. Write the migration plan as a sequence of releases with SQL and code changes for each.",
      requirements: ["Expand, migrate, contract phases", "Batched backfill", "Rollback safety at each release", "Lock safety"],
      hints: [
        "Never `ALTER COLUMN TYPE` on this table: it rewrites 80M rows under an exclusive lock.",
        "Code must dual-write before the backfill starts, or new rows will be missed.",
      ],
      checklist: [
        "Release 1 adds `amount_decimal numeric(12,2)` as nullable (no table rewrite) with `lock_timeout` set",
        "Release 1 code writes both columns (`amount_decimal = amount / 100.0`) and still reads `amount`",
        "Backfill runs in small batches (for example by id ranges) after dual-writing has started",
        "A later release switches reads to `amount_decimal`; rollback to the previous release still works because both columns are maintained",
        "The final contract release drops `amount` only after code stops writing it, and the plan notes that rollback beyond this point is no longer possible",
        "No step uses `ALTER COLUMN ... TYPE` on the large table",
      ],
      solution: `-- Release 1 (expand)
SET lock_timeout = '5s';
ALTER TABLE orders ADD COLUMN amount_decimal numeric(12,2);
-- Code: on every insert/update, write amount and amount_decimal = amount / 100.0; read amount.

-- Backfill job (after release 1 is fully rolled out), repeated until 0 rows:
UPDATE orders SET amount_decimal = amount / 100.0
WHERE id IN (SELECT id FROM orders WHERE amount_decimal IS NULL LIMIT 5000);

-- Release 2: code reads amount_decimal, still writes both. (Rollback to 1 is safe.)

-- Release 3: code writes only amount_decimal. Before deploying, make amount nullable so new inserts
-- from release 3 succeed:
ALTER TABLE orders ALTER COLUMN amount DROP NOT NULL;
-- (Rollback to 2 is safe because release 2 reads amount_decimal.)

-- Release 4 (contract), after release 3 has been stable:
SET lock_timeout = '5s';
ALTER TABLE orders DROP COLUMN amount;
-- Rolling back past this point requires a roll-forward instead.`,
      explanation: "Each release is compatible with the schema left by the previous one and the code of the previous release, so every individual deployment can be rolled back. The backfill starts after dual-writing so no rows are missed. The expensive type rewrite is replaced by a cheap nullable column addition plus batched updates.",
    },
  ],

  quiz: [
    {
      id: "q-rename",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A release renames `users.name` to `users.full_name` and updates the code in the same deploy. What breaks during the rolling update?",
      options: ["Nothing", "Old pods still running query `name` and fail", "Only new pods fail", "The rename is rejected by PostgreSQL"],
      answer: 1,
      explanation: "During a rolling update old and new versions run together. After the rename, old pods' queries reference a column that no longer exists. Rollback is also broken.",
    },
    {
      id: "q-concurrently",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "This migration ran on a 50-million-row table and checkout writes failed for 6 minutes. Why?",
      code: { language: "sql", code: `CREATE INDEX orders_status_idx ON orders (status);` },
      options: ["Indexes cannot be created on text columns", "A plain CREATE INDEX blocks writes until the build finishes", "The index name is too long", "It needed a transaction"],
      answer: 1,
      explanation: "Use `CREATE INDEX CONCURRENTLY`, which builds without blocking writes (it cannot run inside a transaction block).",
    },
    {
      id: "q-latest",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Deploying the `latest` image tag makes rollbacks reliable because it always points to a tested image.",
      answer: false,
      explanation: "`latest` is mutable: it changes with every push, so you cannot tell or restore exactly what was running. Deploy by commit-SHA tag or digest.",
    },
    {
      id: "q-contract-when",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "In expand/contract, when is it safe to run the contract (drop) migration?",
      options: [
        "In the same release as the expand",
        "Once no running version, and no version you might roll back to, uses the old structure",
        "Immediately after the backfill starts",
        "Never: old columns should be kept forever",
      ],
      answer: 1,
      explanation: "Dropping the old structure removes the ability to run (or roll back to) code that depends on it, so it must wait until that code is gone and the team accepts that rollback point.",
    },
    {
      id: "q-lock-timeout",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the statement so a migration gives up if it cannot get its lock within five seconds: `SET ______ = '5s';`",
      accepted: ["lock_timeout"],
      explanation: "`lock_timeout` limits how long a statement waits to acquire a lock, preventing a queued DDL from blocking all traffic.",
    },
  ],

  recap: [
    "Options when a release is bad: flag off (seconds), rollback (minutes), roll forward (pipeline time).",
    "Rollbacks depend on immutable artefacts deployed by digest and a recorded deploy history.",
    "Schema changes must be compatible with the running and previous versions.",
    "Expand → migrate → contract turns a breaking change into several safe releases.",
    "Run migrations once, before rollout, with lock timeouts; build indexes concurrently.",
    "After a contract migration, rollback past it is no longer possible: roll forward instead.",
  ],

  flashcards: [
    { id: "fc-expand-contract", kind: "definition", front: "Expand/contract (parallel change)", back: "Add the new structure, migrate clients and data while both exist, then remove the old structure in a later release." },
    { id: "fc-roll-forward", kind: "concept", front: "Roll forward", back: "Fixing production by deploying a new version (revert or hotfix) through the pipeline instead of redeploying an old artefact." },
    { id: "fc-index", kind: "syntax", front: "Build a PostgreSQL index without blocking writes", back: "`CREATE INDEX CONCURRENTLY idx ON t (col);` (not inside a transaction block)" },
    { id: "fc-migrate-start", kind: "mistake", front: "Why not run migrations on app start-up?", back: "Replicas race, start-up slows down and a failing migration crash-loops every pod. Run once in a pipeline step or job." },
    { id: "fc-digest", kind: "concept", front: "Why deploy by image digest?", back: "A digest is immutable, so you know exactly what runs and can redeploy the same bytes on rollback." },
  ],

  references: [
    { label: "Martin Fowler: ParallelChange", url: "https://martinfowler.com/bliki/ParallelChange.html" },
    { label: "PostgreSQL 17: ALTER TABLE", url: "https://www.postgresql.org/docs/17/sql-altertable.html" },
    { label: "PostgreSQL 17: CREATE INDEX (Building Indexes Concurrently)", url: "https://www.postgresql.org/docs/17/sql-createindex.html#SQL-CREATEINDEX-CONCURRENTLY" },
    { label: "Kubernetes: Rolling back a Deployment", url: "https://kubernetes.io/docs/concepts/workloads/controllers/deployment/#rolling-back-a-deployment" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const deploymentStrategiesModule: Module = {
  slug: "deployment-strategies",
  title: "Deployment Strategies, Feature Flags and Safe Rollbacks",
  level: "advanced",
  introduction: "Getting an artefact through CI is half the job; getting it into production without hurting users is the other half. This module compares recreate, rolling, blue-green and canary deployments, shows how feature flags and dark launches decouple deploy from release, and teaches the rollback and database-migration discipline that keeps every step reversible.",
  objectives: [
    "Choose a deployment strategy for a given risk, cost and compatibility profile",
    "Automate canary analysis and progressive delivery decisions",
    "Use feature flags with stable bucketing, kill switches and dark launches",
    "Roll back or roll forward safely using immutable artefacts",
    "Change database schemas with expand/contract migrations",
  ],
  lessons: [deploymentStrategies, featureFlags, rollbacksAndMigrations],
  quiz: [
    {
      id: "m3-mitigation",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A newly released recommendation widget (behind a flag) is causing timeouts on the product page. What is the fastest mitigation?",
      options: ["Roll back the deployment", "Turn off the flag (kill switch)", "Hotfix and redeploy", "Scale up the database"],
      answer: 1,
      explanation: "Flipping a flag takes effect in seconds without a deployment. Fix forward afterwards.",
    },
    {
      id: "m3-blue-green-db",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "Why does blue-green deployment not remove the need for backward-compatible database migrations?",
      options: [
        "Because blue and green normally share the same database",
        "Because blue-green is slower than canary",
        "Because migrations cannot run during blue-green",
        "It does remove the need",
      ],
      answer: 0,
      explanation: "Both colours usually use the same database; a schema change that breaks blue makes switching back impossible.",
    },
    {
      id: "m3-bucket",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "With hash-based bucketing, raising a rollout from 10% to 30% keeps every user who already had the feature.",
      answer: true,
      explanation: "A user's bucket is fixed; if it was below 10, it is below 30 as well.",
    },
    {
      id: "m3-canary-min",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A canary at 1% has served 60 requests with 1 error (1.7%) while the baseline is at 0.4%. What should the analysis do?",
      options: ["Roll back immediately", "Promote", "Continue collecting data until the minimum sample size is reached", "Switch to blue-green"],
      answer: 2,
      explanation: "60 requests are too few to distinguish a real regression from noise. Wait for the minimum sample, then decide.",
    },
    {
      id: "m3-unsafe-ops",
      format: "multiple",
      category: "bug",
      difficulty: "hard",
      prompt: "Which operations are unsafe in a single release during a rolling deploy? (Select all that apply)",
      options: [
        "`ALTER TABLE users RENAME COLUMN email TO email_address`",
        "`ALTER TABLE users ADD COLUMN nickname text`",
        "`CREATE INDEX users_email_idx ON users (email)` on a large table",
        "`CREATE TABLE audit_log (...)`",
      ],
      answers: [0, 2],
      explanation: "Renames break the running version; non-concurrent index builds block writes. Adding a nullable column or a new table is backward compatible.",
    },
  ],
  assignment: {
    title: "Progressive delivery for a sample service",
    brief: "Take a small HTTP service with a database and implement a safe release process for a change that both adds a feature and renames a column.",
    requirements: [
      "Put the new feature behind a flag with hash-based percentage rollout and a safe default",
      "Implement the column rename with expand/contract across at least three releases, with SQL migrations checked into the repository",
      "Add a canary or rolling deployment step with an automated health gate (error rate and latency thresholds)",
      "Provide a rollback workflow that redeploys a chosen image digest without rebuilding",
      "Add a CI check that fails on unsafe migration operations",
    ],
    acceptanceCriteria: [
      "At each release, the previous release still works against the database (demonstrate by rolling back)",
      "Increasing the flag percentage never removes the feature from users who had it",
      "An intentionally broken build is rolled back automatically by the health gate",
      "A pull request containing `RENAME COLUMN` is blocked by CI",
    ],
    stretchGoals: [
      "Add a dark launch that compares old and new implementations and logs mismatches",
      "Report the time from failure detection to recovery for each simulated incident",
    ],
  },
  summary: [
    "Strategies trade downtime, cost, rollback speed and version skew: recreate, rolling, blue-green, canary.",
    "Automated canary analysis compares against a concurrent baseline with minimum samples.",
    "Feature flags separate deploy from release; hash-based bucketing makes rollouts stable.",
    "Rollbacks need immutable artefacts; schema changes need expand/contract.",
    "Mitigate first (flag off, rollback), then fix forward.",
  ],
};

export default deploymentStrategiesModule;
