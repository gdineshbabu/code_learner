import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: EC2 fundamentals                                                 */
/* -------------------------------------------------------------------------- */

const ec2Fundamentals: Lesson = {
  slug: "ec2-fundamentals",
  title: "Amazon EC2: Instances, AMIs, Lifecycle and Purchasing Options",
  level: "beginner",
  minutes: 40,
  summary: "Launch and reason about virtual servers: instance types, AMIs, user data, the instance metadata service, lifecycle states and how On-Demand, Savings Plans, Reserved and Spot pricing change the bill.",
  objectives: [
    "Decode an instance type name and pick a family for a workload",
    "Explain AMIs, user data and the instance metadata service (IMDSv2)",
    "Predict what persists and what is billed across stop, start, reboot and terminate",
    "Combine On-Demand, Savings Plans and Spot to minimise cost for a load profile",
  ],
  keyConcepts: ["Instance type", "AMI", "User data", "IMDSv2", "Instance lifecycle", "On-Demand", "Savings Plans", "Reserved Instances", "Spot Instances", "Placement groups"],

  what: `**Amazon Elastic Compute Cloud (EC2)** provides resizable virtual machines, called **instances**, in the AWS cloud. It is AWS's core IaaS service: you choose the CPU/memory shape (**instance type**), the disk image to boot from (**Amazon Machine Image, AMI**), the network (VPC subnet and security groups) and the storage (EBS volumes), and you get a server with root access in roughly a minute.

You pay per second of running time (60-second minimum for Linux and Windows) at a rate determined by the instance type, Region, operating system and **purchasing option**: On-Demand, Savings Plans, Reserved Instances, Spot or Dedicated.`,

  why: `Many workloads still need a full operating system: legacy applications, databases you tune yourself, software with OS-level dependencies, GPU workloads, game servers, or anything that runs longer than Lambda's 15-minute limit.

EC2 gives you that control without buying hardware, and its pricing options let you trade flexibility for discounts: a steady baseline on a Savings Plan can cost about half of On-Demand, and fault-tolerant batch jobs on Spot can cost up to 90% less. Understanding the instance lifecycle also prevents real incidents, such as losing data on an instance store volume or a public IP changing after a stop/start.`,

  how: `When you call \`RunInstances\`:

1. EC2 picks a physical host in the subnet's Availability Zone with capacity for your instance type.
2. The **Nitro hypervisor** allocates vCPUs and memory; Nitro cards attach the network interface (ENI) and EBS volumes as NVMe devices.
3. The instance boots from the AMI's root volume snapshot (copied lazily to a new EBS volume).
4. **cloud-init** reads **user data** and runs your bootstrap script once, as root, on first boot.
5. Software on the instance can query the **Instance Metadata Service (IMDS)** at \`169.254.169.254\` for its ID, AZ and the **temporary credentials** of its IAM role.

The instance moves through **lifecycle states**: \`pending\` → \`running\` → (\`stopping\` → \`stopped\` → \`pending\` …) → \`shutting-down\` → \`terminated\`. You are billed for compute only while \`running\`; EBS volumes are billed whenever they exist, even while stopped.`,

  subtopics: [
    {
      title: "Instance types and families",
      body: `A name like \`m7g.2xlarge\` encodes: **family** \`m\` (general purpose), **generation** \`7\`, **attributes** \`g\` (AWS Graviton, Arm), and **size** \`2xlarge\`. Each size step roughly doubles vCPU, memory and price.

| Family | Optimised for | Typical use |
|---|---|---|
| \`t\` (t3, t4g) | Burstable CPU with credits | Dev, small web apps |
| \`m\` | Balanced CPU:memory (1:4) | Web/app servers |
| \`c\` | Compute (1:2) | Batch, encoding, high-traffic APIs |
| \`r\`, \`x\` | Memory (1:8 and more) | In-memory caches, large databases |
| \`i\`, \`d\` | Local NVMe storage | NoSQL, data warehouses |
| \`g\`, \`p\`, \`inf\`, \`trn\` | GPUs / ML accelerators | ML training and inference |

Common attribute letters: \`g\` Graviton, \`i\` Intel, \`a\` AMD, \`d\` local NVMe disk, \`n\` enhanced networking. Graviton instances typically offer around 20% lower price for similar or better performance, if your software runs on Arm64.`,
    },
    {
      title: "AMIs and user data",
      body: `An **AMI** is a template containing a root volume snapshot, launch permissions and block device mappings. Use AWS-provided images (Amazon Linux 2023, Ubuntu), Marketplace images, or bake your own with **EC2 Image Builder** or Packer. AMIs are **regional**; copy them to use in other Regions.

**User data** is a script (max 16 KB) that cloud-init runs on first boot. It is ideal for small bootstrap steps; for heavy setup prefer a pre-baked "golden" AMI, so new instances in an Auto Scaling group become healthy faster.`,
      code: {
        language: "bash",
        filename: "user-data.sh",
        code: `#!/bin/bash
# Runs once, as root, on first boot (Amazon Linux 2023)
dnf install -y nginx
systemctl enable --now nginx
TOKEN=$(curl -s -X PUT "http://169.254.169.254/latest/api/token" \\
  -H "X-aws-ec2-metadata-token-ttl-seconds: 300")
AZ=$(curl -s -H "X-aws-ec2-metadata-token: $TOKEN" \\
  http://169.254.169.254/latest/meta-data/placement/availability-zone)
echo "<h1>Served from $AZ</h1>" > /usr/share/nginx/html/index.html`,
      },
    },
    {
      title: "Instance metadata service (IMDSv2)",
      body: `The metadata service at \`http://169.254.169.254\` exposes instance details and, critically, the **temporary credentials** of the attached IAM role. IMDSv1 answered any GET request, so a server-side request forgery (SSRF) bug in a web app could leak credentials (the 2019 Capital One breach followed this pattern).

**IMDSv2** requires a session token obtained with an HTTP **PUT** and passed in a header. Most SSRF bugs can only issue GETs, and the token response has an IP hop limit of 1 by default, so containers behind an extra network hop cannot reach it unless you raise the limit. Require IMDSv2 on every instance (\`HttpTokens=required\`); new account-level defaults can enforce it.`,
    },
    {
      title: "Purchasing options",
      body: `| Option | Discount vs On-Demand (approx.) | Commitment | Best for |
|---|---|---|---|
| On-Demand | 0% | None | Spiky, short-lived, unknown workloads |
| Compute Savings Plans | up to ~66% | $/hour for 1 or 3 years, any family/Region/Lambda/Fargate | Steady baseline that may change shape |
| EC2 Instance Savings Plans | up to ~72% | $/hour for a family in a Region | Stable fleets |
| Reserved Instances | up to ~72% | Specific type/Region (Standard) or exchangeable (Convertible) | Legacy commitments, capacity reservations |
| Spot | up to ~90% | None, but AWS can reclaim with a 2-minute warning | Stateless, fault-tolerant, flexible jobs |

**On-Demand Capacity Reservations** reserve capacity in an AZ without a discount; combine them with Savings Plans when capacity must be guaranteed. Prices vary by Region; always check the current pricing pages.`,
    },
    {
      title: "Placement groups",
      body: `- **Cluster:** packs instances close together in one AZ for the lowest latency and highest throughput between them (HPC, tightly coupled jobs). Single-rack failure risk.
- **Spread:** places each instance on distinct hardware; max 7 running instances per AZ per group. For a few critical instances that must not fail together.
- **Partition:** divides instances into partitions on separate racks (up to 7 per AZ); used by HDFS, Cassandra and Kafka, which can make topology-aware replica placement decisions.`,
    },
  ],

  syntax: {
    body: "A launch with the essential parameters, and what a trimmed response looks like (non-runnable: this would create a billable instance):",
    code: {
      language: "bash",
      code: `aws ec2 run-instances \\
  --image-id resolve:ssm:/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64 \\
  --instance-type t3.micro \\
  --subnet-id subnet-0a1b2c3d4e5f67890 \\
  --security-group-ids sg-0123456789abcdef0 \\
  --iam-instance-profile Name=web-server-profile \\
  --metadata-options HttpTokens=required,HttpPutResponseHopLimit=1 \\
  --user-data file://user-data.sh \\
  --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=web-1}]'

# {
#   "Instances": [{
#     "InstanceId": "i-0f1e2d3c4b5a69788",
#     "InstanceType": "t3.micro",
#     "State": { "Code": 0, "Name": "pending" },
#     "Placement": { "AvailabilityZone": "eu-west-1a" },
#     "PrivateIpAddress": "10.0.1.27"
#   }]
# }`,
    },
  },

  examples: [
    {
      id: "parse-instance-type",
      title: "Decoding instance type names",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const families = { t: "burstable", m: "general purpose", c: "compute optimized", r: "memory optimized", i: "storage optimized", g: "GPU" };
const attributes = { g: "Graviton (Arm)", i: "Intel", a: "AMD", d: "local NVMe", n: "high networking" };

function describe(type) {
  const [prefix, size] = type.split(".");
  const match = prefix.match(/^([a-z]+?)(\\d+)([a-z-]*)$/);
  const [, family, generation, attrs] = match;
  const attrNames = [...attrs].map((a) => attributes[a] || a);
  return type + ": " + families[family] + ", gen " + generation + (attrNames.length ? ", " + attrNames.join(" + ") : "") + ", size " + size;
}

console.log(describe("m7g.2xlarge"));
console.log(describe("c6in.large"));
console.log(describe("r7iz.xlarge".replace("z", "")));
console.log(describe("t3.micro"));`,
      expectedOutput: `m7g.2xlarge: general purpose, gen 7, Graviton (Arm), size 2xlarge
c6in.large: compute optimized, gen 6, Intel + high networking, size large
r7i.xlarge: memory optimized, gen 7, Intel, size xlarge
t3.micro: burstable, gen 3, size micro`,
      explanation: "The prefix before the dot is family + generation + attribute letters; the suffix is the size. The lazy `[a-z]+?` makes the family as short as possible so attribute letters are captured separately. Reading names fluently helps when comparing options in the console or a pricing sheet.",
    },
    {
      id: "purchasing-mix",
      title: "Blending On-Demand, Savings Plans and Spot",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Approximate us-east-1 Linux rate for m7i.large; discounts are typical, not exact.
const onDemand = 0.1008;              // USD per hour
const savingsPlanRate = onDemand * 0.6;  // ~40% off with a 1-year no-upfront plan
const spotRate = onDemand * 0.35;        // ~65% off, varies with supply
const HOURS = 730;                        // hours in an average month

// Fleet: 10 instances always on, plus 6 more for 8 hours a day
const baseline = 10, peakExtra = 6, peakHoursPerDay = 8;
const peakHours = peakExtra * peakHoursPerDay * 30;

const allOnDemand = (baseline * HOURS + peakHours) * onDemand;
const blended = baseline * HOURS * savingsPlanRate + peakHours * onDemand;
const blendedWithSpot = baseline * HOURS * savingsPlanRate + peakHours * spotRate;

const fmt = (n) => "$" + n.toFixed(2);
console.log("All On-Demand:           ", fmt(allOnDemand));
console.log("SP baseline + OD peak:   ", fmt(blended));
console.log("SP baseline + Spot peak: ", fmt(blendedWithSpot));
console.log("Saving vs all On-Demand: ", ((1 - blendedWithSpot / allOnDemand) * 100).toFixed(1) + "%");`,
      expectedOutput: `All On-Demand:            $880.99
SP baseline + OD peak:    $586.66
SP baseline + Spot peak:  $492.31
Saving vs all On-Demand:  44.1%`,
      explanation: "The standard pattern: commit (Savings Plan) only for what always runs, use On-Demand or Spot for the variable part. Spot only fits the peak if the application tolerates interruption, for example stateless web servers behind a load balancer with capacity spread across several instance types.",
    },
    {
      id: "lifecycle",
      title: "What survives stop, reboot and terminate?",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const transitions = {
  running: { stop: "stopped", reboot: "running", terminate: "terminated" },
  stopped: { start: "running", terminate: "terminated" },
  terminated: {},
};

function apply(instance, action) {
  const next = transitions[instance.state][action];
  if (!next) return { ...instance, error: "cannot " + action + " when " + instance.state };
  const out = { ...instance, state: next, error: undefined };
  if (action === "stop") { out.instanceStore = "lost"; out.publicIp = null; }
  if (action === "start") out.publicIp = "54.0.0." + (instance.starts + 1);
  if (action === "start") out.starts = instance.starts + 1;
  if (action === "terminate") out.rootEbs = instance.deleteOnTermination ? "deleted" : "kept";
  return out;
}

let i = { state: "running", publicIp: "54.0.0.1", starts: 1, instanceStore: "data", rootEbs: "attached", deleteOnTermination: true };
for (const action of ["reboot", "stop", "start", "terminate", "start"]) {
  i = apply(i, action);
  const note = i.error ? " (" + i.error + ")" : "";
  console.log(action.padEnd(9), "->", i.state.padEnd(10), "ip:", i.publicIp, " store:", i.instanceStore, " root:", i.rootEbs + note);
}`,
      expectedOutput: `reboot    -> running    ip: 54.0.0.1  store: data  root: attached
stop      -> stopped    ip: null  store: lost  root: attached
start     -> running    ip: 54.0.0.2  store: lost  root: attached
terminate -> terminated ip: 54.0.0.2  store: lost  root: deleted
start     -> terminated ip: 54.0.0.2  store: lost  root: deleted (cannot start when terminated)`,
      explanation: "A **reboot** keeps the same host, IPs and instance store data. A **stop/start** may move the instance to new hardware: instance store contents are lost and the auto-assigned public IP changes (use an Elastic IP or, better, a load balancer or DNS name). EBS volumes persist across stop/start. On **terminate**, the root volume is deleted by default (`DeleteOnTermination=true`), and a terminated instance can never be started again.",
    },
    {
      id: "rightsizing",
      title: "Real-world: a rightsizing recommendation",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Simplified catalogue (approximate us-east-1 Linux On-Demand prices)
const catalogue = [
  { type: "m7i.large",   vcpu: 2, memGiB: 8,  price: 0.1008 },
  { type: "m7i.xlarge",  vcpu: 4, memGiB: 16, price: 0.2016 },
  { type: "m7i.2xlarge", vcpu: 8, memGiB: 32, price: 0.4032 },
  { type: "c7i.xlarge",  vcpu: 4, memGiB: 8,  price: 0.1785 },
  { type: "r7i.large",   vcpu: 2, memGiB: 16, price: 0.1323 },
];

// Observed p95 utilisation over 14 days on an m7i.2xlarge
const current = catalogue.find((c) => c.type === "m7i.2xlarge");
const p95CpuPct = 18, p95MemGiB = 11;

function recommend(headroom = 1.3) {
  const needVcpu = current.vcpu * (p95CpuPct / 100) * headroom;
  const needMem = p95MemGiB * headroom;
  return catalogue
    .filter((c) => c.vcpu >= needVcpu && c.memGiB >= needMem)
    .sort((a, b) => a.price - b.price)[0];
}

const best = recommend();
const monthlySaving = (current.price - best.price) * 730;
console.log("Recommend:", best.type, "| saves $" + monthlySaving.toFixed(2) + "/month per instance");`,
      expectedOutput: `Recommend: r7i.large | saves $197.76/month per instance`,
      explanation: "This instance uses under 2 vCPUs but 11 GiB of memory, so the cheapest shape with 30% headroom is a memory-optimised `r7i.large`, not a smaller `m`. AWS Compute Optimizer performs this analysis for real using CloudWatch metrics (memory requires the CloudWatch agent). Rightsizing is usually the first and cheapest cost win.",
    },
  ],

  internals: `### Nitro and what "a vCPU" is

On current-generation instances a **vCPU** is one hardware thread of a physical core (two vCPUs = one core with hyper-threading on x86; on Graviton each vCPU is a full core). The Nitro hypervisor is a thin KVM-based layer; networking, EBS and instance storage are offloaded to dedicated Nitro cards, so nearly all host CPU is available to guests. This is also why EBS appears as an NVMe device (\`/dev/nvme0n1\`) on Nitro instances.

### Burstable (T) instances

T instances earn **CPU credits** while below their baseline (e.g. 10–20% of a vCPU for small sizes) and spend them when bursting. In **unlimited** mode (the default for T3/T4g) you can burst indefinitely but pay for surplus credits, which can make a constantly busy \`t3\` more expensive than an \`m\` instance.

### Spot interruptions

Spot capacity is spare capacity. When EC2 needs it back, it sends an **interruption notice two minutes ahead** via instance metadata and EventBridge (and possibly an earlier *rebalance recommendation*). Your instance can drain connections and checkpoint work. Diversifying across many instance types and AZs, with the \`price-capacity-optimized\` allocation strategy, reduces interruption rates.

> [!NOTE]
> Since 2021 the Spot price changes gradually based on long-term supply and demand; you no longer bid. You pay the current Spot price, optionally capped by a maximum price you set.`,

  mistakes: [
    {
      title: "Allowing IMDSv1",
      explanation: "IMDSv1 lets any GET request (including one triggered by an SSRF bug) read role credentials. Require IMDSv2 tokens on every instance and in launch templates.",
      wrong: { language: "bash", code: `aws ec2 run-instances ... --metadata-options HttpTokens=optional` },
      right: { language: "bash", code: `aws ec2 run-instances ... --metadata-options HttpTokens=required,HttpPutResponseHopLimit=1` },
    },
    {
      title: "Storing important data on instance store or relying on the public IP",
      explanation: "Instance store volumes are wiped on stop, hibernate failure or host failure, and the auto-assigned public IPv4 changes on stop/start. Keep state on EBS, EFS, S3 or a database, and reach instances through a load balancer or DNS.",
    },
    {
      title: "Embedding access keys on the instance",
      explanation: "Hard-coded access keys in code or `~/.aws/credentials` leak through AMIs, backups and repositories. Attach an IAM role via an instance profile; SDKs fetch rotating temporary credentials from IMDS automatically.",
      wrong: { language: "bash", code: `export AWS_ACCESS_KEY_ID=AKIA...\nexport AWS_SECRET_ACCESS_KEY=...` },
      right: { language: "bash", code: `aws ec2 associate-iam-instance-profile \\\n  --instance-id i-0f1e2d3c4b5a69788 \\\n  --iam-instance-profile Name=web-server-profile` },
    },
    {
      title: "Committing to Savings Plans for peak capacity",
      explanation: "A Savings Plan charges its hourly commitment whether or not you use it. Commit only to the minimum steady usage (look at the lowest hours in Cost Explorer), not to the average or the peak.",
    },
  ],

  bestPractices: [
    "Use launch templates (not launch configurations, which are deprecated) and pin the AMI via an SSM public parameter or a versioned golden AMI.",
    "Require IMDSv2 and attach IAM roles; never place long-term keys on instances.",
    "Use Systems Manager Session Manager instead of opening SSH port 22 to the internet.",
    "Rightsize with Compute Optimizer data before committing to Savings Plans; try Graviton for supported workloads.",
    "Run stateless fleets in Auto Scaling groups across multiple AZs, mixing On-Demand and diversified Spot capacity.",
    "Tag every instance (owner, environment, cost centre) for cost allocation and automation.",
  ],

  interview: [
    {
      question: "What happens to an EC2 instance's data and IP addresses when you stop and start it?",
      answer: "EBS volumes persist. Instance store data is lost because the instance may move to a different host. The private IP stays the same (it belongs to the ENI in the subnet), but an auto-assigned public IPv4 is released and a new one is assigned on start unless an Elastic IP is associated. A reboot keeps everything, including instance store and public IP.",
      level: "beginner",
    },
    {
      question: "Why is IMDSv2 more secure than IMDSv1?",
      answer: "IMDSv2 requires a session token obtained via an HTTP PUT with a TTL header, then sent as a header on each request. Typical SSRF vulnerabilities can only make GET requests and cannot set custom headers, so they cannot fetch the token. The PUT response also has an IP TTL (hop limit) of 1 by default, blocking access from extra network hops such as some container setups.",
      level: "intermediate",
    },
    {
      question: "How would you design a cost-efficient fleet for a web API with a steady baseline and daily peaks?",
      answer: "Rightsize first (Compute Optimizer, Graviton). Cover the steady minimum with a Compute Savings Plan. Run the fleet in an Auto Scaling group with a mixed instances policy: an On-Demand base capacity equal to the committed baseline, and the burst portion on Spot across several instance types and AZs with price-capacity-optimized allocation. Handle Spot interruptions with connection draining and capacity rebalancing.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "parse-type",
      title: "Parse an instance type",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `parseInstanceType(name)` returning `{ family, generation, attributes, size }` where `generation` is a number and `attributes` is an array of single letters. Example: `\"m7gd.2xlarge\"` → `{ family: \"m\", generation: 7, attributes: [\"g\", \"d\"], size: \"2xlarge\" }`. Return `null` if the name does not match the `<letters><digits><letters>.<size>` pattern.",
      requirements: ["Split family, generation, attributes and size", "generation must be a number", "Return null for invalid names"],
      input: `parseInstanceType("c7g.large")`,
      expectedOutput: `{ family: 'c', generation: 7, attributes: [ 'g' ], size: 'large' }`,
      starter: `function parseInstanceType(name) {
  const [prefix, size] = name.split(".");
  return { family: prefix[0], generation: prefix[1], attributes: [], size };
}
`,
      hints: [
        "A regular expression with three groups is easiest: letters, digits, letters.",
        "Use a lazy quantifier for the family: `/^([a-z]+?)(\\d+)([a-z]*)\\.([a-z0-9]+)$/`.",
        "Convert the generation with `Number(...)` and split attributes with `[...str]`.",
      ],
      tests: [
        { description: "Graviton general purpose", call: `parseInstanceType("c7g.large")`, expected: { family: "c", generation: 7, attributes: ["g"], size: "large" } },
        { description: "multiple attribute letters", call: `parseInstanceType("m7gd.2xlarge")`, expected: { family: "m", generation: 7, attributes: ["g", "d"], size: "2xlarge" } },
        { description: "no attributes", call: `parseInstanceType("t3.micro")`, expected: { family: "t", generation: 3, attributes: [], size: "micro" } },
        { description: "multi-letter family", call: `parseInstanceType("inf2.xlarge")`, expected: { family: "inf", generation: 2, attributes: [], size: "xlarge" } },
        { description: "invalid name", call: `parseInstanceType("large")`, expected: null, hidden: true },
      ],
      solution: `function parseInstanceType(name) {
  const match = /^([a-z]+?)(\\d+)([a-z]*)\\.([a-z0-9]+)$/.exec(name);
  if (!match) return null;
  const [, family, generation, attrs, size] = match;
  return { family, generation: Number(generation), attributes: [...attrs], size };
}`,
      explanation: "The lazy family group stops at the first digit, so `inf2` parses as family `inf`, and everything between the generation digits and the dot becomes attribute letters. Anchoring with `^` and `$` rejects malformed names instead of partially matching them.",
    },
    {
      kind: "code",
      id: "fleet-cost",
      title: "Monthly cost of a mixed fleet",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `fleetMonthlyCost(hourlyCounts, opts)` where `hourlyCounts` is an array of 24 instance counts for a typical day and `opts = { onDemand, savingsPlanDiscount, committed }`. The first `committed` instances of every hour are billed at the Savings Plan rate `onDemand * (1 - savingsPlanDiscount)` **even if fewer instances run**; anything above `committed` is billed On-Demand. Multiply a day by 30 and return the cost rounded to 2 decimals (a number).",
      requirements: ["Committed capacity is always paid", "Extra instances are On-Demand", "Return Math.round(x * 100) / 100 for 30 days"],
      input: "fleetMonthlyCost(Array(24).fill(2), { onDemand: 0.1, savingsPlanDiscount: 0.4, committed: 2 })",
      expectedOutput: "86.4",
      starter: `function fleetMonthlyCost(hourlyCounts, opts) {
  let daily = 0;
  for (const count of hourlyCounts) daily += count * opts.onDemand;
  return Math.round(daily * 30 * 100) / 100;
}
`,
      hints: [
        "Per hour: committed cost = `committed * onDemand * (1 - discount)`.",
        "Per hour: extra = `Math.max(0, count - committed) * onDemand`.",
        "Sum over 24 hours, multiply by 30, then round.",
      ],
      tests: [
        { description: "fully covered steady fleet", call: "fleetMonthlyCost(Array(24).fill(2), { onDemand: 0.1, savingsPlanDiscount: 0.4, committed: 2 })", expected: 86.4 },
        { description: "no commitment equals On-Demand", call: "fleetMonthlyCost(Array(24).fill(3), { onDemand: 0.1, savingsPlanDiscount: 0.4, committed: 0 })", expected: 216 },
        { description: "peak above commitment", call: "fleetMonthlyCost([...Array(16).fill(2), ...Array(8).fill(5)], { onDemand: 0.1, savingsPlanDiscount: 0.4, committed: 2 })", expected: 158.4 },
        { description: "over-commitment is still paid", call: "fleetMonthlyCost(Array(24).fill(1), { onDemand: 0.1, savingsPlanDiscount: 0.4, committed: 4 })", expected: 172.8, hidden: true },
      ],
      solution: `function fleetMonthlyCost(hourlyCounts, opts) {
  const { onDemand, savingsPlanDiscount, committed } = opts;
  const committedHourly = committed * onDemand * (1 - savingsPlanDiscount);
  let daily = 0;
  for (const count of hourlyCounts) {
    daily += committedHourly + Math.max(0, count - committed) * onDemand;
  }
  return Math.round(daily * 30 * 100) / 100;
}`,
      explanation: "The hidden test shows why over-committing hurts: running one instance but committing to four costs 172.80 instead of 72.00 On-Demand. A Savings Plan is a promise to spend a fixed amount per hour; unused commitment is simply lost.",
    },
    {
      kind: "self-check",
      id: "launch-template",
      title: "Write a secure launch template",
      difficulty: "medium",
      language: "yaml",
      prompt: "Write a CloudFormation `AWS::EC2::LaunchTemplate` for a web server that uses the latest Amazon Linux 2023 AMI via an SSM parameter, a `t4g.small` instance, an instance profile, IMDSv2 required, an encrypted gp3 root volume and a user data script that installs nginx.",
      requirements: ["Resolve the AMI from SSM", "Require IMDSv2", "Encrypt the root volume", "Attach an instance profile", "Base64-encode user data"],
      hints: ["The AMI parameter for Arm is `/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64`.", "MetadataOptions takes `HttpTokens: required`."],
      checklist: [
        "ImageId uses `{{resolve:ssm:/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64}}`",
        "InstanceType is t4g.small (Arm, matching the arm64 AMI)",
        "MetadataOptions.HttpTokens is `required`",
        "BlockDeviceMappings sets `Encrypted: true` and `VolumeType: gp3`",
        "UserData is wrapped in `Fn::Base64`",
        "IamInstanceProfile references an instance profile, no access keys anywhere",
      ],
      solution: `WebLaunchTemplate:
  Type: AWS::EC2::LaunchTemplate
  Properties:
    LaunchTemplateName: web-server
    LaunchTemplateData:
      ImageId: "{{resolve:ssm:/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64}}"
      InstanceType: t4g.small
      IamInstanceProfile:
        Arn: !GetAtt WebInstanceProfile.Arn
      SecurityGroupIds: [!Ref WebSecurityGroup]
      MetadataOptions:
        HttpTokens: required
        HttpPutResponseHopLimit: 1
      BlockDeviceMappings:
        - DeviceName: /dev/xvda
          Ebs: { VolumeSize: 20, VolumeType: gp3, Encrypted: true, DeleteOnTermination: true }
      UserData:
        Fn::Base64: |
          #!/bin/bash
          dnf install -y nginx
          systemctl enable --now nginx`,
      explanation: "The SSM dynamic reference always resolves to the current AMI at deploy time, so you never hard-code stale AMI IDs. The architecture of the AMI (arm64) must match the instance family (Graviton `t4g`). IMDSv2 and encryption belong in the template so every instance launched from it is secure by default.",
    },
  ],

  quiz: [
    {
      id: "q-family",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "An in-memory analytics engine needs 128 GiB of RAM but only 8 vCPUs. Which family fits best?",
      options: ["c (compute optimized)", "r (memory optimized)", "t (burstable)", "i (storage optimized)"],
      answer: 1,
      explanation: "R instances offer roughly 8 GiB per vCPU, e.g. `r7i.4xlarge` has 16 vCPU and 128 GiB; memory-heavy, CPU-light workloads fit R or X families.",
    },
    {
      id: "q-spot",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "How much warning does EC2 give before reclaiming a Spot Instance?",
      options: ["None", "Two minutes", "One hour", "24 hours"],
      answer: 1,
      explanation: "A Spot interruption notice is issued two minutes before the instance is stopped, hibernated or terminated.",
    },
    {
      id: "q-stop-start",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "You stop and start an EC2 instance that has an auto-assigned public IP, an EBS root volume and an instance store volume. What happens? (Select all that apply)",
      options: ["The EBS root volume data is preserved", "The instance store data is lost", "The public IPv4 address changes", "The private IP address changes"],
      answers: [0, 1, 2],
      explanation: "EBS persists; instance store is wiped; the auto-assigned public IP is released. The private IP belongs to the primary ENI and is preserved.",
    },
    {
      id: "q-imds",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "With IMDSv2 required, a plain `curl http://169.254.169.254/latest/meta-data/` without a token returns HTTP 401.",
      answer: true,
      explanation: "When `HttpTokens=required`, requests without a valid `X-aws-ec2-metadata-token` header are rejected with 401 Unauthorized.",
    },
    {
      id: "q-sp-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const od = 0.10, sp = od * 0.6;\nconst committed = 4, running = 2;\nconst hourly = committed * sp + Math.max(0, running - committed) * od;\nconsole.log(hourly.toFixed(2));` },
      options: ["0.12", "0.24", "0.20", "0.40"],
      answer: 1,
      explanation: "The commitment is paid in full (4 × 0.06 = 0.24) even though only 2 instances run, which is more than 2 On-Demand instances (0.20).",
    },
    {
      id: "q-user-data",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which program on Amazon Linux and Ubuntu AMIs reads EC2 user data and runs it on first boot?",
      accepted: ["cloud-init", "cloudinit"],
      explanation: "cloud-init processes user data (shell scripts or cloud-config) during the first boot.",
    },
  ],

  recap: [
    "EC2 instance types encode family, generation, attributes and size (e.g. m7g.2xlarge).",
    "AMIs are regional boot templates; user data bootstraps on first boot; golden AMIs speed up scaling.",
    "Require IMDSv2 and use instance profiles for credentials.",
    "Stop/start loses instance store data and the auto-assigned public IP; EBS persists; terminate deletes the root volume by default.",
    "Commit (Savings Plans) for the baseline, On-Demand for unknown load, Spot for interruptible capacity.",
  ],

  flashcards: [
    { id: "fc-type", kind: "syntax", front: "Decode `c7gn.xlarge`", back: "Family c (compute optimised), generation 7, attributes g (Graviton) + n (network optimised), size xlarge." },
    { id: "fc-imdsv2", kind: "concept", front: "How does an instance get an IMDSv2 token?", back: "`PUT /latest/api/token` with header `X-aws-ec2-metadata-token-ttl-seconds`, then send `X-aws-ec2-metadata-token` on each GET." },
    { id: "fc-spot", kind: "definition", front: "What are Spot Instances?", back: "Spare EC2 capacity at up to ~90% discount that can be reclaimed with a 2-minute notice. For fault-tolerant, flexible workloads." },
    { id: "fc-sp", kind: "interview", front: "Savings Plans vs Reserved Instances", back: "Both give up to ~72% for a 1/3-year commitment. Savings Plans commit to $/hour and (Compute SP) apply across families, Regions, Fargate and Lambda; RIs commit to specific instance attributes." },
    { id: "fc-stop", kind: "mistake", front: "Why did my app lose its cache files after stop/start?", back: "They were on instance store, which is ephemeral; stop/start may move the instance to a new host." },
  ],

  references: [
    { label: "Amazon EC2 User Guide", url: "https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/concepts.html" },
    { label: "EC2 instance type naming conventions", url: "https://docs.aws.amazon.com/ec2/latest/instancetypes/instance-type-names.html" },
    { label: "Use IMDSv2", url: "https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/configuring-instance-metadata-service.html" },
    { label: "EC2 pricing", url: "https://aws.amazon.com/ec2/pricing/" },
    { label: "Spot Instance interruptions", url: "https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/spot-interruptions.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: EC2 Auto Scaling                                                 */
/* -------------------------------------------------------------------------- */

const autoScaling: Lesson = {
  slug: "auto-scaling",
  title: "EC2 Auto Scaling: Groups, Health Checks and Scaling Policies",
  level: "intermediate",
  minutes: 40,
  summary: "Keep the right number of healthy instances running automatically, using target tracking, step, scheduled and predictive scaling, with a simulator to see warm-up and cooldown effects.",
  objectives: [
    "Configure an Auto Scaling group with min, max and desired capacity across AZs",
    "Explain EC2 vs ELB health checks and instance replacement",
    "Compute target-tracking decisions and compare them with step scaling",
    "Simulate scaling lag and choose warm-up, cooldown and headroom settings",
    "Predict which instance the default termination policy removes",
  ],
  keyConcepts: ["Auto Scaling group", "Launch template", "Desired capacity", "Target tracking", "Step scaling", "Scheduled and predictive scaling", "Instance warm-up", "Health checks", "Termination policy"],

  what: `**Amazon EC2 Auto Scaling** maintains a fleet of EC2 instances, called an **Auto Scaling group (ASG)**, at a **desired capacity** between a **minimum** and **maximum**. It does two jobs:

1. **Self-healing:** if an instance fails a health check, the ASG terminates it and launches a replacement.
2. **Scaling:** **scaling policies** change the desired capacity in response to CloudWatch metrics (CPU, requests per target, queue depth) or a schedule.

Instances are launched from a **launch template** into the subnets you list, which normally span several Availability Zones. The ASG keeps the AZs balanced and registers instances with load balancer target groups automatically.`,

  why: `Traffic changes by the hour and servers fail without warning. Without automation someone must watch dashboards, launch instances for peaks, remember to remove them afterwards, and replace broken ones at 3 a.m.

Auto Scaling turns this into configuration:

- **Availability:** failed instances are replaced and capacity is spread across AZs.
- **Performance:** capacity rises before users notice latency.
- **Cost:** capacity falls when load drops, so you pay for what you need (elasticity).

It is also the foundation for safe deployments: **instance refresh** replaces instances gradually with a new launch template version.`,

  how: `An ASG continuously compares **desired capacity** with the number of **InService** instances and launches or terminates instances to close the gap.

Scaling policies only change *desired capacity*:

- **Target tracking** (recommended): you pick a metric and a target, e.g. average CPU 50%. Auto Scaling creates CloudWatch alarms and computes the capacity needed so the metric returns to the target, roughly \`desired = ceil(current × metric / target)\`. It scales out aggressively and scales in gradually.
- **Step scaling:** CloudWatch alarm breaches map to adjustments by size, e.g. +2 instances when CPU is 60–80%, +4 when above 80%.
- **Scheduled scaling:** set min/max/desired at known times (business hours, a product launch).
- **Predictive scaling:** forecasts load from up to 14 days of history and scales *ahead* of daily and weekly patterns.

New instances do not help immediately: they must boot, pass health checks and warm caches. **Default instance warm-up** tells the ASG to exclude new instances from aggregated metrics until they are ready, which prevents over-scaling during the lag.`,

  subtopics: [
    {
      title: "Capacity settings and the launch template",
      body: `- **Minimum:** never go below (set ≥ 2 across AZs for availability).
- **Maximum:** a cost and safety cap.
- **Desired:** the current target, changed by policies or by you.

The **launch template** defines AMI, instance type, security groups, IAM instance profile, user data and IMDS settings. A **mixed instances policy** lets one ASG use several instance types and a blend of On-Demand and Spot, e.g. \`OnDemandBaseCapacity: 2\` and \`OnDemandPercentageAboveBaseCapacity: 25\` for 75% Spot above the base.`,
    },
    {
      title: "Health checks and replacement",
      body: `- **EC2 health checks** (always on) detect instance status problems: hardware failure, stopped or terminated instances.
- **ELB health checks** (opt-in, recommended behind a load balancer) also mark an instance unhealthy when the load balancer's HTTP check fails, catching a crashed app on a running VM.
- The **health check grace period** delays health checking after launch so slow bootstraps are not killed prematurely.

Unhealthy instances are terminated and replaced. **Lifecycle hooks** pause instances in \`Pending:Wait\` or \`Terminating:Wait\` so you can run setup (pull config) or teardown (drain work, copy logs) before they enter or leave service.`,
    },
    {
      title: "Target tracking vs step vs scheduled vs predictive",
      body: `| Policy | Reacts to | Strength | Watch out for |
|---|---|---|---|
| Target tracking | Metric vs target | Simple, self-tuning | Metric must scale proportionally with load |
| Step scaling | Alarm breach size | Fine control of big jumps | You tune thresholds yourself |
| Scheduled | Clock | Known events | Does not react to surprises |
| Predictive | Forecast | Capacity ready *before* the daily ramp | Needs history; combine with target tracking |

Good target metrics are **proportional to load**: \`ALBRequestCountPerTarget\`, average CPU for CPU-bound apps, or *backlog per instance* for queue workers (SQS messages visible ÷ instances). Memory and latency are poor targets because adding instances does not reduce them proportionally.`,
    },
    {
      title: "Warm-up, cooldown and scale-in protection",
      body: `- **Default instance warm-up** (e.g. 300 s): metrics from new instances are ignored until warmed up, so the policy does not launch more instances just because the new ones are still booting.
- **Cooldown** (simple scaling only, default 300 s): blocks further simple-scaling activities after one completes. Target tracking and step scaling rely on warm-up instead.
- **Scale-in protection** stops specific instances (e.g. a worker mid-job) from being chosen for termination.
- **Termination policy (default):** pick the AZ with the most instances to keep AZs balanced, then the instance with the oldest launch template or configuration, then the one closest to the next billing hour, then random.`,
    },
  ],

  syntax: {
    body: "Creating an ASG and a target-tracking policy with the CLI (non-runnable):",
    code: {
      language: "bash",
      code: `aws autoscaling create-auto-scaling-group \\
  --auto-scaling-group-name web-asg \\
  --launch-template LaunchTemplateName=web-server,Version='$Latest' \\
  --min-size 2 --max-size 12 --desired-capacity 3 \\
  --vpc-zone-identifier "subnet-aaa111,subnet-bbb222,subnet-ccc333" \\
  --target-group-arns arn:aws:elasticloadbalancing:eu-west-1:111122223333:targetgroup/web/0123abcd \\
  --health-check-type ELB --health-check-grace-period 120 \\
  --default-instance-warmup 180

aws autoscaling put-scaling-policy \\
  --auto-scaling-group-name web-asg \\
  --policy-name cpu50 \\
  --policy-type TargetTrackingScaling \\
  --target-tracking-configuration '{
    "PredefinedMetricSpecification": { "PredefinedMetricType": "ASGAverageCPUUtilization" },
    "TargetValue": 50.0
  }'`,
    },
  },

  examples: [
    {
      id: "target-tracking-math",
      title: "The target-tracking calculation",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// desired = ceil(current * metric / target), clamped to [min, max]
function targetTracking(current, metric, target, min, max) {
  const raw = Math.ceil((current * metric) / target);
  return Math.min(max, Math.max(min, raw));
}

console.log("4 instances at 80% CPU, target 50% ->", targetTracking(4, 80, 50, 2, 10));
console.log("4 instances at 25% CPU, target 50% ->", targetTracking(4, 25, 50, 2, 10));
console.log("8 instances at 95% CPU, target 50% ->", targetTracking(8, 95, 50, 2, 10), "(capped by max)");
console.log("2 instances at 5% CPU, target 50%  ->", targetTracking(2, 5, 50, 2, 10), "(floored by min)");`,
      expectedOutput: `4 instances at 80% CPU, target 50% -> 7
4 instances at 25% CPU, target 50% -> 2
8 instances at 95% CPU, target 50% -> 10 (capped by max)
2 instances at 5% CPU, target 50%  -> 2 (floored by min)`,
      explanation: "If the total work stays constant, spreading it over more instances lowers per-instance utilisation proportionally: 4 × 80% = 320% of work, divided by a 50% target, needs 6.4 → 7 instances. This proportional assumption is why the metric must scale linearly with load. The real algorithm also scales in more cautiously than this formula suggests.",
    },
    {
      id: "step-scaling",
      title: "Step scaling adjustments",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Steps are relative to the alarm threshold (70% CPU)
const threshold = 70;
const steps = [
  { lower: 0, upper: 10, adjustment: 1 },          // 70-80%  -> +1
  { lower: 10, upper: 20, adjustment: 2 },         // 80-90%  -> +2
  { lower: 20, upper: Infinity, adjustment: 4 },   // >= 90%  -> +4
];

function stepAdjustment(metric) {
  const breach = metric - threshold;
  if (breach < 0) return 0;
  const step = steps.find((s) => breach >= s.lower && breach < s.upper);
  return step.adjustment;
}

for (const cpu of [55, 72, 85, 97]) {
  console.log("CPU " + cpu + "% -> adjust by +" + stepAdjustment(cpu));
}`,
      expectedOutput: `CPU 55% -> adjust by +0
CPU 72% -> adjust by +1
CPU 85% -> adjust by +2
CPU 97% -> adjust by +4`,
      explanation: "Step scaling lets you respond harder to bigger breaches. Step bounds are offsets from the alarm threshold, exactly as in the real `StepAdjustments` configuration (`MetricIntervalLowerBound` / `MetricIntervalUpperBound`). You maintain the thresholds yourself, which is why target tracking is the default recommendation.",
    },
    {
      id: "asg-simulator",
      title: "Simulating scaling lag and warm-up",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// One step = 1 minute. Each instance serves 100 rps. Target: 60% utilisation.
// New instances need 'warmup' minutes before they serve traffic.
function simulate(load, { warmup, min, max, target }) {
  let ready = min;                 // instances serving traffic
  let booting = [];                // minutes remaining for each booting instance
  const log = [];
  for (let t = 0; t < load.length; t++) {
    booting = booting.map((m) => m - 1);
    ready += booting.filter((m) => m <= 0).length;
    booting = booting.filter((m) => m > 0);

    const utilisation = Math.min(100, (load[t] / (ready * 100)) * 100);
    // Only 'ready' instances report metrics (warm-up excluded):
    const desired = Math.min(max, Math.max(min, Math.ceil((ready * utilisation) / target)));
    const pending = ready + booting.length;
    for (let i = pending; i < desired; i++) booting.push(warmup);
    log.push(t + ":" + ready + "/" + Math.round(utilisation) + "%");
  }
  return log.join("  ");
}

const load = [200, 200, 600, 600, 600, 600, 600, 600];
console.log("warmup 1:", simulate(load, { warmup: 1, min: 2, max: 20, target: 60 }));
console.log("warmup 4:", simulate(load, { warmup: 4, min: 2, max: 20, target: 60 }));`,
      expectedOutput: `warmup 1: 0:2/100%  1:4/50%  2:4/100%  3:7/86%  4:10/60%  5:10/60%  6:10/60%  7:10/60%
warmup 4: 0:2/100%  1:2/100%  2:2/100%  3:2/100%  4:4/100%  5:4/100%  6:4/100%  7:4/100%`,
      explanation: "Each entry is `minute:readyInstances/utilisation`. Note that at minute 0 the group already starts too small (2 instances at 100%). Utilisation caps at 100%, so the measured metric *understates* real demand once instances saturate: 4 saturated instances look like '100%' and the formula asks for only ceil(4 × 100 / 60) = 7, not the 10 really needed. With a long warm-up the simulator also counts booting instances as pending and waits for them, so capacity catches up slowly. Lessons: keep headroom (a lower target), use a load-proportional metric such as requests per target that does not saturate, shorten boot time with golden AMIs, and add predictive or scheduled scaling for known ramps.",
    },
    {
      id: "termination-policy",
      title: "Which instance does scale-in remove?",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const instances = [
  { id: "i-a1", az: "a", templateVersion: 3, launched: 10 },
  { id: "i-a2", az: "a", templateVersion: 2, launched: 5 },
  { id: "i-a3", az: "a", templateVersion: 3, launched: 12, protected: true },
  { id: "i-b1", az: "b", templateVersion: 3, launched: 11 },
  { id: "i-b2", az: "b", templateVersion: 3, launched: 13 },
  { id: "i-c1", az: "c", templateVersion: 1, launched: 1 },
];

function chooseVictim(list) {
  const candidates = list.filter((i) => !i.protected);
  const counts = {};
  for (const i of list) counts[i.az] = (counts[i.az] || 0) + 1;
  const maxCount = Math.max(...Object.values(counts));
  const inBusiestAz = candidates.filter((i) => counts[i.az] === maxCount);
  // oldest launch template version, then oldest launch time
  inBusiestAz.sort((x, y) => x.templateVersion - y.templateVersion || x.launched - y.launched);
  return inBusiestAz[0].id;
}

console.log("Scale-in terminates:", chooseVictim(instances));`,
      expectedOutput: `Scale-in terminates: i-a2`,
      explanation: "AZ balance comes first: AZ `a` has three instances, so the victim comes from there even though `i-c1` in AZ `c` uses the oldest template. Within AZ `a`, the protected instance is skipped and `i-a2` (oldest template version) is chosen. Real ASGs apply the same order by default; you can configure custom policies or a Lambda-based custom termination policy.",
    },
  ],

  visualization: {
    id: "sd-load-balancer",
    caption: "Add and remove backend instances while traffic flows. Watch how the load balancer only routes to healthy, registered targets: this is exactly what an Auto Scaling group manages behind an ALB.",
  },

  internals: `### How target tracking really works

When you create a target-tracking policy, Auto Scaling creates **two CloudWatch alarms** it manages for you: a high alarm (by default 3 datapoints of 1 minute breaching) that triggers scale-out, and a low alarm (15 datapoints) that triggers scale-in. Scale-in is deliberately slow and removes capacity gradually to avoid flapping. Do not edit those alarms; change the policy instead.

### Reconciliation loop

The ASG service runs a control loop: it compares desired capacity with instances in \`InService\` and \`Pending\` states, launches across the AZs with the fewest instances, and if an AZ has no capacity for the instance type, tries other AZs and later **rebalances**. Launch failures (bad AMI, quota exceeded) are visible in the group's **activity history**.

### Instance lifecycle in an ASG

\`Pending\` → (\`Pending:Wait\` → \`Pending:Proceed\` with a lifecycle hook) → \`InService\` → \`Terminating\` (→ \`Terminating:Wait\`) → \`Terminated\`. Instances can also be put in \`Standby\` for troubleshooting without being replaced.

### Warm pools

For applications that take minutes to start, a **warm pool** keeps pre-initialised instances in a \`Stopped\` (or \`Hibernated\`) state. Scaling out then starts an already-configured instance instead of booting from scratch, which cuts lag at the cost of EBS storage for the stopped instances.`,

  mistakes: [
    {
      title: "Using EC2 health checks only behind a load balancer",
      explanation: "If the application process crashes but the VM is fine, EC2 status checks pass and the broken instance stays in service. Enable ELB health checks so the ASG replaces instances the load balancer considers unhealthy.",
      wrong: { language: "bash", code: `aws autoscaling update-auto-scaling-group --auto-scaling-group-name web-asg \\\n  --health-check-type EC2` },
      right: { language: "bash", code: `aws autoscaling update-auto-scaling-group --auto-scaling-group-name web-asg \\\n  --health-check-type ELB --health-check-grace-period 120` },
    },
    {
      title: "Scaling on a metric that does not track load",
      explanation: "Memory usage, or latency dominated by a slow database, does not fall when instances are added. The policy keeps scaling out to the maximum. Use request count per target, CPU for CPU-bound services, or backlog per instance for queue workers.",
    },
    {
      title: "Setting min = max = desired",
      explanation: "This disables scaling and turns the ASG into a fixed fleet. That is fine for self-healing only, but often happens by accident after a manual change and is forgotten during the next traffic spike.",
    },
    {
      title: "Storing state on instances",
      explanation: "Scale-in terminates instances, so sessions or uploaded files stored locally disappear. Keep sessions in ElastiCache or DynamoDB and files in S3.",
    },
  ],

  bestPractices: [
    "Span at least two (preferably three) AZs and set min capacity to survive one AZ loss.",
    "Prefer target tracking on a load-proportional metric; add predictive or scheduled scaling for known patterns.",
    "Use ELB health checks with a grace period that matches real boot time.",
    "Bake dependencies into a golden AMI or container image to shorten warm-up; consider warm pools for slow starters.",
    "Use instance refresh with a minimum healthy percentage for rolling deployments of new launch template versions.",
    "Use lifecycle hooks to drain work and ship logs before termination.",
  ],

  interview: [
    {
      question: "How does target tracking decide how many instances to add?",
      answer: "It assumes the metric is proportional to load per instance, so the required capacity is roughly current × (metric ÷ target), rounded up and clamped to min/max. AWS manages CloudWatch alarms for it: a fast high alarm for scale-out and a slow low alarm for gradual scale-in. Metrics from instances still warming up are excluded.",
      level: "intermediate",
    },
    {
      question: "An ASG keeps launching and terminating instances in a loop. What would you check?",
      answer: "Activity history for the termination reason. Common causes: a health check grace period shorter than boot time (ELB marks new instances unhealthy), an application failing its health check path, a bad AMI or user data, or wrong security group rules between the ALB and instances. Also check for conflicting scaling policies or scheduled actions.",
      level: "intermediate",
    },
    {
      question: "How would you scale a fleet of SQS queue workers?",
      answer: "Publish a custom metric for backlog per instance: ApproximateNumberOfMessagesVisible divided by InService instances. Compute the acceptable backlog per instance as (acceptable latency ÷ average processing time per message) and use it as the target-tracking target. Protect instances mid-job with scale-in protection or lifecycle hooks.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "target-tracking",
      title: "Implement target tracking with scale-in damping",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `nextDesired(current, metric, target, min, max)`. Compute `ceil(current * metric / target)`. Scale **out** to that value immediately, but scale **in** by at most **1 instance per decision** (gradual scale-in). Always clamp to `[min, max]`.",
      requirements: ["Scale out fully in one step", "Scale in by at most one instance", "Clamp to min and max"],
      input: "nextDesired(4, 80, 50, 2, 10)",
      expectedOutput: "7",
      starter: `function nextDesired(current, metric, target, min, max) {
  return Math.ceil((current * metric) / target);
}
`,
      hints: [
        "Compute the raw value first, then compare it with `current`.",
        "If raw < current, return `current - 1` instead (but not below min).",
        "Apply `Math.min(max, Math.max(min, value))` at the end.",
      ],
      tests: [
        { description: "scale out fully", call: "nextDesired(4, 80, 50, 2, 10)", expected: 7 },
        { description: "scale in one at a time", call: "nextDesired(8, 10, 50, 2, 10)", expected: 7 },
        { description: "clamp to max", call: "nextDesired(8, 95, 50, 2, 10)", expected: 10 },
        { description: "never below min", call: "nextDesired(2, 1, 50, 2, 10)", expected: 2 },
        { description: "stable at target", call: "nextDesired(5, 50, 50, 1, 10)", expected: 5, hidden: true },
      ],
      solution: `function nextDesired(current, metric, target, min, max) {
  const raw = Math.ceil((current * metric) / target);
  const next = raw < current ? current - 1 : raw;
  return Math.min(max, Math.max(min, next));
}`,
      explanation: "Asymmetric scaling is the real-world default: under-provisioning hurts users immediately, while over-provisioning for a few more minutes only costs a little money. Removing one instance at a time prevents oscillation when load is noisy.",
    },
    {
      kind: "code",
      id: "backlog-target",
      title: "Backlog-per-instance scaling for queue workers",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `workersNeeded({ visibleMessages, secondsPerMessage, acceptableLatencySeconds, min, max })`. The acceptable backlog per instance is `floor(acceptableLatencySeconds / secondsPerMessage)` (each worker processes one message at a time). Return the number of instances needed to keep backlog per instance at or below that value, clamped to `[min, max]`. If the acceptable backlog per instance is 0, return `max`.",
      requirements: ["Compute acceptable backlog per instance", "Divide the queue backlog and round up", "Clamp to min/max", "Handle impossible latency targets"],
      input: "workersNeeded({ visibleMessages: 1500, secondsPerMessage: 0.5, acceptableLatencySeconds: 60, min: 1, max: 50 })",
      expectedOutput: "13",
      starter: `function workersNeeded(opts) {
  return Math.ceil(opts.visibleMessages / 100);
}
`,
      hints: [
        "60 s latency ÷ 0.5 s per message = 120 messages per instance.",
        "1500 ÷ 120 = 12.5 → 13 instances.",
        "Guard against division by zero when the per-instance backlog is 0.",
      ],
      tests: [
        { description: "1500 messages, 120 per instance", call: "workersNeeded({ visibleMessages: 1500, secondsPerMessage: 0.5, acceptableLatencySeconds: 60, min: 1, max: 50 })", expected: 13 },
        { description: "empty queue scales to min", call: "workersNeeded({ visibleMessages: 0, secondsPerMessage: 2, acceptableLatencySeconds: 60, min: 2, max: 50 })", expected: 2 },
        { description: "huge backlog capped at max", call: "workersNeeded({ visibleMessages: 100000, secondsPerMessage: 1, acceptableLatencySeconds: 30, min: 1, max: 40 })", expected: 40 },
        { description: "latency target shorter than one message", call: "workersNeeded({ visibleMessages: 10, secondsPerMessage: 5, acceptableLatencySeconds: 3, min: 1, max: 8 })", expected: 8, hidden: true },
      ],
      solution: `function workersNeeded({ visibleMessages, secondsPerMessage, acceptableLatencySeconds, min, max }) {
  const perInstance = Math.floor(acceptableLatencySeconds / secondsPerMessage);
  if (perInstance <= 0) return max;
  const needed = Math.ceil(visibleMessages / perInstance);
  return Math.min(max, Math.max(min, needed));
}`,
      explanation: "Queue length alone is not a good scaling metric because the right fleet size depends on how fast each worker drains messages. Normalising by acceptable backlog per instance turns it into a proportional metric, which is exactly the pattern AWS documents for scaling on SQS.",
    },
    {
      kind: "self-check",
      id: "asg-design",
      title: "Design an ASG for a flash sale",
      difficulty: "medium",
      language: "text",
      prompt: "An online shop runs 4 instances normally, needs 30 at 18:00–20:00 during a weekly flash sale, and instances take 4 minutes to boot. Traffic outside the sale varies ±50%. Describe the ASG configuration: capacity limits, policies, health checks and purchasing mix.",
      requirements: ["Set min/max/desired", "Combine at least two policy types", "Address the 4-minute boot time", "Choose a purchasing mix"],
      hints: ["Known events are what scheduled scaling is for.", "Target tracking handles the ±50% noise."],
      checklist: [
        "Min ≥ 2 across ≥ 2 AZs (e.g. min 4, max ~36 to leave room above 30)",
        "Scheduled action raising min/desired to ~30 at ~17:45, lowering at 20:15",
        "Target-tracking policy (e.g. ALBRequestCountPerTarget or CPU 50–60%) for everyday variation",
        "Boot time addressed: schedule 10–15 minutes early, golden AMI, or warm pool",
        "ELB health checks with grace period ≥ boot time",
        "Mixed instances: On-Demand/Savings Plan for the base, diversified Spot for the sale burst",
      ],
      solution: "ASG across 3 AZs, min 4, max 36. Target tracking on ALBRequestCountPerTarget. Scheduled action every sale day at 17:45 setting min 30, and at 20:15 restoring min 4 (target tracking then scales in gradually). Default instance warm-up 240 s; golden AMI to shorten boot; optional warm pool of 10 stopped instances. ELB health checks, grace period 300 s. Mixed instances policy: On-Demand base 4 covered by a Savings Plan, 70% Spot above base across 4+ instance types with price-capacity-optimized.",
      explanation: "Reactive scaling cannot add 26 instances with 4-minute boots fast enough for a cliff-edge sale, so a scheduled action pre-provisions capacity. Target tracking stays in place for unexpected variation. Spot is attractive for the burst because stateless web servers tolerate interruption.",
    },
  ],

  quiz: [
    {
      id: "q-tt-output",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "With target tracking on average CPU (target 40%), 5 instances report 80% CPU. Using `ceil(current × metric ÷ target)`, what is the new desired capacity?",
      options: ["5", "8", "10", "12"],
      answer: 2,
      explanation: "5 × 80 ÷ 40 = 10. Doubling the instances halves the per-instance CPU back to 40%.",
    },
    {
      id: "q-elb-hc",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "The Node.js process on one instance crashes, but the VM keeps running. The ASG uses EC2 health checks only. What happens?",
      options: ["The ASG replaces the instance immediately", "The instance stays in service; the ALB stops routing to it but the ASG does not replace it", "CloudWatch restarts the process", "The ALB terminates the instance"],
      answer: 1,
      explanation: "EC2 status checks only see the VM. The ALB marks the target unhealthy and stops sending traffic, but only ELB health checks on the ASG would make it replace the instance.",
    },
    {
      id: "q-good-metrics",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which metrics are good target-tracking targets because they scale with load per instance? (Select all that apply)",
      options: ["ALBRequestCountPerTarget", "Average CPU for a CPU-bound API", "SQS backlog per instance", "JVM heap memory used"],
      answers: [0, 1, 2],
      explanation: "Adding instances reduces requests per target, CPU per instance and backlog per instance proportionally. Heap memory usually does not fall when you add instances.",
    },
    {
      id: "q-termination",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "By default, when scaling in, an ASG first selects the Availability Zone with the most instances.",
      answer: true,
      explanation: "The default termination policy keeps AZs balanced first, then considers launch template age and billing time.",
    },
    {
      id: "q-predictive",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which policy type launches capacity **before** a recurring daily traffic ramp without you specifying times?",
      options: ["Simple scaling", "Step scaling", "Predictive scaling", "Scheduled scaling"],
      answer: 2,
      optionNotes: ["Reacts to alarms after the fact.", "Reacts to alarms after the fact.", null, "Scheduled scaling also acts in advance, but you must specify the times yourself."],
      explanation: "Predictive scaling learns daily and weekly patterns from historical metrics and schedules capacity ahead of forecast demand.",
    },
    {
      id: "q-warmup",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which ASG setting stops metrics from newly launched, not-yet-ready instances from influencing scaling decisions? (two words)",
      accepted: ["instance warmup", "instance warm-up", "default instance warmup", "warmup", "warm-up"],
      explanation: "The default instance warm-up excludes new instances from aggregated metrics until the period expires, avoiding over-scaling.",
    },
  ],

  recap: [
    "An ASG keeps desired capacity between min and max, across AZs, replacing unhealthy instances.",
    "Use ELB health checks behind a load balancer and set a realistic grace period.",
    "Target tracking ≈ ceil(current × metric ÷ target); scale out fast, scale in slowly.",
    "Choose load-proportional metrics; combine with scheduled or predictive scaling for known patterns.",
    "Boot time causes lag: warm-up settings, golden AMIs, warm pools and headroom mitigate it.",
    "Default termination: balance AZs first, then oldest launch template.",
  ],

  flashcards: [
    { id: "fc-asg", kind: "definition", front: "Three capacity settings of an ASG", back: "Minimum, maximum and desired capacity. Policies change desired; the ASG launches/terminates to match it." },
    { id: "fc-tt", kind: "concept", front: "Target-tracking formula (approx.)", back: "desired = ceil(current × metric ÷ target), clamped to [min, max]." },
    { id: "fc-hc", kind: "mistake", front: "App crashed but the ASG didn't replace the instance. Why?", back: "The ASG used EC2 health checks only; enable ELB health checks." },
    { id: "fc-backlog", kind: "interview", front: "How do you scale SQS workers?", back: "Target-track a custom metric: backlog per instance = visible messages ÷ instances, with target = acceptable latency ÷ processing time per message." },
    { id: "fc-hooks", kind: "definition", front: "What are lifecycle hooks?", back: "Pauses (Pending:Wait / Terminating:Wait) that let you run custom actions when instances launch or terminate." },
  ],

  references: [
    { label: "Amazon EC2 Auto Scaling User Guide", url: "https://docs.aws.amazon.com/autoscaling/ec2/userguide/what-is-amazon-ec2-auto-scaling.html" },
    { label: "Target tracking scaling policies", url: "https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-scaling-target-tracking.html" },
    { label: "Scaling based on Amazon SQS", url: "https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-using-sqs-queue.html" },
    { label: "Default termination policy", url: "https://docs.aws.amazon.com/autoscaling/ec2/userguide/ec2-auto-scaling-termination-policies.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                      */
/* -------------------------------------------------------------------------- */

const computeEc2: Module = {
  slug: "compute-ec2",
  title: "Compute with EC2 and Auto Scaling",
  level: "beginner",
  introduction: `EC2 is AWS's original and most flexible compute service: virtual machines you control down to the operating system. This module teaches you to choose instance types, launch instances securely, reason about their lifecycle and pay the least for them, then makes fleets elastic and self-healing with EC2 Auto Scaling. All scaling and cost behaviour is simulated in JavaScript so you can experiment without launching anything.`,
  objectives: [
    "Select instance types and purchasing options for a workload",
    "Launch instances securely with launch templates, IAM roles and IMDSv2",
    "Configure Auto Scaling groups with health checks and scaling policies",
    "Simulate and tune scaling behaviour and fleet cost",
  ],
  lessons: [ec2Fundamentals, autoScaling],
  quiz: [
    {
      id: "m2-savings",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A fleet runs 12 instances at night and 30 during the day. How much capacity should a Savings Plan cover?",
      options: ["30 instances", "21 instances (the average)", "About 12 instances (the steady minimum)", "None: Savings Plans only apply to Lambda"],
      answer: 2,
      explanation: "Commit to the always-on baseline. Commitment above that is paid even when unused; cover peaks with On-Demand or Spot.",
    },
    {
      id: "m2-imds",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Why should launch templates set `HttpTokens: required`?",
      options: ["It speeds up boot", "It forces IMDSv2, protecting role credentials from SSRF-style GET requests", "It encrypts EBS volumes", "It enables detailed monitoring"],
      answer: 1,
      explanation: "IMDSv2 needs a PUT-obtained session token, which typical SSRF vulnerabilities cannot obtain.",
    },
    {
      id: "m2-asg-heal",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "An Auto Scaling group with min = max = desired = 3 still replaces failed instances.",
      answer: true,
      explanation: "Self-healing works regardless of scaling policies; the group maintains its desired capacity.",
    },
    {
      id: "m2-spot-fit",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which workloads are good fits for Spot Instances? (Select all that apply)",
      options: ["Stateless web servers in a multi-type ASG", "CI build agents", "A single-instance production database", "Batch image rendering with checkpoints"],
      answers: [0, 1, 3],
      explanation: "Spot suits interruptible, stateless or checkpointed work. A single database instance would go offline on interruption.",
    },
    {
      id: "m2-lag",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "Traffic jumps 5× every day at exactly 09:00 and target tracking cannot keep up because instances take 5 minutes to boot. What is the most direct fix?",
      options: ["Lower the max capacity", "Add a scheduled or predictive scaling policy to add capacity before 09:00", "Switch to EC2 health checks", "Increase the cooldown"],
      answer: 1,
      explanation: "Known, recurring ramps are handled by scaling ahead of time; reactive policies always lag by at least the boot time.",
    },
  ],
  assignment: {
    title: "Cost-optimised, self-healing web fleet",
    brief: "Design and simulate the compute layer for a web API that serves 300 rps at night and 2,000 rps at the evening peak, where one instance handles 150 rps at 60% CPU.",
    requirements: [
      "Choose an instance type and justify the family and Graviton vs x86 choice",
      "Write a launch template (YAML) with IMDSv2, an instance profile and encrypted storage",
      "Define ASG capacity limits across 3 AZs and at least two scaling policies",
      "Write a JavaScript simulation of a 24-hour load profile that outputs instance counts per hour and the monthly cost with a Savings Plan baseline and Spot burst",
    ],
    acceptanceCriteria: [
      "The fleet never drops below capacity needed to survive one AZ loss at night",
      "The simulation output shows desired capacity per hour and a total monthly cost",
      "The Savings Plan commitment does not exceed the minimum hourly usage",
      "No long-term access keys appear anywhere in the design",
    ],
    stretchGoals: ["Model Spot interruptions randomly removing 10% of Spot capacity and show the impact"],
  },
  summary: [
    "EC2 instance families match CPU/memory/storage/accelerator ratios to workloads; Graviton offers better price-performance where supported.",
    "Secure instances with launch templates, IMDSv2, IAM roles and Session Manager instead of SSH keys and access keys.",
    "Know the lifecycle: stop/start loses instance store and public IPs; terminate deletes root volumes by default.",
    "Auto Scaling groups self-heal and scale; target tracking on load-proportional metrics is the default choice.",
    "Mix purchasing options: Savings Plans for the baseline, On-Demand and Spot for variable capacity.",
  ],
};

export default computeEc2;
