import type { Lesson } from "@/types/content";

const vpcSubnetsAndRouting: Lesson = {
  slug: "vpc-subnets-and-routing",
  title: "Amazon VPC: CIDR Planning, Subnets, Route Tables, Internet Gateway and NAT Gateway",
  level: "intermediate",
  minutes: 45,
  summary: "Build a private network in AWS: choose CIDR ranges, split them into public and private subnets per AZ, and control traffic with route tables, an Internet Gateway, NAT Gateways and VPC endpoints.",
  objectives: [
    "Plan a non-overlapping VPC CIDR and carve it into per-AZ subnets",
    "Explain what makes a subnet public or private (its route table, not a setting)",
    "Trace a packet through a route table using longest-prefix match",
    "Choose between an Internet Gateway, NAT Gateway, egress-only IGW and VPC endpoints",
    "Estimate NAT Gateway cost and reduce it with gateway endpoints",
  ],
  keyConcepts: ["VPC", "CIDR block", "Subnet", "Reserved IPs", "Route table", "Longest-prefix match", "Internet Gateway", "NAT Gateway", "VPC endpoints", "Egress-only IGW"],

  what: `An **Amazon Virtual Private Cloud (VPC)** is your own logically isolated network inside an AWS Region. You give it one or more IPv4 **CIDR blocks** (for example \`10.0.0.0/16\`, 65,536 addresses) and optionally an IPv6 block, then split it into **subnets**. Each subnet lives in exactly **one Availability Zone**.

Traffic leaving a subnet is steered by a **route table**. Routes point at **targets**: \`local\` (the rest of the VPC), an **Internet Gateway** (two-way internet access), a **NAT Gateway** (outbound-only internet for private resources), VPC peering, Transit Gateway, VPN or **VPC endpoints** (private access to AWS services).`,

  why: `Every EC2 instance, RDS database, ECS task, Lambda function attached to a VPC, and load balancer lives in a subnet. The VPC design decides:

- **Security:** databases in subnets with no route to the internet cannot be reached from it, whatever a security group says.
- **Availability:** subnets in at least two AZs let load balancers, Auto Scaling groups and Multi-AZ databases survive an AZ failure.
- **Growth:** a CIDR that is too small, or overlaps your office network or another VPC, is painful to fix later because it blocks peering and VPN routing.
- **Cost:** NAT Gateway processing charges are one of the most common surprise line items on AWS bills.

Getting the network right early is far cheaper than re-addressing a running production system.`,

  how: `### Addressing

A VPC's primary IPv4 CIDR can be between \`/16\` and \`/28\`, usually from RFC 1918 private ranges (\`10.0.0.0/8\`, \`172.16.0.0/12\`, \`192.168.0.0/16\`). Subnet CIDRs are subsets of it and may not overlap. AWS **reserves five addresses in every subnet**: the network address, \`.1\` (VPC router), \`.2\` (DNS resolver), \`.3\` (reserved for future use) and the last address.

### Routing

Every subnet is associated with exactly one route table (the VPC's **main** route table if you do not choose one). Every route table contains the implicit \`local\` route for the VPC CIDR, so all subnets in a VPC can reach each other. When several routes match a destination, the **most specific (longest prefix)** wins.

### Public vs private

There is no "public" checkbox. A subnet is **public** if its route table has \`0.0.0.0/0 → igw-…\`; instances in it also need a public IPv4 or Elastic IP. A **private** subnet routes \`0.0.0.0/0\` to a **NAT Gateway** placed in a public subnet (outbound only) or has no default route at all (an *isolated* subnet, ideal for databases).`,

  subtopics: [
    {
      title: "CIDR planning",
      body: `Plan addresses for the whole organisation, not one VPC: give each VPC (per account, environment and Region) its own non-overlapping range so that peering, Transit Gateway and VPN routing remain possible. **Amazon VPC IP Address Manager (IPAM)** can allocate ranges automatically.

A common layout for a \`/16\` VPC across three AZs: three public \`/24\` subnets for load balancers and NAT Gateways, three larger private \`/20\` subnets for applications (EKS and Lambda consume many IPs), and three isolated \`/24\` subnets for databases. Leave unallocated space for future tiers; you can also add secondary CIDR blocks later.`,
    },
    {
      title: "Route tables and longest-prefix match",
      body: `A route table is an ordered-by-specificity list of destination → target. For a packet to \`10.0.4.9\`, the route \`10.0.0.0/16 → local\` matches; for \`52.95.110.1\` only \`0.0.0.0/0\` matches. If you add a peering route \`10.1.0.0/16 → pcx-…\` and a VPN route \`10.1.5.0/24 → vgw-…\`, traffic to \`10.1.5.7\` takes the VPN because \`/24\` is more specific. Prefix lists let one route cover many CIDRs (for example the managed prefix list for S3).`,
      code: {
        language: "text",
        filename: "private-app-a route table",
        code: `Destination        Target
10.0.0.0/16        local
pl-63a5400a (S3)   vpce-0a1b2c3d (gateway endpoint)
0.0.0.0/0          nat-0abc123 (NAT Gateway in public-a)`,
      },
    },
    {
      title: "Internet Gateway and NAT Gateway",
      body: `An **Internet Gateway (IGW)** is a horizontally scaled, redundant VPC component; one per VPC, no bandwidth limit to manage. It performs 1:1 NAT between an instance's private IP and its public IP.

A **NAT Gateway** lets private resources start outbound connections (package downloads, third-party APIs) while blocking unsolicited inbound connections. It is **zonal**: deploy one per AZ and point each private subnet's route table at the NAT in the **same AZ**, otherwise an AZ failure cuts egress for the others and you pay cross-AZ data charges. It costs an hourly fee plus a per-GB processing fee (about $0.045/hour and $0.045/GB in us-east-1). For IPv6, an **egress-only Internet Gateway** provides the same outbound-only behaviour at no processing cost.`,
    },
    {
      title: "VPC endpoints",
      body: `**Gateway endpoints** (S3 and DynamoDB only) are free route-table targets: traffic to those services stays on the AWS network and skips the NAT Gateway. **Interface endpoints** (AWS PrivateLink) place an ENI with a private IP in your subnets for almost every other service (ECR, Secrets Manager, SQS, STS…); they cost per hour per AZ and per GB but let fully isolated subnets call AWS APIs. Endpoint policies can restrict which buckets or actions are reachable through the endpoint.`,
    },
  ],

  syntax: {
    body: "Creating the core pieces with the AWS CLI (display-only; IDs abbreviated). In practice you would define this in CloudFormation, CDK or Terraform.",
    code: {
      language: "bash",
      code: `aws ec2 create-vpc --cidr-block 10.0.0.0/16 --tag-specifications 'ResourceType=vpc,Tags=[{Key=Name,Value=shop-prod}]'
# { "Vpc": { "VpcId": "vpc-0a12", "CidrBlock": "10.0.0.0/16", "State": "pending" } }

aws ec2 create-subnet --vpc-id vpc-0a12 --cidr-block 10.0.0.0/24 --availability-zone eu-west-1a   # public-a
aws ec2 create-subnet --vpc-id vpc-0a12 --cidr-block 10.0.16.0/20 --availability-zone eu-west-1a  # private-a

aws ec2 create-internet-gateway                              # igw-0b34
aws ec2 attach-internet-gateway --internet-gateway-id igw-0b34 --vpc-id vpc-0a12

aws ec2 create-route-table --vpc-id vpc-0a12                 # rtb-pub
aws ec2 create-route --route-table-id rtb-pub --destination-cidr-block 0.0.0.0/0 --gateway-id igw-0b34
aws ec2 associate-route-table --route-table-id rtb-pub --subnet-id subnet-public-a

aws ec2 allocate-address --domain vpc                        # eipalloc-0c56
aws ec2 create-nat-gateway --subnet-id subnet-public-a --allocation-id eipalloc-0c56   # nat-0d78
aws ec2 create-route --route-table-id rtb-priv-a --destination-cidr-block 0.0.0.0/0 --nat-gateway-id nat-0d78

aws ec2 create-vpc-endpoint --vpc-id vpc-0a12 --service-name com.amazonaws.eu-west-1.s3 \\
  --vpc-endpoint-type Gateway --route-table-ids rtb-priv-a`,
    },
  },

  examples: [
    {
      id: "cidr-math",
      title: "CIDR arithmetic and usable addresses",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function ipToInt(ip) {
  return ip.split(".").reduce((acc, octet) => acc * 256 + Number(octet), 0);
}
function intToIp(n) {
  return [24, 16, 8, 0].map((shift) => Math.floor(n / 2 ** shift) % 256).join(".");
}

function describeCidr(cidr) {
  const [ip, bits] = cidr.split("/");
  const size = 2 ** (32 - Number(bits));
  const start = ipToInt(ip);
  return {
    cidr,
    total: size,
    usableInAws: size - 5, // network, router, DNS, reserved, broadcast
    first: intToIp(start),
    last: intToIp(start + size - 1),
  };
}

console.log(describeCidr("10.0.0.0/16"));
console.log(describeCidr("10.0.16.0/20"));
console.log(describeCidr("10.0.1.0/28"));`,
      expectedOutput: `{ cidr: '10.0.0.0/16', total: 65536, usableInAws: 65531, first: '10.0.0.0', last: '10.0.255.255' }
{ cidr: '10.0.16.0/20', total: 4096, usableInAws: 4091, first: '10.0.16.0', last: '10.0.31.255' }
{ cidr: '10.0.1.0/28', total: 16, usableInAws: 11, first: '10.0.1.0', last: '10.0.1.15' }`,
      explanation: "Each bit removed from the prefix doubles the block. AWS reserves five addresses in every subnet, so a /28 (the smallest allowed) has only 11 usable IPs. Multiplication is used instead of bitwise operators because JavaScript bitwise operations are 32-bit signed.",
    },
    {
      id: "longest-prefix",
      title: "Route table lookup with longest-prefix match",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const ipToInt = (ip) => ip.split(".").reduce((a, o) => a * 256 + Number(o), 0);

function matches(cidr, ip) {
  const [net, bits] = cidr.split("/");
  const size = 2 ** (32 - Number(bits));
  const start = Math.floor(ipToInt(net) / size) * size;
  const addr = ipToInt(ip);
  return addr >= start && addr < start + size;
}

function route(table, ip) {
  const candidates = table.filter((r) => matches(r.dest, ip));
  candidates.sort((a, b) => Number(b.dest.split("/")[1]) - Number(a.dest.split("/")[1]));
  return candidates.length ? candidates[0].target : "blackhole (no route)";
}

const privateRt = [
  { dest: "10.0.0.0/16", target: "local" },
  { dest: "10.1.0.0/16", target: "pcx-peer" },
  { dest: "10.1.5.0/24", target: "vgw-vpn" },
  { dest: "0.0.0.0/0", target: "nat-a" },
];

for (const ip of ["10.0.40.7", "10.1.9.9", "10.1.5.20", "93.184.216.34"]) {
  console.log(ip.padEnd(14), "->", route(privateRt, ip));
}
console.log("isolated:", route([{ dest: "10.0.0.0/16", target: "local" }], "8.8.8.8"));`,
      expectedOutput: `10.0.40.7      -> local
10.1.9.9       -> pcx-peer
10.1.5.20      -> vgw-vpn
93.184.216.34  -> nat-a
isolated: blackhole (no route)`,
      explanation: "The router picks the most specific matching route. An isolated subnet has only the local route, so internet-bound packets have nowhere to go: that, not a security group, is what keeps it off the internet.",
    },
    {
      id: "subnet-plan",
      title: "Carving a VPC into per-AZ subnet tiers",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const ipToInt = (ip) => ip.split(".").reduce((a, o) => a * 256 + Number(o), 0);
const intToIp = (n) => [24, 16, 8, 0].map((s) => Math.floor(n / 2 ** s) % 256).join(".");

// Allocate blocks in order, aligning each to its own size
function planSubnets(vpcCidr, requests) {
  const [base, bits] = vpcCidr.split("/");
  let cursor = ipToInt(base);
  const end = cursor + 2 ** (32 - Number(bits));
  const out = [];
  for (const { name, prefix } of requests) {
    const size = 2 ** (32 - prefix);
    cursor = Math.ceil(cursor / size) * size; // align
    if (cursor + size > end) throw new Error("VPC too small for " + name);
    out.push(name + " " + intToIp(cursor) + "/" + prefix);
    cursor += size;
  }
  return out;
}

const azs = ["a", "b", "c"];
const requests = [
  ...azs.map((az) => ({ name: "public-" + az, prefix: 24 })),
  ...azs.map((az) => ({ name: "private-" + az, prefix: 20 })),
  ...azs.map((az) => ({ name: "data-" + az, prefix: 24 })),
];
planSubnets("10.0.0.0/16", requests).forEach((line) => console.log(line));`,
      expectedOutput: `public-a 10.0.0.0/24
public-b 10.0.1.0/24
public-c 10.0.2.0/24
private-a 10.0.16.0/20
private-b 10.0.32.0/20
private-c 10.0.48.0/20
data-a 10.0.64.0/24
data-b 10.0.65.0/24
data-c 10.0.66.0/24`,
      explanation: "Each CIDR block must start on a multiple of its own size, which is why `private-a` jumps from 10.0.3.0 to 10.0.16.0. Large private subnets leave room for EKS pods and Lambda ENIs; everything above 10.0.67.0 stays free for future tiers.",
    },
    {
      id: "nat-cost",
      title: "Real-world: NAT Gateway cost and the S3 gateway endpoint",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Approximate us-east-1 prices
const NAT_HOURLY = 0.045, NAT_PER_GB = 0.045, HOURS = 730;

function natMonthly({ natCount, gbThroughNat }) {
  const hourly = natCount * NAT_HOURLY * HOURS;
  const processing = gbThroughNat * NAT_PER_GB;
  return Number((hourly + processing).toFixed(2));
}

// 3 AZs, 12 TB/month egress from private subnets; 9 TB of it is S3 traffic
const before = natMonthly({ natCount: 3, gbThroughNat: 12 * 1024 });
const after = natMonthly({ natCount: 3, gbThroughNat: 3 * 1024 }); // S3 via free gateway endpoint
console.log({ before, after, savedPerMonth: Number((before - after).toFixed(2)) });`,
      expectedOutput: `{ before: 651.51, after: 236.79, savedPerMonth: 414.72 }`,
      explanation: "NAT Gateways charge for every GB they process, including traffic to AWS services such as S3 and DynamoDB. Adding a free gateway endpoint routes that traffic around the NAT. Interface endpoints for ECR, CloudWatch Logs and similar services also help when their per-GB price is lower than NAT processing plus the hourly endpoint fees.",
    },
  ],

  visualization: {
    id: "aws-vpc",
    caption: "Follow a request from the internet through the Internet Gateway to a load balancer in a public subnet, then into the application in a private subnet. Toggle the NAT Gateway to see how private instances reach the internet outbound only, and note that the database subnet has no internet route at all.",
  },

  internals: `### The VPC is software-defined

There are no physical switches per customer. AWS's **Hyperplane** and the **Nitro** cards on every host implement the VPC as an overlay network: each packet from an ENI is encapsulated with the VPC ID and routed by the **mapping service**, which knows which physical host currently holds each private IP. This is how two customers can both use \`10.0.0.0/16\` on the same hardware without conflict, and why features like security groups are enforced at the host before a packet reaches the wire.

### The "VPC router"

The \`.1\` address in each subnet is a virtual router implemented in the hypervisor, not a box you can overload. The \`.2\` address is the **Route 53 Resolver** (also reachable at \`169.254.169.253\`), which answers both public DNS and private hosted zones.

### NAT Gateway internals

A NAT Gateway is a managed Hyperplane service in one AZ that scales automatically up to 100 Gbps and supports up to 55,000 simultaneous connections **per destination** (IP, port, protocol) per assigned IP; you can attach additional secondary IPs if you hit that limit. It translates source addresses (SNAT) to its Elastic IP and tracks connections, which is why replies come back but unsolicited inbound traffic cannot.

> [!NOTE]
> Since February 2024, AWS charges for every public IPv4 address (about $0.005/hour), including Elastic IPs and auto-assigned public IPs. This is another reason to keep instances in private subnets behind load balancers.`,

  mistakes: [
    {
      title: "Overlapping CIDR ranges",
      explanation: "Every team creating `10.0.0.0/16` VPCs works until you need to peer them, connect them to a Transit Gateway or a corporate VPN: overlapping ranges cannot be routed. Allocate ranges centrally (IPAM or a spreadsheet) from day one.",
      wrong: { language: "text", code: `prod VPC     10.0.0.0/16\nstaging VPC  10.0.0.0/16   # cannot peer with prod\noffice LAN   10.0.0.0/8    # VPN routes conflict` },
      right: { language: "text", code: `prod VPC     10.20.0.0/16\nstaging VPC  10.21.0.0/16\noffice LAN   192.168.0.0/20` },
    },
    {
      title: "One NAT Gateway for all AZs",
      explanation: "A single NAT Gateway in AZ a is a single point of failure for every private subnet, and traffic from AZs b and c pays inter-AZ data transfer on top of NAT processing. Use one NAT per AZ with per-AZ route tables (accepting the extra hourly cost) for production.",
      wrong: { language: "text", code: `private-a rt: 0.0.0.0/0 -> nat-a\nprivate-b rt: 0.0.0.0/0 -> nat-a\nprivate-c rt: 0.0.0.0/0 -> nat-a` },
      right: { language: "text", code: `private-a rt: 0.0.0.0/0 -> nat-a\nprivate-b rt: 0.0.0.0/0 -> nat-b\nprivate-c rt: 0.0.0.0/0 -> nat-c` },
    },
    {
      title: "Putting databases or app servers in public subnets",
      explanation: "Placing instances in a public subnet with public IPs \"to make SSH easier\" exposes them to constant internet scanning; one permissive security group rule away from a breach. Keep them private and use a load balancer for inbound traffic and Session Manager for administration.",
    },
    {
      title: "Subnets too small for containers and Lambda",
      explanation: "With the VPC CNI, every EKS pod gets a VPC IP, and Lambda and Fargate tasks each use ENIs. A /24 (251 usable IPs) fills up quickly during scale-out, causing launches to fail. Size application subnets generously (/20 or larger).",
    },
  ],

  bestPractices: [
    "Allocate non-overlapping CIDRs per VPC and Region from a central plan (VPC IPAM).",
    "Use at least two, preferably three, AZs with a public, private and isolated subnet in each.",
    "Deploy one NAT Gateway per AZ and keep each private subnet's default route in its own AZ.",
    "Add free gateway endpoints for S3 and DynamoDB in every VPC; add interface endpoints where traffic volume or isolation justifies them.",
    "Keep application and data tiers in private subnets; only load balancers and NAT Gateways belong in public subnets.",
    "Enable VPC Flow Logs to CloudWatch Logs or S3 for troubleshooting and security investigations.",
    "Define networks as code (CloudFormation, CDK or Terraform) rather than clicking in the console.",
  ],

  interview: [
    {
      question: "What makes a subnet public in AWS?",
      answer: "Its route table: a public subnet has a route for `0.0.0.0/0` (and/or `::/0`) whose target is an Internet Gateway. Instances additionally need a public IPv4 address or Elastic IP (or IPv6) to be reachable. There is no subnet-level 'public' flag; the 'auto-assign public IP' setting only affects addressing, not routing.",
      level: "beginner",
    },
    {
      question: "Why should you deploy a NAT Gateway per AZ, and what does it cost you?",
      answer: "A NAT Gateway is zonal. If all private subnets route to one NAT and its AZ fails, every AZ loses outbound internet access, and cross-AZ traffic adds data transfer charges. One per AZ, with per-AZ route tables, keeps each AZ independent (static stability). The cost is the extra hourly charge per NAT Gateway; processing charges are per GB regardless.",
      level: "intermediate",
    },
    {
      question: "A Lambda function in a private subnet times out when calling DynamoDB and Secrets Manager. The subnet has no NAT Gateway. What are your options?",
      answer: "Private subnets without a NAT have no path to public AWS endpoints. Add a gateway VPC endpoint for DynamoDB (free, added to the subnet's route table) and an interface endpoint for Secrets Manager (PrivateLink ENIs with private DNS enabled), or add a NAT Gateway. Endpoints keep traffic on the AWS network and avoid NAT processing charges; also check the endpoint's security group allows HTTPS from the Lambda's security group.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "cidr-contains",
      title: "Does a CIDR contain an IP?",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `cidrContains(cidr, ip)` that returns `true` if the IPv4 address `ip` is inside the block `cidr` (e.g. `\"10.0.16.0/20\"`). Treat `/0` as matching everything.",
      requirements: ["Convert dotted IPs to numbers", "Compute the block size from the prefix length", "Return a boolean"],
      input: `cidrContains("10.0.16.0/20", "10.0.31.255")`,
      expectedOutput: "true",
      starter: `function cidrContains(cidr, ip) {
  // Compares only the first octet: wrong for most prefixes
  return cidr.split(".")[0] === ip.split(".")[0];
}
`,
      hints: [
        "Turn `a.b.c.d` into `((a*256+b)*256+c)*256+d`.",
        "Block size is `2 ** (32 - prefix)`; the IP is inside if `start <= ip < start + size`.",
        "Normalise the start with `Math.floor(net / size) * size` and avoid 32-bit bitwise operators.",
      ],
      tests: [
        { description: "last address of a /20", call: `cidrContains("10.0.16.0/20", "10.0.31.255")`, expected: true },
        { description: "just outside a /20", call: `cidrContains("10.0.16.0/20", "10.0.32.0")`, expected: false },
        { description: "same first octet but outside", call: `cidrContains("10.0.0.0/16", "10.1.0.1")`, expected: false },
        { description: "default route matches everything", call: `cidrContains("0.0.0.0/0", "203.0.113.9")`, expected: true, hidden: true },
        { description: "/32 host route", call: `cidrContains("192.168.1.10/32", "192.168.1.11")`, expected: false, hidden: true },
      ],
      solution: `function cidrContains(cidr, ip) {
  const toInt = (s) => s.split(".").reduce((a, o) => a * 256 + Number(o), 0);
  const [net, bits] = cidr.split("/");
  const size = 2 ** (32 - Number(bits));
  const start = Math.floor(toInt(net) / size) * size;
  const addr = toInt(ip);
  return addr >= start && addr < start + size;
}`,
      explanation: "A CIDR block is a contiguous, size-aligned range of 2^(32-prefix) addresses. Converting to integers turns containment into a simple range check, which is exactly what the VPC router does when evaluating routes.",
    },
    {
      kind: "code",
      id: "route-lookup",
      title: "Implement longest-prefix route selection",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `selectRoute(routes, ip)` where `routes` is an array of `{ dest, target }` (IPv4 CIDRs). Return the `target` of the most specific matching route, or `\"blackhole\"` if none matches.",
      requirements: ["Match routes containing the IP", "Prefer the longest prefix", "Return \"blackhole\" when no route matches"],
      input: `selectRoute([{ dest: "10.0.0.0/16", target: "local" }, { dest: "0.0.0.0/0", target: "igw" }], "10.0.3.4")`,
      expectedOutput: `'local'`,
      starter: `function selectRoute(routes, ip) {
  // Returns the first route in the list: ignores specificity
  return routes.length ? routes[0].target : "blackhole";
}
`,
      hints: [
        "Reuse a `cidrContains` helper to filter matching routes.",
        "Among matches, pick the one with the largest number after the slash.",
      ],
      tests: [
        { description: "local beats default", call: `selectRoute([{ dest: "0.0.0.0/0", target: "igw" }, { dest: "10.0.0.0/16", target: "local" }], "10.0.3.4")`, expected: "local" },
        { description: "internet traffic uses default", call: `selectRoute([{ dest: "10.0.0.0/16", target: "local" }, { dest: "0.0.0.0/0", target: "nat" }], "1.1.1.1")`, expected: "nat" },
        { description: "VPN /24 beats peering /16", call: `selectRoute([{ dest: "10.1.0.0/16", target: "pcx" }, { dest: "10.1.5.0/24", target: "vgw" }, { dest: "10.0.0.0/16", target: "local" }], "10.1.5.9")`, expected: "vgw" },
        { description: "isolated subnet", call: `selectRoute([{ dest: "10.0.0.0/16", target: "local" }], "8.8.8.8")`, expected: "blackhole", hidden: true },
      ],
      solution: `function selectRoute(routes, ip) {
  const toInt = (s) => s.split(".").reduce((a, o) => a * 256 + Number(o), 0);
  const contains = (cidr) => {
    const [net, bits] = cidr.split("/");
    const size = 2 ** (32 - Number(bits));
    const start = Math.floor(toInt(net) / size) * size;
    const addr = toInt(ip);
    return addr >= start && addr < start + size;
  };
  let best = null;
  for (const r of routes) {
    if (!contains(r.dest)) continue;
    const bits = Number(r.dest.split("/")[1]);
    if (!best || bits > best.bits) best = { bits, target: r.target };
  }
  return best ? best.target : "blackhole";
}`,
      explanation: "Route tables are not evaluated in list order: the most specific matching prefix always wins. That lets you add narrow exceptions (a VPN /24, an endpoint prefix list) on top of broad defaults like 0.0.0.0/0.",
    },
    {
      kind: "self-check",
      id: "three-tier-vpc",
      title: "Design a three-tier, three-AZ VPC",
      difficulty: "hard",
      language: "text",
      prompt: "Design the network for a production web shop in `eu-west-1`: a VPC CIDR that does not overlap with the office (`192.168.0.0/16`) or staging (`10.21.0.0/16`), public/private/isolated subnets in three AZs, all route tables, NAT strategy and endpoints. Present it as tables (subnet name, AZ, CIDR, route table entries).",
      requirements: ["Non-overlapping VPC CIDR", "Nine subnets across three AZs", "Route tables per tier and AZ", "NAT and endpoint choices justified"],
      hints: ["Pick something like 10.20.0.0/16.", "Private route tables must be per AZ so each points to its own NAT Gateway."],
      checklist: [
        "VPC CIDR does not overlap 192.168.0.0/16 or 10.21.0.0/16",
        "Each AZ has one public, one private and one isolated subnet; no subnet CIDRs overlap",
        "Public route table: local + 0.0.0.0/0 → IGW, associated with the three public subnets",
        "Three private route tables: local + 0.0.0.0/0 → NAT Gateway in the same AZ",
        "Isolated route table has only the local route (plus gateway endpoints if needed)",
        "S3 and DynamoDB gateway endpoints are associated with private route tables",
      ],
      solution: `VPC: 10.20.0.0/16 (eu-west-1)

| Subnet     | AZ          | CIDR            | Route table |
|------------|-------------|-----------------|-------------|
| public-a   | eu-west-1a  | 10.20.0.0/24    | rt-public   |
| public-b   | eu-west-1b  | 10.20.1.0/24    | rt-public   |
| public-c   | eu-west-1c  | 10.20.2.0/24    | rt-public   |
| private-a  | eu-west-1a  | 10.20.16.0/20   | rt-private-a|
| private-b  | eu-west-1b  | 10.20.32.0/20   | rt-private-b|
| private-c  | eu-west-1c  | 10.20.48.0/20   | rt-private-c|
| data-a     | eu-west-1a  | 10.20.64.0/24   | rt-isolated |
| data-b     | eu-west-1b  | 10.20.65.0/24   | rt-isolated |
| data-c     | eu-west-1c  | 10.20.66.0/24   | rt-isolated |

rt-public:    10.20.0.0/16 local; 0.0.0.0/0 igw-1
rt-private-a: 10.20.0.0/16 local; 0.0.0.0/0 nat-a (in public-a); S3/DynamoDB prefix lists -> gateway endpoints
rt-private-b: same with nat-b; rt-private-c: same with nat-c
rt-isolated:  10.20.0.0/16 local only

ALB and NAT Gateways live in public subnets; ECS tasks in private; RDS subnet group spans data-a/b/c.
Interface endpoints (ECR api/dkr, CloudWatch Logs, Secrets Manager) optional to reduce NAT traffic.`,
      explanation: "Each tier is isolated by routing: only public subnets reach the IGW, private subnets reach the internet only outbound via their own AZ's NAT, and data subnets cannot reach the internet at all. Three AZs give the load balancer and database room to survive a zone failure.",
    },
  ],

  quiz: [
    {
      id: "q-public-subnet",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What makes a subnet a *public* subnet?",
      options: ["It has \"auto-assign public IPv4\" enabled", "Its route table sends 0.0.0.0/0 to an Internet Gateway", "It is in the first AZ of the Region", "Its security group allows 0.0.0.0/0"],
      answer: 1,
      optionNotes: ["That only assigns addresses; without an IGW route the instance is still unreachable.", null, "AZ has nothing to do with it.", "Security groups filter traffic; they do not create routes."],
      explanation: "Public vs private is purely a routing decision: the default route points to an IGW.",
    },
    {
      id: "q-reserved",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "How many IP addresses can you assign to instances in a `/27` subnet?",
      options: ["32", "30", "27", "16"],
      answer: 2,
      explanation: "A /27 has 32 addresses; AWS reserves 5 (network, router, DNS, future use, broadcast), leaving 27.",
    },
    {
      id: "q-lpm",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A route table has `10.0.0.0/16 → local`, `10.2.0.0/16 → pcx-1`, `10.2.8.0/22 → tgw-1` and `0.0.0.0/0 → nat-1`. Where does a packet to `10.2.9.4` go?",
      options: ["local", "pcx-1", "tgw-1", "nat-1"],
      answer: 2,
      explanation: "10.2.8.0/22 covers 10.2.8.0–10.2.11.255 and is more specific than 10.2.0.0/16, so the Transit Gateway route wins.",
    },
    {
      id: "q-nat-inbound",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A NAT Gateway allows hosts on the internet to open new connections to instances in private subnets.",
      answer: false,
      explanation: "NAT Gateways only translate outbound-initiated connections; replies return, but unsolicited inbound connections are not possible.",
    },
    {
      id: "q-endpoints",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which services can be reached through a free **gateway** VPC endpoint? (Select all that apply)",
      options: ["Amazon S3", "Amazon DynamoDB", "AWS Secrets Manager", "Amazon SQS"],
      answers: [0, 1],
      explanation: "Only S3 and DynamoDB have gateway endpoints. Other services use interface endpoints (PrivateLink), which are billed per hour and per GB.",
    },
    {
      id: "q-nat-az",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "All three private subnets route to a single NAT Gateway in AZ a. AZ a has an outage. What happens?",
      options: ["Traffic automatically fails over to the IGW", "Instances in AZs b and c lose outbound internet access", "AWS moves the NAT Gateway to AZ b", "Nothing: NAT Gateways are regional"],
      answer: 1,
      explanation: "NAT Gateways are zonal and do not fail over. Use one per AZ with per-AZ route tables.",
    },
  ],

  recap: [
    "A VPC is a Regional, isolated network with one or more CIDR blocks; subnets live in a single AZ and lose 5 IPs to AWS.",
    "Route tables decide everything: longest-prefix match, an implicit local route, and 0.0.0.0/0 to an IGW makes a subnet public.",
    "Private subnets reach the internet outbound through a NAT Gateway per AZ; isolated subnets have no default route.",
    "Gateway endpoints (S3, DynamoDB) are free and cut NAT costs; interface endpoints provide private access to other services.",
    "Plan non-overlapping CIDRs early so peering, Transit Gateway and VPN connectivity stay possible.",
  ],

  flashcards: [
    { id: "fc-reserved", kind: "definition", front: "Which addresses does AWS reserve in each subnet?", back: "Five: network address, .1 VPC router, .2 DNS, .3 future use, and the last (broadcast) address." },
    { id: "fc-public", kind: "concept", front: "What makes a subnet public?", back: "A route table entry sending 0.0.0.0/0 (or ::/0) to an Internet Gateway." },
    { id: "fc-nat-zonal", kind: "mistake", front: "Why one NAT Gateway per AZ?", back: "NAT Gateways are zonal: a shared one is a single point of failure and adds cross-AZ data charges." },
    { id: "fc-lpm", kind: "concept", front: "How does a VPC route table pick a route?", back: "Longest-prefix match: the most specific matching destination wins, regardless of order." },
    { id: "fc-gw-endpoint", kind: "interview", front: "How do you cut NAT costs for S3 traffic?", back: "Add a free S3 gateway endpoint to the private route tables so S3 traffic bypasses the NAT Gateway." },
  ],

  references: [
    { label: "Amazon VPC User Guide", url: "https://docs.aws.amazon.com/vpc/latest/userguide/what-is-amazon-vpc.html" },
    { label: "Subnet CIDR blocks", url: "https://docs.aws.amazon.com/vpc/latest/userguide/subnet-sizing.html" },
    { label: "Route tables", url: "https://docs.aws.amazon.com/vpc/latest/userguide/VPC_Route_Tables.html" },
    { label: "NAT gateways", url: "https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-gateway.html" },
    { label: "Gateway endpoints", url: "https://docs.aws.amazon.com/vpc/latest/privatelink/gateway-endpoints.html" },
  ],
};

export default vpcSubnetsAndRouting;
