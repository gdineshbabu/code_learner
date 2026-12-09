import type { Lesson } from "@/types/content";

const costOptimizationAndWellArchitected: Lesson = {
  slug: "cost-optimization-and-well-architected",
  title: "Cost Optimization and the AWS Well-Architected Framework",
  level: "advanced",
  minutes: 45,
  summary: "Find and pull the big cost levers (rightsizing, Savings Plans, Spot, Graviton, storage tiers, data transfer and NAT), make spend visible with tags, Cost Explorer, Budgets and anomaly detection, and review workloads against the six Well-Architected pillars.",
  objectives: [
    "Identify the largest cost drivers of a typical AWS workload, including hidden data-transfer and NAT charges",
    "Size a Savings Plan commitment from an hourly usage profile",
    "Allocate costs to teams with cost allocation tags and enforce tagging",
    "Use Cost Explorer, AWS Budgets and Cost Anomaly Detection to keep spend under control",
    "Name the six Well-Architected pillars and run a review with the Well-Architected Tool",
  ],
  keyConcepts: ["Rightsizing", "Savings Plans", "Reserved Instances", "Spot Instances", "Graviton", "Data transfer cost", "NAT Gateway processing charge", "VPC endpoints", "Cost allocation tags", "Cost Explorer", "AWS Budgets", "Cost Anomaly Detection", "Well-Architected Framework", "Six pillars"],

  what: `**Cost optimization** is the practice of delivering business value at the lowest price point: paying only for the resources you need, at the best available rate, and knowing who spends what. It is one of the six pillars of the **AWS Well-Architected Framework**, AWS's set of design principles and questions for building secure, reliable, efficient, cost-effective and sustainable workloads.

The pillars are **Operational Excellence, Security, Reliability, Performance Efficiency, Cost Optimization** and **Sustainability**. This final lesson focuses on cost (where architecture decisions show up directly on the bill) and then uses the framework to review a whole architecture.`,

  why: `Cloud makes it easy to start and just as easy to overspend: idle development environments running all weekend, oversized instances chosen "to be safe", NAT Gateways processing terabytes of S3 traffic, forgotten EBS snapshots and unattached volumes. Because the bill is metered per second and per gigabyte, every architectural choice is also a financial choice.

At the same time cost is a trade-off, not a goal on its own: the cheapest design might sacrifice the reliability from the previous lesson. The Well-Architected Framework gives teams a shared vocabulary for making those trade-offs explicitly instead of discovering them in an incident or an invoice.`,

  how: `### The cost optimization loop

1. **Visibility:** activate cost allocation tags, use AWS Organizations with one account per workload/environment, and analyse spend in **Cost Explorer** and the **Cost and Usage Report (CUR 2.0 / Data Exports)**.
2. **Right resource:** rightsize with **AWS Compute Optimizer** recommendations; pick the right service model (managed and serverless often lower total cost of ownership).
3. **Right pricing model:** cover the steady baseline with **Savings Plans** or Reserved Instances, run fault-tolerant work on **Spot**, keep On-Demand for the rest.
4. **Match supply to demand:** Auto Scaling, schedules that stop non-production at night, serverless scale-to-zero.
5. **Govern:** **AWS Budgets** alerts and actions, **Cost Anomaly Detection**, tag policies and SCPs, and regular reviews.

### The big levers

| Lever | Typical saving | Notes |
|---|---|---|
| Rightsizing and stopping idle resources | 20–40% of compute | Use p95/p99 metrics, not averages; delete unattached EBS volumes and old snapshots |
| Compute Savings Plans | up to 66% | 1- or 3-year $/hour commitment; applies across EC2 families/Regions, Fargate and Lambda |
| EC2 Instance Savings Plans / Reserved Instances | up to 72% | Locked to an instance family in a Region |
| Spot Instances | up to 90% | Can be interrupted with 2 minutes' notice; for stateless, flexible workloads |
| Graviton (Arm) instances | up to 40% better price-performance | Also for Lambda, Fargate, RDS, ElastiCache |
| Storage classes and lifecycle | up to 95% for archives | See the Storage module; mind minimum durations |
| Data transfer and NAT | often a surprise top-5 line | Gateway endpoints for S3/DynamoDB, CloudFront for egress, keep chatty traffic in one AZ |`,

  subtopics: [
    {
      title: "Pricing models: Savings Plans, Reserved Instances and Spot",
      body: `**Savings Plans** are a commitment to spend a fixed amount per hour (for example $10/hour) for 1 or 3 years. Usage up to the commitment is billed at the discounted Savings Plan rate; usage above it is billed On-Demand; **unused commitment is still paid**. Commit to the steady baseline (roughly the minimum of your hourly usage), not the average or peak. **Compute Savings Plans** are the most flexible (any instance family, size, OS, Region, plus Fargate and Lambda); **EC2 Instance Savings Plans** give larger discounts for a fixed family and Region. **Reserved Instances** still exist and are the commitment model for RDS, ElastiCache, OpenSearch and Redshift.

**Spot Instances** use spare EC2 capacity at up to 90% off and can be reclaimed with a two-minute warning. Use them for CI runners, batch, rendering, stateless web tiers in mixed-instance Auto Scaling groups (with capacity-rebalancing and the price-capacity-optimized allocation strategy), and Fargate Spot tasks. Diversify across many instance types and AZs.`,
    },
    {
      title: "Data transfer and NAT Gateway costs",
      body: `Data transfer is the most commonly misunderstood part of the bill:

- **Inbound** from the internet is free; **outbound** to the internet is charged per GB (about $0.09/GB in us-east-1 for the first tier, after 100 GB/month free).
- **Cross-AZ** traffic within a Region costs about $0.01/GB in *each* direction. Chatty microservices, replicas and Kafka brokers spread across AZs can add up.
- **NAT Gateway** charges per hour per gateway *and* per GB processed (about $0.045 each in us-east-1), on top of any transfer charges. Private instances pulling container images, packages or S3 data through NAT pay this on every byte.
- **Gateway VPC endpoints** for S3 and DynamoDB are free and bypass the NAT entirely; **interface endpoints** (PrivateLink) for other services cost about $0.01/hour per AZ plus $0.01/GB, usually far cheaper than NAT processing at volume.
- Transfer from S3 or ALB origins to **CloudFront** is free, and CloudFront's egress rates are lower than direct egress at volume.`,
    },
    {
      title: "Visibility: tags, Cost Explorer, Budgets and anomaly detection",
      body: `**Cost allocation tags** (for example \`team\`, \`env\`, \`cost-center\`) must be *activated* in the Billing console before they appear in Cost Explorer and the CUR, and they only apply from activation onwards. Enforce them with **tag policies** (AWS Organizations), IaC defaults (CDK \`Tags.of(app).add(...)\`) and SCPs that deny creating untagged resources. Shared costs (NAT, support, data transfer) need an explicit split rule, which **AWS Cost Categories** and split charge rules support.

**Cost Explorer** shows spend by service, account, tag and usage type with forecasts, and includes Savings Plans and RI recommendations and coverage/utilization reports. **AWS Budgets** alerts on actual or forecasted cost, usage, coverage or utilization, and **budget actions** can apply an IAM policy or SCP, or stop EC2/RDS instances, when a threshold is crossed. **Cost Anomaly Detection** uses machine learning on your spend history to alert on unusual spikes per service, account or cost category, typically catching a runaway resource within a day rather than at month end.`,
    },
    {
      title: "The six Well-Architected pillars",
      body: `| Pillar | Core question | Example practices |
|---|---|---|
| Operational Excellence | Can we run and improve it? | IaC, small reversible changes, runbooks, observability, post-incident learning |
| Security | Is data and access protected? | Strong identity foundation (least privilege, no long-term keys), traceability (CloudTrail), encryption, defence in depth |
| Reliability | Does it recover from failure? | Multi-AZ, automatic recovery, scaling, tested backups and DR, managing quotas |
| Performance Efficiency | Are resources used efficiently as demand changes? | Right service and instance type, caching, serverless, experimenting often |
| Cost Optimization | Is value delivered at the lowest price? | Cloud financial management, expenditure awareness, pricing models, demand matching |
| Sustainability | Is the environmental impact minimised? | Maximise utilisation, Graviton, managed services, data lifecycle, efficient code |

Pillars trade off against each other: Multi-AZ improves reliability at a cost; Graviton and higher utilisation improve both cost and sustainability. AWS also publishes **lenses** for specific domains (Serverless Applications, SaaS, Machine Learning, Generative AI, Financial Services and more).`,
    },
    {
      title: "Running a review with the Well-Architected Tool",
      body: `The **AWS Well-Architected Tool** (free, in the console) walks a team through the framework's questions for a defined workload, records answers and notes, and flags **high-risk** and **medium-risk issues** (HRIs/MRIs) with links to improvement guidance. Milestones snapshot the state so you can track progress over time; custom lenses let a platform team add its own standards.

A good review is a conversation, not an audit: involve the people who build and operate the workload, focus on the highest risks, and turn each into a prioritised backlog item with an owner. Re-review after major changes or at least yearly.`,
    },
  ],

  syntax: {
    body: "An AWS Budgets definition with forecast and actual alerts (CloudFormation YAML, display-only).",
    code: {
      language: "yaml",
      filename: "budget.yaml",
      code: `Resources:
  MonthlyBudget:
    Type: AWS::Budgets::Budget
    Properties:
      Budget:
        BudgetName: shop-prod-monthly
        BudgetType: COST
        TimeUnit: MONTHLY
        BudgetLimit: { Amount: 12000, Unit: USD }
        CostFilters:
          TagKeyValue: ["user:env$prod"]
      NotificationsWithSubscribers:
        - Notification:
            NotificationType: FORECASTED
            ComparisonOperator: GREATER_THAN
            Threshold: 100          # percent of the budget
          Subscribers: [{ SubscriptionType: EMAIL, Address: finops@example.com }]
        - Notification:
            NotificationType: ACTUAL
            ComparisonOperator: GREATER_THAN
            Threshold: 80
          Subscribers: [{ SubscriptionType: SNS, Address: !Ref CostAlertsTopic }]`,
    },
  },

  examples: [
    {
      id: "nat-vs-endpoint",
      title: "NAT Gateway vs a free S3 gateway endpoint",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Approximate us-east-1 prices
const HOURS = 730;
const NAT = { hourly: 0.045, perGb: 0.045 };

function natMonthly(natCount, gbProcessed) {
  return Number((natCount * HOURS * NAT.hourly + gbProcessed * NAT.perGb).toFixed(2));
}

const totalGb = 10000; // per month from private subnets
const s3Gb = 9000;     // of which S3 reads and writes
const before = natMonthly(3, totalGb);
const after = natMonthly(3, totalGb - s3Gb); // S3 traffic moves to the gateway endpoint
console.log({ before, after, saved: Number((before - after).toFixed(2)) });`,
      expectedOutput: `{ before: 548.55, after: 143.55, saved: 405 }`,
      explanation: "Three NAT Gateways (one per AZ, for reliability) cost about $99/month before carrying a byte; processing charges dominate at volume. A gateway endpoint for S3 is free and requires only a route-table entry, so it is one of the quickest wins in any AWS cost review.",
    },
    {
      id: "savings-plan-sizing",
      title: "Sizing a Savings Plan commitment",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// On-Demand-equivalent compute spend ($/hour) over a typical day
const usage = [10, 10, 10, 10, 10, 10, 14, 18, 22, 24, 24, 22, 20, 20, 22, 24, 26, 24, 20, 16, 14, 12, 10, 10];

function dailyCost(hourly, commitPerHour, discount) {
  let cost = 0, wasted = 0;
  for (const onDemand of hourly) {
    const coveredOnDemand = commitPerHour / (1 - discount); // usage the commitment pays for
    cost += commitPerHour + Math.max(0, onDemand - coveredOnDemand);
    wasted += Math.max(0, coveredOnDemand - onDemand) * (1 - discount);
  }
  return { commit: commitPerHour, daily: Number(cost.toFixed(2)), wasted: Number(wasted.toFixed(2)) };
}

for (const c of [0, 7, 10.5, 14]) console.log(dailyCost(usage, c, 0.3));`,
      expectedOutput: `{ commit: 0, daily: 402, wasted: 0 }
{ commit: 7, daily: 330, wasted: 0 }
{ commit: 10.5, daily: 339, wasted: 31.5 }
{ commit: 14, daily: 364, wasted: 74.2 }`,
      explanation: "A $7/hour commitment at a 30% discount exactly covers the $10/hour baseline and saves 18% with zero waste. Committing more covers some daytime hours but pays for unused commitment at night, so total cost goes back up. Cost Explorer's Savings Plans recommendations run the same analysis over your real hourly history.",
    },
    {
      id: "cost-allocation",
      title: "Allocating cost by tag and measuring tag coverage",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const lineItems = [
  { service: "EC2", cost: 1200, tags: { team: "checkout", env: "prod" } },
  { service: "RDS", cost: 800, tags: { team: "checkout", env: "prod" } },
  { service: "Lambda", cost: 150, tags: { team: "search" } },
  { service: "S3", cost: 300, tags: {} },
  { service: "NAT Gateway", cost: 550, tags: { env: "prod" } },
];

function allocate(items, tagKey) {
  const byValue = {};
  let total = 0, tagged = 0;
  for (const it of items) {
    const value = it.tags[tagKey] || "untagged";
    byValue[value] = (byValue[value] || 0) + it.cost;
    total += it.cost;
    if (it.tags[tagKey]) tagged += it.cost;
  }
  return { byValue, taggedPct: Math.round((tagged / total) * 100) };
}

const result = allocate(lineItems, "team");
console.log(result.byValue);
console.log("team tag coverage:", result.taggedPct + "%");`,
      expectedOutput: `{ checkout: 2000, search: 150, untagged: 850 }
team tag coverage: 72%`,
      explanation: "This is what Cost Explorer does when you group by a cost allocation tag. 28% of spend has no owner: shared resources like NAT Gateways need a split rule (Cost Categories) and untagged resources should be blocked at creation with tag policies or SCPs. Teams that see their own costs make better decisions.",
    },
    {
      id: "anomaly-detection",
      title: "Real-world: catching a cost spike early",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Daily spend in USD; day 9 a debug log level was left on in production
const daily = [410, 395, 402, 420, 398, 405, 415, 412, 640, 408];

function anomalies(series, window = 7, k = 3) {
  const out = [];
  for (let i = window; i < series.length; i++) {
    const prev = series.slice(i - window, i);
    const mean = prev.reduce((a, b) => a + b, 0) / window;
    const sd = Math.sqrt(prev.reduce((a, b) => a + (b - mean) ** 2, 0) / window);
    if (series[i] > mean + k * sd) out.push({ day: i + 1, cost: series[i], expected: Math.round(mean) });
  }
  return out;
}

console.log(anomalies(daily));`,
      expectedOutput: `[ { day: 9, cost: 640, expected: 407 } ]`,
      explanation: "A simple trailing mean + 3 standard deviations flags day 9 the day it happens, instead of at month end. AWS Cost Anomaly Detection uses ML models that also understand weekly seasonality and growth trends, and sends alerts (individually or as daily/weekly summaries) through SNS or email with the root-cause service, account and usage type.",
    },
  ],

  visualization: {
    id: "aws-architecture",
    caption: "Look at the architecture with a cost lens: where does data cross AZ boundaries, leave AWS, or pass through a NAT Gateway? Which tiers run 24/7 and could use Savings Plans, and which could scale to zero or run on Spot?",
  },

  internals: `### How AWS bills

Every metered action becomes a line item in the **Cost and Usage Report** with a *usage type* (for example \`USE1-NatGateway-Bytes\`, \`EU-DataTransfer-Regional-Bytes\`, \`BoxUsage:m7g.large\`), an operation, the resource ID and your activated tags. Cost Explorer aggregates these line items. Learning to read usage types is the fastest way to find out *why* a line item is high.

### How Savings Plans are applied

Each hour, AWS applies Savings Plans to eligible usage in order of the largest discount first (across the accounts in an organization when sharing is enabled). EC2 Instance Savings Plans are applied before Compute Savings Plans. Any usage left over is billed On-Demand; any commitment left over in that hour is lost. That is why commitment should track the baseline, and why coverage and utilization reports matter.

### How Spot pricing works

Spot prices are set by long-term supply and demand for each instance pool (instance type + AZ) and change gradually; there is no bidding war. When EC2 needs capacity back, it sends a rebalance recommendation and a two-minute interruption notice via instance metadata and EventBridge, which your workload should handle (drain, checkpoint, exit).

### The Well-Architected Framework itself

The framework is a set of pillars, each with design principles, questions and best practices, maintained by AWS solutions architects from thousands of reviews and updated regularly. The Tool stores your answers per workload and computes risk from best practices not selected.

> [!TIP]
> Turn on **AWS Compute Optimizer** and **Trusted Advisor** cost checks early. Compute Optimizer analyses up to 14 days of CloudWatch metrics (or 93 days with enhanced metrics) to recommend instance types, sizes, Graviton migrations, EBS volume types and Lambda memory.`,

  mistakes: [
    {
      title: "Committing to peak or average usage",
      explanation: "A Savings Plan sized to average usage pays for unused commitment every quiet hour. Commit to the baseline (close to the minimum hourly usage), and increase coverage gradually as the baseline grows.",
      wrong: { language: "text", code: `Hourly usage: min $10, average $17, peak $26 (On-Demand equivalent)
Commitment: $17/h x 0.7 = $11.90/h  -> commitment unused every night` },
      right: { language: "text", code: `Commitment: $10/h x 0.7 = $7/h  -> fully utilised 24h a day
Daytime peaks: On-Demand + Auto Scaling, or Spot for flexible work` },
    },
    {
      title: "Sending S3 and DynamoDB traffic through a NAT Gateway",
      explanation: "Every byte pays the NAT processing charge. Add free gateway endpoints for S3 and DynamoDB to the private route tables; consider interface endpoints for high-volume services like ECR, CloudWatch Logs and STS.",
    },
    {
      title: "Optimising cost by removing redundancy",
      explanation: "Collapsing to a single AZ or a single NAT Gateway saves money until the AZ fails. Cost optimization means removing *waste*, not resilience the business needs; make the trade-off explicit with the reliability requirements.",
    },
    {
      title: "Tags added only after the fact",
      explanation: "Cost allocation tags are not retroactive and must be activated in Billing. Tag everything at creation through IaC defaults and enforce with tag policies, or months of spend will be unattributable.",
    },
    {
      title: "Rightsizing on average CPU",
      explanation: "An instance averaging 15% CPU might peak at 90% every hour. Use p95/p99 CPU and memory (memory needs the CloudWatch agent) over at least two weeks, and test after downsizing.",
    },
  ],

  bestPractices: [
    "Establish cloud financial management: one account per workload/environment, activated cost allocation tags, and owners for every cost line.",
    "Set AWS Budgets with forecast alerts and enable Cost Anomaly Detection on day one.",
    "Rightsize with Compute Optimizer before buying commitments; then cover the baseline with Compute Savings Plans.",
    "Run fault-tolerant and batch work on Spot with diversified instance types; prefer Graviton where software supports Arm.",
    "Add gateway endpoints for S3/DynamoDB, use CloudFront for egress, and keep chatty traffic within an AZ where resilience allows.",
    "Schedule non-production environments to stop outside working hours and delete unattached volumes and stale snapshots.",
    "Review each important workload with the Well-Architected Tool at least yearly and track high-risk issues as backlog items.",
  ],

  interview: [
    {
      question: "Your AWS bill jumped 30% this month. How do you investigate?",
      answer: "Open Cost Explorer grouped by service, then by usage type and linked account, comparing daily spend to the previous month to find when and where it started. Drill into the usage type (for example NAT bytes, data transfer, a new instance family) and resource IDs in the Cost and Usage Report; correlate the start date with deployments (CloudTrail, CI history). Then fix the cause, and prevent recurrence with Budgets forecast alerts, Cost Anomaly Detection monitors and tagging so the owner is obvious next time.",
      level: "intermediate",
    },
    {
      question: "How do you decide between Savings Plans, Reserved Instances and Spot?",
      answer: "Look at the hourly usage profile. The steady baseline that will run for 1–3 years goes on Savings Plans (Compute for flexibility across families, Regions, Fargate and Lambda; EC2 Instance for a bigger discount when the family is stable). Reserved Instances are used for services Savings Plans do not cover, such as RDS and ElastiCache. Interruptible, flexible work (batch, CI, stateless tiers with diversification) goes on Spot. The remainder stays On-Demand. Rightsize first so you do not commit to waste.",
      level: "advanced",
    },
    {
      question: "Name the six pillars of the Well-Architected Framework and give a trade-off between two of them.",
      answer: "Operational Excellence, Security, Reliability, Performance Efficiency, Cost Optimization and Sustainability. Example trade-off: a warm standby in a second Region improves Reliability (lower RTO) but increases cost; a single-AZ design reduces cost but fails Reliability. Some changes improve several pillars at once, such as Graviton instances (cost, performance and sustainability).",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "cost-by-tag",
      title: "Group costs by a cost allocation tag",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `costByTag(items, tagKey)` where each item is `{ cost, tags }`. Return an object mapping each value of `tagKey` to the summed cost, using the key `\"untagged\"` for items without that tag (missing or empty string). Round each sum to 2 decimals.",
      requirements: ["Sum cost per tag value", "Group missing or empty tags under \"untagged\"", "Round sums to 2 decimals"],
      input: `costByTag([{ cost: 5, tags: { team: "a" } }, { cost: 2, tags: {} }], "team")`,
      expectedOutput: `{ a: 5, untagged: 2 }`,
      starter: `function costByTag(items, tagKey) {
  const out = {};
  for (const it of items) {
    out[it.tags[tagKey]] = it.cost;
  }
  return out;
}
`,
      hints: [
        "Use `it.tags[tagKey] || \"untagged\"` as the group key.",
        "Accumulate with `(out[key] || 0) + it.cost`, then round every value at the end with `Number(x.toFixed(2))`.",
      ],
      tests: [
        { description: "basic grouping", call: `costByTag([{ cost: 5, tags: { team: "a" } }, { cost: 2, tags: {} }], "team")`, expected: { a: 5, untagged: 2 } },
        { description: "sums per value", call: `costByTag([{ cost: 1, tags: { team: "a" } }, { cost: 3, tags: { team: "a" } }, { cost: 4, tags: { team: "b" } }], "team")`, expected: { a: 4, b: 4 } },
        { description: "rounding floating point", call: `costByTag([{ cost: 0.1, tags: { env: "dev" } }, { cost: 0.2, tags: { env: "dev" } }], "env")`, expected: { dev: 0.3 } },
        { description: "empty string counts as untagged", call: `costByTag([{ cost: 7, tags: { team: "" } }, { cost: 1.5, tags: { env: "prod" } }], "team")`, expected: { untagged: 8.5 }, hidden: true },
      ],
      solution: `function costByTag(items, tagKey) {
  const out = {};
  for (const it of items) {
    const key = it.tags[tagKey] || "untagged";
    out[key] = (out[key] || 0) + it.cost;
  }
  for (const k in out) out[k] = Number(out[k].toFixed(2));
  return out;
}`,
      explanation: "Grouping by an activated cost allocation tag is how Cost Explorer and the CUR attribute spend to owners. The untagged bucket is a metric in itself: drive it towards zero with tag policies and IaC defaults.",
    },
    {
      kind: "code",
      id: "best-commitment",
      title: "Find the cheapest Savings Plan commitment",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `bestCommitment(hourly, discount, candidates)`. `hourly` is an array of On-Demand-equivalent $/hour usage, `discount` the Savings Plan discount (e.g. 0.3) and `candidates` an array of hourly commitments to evaluate. For a commitment `c`, each hour costs `c + max(0, usage - c / (1 - discount))`. Return `{ commit, cost }` for the candidate with the lowest total cost, with `cost` rounded to 2 decimals. On a tie, return the smaller commitment.",
      requirements: ["Model covered usage as c / (1 - discount)", "Charge uncovered usage at On-Demand", "Always pay the commitment", "Pick the cheapest, smallest on ties"],
      input: "bestCommitment([10, 10, 20, 20], 0.5, [0, 5, 10])",
      expectedOutput: "{ commit: 5, cost: 40 }",
      starter: `function bestCommitment(hourly, discount, candidates) {
  // Commit to the average usage
  const avg = hourly.reduce((a, b) => a + b, 0) / hourly.length;
  return { commit: avg * (1 - discount), cost: 0 };
}
`,
      hints: [
        "Write a helper `cost(c)` that loops over the hours and sums commitment plus overflow.",
        "Loop over candidates, keep the best so far, and only replace it when the new cost is strictly lower.",
      ],
      tests: [
        { description: "small profile", call: "bestCommitment([10, 10, 20, 20], 0.5, [0, 5, 10])", expected: { commit: 5, cost: 40 } },
        { description: "flat usage favours full coverage", call: "bestCommitment([10, 10, 10], 0.3, [0, 3.5, 7, 10.5])", expected: { commit: 7, cost: 21 } },
        { description: "no commitment when spiky", call: "bestCommitment([0, 0, 0, 40], 0.3, [0, 7])", expected: { commit: 0, cost: 40 } },
        { description: "tie prefers smaller commitment", call: "bestCommitment([10, 20], 0.5, [5, 10])", expected: { commit: 5, cost: 20 }, hidden: true },
      ],
      solution: `function bestCommitment(hourly, discount, candidates) {
  const cost = (c) => hourly.reduce((sum, u) => sum + c + Math.max(0, u - c / (1 - discount)), 0);
  let best = null;
  for (const c of candidates) {
    const total = Number(cost(c).toFixed(2));
    if (best === null || total < best.cost) best = { commit: c, cost: total };
  }
  return best;
}`,
      explanation: "The commitment is paid every hour whether used or not, while uncovered usage is charged at On-Demand. The optimum therefore sits near the baseline: committing more saves on busy hours but wastes money on quiet ones. Cost Explorer recommendations perform this optimisation over 7, 30 or 60 days of history.",
    },
    {
      kind: "self-check",
      id: "well-architected-review",
      title: "Run a mini Well-Architected review",
      difficulty: "hard",
      language: "text",
      prompt: "Review this workload against all six pillars: a web app on 4 x m5.2xlarge On-Demand instances in a single AZ behind an ALB (average CPU 12%), a single-AZ RDS PostgreSQL instance with automated backups disabled, an S3 bucket of user uploads (40 TB, all S3 Standard, mostly untouched after 30 days) accessed from private subnets through one NAT Gateway, deployments by SSH and `git pull`, IAM users with access keys on the instances, no tags, no budgets. For each pillar, list at least one risk and a concrete AWS remediation, then prioritise the top three.",
      requirements: ["At least one risk and remediation per pillar", "Remediations name specific AWS services or features", "A prioritised top three with reasoning"],
      hints: [
        "Start with the risks that could lose data or leak credentials; those usually outrank cost.",
        "Each pillar has obvious findings here: IaC/deployments, keys on instances, single AZ, oversized instances, storage class, utilisation.",
      ],
      checklist: [
        "Operational Excellence: replace SSH deployments with IaC and a CI/CD pipeline (e.g. CodeDeploy, ECS, or immutable AMIs via an ASG)",
        "Security: replace IAM user access keys with an instance profile role; add CloudTrail; use Session Manager instead of SSH",
        "Reliability: Multi-AZ RDS with automated backups and PITR enabled, ASG across 3 AZs, one NAT Gateway per AZ",
        "Performance Efficiency: rightsize/choose instance family with Compute Optimizer; consider Graviton; CloudFront for uploads delivery",
        "Cost Optimization: rightsize (12% CPU), Savings Plans for the baseline, S3 lifecycle to Standard-IA/Intelligent-Tiering, S3 gateway endpoint, tags + Budgets",
        "Sustainability: higher utilisation, Graviton, lifecycle to colder tiers, delete unneeded data",
        "Top three prioritises disabled backups/single-AZ database and long-term access keys above cost savings",
      ],
      solution: `Operational Excellence
- Risk: manual SSH + git pull deployments, no IaC -> drift, no rollback.
- Fix: CDK/CloudFormation for all resources; CI/CD with immutable deployments (ASG + launch template
  instance refresh, or containers on ECS); CloudWatch dashboards and alarms; runbooks.

Security
- Risk: IAM user access keys stored on instances; SSH open for deployments.
- Fix: instance profile role (temporary credentials via IMDSv2); delete the keys; Session Manager instead
  of SSH; CloudTrail organisation trail; GuardDuty; S3 Block Public Access and SSE-KMS where needed.

Reliability
- Risk: single AZ for everything; RDS backups disabled (no recovery from corruption or deletion).
- Fix: enable automated backups + PITR now; RDS Multi-AZ; ASG across 3 AZs (statically stable);
  NAT Gateway per AZ; AWS Backup plan with cross-account copy.

Performance Efficiency
- Risk: general-purpose 8-vCPU instances at 12% CPU; uploads served by the app.
- Fix: Compute Optimizer recommendations (e.g. smaller m7g instances in an ASG with target tracking);
  serve uploads via CloudFront with OAC; cache hot reads with ElastiCache if needed.

Cost Optimization
- Risk: oversized On-Demand fleet, 40 TB in S3 Standard, NAT processing S3 traffic, no tags or budgets.
- Fix: rightsize, then Compute Savings Plan for the baseline; S3 lifecycle (Intelligent-Tiering or
  Standard-IA after 30 days, Glacier for old uploads); S3 gateway endpoint; activate cost allocation
  tags; AWS Budgets + Cost Anomaly Detection.

Sustainability
- Risk: ~12% utilisation and hot storage for cold data waste energy.
- Fix: higher utilisation through rightsizing and Auto Scaling; Graviton; colder storage tiers;
  expire data that is no longer needed.

Top three:
1. Enable RDS backups/PITR and Multi-AZ (data loss is irreversible).
2. Remove access keys from instances, use roles and Session Manager (credential leak risk).
3. Multi-AZ ASG + IaC deployments (availability and safe change), then the cost work, which is
   large (rightsizing + lifecycle + endpoint likely cut the bill by half) but not urgent.`,
      explanation: "A review surfaces risks across all pillars and then prioritises by impact: irreversible data loss and credential exposure beat cost savings. The cost findings are still substantial, and several of them (rightsizing, Graviton, storage lifecycle) improve sustainability too.",
    },
  ],

  quiz: [
    {
      id: "q-pillars",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which of these are pillars of the AWS Well-Architected Framework? (Select all that apply)",
      options: ["Sustainability", "Scalability", "Operational Excellence", "Performance Efficiency", "Cost Optimization"],
      answers: [0, 2, 3, 4],
      optionNotes: [null, "Scalability is a property discussed under Reliability and Performance Efficiency, not a pillar.", null, null, null],
      explanation: "The six pillars are Operational Excellence, Security, Reliability, Performance Efficiency, Cost Optimization and Sustainability.",
    },
    {
      id: "q-nat",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Private ECS tasks read 20 TB/month from S3 through a NAT Gateway. What is the cheapest change that removes most of the NAT charges?",
      options: ["Move the tasks to public subnets with public IPs", "Add an S3 gateway VPC endpoint to the private route tables", "Replace the NAT Gateway with three NAT Gateways", "Enable S3 Transfer Acceleration"],
      answer: 1,
      optionNotes: ["Works but weakens security posture; gateway endpoints are free and keep tasks private.", null, "Improves resilience but adds cost.", "Adds cost and is for long-distance uploads."],
      explanation: "Gateway endpoints for S3 and DynamoDB have no hourly or per-GB charge and route S3 traffic privately, bypassing the NAT Gateway.",
    },
    {
      id: "q-sp-unused",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "If your usage in a given hour is below your Savings Plan commitment, you only pay for what you used.",
      answer: false,
      explanation: "The hourly commitment is always charged; unused commitment in an hour is lost. That is why you commit to the baseline.",
    },
    {
      id: "q-spot-fit",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which workload is the best fit for Spot Instances?",
      options: ["A single primary PostgreSQL instance", "A nightly video transcoding batch that checkpoints progress", "A license server that must never restart", "A stateful WebSocket server holding long-lived sessions on one instance"],
      answer: 1,
      explanation: "Spot capacity can be reclaimed with a two-minute warning; flexible, interruptible, checkpointed batch work tolerates that and saves up to 90%.",
    },
    {
      id: "q-tags",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A team added a `team` tag to all resources last week, but Cost Explorer shows no data when grouping by `team`. What is the most likely reason?",
      options: ["Tags only work in us-east-1", "The tag has not been activated as a cost allocation tag in the Billing console", "Cost Explorer can only group by AWS-generated tags", "Tags must be written in uppercase"],
      answer: 1,
      explanation: "User-defined tags must be activated as cost allocation tags; they then apply to cost data from activation onwards (not retroactively).",
    },
    {
      id: "q-budget-action",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which AWS service uses machine learning on your spend history to alert you about unusual cost spikes? (three words)",
      accepted: ["Cost Anomaly Detection", "AWS Cost Anomaly Detection"],
      explanation: "AWS Cost Anomaly Detection monitors spend by service, account, tag or cost category and alerts via email or SNS with root-cause details.",
    },
  ],

  recap: [
    "Cost optimization = right resource, right pricing model, supply matched to demand, and visibility with ownership.",
    "Savings Plans cover the steady baseline (unused commitment is lost), Spot covers interruptible work, Graviton improves price-performance.",
    "Data transfer and NAT Gateway processing are common hidden costs: use gateway endpoints, CloudFront and AZ-aware traffic.",
    "Activate and enforce cost allocation tags; use Cost Explorer, Budgets (with actions) and Cost Anomaly Detection.",
    "The Well-Architected Framework's six pillars (Operational Excellence, Security, Reliability, Performance Efficiency, Cost Optimization, Sustainability) structure reviews and trade-offs.",
  ],

  flashcards: [
    { id: "fc-6p", kind: "definition", front: "The six Well-Architected pillars", back: "Operational Excellence, Security, Reliability, Performance Efficiency, Cost Optimization, Sustainability." },
    { id: "fc-sp", kind: "concept", front: "How should you size a Savings Plan?", back: "To the steady baseline (about the minimum hourly On-Demand-equivalent usage x (1 − discount)); unused commitment is still billed." },
    { id: "fc-nat", kind: "mistake", front: "Why is S3 traffic through a NAT Gateway a cost mistake?", back: "NAT charges per GB processed; an S3 gateway endpoint is free and bypasses the NAT." },
    { id: "fc-tag", kind: "concept", front: "Cost allocation tags gotcha", back: "They must be activated in Billing and are not retroactive. Enforce them at creation with tag policies and IaC." },
    { id: "fc-spot", kind: "definition", front: "Spot Instances", back: "Spare EC2 capacity at up to 90% off, reclaimable with a two-minute notice; for fault-tolerant, flexible workloads." },
  ],

  references: [
    { label: "AWS Well-Architected Framework", url: "https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html" },
    { label: "Cost Optimization Pillar", url: "https://docs.aws.amazon.com/wellarchitected/latest/cost-optimization-pillar/welcome.html" },
    { label: "Savings Plans User Guide", url: "https://docs.aws.amazon.com/savingsplans/latest/userguide/what-is-savings-plans.html" },
    { label: "AWS Cost Explorer", url: "https://docs.aws.amazon.com/cost-management/latest/userguide/ce-what-is.html" },
    { label: "AWS Cost Anomaly Detection", url: "https://docs.aws.amazon.com/cost-management/latest/userguide/manage-ad.html" },
    { label: "Using cost allocation tags", url: "https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html" },
    { label: "AWS Well-Architected Tool", url: "https://docs.aws.amazon.com/wellarchitected/latest/userguide/intro.html" },
  ],
};

export default costOptimizationAndWellArchitected;
