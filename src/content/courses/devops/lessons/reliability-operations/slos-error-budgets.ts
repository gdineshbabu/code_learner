import type { Lesson } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* SRE foundations: SLIs, SLOs, SLAs, error budgets and burn-rate alerting     */
/* -------------------------------------------------------------------------- */

const slosErrorBudgets: Lesson = {
  slug: "slos-error-budgets",
  title: "Site Reliability Engineering: SLIs, SLOs, Error Budgets and Burn-Rate Alerts",
  level: "intermediate",
  minutes: 45,
  summary: "Define reliability from the user's point of view with SLIs and SLOs, turn the gap to 100% into an error budget that balances features against stability, and alert on how fast that budget is burning instead of on raw thresholds.",
  objectives: [
    "Distinguish SLIs, SLOs and SLAs and choose good request-based SLIs",
    "Convert availability targets (\"nines\") into allowed downtime and allowed failures",
    "Explain error budgets and an error budget policy, and how they settle release-vs-stability arguments",
    "Design multiwindow, multi-burn-rate alerts and explain why they beat static thresholds",
    "Identify toil and reason about serial and redundant availability",
  ],
  keyConcepts: ["Site Reliability Engineering (SRE)", "SLI", "SLO", "SLA", "Error budget", "Error budget policy", "Burn rate", "Multiwindow alerting", "Toil", "Availability composition"],

  what: `**Site Reliability Engineering (SRE)** is the discipline, popularised by Google, of running production systems with software-engineering methods: reliability is measured, given an explicit target, and traded off deliberately against the speed of change.

Three terms form its vocabulary:

- **SLI (Service Level Indicator):** a measurement of user-visible behaviour, usually a ratio of good events to valid events, e.g. "the proportion of HTTP requests that returned a non-5xx response in under 300 ms".
- **SLO (Service Level Objective):** a target for an SLI over a time window, e.g. "99.9% of requests are good, measured over a rolling 30 days".
- **SLA (Service Level Agreement):** a *contract* with customers that states consequences (service credits, refunds) if a promised level is missed. SLAs are looser than internal SLOs so that you notice problems long before you owe money.

The gap between the SLO and 100% is the **error budget**: the amount of unreliability you are allowed to "spend" on deploys, experiments, maintenance and bad luck.`,

  why: `Without an explicit target, reliability discussions become opinion fights. Product wants to ship faster, operations wants to freeze changes, and nobody can say how reliable is *reliable enough*.

100% is the wrong target: it is impossibly expensive, users cannot tell 99.99% from 100% through their own flaky Wi-Fi, and it forbids change entirely. SLOs make the trade-off explicit: while budget remains, teams ship freely; when it is exhausted, the agreed **error budget policy** shifts effort to reliability work.

SLOs also fix alerting. Paging on "CPU > 80%" or "one 500 error" wakes people for things users never notice. Paging when the error budget is burning fast enough to be exhausted soon pages only for real user pain, which reduces alert fatigue and makes on-call sustainable.`,

  how: `1. **Pick the user journeys** that matter (load product page, checkout, API write).
2. **Choose SLIs** for each, measured as close to the user as practical (load balancer logs, or client-side), as \`good events / valid events\`.
3. **Set SLOs** from what users need and what the system currently achieves, over a rolling window (28 or 30 days is common).
4. **Compute the error budget**: \`1 − SLO\` of valid events. A 99.9% SLO over 10 million requests allows 10,000 bad requests.
5. **Alert on burn rate**: the speed at which the budget is consumed relative to the sustainable pace. A burn rate of 1 uses exactly the whole budget by the end of the window; 14.4 uses 2% of a 30-day budget in one hour.
6. **Apply the error budget policy** when budget runs low: freeze risky launches, prioritise fixes, run postmortems.
7. **Review SLOs periodically** and adjust targets that are too strict (constant pages, no shipping) or too loose (users complain while the SLO is green).`,

  subtopics: [
    {
      title: "Choosing good SLIs",
      body: `The SRE book recommends a small menu of SLI types per kind of system:

| System | Typical SLIs |
|---|---|
| Request/response (APIs, websites) | **availability** (non-error ratio), **latency** (ratio of requests faster than a threshold) |
| Data pipelines | **freshness** (data newer than X minutes), **correctness**, **coverage** |
| Storage | **durability**, availability, latency |

Express every SLI as a **ratio of good to valid events** so it lies between 0 and 100% and composes cleanly. Latency SLIs use thresholds ("< 300 ms"), not averages: an average hides the slow tail that users actually feel. Exclude invalid events explicitly (health checks, requests rejected with 4xx because the client was wrong), but count 429 and 5xx as bad because they are your fault.

Measure where users are: a load balancer or edge log sees failures that the application never logs, such as a crashed pod that returns nothing.`,
      code: {
        language: "text",
        code: `# PromQL: availability SLI over 30 days for the checkout API
sum(rate(http_requests_total{job="checkout", code!~"5.."}[30d]))
/
sum(rate(http_requests_total{job="checkout"}[30d]))

# Latency SLI: proportion of requests faster than 300 ms (histogram bucket le="0.3")
sum(rate(http_request_duration_seconds_bucket{job="checkout", le="0.3"}[30d]))
/
sum(rate(http_request_duration_seconds_count{job="checkout"}[30d]))`,
      },
    },
    {
      title: "Nines, downtime and availability composition",
      body: `Each extra nine cuts allowed failure tenfold:

| SLO | Downtime per 30 days | Per year |
|---|---|---|
| 99% | 7 h 12 min | 3.65 days |
| 99.9% | 43.2 min | 8.76 h |
| 99.95% | 21.6 min | 4.38 h |
| 99.99% | 4.32 min | 52.6 min |

**Serial dependencies multiply:** if a request needs the load balancer (99.95%), the app (99.9%) and the database (99.99%), the best possible availability is 0.9995 × 0.999 × 0.9999 ≈ 99.84%, lower than any single part. You cannot promise more than your critical dependencies allow.

**Redundancy helps:** two *independent* replicas at 99% each give 1 − 0.01 × 0.01 = 99.99%, but only if failures really are independent (different zones, no shared config push) and failover works.`,
    },
    {
      title: "Error budgets and the error budget policy",
      body: `The error budget turns reliability into a shared, measurable resource:

- Budget left → ship features, run experiments, do risky migrations.
- Budget exhausted → the **error budget policy** applies. A typical policy, agreed in writing by product and engineering *before* it is needed:
  1. Release freeze for everything except reliability fixes and security patches until the service is back within SLO over the window.
  2. A postmortem for any single incident consuming more than 20% of the budget.
  3. If one dependency caused the burn, its owners get the action items.

Budgets are rolling: bad days age out of a 30-day window. The policy is what makes SLOs more than a dashboard; without consequences, teams ignore the numbers.`,
    },
    {
      title: "Burn rate and multiwindow, multi-burn-rate alerts",
      body: `**Burn rate** = observed error ratio ÷ budgeted error ratio (\`1 − SLO\`). With a 99.9% SLO the budgeted ratio is 0.1%; an error ratio of 1.44% is a burn rate of 14.4.

Budget consumed in a window = burn rate × window length ÷ SLO period. The Google SRE Workbook recommends:

| Severity | Long window | Short window | Burn rate | Budget used |
|---|---|---|---|---|
| Page | 1 h | 5 min | 14.4 | 2% |
| Page | 6 h | 30 min | 6 | 5% |
| Ticket | 3 days | 6 h | 1 | 10% |

An alert fires only when **both** windows exceed the burn rate. The long window proves the problem is significant; the short window proves it is *still happening*, so the alert resets within minutes after a fix instead of firing for another hour.`,
      code: {
        language: "yaml",
        code: `# Prometheus rule (fast-burn page) for a 99.9% availability SLO
groups:
  - name: checkout-slo
    rules:
      - alert: CheckoutErrorBudgetFastBurn
        expr: |
          (
            job:slo_errors_per_request:ratio_rate1h{job="checkout"} > (14.4 * 0.001)
          and
            job:slo_errors_per_request:ratio_rate5m{job="checkout"} > (14.4 * 0.001)
          )
        labels: { severity: page }
        annotations:
          summary: "Checkout is burning its 30-day error budget 14x too fast"
          runbook_url: "https://runbooks.example.com/checkout/error-budget-burn"`,
      },
    },
    {
      title: "Toil and capacity",
      body: `**Toil** is operational work that is manual, repetitive, automatable, tactical, without enduring value, and that grows linearly with the service (restarting a stuck worker by hand every night, manually rotating certificates). Google SRE teams cap toil at about **50%** of their time; the rest goes to engineering that removes toil permanently.

**Capacity planning** keeps SLOs achievable as load grows: forecast organic demand from historical peaks, add launch-driven demand, provision **N+2** (survive one planned and one unplanned loss of a zone or instance), and load-test to find the real limit instead of trusting estimates. Autoscaling handles short-term variation but does not replace planning for quotas, database limits and cold starts.`,
    },
  ],

  syntax: {
    body: "An SLO is best written down as a reviewed document or a spec file. This example follows the OpenSLO style; tools such as Sloth or Pyrra generate the recording and alerting rules from such specs.",
    code: {
      language: "yaml",
      code: `apiVersion: openslo/v1
kind: SLO
metadata:
  name: checkout-availability
spec:
  service: checkout
  description: "Checkout requests succeed"
  budgetingMethod: Occurrences        # ratio of good events, not time slices
  timeWindow:
    - duration: 30d
      isRolling: true
  objectives:
    - target: 0.999                   # error budget = 0.1% of valid requests
  indicator:
    metadata: { name: checkout-good-requests }
    spec:
      ratioMetric:
        good:
          metricSource: { type: Prometheus, spec: { query: 'sum(rate(http_requests_total{job="checkout",code!~"5.."}[5m]))' } }
        total:
          metricSource: { type: Prometheus, spec: { query: 'sum(rate(http_requests_total{job="checkout"}[5m]))' } }`,
    },
  },

  examples: [
    {
      id: "nines-to-downtime",
      title: "Converting nines to allowed downtime",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const minutesIn30Days = 30 * 24 * 60; // 43200

for (const slo of [0.99, 0.999, 0.9995, 0.9999]) {
  const allowed = minutesIn30Days * (1 - slo);
  console.log((slo * 100).toFixed(2) + "% -> " + allowed.toFixed(1) + " min per 30 days");
}`,
      expectedOutput: `99.00% -> 432.0 min per 30 days
99.90% -> 43.2 min per 30 days
99.95% -> 21.6 min per 30 days
99.99% -> 4.3 min per 30 days`,
      explanation: "Each additional nine divides the budget by ten. 4.3 minutes a month at 99.99% is less than the time it takes a human to be paged, open a laptop and log in, which is why four nines usually requires automated detection and rollback.",
    },
    {
      id: "availability-composition",
      title: "Serial dependencies and redundancy",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A request passes through three components in series
const serial = [0.9995, 0.999, 0.9999].reduce((acc, a) => acc * a, 1);
console.log("serial:", serial.toFixed(5));

// Two independent replicas, each 99% available, behind a working failover
const replicas = [0.99, 0.99];
const redundant = 1 - replicas.reduce((acc, a) => acc * (1 - a), 1);
console.log("redundant:", redundant.toFixed(4));`,
      expectedOutput: `serial: 0.99840
redundant: 0.9999`,
      explanation: "Serial availability is the product of the parts, so it is always worse than the weakest link. Redundant availability is one minus the probability that all replicas fail at once. That formula assumes independence; a shared bad config push takes down both replicas together and breaks the maths.",
    },
    {
      id: "burn-rate-budget",
      title: "How much budget does a burn rate consume?",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const periodHours = 30 * 24; // 720

const rules = [
  { burn: 14.4, windowHours: 1 },
  { burn: 6, windowHours: 6 },
  { burn: 1, windowHours: 72 },
];

for (const { burn, windowHours } of rules) {
  const used = (burn * windowHours) / periodHours;
  console.log("burn " + burn + " for " + windowHours + "h uses " + (used * 100).toFixed(0) + "% of the budget");
}`,
      expectedOutput: `burn 14.4 for 1h uses 2% of the budget
burn 6 for 6h uses 5% of the budget
burn 1 for 72h uses 10% of the budget`,
      explanation: "These are the SRE Workbook's recommended thresholds. A 14.4x burn sustained for an hour spends 2% of a month's budget, and at that pace the whole budget would be gone in about two days, so it deserves a page. A 1x burn over three days is slow enough for a ticket.",
    },
    {
      id: "slo-doc",
      title: "Real-world: an SLO document with an error budget policy",
      level: "real-world",
      language: "text",
      code: `Service: checkout-api            Owner: payments-team          Reviewed: quarterly

SLI 1 (availability): proportion of POST /orders requests, measured at the load balancer,
      that return a status other than 5xx or 429. Excludes synthetic health checks.
SLI 2 (latency): proportion of POST /orders requests served in < 400 ms.

SLO: 99.9% availability and 99% latency, rolling 30 days.
Error budget: 0.1% of requests (about 43 minutes of full outage per 30 days).

Alerting: page on 14.4x burn (1h and 5m) and 6x burn (6h and 30m); ticket on 1x burn (3d and 6h).

Error budget policy (agreed by Head of Product and Engineering Manager):
  1. Budget exhausted -> feature releases frozen; only reliability fixes and security patches ship.
  2. Freeze lifts when the 30-day SLI is back above target.
  3. Any incident using > 20% of the budget gets a blameless postmortem within 5 working days.
  4. Disagreements escalate to the CTO, not to whoever shouts loudest.`,
      explanation: "A real SLO document names precise SLIs (where measured, what is excluded), the window, the alerting strategy and, most importantly, a pre-agreed policy. Agreeing on consequences while things are calm is what stops the policy being renegotiated mid-incident.",
    },
  ],

  internals: `### How SLO tooling computes ratios

Monitoring systems do not store every request. Prometheus keeps **counters** (\`http_requests_total\`) per label set and computes rates over windows: \`rate(counter[1h])\` is the per-second increase over the last hour, robust to counter resets when processes restart. An SLO tool records helper series such as \`job:slo_errors_per_request:ratio_rate1h\` with **recording rules**, because evaluating a 30-day range query every 30 seconds would be expensive. Long windows (3 days, 30 days) are often derived from shorter pre-aggregated series.

### Occurrences vs time slices

**Occurrence-based** SLOs (good requests ÷ total requests) weight busy hours more heavily; an outage at 3 a.m. with little traffic costs less budget. **Time-slice** SLOs split the window into minutes and count a minute as bad if its SLI was below a threshold, which treats every minute equally and suits low-traffic services where a single error would otherwise swing the ratio wildly.

### Why multiwindow alerts reset quickly

With a single 1-hour window, a 10-minute total outage keeps the 1-hour error ratio high for 50 minutes after recovery, so the alert keeps firing. Adding the 5-minute window (1/12 of the long one) means the alert clears about 5 minutes after errors stop, while the long window still prevents brief blips from paging anyone.

### Low-traffic services

At 100 requests per hour, one failure is a 1% error ratio: a 10x burn on a 99.9% SLO. Options are synthetic traffic to raise the sample size, time-slice SLOs, longer windows, or combining several small services into one SLO.`,

  mistakes: [
    {
      title: "Alerting on causes instead of symptoms",
      explanation: "Paging on CPU, memory or a single error creates noise and still misses failures that do not move those metrics. Page on user-facing symptoms (burn rate of SLIs) and keep cause-based metrics on dashboards for diagnosis.",
      wrong: { language: "yaml", code: `- alert: HighCpu\n  expr: avg(rate(process_cpu_seconds_total[5m])) > 0.8\n  labels: { severity: page }` },
      right: { language: "yaml", code: `- alert: CheckoutErrorBudgetFastBurn\n  expr: |\n    job:slo_errors_per_request:ratio_rate1h{job="checkout"} > (14.4 * 0.001)\n    and job:slo_errors_per_request:ratio_rate5m{job="checkout"} > (14.4 * 0.001)\n  labels: { severity: page }` },
    },
    {
      title: "Setting the SLO to 100% or to the current best",
      explanation: "A 100% SLO has no budget, so every deploy is a violation. Copying last month's best performance (say 99.995%) as the SLO pages for normal variation. Start from user needs and a value the system can meet most of the time, then tighten.",
    },
    {
      title: "Using average latency as an SLI",
      explanation: "An average of 120 ms can hide 5% of requests taking 4 seconds. Use the proportion of requests below a threshold, which is equivalent to a percentile target and composes as a ratio.",
      wrong: { language: "text", code: `SLI: avg(request_duration) < 200ms` },
      right: { language: "text", code: `SLI: proportion of requests with duration < 300ms; SLO: 99% over 30 days` },
    },
    {
      title: "SLA equal to SLO",
      explanation: "If the external SLA promises 99.9% and the internal SLO is also 99.9%, you learn about trouble at the moment you owe customers credits. Keep the SLA looser (for example 99.5%) than the SLO.",
    },
  ],

  bestPractices: [
    "Define SLIs as good/valid event ratios measured as close to the user as possible.",
    "Have few SLOs per service (2 to 4) covering the critical user journeys; too many dilute attention.",
    "Write and sign an error budget policy before you need it.",
    "Page on multiwindow burn rates; send slow burns to a ticket queue, not to a pager.",
    "Attach a runbook link to every alert and review alerts that fired without action.",
    "Track toil and spend engineering time removing it; cap it at roughly half of operations time.",
  ],

  interview: [
    {
      question: "What is the difference between an SLI, an SLO and an SLA?",
      answer: "An SLI is a measurement of service behaviour from the user's perspective (e.g. ratio of successful requests). An SLO is the internal target for that SLI over a window (99.9% over 30 days). An SLA is an external contract with penalties if a level is missed; it is normally looser than the SLO so the team reacts before customers are owed anything.",
      level: "beginner",
    },
    {
      question: "What is an error budget and how is it used?",
      answer: "It is 1 − SLO: the amount of failure allowed in the window. While budget remains, teams can take risks (deploy frequently, run experiments). When it is spent, an agreed error budget policy shifts priorities to reliability, for example a feature freeze until the SLI recovers. It turns the speed-versus-stability debate into a data-driven decision.",
      level: "intermediate",
    },
    {
      question: "Why use multiwindow, multi-burn-rate alerts instead of a simple error-rate threshold?",
      answer: "A static threshold is either too sensitive (pages on blips that barely touch the budget) or too slow (misses sustained moderate burns). Burn-rate alerts tie urgency to budget impact: fast burns page, slow burns create tickets. Requiring both a long and a short window gives significance (long) and fast reset after recovery (short), improving precision, recall and reset time together.",
      level: "advanced",
    },
    {
      question: "Your service depends on three services in series with 99.9% availability each. What can you promise?",
      answer: "At most about 0.999³ ≈ 99.7%, before counting your own failures. To promise more you need to remove hard dependencies (caching, graceful degradation, async processing) or make them redundant with independent failure modes.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "error-budget-calculator",
      title: "Error budget calculator",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`errorBudget(slo, total, failed)\` for an occurrence-based SLO.

- \`slo\` is a fraction such as \`0.999\`; \`total\` is the number of valid requests in the window; \`failed\` the number of bad ones.
- \`allowed\`: the number of failures the budget permits, \`total × (1 − slo)\` **rounded down** to an integer. Beware floating point: \`1 - 0.999\` is \`0.0010000000000000009\`, so round to 6 decimals before flooring.
- \`remaining\`: \`allowed − failed\` (negative when the SLO is breached).
- \`consumedPct\`: \`failed / allowed × 100\`, rounded to one decimal place.

Return \`{ allowed, remaining, consumedPct }\`.`,
      requirements: ["Floor the allowed failures after removing floating-point noise", "Allow negative remaining budget", "Round consumedPct to one decimal"],
      input: "errorBudget(0.999, 1000000, 250)",
      expectedOutput: "{ allowed: 1000, remaining: 750, consumedPct: 25 }",
      starter: `function errorBudget(slo, total, failed) {
  const allowed = total * (1 - slo);
  return { allowed, remaining: allowed - failed, consumedPct: failed / allowed };
}
`,
      hints: [
        "`Number(x.toFixed(6))` removes tiny floating-point errors before `Math.floor`.",
        "Percentage with one decimal: `Math.round(ratio * 1000) / 10`.",
      ],
      tests: [
        { description: "99.9% of a million requests", call: "errorBudget(0.999, 1000000, 250)", expected: { allowed: 1000, remaining: 750, consumedPct: 25 } },
        { description: "budget overspent", call: "errorBudget(0.995, 20000, 150)", expected: { allowed: 100, remaining: -50, consumedPct: 150 } },
        { description: "nothing failed", call: "errorBudget(0.99, 500, 0)", expected: { allowed: 5, remaining: 5, consumedPct: 0 } },
        { description: "fractional allowance floors", call: "errorBudget(0.999, 12345, 3)", expected: { allowed: 12, remaining: 9, consumedPct: 25 }, hidden: true },
        { description: "one decimal rounding", call: "errorBudget(0.99, 3000, 7)", expected: { allowed: 30, remaining: 23, consumedPct: 23.3 }, hidden: true },
      ],
      solution: `function errorBudget(slo, total, failed) {
  const allowed = Math.floor(Number((total * (1 - slo)).toFixed(6)));
  const remaining = allowed - failed;
  const consumedPct = Math.round((failed / allowed) * 1000) / 10;
  return { allowed, remaining, consumedPct };
}`,
      explanation: "The budget is simply the complement of the SLO applied to the number of valid events. Dashboards typically show the remaining budget and the percentage consumed; a value above 100% means the SLO is currently breached and the error budget policy applies. Floating-point noise is a real source of off-by-one bugs in SLO tooling, which is why the value is normalised before flooring.",
    },
    {
      kind: "code",
      id: "multiwindow-burn-alert",
      title: "Multiwindow, multi-burn-rate alert decision",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`burnAlert(slo, ratios)\` that returns \`"page"\`, \`"ticket"\` or \`"none"\`.

\`ratios\` holds the observed error ratio for each window: \`{ "5m", "30m", "1h", "6h", "3d" }\` (e.g. \`0.02\` = 2% of requests failed). The budgeted ratio is \`1 − slo\`, and a window's burn rate is its ratio divided by the budgeted ratio.

Rules (from the SRE Workbook), a pair fires only if **both** windows are at or above the burn rate:
- page: (\`1h\` and \`5m\` ≥ 14.4) **or** (\`6h\` and \`30m\` ≥ 6)
- ticket: (\`3d\` and \`6h\` ≥ 1)
- otherwise \`"none"\`. A page takes priority over a ticket.`,
      requirements: ["Compute burn rate per window", "Require both windows of a pair", "Page takes precedence over ticket"],
      input: "burnAlert(0.999, { \"5m\": 0.02, \"30m\": 0.01, \"1h\": 0.016, \"6h\": 0.004, \"3d\": 0.0012 })",
      expectedOutput: "'page'",
      starter: `function burnAlert(slo, ratios) {
  const budget = 1 - slo;
  return ratios["1h"] / budget >= 14.4 ? "page" : "none";
}
`,
      hints: [
        "Write a helper `burn(window)` that returns `ratios[window] / (1 - slo)`.",
        "Each rule is `burn(long) >= rate && burn(short) >= rate`; check the page rules first, then the ticket rule.",
      ],
      tests: [
        { description: "fast burn pages", call: "burnAlert(0.999, { \"5m\": 0.02, \"30m\": 0.01, \"1h\": 0.016, \"6h\": 0.004, \"3d\": 0.0012 })", expected: "page" },
        { description: "recovered: high 1h but low 5m does not page", call: "burnAlert(0.999, { \"5m\": 0.0005, \"30m\": 0.0004, \"1h\": 0.02, \"6h\": 0.003, \"3d\": 0.002 })", expected: "ticket" },
        { description: "healthy service", call: "burnAlert(0.999, { \"5m\": 0.0005, \"30m\": 0.0005, \"1h\": 0.0005, \"6h\": 0.0005, \"3d\": 0.0005 })", expected: "none" },
        { description: "slow 6h burn pages via the second pair", call: "burnAlert(0.99, { \"5m\": 0.09, \"30m\": 0.08, \"1h\": 0.07, \"6h\": 0.07, \"3d\": 0.02 })", expected: "page", hidden: true },
        { description: "ticket needs both 3d and 6h", call: "burnAlert(0.999, { \"5m\": 0, \"30m\": 0, \"1h\": 0, \"6h\": 0.0002, \"3d\": 0.003 })", expected: "none", hidden: true },
      ],
      solution: `function burnAlert(slo, ratios) {
  const budget = 1 - slo;
  const burn = (window) => ratios[window] / budget;
  const both = (long, short, rate) => burn(long) >= rate && burn(short) >= rate;

  if (both("1h", "5m", 14.4) || both("6h", "30m", 6)) return "page";
  if (both("3d", "6h", 1)) return "ticket";
  return "none";
}`,
      explanation: "The second test is the key insight: the 1-hour window is still elevated after an incident, but the 5-minute window shows errors have stopped, so no page fires. The slower 3-day burn still creates a ticket because the incident consumed real budget that someone should look at during working hours.",
    },
    {
      kind: "self-check",
      id: "define-slos",
      title: "Define SLIs and SLOs for a service",
      difficulty: "medium",
      language: "text",
      prompt: "A photo-sharing app has an upload API (POST /photos), a feed API (GET /feed) and a thumbnail pipeline that processes uploads asynchronously. Write SLIs and SLOs for these three, state where each SLI is measured and what is excluded, compute the error budget for one of them in requests and in minutes, and write a three-point error budget policy.",
      requirements: ["At least one availability, one latency and one freshness SLI", "Each SLO has a target and window", "An error budget calculation and a policy"],
      hints: [
        "Asynchronous pipelines are judged by freshness: how long until a thumbnail exists.",
        "Uploads are larger and slower than feed reads, so they deserve a different latency threshold.",
        "Budget in minutes: window minutes × (1 − SLO).",
      ],
      checklist: [
        "Every SLI is written as a ratio of good events to valid events",
        "Each SLI says where it is measured (load balancer, client, pipeline) and what is excluded",
        "Latency SLIs use a threshold, not an average",
        "The thumbnail pipeline uses a freshness SLI",
        "The error budget is computed correctly (e.g. 99.9% of 30 days = 43.2 minutes)",
        "The policy states what changes when the budget is exhausted and who agreed it",
      ],
      solution: `Upload availability: proportion of POST /photos requests at the load balancer returning non-5xx
  (excludes 4xx client errors such as oversize files). SLO 99.9% over rolling 30 days.
Upload latency: proportion of POST /photos (< 10 MB) completing in < 2 s. SLO 99% over 30 days.
Feed availability: proportion of GET /feed returning non-5xx at the load balancer. SLO 99.95% over 30 days.
Feed latency: proportion of GET /feed served in < 300 ms. SLO 99% over 30 days.
Thumbnail freshness: proportion of uploaded photos with a thumbnail within 60 s of upload,
  measured by the pipeline comparing upload and completion timestamps. SLO 99.5% over 30 days.

Budget for feed availability: 0.05% of requests. At 50 million feed requests per month that is
25,000 failed requests, or 43200 x 0.0005 = 21.6 minutes of full outage.

Policy (agreed by product lead and engineering manager):
1. Budget exhausted -> freeze feature launches for the affected API; reliability work only.
2. Any single incident consuming > 20% of budget -> blameless postmortem within 5 working days.
3. The freeze ends when the rolling 30-day SLI is back above target.`,
      explanation: "Different journeys get different indicators: synchronous APIs care about availability and latency, while an asynchronous pipeline is about freshness. Explicit measurement points and exclusions prevent arguments later about whether an incident 'counted'.",
    },
  ],

  quiz: [
    {
      id: "q-slo-vs-sla",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which statement about SLOs and SLAs is correct?",
      options: ["An SLA is an internal target; an SLO is a customer contract", "An SLO is an internal target; an SLA is a contract with penalties and should be looser", "They are synonyms", "An SLA must always be stricter than the SLO"],
      answer: 1,
      explanation: "SLOs are internal reliability targets. SLAs are contractual and set looser so you react before you owe customers anything.",
      optionNotes: ["Reversed.", null, "They differ in audience and consequences.", "A stricter SLA would mean paying penalties before internal alerts fire."],
    },
    {
      id: "q-budget-minutes",
      format: "text",
      category: "output",
      difficulty: "easy",
      prompt: "How many minutes of full outage does a 99.9% SLO allow over 30 days? (number only)",
      accepted: ["43.2", "43"],
      explanation: "30 × 24 × 60 = 43,200 minutes × 0.001 = 43.2 minutes.",
    },
    {
      id: "q-burn-rate",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "SLO is 99.9%. Over the last hour 0.5% of requests failed. What is the burn rate?",
      options: ["0.5", "5", "50", "0.05"],
      answer: 1,
      explanation: "Burn rate = 0.005 / 0.001 = 5. At that pace a 30-day budget lasts 6 days.",
    },
    {
      id: "q-short-window",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Why does a fast-burn alert also require the 5-minute window to exceed the threshold?",
      options: ["To detect problems faster than the 1-hour window", "So the alert stops firing shortly after the problem is fixed", "To reduce the cost of queries", "Because Prometheus cannot evaluate 1-hour windows alone"],
      answer: 1,
      explanation: "The short window confirms errors are still happening, so the alert resets within minutes of recovery instead of staying red for most of the long window.",
    },
    {
      id: "q-serial",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A service that calls two dependencies in series can be more available than either dependency.",
      answer: false,
      explanation: "Serial availability is the product of the parts, so it is lower than the weakest, unless the service degrades gracefully when a dependency fails.",
    },
    {
      id: "q-toil",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which tasks are toil? (choose all that apply)",
      options: ["Manually restarting a stuck worker every night", "Designing an automated certificate renewal system", "Copying log lines into a spreadsheet for every release", "Writing a postmortem for a novel incident"],
      answers: [0, 2],
      explanation: "Toil is manual, repetitive, automatable work that scales with the service. Engineering that removes toil, and analysis of novel incidents, have lasting value.",
    },
  ],

  recap: [
    "SLI = good/valid events measured near the user; SLO = target over a window; SLA = looser external contract.",
    "Error budget = 1 − SLO; spend it on change, and follow a pre-agreed policy when it runs out.",
    "Each nine cuts the budget tenfold; serial dependencies multiply, independent redundancy helps.",
    "Burn rate = error ratio ÷ budgeted ratio; page on 14.4x (1h & 5m) and 6x (6h & 30m), ticket on 1x (3d & 6h).",
    "Toil is repetitive, automatable manual work; keep it bounded and engineer it away.",
  ],

  flashcards: [
    { id: "fc-sli", kind: "definition", front: "SLI?", back: "Service Level Indicator: a measured ratio of good events to valid events, e.g. non-5xx requests / all requests." },
    { id: "fc-budget", kind: "concept", front: "Error budget?", back: "1 − SLO of valid events in the window: the failure you may spend on change and bad luck." },
    { id: "fc-burn", kind: "concept", front: "Burn rate formula?", back: "Observed error ratio ÷ (1 − SLO). 1 = budget lasts exactly the window." },
    { id: "fc-fast-burn", kind: "syntax", front: "Fast-burn page rule (30-day SLO)?", back: "Burn ≥ 14.4 over both 1 h and 5 min (uses 2% of the budget per hour)." },
    { id: "fc-average", kind: "mistake", front: "Why not average latency as an SLI?", back: "Averages hide the slow tail; use the proportion of requests under a threshold." },
  ],

  references: [
    { label: "Google SRE book: Service Level Objectives", url: "https://sre.google/sre-book/service-level-objectives/" },
    { label: "Google SRE workbook: Alerting on SLOs", url: "https://sre.google/workbook/alerting-on-slos/" },
    { label: "Google SRE workbook: Error budget policy", url: "https://sre.google/workbook/error-budget-policy/" },
    { label: "Google SRE book: Eliminating toil", url: "https://sre.google/sre-book/eliminating-toil/" },
    { label: "OpenSLO specification", url: "https://github.com/OpenSLO/OpenSLO" },
  ],
};

export default slosErrorBudgets;
