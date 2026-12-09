import type { Module } from "@/types/content";
import vpcSubnetsAndRouting from "../lessons/networking/vpc-subnets-and-routing";
import securityGroupsAndNacls from "../lessons/networking/security-groups-and-nacls";
import elasticLoadBalancing from "../lessons/networking/elastic-load-balancing";
import route53AndCloudfront from "../lessons/networking/route53-and-cloudfront";

const networking: Module = {
  slug: "networking",
  title: "Networking: VPC, Security Groups, Load Balancers, Route 53 and CloudFront",
  level: "intermediate",
  introduction: "Every workload from the previous modules runs inside a network. This module builds that network from the inside out: a VPC with public, private and isolated subnets across Availability Zones, route tables with Internet and NAT Gateways, stateful security groups and stateless network ACLs, then the front door: Elastic Load Balancing to spread traffic over healthy targets, Route 53 to resolve and steer users with DNS, and CloudFront to serve content from the edge. Runnable simulations let you compute CIDR blocks, evaluate routes and firewall rules, and reason about cache keys without touching a real account.",
  objectives: [
    "Design a multi-AZ VPC with non-overlapping CIDRs, public/private/isolated subnets and correct routing",
    "Control traffic with security group references and NACL guardrails, and debug blocked connections",
    "Choose and configure ALB, NLB or GWLB with listeners, rules, target groups and health checks",
    "Use Route 53 records, routing policies and health checks for DNS-level traffic management",
    "Put CloudFront in front of S3 and ALB origins with sensible cache policies and Origin Access Control",
  ],
  lessons: [vpcSubnetsAndRouting, securityGroupsAndNacls, elasticLoadBalancing, route53AndCloudfront],
  quiz: [
    {
      id: "m05-request-path",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Put the hops of a typical request for `https://www.example.com/api/orders` in order.",
      options: [
        "Route 53 → CloudFront edge → ALB (public subnets) → ECS task (private subnet) → RDS (isolated subnet)",
        "CloudFront → Route 53 → NAT Gateway → ECS task → RDS",
        "Route 53 → Internet Gateway → RDS → ALB → ECS task",
        "ALB → Route 53 → CloudFront → ECS task → RDS",
      ],
      answer: 0,
      explanation: "DNS resolves first, the edge handles TLS and caching, the ALB in public subnets forwards to private targets, which talk to the database in isolated subnets. NAT Gateways only carry outbound traffic started by private resources.",
    },
    {
      id: "m05-isolated-db",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A database in a subnet whose route table only has the `local` route cannot be reached from the internet even if its security group allows 0.0.0.0/0.",
      answer: true,
      explanation: "Without a route to an Internet Gateway there is no path to or from the internet. Security groups still matter for traffic inside the VPC, so keep them tight anyway.",
    },
    {
      id: "m05-hang",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "After adding a custom NACL to the public subnets, the site behind the ALB times out. Inbound NACL allows TCP 443 from 0.0.0.0/0; outbound allows TCP 443 to 0.0.0.0/0. What is missing?",
      options: ["An outbound rule for ephemeral ports 1024–65535 (replies to clients and health check traffic)", "A security group rule for port 80", "A route to the NAT Gateway", "Cross-zone load balancing"],
      answer: 0,
      explanation: "NACLs are stateless: responses to clients go to their ephemeral ports. The ALB-to-target traffic and its replies must also be allowed in both directions.",
    },
    {
      id: "m05-cost",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which changes reduce networking cost for a busy app in private subnets that reads lots of S3 data and serves images to the internet? (Select all that apply)",
      options: ["Add an S3 gateway VPC endpoint", "Serve images through CloudFront", "Use one NAT Gateway in each AZ instead of one shared", "Give every instance a public IPv4 address to avoid the NAT"],
      answers: [0, 1],
      optionNotes: [null, null, "Improves resilience and avoids cross-AZ charges, but adds hourly NAT costs; it is a reliability choice.", "Public IPv4 addresses are billed hourly and expose instances; not a cost or security win."],
      explanation: "Gateway endpoints remove NAT processing charges for S3, and CloudFront lowers egress cost and origin load.",
    },
    {
      id: "m05-dns-failover",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which combination gives automatic active-passive failover between two Regions?",
      options: ["Route 53 failover records with health checks and short TTLs", "A CloudFront invalidation", "An NLB with cross-zone load balancing", "A NACL deny rule on the primary Region"],
      answer: 0,
      explanation: "Route 53 stops answering with the primary when its health check fails; short TTLs make clients pick up the secondary quickly.",
    },
  ],
  assignment: {
    title: "Network and edge design for a global e-commerce site",
    brief: "Design the network and front door for an online shop running on ECS Fargate with PostgreSQL on RDS in eu-west-1, serving customers in Europe and North America. Produce a written design with tables and a small JavaScript toolkit that validates it.",
    requirements: [
      "VPC CIDR and nine subnets (public/private/isolated × 3 AZs) that do not overlap the office (192.168.0.0/16) or staging (10.21.0.0/16)",
      "Route tables for every tier, NAT Gateway placement and VPC endpoints with justification",
      "Security group chain (CloudFront prefix list → ALB → tasks → RDS) and any NACL guardrails",
      "ALB listeners, rules and target groups including health checks and deregistration delay",
      "Route 53 records and CloudFront behaviors (static vs /api/*) with cache policies and OAC",
      "A JavaScript script that checks no subnets overlap, every private subnet routes to a NAT in its own AZ, and estimates monthly NAT cost for a given traffic volume",
    ],
    acceptanceCriteria: [
      "No CIDR overlaps anywhere, and the validation script prints a pass/fail line per check",
      "Database subnets have no route to the internet and the DB security group only references the task security group",
      "Static assets are cached with a minimal cache key; API paths are not cached",
      "The design survives the loss of any single AZ without manual changes",
    ],
    stretchGoals: [
      "Add a warm-standby Region (eu-central-1) with Route 53 failover records and explain how data is replicated",
      "Add interface endpoints for ECR, CloudWatch Logs and Secrets Manager and compare their cost with NAT processing",
    ],
  },
  summary: [
    "A VPC is a Regional private network; subnets live in one AZ and route tables (longest-prefix match) decide what is public, private or isolated.",
    "Internet Gateways enable two-way internet access, NAT Gateways (one per AZ) outbound-only; gateway endpoints for S3 and DynamoDB are free and cut NAT costs.",
    "Security groups are stateful, allow-only and can reference each other; NACLs are stateless, ordered and support deny.",
    "ALB routes HTTP by host/path to target groups with health checks; NLB handles TCP/UDP, static IPs and PrivateLink.",
    "Route 53 provides alias records, routing policies and health-checked failover; CloudFront caches at the edge with cache policies and OAC-protected S3 origins.",
  ],
};

export default networking;
