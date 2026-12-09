import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Network models, IP addressing, subnets and NAT                    */
/* -------------------------------------------------------------------------- */

const ipAddressing: Lesson = {
  slug: "network-models-ip-addressing",
  title: "Network Models, IP Addressing, Subnets (CIDR) and NAT",
  level: "beginner",
  minutes: 40,
  summary: "Understand how data is layered and encapsulated (OSI and TCP/IP), how IPv4 addresses, masks and CIDR blocks work, how routing decides where packets go, and how NAT lets private networks reach the internet.",
  objectives: [
    "Map common protocols to OSI and TCP/IP layers and describe encapsulation",
    "Calculate network address, broadcast, usable range and host count for a CIDR block",
    "Explain private address ranges, default gateways and routing decisions",
    "Describe how source NAT and port forwarding rewrite packets",
  ],
  keyConcepts: ["OSI model", "TCP/IP model", "Encapsulation", "IPv4 address", "Subnet mask", "CIDR notation", "Private ranges (RFC 1918)", "Default gateway", "Routing table", "ARP", "NAT", "IPv6"],

  what: `A computer network moves data between hosts in **layers**. Each layer has one job and talks only to the layers directly above and below it. Two models describe these layers: the 7-layer **OSI model** (used for vocabulary, e.g. "a layer 7 load balancer") and the 4-layer **TCP/IP model** (what the internet actually implements).

At the network layer every host has an **IP address**. An IPv4 address is a 32-bit number written as four decimal octets (\`10.0.1.25\`). A **subnet** is a contiguous block of addresses, written in **CIDR notation** (\`10.0.1.0/24\`), where the number after the slash says how many leading bits identify the network. **NAT** rewrites addresses so many private hosts can share one public address.`,

  why: `Networking questions show up constantly in DevOps work:

- Designing a cloud VPC: how many subnets, which CIDR sizes, and making sure they do not overlap with the office VPN or a peered network.
- Writing firewall rules and security groups (\`allow 10.0.0.0/16 on port 5432\`).
- Debugging "it works from my laptop but not from the server": routing, NAT and private vs public addresses.
- Configuring Kubernetes pod and service CIDRs that must not collide with node networks.

Overlapping CIDR ranges are one of the most expensive mistakes to fix later, because renumbering a network means touching every system on it.`,

  how: `When an application sends data, each layer wraps it in its own header (**encapsulation**): the application's bytes become a TCP **segment** (ports), wrapped in an IP **packet** (source/destination IP), wrapped in an Ethernet **frame** (MAC addresses). The receiver unwraps in reverse.

To send a packet, a host compares the destination IP with its **routing table**:

1. AND the destination with each route's mask and pick the **longest matching prefix**.
2. If the destination is on a directly connected subnet, resolve its MAC with **ARP** and deliver directly.
3. Otherwise send the frame to the route's **gateway** (often the default route \`0.0.0.0/0\`), which repeats the process.

Each router decrements the IP **TTL** field and drops the packet at 0, preventing loops. At the edge of a private network, a **NAT** device rewrites the private source address and port to its public address and remembers the mapping so replies can be translated back.`,

  subtopics: [
    {
      title: "OSI vs TCP/IP layers",
      body: `| OSI | TCP/IP | Unit | Examples | Addresses |
|---|---|---|---|---|
| 7 Application, 6 Presentation, 5 Session | Application | message | HTTP, DNS, SSH, TLS (see note) | URLs, hostnames |
| 4 Transport | Transport | segment / datagram | TCP, UDP, QUIC | ports |
| 3 Network | Internet | packet | IPv4, IPv6, ICMP | IP addresses |
| 2 Data link | Link | frame | Ethernet, Wi-Fi, ARP | MAC addresses |
| 1 Physical | Link | bits | copper, fibre, radio | none |

Note: TLS does not fit neatly: it sits between TCP and the application. In practice "layer 4" means TCP/UDP-aware (e.g. an AWS Network Load Balancer) and "layer 7" means HTTP-aware (an Application Load Balancer that can route on paths and headers).`,
    },
    {
      title: "IPv4 addresses, masks and CIDR",
      body: `An address has a **network part** and a **host part**. The prefix length (\`/24\`) or the equivalent **subnet mask** (\`255.255.255.0\`) says where the split is. A \`/n\` block contains \`2^(32 - n)\` addresses.

| CIDR | Mask | Addresses | Usable hosts |
|---|---|---|---|
| /16 | 255.255.0.0 | 65,536 | 65,534 |
| /20 | 255.255.240.0 | 4,096 | 4,094 |
| /24 | 255.255.255.0 | 256 | 254 |
| /26 | 255.255.255.192 | 64 | 62 |
| /28 | 255.255.255.240 | 16 | 14 |
| /32 | 255.255.255.255 | 1 | 1 (a single host) |

In a classic subnet the first address is the **network address** and the last is the **broadcast address**, so usable hosts = size - 2. Cloud providers reserve more: AWS reserves 5 addresses per subnet (network, VPC router, DNS, future use, broadcast), so a /24 gives 251 usable IPs.`,
      code: {
        language: "bash",
        code: `$ ip -4 addr show eth0
2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 9001 qdisc mq state UP
    inet 10.0.1.25/24 brd 10.0.1.255 scope global dynamic eth0
$ ipcalc 10.0.1.25/24        # (Debian package "ipcalc")
Address:   10.0.1.25            00001010.00000000.00000001. 00011001
Netmask:   255.255.255.0 = 24   11111111.11111111.11111111. 00000000
Network:   10.0.1.0/24
HostMin:   10.0.1.1
HostMax:   10.0.1.254
Broadcast: 10.0.1.255
Hosts/Net: 254`,
      },
    },
    {
      title: "Private ranges, special addresses and IPv6",
      body: `**RFC 1918** reserves three ranges for private networks, not routed on the public internet: \`10.0.0.0/8\`, \`172.16.0.0/12\` (172.16.0.0 - 172.31.255.255) and \`192.168.0.0/16\`. Other special ranges: \`127.0.0.0/8\` loopback, \`169.254.0.0/16\` link-local (also the cloud metadata service at \`169.254.169.254\`), \`100.64.0.0/10\` carrier-grade NAT, \`0.0.0.0/0\` "everything" (the default route).

**IPv6** uses 128-bit addresses written in hex groups (\`2001:db8::1\`, where \`::\` compresses zeros). Subnets are normally \`/64\`, there is no broadcast (multicast instead), no ARP (Neighbor Discovery instead), and NAT is rarely needed because addresses are plentiful. Cloud providers increasingly charge for public IPv4 addresses (AWS since 2024), which is pushing IPv6 adoption.`,
    },
    {
      title: "Routing tables and default gateways",
      body: `Every host has a routing table. The kernel picks the **most specific** (longest prefix) route that matches the destination. A typical server has a connected route for its own subnet and a **default route** via the gateway. \`ip route get <ip>\` shows exactly which route and source address would be used, which is the fastest way to debug "wrong interface" problems on multi-homed hosts and VPN clients.`,
      code: {
        language: "bash",
        code: `$ ip route
default via 10.0.1.1 dev eth0 proto dhcp src 10.0.1.25 metric 100
10.0.1.0/24 dev eth0 proto kernel scope link src 10.0.1.25
10.8.0.0/16 via 10.0.1.5 dev eth0          # VPN peer network
$ ip route get 10.8.3.4
10.8.3.4 via 10.0.1.5 dev eth0 src 10.0.1.25 uid 1000
$ traceroute -n 1.1.1.1 | head -3
 1  10.0.1.1  0.412 ms  0.388 ms  0.371 ms
 2  100.65.12.1  1.201 ms  1.180 ms  1.155 ms
 3  52.93.28.144  1.903 ms  1.874 ms  1.850 ms`,
      },
    },
    {
      title: "NAT: SNAT, port forwarding and its consequences",
      body: `**Source NAT** (masquerading, PAT) is what a home router or a cloud **NAT gateway** does: outbound packets from \`10.0.1.25:51514\` leave as \`203.0.113.10:40001\`. The device stores the mapping in a **connection-tracking table** and reverses it for replies. Many private hosts share one public IP, distinguished by port.

**Destination NAT** (port forwarding) maps an inbound \`public:443\` to a private \`10.0.1.25:8443\`; load balancers and Kubernetes Services (via iptables/IPVS rules) do the same thing.

Consequences: hosts behind NAT cannot receive unsolicited inbound connections; the server sees the NAT's IP instead of the client's (hence \`X-Forwarded-For\`); and a NAT gateway has a finite number of ports per destination, so very high connection rates can exhaust them.`,
    },
  ],

  syntax: {
    body: "CIDR arithmetic in one picture, plus the commands to inspect addresses and routes:",
    code: {
      language: "text",
      code: `10.0.1.77/26
address   00001010.00000000.00000001.01 001101
mask      11111111.11111111.11111111.11 000000   (26 ones = 255.255.255.192)
network   address AND mask           = 10.0.1.64
broadcast network OR (NOT mask)      = 10.0.1.127
hosts     2^(32-26) - 2              = 62   (10.0.1.65 - 10.0.1.126)

ip addr | ip route | ip route get IP | ip neigh   (ARP / neighbour table)
ping -c 3 HOST | traceroute HOST | mtr HOST`,
    },
  },

  examples: [
    {
      id: "ip-to-binary",
      title: "Addresses are just 32-bit numbers",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function toInt(ip) {
  return ip.split(".").reduce((acc, octet) => acc * 256 + Number(octet), 0);
}
function toIp(n) {
  return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
}
function maskFor(prefix) {
  return prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
}

const ip = "192.168.1.130";
console.log(toInt(ip));
console.log(ip.split(".").map((o) => Number(o).toString(2).padStart(8, "0")).join("."));
console.log(toIp((toInt(ip) & maskFor(25)) >>> 0));`,
      expectedOutput: `3232235906
11000000.10101000.00000001.10000010
192.168.1.128`,
      explanation: "Converting to an integer turns subnet maths into bitwise operations. In JavaScript bitwise operators work on signed 32-bit integers, so `>>> 0` converts results back to unsigned. With a /25 mask the last octet keeps only its top bit (128), giving network 192.168.1.128.",
    },
    {
      id: "same-subnet",
      title: "Same subnet or via the gateway?",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const toInt = (ip) => ip.split(".").reduce((a, o) => a * 256 + Number(o), 0);
const mask = (p) => (p === 0 ? 0 : (0xffffffff << (32 - p)) >>> 0);

function nextHop(src, prefix, dst, gateway) {
  const m = mask(prefix);
  const local = ((toInt(src) & m) >>> 0) === ((toInt(dst) & m) >>> 0);
  return local ? "deliver directly to " + dst + " (ARP for its MAC)" : "send to gateway " + gateway;
}

console.log(nextHop("10.0.1.25", 24, "10.0.1.200", "10.0.1.1"));
console.log(nextHop("10.0.1.25", 24, "10.0.2.10", "10.0.1.1"));
console.log(nextHop("10.0.1.25", 16, "10.0.2.10", "10.0.1.1"));`,
      expectedOutput: `deliver directly to 10.0.1.200 (ARP for its MAC)
send to gateway 10.0.1.1
deliver directly to 10.0.2.10 (ARP for its MAC)`,
      explanation: "The *same* two addresses are local or remote depending on the prefix length. A wrong mask on a host (e.g. /16 instead of /24) makes it ARP for hosts that are actually behind a router, producing confusing partial connectivity.",
    },
    {
      id: "vpc-plan",
      title: "Planning a VPC address space",
      level: "advanced",
      language: "text",
      code: `VPC 10.20.0.0/16 (65,536 addresses), 3 availability zones

Tier      AZ-a            AZ-b            AZ-c            Size
public    10.20.0.0/24    10.20.1.0/24    10.20.2.0/24    256 each (load balancers, NAT)
private   10.20.16.0/20   10.20.32.0/20   10.20.48.0/20   4,096 each (app nodes, pods)
data      10.20.64.0/24   10.20.65.0/24   10.20.66.0/24   256 each (databases)
(spare)   10.20.128.0/17                                  reserved for growth

Must not overlap: office VPN 10.10.0.0/16, peered VPC 10.30.0.0/16,
Kubernetes service CIDR 172.20.0.0/16`,
      explanation: "Private subnets get large /20 blocks because Kubernetes CNIs that assign VPC IPs to pods (like the AWS VPC CNI) consume addresses quickly. Aligning blocks on bit boundaries (/20s starting at multiples of 16 in the third octet) keeps them non-overlapping and easy to summarise in routes. Leaving half the space unallocated is cheap insurance.",
    },
    {
      id: "nat-debug",
      title: "Real-world: whitelisting traffic that goes through NAT",
      level: "real-world",
      language: "bash",
      code: `# On a private instance (no public IP), what address do partners see?
$ ip -4 -br addr show eth0
eth0             UP             10.20.17.44/20
$ curl -s https://checkip.amazonaws.com
3.121.45.210
# 3.121.45.210 is the NAT gateway's Elastic IP: give THIS to the partner
# for their firewall allow-list. Every private instance in the VPC shares it.`,
      explanation: "Outbound traffic from private subnets is source-NATed, so external services see the NAT gateway's address, not the instance's. If you have several NAT gateways (one per AZ, for resilience) the partner must allow all of their IPs.",
    },
  ],

  internals: `### Longest-prefix match

Routers store routes in a trie (or specialised hardware, TCAM) keyed by prefix bits. For each packet they find the longest prefix that matches the destination. That is why a specific route \`10.8.0.0/16\` beats the default \`0.0.0.0/0\`, and why advertising a more specific prefix is how BGP hijacks work.

### ARP and the link layer

IP addresses are not enough to deliver a frame on Ethernet; you need the next hop's **MAC address**. ARP broadcasts "who has 10.0.1.1?" and caches the reply (\`ip neigh\`). In cloud VPCs there is no real broadcast: the hypervisor answers ARP itself from its mapping database, which is how the provider enforces that you only receive traffic for your own addresses.

### Connection tracking and NAT

Linux NAT is implemented by **netfilter**. The first packet of a flow traverses the NAT rules (\`iptables -t nat\` or nftables); the decision is stored in the **conntrack** table keyed by the 5-tuple, and later packets are translated using that entry without re-evaluating rules. A full conntrack table (\`nf_conntrack: table full, dropping packet\` in dmesg) is a classic cause of mysterious packet loss on busy NAT hosts and Kubernetes nodes.

### MTU and fragmentation

Each link has a maximum transmission unit (1500 bytes on standard Ethernet, often 9001 inside AWS). Tunnels and VPNs add headers and reduce the effective MTU; if ICMP "fragmentation needed" messages are blocked by a firewall, large packets silently vanish while small ones (like the TLS ClientHello) work: the infamous **PMTU black hole**.`,

  mistakes: [
    {
      title: "Overlapping CIDR blocks",
      explanation: "Two networks using `10.0.0.0/16` cannot be peered or connected via VPN without NAT hacks, because routing is ambiguous. Keep an organisation-wide IP address plan (IPAM) and allocate distinct blocks per environment and region.",
    },
    {
      title: "Forgetting reserved addresses when sizing subnets",
      explanation: "A /28 has 16 addresses but only 14 usable on bare metal and 11 on AWS. Autoscaling groups and pods can exhaust small subnets, causing launch failures.",
    },
    {
      title: "Opening 0.0.0.0/0 to fix connectivity",
      explanation: "Allowing all sources on SSH or a database port exposes it to the whole internet within minutes. Allow specific CIDRs (your VPC, a VPN range) or use security-group references.",
      wrong: { language: "text", code: `ingress tcp/5432 from 0.0.0.0/0` },
      right: { language: "text", code: `ingress tcp/5432 from 10.20.16.0/20, 10.20.32.0/20, 10.20.48.0/20   # private app subnets only` },
    },
    {
      title: "Assuming the server sees the client's real IP",
      explanation: "Behind NAT, proxies and load balancers, the TCP peer is the last hop. Use `X-Forwarded-For` or the PROXY protocol, and only trust them from known proxy addresses.",
    },
  ],

  bestPractices: [
    "Maintain a central IP address plan and never reuse CIDR blocks across networks that might ever need to talk to each other.",
    "Size subnets for growth (especially Kubernetes) and align blocks on bit boundaries so routes can be summarised.",
    "Use `ip route get`, `traceroute`/`mtr` and `ip neigh` to locate where connectivity breaks instead of guessing.",
    "Place only load balancers and NAT gateways in public subnets; keep application and data tiers private.",
    "Allow ICMP type 3 (destination unreachable) so path MTU discovery works.",
  ],

  interview: [
    {
      question: "How many usable hosts are in a /27, and what is its mask?",
      answer: "2^(32-27) = 32 addresses, minus network and broadcast = 30 usable hosts. Mask 255.255.255.224 (27 one-bits: the last octet is 11100000 = 224).",
      level: "beginner",
    },
    {
      question: "What happens, step by step, when a host sends a packet to an address on another subnet?",
      answer: "It looks up the routing table, finds no connected route matching the destination and uses the default route's gateway. It resolves the gateway's MAC with ARP (cached afterwards), and sends an Ethernet frame addressed to the gateway's MAC but containing an IP packet addressed to the final destination. The router decrements TTL, consults its own table and forwards; the process repeats hop by hop.",
      level: "intermediate",
    },
    {
      question: "Explain how source NAT allows thousands of private hosts to share one public IP.",
      answer: "The NAT device rewrites each outbound packet's source IP and port to its public IP and a unique port, records the mapping in a connection-tracking table keyed by the 5-tuple, and reverses the translation for replies. Ports distinguish the flows, so the practical limit is roughly 64k concurrent connections per public IP per destination IP and port.",
      level: "intermediate",
    },
    {
      question: "Why does the OSI model have 7 layers while TCP/IP has 4, and which do engineers actually use?",
      answer: "OSI was a reference model designed by ISO before the internet protocols won; TCP/IP describes what was actually built and merges session/presentation into application and physical/data link into link. Engineers use TCP/IP for how things work and OSI numbers as shorthand (L4 vs L7 load balancing, L2 switching).",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "ip-in-cidr",
      title: "Is this IP inside the CIDR block?",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `ipInCidr(ip, cidr)` that returns `true` if the IPv4 address falls within the CIDR block, e.g. `ipInCidr(\"10.0.1.77\", \"10.0.0.0/16\")` → `true`. This is the check every firewall rule and security group performs.",
      requirements: ["Parse dotted-quad addresses into 32-bit numbers", "Build the mask from the prefix length", "Handle /0 (matches everything) and /32 (exact match)"],
      input: "ipInCidr(\"10.0.1.77\", \"10.0.0.0/16\")",
      expectedOutput: "true",
      starter: `function ipInCidr(ip, cidr) {
  const [base, prefix] = cidr.split("/");
  return ip === base;
}
`,
      hints: [
        "Convert each address with `reduce((acc, o) => acc * 256 + Number(o), 0)`.",
        "Mask: `prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0`.",
        "Compare `(ipInt & mask) >>> 0` with `(baseInt & mask) >>> 0`.",
      ],
      tests: [
        { description: "inside a /16", call: "ipInCidr(\"10.0.1.77\", \"10.0.0.0/16\")", expected: true },
        { description: "outside a /24", call: "ipInCidr(\"10.0.2.1\", \"10.0.1.0/24\")", expected: false },
        { description: "172.16/12 upper bound", call: "ipInCidr(\"172.31.255.255\", \"172.16.0.0/12\")", expected: true },
        { description: "just outside 172.16/12", call: "ipInCidr(\"172.32.0.1\", \"172.16.0.0/12\")", expected: false },
        { description: "/0 matches anything", call: "ipInCidr(\"8.8.8.8\", \"0.0.0.0/0\")", expected: true, hidden: true },
        { description: "/32 exact", call: "ipInCidr(\"203.0.113.6\", \"203.0.113.5/32\")", expected: false, hidden: true },
      ],
      solution: `function ipInCidr(ip, cidr) {
  const toInt = (a) => a.split(".").reduce((acc, o) => acc * 256 + Number(o), 0);
  const [base, prefixStr] = cidr.split("/");
  const prefix = Number(prefixStr);
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return ((toInt(ip) & mask) >>> 0) === ((toInt(base) & mask) >>> 0);
}`,
      explanation: "Masking both addresses keeps only the network bits; if they are equal, the IP is in the block. The /0 special case is needed because JavaScript shift counts are taken modulo 32, so `<< 32` would shift by 0 and produce an all-ones mask instead of zero.",
    },
    {
      kind: "code",
      id: "cidr-calculator",
      title: "Build a CIDR subnet calculator",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`cidrInfo(cidr)\` that returns an object with \`network\`, \`broadcast\`, \`mask\` (all dotted strings), \`firstHost\`, \`lastHost\` and \`hosts\` (number of usable hosts). The input address may have host bits set (\`192.168.10.77/26\`).

Follow the classic rules: usable hosts exclude the network and broadcast addresses, except **/31** (point-to-point, RFC 3021: both addresses usable) and **/32** (a single host: first = last = the address).`,
      requirements: ["Normalise the network address by masking", "Compute broadcast with OR of the inverted mask", "Handle /31 and /32 specially", "Return dotted-quad strings"],
      input: "cidrInfo(\"192.168.10.77/26\")",
      expectedOutput: "{ network: '192.168.10.64', broadcast: '192.168.10.127', mask: '255.255.255.192', firstHost: '192.168.10.65', lastHost: '192.168.10.126', hosts: 62 }",
      starter: `function cidrInfo(cidr) {
  const [ip, prefix] = cidr.split("/");
  return { network: ip, broadcast: ip, mask: "", firstHost: ip, lastHost: ip, hosts: 0 };
}
`,
      hints: [
        "Reuse the toInt/toIp helpers: `toIp(n) = [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(\".\")`.",
        "network = `(ip & mask) >>> 0`; broadcast = `(network | (~mask >>> 0)) >>> 0`.",
        "Block size is `2 ** (32 - prefix)`. For prefix >= 31 the usable range is the whole block; otherwise first = network + 1, last = broadcast - 1, hosts = size - 2.",
      ],
      tests: [
        { description: "/26 with host bits", call: "cidrInfo(\"192.168.10.77/26\")", expected: { network: "192.168.10.64", broadcast: "192.168.10.127", mask: "255.255.255.192", firstHost: "192.168.10.65", lastHost: "192.168.10.126", hosts: 62 } },
        { description: "/24", call: "cidrInfo(\"10.0.1.0/24\")", expected: { network: "10.0.1.0", broadcast: "10.0.1.255", mask: "255.255.255.0", firstHost: "10.0.1.1", lastHost: "10.0.1.254", hosts: 254 } },
        { description: "/8", call: "cidrInfo(\"10.12.34.56/8\").hosts", expected: 16777214 },
        { description: "/20 broadcast", call: "cidrInfo(\"10.20.17.44/20\").broadcast", expected: "10.20.31.255" },
        { description: "/32 single host", call: "cidrInfo(\"203.0.113.5/32\")", expected: { network: "203.0.113.5", broadcast: "203.0.113.5", mask: "255.255.255.255", firstHost: "203.0.113.5", lastHost: "203.0.113.5", hosts: 1 }, hidden: true },
        { description: "/31 point-to-point", call: "cidrInfo(\"198.51.100.7/31\")", expected: { network: "198.51.100.6", broadcast: "198.51.100.7", mask: "255.255.255.254", firstHost: "198.51.100.6", lastHost: "198.51.100.7", hosts: 2 }, hidden: true },
      ],
      solution: `function cidrInfo(cidr) {
  const toInt = (a) => a.split(".").reduce((acc, o) => acc * 256 + Number(o), 0);
  const toIp = (n) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");

  const [ip, prefixStr] = cidr.split("/");
  const prefix = Number(prefixStr);
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const network = (toInt(ip) & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  const size = 2 ** (32 - prefix);

  const pointToPoint = prefix >= 31;
  return {
    network: toIp(network),
    broadcast: toIp(broadcast),
    mask: toIp(mask),
    firstHost: toIp(pointToPoint ? network : network + 1),
    lastHost: toIp(pointToPoint ? broadcast : broadcast - 1),
    hosts: pointToPoint ? size : size - 2,
  };
}`,
      explanation: "AND with the mask clears host bits (network address); OR with the inverted mask sets them all (broadcast). Everything is kept unsigned with `>>> 0` because JavaScript bitwise results are signed 32-bit, and an address like 255.255.255.0 would otherwise be negative. Using `2 ** n` rather than `1 << n` avoids overflow for /0 and /1.",
    },
    {
      kind: "self-check",
      id: "subnet-plan",
      title: "Design a subnet plan",
      difficulty: "hard",
      language: "text",
      prompt: "You are given `10.50.0.0/16` for a new production environment in 2 availability zones. Requirements: a public subnet per AZ for load balancers (at least 50 IPs each), a private application subnet per AZ that must hold up to 1,500 pods, and a database subnet per AZ (at least 20 IPs). The office VPN uses `10.50.200.0/24`. Produce the CIDR for every subnet and justify the sizes.",
      requirements: ["Six subnets, none overlapping each other or the VPN range", "Each subnet large enough including cloud-reserved addresses", "Blocks aligned to their size"],
      hints: [
        "1,500 pods need at least 2,048 addresses: a /21. A /22 (1,024) is too small.",
        "A /21 must start at a multiple of 8 in the third octet (10.50.8.0, 10.50.16.0 ...).",
        "Keep everything below 10.50.200.0 or explicitly skip that /24.",
      ],
      checklist: [
        "Public subnets are /26 or larger (64 addresses, 59 usable on AWS)",
        "Application subnets are /21 or larger and start on a multiple of 8 in the third octet",
        "Database subnets are /27 or larger",
        "No subnet overlaps another or 10.50.200.0/24",
        "The answer leaves unallocated space for future subnets and explains it",
      ],
      solution: `Public    AZ-a 10.50.0.0/24    AZ-b 10.50.1.0/24      (256 each; generous for LBs/NAT)
App       AZ-a 10.50.8.0/21    AZ-b 10.50.16.0/21     (2,048 each >= 1,500 pods + nodes)
Database  AZ-a 10.50.32.0/26   AZ-b 10.50.32.64/26    (64 each)
VPN (excluded)  10.50.200.0/24
Free for growth: 10.50.2.0 - 10.50.7.255, 10.50.24.0/21, 10.50.33.0 - 10.50.199.255, 10.50.201.0 - 10.50.255.255`,
      explanation: "Choosing sizes from requirements (rounding up to the next power of two after reserved addresses) and aligning each block to its own size guarantees no overlap and keeps routes summarisable (both app subnets fall within 10.50.0.0/19). Leaving gaps lets you add a third AZ or new tiers without renumbering.",
    },
  ],

  quiz: [
    {
      id: "q-hosts-26",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "How many usable host addresses does a classic /26 subnet have?",
      options: ["64", "62", "30", "126"],
      answer: 1,
      explanation: "2^(32-26) = 64 addresses minus network and broadcast = 62.",
    },
    {
      id: "q-private",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which addresses are RFC 1918 private? (Select all that apply)",
      options: ["10.200.3.4", "172.20.1.1", "172.32.1.1", "192.168.50.9", "169.254.169.254"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "172.16.0.0/12 ends at 172.31.255.255.", null, "That is link-local (used by cloud metadata services), not RFC 1918."],
      explanation: "The private ranges are 10.0.0.0/8, 172.16.0.0/12 and 192.168.0.0/16.",
    },
    {
      id: "q-layer",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "A load balancer that routes requests based on the URL path operates at which OSI layer?",
      options: ["Layer 2", "Layer 3", "Layer 4", "Layer 7"],
      answer: 3,
      explanation: "Paths are part of HTTP, an application-layer (L7) protocol. An L4 balancer sees only IPs and ports.",
    },
    {
      id: "q-network-addr",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "What is the network address of `172.16.45.200/20`?",
      accepted: ["172.16.32.0", "172.16.32.0/20"],
      explanation: "/20 keeps the top 4 bits of the third octet: 45 = 0010 1101 → 0010 0000 = 32. Network: 172.16.32.0.",
    },
    {
      id: "q-nat",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A host in a private subnet behind a NAT gateway can accept unsolicited inbound connections from the internet.",
      answer: false,
      explanation: "SNAT only creates mappings for outbound flows. Inbound requires a public IP, a load balancer or explicit port forwarding (DNAT).",
    },
  ],

  recap: [
    "Data is encapsulated layer by layer: application → TCP/UDP segment → IP packet → Ethernet frame.",
    "An IPv4 address is a 32-bit number; CIDR /n means the first n bits are the network.",
    "Network = IP AND mask, broadcast = network OR NOT mask, hosts = 2^(32-n) - 2.",
    "Routing uses the longest matching prefix; off-subnet traffic goes to a gateway.",
    "RFC 1918 ranges are private; NAT rewrites them to public addresses using connection tracking.",
  ],

  flashcards: [
    { id: "fc-cidr", kind: "definition", front: "What does /24 mean?", back: "The first 24 bits are the network part: mask 255.255.255.0, 256 addresses." },
    { id: "fc-1918", kind: "concept", front: "The three RFC 1918 ranges?", back: "10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16." },
    { id: "fc-lpm", kind: "concept", front: "How does a router choose between matching routes?", back: "Longest prefix match: the most specific route wins." },
    { id: "fc-route-get", kind: "syntax", front: "Show which route and source IP Linux would use for a destination?", back: "`ip route get 10.8.3.4`" },
    { id: "fc-overlap", kind: "mistake", front: "Why plan non-overlapping CIDRs early?", back: "Overlapping networks cannot be peered or connected by VPN without NAT; renumbering later is very costly." },
  ],

  references: [
    { label: "RFC 4632: Classless Inter-domain Routing (CIDR)", url: "https://www.rfc-editor.org/rfc/rfc4632" },
    { label: "RFC 1918: Address Allocation for Private Internets", url: "https://www.rfc-editor.org/rfc/rfc1918" },
    { label: "AWS VPC: subnet CIDR blocks", url: "https://docs.aws.amazon.com/vpc/latest/userguide/subnet-sizing.html" },
    { label: "man 8 ip-route", url: "https://man7.org/linux/man-pages/man8/ip-route.8.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: TCP, UDP and ports                                                */
/* -------------------------------------------------------------------------- */

const tcpUdpPorts: Lesson = {
  slug: "tcp-udp-ports",
  title: "Transport Layer: TCP vs UDP, Ports and Sockets",
  level: "intermediate",
  minutes: 35,
  summary: "Learn how TCP provides reliable ordered byte streams (handshake, sequence numbers, flow and congestion control, teardown and TIME_WAIT), when UDP is the better choice, and how ports and sockets identify connections.",
  objectives: [
    "Trace the TCP three-way handshake and connection teardown",
    "Explain how sequence numbers, ACKs and retransmission make TCP reliable",
    "Choose between TCP and UDP for a workload and explain why QUIC uses UDP",
    "Identify connections by their 5-tuple and inspect sockets with ss",
  ],
  keyConcepts: ["TCP", "UDP", "Three-way handshake", "Sequence and acknowledgement numbers", "Flow control (receive window)", "Congestion control", "TIME_WAIT", "Ports", "5-tuple", "Ephemeral ports", "Listening sockets"],

  what: `The **transport layer** turns host-to-host packet delivery into process-to-process communication. It adds **ports** (16-bit numbers) so one machine can run many services, and defines how data is delivered.

- **TCP** (Transmission Control Protocol) is **connection-oriented** and **reliable**: it delivers a stream of bytes in order, without loss or duplication, and adapts its speed to the network. HTTP/1.1, HTTP/2, SSH, PostgreSQL and SMTP run over TCP.
- **UDP** (User Datagram Protocol) is **connectionless** and **best-effort**: each datagram is sent independently, may be lost, duplicated or reordered, and has no built-in rate control. DNS queries, video calls, games, metrics (StatsD) and QUIC (HTTP/3) use UDP.`,

  why: `Most production networking issues are transport-layer issues in disguise:

- "Connection refused" vs "connection timed out" tell you very different things (nothing listening vs a firewall dropping packets).
- Latency to a distant region is dominated by handshake round trips, which is why connection reuse, keep-alive and TLS 1.3 matter.
- Thousands of sockets in \`TIME_WAIT\` or exhausted ephemeral ports break outbound calls from busy services.
- Choosing UDP for the wrong workload means re-implementing reliability; choosing TCP for real-time media adds head-of-line blocking.`,

  how: `**TCP connection setup** (three-way handshake):

1. Client → server: **SYN** with an initial sequence number (ISN) \`x\`.
2. Server → client: **SYN-ACK** with its own ISN \`y\` and \`ack = x + 1\`.
3. Client → server: **ACK** with \`ack = y + 1\`. The connection is established; data can flow.

Every byte has a **sequence number**. The receiver acknowledges the next byte it expects (cumulative ACK). Unacknowledged data is **retransmitted** after a timeout or after three duplicate ACKs (fast retransmit). The receiver advertises a **window** (how much it can buffer: flow control), and the sender keeps a **congestion window** that grows while ACKs arrive and shrinks on loss (congestion control, e.g. CUBIC or BBR).

**Teardown** uses FIN segments in each direction; the side that closes first enters **TIME_WAIT** for 2 × MSL (60 s on Linux) so late packets from the old connection cannot corrupt a new one with the same 5-tuple.

UDP does none of this: it adds ports and a checksum to the IP packet and sends it.`,

  subtopics: [
    {
      title: "Ports, sockets and the 5-tuple",
      body: `A connection is uniquely identified by its **5-tuple**: protocol, source IP, source port, destination IP, destination port. A server **listens** on a well-known port; each client connection uses a random **ephemeral port** on the client side (Linux default range 32768-60999, \`/proc/sys/net/ipv4/ip_local_port_range\`).

| Range | Name | Examples |
|---|---|---|
| 0-1023 | well-known (need root or CAP_NET_BIND_SERVICE) | 22 SSH, 53 DNS, 80 HTTP, 443 HTTPS |
| 1024-49151 | registered | 3306 MySQL, 5432 PostgreSQL, 6379 Redis, 9090 Prometheus |
| 49152-65535 | dynamic / private | ephemeral client ports |

A server can handle many clients on port 443 because each connection has a different client IP/port. Binding to \`0.0.0.0\` listens on all interfaces; \`127.0.0.1\` only accepts local connections, a common reason a containerised app is unreachable.`,
      code: {
        language: "bash",
        code: `$ ss -tlnp            # TCP, listening, numeric, with process
State  Recv-Q Send-Q Local Address:Port  Peer Address:Port Process
LISTEN 0      511          0.0.0.0:80         0.0.0.0:*     users:(("nginx",pid=812,fd=6))
LISTEN 0      4096       127.0.0.1:5432       0.0.0.0:*     users:(("postgres",pid=640,fd=5))
$ ss -tn state established '( dport = :5432 )' | head -3
Recv-Q Send-Q Local Address:Port  Peer Address:Port
0      0          10.0.1.25:41822   10.0.3.7:5432
0      0          10.0.1.25:41830   10.0.3.7:5432`,
      },
    },
    {
      title: "Reliability: sequence numbers, ACKs and retransmission",
      body: `TCP numbers **bytes**, not packets. If the receiver gets bytes 1-1000 and 2001-3000 but not 1001-2000, it keeps ACKing 1001 and buffers the later data. Selective acknowledgements (SACK) tell the sender exactly which ranges arrived so only the gap is resent. The application only ever sees the bytes **in order**: if one segment is lost, all later data waits, which is **head-of-line blocking**.

TCP is a **byte stream**, not a message protocol. Two \`send()\` calls may arrive as one \`recv()\`, or one send may arrive in pieces. Application protocols add framing: HTTP/1.1 uses \`Content-Length\` or chunked encoding, many binary protocols use a length prefix.`,
    },
    {
      title: "Flow control, congestion control and throughput",
      body: `Throughput of a single TCP connection is bounded by **window / RTT**. With a 64 KiB window and 80 ms round trip, at most 64 KiB can be in flight per 80 ms, about 6.5 Mbit/s, no matter how fast the link is. To fill a link you need a window at least as large as the **bandwidth-delay product** (BDP). Linux auto-tunes buffers (window scaling) up to \`net.ipv4.tcp_rmem\`/\`tcp_wmem\` limits.

Congestion control starts with **slow start** (the window roughly doubles each RTT) and backs off on loss. New connections are therefore slow for the first few round trips, another reason to reuse connections (HTTP keep-alive, connection pools).`,
    },
    {
      title: "UDP and when to use it",
      body: `UDP is the right choice when:

- Messages are small and independent (a DNS query fits in one datagram; if it is lost, the client simply retries).
- Late data is useless (voice, video, game state): retransmitting a 200 ms old frame only adds delay.
- You want to implement your own transport in user space: **QUIC** (the basis of HTTP/3) runs over UDP to get multiplexed streams without TCP's head-of-line blocking, faster handshakes combined with TLS 1.3, and connection migration when a phone switches networks.

Costs: no delivery guarantee, no ordering, no congestion control unless you build it, and firewalls/NATs keep only short-lived state for UDP flows.`,
    },
    {
      title: "Connection states and failure signatures",
      body: `| Symptom | Meaning |
|---|---|
| \`Connection refused\` | Host reachable, but nothing listens on that port: the host replied with **RST** |
| \`Connection timed out\` | No reply at all: firewall/security group dropping SYNs, wrong route, host down |
| \`Connection reset by peer\` | The peer aborted an established connection (crash, proxy idle timeout, RST from a middlebox) |
| Many \`TIME_WAIT\` | Normal on the side that closes first; problematic only with port exhaustion |
| Many \`CLOSE_WAIT\` | **Your application** received FIN but never closed the socket: a resource leak |

\`nc -vz host port\` and \`curl -v telnet://host:port\` are quick reachability tests.`,
      code: {
        language: "bash",
        code: `$ nc -vz 10.0.3.7 5432
Connection to 10.0.3.7 5432 port [tcp/postgresql] succeeded!
$ nc -vz -w 3 10.0.3.7 6379
nc: connect to 10.0.3.7 port 6379 (tcp) timed out: Operation now in progress
$ ss -tan | awk 'NR > 1 {print $1}' | sort | uniq -c
    212 ESTAB
      3 LISTEN
   1840 TIME-WAIT
     97 CLOSE-WAIT`,
      },
    },
  ],

  syntax: {
    body: "Tools for inspecting the transport layer:",
    code: {
      language: "bash",
      code: `ss -tlnp                 # listening TCP sockets with owning process
ss -ulnp                 # listening UDP sockets
ss -tan state time-wait | wc -l
nc -vz HOST PORT         # TCP reachability check
nc -u HOST PORT          # send UDP
sudo tcpdump -ni eth0 'tcp port 443 and tcp[tcpflags] & tcp-syn != 0'   # watch handshakes
sysctl net.ipv4.ip_local_port_range net.ipv4.tcp_fin_timeout`,
    },
  },

  examples: [
    {
      id: "tcpdump-handshake",
      title: "A handshake and request captured with tcpdump",
      level: "basic",
      language: "text",
      code: `$ sudo tcpdump -ni eth0 -S host 93.184.215.14 and port 80
12:00:00.000 IP 10.0.1.25.51514 > 93.184.215.14.80: Flags [S], seq 1000, win 64240
12:00:00.081 IP 93.184.215.14.80 > 10.0.1.25.51514: Flags [S.], seq 5000, ack 1001, win 65535
12:00:00.081 IP 10.0.1.25.51514 > 93.184.215.14.80: Flags [.], ack 5001, win 502
12:00:00.081 IP 10.0.1.25.51514 > 93.184.215.14.80: Flags [P.], seq 1001:1079, ack 5001, length 78
12:00:00.163 IP 93.184.215.14.80 > 10.0.1.25.51514: Flags [.], ack 1079, win 1050
12:00:00.164 IP 93.184.215.14.80 > 10.0.1.25.51514: Flags [P.], seq 5001:6589, ack 1079, length 1588`,
      explanation: "`[S]` is SYN, `[S.]` SYN-ACK, `[.]` ACK, `[P.]` data with PUSH. The SYN consumes one sequence number, so the first data byte is 1001. The HTTP request (78 bytes) cannot be sent until one full round trip (81 ms) after the SYN, and the response arrives another round trip later: two RTTs before the first byte of content, before TLS is even involved.",
    },
    {
      id: "bdp",
      title: "Window size, RTT and throughput",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Max throughput of one TCP connection = window / RTT
function maxThroughputMbit(windowBytes, rttMs) {
  return (windowBytes * 8) / (rttMs / 1000) / 1e6;
}
// Window needed to fill a link = bandwidth * RTT (bandwidth-delay product)
function bdpBytes(bandwidthMbit, rttMs) {
  return (bandwidthMbit * 1e6 / 8) * (rttMs / 1000);
}

console.log("64 KiB window, 80 ms RTT: " + maxThroughputMbit(65536, 80).toFixed(2) + " Mbit/s");
console.log("64 KiB window, 2 ms RTT: " + maxThroughputMbit(65536, 2).toFixed(1) + " Mbit/s");
console.log("window to fill 1 Gbit/s at 80 ms: " + (bdpBytes(1000, 80) / 1e6).toFixed(1) + " MB");`,
      expectedOutput: `64 KiB window, 80 ms RTT: 6.55 Mbit/s
64 KiB window, 2 ms RTT: 262.1 Mbit/s
window to fill 1 Gbit/s at 80 ms: 10.0 MB`,
      explanation: "The same window gives 40× more throughput in-region than cross-continent. This is why bulk transfers between distant regions are slow without window scaling, and why parallel connections (or tools like `aws s3 cp` with multipart uploads) speed them up.",
    },
    {
      id: "udp-dns",
      title: "UDP in practice: a DNS query",
      level: "advanced",
      language: "bash",
      code: `$ sudo tcpdump -ni eth0 -c 2 udp port 53 &
$ dig +short example.com @1.1.1.1
93.184.215.14
12:05:10.001 IP 10.0.1.25.38211 > 1.1.1.1.53: 41372+ A? example.com. (29)
12:05:10.014 IP 1.1.1.1.53 > 10.0.1.25.38211: 41372 1/0/0 A 93.184.215.14 (45)
$ dig +tcp +short example.com @1.1.1.1      # same query over TCP: handshake first
93.184.215.14`,
      explanation: "The whole exchange is one datagram each way: 13 ms total, no handshake. The query ID (41372) matches request and response, since UDP has no connection. DNS falls back to TCP for responses too large for a UDP datagram (truncation flag) and for zone transfers.",
    },
    {
      id: "close-wait-leak",
      title: "Real-world: diagnosing a CLOSE_WAIT leak",
      level: "real-world",
      language: "bash",
      code: `$ ss -tanp state close-wait | awk 'NR > 1 {print $4, $NF}' | sort | uniq -c | sort -rn | head -3
    912 10.0.1.25:41000 users:(("java",pid=2231,fd=...))
$ ss -tanp state close-wait '( dport = :8080 )' | wc -l
913
$ ls /proc/2231/fd | wc -l
1021        # close to the default soft limit of 1024: "Too many open files" soon`,
      explanation: "CLOSE_WAIT means the remote side closed the connection but the local application never called `close()`. Here an HTTP client in the Java service does not release connections to an upstream on port 8080 (e.g. response bodies not consumed or closed). Raising `ulimit -n` only delays the outage; the fix is in the code.",
    },
  ],

  internals: `### Kernel socket queues

When a SYN arrives for a listening socket, the kernel completes the handshake **by itself** and places the connection in the **accept queue**; the application later calls \`accept()\`. The queue length is the \`backlog\` argument to \`listen()\` capped by \`net.core.somaxconn\` (4096 by default since Linux 5.4). If the application accepts too slowly, the queue fills and new SYNs are dropped: clients see timeouts even though the server "is up". \`ss -lnt\` shows the current (Recv-Q) and maximum (Send-Q) accept queue for listeners.

### SYN cookies

To survive SYN floods, Linux can encode connection state in the ISN itself (SYN cookies) instead of storing half-open connections, enabled with \`net.ipv4.tcp_syncookies\`.

### TIME_WAIT and port exhaustion

A client making many short connections to the same server IP and port uses a new ephemeral port each time; each closed connection sits in TIME_WAIT for 60 s. At ~28,000 ports in the default range, more than ~470 new connections/second to one destination can exhaust ports. Fixes: connection pooling/keep-alive (best), widening \`ip_local_port_range\`, \`net.ipv4.tcp_tw_reuse=1\` for outgoing connections, or more destination IPs.

### Nagle and delayed ACKs

Nagle's algorithm buffers small writes until previous data is ACKed; combined with the receiver's delayed ACK (up to ~40 ms) it can add latency to request/response protocols. Latency-sensitive software sets \`TCP_NODELAY\` (Node.js's HTTP server enables \`noDelay\` by default).

> [!NOTE]
> QUIC re-implements reliability, ordering per stream and congestion control in user space over UDP. That lets browsers and servers evolve the protocol without waiting for operating-system TCP stacks to change.`,

  mistakes: [
    {
      title: "Binding a containerised service to 127.0.0.1",
      explanation: "Inside a container, `127.0.0.1` is the container's own loopback. Port publishing forwards traffic to the container's network interface, so a service listening only on loopback is unreachable. Listen on `0.0.0.0` (or `::`) inside containers.",
      wrong: { language: "javascript", code: `server.listen(3000, "127.0.0.1");` },
      right: { language: "javascript", code: `server.listen(3000, "0.0.0.0");` },
    },
    {
      title: "Treating TCP as a message protocol",
      explanation: "One `write()` of 10 KB may be received as several chunks, and two small writes may be coalesced. Always frame messages (length prefix, delimiter, or a protocol like HTTP) and buffer until a full message has arrived.",
    },
    {
      title: "Opening a new connection per request",
      explanation: "Each new connection costs a handshake RTT (plus TLS), starts in slow start and leaves a TIME_WAIT socket. Use connection pools and HTTP keep-alive for service-to-service calls and databases.",
    },
    {
      title: "Confusing 'refused' with 'timed out'",
      explanation: "Refused means the host answered (with RST): check that the process is running and listening on the right interface and port. Timed out means packets are being dropped: check security groups, firewalls, routes and NACLs.",
    },
  ],

  bestPractices: [
    "Reuse connections: keep-alive for HTTP, pools for databases and gRPC channels.",
    "Set explicit connect and read timeouts on every network client; the defaults are often minutes or infinite.",
    "Monitor socket states (ESTAB, TIME-WAIT, CLOSE-WAIT) and file-descriptor usage on busy services.",
    "Use UDP only when loss tolerance or latency demands it, or via a mature protocol (DNS, QUIC) rather than a home-grown one.",
    "Document every listening port and restrict it with firewall rules or security groups to the sources that need it.",
  ],

  interview: [
    {
      question: "Walk through the TCP three-way handshake. Why three steps and not two?",
      answer: "SYN (client ISN x), SYN-ACK (server ISN y, ack x+1), ACK (ack y+1). Each side must announce its own initial sequence number and have it acknowledged, so both directions are synchronised. Two steps would leave the server not knowing whether the client received its ISN, and would make old duplicate SYNs able to open connections.",
      level: "beginner",
    },
    {
      question: "What is TIME_WAIT and is it a problem?",
      answer: "After actively closing, a socket stays in TIME_WAIT for 2×MSL (60 s on Linux) so delayed segments from the old connection are discarded and the final ACK can be retransmitted. It is normal; it only becomes a problem when a client opens so many short-lived connections to the same destination that it runs out of ephemeral ports. Connection reuse is the real fix.",
      level: "intermediate",
    },
    {
      question: "Why does HTTP/3 run over UDP?",
      answer: "QUIC implements its own reliable, multiplexed streams over UDP, so a lost packet only blocks the stream it belongs to instead of all streams on a TCP connection (head-of-line blocking). It also merges the transport and TLS 1.3 handshakes (1-RTT, 0-RTT on resumption), supports connection migration across IP changes, and can evolve in user space. UDP is used because middleboxes pass it, unlike a brand-new IP protocol.",
      level: "advanced",
    },
    {
      question: "A service shows thousands of sockets in CLOSE_WAIT. What does that tell you?",
      answer: "The peers have closed their side (sent FIN) but the local application has not called close(). It is an application bug, typically leaked HTTP responses or connections not returned to a pool, and will eventually exhaust file descriptors.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "tcp-handshake",
      title: "Model the three-way handshake",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `handshake(clientIsn, serverIsn)` that returns the three segments of a TCP handshake as objects: `{ from: \"client\", flags: \"SYN\", seq }`, `{ from: \"server\", flags: \"SYN-ACK\", seq, ack }`, `{ from: \"client\", flags: \"ACK\", seq, ack }`, with correct sequence and acknowledgement numbers.",
      requirements: ["Return an array of exactly three objects", "The SYN-ACK acknowledges clientIsn + 1", "The final ACK has seq clientIsn + 1 and ack serverIsn + 1"],
      input: "handshake(1000, 5000)",
      expectedOutput: "[ { from: 'client', flags: 'SYN', seq: 1000 }, { from: 'server', flags: 'SYN-ACK', seq: 5000, ack: 1001 }, { from: 'client', flags: 'ACK', seq: 1001, ack: 5001 } ]",
      starter: `function handshake(clientIsn, serverIsn) {
  return [
    { from: "client", flags: "SYN", seq: clientIsn },
  ];
}
`,
      hints: ["A SYN consumes one sequence number, just like one byte of data.", "The ACK number is always the *next* sequence number the sender expects to receive."],
      tests: [
        { description: "ISNs 1000 and 5000", call: "handshake(1000, 5000)", expected: [{ from: "client", flags: "SYN", seq: 1000 }, { from: "server", flags: "SYN-ACK", seq: 5000, ack: 1001 }, { from: "client", flags: "ACK", seq: 1001, ack: 5001 }] },
        { description: "SYN-ACK ack field", call: "handshake(42, 7)[1].ack", expected: 43 },
        { description: "final ACK fields", call: "[handshake(42, 7)[2].seq, handshake(42, 7)[2].ack]", expected: [43, 8], hidden: true },
      ],
      solution: `function handshake(clientIsn, serverIsn) {
  return [
    { from: "client", flags: "SYN", seq: clientIsn },
    { from: "server", flags: "SYN-ACK", seq: serverIsn, ack: clientIsn + 1 },
    { from: "client", flags: "ACK", seq: clientIsn + 1, ack: serverIsn + 1 },
  ];
}`,
      explanation: "SYN and FIN each occupy one sequence number so they can be acknowledged and retransmitted like data. Real ISNs are random 32-bit values (making blind injection attacks hard), and arithmetic wraps modulo 2^32.",
    },
    {
      kind: "code",
      id: "tcp-reassembly",
      title: "Reassemble an out-of-order byte stream",
      difficulty: "medium",
      language: "javascript",
      prompt: `TCP delivers bytes to the application **in order** and only up to the first gap. Write \`reassemble(segments, initialSeq)\` where each segment is \`{ seq, data }\` (\`seq\` is the sequence number of the first character of \`data\`). Return the contiguous string the application can read, starting at \`initialSeq\`.

Segments can arrive out of order, be duplicated (retransmissions) or overlap partially. Stop at the first gap.`,
      requirements: ["Order segments by sequence number", "Ignore bytes already delivered (duplicates/overlaps)", "Stop at the first missing byte"],
      input: "reassemble([{ seq: 105, data: \"world\" }, { seq: 100, data: \"hello\" }], 100)",
      expectedOutput: "\"helloworld\"",
      starter: `function reassemble(segments, initialSeq) {
  return segments.map((s) => s.data).join("");
}
`,
      hints: [
        "Sort a copy of the segments by `seq`.",
        "Track `expected`, the next sequence number you need. If a segment starts after `expected`, there is a gap: stop.",
        "If a segment ends after `expected`, append `data.slice(expected - seq)` and advance `expected` to the segment's end.",
      ],
      tests: [
        { description: "out of order", call: "reassemble([{ seq: 105, data: \"world\" }, { seq: 100, data: \"hello\" }], 100)", expected: "helloworld" },
        { description: "stops at a gap", call: "reassemble([{ seq: 100, data: \"ab\" }, { seq: 104, data: \"ef\" }], 100)", expected: "ab" },
        { description: "duplicate retransmission", call: "reassemble([{ seq: 0, data: \"abc\" }, { seq: 0, data: \"abc\" }, { seq: 3, data: \"d\" }], 0)", expected: "abcd" },
        { description: "partial overlap", call: "reassemble([{ seq: 10, data: \"abc\" }, { seq: 11, data: \"bcde\" }], 10)", expected: "abcde" },
        { description: "first segment missing", call: "reassemble([{ seq: 5, data: \"xyz\" }], 0)", expected: "", hidden: true },
        { description: "gap filled later", call: "reassemble([{ seq: 4, data: \"ef\" }, { seq: 0, data: \"ab\" }, { seq: 2, data: \"cd\" }], 0)", expected: "abcdef", hidden: true },
      ],
      solution: `function reassemble(segments, initialSeq) {
  const sorted = [...segments].sort((a, b) => a.seq - b.seq);
  let expected = initialSeq;
  let out = "";
  for (const { seq, data } of sorted) {
    if (seq > expected) break;                 // gap: later bytes must wait
    const end = seq + data.length;
    if (end > expected) {
      out += data.slice(expected - seq);       // skip bytes already delivered
      expected = end;
    }
  }
  return out;
}`,
      explanation: "This is head-of-line blocking in miniature: even if every later segment has arrived, a single missing segment stops delivery. The receiver would ACK `expected` (cumulative ACK) until the gap is filled by a retransmission. QUIC avoids blocking *unrelated* streams by doing this per stream.",
    },
    {
      kind: "self-check",
      id: "connectivity-runbook",
      title: "Write a connectivity troubleshooting runbook",
      difficulty: "medium",
      language: "bash",
      prompt: "An app server (10.0.1.25) cannot reach PostgreSQL on 10.0.3.7:5432. Write the ordered list of commands you would run on each host to locate the problem, and state what each result would tell you.",
      requirements: ["Cover name resolution, routing, reachability, listening state and firewall", "Distinguish refused from timed out", "Check from both ends"],
      hints: ["Start from the client: DNS → route → TCP connect.", "On the server: is postgres listening, and on which address?", "If SYNs arrive at the server but no reply goes back, suspect host firewall or asymmetric routing."],
      checklist: [
        "Client: resolves the DB hostname (`dig`/`getent hosts`) if a name is used",
        "Client: `ip route get 10.0.3.7` to confirm the route and source IP",
        "Client: `nc -vz 10.0.3.7 5432` and interprets refused vs timeout",
        "Server: `ss -tlnp | grep 5432` and checks it listens on 0.0.0.0 or 10.0.3.7, not 127.0.0.1",
        "Server: `tcpdump -ni any port 5432` to see whether SYNs arrive",
        "Mentions security groups / NACLs / iptables and `pg_hba.conf` (which produces an authentication error, not a TCP error)",
      ],
      solution: `# client (10.0.1.25)
getent hosts db.internal           # name resolves to 10.0.3.7?
ip route get 10.0.3.7              # expected route via the VPC gateway
nc -vz -w 3 10.0.3.7 5432          # refused => nothing listening / RST; timeout => dropped
# server (10.0.3.7)
ss -tlnp | grep 5432               # LISTEN on 127.0.0.1 => fix listen_addresses
sudo tcpdump -ni any 'tcp port 5432'   # SYNs arriving? replies leaving?
sudo nft list ruleset | grep 5432  # (or iptables -S) host firewall
# cloud: security group on DB allows 5432 from the app subnet? NACL allows return traffic (ephemeral ports)?
# if TCP connects but login fails: check pg_hba.conf and credentials (application layer)`,
      explanation: "Working layer by layer from the client and confirming from the server avoids guessing. tcpdump on the server is decisive: if no SYN arrives, the problem is in the path (routes, security groups); if SYNs arrive but no SYN-ACK leaves, it is the server (not listening on that address, or a host firewall).",
    },
  ],

  quiz: [
    {
      id: "q-refused",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`curl http://10.0.2.9:8080` immediately fails with `Connection refused`. What is most likely?",
      options: ["A security group is dropping the packets", "The host is reachable but nothing is listening on port 8080 on that address", "DNS failed", "The TLS certificate is invalid"],
      answer: 1,
      optionNotes: ["Dropped packets produce a timeout, not an immediate refusal.", null, "An IP address was used, so DNS was not involved.", "This is plain HTTP; no TLS is involved."],
      explanation: "An immediate refusal means a TCP RST came back, which the host's kernel sends when no socket listens on that port.",
    },
    {
      id: "q-udp-uses",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which commonly run over UDP? (Select all that apply)",
      options: ["DNS queries", "SSH", "QUIC / HTTP/3", "Voice and video calls", "PostgreSQL"],
      answers: [0, 2, 3],
      explanation: "SSH and PostgreSQL need reliable ordered streams and use TCP.",
    },
    {
      id: "q-synack",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A client sends SYN with seq 7000. What ack number does the server's SYN-ACK carry?",
      options: ["7000", "7001", "0", "The server's ISN + 1"],
      answer: 1,
      explanation: "The SYN consumes one sequence number; the server acknowledges the next expected byte, 7001.",
    },
    {
      id: "q-close-wait",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A large number of CLOSE_WAIT sockets usually indicates a bug in the local application.",
      answer: true,
      explanation: "CLOSE_WAIT means the peer closed and the local app has not closed its side yet; the kernel cannot finish the connection for you.",
    },
    {
      id: "q-5tuple",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Protocol, source IP, source port, destination IP and destination port together are called the ___ (e.g. \"3-tuple\").",
      accepted: ["5-tuple", "five-tuple", "5 tuple"],
      explanation: "The 5-tuple uniquely identifies a connection; NAT tables and load balancers key on it.",
    },
  ],

  recap: [
    "TCP: connection-oriented, reliable, ordered byte stream with flow and congestion control.",
    "UDP: connectionless, best-effort datagrams; ideal for small queries and real-time data; QUIC builds on it.",
    "Handshake: SYN (x) → SYN-ACK (y, ack x+1) → ACK (ack y+1).",
    "Throughput ≤ window / RTT; reuse connections to avoid handshake and slow-start costs.",
    "Refused = RST (nothing listening); timed out = dropped; CLOSE_WAIT = app did not close.",
  ],

  flashcards: [
    { id: "fc-handshake", kind: "concept", front: "TCP three-way handshake?", back: "SYN(seq=x) → SYN-ACK(seq=y, ack=x+1) → ACK(ack=y+1)." },
    { id: "fc-timewait", kind: "definition", front: "TIME_WAIT?", back: "State of the side that closed first, held 2×MSL (60 s on Linux) to absorb late segments." },
    { id: "fc-ss", kind: "syntax", front: "List listening TCP ports with processes?", back: "`ss -tlnp`" },
    { id: "fc-hol", kind: "concept", front: "Head-of-line blocking in TCP?", back: "A lost segment blocks delivery of all later bytes until it is retransmitted." },
    { id: "fc-loopback", kind: "mistake", front: "Container app unreachable via published port?", back: "It listens on 127.0.0.1; listen on 0.0.0.0 inside the container." },
  ],

  references: [
    { label: "RFC 9293: Transmission Control Protocol", url: "https://www.rfc-editor.org/rfc/rfc9293" },
    { label: "RFC 768: User Datagram Protocol", url: "https://www.rfc-editor.org/rfc/rfc768" },
    { label: "RFC 9000: QUIC", url: "https://www.rfc-editor.org/rfc/rfc9000" },
    { label: "man 8 ss", url: "https://man7.org/linux/man-pages/man8/ss.8.html" },
  ],
};

const networkingFundamentals: Module = {
  slug: "networking-fundamentals",
  title: "Networking Fundamentals",
  level: "intermediate",
  introduction: `Every deployment is a networked system. This module builds the mental model you need to design networks and debug connectivity: how data is layered and routed, how IP addresses and CIDR blocks work, what NAT does to your traffic, and how TCP and UDP move bytes between processes.`,
  objectives: [
    "Describe the OSI and TCP/IP models and encapsulation",
    "Perform CIDR calculations and design non-overlapping subnets",
    "Explain routing, ARP and NAT",
    "Explain TCP reliability and choose TCP or UDP appropriately",
    "Diagnose connectivity problems from socket states and error messages",
  ],
  lessons: [ipAddressing, tcpUdpPorts],
  quiz: [
    {
      id: "m3-overlap",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your VPC is 10.0.0.0/16 and a partner's is 10.0.128.0/17. What is the problem with peering them?",
      options: ["None, they are different sizes", "They overlap: 10.0.128.0/17 lies inside 10.0.0.0/16", "Peering requires identical CIDRs", "/17 is not a valid prefix"],
      answer: 1,
      explanation: "10.0.0.0/16 covers 10.0.0.0-10.0.255.255, which includes the partner's whole range. Overlapping networks cannot be routed to each other.",
    },
    {
      id: "m3-timeout",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Connections from an app to a database time out (no immediate error). Which is the most likely cause?",
      options: ["The database is not running but the host is up", "A security group or firewall drops the SYN packets", "Wrong database password", "The database is listening on the wrong port"],
      answer: 1,
      explanation: "If the host were up without a listener, it would answer with RST (refused). Silence means the packets are dropped on the path.",
    },
    {
      id: "m3-mask",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Write the dotted subnet mask for /20.",
      accepted: ["255.255.240.0"],
      explanation: "20 one-bits: 8 + 8 + 4, and 11110000 = 240.",
    },
    {
      id: "m3-quic",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "QUIC is unreliable because it runs over UDP.",
      answer: false,
      explanation: "QUIC implements reliability, ordering per stream and congestion control itself; it only uses UDP as a substrate.",
    },
    {
      id: "m3-nat",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What does a NAT gateway change on outbound packets?",
      options: ["The destination IP and port", "The source IP and port", "The TCP sequence numbers", "Only the TTL"],
      answer: 1,
      explanation: "Source NAT rewrites the private source address/port to a public address and unique port, and reverses it for replies.",
    },
  ],
  assignment: {
    title: "Network design and packet investigation",
    brief: "Design the address plan for a two-environment (staging, production) deployment across two regions, then capture and annotate real traffic to explain what happens on the wire.",
    requirements: [
      "Allocate non-overlapping VPC CIDRs for 2 environments × 2 regions plus a VPN range, with public, private and data subnets in 3 AZs each",
      "Document the usable host count and reserved addresses per subnet",
      "Capture a TCP handshake, an HTTP request and a connection teardown with tcpdump or Wireshark and annotate each packet",
      "Capture a DNS query over UDP and explain why no handshake appears",
    ],
    acceptanceCriteria: [
      "A script (e.g. using your cidrInfo function) verifies that no two allocated blocks overlap",
      "Every private subnet can hold at least 1,000 pods",
      "The annotated capture correctly identifies SYN, SYN-ACK, ACK, data, FIN and TIME_WAIT",
      "The write-up explains one real failure mode (refused, timeout or CLOSE_WAIT) and how to diagnose it",
    ],
    stretchGoals: ["Add IPv6 /64 subnets to the plan", "Measure RTT to two regions and compute the window needed to saturate 1 Gbit/s"],
  },
  summary: [
    "Layers encapsulate data; IP routes packets using the longest matching prefix.",
    "CIDR arithmetic is bitwise AND/OR on 32-bit numbers; plan non-overlapping blocks early.",
    "NAT lets private networks reach the internet and hides client addresses.",
    "TCP trades latency for reliability and ordering; UDP is minimal and underpins DNS and QUIC.",
    "Socket states and error messages pinpoint where connectivity breaks.",
  ],
};

export default networkingFundamentals;
