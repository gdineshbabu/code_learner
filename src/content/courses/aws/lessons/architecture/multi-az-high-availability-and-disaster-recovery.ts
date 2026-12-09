import type { Lesson } from "@/types/content";

const multiAzHighAvailabilityAndDisasterRecovery: Lesson = {
  slug: "multi-az-high-availability-and-disaster-recovery",
  title: "Multi-AZ High Availability and Disaster Recovery: RTO, RPO and the Four DR Strategies",
  level: "advanced",
  minutes: 50,
  summary: "Design every tier to survive an Availability Zone failure, then choose and test a disaster recovery strategy (backup and restore, pilot light, warm standby or multi-site active/active) that meets the business RTO and RPO at an acceptable cost.",
  objectives: [
    "Design a multi-AZ architecture tier by tier (edge, load balancing, compute, data, caching)",
    "Size capacity for static stability so losing an AZ needs no emergency scaling",
    "Define RTO and RPO and calculate what a given backup or replication design achieves",
    "Compare the four DR strategies by RTO, RPO, cost and complexity, and choose one",
    "Plan failover with Route 53 health checks and Amazon Application Recovery Controller, backups with AWS Backup, and validation with AWS FIS",
  ],
  keyConcepts: ["Multi-AZ", "Static stability", "Health checks", "Failover", "RTO", "RPO", "Backup and restore", "Pilot light", "Warm standby", "Multi-site active/active", "AWS Backup", "Cross-Region replication", "Application Recovery Controller", "Zonal shift", "AWS Fault Injection Service"],

  what: `**High availability (HA)** keeps a workload running through *common* failures: an instance crash, a disk failure, a bad deployment, the loss of one **Availability Zone**. On AWS it is achieved mainly with **Multi-AZ** designs inside one Region.

**Disaster recovery (DR)** restores the business after *rare, large-scale* events: a Region-wide service disruption, data corruption, ransomware, or an operator deleting a production database. DR is measured by two numbers agreed with the business:

- **RTO (Recovery Time Objective):** the maximum acceptable time between the disruption and restored service.
- **RPO (Recovery Point Objective):** the maximum acceptable amount of data loss, measured as time (for example "the last 5 minutes of orders").

Multi-AZ alone is not DR: replication faithfully copies a \`DROP TABLE\` to every AZ in milliseconds.`,

  why: `Downtime costs money, trust and sometimes regulatory penalties; lost data can be worse. But resilience has a price: a fully active second Region roughly doubles infrastructure cost and adds real complexity. The architect's job is to match resilience to business impact: an internal wiki can tolerate a day of downtime, a payments ledger cannot lose a single committed transaction.

The Module 1 lessons showed *why* redundancy multiplies availability. This lesson turns that into concrete designs, numbers you can defend (RTO/RPO), and a tested plan, because an untested DR plan is a hope, not a plan.`,

  how: `### Multi-AZ, tier by tier

| Tier | Multi-AZ design |
|---|---|
| DNS and edge | Route 53 and CloudFront are global services with no AZ dependency |
| Load balancing | An ALB/NLB with nodes in every enabled AZ (at least two) |
| Compute | An Auto Scaling group spread across 3 AZs, or ECS/EKS services with AZ spread, or Lambda (multi-AZ by default) |
| Relational data | RDS Multi-AZ (synchronous standby, automatic failover, typically within 60 seconds) or a Multi-AZ DB cluster / Aurora with replicas in other AZs (failover usually under 30 seconds) |
| NoSQL and objects | DynamoDB, S3, SQS and EFS (Regional) replicate across AZs automatically |
| Cache | ElastiCache with Multi-AZ replicas and automatic failover |
| Egress | One NAT Gateway per AZ so an AZ failure does not break the others |

### From HA to DR

DR adds a **second Region** (or account) and a **recovery strategy**. AWS describes four, from cheapest and slowest to most expensive and fastest:

1. **Backup and restore:** back up data (and infrastructure as code) to the DR Region; rebuild everything after a disaster. RTO/RPO: hours.
2. **Pilot light:** data is continuously replicated; core infrastructure exists but compute is switched off or scaled to zero. RTO: tens of minutes; RPO: seconds to minutes.
3. **Warm standby:** a scaled-down but fully functional copy runs and can take traffic; scale up on failover. RTO: minutes; RPO: seconds.
4. **Multi-site active/active:** full capacity serves traffic in several Regions at once. RTO: near zero; RPO: near zero (depends on the data replication model).

Recovery is then a sequence: **detect → decide → fail over (DNS/routing, promote data stores, scale) → validate → communicate**, and later **fail back**.`,

  subtopics: [
    {
      title: "Static stability",
      body: `A design is **statically stable** if it keeps working when an AZ fails *without needing to make changes*, such as launching instances or updating DNS during the event. During a large outage, control-plane actions (launching EC2, creating resources) may be slower or impaired, while data-plane actions (serving traffic on existing resources) keep working.

For a fleet that needs capacity **P** at peak across **N** AZs, static stability means provisioning \`ceil(P / (N − 1))\` per AZ. With three AZs that is 50% over-provisioning, with two AZs 100%, which is one reason three AZs is the common default. Equally, pre-provisioned NAT Gateways per AZ, Aurora replicas in other AZs and health checks that fail over without human action are all forms of static stability.`,
    },
    {
      title: "Health checks and failover",
      body: `Failover is only as good as failure detection:

- **ELB health checks** remove unhealthy targets in seconds; Auto Scaling can use them to replace instances.
- **Route 53 health checks** probe endpoints from multiple locations every 30 seconds (or 10 seconds with fast checks) and mark them unhealthy after a failure threshold (3 by default). **Failover routing** answers with the secondary record while the primary is unhealthy; clients follow after the record's **TTL** expires, so keep TTLs short (60 s) for failover records. **Latency** or **weighted** routing with health checks enables active/active.
- Health checks should test what matters (a deep \`/health\` that touches dependencies) but avoid cascading failures: if a shared dependency is down, failing *every* instance helps nobody.
- **Amazon Application Recovery Controller (ARC)** provides **zonal shift** (move load balancer traffic away from an impaired AZ, manually or automatically with **zonal autoshift**), **routing controls** (highly available on/off switches for Route 53 failover with safety rules) and **readiness checks**. Its data plane is designed to work during Regional impairments, unlike changing records through the Route 53 API.`,
    },
    {
      title: "Backups and cross-Region replication",
      body: `**AWS Backup** centralises policy-based backups for EC2/EBS, RDS/Aurora, DynamoDB, EFS, FSx, S3 and more: backup plans (frequency, retention, lifecycle to cold storage), **cross-Region and cross-account copies**, and **Vault Lock** for immutable (WORM) backups that even an administrator cannot delete, a key defence against ransomware and malicious insiders.

Continuous replication options for lower RPO:

| Service | Mechanism | Typical RPO |
|---|---|---|
| S3 | Cross-Region Replication (optionally Replication Time Control: 99.99% within 15 minutes) | seconds to minutes |
| Aurora | Global Database, storage-level replication to up to 10 secondary Regions | typically under 1 second |
| RDS | Cross-Region read replica (asynchronous), promote on failover | seconds to minutes |
| DynamoDB | Global tables, multi-active replication between Regions (eventual by default; multi-Region strong consistency available) | typically seconds; zero with strong consistency |
| EC2 servers | AWS Elastic Disaster Recovery (block-level continuous replication) | seconds |

Point-in-time recovery (RDS/Aurora PITR, DynamoDB PITR) is your answer to **logical** disasters (bad deploy, deleted data), which replication cannot fix.`,
    },
    {
      title: "Choosing a DR strategy",
      body: `Start from the business impact analysis: what does one hour of downtime and one hour of lost data cost? Then pick the cheapest strategy that meets the RTO/RPO:

| Strategy | RTO | RPO | Standing cost in DR Region |
|---|---|---|---|
| Backup and restore | hours | hours (minutes with PITR copies) | storage only |
| Pilot light | tens of minutes | seconds–minutes | data replicas + minimal core |
| Warm standby | minutes | seconds | scaled-down full stack |
| Multi-site active/active | near zero | near zero | full stack (or more) |

Infrastructure as code is essential for every strategy: without it you cannot rebuild a Region reliably. Remember **dependencies**: the DR Region needs its own copies of secrets, KMS keys (multi-Region keys), container images (ECR replication), AMIs and quotas raised in advance.`,
    },
    {
      title: "Testing resilience: game days and AWS FIS",
      body: `**AWS Fault Injection Service (FIS)** runs controlled chaos experiments: stop or terminate instances, inject CPU or network latency, fail over RDS/Aurora, throttle API calls, pause EBS I/O, or simulate the loss of power to an entire AZ with the "AZ Availability: Power Interruption" scenario. Experiments have **stop conditions** tied to CloudWatch alarms so they abort if customer impact exceeds a threshold.

Run **game days** that exercise the full DR runbook, including the human steps and communication, at least yearly and after big architecture changes. Measure achieved RTO and RPO and compare them with the objectives; the gap is your backlog. AWS Resilience Hub can assess an application against its RTO/RPO targets and recommend improvements.`,
    },
  ],

  syntax: {
    body: "Route 53 failover records with a health check (CloudFormation YAML, display-only). The secondary points to the DR Region and is only returned while the primary's health check fails.",
    code: {
      language: "yaml",
      filename: "dns-failover.yaml",
      code: `Resources:
  PrimaryHealthCheck:
    Type: AWS::Route53::HealthCheck
    Properties:
      HealthCheckConfig:
        Type: HTTPS
        FullyQualifiedDomainName: api-eu-west-1.example.com
        ResourcePath: /health
        RequestInterval: 10        # fast health checks
        FailureThreshold: 3
  PrimaryRecord:
    Type: AWS::Route53::RecordSet
    Properties:
      HostedZoneName: example.com.
      Name: api.example.com.
      Type: CNAME
      TTL: "60"
      SetIdentifier: primary
      Failover: PRIMARY
      HealthCheckId: !Ref PrimaryHealthCheck
      ResourceRecords: [api-eu-west-1.example.com]
  SecondaryRecord:
    Type: AWS::Route53::RecordSet
    Properties:
      HostedZoneName: example.com.
      Name: api.example.com.
      Type: CNAME
      TTL: "60"
      SetIdentifier: secondary
      Failover: SECONDARY
      ResourceRecords: [api-eu-central-1.example.com]`,
    },
  },

  examples: [
    {
      id: "rto-rpo-calc",
      title: "What RTO and RPO does a design actually achieve?",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function drMetrics({ backupEveryMin, copyLagMin = 0, detectMin, decideMin, restoreMin, validateMin }) {
  return {
    worstCaseRpoMin: backupEveryMin + copyLagMin,               // data written just after the last backup
    rtoMin: detectMin + decideMin + restoreMin + validateMin,  // every step of recovery counts
  };
}

console.log("nightly snapshot:", drMetrics({ backupEveryMin: 1440, copyLagMin: 60, detectMin: 10, decideMin: 30, restoreMin: 240, validateMin: 30 }));
console.log("PITR + replica:", drMetrics({ backupEveryMin: 5, detectMin: 2, decideMin: 5, restoreMin: 10, validateMin: 5 }));`,
      expectedOutput: `nightly snapshot: { worstCaseRpoMin: 1500, rtoMin: 310 }
PITR + replica: { worstCaseRpoMin: 5, rtoMin: 22 }`,
      explanation: "RPO is driven by how often data leaves the failure domain (backup frequency plus copy lag), RTO by the whole recovery sequence, including detection and the human decision to fail over, which teams routinely forget. A nightly snapshot copied to another Region can lose up to 25 hours of data in the worst case.",
    },
    {
      id: "static-stability",
      title: "Sizing for static stability across AZs",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function staticallyStable(peak, azs) {
  const perAz = Math.ceil(peak / (azs - 1)); // survive the loss of any one AZ
  const total = perAz * azs;
  return { azs, perAz, total, overProvisionPct: Math.round((total / peak - 1) * 100) };
}

for (const azs of [2, 3, 4]) console.log(staticallyStable(12, azs));`,
      expectedOutput: `{ azs: 2, perAz: 12, total: 24, overProvisionPct: 100 }
{ azs: 3, perAz: 6, total: 18, overProvisionPct: 50 }
{ azs: 4, perAz: 4, total: 16, overProvisionPct: 33 }`,
      explanation: "More AZs reduce the cost of static stability: each surviving AZ only has to absorb a smaller share. Three AZs is the usual sweet spot; Auto Scaling can still add capacity later, but the workload no longer *depends* on it during an AZ event.",
    },
    {
      id: "dns-failover-sim",
      title: "Route 53 failover timing",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// statuses: result of each health-check round for the primary (true = healthy)
function simulateFailover(statuses, { intervalSec = 30, threshold = 3, ttlSec = 60 } = {}) {
  let consecutiveFails = 0;
  let active = "primary";
  const events = [];
  statuses.forEach((ok, i) => {
    const t = i * intervalSec;
    consecutiveFails = ok ? 0 : consecutiveFails + 1;
    if (active === "primary" && consecutiveFails >= threshold) {
      active = "secondary";
      events.push("failover at t=" + t + "s, clients switched by t=" + (t + ttlSec) + "s");
    }
  });
  return events.length ? events : ["no failover"];
}

const flapping = [true, false, true, false, false, true];
const outage = [true, false, false, false, false];
console.log(simulateFailover(flapping));
console.log(simulateFailover(outage));
console.log(simulateFailover(outage, { intervalSec: 10, ttlSec: 30 }));`,
      expectedOutput: `[ 'no failover' ]
[ 'failover at t=90s, clients switched by t=150s' ]
[ 'failover at t=30s, clients switched by t=60s' ]`,
      explanation: "The failure threshold prevents flapping on a single failed probe, at the price of detection time (threshold x interval). DNS TTL adds more delay because resolvers cache the old answer. Fast health checks (10 s) and short TTLs cut failover from about 2.5 minutes to about 1 minute. (Real Route 53 aggregates many checker locations: an endpoint is healthy if more than 18% of checkers report it healthy.)",
    },
    {
      id: "dr-chooser",
      title: "Real-world: picking the cheapest DR strategy that meets the objectives",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Achievable RTO/RPO (minutes) and standing cost as a fraction of production cost.
// Ordered from cheapest to most expensive.
const STRATEGIES = [
  { name: "backup & restore", rtoMin: 480, rpoMin: 60, costFactor: 0.05 },
  { name: "pilot light", rtoMin: 60, rpoMin: 1, costFactor: 0.15 },
  { name: "warm standby", rtoMin: 15, rpoMin: 1, costFactor: 0.4 },
  { name: "multi-site active/active", rtoMin: 1, rpoMin: 0, costFactor: 1.0 },
];

function chooseDr(rtoTargetMin, rpoTargetMin, monthlyProdCost) {
  const s = STRATEGIES.find((x) => x.rtoMin <= rtoTargetMin && x.rpoMin <= rpoTargetMin);
  return s.name + " (~$" + Math.round(s.costFactor * monthlyProdCost) + "/month extra)";
}

console.log("internal wiki:", chooseDr(1440, 1440, 2000));
console.log("order API:", chooseDr(120, 5, 20000));
console.log("checkout:", chooseDr(15, 1, 20000));
console.log("payments ledger:", chooseDr(1, 0, 50000));`,
      expectedOutput: `internal wiki: backup & restore (~$100/month extra)
order API: pilot light (~$3000/month extra)
checkout: warm standby (~$8000/month extra)
payments ledger: multi-site active/active (~$50000/month extra)`,
      explanation: "The numbers are representative, not guarantees; your own game days determine real RTO/RPO. The pattern matters: each workload gets the cheapest strategy that meets its objectives, which is why one company often runs several DR strategies at once. Note how the order API's tight RPO (5 minutes) rules out backup and restore even though its RTO would allow it.",
    },
  ],

  visualization: {
    id: "aws-architecture",
    caption: "Trace a request through Route 53, the load balancer and subnets in several AZs. Imagine one AZ disappearing: which components keep serving, which fail over automatically, and which would need a human decision?",
  },

  internals: `### Why AZs fail independently

Each AZ is one or more discrete data centres with independent power, cooling and networking, located kilometres apart but within about 100 km (60 miles) for low-latency synchronous replication. AWS deploys most changes one AZ at a time and one Region at a time, so a bad deployment is contained. Regional services (S3, DynamoDB, SQS, Lambda) are themselves built as cells spread across AZs.

### Control plane vs data plane

The **data plane** delivers the service (routing packets, serving queries, running instances); the **control plane** changes configuration (create, update, delete). Data planes are simpler and more available, so recovery plans should rely on data-plane operations: Route 53 health checks evaluating and changing DNS answers, ARC routing controls, Aurora Global Database failover of an existing secondary, already-running warm standby capacity. Plans that require creating resources during the event depend on the control plane, possibly in the impaired Region.

### What failover actually does to data

- **RDS Multi-AZ:** writes are committed synchronously to the standby; failover flips the DNS name of the endpoint, so applications must reconnect (and should use short DNS caching; RDS Proxy reduces failover time further).
- **Aurora:** six copies of data across three AZs in a shared storage volume; promoting a replica does not copy data.
- **Cross-Region replication** is asynchronous for performance, so a Regional failover can lose the replication lag (your RPO), and after failing over you must re-establish replication in the reverse direction before failing back.

> [!WARNING]
> Split brain: if both Regions believe they are primary and accept writes for the same data, you get conflicting records. Use a single, highly available failover switch (ARC routing controls) and fence the old primary.`,

  mistakes: [
    {
      title: "Treating replication or Multi-AZ as a backup",
      explanation: "Replication copies corruption, accidental deletes and ransomware encryption as fast as good data. Keep point-in-time recovery and immutable, cross-account backups (AWS Backup with Vault Lock) in addition to replicas.",
    },
    {
      title: "Planning to scale up during the outage",
      explanation: "If surviving AZs must launch new capacity during an AZ event, you are competing with every other customer for capacity and depending on the control plane. Pre-provision for static stability on critical tiers.",
      wrong: { language: "yaml", code: `# 3 AZs, peak needs 12 instances
MinSize: 12   # 4 per AZ: losing an AZ leaves 8, and depends on scaling out in time
MaxSize: 24` },
      right: { language: "yaml", code: `# Statically stable: ceil(12 / (3 - 1)) = 6 per AZ
MinSize: 18
MaxSize: 30` },
    },
    {
      title: "A single NAT Gateway for all private subnets",
      explanation: "If its AZ fails, instances in the other AZs lose internet egress too. Deploy one NAT Gateway per AZ and route each private subnet to the NAT in its own AZ (it also avoids cross-AZ data charges).",
    },
    {
      title: "Never testing the DR plan",
      explanation: "Missing IAM permissions in the DR account, unreplicated secrets, unraised quotas and stale runbooks are only found when you fail over. Run regular game days and FIS experiments and measure real RTO/RPO.",
    },
    {
      title: "Long DNS TTLs on failover records",
      explanation: "A 1-day TTL means resolvers can keep sending users to the failed Region for a day. Use 60 seconds or less on records involved in failover (alias records to AWS resources use the target's TTL).",
    },
  ],

  bestPractices: [
    "Use at least two, preferably three AZs for every tier, and design for static stability on critical paths.",
    "Agree RTO and RPO per workload with the business before choosing a DR strategy; choose the cheapest strategy that meets them.",
    "Back up with AWS Backup to a separate account and Region with Vault Lock; enable PITR on databases.",
    "Rely on data-plane mechanisms for failover (health checks, ARC routing controls, pre-provisioned standby) rather than creating resources during the event.",
    "Keep the DR Region ready: infrastructure as code, replicated images, secrets, multi-Region KMS keys and raised quotas.",
    "Test regularly with AWS FIS and game days, with alarm-based stop conditions, and track achieved RTO/RPO.",
    "Write a runbook for failover *and* failback, including who decides and how customers are informed.",
  ],

  interview: [
    {
      question: "What is the difference between high availability and disaster recovery?",
      answer: "High availability keeps the service running through common, localised failures (instances, disks, an AZ), usually automatically and within one Region, with no data loss. Disaster recovery restores service and data after rare, large events (Region disruption, data corruption, ransomware, operator error), usually in another Region or from backups, and is measured by RTO and RPO. Multi-AZ replication helps HA but does not protect against logical corruption, so DR also needs point-in-time backups.",
      level: "intermediate",
    },
    {
      question: "Explain pilot light vs warm standby. When would you choose each?",
      answer: "Both continuously replicate data to the DR Region. In pilot light, compute is off or scaled to zero; on failover you start or scale it up and switch traffic, giving an RTO of tens of minutes at low standing cost. In warm standby a scaled-down but fully working stack runs and can serve traffic immediately; you scale up after switching, giving an RTO of minutes, at higher cost. Choose pilot light when tens of minutes of downtime is acceptable, warm standby when the RTO is minutes or you want to continuously verify the DR stack with real traffic.",
      level: "advanced",
    },
    {
      question: "What is static stability, and how does it affect capacity planning?",
      answer: "A statically stable system keeps working during a failure without needing to change anything, such as launching instances or modifying configuration, because control planes may be impaired during large events. For compute it means provisioning enough capacity in the remaining AZs to carry peak load when one AZ is lost: ceil(peak / (N − 1)) per AZ, 50% extra with three AZs.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "static-capacity",
      title: "Compute statically stable capacity",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `staticCapacity(peak, azs)` returning `{ perAz, total }`: the number of instances to run in each AZ so that the remaining AZs can still serve `peak` instances' worth of load if any one AZ fails, and the total across all AZs. Assume `azs >= 2`.",
      requirements: ["Survive the loss of one AZ", "Round up to whole instances", "Return per-AZ and total counts"],
      input: "staticCapacity(10, 3)",
      expectedOutput: "{ perAz: 5, total: 15 }",
      starter: `function staticCapacity(peak, azs) {
  const perAz = Math.ceil(peak / azs);
  return { perAz, total: perAz * azs };
}
`,
      hints: [
        "After one AZ fails, how many AZs are left to carry the peak?",
        "Divide the peak by `azs - 1` and round up with `Math.ceil`.",
      ],
      tests: [
        { description: "3 AZs, peak 10", call: "staticCapacity(10, 3)", expected: { perAz: 5, total: 15 } },
        { description: "2 AZs need full duplication", call: "staticCapacity(7, 2)", expected: { perAz: 7, total: 14 } },
        { description: "4 AZs, peak 9", call: "staticCapacity(9, 4)", expected: { perAz: 3, total: 12 } },
        { description: "rounding up", call: "staticCapacity(11, 3)", expected: { perAz: 6, total: 18 }, hidden: true },
      ],
      solution: `function staticCapacity(peak, azs) {
  const perAz = Math.ceil(peak / (azs - 1));
  return { perAz, total: perAz * azs };
}`,
      explanation: "Dividing by `azs` only covers normal operation; after losing one AZ the survivors must carry everything. That is the over-provisioning price of static stability: 100% with two AZs, 50% with three.",
    },
    {
      kind: "code",
      id: "choose-dr",
      title: "Choose a DR strategy from RTO and RPO",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `chooseDrStrategy(rtoMin, rpoMin)` that returns the **cheapest** strategy meeting both objectives, using this table (cheapest first): `backup-restore` achieves RTO 480 / RPO 60, `pilot-light` RTO 60 / RPO 1, `warm-standby` RTO 15 / RPO 1, `active-active` RTO 1 / RPO 0 (minutes). A strategy meets the objectives if its achievable RTO ≤ target RTO **and** its achievable RPO ≤ target RPO. If none qualifies (e.g. RTO 0), return `\"not achievable\"`.",
      requirements: ["Check both RTO and RPO", "Prefer the cheapest qualifying strategy", "Handle impossible targets"],
      input: "chooseDrStrategy(120, 5)",
      expectedOutput: "'pilot-light'",
      starter: `function chooseDrStrategy(rtoMin, rpoMin) {
  if (rtoMin >= 480) return "backup-restore";
  if (rtoMin >= 60) return "pilot-light";
  if (rtoMin >= 15) return "warm-standby";
  return "active-active";
}
`,
      hints: [
        "Put the table in an array ordered from cheapest to most expensive.",
        "Use `find` with a condition on both fields, and fall back to `\"not achievable\"` when it returns undefined.",
      ],
      tests: [
        { description: "RPO rules out backup & restore", call: "chooseDrStrategy(600, 5)", expected: "pilot-light" },
        { description: "relaxed objectives", call: "chooseDrStrategy(1440, 1440)", expected: "backup-restore" },
        { description: "minutes of downtime", call: "chooseDrStrategy(20, 1)", expected: "warm-standby" },
        { description: "zero data loss", call: "chooseDrStrategy(60, 0)", expected: "active-active" },
        { description: "impossible RTO", call: "chooseDrStrategy(0, 0)", expected: "not achievable", hidden: true },
      ],
      solution: `const STRATEGIES = [
  { name: "backup-restore", rto: 480, rpo: 60 },
  { name: "pilot-light", rto: 60, rpo: 1 },
  { name: "warm-standby", rto: 15, rpo: 1 },
  { name: "active-active", rto: 1, rpo: 0 },
];

function chooseDrStrategy(rtoMin, rpoMin) {
  const s = STRATEGIES.find((x) => x.rto <= rtoMin && x.rpo <= rpoMin);
  return s ? s.name : "not achievable";
}`,
      explanation: "Both objectives constrain the choice independently: a generous RTO with a strict RPO still needs continuous replication. Ordering by cost and taking the first match encodes \"cheapest strategy that meets the business requirement\".",
    },
    {
      kind: "self-check",
      id: "dr-plan",
      title: "Write a DR plan for an e-commerce platform",
      difficulty: "hard",
      language: "text",
      prompt: "An e-commerce platform in eu-west-1 runs an ALB, an ECS Fargate service, Aurora PostgreSQL, DynamoDB (carts), S3 (product images) and ElastiCache. The business sets RTO 30 minutes and RPO 1 minute for checkout. Write a DR design and runbook: strategy, what is pre-provisioned in the DR Region, data replication per store, how traffic fails over, how you protect against data corruption, and how you test it.",
      requirements: ["Named strategy justified against RTO/RPO", "Replication mechanism per data store", "Traffic failover mechanism", "Backups for logical corruption", "Test plan with measured RTO/RPO"],
      hints: [
        "An RPO of 1 minute rules out backup and restore; an RTO of 30 minutes allows pilot light or warm standby.",
        "Think about what is *not* data but still needed: images, secrets, keys, quotas.",
      ],
      checklist: [
        "Chooses pilot light or warm standby with a reason tied to the 30-minute RTO and 1-minute RPO",
        "Aurora Global Database (or cross-Region replica), DynamoDB global tables and S3 CRR are specified",
        "ElastiCache is treated as rebuildable (warm from the database) or replicated with Global Datastore",
        "Failover uses Route 53 failover records with health checks or ARC routing controls, with short TTLs",
        "AWS Backup with cross-account copies and Vault Lock plus PITR address logical corruption",
        "ECR images, secrets, KMS multi-Region keys and service quotas are prepared in the DR Region",
        "A game day or FIS experiment schedule measures achieved RTO/RPO, and failback is described",
      ],
      solution: `Strategy: warm standby in eu-central-1 (pilot light could meet 30 min, but warm standby lets us
verify the stack continuously and gives margin on the RTO).

Pre-provisioned in DR Region (all via the same CDK app, parameterised by Region):
- VPC across 3 AZs, ALB, ECS service with desired count 2 (prod runs 12), auto scaling ready to 18
- Aurora Global Database secondary cluster (1 reader instance), DynamoDB global table replica
- S3 bucket with Cross-Region Replication (+ RTC) for product images
- ECR replication, Secrets Manager replica secrets, multi-Region KMS keys, raised Fargate quotas
- ElastiCache cluster created empty; cache warms from the database after failover

Data: Aurora Global DB (replication lag < 1 s, alarm if > 30 s), DynamoDB global tables, S3 CRR.
Logical corruption: Aurora PITR (35 days), DynamoDB PITR, AWS Backup daily copies to a separate
backup account in a third Region with Vault Lock (compliance mode, 35-day retention).

Failover runbook (target 30 min):
1. Detect: Route 53 health checks + CloudWatch composite alarm page on-call (5 min)
2. Decide: incident commander confirms Regional impairment (5 min)
3. Flip ARC routing control to DR; Route 53 failover records (TTL 60 s) now answer with DR ALB
4. Aurora Global Database cross-Region failover (switchover if the primary is healthy; failover if not)
5. Scale ECS to 12 tasks; verify synthetic checkout canary (CloudWatch Synthetics) passes (10 min)
6. Communicate status page update; record achieved RTO and replication lag at failover (RPO)
Failback: re-establish replication towards eu-west-1, switch over during a quiet window.

Testing: quarterly game day performing a full switchover; monthly FIS experiments (AZ power
interruption scenario, Aurora failover) with stop conditions on checkout error-rate alarms.`,
      explanation: "A credible DR plan is a strategy matched to objectives, every data store covered by replication *and* backups, a failover path that relies on the data plane, pre-staged dependencies, and evidence from tests. Without measured RTO/RPO, the objectives are only assumptions.",
    },
  ],

  quiz: [
    {
      id: "q-rto-rpo",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "The business says: \"We can be down for 4 hours but must not lose more than 15 minutes of orders.\" Which values are these?",
      options: ["RTO 15 min, RPO 4 h", "RTO 4 h, RPO 15 min", "SLA 4 h, SLO 15 min", "MTTR 4 h, MTBF 15 min"],
      answer: 1,
      explanation: "RTO is the tolerated downtime, RPO the tolerated data loss measured in time.",
    },
    {
      id: "q-replication-backup",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "An RDS Multi-AZ deployment protects you from an engineer accidentally running `DELETE FROM orders` without a WHERE clause.",
      answer: false,
      explanation: "The delete is replicated synchronously to the standby. You need point-in-time recovery or backups to restore the data.",
    },
    {
      id: "q-dr-scenario",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "RTO 1 hour, RPO 5 minutes, tight budget. Which DR strategy is the best fit?",
      options: ["Backup and restore with nightly snapshots", "Pilot light", "Warm standby", "Multi-site active/active"],
      answer: 1,
      optionNotes: ["Nightly snapshots give an RPO of up to 24 hours.", null, "Meets the goals but costs more than needed.", "Far more expensive than required."],
      explanation: "Pilot light replicates data continuously (RPO seconds to minutes) and keeps compute off, recovering in tens of minutes at low cost.",
    },
    {
      id: "q-static",
      format: "text",
      category: "output",
      difficulty: "medium",
      prompt: "Peak load needs 20 instances. The ASG spans 3 AZs and must be statically stable for the loss of one AZ. How many instances run in total?",
      accepted: ["30"],
      explanation: "ceil(20 / (3 − 1)) = 10 per AZ, times 3 AZs = 30.",
    },
    {
      id: "q-failover-ttl",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A team tests Route 53 failover: the health check turns unhealthy within a minute, yet many users still reach the failed Region for hours. What is the most likely cause?",
      options: ["Route 53 health checks only run once per hour", "The failover records have a very long TTL, so resolvers keep the cached answer", "Failover routing requires CloudFront", "The secondary record has no health check"],
      answer: 1,
      explanation: "Resolvers cache DNS answers for the TTL. Failover records should use short TTLs (60 s or less). The secondary does not need its own health check for basic failover.",
    },
    {
      id: "q-dataplane",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which recovery actions rely mainly on the data plane and are therefore preferred during a Regional impairment? (Select all that apply)",
      options: ["Route 53 health checks changing DNS answers via failover records", "Toggling an ARC routing control", "Creating a new VPC and RDS instance in the DR Region from scratch", "Shifting traffic to an already running warm standby"],
      answers: [0, 1, 3],
      explanation: "Creating resources depends on control planes and takes time. Health-check evaluation, routing controls and pre-provisioned capacity are designed to work when things are broken.",
    },
  ],

  recap: [
    "HA handles common failures within a Region with Multi-AZ designs; DR recovers from rare large events, measured by RTO (downtime) and RPO (data loss).",
    "Static stability: pre-provision ceil(peak / (N − 1)) per AZ so losing an AZ needs no emergency changes.",
    "Four DR strategies trade cost for speed: backup and restore, pilot light, warm standby, multi-site active/active.",
    "Replication protects against infrastructure loss, backups (PITR, AWS Backup with Vault Lock) against logical corruption; you need both.",
    "Fail over with data-plane mechanisms (health checks, ARC), short TTLs and pre-staged dependencies; test with FIS and game days.",
  ],

  flashcards: [
    { id: "fc-rto", kind: "definition", front: "RTO vs RPO", back: "RTO: maximum acceptable downtime. RPO: maximum acceptable data loss, measured as time before the disruption." },
    { id: "fc-dr4", kind: "concept", front: "The four AWS DR strategies (cheapest first)", back: "Backup and restore → pilot light → warm standby → multi-site active/active." },
    { id: "fc-static", kind: "concept", front: "Static stability", back: "The system keeps working during a failure without making changes (no launches, no config updates): capacity and failover paths are pre-provisioned." },
    { id: "fc-replica", kind: "mistake", front: "Why is a replica not a backup?", back: "Replication copies deletes, corruption and ransomware instantly. Use PITR and immutable cross-account backups too." },
    { id: "fc-fis", kind: "definition", front: "AWS Fault Injection Service", back: "Managed chaos engineering: inject faults (instance stops, latency, AZ power interruption, DB failover) with alarm-based stop conditions." },
  ],

  references: [
    { label: "Disaster Recovery of Workloads on AWS (whitepaper)", url: "https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-workloads-on-aws.html" },
    { label: "Reliability Pillar: Well-Architected Framework", url: "https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/welcome.html" },
    { label: "Static stability using Availability Zones (Builders' Library)", url: "https://aws.amazon.com/builders-library/static-stability-using-availability-zones/" },
    { label: "Amazon Application Recovery Controller", url: "https://docs.aws.amazon.com/r53recovery/latest/dg/what-is-route53-recovery.html" },
    { label: "AWS Backup Developer Guide", url: "https://docs.aws.amazon.com/aws-backup/latest/devguide/whatisbackup.html" },
    { label: "AWS Fault Injection Service User Guide", url: "https://docs.aws.amazon.com/fis/latest/userguide/what-is.html" },
  ],
};

export default multiAzHighAvailabilityAndDisasterRecovery;
