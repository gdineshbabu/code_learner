import type { Lesson } from "@/types/content";

const securityGroupsAndNacls: Lesson = {
  slug: "security-groups-and-nacls",
  title: "Security Groups and Network ACLs: Stateful vs Stateless Traffic Filtering",
  level: "intermediate",
  minutes: 35,
  summary: "Filter traffic in a VPC with stateful security groups attached to ENIs and stateless, ordered network ACLs attached to subnets, and debug connectivity with flow logs and Reachability Analyzer.",
  objectives: [
    "Explain stateful (security group) vs stateless (NACL) filtering with a concrete TCP connection",
    "Write security group rules that reference other security groups instead of IP ranges",
    "Evaluate NACL rules in number order and remember ephemeral ports for return traffic",
    "Debug a blocked connection using the route table, SG, NACL and VPC Flow Logs",
  ],
  keyConcepts: ["Security group", "Stateful filtering", "SG referencing", "Network ACL", "Stateless filtering", "Rule numbers", "Ephemeral ports", "VPC Flow Logs", "Reachability Analyzer"],

  what: `A VPC has two built-in firewalls:

- A **security group (SG)** is a **stateful** firewall attached to an elastic network interface (an EC2 instance, RDS instance, load balancer, Lambda ENI, ECS task…). It has only **allow** rules. Return traffic for an allowed connection is automatically permitted.
- A **network ACL (NACL)** is a **stateless** firewall attached to a **subnet**. It has numbered **allow and deny** rules evaluated in ascending order, and it checks inbound and outbound packets independently, so return traffic must be explicitly allowed.`,

  why: `Routing decides *whether a path exists*; firewalls decide *who may use it*. Without them, every resource in a VPC could talk to every other on every port, and any public-facing instance would be one vulnerable service away from compromise.

Security groups implement **least privilege between tiers**: only the load balancer may reach the app on port 8080, only the app may reach the database on 5432. NACLs add a coarse, subnet-wide **guardrail**, for example blocking a known malicious IP range or making sure nothing in a data subnet ever talks to the internet, even if someone opens a security group too widely.`,

  how: `### Security groups

- New SGs deny all inbound traffic and allow all outbound traffic.
- Rules specify protocol, port range and a source/destination: a CIDR, a **prefix list** or **another security group**.
- All rules are evaluated together; if any rule allows the packet, it is allowed. There is no deny rule.
- Connection tracking remembers allowed flows, so responses pass without matching a rule.
- An ENI can have up to 5 SGs (adjustable), and SG changes apply immediately to existing ENIs.

### Network ACLs

- The default NACL allows everything in and out. A **custom** NACL denies everything until you add rules.
- Rules are processed **lowest number first**; the first match decides allow or deny. The final \`*\` rule denies.
- Because NACLs are stateless, a web server subnet that allows inbound TCP 443 must also allow **outbound ephemeral ports** (1024–65535) for the replies, and vice versa for outbound calls.

### Path of a packet

Inbound to an instance: route table → subnet's NACL (inbound) → ENI's security group. The reply leaves through the SG (tracked, allowed) and then the NACL (outbound rules must allow it).`,

  subtopics: [
    {
      title: "Security group referencing",
      body: `Instead of allowing \`10.0.16.0/20\` to reach the database, allow the **app security group**. Any ENI carrying \`sg-app\` is allowed, whatever its IP, so Auto Scaling and container churn never require rule updates, and nothing else in the subnet gets accidental access. This works within a VPC and across peered VPCs or Transit Gateway attachments in the same Region (where supported).`,
      code: {
        language: "text",
        filename: "tiered security groups",
        code: `sg-alb   inbound: TCP 443 from 0.0.0.0/0, ::/0
sg-app   inbound: TCP 8080 from sg-alb
sg-db    inbound: TCP 5432 from sg-app
(all three: default outbound allow-all, or tighten to required destinations)`,
      },
    },
    {
      title: "NACL rule ordering and ephemeral ports",
      body: `Leave gaps between rule numbers (100, 110, 120…) so you can insert rules later. Put specific **deny** rules before broader allows, because the first match wins. Clients choose ephemeral source ports from OS-specific ranges (Linux uses 32768–60999, Windows 49152–65535, NAT Gateways 1024–65535), so outbound replies are usually allowed on 1024–65535.`,
      code: {
        language: "text",
        filename: "public subnet NACL",
        code: `Inbound
  90  TCP 443         198.51.100.0/24  DENY    # blocklisted range
 100  TCP 443         0.0.0.0/0        ALLOW
 110  TCP 1024-65535  0.0.0.0/0        ALLOW   # replies to outbound calls
   *  ALL             0.0.0.0/0        DENY
Outbound
 100  TCP 1024-65535  0.0.0.0/0        ALLOW   # replies to clients
 110  TCP 443         0.0.0.0/0        ALLOW   # outbound HTTPS
   *  ALL             0.0.0.0/0        DENY`,
      },
    },
    {
      title: "Debugging connectivity",
      body: `Work through the layers: (1) DNS resolves to the expected IP; (2) route tables have a path both ways; (3) NACLs allow both directions including ephemeral ports; (4) security groups allow the inbound port from the right source; (5) the process is listening on that port and interface. **VPC Flow Logs** record ACCEPT/REJECT per flow (a REJECT on the inbound packet usually points at SG or NACL; an accepted inbound with rejected outbound reply points at the NACL). **VPC Reachability Analyzer** statically analyses the configuration between two resources and names the blocking component.`,
    },
  ],

  syntax: {
    body: "Creating tiered security groups with the AWS CLI (display-only):",
    code: {
      language: "bash",
      code: `aws ec2 create-security-group --group-name app --description "app tier" --vpc-id vpc-0a12
# { "GroupId": "sg-0app" }

# Allow 8080 only from the load balancer's security group
aws ec2 authorize-security-group-ingress --group-id sg-0app \\
  --ip-permissions 'IpProtocol=tcp,FromPort=8080,ToPort=8080,UserIdGroupPairs=[{GroupId=sg-0alb}]'

# Allow PostgreSQL only from the app tier
aws ec2 authorize-security-group-ingress --group-id sg-0db \\
  --ip-permissions 'IpProtocol=tcp,FromPort=5432,ToPort=5432,UserIdGroupPairs=[{GroupId=sg-0app}]'

# NACL rule: deny a range before the general allow
aws ec2 create-network-acl-entry --network-acl-id acl-0pub --ingress --rule-number 90 \\
  --protocol tcp --port-range From=443,To=443 --cidr-block 198.51.100.0/24 --rule-action deny`,
    },
  },

  examples: [
    {
      id: "nacl-eval",
      title: "Evaluating NACL rules in order",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const inbound = [
  { num: 100, port: [443, 443], cidr: "0.0.0.0/0", action: "ALLOW" },
  { num: 90, port: [443, 443], cidr: "198.51.100.0/24", action: "DENY" },
  { num: 110, port: [1024, 65535], cidr: "0.0.0.0/0", action: "ALLOW" },
];

const toInt = (ip) => ip.split(".").reduce((a, o) => a * 256 + Number(o), 0);
function inCidr(cidr, ip) {
  const [net, bits] = cidr.split("/");
  const size = 2 ** (32 - Number(bits));
  const start = Math.floor(toInt(net) / size) * size;
  return toInt(ip) >= start && toInt(ip) < start + size;
}

function evaluateNacl(rules, { srcIp, port }) {
  const ordered = [...rules].sort((a, b) => a.num - b.num);
  for (const r of ordered) {
    if (port >= r.port[0] && port <= r.port[1] && inCidr(r.cidr, srcIp)) {
      return r.action + " (rule " + r.num + ")";
    }
  }
  return "DENY (rule *)";
}

console.log(evaluateNacl(inbound, { srcIp: "203.0.113.7", port: 443 }));
console.log(evaluateNacl(inbound, { srcIp: "198.51.100.20", port: 443 }));
console.log(evaluateNacl(inbound, { srcIp: "203.0.113.7", port: 22 }));`,
      expectedOutput: `ALLOW (rule 100)
DENY (rule 90)
DENY (rule *)`,
      explanation: "Rules are sorted by number, not by the order they were written. The deny for the blocklisted range must have a lower number than the general allow; otherwise rule 100 would match first and the deny would never be reached.",
    },
    {
      id: "stateful-vs-stateless",
      title: "Why return traffic differs: stateful SG vs stateless NACL",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A security group with connection tracking
class SecurityGroup {
  constructor(inboundPorts) { this.inboundPorts = inboundPorts; this.tracked = new Set(); }
  inbound(pkt) {
    const ok = this.inboundPorts.includes(pkt.dstPort);
    if (ok) this.tracked.add(pkt.srcIp + ":" + pkt.srcPort);
    return ok;
  }
  outboundReply(pkt) { return this.tracked.has(pkt.dstIp + ":" + pkt.dstPort); } // auto-allowed
}

// A stateless NACL: outbound replies must match an explicit rule
function naclOutbound(allowedRange, pkt) {
  return pkt.dstPort >= allowedRange[0] && pkt.dstPort <= allowedRange[1];
}

const request = { srcIp: "203.0.113.7", srcPort: 51544, dstPort: 443 };
const reply = { dstIp: "203.0.113.7", dstPort: 51544 };

const sg = new SecurityGroup([443]);
console.log("SG inbound 443:", sg.inbound(request));
console.log("SG reply allowed (tracked):", sg.outboundReply(reply));
console.log("NACL reply with outbound 443 only:", naclOutbound([443, 443], reply));
console.log("NACL reply with outbound 1024-65535:", naclOutbound([1024, 65535], reply));`,
      expectedOutput: `SG inbound 443: true
SG reply allowed (tracked): true
NACL reply with outbound 443 only: false
NACL reply with outbound 1024-65535: true`,
      explanation: "The reply to an HTTPS request goes back to the client's ephemeral port (51544 here), not to 443. Security groups track the connection and allow it automatically; a NACL that only allows outbound 443 silently drops it, the classic 'connection hangs' symptom.",
    },
    {
      id: "sg-reference",
      title: "Security group references follow the workload, not the IP",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const enis = [
  { id: "eni-alb-1", ip: "10.0.0.10", sgs: ["sg-alb"] },
  { id: "eni-app-1", ip: "10.0.16.5", sgs: ["sg-app"] },
  { id: "eni-app-2", ip: "10.0.33.9", sgs: ["sg-app"] },  // scaled out in another AZ
  { id: "eni-batch", ip: "10.0.16.6", sgs: ["sg-batch"] }, // same subnet as app-1
];

const sgRules = { "sg-db": [{ port: 5432, sourceSg: "sg-app" }] };
const cidrRule = { port: 5432, cidr: "10.0.16.0/20" }; // the alternative

const toInt = (ip) => ip.split(".").reduce((a, o) => a * 256 + Number(o), 0);
const inCidr = (cidr, ip) => {
  const [n, b] = cidr.split("/"); const size = 2 ** (32 - Number(b));
  return toInt(ip) >= toInt(n) && toInt(ip) < toInt(n) + size;
};

for (const eni of enis) {
  const bySg = sgRules["sg-db"].some((r) => r.port === 5432 && eni.sgs.includes(r.sourceSg));
  const byCidr = inCidr(cidrRule.cidr, eni.ip);
  console.log(eni.id.padEnd(10), "sg-ref:", bySg, " cidr:", byCidr);
}`,
      expectedOutput: `eni-alb-1  sg-ref: false  cidr: false
eni-app-1  sg-ref: true  cidr: true
eni-app-2  sg-ref: true  cidr: false
eni-batch  sg-ref: false  cidr: true`,
      explanation: "The CIDR rule gets both cases wrong: it blocks `eni-app-2`, which scaled out into another AZ's subnet, and it admits `eni-batch`, which only happens to share a subnet with the app. The security group reference admits exactly the ENIs carrying `sg-app`, wherever they run.",
    },
  ],

  internals: `### Where filtering happens

Security groups and NACLs are not appliances in the packet path; they are enforced by the **Nitro** hypervisor and network card on the host of each ENI. That is why they add no latency, scale with your instances and cannot be "overloaded".

### Connection tracking

Security groups keep a per-ENI **connection tracking** table. Allowed flows are tracked so that responses bypass rule evaluation. Some flows are *untracked* (for example when both inbound and outbound rules allow \`0.0.0.0/0\` on all ports for TCP/UDP), which matters for very high connection rates because tracked connections count against per-instance allowances. If you remove a rule, existing tracked connections may continue until they idle out (TCP established flows have a default 5-day idle timeout, configurable down to 60 seconds).

### NACL evaluation

NACLs are evaluated at the subnet boundary for traffic entering or leaving the subnet, not for traffic between ENIs in the same subnet. Each NACL supports up to 20 inbound and 20 outbound rules by default (adjustable to 40), which is why they are a poor fit for long allowlists.

> [!TIP]
> AWS Network Firewall and AWS WAF complement these: Network Firewall adds stateful deep-packet inspection and domain filtering at the VPC level, and WAF filters HTTP requests at CloudFront, ALB or API Gateway.`,

  mistakes: [
    {
      title: "Forgetting ephemeral ports in NACLs",
      explanation: "A custom NACL allowing inbound 443 and outbound 443 blocks replies to clients, which arrive on ephemeral ports. Connections hang and time out. Allow outbound TCP 1024–65535 for replies (and inbound ephemeral ports for replies to calls the instances make).",
      wrong: { language: "text", code: `Outbound  100  TCP 443  0.0.0.0/0  ALLOW\n          *    ALL      0.0.0.0/0  DENY` },
      right: { language: "text", code: `Outbound  100  TCP 1024-65535  0.0.0.0/0  ALLOW\n          110  TCP 443         0.0.0.0/0  ALLOW\n          *    ALL             0.0.0.0/0  DENY` },
    },
    {
      title: "Opening SSH or databases to 0.0.0.0/0",
      explanation: "Port 22, 3389, 5432 or 3306 open to the internet are scanned within minutes. Remove the rule; use Systems Manager Session Manager for shell access and security-group references for database access.",
      wrong: { language: "text", code: `sg-db inbound: TCP 5432 from 0.0.0.0/0` },
      right: { language: "text", code: `sg-db inbound: TCP 5432 from sg-app` },
    },
    {
      title: "Trying to deny with a security group",
      explanation: "Security groups have no deny rules: you cannot block one bad IP while allowing everyone else. Use a NACL deny rule with a lower rule number, or AWS WAF for HTTP traffic.",
    },
    {
      title: "Placing a deny NACL rule after a broader allow",
      explanation: "NACL evaluation stops at the first match. A deny numbered 200 after an allow numbered 100 for the same port is never reached.",
    },
  ],

  bestPractices: [
    "Use security groups as the primary control and reference other SGs instead of CIDR ranges between tiers.",
    "Keep NACLs simple (default allow or a few coarse rules) and use them for subnet-wide guardrails and deny lists.",
    "Never expose administrative ports to the internet; use Session Manager or a VPN.",
    "Name and describe every rule, manage rules as code and review them regularly (AWS Config rules and Security Hub flag open ports).",
    "Enable VPC Flow Logs and use Reachability Analyzer before guessing at connectivity problems.",
    "Restrict outbound rules for sensitive tiers (databases rarely need internet egress).",
  ],

  interview: [
    {
      question: "Compare security groups and network ACLs.",
      answer: "Security groups attach to ENIs, are stateful (return traffic allowed automatically), support only allow rules, and evaluate all rules together; they can reference other security groups. NACLs attach to subnets, are stateless (both directions must be allowed, including ephemeral ports), support allow and deny rules evaluated in rule-number order with the first match winning. SGs are the primary, fine-grained control; NACLs are coarse subnet guardrails.",
      level: "beginner",
    },
    {
      question: "A web server's SG allows inbound 443 and the subnet uses a custom NACL allowing inbound 443 and outbound 443. Users report that HTTPS requests hang. Why?",
      answer: "NACLs are stateless. Responses go back to the client's ephemeral source port (for example 51544), and the outbound NACL only allows destination port 443, so reply packets are dropped. Add an outbound rule allowing TCP 1024–65535 to 0.0.0.0/0. Flow logs would show the inbound packets accepted and the outbound replies rejected.",
      level: "intermediate",
    },
    {
      question: "Why reference security groups rather than CIDR blocks between tiers?",
      answer: "SG references allow traffic based on workload identity (membership of the source SG) rather than IP address. They stay correct as instances scale, are replaced or move subnets, and they exclude other workloads that happen to share the subnet. CIDR rules either break when IPs change or over-grant access to everything in the range.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "nacl-evaluator",
      title: "Implement NACL evaluation",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `evaluateNacl(rules, port)` where each rule is `{ num, from, to, action }` (action `\"allow\"` or `\"deny\"`). Rules apply to all source IPs. Evaluate rules in ascending `num` order; the first rule whose port range includes `port` decides. If none matches return `\"deny\"` (the implicit `*` rule).",
      requirements: ["Sort by rule number", "First match wins", "Default deny"],
      input: `evaluateNacl([{ num: 200, from: 22, to: 22, action: "deny" }, { num: 100, from: 0, to: 65535, action: "allow" }], 22)`,
      expectedOutput: `'allow'`,
      starter: `function evaluateNacl(rules, port) {
  // Evaluates in array order and defaults to allow: both wrong
  const hit = rules.find((r) => port >= r.from && port <= r.to);
  return hit ? hit.action : "allow";
}
`,
      hints: [
        "Copy and sort the array by `num` before searching.",
        "Return \"deny\" when no rule matches.",
      ],
      tests: [
        { description: "lower number wins even if listed later", call: `evaluateNacl([{ num: 200, from: 22, to: 22, action: "deny" }, { num: 100, from: 0, to: 65535, action: "allow" }], 22)`, expected: "allow" },
        { description: "deny before allow", call: `evaluateNacl([{ num: 100, from: 0, to: 65535, action: "allow" }, { num: 50, from: 22, to: 22, action: "deny" }], 22)`, expected: "deny" },
        { description: "default deny", call: `evaluateNacl([{ num: 100, from: 443, to: 443, action: "allow" }], 80)`, expected: "deny" },
        { description: "empty rules", call: `evaluateNacl([], 443)`, expected: "deny", hidden: true },
      ],
      solution: `function evaluateNacl(rules, port) {
  const ordered = [...rules].sort((a, b) => a.num - b.num);
  for (const r of ordered) {
    if (port >= r.from && port <= r.to) return r.action;
  }
  return "deny";
}`,
      explanation: "NACLs are an ordered list with first-match semantics and an implicit final deny. Copying before sorting avoids mutating the caller's array.",
    },
    {
      kind: "code",
      id: "sg-allows",
      title: "Does a security group allow this connection?",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `sgAllows(rules, conn)`. Each rule is `{ port, source }` where `source` is either a security group ID (starts with `\"sg-\"`) or `\"0.0.0.0/0\"`. `conn` is `{ port, sourceSgs }` (the SG IDs attached to the source ENI). Return `true` if **any** rule allows it: the port matches and either the source is `\"0.0.0.0/0\"` or `sourceSgs` contains the rule's SG.",
      requirements: ["Any matching rule allows", "Support SG references", "Support 0.0.0.0/0"],
      input: `sgAllows([{ port: 5432, source: "sg-app" }], { port: 5432, sourceSgs: ["sg-app", "sg-common"] })`,
      expectedOutput: "true",
      starter: `function sgAllows(rules, conn) {
  return rules.every((r) => r.port === conn.port);
}
`,
      hints: ["Use `rules.some(...)`.", "For SG sources check `conn.sourceSgs.includes(rule.source)`."],
      tests: [
        { description: "allowed by SG reference", call: `sgAllows([{ port: 5432, source: "sg-app" }], { port: 5432, sourceSgs: ["sg-app", "sg-common"] })`, expected: true },
        { description: "wrong source SG", call: `sgAllows([{ port: 5432, source: "sg-app" }], { port: 5432, sourceSgs: ["sg-batch"] })`, expected: false },
        { description: "public rule", call: `sgAllows([{ port: 443, source: "0.0.0.0/0" }], { port: 443, sourceSgs: [] })`, expected: true },
        { description: "union of rules", call: `sgAllows([{ port: 443, source: "sg-alb" }, { port: 8080, source: "sg-alb" }], { port: 8080, sourceSgs: ["sg-alb"] })`, expected: true, hidden: true },
        { description: "no rules means deny", call: `sgAllows([], { port: 22, sourceSgs: ["sg-admin"] })`, expected: false, hidden: true },
      ],
      solution: `function sgAllows(rules, conn) {
  return rules.some(
    (r) => r.port === conn.port && (r.source === "0.0.0.0/0" || conn.sourceSgs.includes(r.source)),
  );
}`,
      explanation: "Security group rules are a union of allows with an implicit deny. Referencing an SG checks the identity of the sending interface, not its IP address.",
    },
    {
      kind: "self-check",
      id: "debug-connectivity",
      title: "Debug a broken app-to-database connection",
      difficulty: "hard",
      language: "text",
      prompt: "After a deployment, ECS tasks in `private-b` (10.0.32.0/20) cannot reach an RDS PostgreSQL instance in `data-a` (10.0.64.0/24); tasks in `private-a` can. The DB SG allows 5432 from `10.0.16.0/20`. The data subnets use a custom NACL allowing inbound 5432 from 10.0.16.0/20 and outbound 1024–65535 to 10.0.16.0/20. List every cause and the corrected configuration.",
      requirements: ["Identify the SG problem", "Identify both NACL problems", "Propose robust fixes", "Name the tools to confirm the diagnosis"],
      hints: ["Which CIDR does private-b use?", "Stateless rules must cover both directions for each source subnet."],
      checklist: [
        "Notes that the DB SG only allows private-a's CIDR and replaces the CIDR rule with a reference to the ECS tasks' SG",
        "Notes the NACL inbound rule misses 10.0.32.0/20 (and private-c)",
        "Notes the NACL outbound ephemeral rule also misses private-b/c",
        "Fixes NACL using the VPC CIDR or all three private CIDRs for both directions",
        "Mentions VPC Flow Logs (REJECT records) or Reachability Analyzer to confirm",
      ],
      solution: `Causes
1. sg-db allows TCP 5432 only from 10.0.16.0/20 (private-a). Fix: replace with "TCP 5432 from sg-ecs-tasks".
2. NACL inbound allows 5432 only from 10.0.16.0/20. Fix: allow 5432 from 10.0.16.0/20, 10.0.32.0/20, 10.0.48.0/20 (or 10.0.0.0/16).
3. NACL outbound ephemeral replies only go to 10.0.16.0/20. Fix: allow TCP 1024-65535 to the same private CIDRs.

Confirm: VPC Flow Logs on the RDS ENI show REJECT for packets from 10.0.32.x:5432; Reachability Analyzer from the task ENI to the RDS ENI names sg-db / the NACL as the blocking component.`,
      explanation: "IP-based rules silently break when workloads scale into new subnets. Security group references remove the SG problem entirely; NACLs, being stateless and IP-based, must cover both directions for every source range.",
    },
  ],

  quiz: [
    {
      id: "q-stateful",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which statement is true?",
      options: ["Security groups are stateless", "NACLs are stateful", "Security groups are stateful and support only allow rules", "NACLs attach to network interfaces"],
      answer: 2,
      explanation: "SGs are stateful, allow-only and attach to ENIs; NACLs are stateless, support allow and deny, and attach to subnets.",
    },
    {
      id: "q-nacl-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Inbound NACL: rule 100 ALLOW TCP 22 from 0.0.0.0/0; rule 120 DENY TCP 22 from 203.0.113.0/24. What happens to SSH from 203.0.113.5?",
      options: ["Denied by rule 120", "Allowed by rule 100", "Denied by the * rule", "Depends on the security group only"],
      answer: 1,
      explanation: "Rules are evaluated lowest number first; rule 100 matches and allows. The deny needs a lower number.",
    },
    {
      id: "q-sg-deny",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "You can add a security group rule that denies traffic from a specific IP address.",
      answer: false,
      explanation: "Security groups only have allow rules. Use a NACL deny rule or AWS WAF.",
    },
    {
      id: "q-ephemeral",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "A stateless NACL must allow outbound traffic to the client's ____ ports for responses to inbound HTTPS requests. (one word)",
      accepted: ["ephemeral"],
      explanation: "Clients use ephemeral source ports (commonly within 1024–65535) and responses are sent back to them.",
    },
    {
      id: "q-db-access",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "What is the best way to let only the application tier reach an RDS database?",
      options: ["Allow 5432 from the VPC CIDR in the DB security group", "Allow 5432 from the app security group in the DB security group", "Make the DB public and use a strong password", "Use a NACL allow rule for the app's IPs"],
      answer: 1,
      explanation: "An SG reference grants access by workload identity and keeps working as app instances scale.",
    },
  ],

  recap: [
    "Security groups: stateful, allow-only, attached to ENIs, all rules evaluated together, can reference other SGs.",
    "NACLs: stateless, allow and deny, attached to subnets, evaluated in rule-number order, first match wins, implicit deny.",
    "Stateless means return traffic on ephemeral ports must be allowed explicitly.",
    "Chain SG references between tiers (ALB → app → DB) for least privilege that survives scaling.",
    "Debug with route tables, NACLs, SGs, Flow Logs and Reachability Analyzer, in that order.",
  ],

  flashcards: [
    { id: "fc-sg", kind: "definition", front: "Security group", back: "Stateful, allow-only virtual firewall attached to an ENI; responses to allowed traffic are automatically permitted." },
    { id: "fc-nacl", kind: "definition", front: "Network ACL", back: "Stateless subnet-level firewall with numbered allow/deny rules evaluated lowest first; first match wins." },
    { id: "fc-ephemeral", kind: "mistake", front: "Why do HTTPS connections hang behind a custom NACL that allows 443 in and out?", back: "Replies go to the client's ephemeral port; allow outbound TCP 1024–65535." },
    { id: "fc-sgref", kind: "concept", front: "Benefit of referencing a security group as a source", back: "Access follows workload identity, not IPs, so it keeps working through scaling and excludes other workloads in the subnet." },
  ],

  references: [
    { label: "Security groups for your VPC", url: "https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html" },
    { label: "Network ACLs", url: "https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html" },
    { label: "Security group connection tracking", url: "https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/security-group-connection-tracking.html" },
    { label: "VPC Flow Logs", url: "https://docs.aws.amazon.com/vpc/latest/userguide/flow-logs.html" },
    { label: "VPC Reachability Analyzer", url: "https://docs.aws.amazon.com/vpc/latest/reachability/what-is-reachability-analyzer.html" },
  ],
};

export default securityGroupsAndNacls;
