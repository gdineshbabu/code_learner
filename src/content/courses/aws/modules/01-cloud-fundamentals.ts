import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Cloud computing, service models and deployment models            */
/* -------------------------------------------------------------------------- */

const cloudComputingModels: Lesson = {
  slug: "cloud-computing-models",
  title: "What Is Cloud Computing? Service Models, Deployment Models and Shared Responsibility",
  level: "beginner",
  minutes: 30,
  summary: "Understand on-demand computing, the IaaS/PaaS/SaaS service models, public/private/hybrid deployment and who secures what under the AWS shared responsibility model.",
  objectives: [
    "Define cloud computing using its five essential characteristics",
    "Distinguish IaaS, PaaS and SaaS by which layers the provider manages",
    "Compare public, private and hybrid cloud and pick one for a scenario",
    "Apply the shared responsibility model to concrete security tasks",
    "Explain the CapEx to OpEx shift with a worked cost comparison",
  ],
  keyConcepts: ["On-demand self-service", "Pay-as-you-go", "IaaS / PaaS / SaaS", "Public, private, hybrid cloud", "Shared responsibility model", "CapEx vs OpEx"],

  what: `**Cloud computing** is renting computing resources (servers, storage, databases, networks, software) over the internet, **on demand**, and paying only for what you use. Instead of buying a server, racking it in a data centre and waiting weeks, you call an API (or click in a console) and get a virtual machine in about a minute.

The US standards body NIST defines five essential characteristics: **on-demand self-service**, **broad network access**, **resource pooling** (many customers share the provider's hardware, isolated from each other), **rapid elasticity** (scale up and down quickly) and **measured service** (usage is metered and billed).

Amazon Web Services (AWS) is a **public cloud provider** offering more than 200 services. Services differ in *how much the provider manages for you*, which is what the **IaaS / PaaS / SaaS** service models describe, and in *who owns the infrastructure*, which is what the **public / private / hybrid** deployment models describe.`,

  why: `Before the cloud, every new product started with a capacity bet: buy servers for the expected peak, wait for delivery, and pay for them whether or not traffic arrived. Too few servers meant outages on launch day; too many meant idle capital.

The cloud solves concrete problems:

- **Speed:** infrastructure in minutes, not months, so teams can experiment cheaply.
- **No capacity guessing:** scale with real demand instead of forecasts.
- **Economics:** trade large upfront capital expenditure (CapEx) for variable operating expenditure (OpEx), and benefit from the provider's economies of scale.
- **Global reach:** deploy close to users in many countries without building data centres.
- **Managed undifferentiated work:** patching databases, replacing failed disks and running physical security become the provider's job.

Knowing the service and deployment models tells you *what you are still responsible for*, which is where most cloud security incidents come from.`,

  how: `A cloud provider runs huge fleets of physical servers in data centres. A **hypervisor** (on AWS, the **Nitro** system) slices each physical host into isolated virtual machines. Control-plane APIs let you create, configure and delete resources; a metering system records usage per second or per request for billing.

Service models are defined by where the management line sits in the stack:

| Layer | On-premises | IaaS (EC2) | PaaS (Elastic Beanstalk, RDS) | SaaS (WorkMail, Gmail) |
|---|---|---|---|---|
| Data and access | You | You | You | You |
| Application | You | You | You | Provider |
| Runtime / middleware | You | You | Provider | Provider |
| Operating system | You | You | Provider | Provider |
| Virtualisation, servers, storage, network | You | Provider | Provider | Provider |
| Facilities and physical security | You | Provider | Provider | Provider |

Deployment models are defined by *who owns and operates the hardware*: a **public** cloud is shared provider infrastructure, a **private** cloud is dedicated to one organisation (often on-premises with OpenStack or VMware), and a **hybrid** cloud connects the two with private networking such as **AWS Direct Connect** or a **Site-to-Site VPN**.`,

  subtopics: [
    {
      title: "IaaS, PaaS and SaaS",
      body: `- **IaaS (Infrastructure as a Service)** gives you raw building blocks: virtual machines, block storage, networks. Example: **Amazon EC2**. Maximum control; you patch the OS and install runtimes.
- **PaaS (Platform as a Service)** gives you a platform to run code or data without managing servers. Examples: **AWS Elastic Beanstalk**, **Amazon RDS** (managed database), **AWS Lambda** (often called FaaS, Functions as a Service). You manage your code, configuration and data.
- **SaaS (Software as a Service)** is a finished application you use through a browser or API. Examples: Amazon WorkMail, Salesforce, Gmail. You manage users and data only.

> [!TIP]
> Moving up the stack (IaaS → PaaS → SaaS) trades control for less operational work. Most real systems mix all three.`,
    },
    {
      title: "Public, private and hybrid cloud",
      body: `- **Public cloud:** resources run on infrastructure owned by AWS, Azure or Google Cloud and shared (with strong isolation) among customers. No hardware to buy; practically unlimited capacity.
- **Private cloud:** cloud-style self-service on infrastructure dedicated to one organisation. Chosen for strict regulatory, latency or legacy reasons, at the cost of owning capacity planning again.
- **Hybrid cloud:** workloads span on-premises and public cloud, connected by **Direct Connect** (dedicated fibre) or **VPN**. Common during migrations, or when a mainframe must stay on-premises while new services run on AWS. **AWS Outposts** brings AWS-managed racks into your own data centre.

Multi-cloud (using several public providers) is a separate decision, usually driven by acquisitions or specific services rather than resilience.`,
    },
    {
      title: "The shared responsibility model",
      body: `AWS describes security as shared: **AWS is responsible for security *of* the cloud; you are responsible for security *in* the cloud.**

- **AWS:** physical data centres, hardware, the hypervisor, the global network, and the software that runs managed services.
- **You:** your data, IAM users and permissions, OS patching on EC2, security group rules, encryption choices, application code.

The line **moves with the service model**. On EC2 you patch the guest OS; on RDS AWS patches the database engine (in maintenance windows you choose); on Lambda AWS patches the runtime too. What never moves: **you always own your data, identities and access configuration.** A public S3 bucket is a customer misconfiguration, not an AWS breach.`,
    },
    {
      title: "CapEx vs OpEx and the economics of the cloud",
      body: `**Capital expenditure (CapEx)** is an upfront purchase depreciated over years (servers, storage arrays). **Operational expenditure (OpEx)** is a recurring cost tied to usage (an hourly EC2 bill).

The cloud is not automatically cheaper. It is cheaper when **demand varies** (you stop paying when you scale down), when you would otherwise over-provision for peaks, or when managed services replace engineering time. A steady 24/7 workload on On-Demand pricing can cost more than owned hardware, which is why AWS offers **Savings Plans** and **Reserved Instances** (covered in the EC2 lesson) for predictable baselines.`,
    },
  ],

  syntax: {
    body: "Everything in AWS is an API call. The console, the AWS CLI, SDKs and infrastructure-as-code tools all call the same APIs. This is what an IaaS request looks like from the CLI (non-runnable; it would create a real, billable instance):",
    code: {
      language: "bash",
      code: `# IaaS: you choose the image, instance size, network and key pair
aws ec2 run-instances \\
  --image-id ami-0abcdef1234567890 \\
  --instance-type t3.micro \\
  --subnet-id subnet-0123456789abcdef0 \\
  --count 1

# PaaS: you hand over code; the platform provisions servers for you
eb init my-app --platform node.js --region eu-west-1
eb create my-app-prod

# SaaS: you only configure users and data (no infrastructure at all)`,
    },
  },

  examples: [
    {
      id: "responsibility-matrix",
      title: "Who manages each layer? A service-model matrix",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const layers = ["facilities", "hardware", "virtualization", "os", "runtime", "application", "data"];

// Index of the first layer the CUSTOMER manages, per model.
const customerStartsAt = { "on-prem": 0, iaas: 3, paas: 5, saas: 6 };

function whoManages(layer, model) {
  return layers.indexOf(layer) >= customerStartsAt[model] ? "customer" : "provider";
}

for (const model of ["on-prem", "iaas", "paas", "saas"]) {
  const mine = layers.filter((l) => whoManages(l, model) === "customer");
  console.log(model.padEnd(8), "customer manages:", mine.join(", "));
}`,
      expectedOutput: `on-prem  customer manages: facilities, hardware, virtualization, os, runtime, application, data
iaas     customer manages: os, runtime, application, data
paas     customer manages: application, data
saas     customer manages: data`,
      explanation: "The stack is ordered from physical to logical. Each service model simply moves the boundary upwards. Notice that `data` is always the customer's: no service model transfers ownership of your data and its access controls to the provider.",
    },
    {
      id: "capex-vs-opex",
      title: "Owning for peak vs paying for usage",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Servers needed per hour over a typical day (traffic peaks in the evening)
const hourlyDemand = [2,2,2,2,2,3,4,6,8,8,8,8,8,8,8,8,9,12,16,16,12,8,4,3];

// Option A: buy enough servers for the peak (approximate numbers)
const serverPrice = 6000;           // USD per server
const lifetimeMonths = 36;          // depreciated over 3 years
const opsPerServerMonth = 60;       // power, cooling, rack space
const peak = Math.max(...hourlyDemand);
const ownedMonthly = peak * (serverPrice / lifetimeMonths + opsPerServerMonth);

// Option B: rent instances by the hour (approximate On-Demand rate)
const hourlyRate = 0.17;
const serverHoursPerDay = hourlyDemand.reduce((sum, n) => sum + n, 0);
const cloudMonthly = serverHoursPerDay * 30 * hourlyRate;

const utilisation = serverHoursPerDay / (peak * 24);
console.log("Peak servers:", peak);
console.log("Average utilisation of owned fleet:", (utilisation * 100).toFixed(1) + "%");
console.log("Owned (CapEx amortised): $" + ownedMonthly.toFixed(0) + "/month");
console.log("Cloud (pay per hour):    $" + cloudMonthly.toFixed(0) + "/month");`,
      expectedOutput: `Peak servers: 16
Average utilisation of owned fleet: 43.5%
Owned (CapEx amortised): $3627/month
Cloud (pay per hour):    $852/month`,
      explanation: "Owned capacity must match the **peak** (16 servers) but sits about 56% idle on average. Pay-per-use billing follows the demand curve. The comparison flips for a flat 24/7 load, which is why steady baselines are usually covered with Savings Plans and only the variable part is left On-Demand. All prices are illustrative.",
    },
    {
      id: "responsibility-classifier",
      title: "Shared responsibility by service",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Which tasks shift to AWS as you move from EC2 to RDS to Lambda?
const awsManaged = {
  ec2:    new Set(["physical security", "hypervisor patching"]),
  rds:    new Set(["physical security", "hypervisor patching", "os patching", "database engine patching", "backups infrastructure"]),
  lambda: new Set(["physical security", "hypervisor patching", "os patching", "runtime patching", "capacity provisioning"]),
};

function owner(service, task) {
  return awsManaged[service].has(task) ? "AWS" : "Customer";
}

const tasks = ["os patching", "runtime patching", "iam permissions", "data encryption choice"];
for (const task of tasks) {
  const row = ["ec2", "rds", "lambda"].map((s) => s + "=" + owner(s, task));
  console.log(task.padEnd(22), row.join("  "));
}`,
      expectedOutput: `os patching            ec2=Customer  rds=AWS  lambda=AWS
runtime patching       ec2=Customer  rds=Customer  lambda=AWS
iam permissions        ec2=Customer  rds=Customer  lambda=Customer
data encryption choice ec2=Customer  rds=Customer  lambda=Customer`,
      explanation: "OS patching moves to AWS for managed services, and runtime patching moves to AWS for Lambda's managed runtimes (RDS has no customer runtime, so the task does not apply and stays listed as the customer's for anything you install yourself, such as extensions). IAM and encryption decisions never move: AWS provides the tools (KMS, IAM) but you decide how they are used.",
    },
    {
      id: "deployment-chooser",
      title: "Real-world: choosing a deployment model",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function chooseDeployment(req) {
  if (req.mustStayOnPremises && req.wantsCloudServices) return "hybrid";
  if (req.mustStayOnPremises) return "private";
  return "public";
}

const scenarios = [
  { name: "Startup SaaS product", mustStayOnPremises: false, wantsCloudServices: true },
  { name: "Bank: core ledger on mainframe, new mobile API in cloud", mustStayOnPremises: true, wantsCloudServices: true },
  { name: "Factory control system, air-gapped", mustStayOnPremises: true, wantsCloudServices: false },
];

for (const s of scenarios) console.log(chooseDeployment(s).padEnd(8), "<-", s.name);`,
      expectedOutput: `public   <- Startup SaaS product
hybrid   <- Bank: core ledger on mainframe, new mobile API in cloud
private  <- Factory control system, air-gapped`,
      explanation: "Real decisions involve more inputs (data residency, latency to plant equipment, existing contracts), but the core question is the same: which workloads must stay on hardware you control, and do the rest benefit from public cloud services? Hybrid setups connect both sides with Direct Connect or VPN.",
    },
  ],

  visualization: {
    id: "aws-architecture",
    caption: "Explore a typical AWS architecture. For each component, ask: is this IaaS, PaaS or SaaS, and which parts of it would I still have to patch and secure?",
  },

  internals: `### What actually happens when you "rent a server"

1. Your API request (\`RunInstances\`) hits the regional **control plane**, which authenticates it with IAM (SigV4 signed request) and checks quotas.
2. A placement service picks a physical host with free capacity in the requested Availability Zone.
3. The **Nitro** system on that host carves out an isolated VM: the Nitro hypervisor handles CPU and memory isolation, Nitro cards offload networking (ENA) and storage (EBS over NVMe), and the Nitro Security Chip protects the hardware. There is no AWS operator shell access to Nitro hosts.
4. Metering records the instance's lifetime per second (for Linux On-Demand, with a 60-second minimum) and feeds billing.

### Why multi-tenancy is safe enough

Resource pooling means your VM may share a physical host with another customer's. Isolation is enforced in hardware and the hypervisor; if you need physical isolation for licensing or compliance you can buy **Dedicated Instances** or **Dedicated Hosts**.

> [!NOTE]
> The **control plane** (APIs that create and modify resources) and the **data plane** (the running resources themselves) are deliberately separated. A control-plane problem may stop you launching new instances while existing ones keep serving traffic. Resilient designs avoid depending on control-plane calls during recovery.`,

  mistakes: [
    {
      title: "Assuming AWS secures everything",
      explanation: "Leaked access keys, public S3 buckets and `0.0.0.0/0` SSH rules are customer-side misconfigurations. AWS secures the infrastructure; your identities, data access and network rules are yours to configure.",
      wrong: { language: "json", code: `{\n  "Effect": "Allow",\n  "Principal": "*",\n  "Action": "s3:GetObject",\n  "Resource": "arn:aws:s3:::customer-invoices/*"\n}` },
      right: { language: "json", code: `{\n  "Effect": "Allow",\n  "Principal": { "AWS": "arn:aws:iam::111122223333:role/billing-app" },\n  "Action": "s3:GetObject",\n  "Resource": "arn:aws:s3:::customer-invoices/*"\n}` },
    },
    {
      title: "Lift-and-shift and expecting savings",
      explanation: "Moving servers sized for peak onto On-Demand instances that run 24/7 often costs *more* than the data centre. Savings come from rightsizing, scaling with demand, commitments for the steady baseline, and replacing self-managed software with managed services.",
    },
    {
      title: "Confusing deployment model with service model",
      explanation: "\"Private cloud\" says *who owns the hardware*; \"PaaS\" says *how much of the stack is managed*. You can run PaaS-style platforms on a private cloud and IaaS on a public one. Keep the two axes separate when comparing options.",
    },
  ],

  bestPractices: [
    "Prefer the highest-level service that meets your requirements (managed database over self-managed on EC2) to shrink your share of operational and security work.",
    "Write down, per service you use, which security tasks are yours (patching, IAM, encryption, network rules), and review them in design reviews.",
    "Model costs with real usage curves before migrating; commit (Savings Plans) only for the predictable baseline.",
    "Treat infrastructure as code from day one so environments are reproducible and reviewable.",
    "For hybrid setups, use redundant connectivity (two Direct Connect links or Direct Connect plus VPN backup).",
  ],

  interview: [
    {
      question: "Explain IaaS, PaaS and SaaS with AWS examples.",
      answer: "IaaS provides raw compute, storage and networking where you manage the OS upwards (EC2, EBS, VPC). PaaS provides a managed platform where you deploy code or data and the provider manages OS and runtime (Elastic Beanstalk, RDS, Lambda as FaaS). SaaS is a complete application you consume (Amazon WorkMail, Amazon Chime). The trade-off is control versus operational effort.",
      level: "beginner",
    },
    {
      question: "Under the shared responsibility model, who patches the OS of an RDS database and of an EC2 instance?",
      answer: "AWS patches the OS and database engine for RDS (applied during the maintenance window you configure). For EC2 the customer patches the guest OS, for example with Systems Manager Patch Manager. In both cases the customer owns database users, network access (security groups), encryption choices and data.",
      level: "intermediate",
    },
    {
      question: "When is the cloud more expensive than on-premises, and what do you do about it?",
      answer: "When a workload is steady and runs at high utilisation 24/7 on On-Demand pricing, or when data transfer out is very large. Mitigations: Savings Plans or Reserved Instances for the baseline, Spot for interruptible work, rightsizing, Graviton instances, and architecture changes that reduce egress. Also include the engineering time saved by managed services in the comparison.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "who-manages",
      title: "Implement the responsibility boundary",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `whoManages(layer, model)` returning `\"customer\"` or `\"provider\"`. Layers from bottom to top: `facilities`, `hardware`, `virtualization`, `os`, `runtime`, `application`, `data`. Models: `on-prem` (customer manages all), `iaas` (customer from `os` up), `paas` (customer manages `application` and `data`), `saas` (customer manages only `data`). Return `null` for an unknown layer or model.",
      requirements: ["Return \"customer\" or \"provider\" for valid input", "Return null for unknown layers or models", "Data is always the customer's"],
      input: `whoManages("os", "iaas")`,
      expectedOutput: `"customer"`,
      starter: `function whoManages(layer, model) {
  // Decide who manages this layer under this service model.
  return "provider";
}
`,
      hints: [
        "Put the layers in an ordered array; each model starts customer ownership at some index.",
        "Use an object like `{ \"on-prem\": 0, iaas: 3, paas: 5, saas: 6 }`.",
        "Check `indexOf(layer) === -1` and `!(model in startAt)` first and return `null`.",
      ],
      tests: [
        { description: "IaaS: customer patches the OS", call: `whoManages("os", "iaas")`, expected: "customer" },
        { description: "IaaS: provider runs the hypervisor", call: `whoManages("virtualization", "iaas")`, expected: "provider" },
        { description: "PaaS: provider manages runtime", call: `whoManages("runtime", "paas")`, expected: "provider" },
        { description: "SaaS: data is still the customer's", call: `whoManages("data", "saas")`, expected: "customer" },
        { description: "On-prem: customer owns facilities", call: `whoManages("facilities", "on-prem")`, expected: "customer" },
        { description: "Unknown model returns null", call: `whoManages("os", "faas")`, expected: null, hidden: true },
        { description: "Unknown layer returns null", call: `whoManages("firmware", "iaas")`, expected: null, hidden: true },
      ],
      solution: `function whoManages(layer, model) {
  const layers = ["facilities", "hardware", "virtualization", "os", "runtime", "application", "data"];
  const startAt = { "on-prem": 0, iaas: 3, paas: 5, saas: 6 };
  const index = layers.indexOf(layer);
  if (index === -1 || !(model in startAt)) return null;
  return index >= startAt[model] ? "customer" : "provider";
}`,
      explanation: "Each service model is just a different starting index for customer responsibility in an ordered stack. Validating inputs before comparing avoids silently classifying typos as `provider`.",
    },
    {
      kind: "code",
      id: "break-even",
      title: "Cloud vs owned break-even utilisation",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `compareCosts(hourlyDemand, opts)` where `hourlyDemand` is an array of 24 server counts and `opts` is `{ serverMonthly, hourlyRate }`. Owned cost is `peak * serverMonthly`; cloud cost is `sum(hourlyDemand) * 30 * hourlyRate`. Return `{ owned, cloud, cheaper }` with costs rounded to whole dollars and `cheaper` equal to `\"cloud\"`, `\"owned\"` or `\"equal\"`.",
      requirements: ["Size owned capacity for the peak hour", "Bill cloud per server-hour for 30 days", "Round with Math.round", "Return the cheaper option"],
      input: "compareCosts(Array(24).fill(10), { serverMonthly: 100, hourlyRate: 0.2 })",
      expectedOutput: "{ owned: 1000, cloud: 1440, cheaper: 'owned' }",
      starter: `function compareCosts(hourlyDemand, opts) {
  const owned = 0;
  const cloud = 0;
  return { owned, cloud, cheaper: "equal" };
}
`,
      hints: [
        "`Math.max(...hourlyDemand)` gives the peak.",
        "Sum with `reduce`, multiply by 30 days and the hourly rate.",
        "Compare the rounded numbers to decide `cheaper`.",
      ],
      tests: [
        { description: "flat 24/7 load favours owning", call: "compareCosts(Array(24).fill(10), { serverMonthly: 100, hourlyRate: 0.2 })", expected: { owned: 1000, cloud: 1440, cheaper: "owned" } },
        { description: "spiky load favours cloud", call: "compareCosts([1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,20,1,1,1,1,1], { serverMonthly: 100, hourlyRate: 0.2 })", expected: { owned: 2000, cloud: 258, cheaper: "cloud" } },
        { description: "equal costs", call: "compareCosts(Array(24).fill(1), { serverMonthly: 72, hourlyRate: 0.1 })", expected: { owned: 72, cloud: 72, cheaper: "equal" }, hidden: true },
      ],
      solution: `function compareCosts(hourlyDemand, opts) {
  const peak = Math.max(...hourlyDemand);
  const serverHours = hourlyDemand.reduce((sum, n) => sum + n, 0);
  const owned = Math.round(peak * opts.serverMonthly);
  const cloud = Math.round(serverHours * 30 * opts.hourlyRate);
  const cheaper = owned === cloud ? "equal" : owned < cloud ? "owned" : "cloud";
  return { owned, cloud, cheaper };
}`,
      explanation: "Owned infrastructure is paid for at peak capacity whether used or not, so spiky demand makes it expensive. Pay-per-use follows the curve, but a flat high load means you pay the rental premium every hour. This is the intuition behind \"commit for the baseline, pay On-Demand for the peaks\".",
    },
    {
      kind: "self-check",
      id: "classify-services",
      title: "Classify a company's stack",
      difficulty: "easy",
      language: "text",
      prompt: "A company runs: (1) a Node.js API on EC2 instances it patches itself, (2) a PostgreSQL database on Amazon RDS, (3) Lambda functions that resize images, (4) Microsoft 365 for email, (5) an on-premises Oracle server connected over Direct Connect. Classify each item by service model, name the deployment model of the whole estate, and list two security tasks the company still owns for items 2 and 3.",
      requirements: ["Give a service model for each of the 5 items", "Name the overall deployment model", "List customer-owned security tasks for RDS and Lambda"],
      hints: ["Ask who patches the OS for each item.", "If part of the estate is on-premises and connected to AWS, what is that called?"],
      checklist: [
        "EC2 = IaaS; RDS = PaaS (managed database); Lambda = PaaS/FaaS; Microsoft 365 = SaaS; on-prem Oracle = traditional on-premises (or private infrastructure)",
        "Whole estate = hybrid cloud (on-premises connected to public cloud over Direct Connect)",
        "RDS customer tasks include: database users and passwords, security group rules, enabling encryption, choosing backups and maintenance windows",
        "Lambda customer tasks include: execution role permissions (least privilege), function code and dependencies, secrets handling, input validation",
      ],
      solution: "1 IaaS, 2 PaaS, 3 PaaS/FaaS, 4 SaaS, 5 on-premises. The estate is hybrid. RDS: DB users, SG rules, encryption at rest, backup retention. Lambda: execution role, code and dependency vulnerabilities, environment secrets, input validation.",
      explanation: "Classifying by \"who patches the OS and runtime\" makes the service model clear. The deployment model describes where the hardware is, so a Direct Connect link to an on-premises server makes the estate hybrid.",
    },
  ],

  quiz: [
    {
      id: "q-paas",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which AWS service is the best example of PaaS?",
      options: ["Amazon EC2", "AWS Elastic Beanstalk", "Amazon WorkMail", "AWS Direct Connect"],
      answer: 1,
      optionNotes: ["EC2 is IaaS: you manage the OS.", null, "WorkMail is SaaS: a finished application.", "Direct Connect is a networking service used for hybrid connectivity."],
      explanation: "Elastic Beanstalk takes your application code and provisions and manages the servers, OS and runtime for you.",
    },
    {
      id: "q-shared-s3",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Customer records leak because an S3 bucket policy allowed `\"Principal\": \"*\"`. Under the shared responsibility model, whose responsibility was this?",
      options: ["AWS, because S3 is a managed service", "The customer, because access configuration is security *in* the cloud", "Shared equally", "Nobody: public access is a default"],
      answer: 1,
      optionNotes: ["AWS secures the S3 infrastructure, not your access policies.", null, "The model assigns access configuration to the customer.", "New buckets block public access by default; it had to be turned off."],
      explanation: "Data and access configuration are always the customer's. AWS provides controls such as Block Public Access (on by default for new buckets) but cannot decide who should read your data.",
    },
    {
      id: "q-characteristics",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are NIST essential characteristics of cloud computing? (Select all that apply)",
      options: ["On-demand self-service", "Measured service", "Dedicated physical hardware per customer", "Rapid elasticity", "Annual upfront contracts"],
      answers: [0, 1, 3],
      explanation: "The five characteristics are on-demand self-service, broad network access, resource pooling, rapid elasticity and measured service. Pooling is the opposite of dedicated hardware, and pay-as-you-go is the opposite of mandatory upfront contracts.",
    },
    {
      id: "q-lambda-patching",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "When you use AWS Lambda with a managed runtime such as Node.js 22, AWS is responsible for patching the operating system and the runtime.",
      answer: true,
      explanation: "Managed runtimes are patched by AWS. You remain responsible for your function code, its dependencies and its IAM permissions.",
    },
    {
      id: "q-hybrid",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "A deployment that connects an on-premises data centre to AWS over dedicated private links is called a ____ cloud.",
      accepted: ["hybrid", "hybrid cloud"],
      explanation: "Hybrid cloud combines on-premises (or private cloud) infrastructure with public cloud, usually connected by Direct Connect or VPN.",
    },
    {
      id: "q-capex-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const demand = [2, 2, 8, 4];\nconst peak = Math.max(...demand);\nconst used = demand.reduce((a, b) => a + b, 0);\nconsole.log(used / (peak * demand.length));` },
      options: ["0.5", "0.25", "4", "1"],
      answer: 0,
      explanation: "16 server-hours used out of 8 × 4 = 32 provisioned: 50% utilisation. Owning capacity for the peak leaves half of it idle in this profile.",
    },
  ],

  recap: [
    "Cloud computing = on-demand, metered, pooled, elastic resources accessed over the network.",
    "IaaS (EC2) → PaaS (Beanstalk, RDS, Lambda) → SaaS: the provider manages more layers as you move up.",
    "Public, private and hybrid describe who owns the hardware; hybrid links them with Direct Connect or VPN.",
    "AWS secures the cloud; you secure what you put in it. Data, identities and access configuration are always yours.",
    "The cloud saves money when demand varies or managed services replace engineering work; steady 24/7 load needs commitments to be cost-effective.",
  ],

  flashcards: [
    { id: "fc-iaas", kind: "definition", front: "IaaS vs PaaS vs SaaS in one line each", back: "IaaS: you manage OS and up (EC2). PaaS: you manage code and data (Beanstalk, RDS, Lambda). SaaS: you manage users and data only." },
    { id: "fc-srm", kind: "concept", front: "Shared responsibility model in one sentence", back: "AWS is responsible for security **of** the cloud (hardware, facilities, hypervisor); the customer is responsible for security **in** the cloud (data, IAM, OS on EC2, network rules)." },
    { id: "fc-hybrid", kind: "definition", front: "What is hybrid cloud?", back: "On-premises or private cloud infrastructure connected to a public cloud (e.g. via Direct Connect or Site-to-Site VPN), with workloads spanning both." },
    { id: "fc-capex", kind: "interview", front: "CapEx vs OpEx?", back: "CapEx: upfront purchase depreciated over years (servers). OpEx: recurring usage-based spend (hourly instances). The cloud shifts infrastructure from CapEx to OpEx." },
    { id: "fc-bucket", kind: "mistake", front: "A public S3 bucket leaks data. Whose fault under the model?", back: "The customer's: access configuration is security *in* the cloud." },
  ],

  references: [
    { label: "AWS: What is cloud computing?", url: "https://aws.amazon.com/what-is-cloud-computing/" },
    { label: "AWS: Types of cloud computing", url: "https://docs.aws.amazon.com/whitepapers/latest/aws-overview/types-of-cloud-computing.html" },
    { label: "AWS Shared Responsibility Model", url: "https://aws.amazon.com/compliance/shared-responsibility-model/" },
    { label: "NIST SP 800-145: Definition of Cloud Computing", url: "https://csrc.nist.gov/pubs/sp/800/145/final" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Regions, AZs, scalability, elasticity and high availability      */
/* -------------------------------------------------------------------------- */

const globalInfrastructure: Lesson = {
  slug: "global-infrastructure-and-availability",
  title: "Regions, Availability Zones, Scalability, Elasticity and High Availability",
  level: "beginner",
  minutes: 35,
  summary: "Learn how AWS's global infrastructure is organised and how regions and AZs, scaling and redundancy combine into highly available systems, with the maths to prove it.",
  objectives: [
    "Describe Regions, Availability Zones, edge locations and Local Zones",
    "Choose a Region using compliance, latency, service availability and price",
    "Distinguish vertical from horizontal scaling and scalability from elasticity",
    "Convert availability percentages to downtime and compute serial and parallel availability",
    "Explain why deploying across multiple AZs is the default for production",
  ],
  keyConcepts: ["Region", "Availability Zone", "AZ ID vs AZ name", "Edge location", "Vertical vs horizontal scaling", "Elasticity", "High availability", "Nines of availability"],

  what: `AWS infrastructure is organised in layers:

- A **Region** is a separate geographic area (for example \`eu-west-1\` in Ireland, \`us-east-1\` in N. Virginia). Regions are isolated from each other; data does not leave a Region unless you move it.
- Each Region contains multiple **Availability Zones (AZs)**, typically three or more. An AZ is one or more discrete data centres with independent power, cooling and networking, physically separated from other AZs (AWS states up to about 100 km apart) but linked by low-latency private fibre.
- **Edge locations** (hundreds of them) run CloudFront and Route 53 close to users; **Local Zones** and **Wavelength Zones** extend selected services into cities and 5G networks.

On top of this, three properties describe how a system copes with load and failure: **scalability** (it *can* grow to handle more load), **elasticity** (it grows and shrinks *automatically* with demand) and **high availability** (it keeps serving when components fail).`,

  why: `Hardware fails constantly at cloud scale: disks die, racks lose power, and occasionally a whole data centre has a problem. Traffic is also unpredictable: a marketing email can multiply load by ten in minutes.

Regions and AZs give you **fault isolation boundaries** to design around:

- Spread an application across **AZs** and a single data-centre failure no longer takes you down.
- Pick the **Region** close to your users for latency, and in the right jurisdiction for data-residency laws such as GDPR.
- Use **elasticity** so you pay for 4 servers at night and 40 at the evening peak, instead of 40 all the time.

Availability numbers turn this into contracts: "99.9%" allows about 8.8 hours of downtime a year; "99.99%" allows about 53 minutes. Knowing the maths tells you whether an architecture can meet a target before you build it.`,

  how: `### Fault isolation

AZs in a Region are connected by redundant, high-bandwidth, low-latency (single-digit millisecond) links, so synchronous replication between AZs is practical. Regions are connected over the AWS backbone, but latency between them (tens to hundreds of ms) makes cross-Region replication usually **asynchronous**.

Most services are **zonal** (an EC2 instance or EBS volume lives in one AZ), **regional** (S3, DynamoDB, SQS, Lambda replicate across AZs for you) or **global** (IAM, Route 53, CloudFront).

### Availability arithmetic

If components are in **series** (a request needs all of them), multiply availabilities: a 99.9% load balancer in front of a 99.5% instance gives 0.999 × 0.995 ≈ 99.4%.

If components are **redundant in parallel** (any one is enough), the system is down only when *all* are down: 1 − (1 − a)ⁿ. Two independent 99.5% instances in different AZs give 1 − 0.005² = 99.9975%.

Independence is the key assumption, which is exactly what separate AZs provide and what two instances on the same rack do not.

### Scaling

**Vertical scaling** (scale up) moves to a bigger instance: simple, but bounded by the largest size and usually needs a restart. **Horizontal scaling** (scale out) adds more instances behind a load balancer: practically unbounded and improves availability, but requires a **stateless** application (sessions in ElastiCache or DynamoDB, files in S3). **Auto Scaling** makes horizontal scaling elastic.`,

  subtopics: [
    {
      title: "Regions and how to choose one",
      body: `Four factors drive Region choice, roughly in this order:

1. **Compliance and data residency:** some data legally must stay in a country or the EU.
2. **Latency:** place workloads near users; round-trip time grows with distance (~10 ms per 1,000 km of fibre, round trip).
3. **Service and feature availability:** new services and instance types usually launch in large Regions such as \`us-east-1\` first.
4. **Price:** the same instance can cost 10–30% more in some Regions (e.g. São Paulo vs N. Virginia).

Region codes follow the pattern \`area-subarea-number\`: \`us-east-1\`, \`eu-central-1\`, \`ap-south-1\`.`,
    },
    {
      title: "Availability Zones, AZ names and AZ IDs",
      body: `An AZ name like \`us-east-1a\` is **mapped randomly per account**, so your \`us-east-1a\` may be a different physical AZ than another account's \`us-east-1a\`. This spreads load evenly across AZs. To coordinate across accounts (for example when sharing subnets), use the **AZ ID** such as \`use1-az1\`, which is consistent everywhere.

Subnets, EC2 instances, EBS volumes and NAT gateways are AZ-scoped resources. Losing an AZ loses those resources, which is why production designs place at least one copy of each tier in **two or more AZs** (three is common, so losing one AZ still leaves two).`,
      code: {
        language: "bash",
        code: `aws ec2 describe-availability-zones --region eu-west-1 \\
  --query "AvailabilityZones[].[ZoneName,ZoneId,State]" --output text
# eu-west-1a  euw1-az3  available
# eu-west-1b  euw1-az1  available
# eu-west-1c  euw1-az2  available`,
      },
    },
    {
      title: "Scalability vs elasticity",
      body: `- **Scalability** is a design property: *can* the system handle more load by adding resources? A stateless web tier behind a load balancer is scalable; a single database server with no read replicas has a scalability ceiling.
- **Elasticity** is automation of scalability over time: resources are added when load rises and **removed when it falls**, so cost follows demand. EC2 Auto Scaling, Lambda (scales per request) and DynamoDB on-demand mode are elastic.

A system can be scalable without being elastic (an operator manually adds servers before Black Friday), but it cannot be elastic without being scalable.`,
    },
    {
      title: "High availability and fault tolerance",
      body: `**High availability (HA)** means minimising downtime, typically by running redundant copies and failing over quickly (e.g. RDS Multi-AZ fails over in about one to two minutes). **Fault tolerance** is stronger: the system continues with *no* interruption when a component fails (e.g. S3 storing data redundantly across AZs, or an Auto Scaling group with enough spare capacity in the remaining AZs).

| Availability | Downtime per year | Downtime per 30-day month |
|---|---|---|
| 99% | 3.65 days | 7.2 hours |
| 99.9% | 8.76 hours | 43.2 minutes |
| 99.95% | 4.38 hours | 21.6 minutes |
| 99.99% | 52.6 minutes | 4.3 minutes |
| 99.999% | 5.3 minutes | 26 seconds |

Each extra nine typically costs significantly more in redundancy and engineering. The Architecture module goes deeper into Multi-AZ design and disaster recovery.`,
    },
  ],

  syntax: {
    body: "Every AWS API call targets a Region (global services excepted). The Region is chosen by profile, environment variable or flag; resources such as subnets are placed in a specific AZ:",
    code: {
      language: "bash",
      code: `export AWS_REGION=eu-west-1          # default Region for CLI and SDKs
aws ec2 describe-regions --query "Regions[].RegionName" --output text

# Zonal resource: a subnet is pinned to one AZ
aws ec2 create-subnet --vpc-id vpc-0abc123 \\
  --cidr-block 10.0.1.0/24 --availability-zone eu-west-1a

# Regional resource: S3 replicates across AZs automatically
aws s3api create-bucket --bucket my-unique-bucket-name \\
  --create-bucket-configuration LocationConstraint=eu-west-1`,
    },
  },

  examples: [
    {
      id: "nines-to-downtime",
      title: "Converting nines into allowed downtime",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const MINUTES_PER_YEAR = 365 * 24 * 60; // 525,600

function downtimeMinutes(availabilityPercent) {
  return MINUTES_PER_YEAR * (1 - availabilityPercent / 100);
}

for (const a of [99, 99.9, 99.95, 99.99, 99.999]) {
  const minutes = downtimeMinutes(a);
  const label = minutes >= 120 ? (minutes / 60).toFixed(2) + " hours" : minutes.toFixed(1) + " minutes";
  console.log(String(a).padEnd(7) + "% ->", label, "per year");
}`,
      expectedOutput: `99     % -> 87.60 hours per year
99.9   % -> 8.76 hours per year
99.95  % -> 4.38 hours per year
99.99  % -> 52.6 minutes per year
99.999 % -> 5.3 minutes per year`,
      explanation: "Downtime budget = total time × (1 − availability). Going from three nines to four nines cuts the yearly budget from almost 9 hours to under an hour, which is why higher SLOs require automated failover rather than a human being paged.",
    },
    {
      id: "serial-parallel",
      title: "Serial vs parallel availability",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A request must pass through every tier (series).
// Within a tier, any healthy copy can serve it (parallel).
function tierAvailability(single, copies) {
  return 1 - Math.pow(1 - single, copies);
}

function systemAvailability(tiers) {
  return tiers.reduce((total, t) => total * tierAvailability(t.availability, t.copies), 1);
}

const pct = (x) => (x * 100).toFixed(4) + "%";

const singleAz = [
  { name: "load balancer", availability: 0.9999, copies: 1 },
  { name: "app instance", availability: 0.995, copies: 1 },
  { name: "database", availability: 0.995, copies: 1 },
];
const multiAz = [
  { name: "load balancer", availability: 0.9999, copies: 1 },
  { name: "app instance", availability: 0.995, copies: 2 },
  { name: "database", availability: 0.995, copies: 2 },
];

console.log("Single AZ:", pct(systemAvailability(singleAz)));
console.log("Two AZs:  ", pct(systemAvailability(multiAz)));`,
      expectedOutput: `Single AZ: 98.9926%
Two AZs:   99.9850%`,
      explanation: "In series, every tier's unavailability adds up, so one fragile tier dominates. Duplicating the app and database tiers across two independent AZs moves the system from roughly 88 hours of downtime a year to roughly 1.3 hours. Real failover is not instantaneous, so the true number is a bit lower; the Architecture module adds failover time to this model.",
    },
    {
      id: "elastic-vs-fixed",
      title: "Elasticity: fixed fleet vs auto-scaled fleet",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Requests per second per hour; each instance handles 100 rps.
const rps = [120, 90, 80, 80, 100, 150, 300, 600, 900, 950, 900, 850,
             800, 850, 900, 950, 1100, 1400, 1600, 1500, 1100, 700, 400, 200];
const perInstance = 100;
const needed = rps.map((r) => Math.ceil(r / perInstance));

function evaluate(name, capacityForHour) {
  let instanceHours = 0, droppedHours = 0;
  needed.forEach((n, hour) => {
    const capacity = capacityForHour(hour, n);
    instanceHours += capacity;
    if (capacity < n) droppedHours++;
  });
  console.log(name.padEnd(22), "instance-hours:", instanceHours, " hours under capacity:", droppedHours);
}

evaluate("fixed at average (8)", () => 8);
evaluate("fixed at peak (16)", () => 16);
evaluate("elastic (+1 headroom)", (hour, n) => n + 1);`,
      expectedOutput: `fixed at average (8)   instance-hours: 192  hours under capacity: 12
fixed at peak (16)     instance-hours: 384  hours under capacity: 0
elastic (+1 headroom)  instance-hours: 194  hours under capacity: 0`,
      explanation: "Sizing for the average saves money but falls short for 12 hours a day. Sizing for the peak never fails but costs 384 instance-hours. Elastic capacity that tracks demand (plus one instance of headroom for scaling lag) meets demand at about half (51%) of the peak-sized cost. This is the core economic argument for elasticity.",
    },
    {
      id: "region-chooser",
      title: "Real-world: scoring candidate Regions",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Hard constraints filter; soft factors are scored. Numbers are illustrative.
const candidates = [
  { region: "us-east-1",    inEU: false, latencyMs: 85, hasBedrock: true,  priceIndex: 1.00 },
  { region: "eu-west-1",    inEU: true,  latencyMs: 25, hasBedrock: true,  priceIndex: 1.05 },
  { region: "eu-central-1", inEU: true,  latencyMs: 15, hasBedrock: true,  priceIndex: 1.12 },
  { region: "eu-south-2",   inEU: true,  latencyMs: 35, hasBedrock: false, priceIndex: 1.08 },
];

function chooseRegion(list, needs) {
  return list
    .filter((c) => (!needs.euOnly || c.inEU) && (!needs.bedrock || c.hasBedrock))
    .map((c) => ({ region: c.region, score: Math.round(100 - c.latencyMs - (c.priceIndex - 1) * 200) }))
    .sort((a, b) => b.score - a.score);
}

console.log(chooseRegion(candidates, { euOnly: true, bedrock: true }));`,
      expectedOutput: `[ { region: 'eu-west-1', score: 65 }, { region: 'eu-central-1', score: 61 } ]`,
      explanation: "Compliance and required services are **filters**, not weights: no latency gain justifies breaking data-residency rules. Latency and price are trade-offs, scored here with a simple formula. Always check the AWS Regional Services list, because service availability varies by Region.",
    },
  ],

  visualization: {
    id: "aws-architecture",
    caption: "Follow a request from the user through Route 53 and the load balancer into instances spread over several Availability Zones. Disable an AZ and observe that traffic keeps flowing through the remaining ones.",
  },

  internals: `### Inside a Region

- Each AZ is made of one or more data centres with separate utility power feeds, generators, UPS and network connectivity. AZs are placed far enough apart to avoid correlated failures (floods, fires) but close enough for synchronous replication.
- Inter-AZ traffic travels over AWS-owned, encrypted fibre. It is fast but **not free**: data transfer between AZs is typically billed at about $0.01/GB in each direction, which matters for chatty, cross-AZ architectures.
- **Regional services** like S3 and DynamoDB are themselves built from cells spread across AZs. When you write to DynamoDB, the write is acknowledged after it is durable in at least two of three AZ replicas.

### Static stability

AWS designs its own services to be **statically stable**: during an AZ failure, the remaining AZs already have enough capacity and do not need control-plane actions (launching instances) to recover. You can apply the same idea: if you need 6 instances to serve peak load and run in 3 AZs, run 3 per AZ (9 total), so losing one AZ still leaves 6.

> [!NOTE]
> SLAs (service level agreements) are contractual credits, not guarantees of uptime. Design for your own SLO using redundancy, not by reading the SLA percentage of a single resource.`,

  mistakes: [
    {
      title: "Running production in a single AZ",
      explanation: "A single AZ is a single failure domain. An AZ-wide issue (power, networking) takes down every instance and the database together. Spread each tier across at least two AZs.",
      wrong: { language: "yaml", code: `# Auto Scaling group pinned to one subnet (one AZ)\nVPCZoneIdentifier:\n  - subnet-aaa111   # eu-west-1a only` },
      right: { language: "yaml", code: `# Spread across three AZs\nVPCZoneIdentifier:\n  - subnet-aaa111   # eu-west-1a\n  - subnet-bbb222   # eu-west-1b\n  - subnet-ccc333   # eu-west-1c` },
    },
    {
      title: "Assuming AZ names match across accounts",
      explanation: "`us-east-1a` in account A is not necessarily the same physical AZ as `us-east-1a` in account B. Use AZ IDs (`use1-az1`) when coordinating placement across accounts, for example with shared VPC subnets or AWS PrivateLink.",
    },
    {
      title: "Scaling vertically until you hit the wall",
      explanation: "Moving to ever-larger instances is easy until the largest size is not enough, and every resize means downtime. Design web and worker tiers to be stateless so they can scale horizontally behind a load balancer.",
    },
  ],

  bestPractices: [
    "Choose Regions by compliance first, then latency, service availability and price.",
    "Run every production tier in at least two AZs (three preferred) and size for static stability when one AZ is lost.",
    "Keep application servers stateless (sessions in ElastiCache or DynamoDB, files in S3) so they can scale out and be replaced freely.",
    "Prefer regional managed services (S3, DynamoDB, SQS, Lambda) that handle multi-AZ replication for you.",
    "Express reliability targets as SLOs with a downtime budget, and verify them with availability maths before building.",
  ],

  interview: [
    {
      question: "What is the difference between a Region and an Availability Zone?",
      answer: "A Region is an isolated geographic area containing multiple AZs; it is the unit of data residency and of most API endpoints. An AZ is one or more physically separate data centres with independent power and networking within a Region, connected to other AZs by low-latency links. You deploy across AZs for high availability and across Regions for disaster recovery, latency or compliance.",
      level: "beginner",
    },
    {
      question: "Two instances each with 99.5% availability run in different AZs behind a 99.99% load balancer. What is the system availability?",
      answer: "The instance tier is parallel: 1 − 0.005² = 0.999975. In series with the load balancer: 0.9999 × 0.999975 ≈ 0.999875, about 99.99%. This assumes independent failures (different AZs) and instant failover; health-check detection time lowers it slightly in practice.",
      level: "intermediate",
    },
    {
      question: "What is static stability and how would you apply it to an Auto Scaling group?",
      answer: "Static stability means the system keeps working during a failure without needing to make changes, such as launching new capacity through a control plane that may itself be impaired. For an ASG across 3 AZs that needs N instances at peak, provision about 1.5N so that losing any one AZ leaves N healthy instances already running.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "system-availability",
      title: "Compute end-to-end availability",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `systemAvailability(tiers)` where each tier is `{ availability, copies }` (availability as a fraction, e.g. `0.995`). Tiers are in series; copies inside a tier are independent and in parallel. Return the result as a **percentage rounded to 3 decimal places** (a number). An empty list means `100`.",
      requirements: ["Parallel copies: 1 - (1 - a)^n", "Series tiers: multiply", "Return a number rounded to 3 decimals"],
      input: "systemAvailability([{ availability: 0.99, copies: 2 }])",
      expectedOutput: "99.99",
      starter: `function systemAvailability(tiers) {
  // Multiply the availability of each tier.
  return 0;
}
`,
      hints: [
        "Compute each tier with `1 - Math.pow(1 - a, copies)`.",
        "Start a `reduce` at 1 and multiply.",
        "Round with `Math.round(value * 100 * 1000) / 1000`.",
      ],
      tests: [
        { description: "one tier, two copies", call: "systemAvailability([{ availability: 0.99, copies: 2 }])", expected: 99.99 },
        { description: "two single tiers in series", call: "systemAvailability([{ availability: 0.99, copies: 1 }, { availability: 0.99, copies: 1 }])", expected: 98.01 },
        { description: "LB + two-AZ app + two-AZ DB", call: "systemAvailability([{ availability: 0.9999, copies: 1 }, { availability: 0.995, copies: 2 }, { availability: 0.995, copies: 2 }])", expected: 99.985 },
        { description: "empty system", call: "systemAvailability([])", expected: 100, hidden: true },
      ],
      solution: `function systemAvailability(tiers) {
  const total = tiers.reduce((acc, t) => acc * (1 - Math.pow(1 - t.availability, t.copies)), 1);
  return Math.round(total * 100 * 1000) / 1000;
}`,
      explanation: "A tier fails only when all its copies fail (probability (1 − a)ⁿ), so its availability is the complement. A request needs every tier, so tier availabilities multiply. The empty product is 1, i.e. 100%.",
    },
    {
      kind: "code",
      id: "static-stability",
      title: "Instances per AZ for static stability",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `instancesPerAz(required, azCount)` returning how many instances to run **in each AZ** so that, if any single AZ fails, the remaining AZs still have at least `required` instances. Return `null` if `azCount < 2` (impossible to survive an AZ loss).",
      requirements: ["Survive the loss of exactly one AZ", "Spread evenly: same count in every AZ", "Return null when fewer than 2 AZs"],
      input: "instancesPerAz(6, 3)",
      expectedOutput: "3",
      starter: `function instancesPerAz(required, azCount) {
  return Math.ceil(required / azCount);
}
`,
      hints: [
        "After one AZ fails, `azCount - 1` AZs remain.",
        "Each remaining AZ must hold `required / (azCount - 1)` instances, rounded up.",
      ],
      tests: [
        { description: "6 needed across 3 AZs", call: "instancesPerAz(6, 3)", expected: 3 },
        { description: "4 needed across 2 AZs", call: "instancesPerAz(4, 2)", expected: 4 },
        { description: "10 needed across 3 AZs rounds up", call: "instancesPerAz(10, 3)", expected: 5 },
        { description: "single AZ cannot survive", call: "instancesPerAz(4, 1)", expected: null, hidden: true },
      ],
      solution: `function instancesPerAz(required, azCount) {
  if (azCount < 2) return null;
  return Math.ceil(required / (azCount - 1));
}`,
      explanation: "The starter divides by all AZs, which leaves too little capacity after a failure. Dividing by `azCount - 1` sizes for the surviving AZs. With 2 AZs you need 200% of required capacity; with 3 AZs 150%; with more AZs the overhead shrinks, which is one reason three AZs is the common choice.",
    },
    {
      kind: "self-check",
      id: "region-decision",
      title: "Write a Region decision record",
      difficulty: "easy",
      language: "text",
      prompt: "A German health-tech startup serves patients in Germany and Austria and must keep personal data in the EU. It needs Amazon Bedrock and wants the lowest latency. Write a short decision record choosing a primary Region and a number of AZs, with reasons.",
      requirements: ["Name a primary Region", "Justify with compliance, latency, services and cost", "State the AZ strategy"],
      hints: ["Which Region is physically in Germany?", "Check the Regional Services list for the services you need."],
      checklist: [
        "Chooses an EU Region, most likely eu-central-1 (Frankfurt), for residency and latency",
        "Mentions verifying that required services (e.g. Bedrock models) are available in that Region",
        "Notes that price is slightly higher than us-east-1 but compliance outweighs it",
        "Plans to deploy across at least two, preferably three, AZs",
      ],
      solution: "Primary Region: eu-central-1 (Frankfurt). Reasons: personal data stays in the EU (GDPR), lowest latency to Germany and Austria, required services available (verify the Bedrock model list for the Region). Cost is a few percent higher than us-east-1, which is acceptable. Deploy each tier across three AZs; consider eu-west-1 as a DR Region inside the EU.",
      explanation: "Hard constraints (residency) come first, then latency and service availability. Cost is a tie-breaker. A DR Region must satisfy the same residency rules.",
    },
  ],

  quiz: [
    {
      id: "q-az-definition",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is an Availability Zone?",
      options: ["A single server rack", "One or more discrete data centres with independent power and networking within a Region", "A country where AWS operates", "A CloudFront cache location"],
      answer: 1,
      explanation: "AZs are isolated fault domains inside a Region. Edge locations (CloudFront) are a different, much more numerous kind of site.",
    },
    {
      id: "q-parallel-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const a = 0.99;\nconsole.log((1 - Math.pow(1 - a, 3)).toFixed(6));` },
      options: ["0.970299", "0.999999", "0.990000", "0.999900"],
      answer: 1,
      optionNotes: ["That is 0.99³, the formula for three components in series.", null, "That ignores redundancy.", "That is two copies, not three."],
      explanation: "Three independent copies in parallel: 1 − 0.01³ = 1 − 0.000001 = 0.999999.",
    },
    {
      id: "q-elasticity",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A system that an operator manually scales up before every sale event is elastic.",
      answer: false,
      explanation: "It is scalable, but elasticity means resources are added **and removed** automatically as demand changes.",
    },
    {
      id: "q-az-id",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "Two accounts want to place resources in the same physical AZ to avoid cross-AZ data charges. What should they compare?",
      options: ["AZ names such as us-east-1a", "AZ IDs such as use1-az2", "Region codes", "VPC IDs"],
      answer: 1,
      optionNotes: ["AZ names are mapped differently per account.", null, "Both are in the same Region already.", "VPCs do not identify physical locations."],
      explanation: "AZ IDs are consistent across accounts, while AZ names are shuffled per account to balance load.",
    },
    {
      id: "q-region-factors",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which factors are legitimate reasons to choose one Region over another? (Select all that apply)",
      options: ["Data residency laws", "Latency to users", "Availability of a specific service", "Price differences", "Region with the most AZ letters in its name"],
      answers: [0, 1, 2, 3],
      explanation: "Compliance, latency, service availability and price are the standard criteria. AZ naming has no bearing on quality.",
    },
    {
      id: "q-downtime",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Roughly how many minutes of downtime per year does 99.99% availability allow? (Answer as a whole number)",
      accepted: ["53", "52", "52.6", "52.56"],
      explanation: "525,600 minutes × 0.0001 = 52.56 minutes, often quoted as about 53 minutes.",
    },
  ],

  recap: [
    "Regions are isolated geographic areas; AZs are independent data centre groups inside a Region with low-latency links between them.",
    "Choose a Region by compliance, latency, service availability, then price.",
    "Zonal resources (EC2, EBS, subnets) die with their AZ; regional services (S3, DynamoDB, SQS) replicate across AZs for you.",
    "Series availability multiplies; parallel redundancy is 1 − (1 − a)ⁿ, assuming independent failures.",
    "Scalability = can grow; elasticity = grows and shrinks automatically; horizontal scaling requires stateless servers.",
    "Static stability: pre-provision so the loss of one AZ needs no recovery actions.",
  ],

  flashcards: [
    { id: "fc-region-az", kind: "definition", front: "Region vs Availability Zone", back: "Region: isolated geographic area (e.g. eu-west-1). AZ: one or more physically separate data centres within a Region, with independent power/network." },
    { id: "fc-parallel", kind: "concept", front: "Formula for n redundant copies with availability a", back: "1 − (1 − a)ⁿ, assuming independent failures." },
    { id: "fc-nines", kind: "concept", front: "Downtime allowed by 99.9% and 99.99% per year", back: "99.9% ≈ 8.76 hours; 99.99% ≈ 52.6 minutes." },
    { id: "fc-azid", kind: "mistake", front: "Why not coordinate placement by AZ name across accounts?", back: "AZ names are mapped per account; use AZ IDs (e.g. use1-az1), which are consistent." },
    { id: "fc-elastic", kind: "interview", front: "Scalability vs elasticity", back: "Scalability: the ability to handle more load by adding resources. Elasticity: automatically adding and removing resources to match demand." },
  ],

  references: [
    { label: "AWS Global Infrastructure: Regions and AZs", url: "https://aws.amazon.com/about-aws/global-infrastructure/regions_az/" },
    { label: "AZ IDs for your AWS resources", url: "https://docs.aws.amazon.com/ram/latest/userguide/working-with-az-ids.html" },
    { label: "Reliability Pillar: availability", url: "https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/availability.html" },
    { label: "Static stability using Availability Zones", url: "https://aws.amazon.com/builders-library/static-stability-using-availability-zones/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                      */
/* -------------------------------------------------------------------------- */

const cloudFundamentals: Module = {
  slug: "cloud-fundamentals",
  title: "Cloud Fundamentals",
  level: "beginner",
  introduction: `Before touching any AWS service you need the vocabulary and mental models that every later decision depends on: what the cloud actually is, how much of the stack each service model manages, who is responsible for security, how AWS's global infrastructure is laid out, and how scalability, elasticity and availability are measured. Everything here is conceptual or simulated in JavaScript: no AWS account is needed.`,
  objectives: [
    "Explain cloud computing, IaaS/PaaS/SaaS and public/private/hybrid deployment",
    "Apply the shared responsibility model to real services",
    "Describe Regions, Availability Zones and edge locations",
    "Quantify availability and compare fixed and elastic capacity",
  ],
  lessons: [cloudComputingModels, globalInfrastructure],
  quiz: [
    {
      id: "m1-saas",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "In which service model does the customer manage **only** users and data?",
      options: ["IaaS", "PaaS", "SaaS", "On-premises"],
      answer: 2,
      explanation: "SaaS delivers a complete application; the customer configures users, access and their own data.",
    },
    {
      id: "m1-srm-ec2",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An EC2 instance is compromised through an unpatched OpenSSL vulnerability in its Ubuntu image. Who was responsible for patching it?",
      options: ["AWS", "The customer", "Canonical", "Nobody: AMIs are patched automatically"],
      answer: 1,
      explanation: "On EC2 (IaaS) the guest operating system and its packages are the customer's responsibility. Tools like Systems Manager Patch Manager help automate it.",
    },
    {
      id: "m1-multi-az",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Placing two instances in different Availability Zones protects against a single data-centre failure.",
      answer: true,
      explanation: "AZs are separate fault domains, so a failure in one does not affect instances in another.",
    },
    {
      id: "m1-series",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Three components each 99% available are chained in series. Approximately what is the end-to-end availability?",
      options: ["99%", "97%", "99.9999%", "33%"],
      answer: 1,
      explanation: "0.99³ ≈ 0.9703. Chaining components without redundancy lowers availability.",
    },
    {
      id: "m1-elastic-services",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are examples of elasticity? (Select all that apply)",
      options: ["EC2 Auto Scaling adding instances at peak and removing them at night", "Lambda running more concurrent executions as requests arrive", "Buying a larger server every year", "DynamoDB on-demand capacity adjusting to traffic"],
      answers: [0, 1, 3],
      explanation: "Elasticity is automatic adjustment in both directions. Buying bigger servers yearly is manual vertical scaling.",
    },
  ],
  assignment: {
    title: "Cloud readiness brief for a small e-commerce shop",
    brief: "A small online shop runs on one physical server in an office cupboard and goes down during sales. Write a 1–2 page brief recommending how to move it to AWS, using the concepts from this module, plus a small JavaScript calculation to back up your availability and cost claims.",
    requirements: [
      "Classify each proposed component (web app, database, email, file storage) as IaaS, PaaS or SaaS",
      "List the security tasks the shop will still own under the shared responsibility model",
      "Choose a Region and number of AZs with justification",
      "Include a JavaScript snippet computing current vs proposed availability and fixed vs elastic instance-hours",
    ],
    acceptanceCriteria: [
      "The brief names a Region using compliance, latency, service and price criteria",
      "The availability calculation uses the series and parallel formulas correctly",
      "At least four customer-owned responsibilities are listed (e.g. IAM, data encryption, security group rules, application patching)",
    ],
    stretchGoals: ["Add a static-stability capacity plan for losing one AZ during a sale"],
  },
  summary: [
    "Cloud computing provides on-demand, metered, elastic resources; it shifts spending from CapEx to OpEx.",
    "Service models (IaaS, PaaS, SaaS) set where the management boundary sits; deployment models (public, private, hybrid) set who owns the hardware.",
    "Under shared responsibility, AWS secures the cloud and you secure your data, identities and configurations in it.",
    "Regions isolate geography and compliance; AZs isolate failures; multi-AZ redundancy multiplies availability.",
    "Elasticity lets cost follow demand; static stability keeps you running when an AZ fails.",
  ],
};

export default cloudFundamentals;
