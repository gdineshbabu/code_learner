import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 6: Services and cluster DNS                                         */
/* -------------------------------------------------------------------------- */

const services: Lesson = {
  slug: "services",
  title: "Services, EndpointSlices, kube-proxy and Cluster DNS",
  level: "intermediate",
  minutes: 40,
  summary: "Give a changing set of Pods one stable address: Service types (ClusterIP, NodePort, LoadBalancer, headless, ExternalName), how selectors become EndpointSlices, how kube-proxy routes virtual IPs and how CoreDNS names resolve.",
  objectives: [
    "Explain why Pods need Services and how selectors produce EndpointSlices",
    "Choose between ClusterIP, NodePort, LoadBalancer, headless and ExternalName",
    "Map port, targetPort and nodePort correctly, including named ports",
    "Describe how kube-proxy implements virtual IPs with iptables, IPVS or nftables",
    "Resolve Service DNS names and explain the ndots search-path behaviour",
  ],
  keyConcepts: ["Service", "ClusterIP", "NodePort", "LoadBalancer", "Headless Service", "ExternalName", "EndpointSlice", "kube-proxy", "CoreDNS", "port / targetPort", "externalTrafficPolicy", "Session affinity"],

  what: `Pods are ephemeral: every rollout, rescheduling or crash gives you new Pods with **new IP addresses**. A **Service** is a stable front door for a set of Pods: one stable virtual IP (the **ClusterIP**) and one DNS name, load-balancing across whichever Pods currently match its **label selector** and are **Ready**.

Service types build on each other:

- **ClusterIP** (default): reachable only inside the cluster.
- **NodePort**: ClusterIP + a port (30000–32767) opened on **every node**.
- **LoadBalancer**: NodePort + an external load balancer provisioned by the cloud controller (or MetalLB on bare metal).
- **Headless** (\`clusterIP: None\`): no virtual IP; DNS returns the Pod IPs directly.
- **ExternalName**: a DNS CNAME to an external hostname; no proxying.`,

  why: `Without Services, every client would need to discover Pod IPs, track them as they change, health-check them and load-balance between them. Services make that the platform's job:

- Frontends call \`http://api\` and never care which Pods exist.
- Rolling updates work because readiness controls which Pods receive traffic.
- The same name works in every environment (dev, staging, prod) because DNS is namespace-relative.

Understanding the plumbing (selectors → EndpointSlices → kube-proxy rules → DNS) is what lets you debug the most common networking incident on Kubernetes: "the Service exists but connections time out".`,

  how: `1. You create a Service with a selector, e.g. \`app.kubernetes.io/name: api\`. The API server allocates a **ClusterIP** from the service CIDR.
2. The **EndpointSlice controller** watches Pods and Services. For each Service it writes **EndpointSlice** objects listing the IPs and ports of matching Pods, with conditions (\`ready\`, \`serving\`, \`terminating\`).
3. **kube-proxy** on every node watches Services and EndpointSlices and programs the kernel: in **iptables** mode, a chain per Service that DNATs the ClusterIP:port to a randomly chosen ready endpoint; in **IPVS** mode, a virtual server with real servers; in **nftables** mode (GA in 1.33) the equivalent nftables maps. eBPF CNIs such as Cilium can replace kube-proxy entirely.
4. **CoreDNS** watches Services and answers \`api.shop.svc.cluster.local\` with the ClusterIP (or with Pod IPs for headless Services).
5. A client Pod resolves the name, connects to the ClusterIP, and the kernel on the **client's node** rewrites the destination to a Pod IP. The ClusterIP never exists on any network interface: it is a rule, not a host.`,

  subtopics: [
    {
      title: "port, targetPort, nodePort and named ports",
      body: `- \`port\`: the port on the Service's ClusterIP (what clients connect to).
- \`targetPort\`: the port on the Pod (defaults to \`port\`). It can be a **name** that refers to a \`containerPort\` name, so different Pods (or versions) can use different numbers.
- \`nodePort\`: for NodePort/LoadBalancer, the port opened on every node (auto-assigned from 30000–32767 unless set).

A mismatched \`targetPort\` is the number-one cause of "Service has endpoints but connection refused".`,
      code: {
        language: "yaml",
        code: `apiVersion: v1
kind: Service
metadata: { name: api, namespace: shop }
spec:
  type: ClusterIP
  selector: { app.kubernetes.io/name: api }
  ports:
    - name: http
      port: 80            # clients use api.shop:80
      targetPort: http    # resolves to the container port named "http"
      protocol: TCP
---
# in the Deployment's Pod template
ports:
  - name: http
    containerPort: 8080`,
      },
    },
    {
      title: "EndpointSlices and readiness",
      body: `EndpointSlices (GA since 1.21) replaced the older Endpoints object for scalability: a Service with 5,000 Pods would otherwise need a single huge object rewritten on every change. Slices hold up to 100 endpoints by default and are updated independently.

Only endpoints with \`ready: true\` receive new traffic. Terminating Pods are kept in the slice with \`ready: false, terminating: true\` so proxies can finish existing connections. The legacy \`Endpoints\` API is deprecated since 1.33; use \`kubectl get endpointslices -l kubernetes.io/service-name=api\`.`,
    },
    {
      title: "NodePort, LoadBalancer and externalTrafficPolicy",
      body: `A LoadBalancer Service sends external traffic to the NodePort on nodes, and kube-proxy forwards it to a Pod, possibly on **another** node (an extra hop, and the client IP is SNATed away).

\`externalTrafficPolicy: Local\` only routes to Pods on the receiving node: it **preserves the client source IP** and avoids the hop, but nodes without a local Pod fail the load balancer's health check (on \`healthCheckNodePort\`), and load can be uneven. \`internalTrafficPolicy: Local\` does the same for in-cluster traffic.

Each LoadBalancer Service usually creates its own cloud load balancer, which costs money: for many HTTP services, use one Ingress or Gateway instead (next lesson).`,
    },
    {
      title: "Headless and ExternalName Services",
      body: `**Headless** Services (\`clusterIP: None\`) skip kube-proxy entirely. A DNS lookup returns an A/AAAA record **per ready Pod**, and with a StatefulSet each Pod also gets its own name (\`db-0.db\`). Use them when clients need to talk to specific members (databases, Kafka brokers) or do client-side load balancing (gRPC).

**ExternalName** Services return a CNAME, e.g. \`payments-db → mydb.abc123.eu-west-1.rds.amazonaws.com\`, letting in-cluster code use a stable internal name for an external dependency. No ports are proxied and TLS hostnames still have to match the external name.`,
    },
    {
      title: "Cluster DNS and the ndots trap",
      body: `CoreDNS serves records such as:

- \`<service>.<namespace>.svc.cluster.local\` → ClusterIP
- \`_<port>._<proto>.<service>.<namespace>.svc.cluster.local\` → SRV records for named ports

Pods get an \`/etc/resolv.conf\` with search domains \`<ns>.svc.cluster.local svc.cluster.local cluster.local\` and \`options ndots:5\`. A name with **fewer than 5 dots** is tried against each search domain *first*. So \`api\` resolves within the Pod's namespace, \`api.payments\` reaches another namespace, but \`api.stripe.com\` triggers several failed internal lookups before the real one. For latency-sensitive external calls, use a trailing dot (\`api.stripe.com.\`) or lower \`ndots\` via \`dnsConfig\`.`,
    },
  ],

  syntax: {
    body: "Creating and inspecting Services:",
    code: {
      language: "bash",
      code: `kubectl expose deployment api --port=80 --target-port=8080      # quick ClusterIP
kubectl get svc api -o wide                                      # ClusterIP, ports, selector
kubectl get endpointslices -l kubernetes.io/service-name=api     # which Pod IPs back it
kubectl describe svc api                                         # Endpoints line
kubectl run tmp --rm -it --image=busybox:1.37 --restart=Never -- wget -qO- http://api.shop
kubectl port-forward svc/api 8080:80                             # reach it from your laptop`,
    },
  },

  examples: [
    {
      id: "svc-types",
      title: "The same app exposed three ways",
      level: "basic",
      language: "yaml",
      code: `# 1. Internal only
apiVersion: v1
kind: Service
metadata: { name: api }
spec:
  selector: { app: api }
  ports: [{ port: 80, targetPort: 8080 }]
---
# 2. On every node at :30080 (dev clusters, on-prem LB in front)
apiVersion: v1
kind: Service
metadata: { name: api-nodeport }
spec:
  type: NodePort
  selector: { app: api }
  ports: [{ port: 80, targetPort: 8080, nodePort: 30080 }]
---
# 3. Cloud load balancer, preserving client IPs
apiVersion: v1
kind: Service
metadata:
  name: api-public
  annotations:
    service.beta.kubernetes.io/aws-load-balancer-type: "external"   # provider-specific
spec:
  type: LoadBalancer
  externalTrafficPolicy: Local
  selector: { app: api }
  ports: [{ port: 443, targetPort: 8443 }]`,
      explanation: "Each type adds a layer: NodePort includes a ClusterIP, LoadBalancer includes a NodePort. Cloud-specific behaviour (internal vs internet-facing, NLB vs ALB) is configured with provider annotations or `loadBalancerClass`. `kubectl get svc api-public` shows `EXTERNAL-IP <pending>` until the cloud controller has provisioned the load balancer.",
    },
    {
      id: "dns-search",
      title: "How a Pod expands a DNS name (ndots: 5)",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function lookupOrder(name, namespace, ndots = 5) {
  if (name.endsWith(".")) return [name];                       // absolute name
  const search = [namespace + ".svc.cluster.local", "svc.cluster.local", "cluster.local"];
  const expanded = search.map((domain) => name + "." + domain);
  const dots = name.split(".").length - 1;
  return dots >= ndots ? [name, ...expanded] : [...expanded, name];
}

console.log(lookupOrder("api", "shop")[0]);
console.log(lookupOrder("api.payments", "shop")[1]);
const external = lookupOrder("api.stripe.com", "shop");
console.log(external.length - 1, "wasted lookups before", external[external.length - 1]);
console.log(lookupOrder("api.stripe.com.", "shop"));`,
      expectedOutput: `api.shop.svc.cluster.local
api.payments.svc.cluster.local
3 wasted lookups before api.stripe.com
[ 'api.stripe.com.' ]`,
      explanation: "Short names resolve inside your namespace; `name.namespace` resolves via the second search domain. An external name with 2 dots is below the ndots threshold, so the resolver tries three cluster suffixes first (each usually for both A and AAAA records). A trailing dot makes the name absolute and skips the search list.",
    },
    {
      id: "iptables-chains",
      title: "What kube-proxy (iptables mode) programs",
      level: "advanced",
      language: "bash",
      code: `$ sudo iptables -t nat -L KUBE-SVC-XPGD46QRK7WJZT7O -n
Chain KUBE-SVC-XPGD46QRK7WJZT7O (1 references)
target                     prot  source     destination
KUBE-SEP-ABC...  all  0.0.0.0/0  0.0.0.0/0  /* shop/api:http */ statistic mode random probability 0.33333
KUBE-SEP-DEF...  all  0.0.0.0/0  0.0.0.0/0  /* shop/api:http */ statistic mode random probability 0.50000
KUBE-SEP-GHI...  all  0.0.0.0/0  0.0.0.0/0  /* shop/api:http */

$ sudo iptables -t nat -L KUBE-SEP-ABC... -n
DNAT  tcp  0.0.0.0/0  0.0.0.0/0  /* shop/api:http */ tcp to:10.244.1.12:8080`,
      explanation: "For 3 endpoints, the first rule matches with probability 1/3, the second with 1/2 of the remainder, and the last catches the rest: a uniform random choice per **new connection**. Long-lived connections (HTTP/2, gRPC, database pools) stick to one Pod, which is why gRPC needs client-side or L7 load balancing. IPVS and nftables modes scale better with thousands of Services because lookups are hash-based instead of a linear rule list.",
    },
    {
      id: "endpoint-model",
      title: "Real-world: modelling the EndpointSlice controller",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const service = { namespace: "shop", selector: { app: "api" }, targetPort: "http" };
const pods = [
  { name: "api-1", namespace: "shop", labels: { app: "api" }, ip: "10.244.1.12", ready: true, ports: { http: 8080 } },
  { name: "api-2", namespace: "shop", labels: { app: "api" }, ip: "10.244.2.7", ready: false, ports: { http: 8080 } },
  { name: "api-3", namespace: "dev", labels: { app: "api" }, ip: "10.244.3.4", ready: true, ports: { http: 8080 } },
  { name: "web-1", namespace: "shop", labels: { app: "web" }, ip: "10.244.1.20", ready: true, ports: { http: 3000 } },
];

const endpoints = pods
  .filter((p) => p.namespace === service.namespace)
  .filter((p) => Object.entries(service.selector).every(([k, v]) => p.labels[k] === v))
  .map((p) => ({ address: p.ip + ":" + p.ports[service.targetPort], ready: p.ready }));

console.log(endpoints);
console.log("receives traffic:", endpoints.filter((e) => e.ready).map((e) => e.address));`,
      expectedOutput: `[ { address: '10.244.1.12:8080', ready: true }, { address: '10.244.2.7:8080', ready: false } ]
receives traffic: [ '10.244.1.12:8080' ]`,
      explanation: "Services only select Pods **in their own namespace**, so `api-3` in `dev` is ignored despite matching labels. `api-2` is listed but not ready (failing readiness, or still starting), so it gets no new traffic. The named `targetPort` is resolved per Pod. When `kubectl describe svc` shows `Endpoints: <none>`, one of these filters is excluding every Pod: check labels, namespace and readiness.",
    },
  ],

  visualization: {
    id: "k8s-cluster",
    caption: "Send requests to a Service and watch them spread across Ready Pods only. Change a Pod's labels so it no longer matches the selector, or fail its readiness probe, and watch it drop out of the endpoint list while still running.",
  },

  internals: `### ClusterIP allocation

ClusterIPs come from \`--service-cluster-ip-range\`. Since 1.33 the allocator uses \`ServiceCIDR\` and \`IPAddress\` objects (the MultiCIDRServiceAllocator feature, GA), which lets admins add service ranges without restarting the API server.

### Packet path (iptables mode)

1. A client in Pod A connects to \`10.96.14.2:80\`.
2. In the node's network namespace, the \`PREROUTING\`/\`OUTPUT\` nat chains jump to \`KUBE-SERVICES\`, then to the Service's \`KUBE-SVC-*\` chain.
3. A probability rule picks a \`KUBE-SEP-*\` chain, which **DNATs** to \`10.244.1.12:8080\`.
4. **conntrack** remembers the translation, so replies are un-NATed and the rest of the connection follows the same path without re-evaluating rules.
5. The CNI routes the packet to the target Pod (same node or across nodes via overlay/BGP/native VPC routing).

### Topology and traffic distribution

\`spec.trafficDistribution: PreferClose\` (GA in 1.33) asks kube-proxy to prefer endpoints in the same zone, cutting cross-zone latency and cost. It replaced the older topology-aware hints annotation.

### DNS

CoreDNS runs as a Deployment behind the \`kube-dns\` Service; its \`kubernetes\` plugin watches Services and EndpointSlices. NodeLocal DNSCache (a DaemonSet) is commonly added to cut latency and conntrack pressure from DNS traffic.`,

  mistakes: [
    {
      title: "targetPort does not match the container",
      explanation: "The Service has endpoints, but connections are refused because traffic goes to a port nothing listens on. Use named ports so the Service follows the container definition.",
      wrong: { language: "yaml", code: `ports:\n  - port: 80\n    targetPort: 80     # app listens on 8080` },
      right: { language: "yaml", code: `ports:\n  - port: 80\n    targetPort: http   # containerPort named "http" = 8080` },
    },
    {
      title: "Selector labels do not match the Pods",
      explanation: "`kubectl describe svc` shows `Endpoints: <none>`. Compare the Service selector with `kubectl get pods --show-labels`; remember selectors are exact and case-sensitive, and only look at Pods in the same namespace.",
    },
    {
      title: "One LoadBalancer Service per microservice",
      explanation: "Each creates a separate cloud load balancer with its own cost and public address. Expose HTTP services through a shared Ingress or Gateway and keep the Services as ClusterIP.",
    },
    {
      title: "Expecting gRPC load balancing from a ClusterIP",
      explanation: "kube-proxy balances connections, not requests. A gRPC client opens one HTTP/2 connection and sends everything to one Pod. Use a headless Service with client-side balancing, or an L7 proxy/service mesh.",
    },
  ],

  bestPractices: [
    "Use ClusterIP by default; expose HTTP externally via Ingress/Gateway rather than many LoadBalancers.",
    "Name container ports and reference them from `targetPort`.",
    "Make selectors specific (name + instance) so unrelated Pods are never selected.",
    "Use `externalTrafficPolicy: Local` when you need client IPs, and spread Pods across nodes accordingly.",
    "Debug in order: Service selector → EndpointSlices → Pod readiness → targetPort → NetworkPolicy → DNS.",
  ],

  interview: [
    {
      question: "How does a request to a ClusterIP reach a Pod?",
      answer: "The client resolves the Service name via CoreDNS to the ClusterIP. On the client's node, kube-proxy-programmed rules (iptables/IPVS/nftables or an eBPF replacement) DNAT the virtual IP to one ready endpoint from the Service's EndpointSlices; conntrack keeps the mapping for the connection, and the CNI routes the packet to the Pod.",
      level: "intermediate",
    },
    {
      question: "What is a headless Service and when do you use one?",
      answer: "A Service with `clusterIP: None`. No virtual IP or kube-proxy rules; DNS returns the IPs of ready Pods (and per-Pod names for StatefulSets). Used for stateful members that must be addressed individually and for client-side load balancing such as gRPC.",
      level: "intermediate",
    },
    {
      question: "What does `externalTrafficPolicy: Local` change?",
      answer: "Traffic arriving at a node is only sent to Pods on that node. The client source IP is preserved (no SNAT) and there is no second hop, but nodes without local Pods fail the LB health check and receive no traffic, and distribution can be uneven if Pods are unevenly spread.",
      level: "advanced",
    },
    {
      question: "Why might DNS lookups for external hosts be slow inside Pods?",
      answer: "With `ndots:5`, names with fewer than five dots are first tried with every search domain (namespace.svc.cluster.local, svc.cluster.local, cluster.local), often for both A and AAAA, before the absolute name. Use FQDNs with a trailing dot, lower ndots via dnsConfig, or NodeLocal DNSCache.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "service-endpoints",
      title: "Build a Service's endpoint list",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`endpointsFor(service, pods)\` returning \`{ ready: string[], notReady: string[] }\` of \`"ip:port"\` addresses, preserving input order.

- \`service\` is \`{ namespace, selector, targetPort }\`. \`selector\` is a map of labels (all must match). \`targetPort\` is a number or a port **name**.
- Each pod is \`{ name, namespace, labels, ip, ready, ports }\` where \`ports\` maps names to numbers.
- Only pods in the same namespace that match **every** selector label are included.
- Skip pods with no \`ip\` (not yet scheduled/started), and pods that do not define a **named** targetPort.
- A Service with an **empty selector** \`{}\` selects nothing (Kubernetes does not manage endpoints for selector-less Services): return empty lists.`,
      requirements: ["Namespace and label matching", "Named and numeric targetPort", "Split by readiness", "Empty selector selects nothing"],
      input: `endpointsFor({ namespace: "a", selector: { app: "x" }, targetPort: 80 }, [{ name: "p", namespace: "a", labels: { app: "x" }, ip: "10.0.0.1", ready: true, ports: {} }])`,
      expectedOutput: `{ ready: ["10.0.0.1:80"], notReady: [] }`,
      starter: `function endpointsFor(service, pods) {
  const ready = [];
  const notReady = [];
  for (const pod of pods) {
    if (pod.labels.app === service.selector.app) {
      ready.push(pod.ip + ":" + service.targetPort);
    }
  }
  return { ready, notReady };
}
`,
      hints: [
        "Use `Object.entries(service.selector)` with `every` to check all labels; return early if there are no entries.",
        "Resolve the port: `typeof targetPort === \"number\" ? targetPort : pod.ports[targetPort]`, and skip when it is undefined.",
        "Push into `ready` or `notReady` based on `pod.ready`.",
      ],
      tests: [
        { description: "numeric targetPort", call: `endpointsFor({ namespace: "a", selector: { app: "x" }, targetPort: 80 }, [{ name: "p", namespace: "a", labels: { app: "x" }, ip: "10.0.0.1", ready: true, ports: {} }])`, expected: { ready: ["10.0.0.1:80"], notReady: [] } },
        { description: "named port, readiness split, namespace filter", call: `endpointsFor({ namespace: "shop", selector: { app: "api", tier: "be" }, targetPort: "http" }, [{ name: "a", namespace: "shop", labels: { app: "api", tier: "be" }, ip: "1.1.1.1", ready: true, ports: { http: 8080 } }, { name: "b", namespace: "shop", labels: { app: "api", tier: "be", v: "2" }, ip: "1.1.1.2", ready: false, ports: { http: 9090 } }, { name: "c", namespace: "dev", labels: { app: "api", tier: "be" }, ip: "1.1.1.3", ready: true, ports: { http: 8080 } }, { name: "d", namespace: "shop", labels: { app: "api" }, ip: "1.1.1.4", ready: true, ports: { http: 8080 } }])`, expected: { ready: ["1.1.1.1:8080"], notReady: ["1.1.1.2:9090"] } },
        { description: "skips pods without IP or missing named port", call: `endpointsFor({ namespace: "n", selector: { app: "x" }, targetPort: "grpc" }, [{ name: "a", namespace: "n", labels: { app: "x" }, ip: "", ready: false, ports: { grpc: 50051 } }, { name: "b", namespace: "n", labels: { app: "x" }, ip: "2.2.2.2", ready: true, ports: { http: 80 } }, { name: "c", namespace: "n", labels: { app: "x" }, ip: "2.2.2.3", ready: true, ports: { grpc: 50051 } }])`, expected: { ready: ["2.2.2.3:50051"], notReady: [] } },
        { description: "empty selector selects nothing", call: `endpointsFor({ namespace: "n", selector: {}, targetPort: 80 }, [{ name: "a", namespace: "n", labels: { app: "x" }, ip: "3.3.3.3", ready: true, ports: {} }])`, expected: { ready: [], notReady: [] }, hidden: true },
      ],
      solution: `function endpointsFor(service, pods) {
  const ready = [];
  const notReady = [];
  const wanted = Object.entries(service.selector);
  if (wanted.length === 0) return { ready, notReady }; // selector-less Service

  for (const pod of pods) {
    if (pod.namespace !== service.namespace) continue;
    if (!wanted.every(([key, value]) => pod.labels[key] === value)) continue;
    if (!pod.ip) continue;
    const port = typeof service.targetPort === "number" ? service.targetPort : pod.ports[service.targetPort];
    if (port === undefined) continue;
    (pod.ready ? ready : notReady).push(pod.ip + ":" + port);
  }
  return { ready, notReady };
}`,
      explanation: "This is the EndpointSlice controller's job in miniature: namespace scoping, AND-matching of selector labels (extra Pod labels are fine), per-Pod resolution of named ports, and separating ready from not-ready endpoints so proxies only send new traffic to ready Pods. Selector-less Services exist for manually managed endpoints (e.g. pointing at an external database IP).",
    },
    {
      kind: "self-check",
      id: "write-services",
      title: "Expose a StatefulSet and a public API",
      difficulty: "medium",
      language: "yaml",
      prompt: "Write two Services in namespace `data`: (1) `redis` for a 3-replica Redis StatefulSet (label `app: redis`, port 6379) so that each member gets its own DNS name; (2) `ingest` for a Deployment (label `app: ingest`, container port named `http` = 8080) exposed to the internet on port 443 by a cloud load balancer that must see real client IPs.",
      requirements: ["Headless Service for Redis", "LoadBalancer with Local policy", "Named targetPort"],
      hints: ["Per-member DNS names require `clusterIP: None`.", "Client IP preservation is controlled by `externalTrafficPolicy`."],
      checklist: [
        "`redis` Service has `clusterIP: None`, selector `app: redis` and port 6379",
        "The StatefulSet's `serviceName` would be `redis`, giving names like `redis-0.redis.data.svc.cluster.local`",
        "`ingest` has `type: LoadBalancer` and `externalTrafficPolicy: Local`",
        "`ingest` maps `port: 443` to `targetPort: http`",
        "Both Services set `metadata.namespace: data`",
      ],
      solution: `apiVersion: v1
kind: Service
metadata: { name: redis, namespace: data }
spec:
  clusterIP: None
  selector: { app: redis }
  ports:
    - name: redis
      port: 6379
---
apiVersion: v1
kind: Service
metadata: { name: ingest, namespace: data }
spec:
  type: LoadBalancer
  externalTrafficPolicy: Local
  selector: { app: ingest }
  ports:
    - name: https
      port: 443
      targetPort: http`,
      explanation: "The headless Service gives StatefulSet members stable individual names, which Redis replication and Sentinel need. The LoadBalancer with `Local` policy keeps the original client IP for rate limiting and logging, at the cost of only routing to nodes that run an `ingest` Pod.",
    },
  ],

  quiz: [
    {
      id: "q-svc-none",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "`kubectl describe svc api` shows `Endpoints: <none>`, but Pods are Running. What do you check first?",
      options: ["The CNI plugin", "Whether the Service selector matches the Pod labels and the Pods are Ready", "The NodePort range", "CoreDNS logs"],
      answer: 1,
      explanation: "Empty endpoints mean no Ready Pod in the namespace matches the selector. Fix labels or readiness first.",
    },
    {
      id: "q-svc-dns",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "What is the fully qualified DNS name of Service `orders` in namespace `shop` (default cluster domain)?",
      accepted: ["orders.shop.svc.cluster.local", "orders.shop.svc.cluster.local."],
      explanation: "`<service>.<namespace>.svc.<cluster-domain>`, with `cluster.local` as the default domain.",
    },
    {
      id: "q-svc-ping",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A ClusterIP is assigned to a network interface on one of the nodes, which is why you can always ping it.",
      answer: false,
      explanation: "A ClusterIP is virtual: it only exists as NAT rules for specific ports. ICMP ping usually fails even when the Service works (IPVS mode binds IPs to a dummy interface, but you still should not rely on ping).",
    },
    {
      id: "q-svc-type",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which Service type returns a DNS CNAME to an external hostname without any proxying?",
      options: ["NodePort", "Headless", "ExternalName", "LoadBalancer"],
      answer: 2,
      explanation: "ExternalName Services are DNS aliases; kube-proxy does nothing for them.",
    },
    {
      id: "q-svc-grpc",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "A gRPC client behind a ClusterIP Service sends all traffic to one of five Pods. Why?",
      options: ["The Service has session affinity by default", "kube-proxy balances per connection and gRPC multiplexes all calls over one long-lived HTTP/2 connection", "Four Pods are not ready", "ClusterIP only supports HTTP/1.1"],
      answer: 1,
      explanation: "L4 balancing picks an endpoint per connection. Use a headless Service with client-side balancing or an L7 proxy.",
    },
  ],

  recap: [
    "A Service gives a stable virtual IP and DNS name to the Ready Pods matching its selector in its namespace.",
    "EndpointSlices list endpoints with ready/serving/terminating conditions; kube-proxy turns them into kernel rules.",
    "Types: ClusterIP ⊂ NodePort ⊂ LoadBalancer; plus headless (Pod IPs in DNS) and ExternalName (CNAME).",
    "port → targetPort (number or container port name) → nodePort for node-level exposure.",
    "DNS: `svc.ns.svc.cluster.local`; ndots:5 makes external names slower unless fully qualified.",
  ],

  flashcards: [
    { id: "fc-svc", kind: "definition", front: "Kubernetes Service", back: "Stable virtual IP + DNS name load-balancing to Ready Pods selected by labels." },
    { id: "fc-headless", kind: "concept", front: "Headless Service", back: "`clusterIP: None`; DNS returns Pod IPs, no kube-proxy; per-Pod names with StatefulSets." },
    { id: "fc-etp", kind: "concept", front: "externalTrafficPolicy: Local", back: "Preserves client IP and avoids an extra hop; only nodes with local Pods receive traffic." },
    { id: "fc-noendpoints", kind: "mistake", front: "`Endpoints: <none>`", back: "Selector does not match Ready Pods in the same namespace." },
    { id: "fc-epslice", kind: "syntax", front: "List a Service's EndpointSlices", back: "`kubectl get endpointslices -l kubernetes.io/service-name=<svc>`" },
  ],

  references: [
    { label: "Kubernetes: Service", url: "https://kubernetes.io/docs/concepts/services-networking/service/" },
    { label: "Kubernetes: EndpointSlices", url: "https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/" },
    { label: "Kubernetes: Virtual IPs and Service Proxies", url: "https://kubernetes.io/docs/reference/networking/virtual-ips/" },
    { label: "Kubernetes: DNS for Services and Pods", url: "https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 7: Ingress and Gateway API                                          */
/* -------------------------------------------------------------------------- */

const ingressGateway: Lesson = {
  slug: "ingress-gateway",
  title: "Ingress and the Gateway API: HTTP Routing into the Cluster",
  level: "intermediate",
  minutes: 35,
  summary: "Route external HTTP(S) traffic to Services by host and path with Ingress and its controllers, terminate TLS, and migrate to the role-oriented Gateway API (GatewayClass, Gateway, HTTPRoute).",
  objectives: [
    "Explain why an Ingress needs an Ingress controller and what the controller does",
    "Write host- and path-based routing rules with the correct pathType",
    "Terminate TLS with Secrets and automate certificates with cert-manager",
    "Model the same routing with Gateway API resources and explain the role split",
  ],
  keyConcepts: ["Ingress", "Ingress controller", "IngressClass", "pathType Prefix / Exact", "TLS termination", "cert-manager", "Gateway API", "GatewayClass", "Gateway", "HTTPRoute", "Traffic splitting"],

  what: `A **Service** of type LoadBalancer works at layer 4 (TCP/UDP) and gives each service its own external address. Most applications instead want **one entry point** that routes HTTP requests by **hostname and path**: \`shop.example.com/api\` → \`api\` Service, \`shop.example.com/\` → \`web\` Service, with TLS terminated in one place.

- An **Ingress** is an object describing those HTTP routing rules.
- An **Ingress controller** (Traefik, HAProxy, Contour, cloud controllers such as the AWS Load Balancer Controller or GKE Ingress, and many others) is the reverse proxy that reads Ingress objects and actually routes traffic. Kubernetes ships **no** controller by default.
- The **Gateway API** is the newer, more expressive successor (GA since v1.0 in October 2023): \`GatewayClass\` → \`Gateway\` → \`HTTPRoute\` (plus \`GRPCRoute\`, \`TLSRoute\` …), designed around separate roles for infrastructure and application teams.`,

  why: `Without L7 routing you would need one cloud load balancer and one certificate per service, and would have to implement redirects, header-based routing and canaries in every app.

An Ingress or Gateway centralises:

- **Cost**: one load balancer for many services.
- **TLS**: certificates managed in one place, auto-renewed by cert-manager.
- **Routing**: hosts, paths, headers, weighted traffic splits for canaries.
- **Policy**: rate limits, authentication, WAF integration at the edge.

The Gateway API exists because Ingress was too small: anything beyond host + path routing (rewrites, header matching, traffic splitting, timeouts) required **controller-specific annotations**, which were not portable and gave every app team full control over the shared proxy.`,

  how: `**Ingress flow:**

1. You install a controller (e.g. Traefik). It runs as a Deployment exposed by a LoadBalancer Service, and registers an **IngressClass**.
2. You create an Ingress with \`ingressClassName\` set to that class.
3. The controller watches Ingresses, Services and EndpointSlices, and renders its proxy configuration. Most controllers send traffic **directly to Pod IPs** from EndpointSlices rather than through the ClusterIP, enabling L7 load balancing per request.
4. For TLS, the controller reads the certificate and key from the Secret named in \`spec.tls\`.

**Gateway API flow:**

1. The platform team installs an implementation that provides a **GatewayClass** (like a StorageClass for proxies).
2. The platform team creates a **Gateway**: listeners (ports, protocols, hostnames, TLS certs) and which namespaces may attach routes.
3. App teams create **HTTPRoutes** in their own namespaces that attach to the Gateway via \`parentRefs\` and route to their Services, with matches, filters and weighted backends.
4. Status conditions on each resource (\`Accepted\`, \`Programmed\`, \`ResolvedRefs\`) show whether the configuration took effect.`,

  subtopics: [
    {
      title: "Ingress rules and pathType",
      body: `Each rule has an optional \`host\` (exact like \`shop.example.com\` or a single-label wildcard like \`*.example.com\`) and a list of paths with a **pathType**:

- \`Exact\`: matches the path exactly (\`/login\` does not match \`/login/\`).
- \`Prefix\`: matches by **path elements** split on \`/\`: \`/api\` matches \`/api\`, \`/api/\` and \`/api/v1\`, but **not** \`/apiv2\`.
- \`ImplementationSpecific\`: up to the controller (avoid for portability).

When several paths match, the **longest** matching path wins; on a tie, \`Exact\` beats \`Prefix\`. Requests matching nothing go to \`spec.defaultBackend\` or the controller's default (usually a 404).`,
      code: {
        language: "yaml",
        code: `apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: shop
  namespace: shop
spec:
  ingressClassName: traefik
  tls:
    - hosts: [shop.example.com]
      secretName: shop-tls
  rules:
    - host: shop.example.com
      http:
        paths:
          - path: /api
            pathType: Prefix
            backend: { service: { name: api, port: { name: http } } }
          - path: /
            pathType: Prefix
            backend: { service: { name: web, port: { number: 80 } } }`,
      },
    },
    {
      title: "TLS termination and cert-manager",
      body: `The TLS Secret must be of type \`kubernetes.io/tls\` with \`tls.crt\` and \`tls.key\`, in the **same namespace** as the Ingress. The controller terminates TLS and (by default) forwards plain HTTP to Pods; use mesh mTLS or backend TLS settings if traffic must stay encrypted inside the cluster.

**cert-manager** automates certificates: annotate the Ingress with \`cert-manager.io/cluster-issuer: letsencrypt-prod\` and it solves the ACME challenge, stores the certificate in the referenced Secret and renews it before expiry.`,
    },
    {
      title: "Controllers and the annotation problem",
      body: `Features beyond the Ingress spec (rewrites, timeouts, body size limits, auth, canary weights) are configured through **controller-specific annotations**, e.g. \`traefik.ingress.kubernetes.io/router.middlewares\` or \`alb.ingress.kubernetes.io/scheme\`. Moving to another controller means rewriting them, and any team that can edit an Ingress can change behaviour of the shared proxy.

> [!WARNING]
> In November 2025 the Kubernetes project announced the retirement of the community **ingress-nginx** controller, with best-effort maintenance ending in March 2026. The Ingress **API** itself remains GA and supported, but new projects should prefer a maintained controller or, better, the Gateway API.`,
    },
    {
      title: "Gateway API resources and roles",
      body: `| Resource | Owner | Purpose |
|---|---|---|
| \`GatewayClass\` | Infrastructure provider | Which implementation (controllerName) handles Gateways |
| \`Gateway\` | Platform / cluster operator | Listeners: ports, protocols, hostnames, TLS, which namespaces may attach |
| \`HTTPRoute\` | Application team | Matches (path, headers, query, method), filters (redirects, rewrites, header changes), weighted backendRefs |
| \`ReferenceGrant\` | Owner of the target namespace | Explicitly allows cross-namespace references |

Built-in features that needed annotations with Ingress (header matching, weighted traffic splitting, redirects, URL rewrites, request mirroring) are part of the core spec, so routes are portable across implementations (Envoy Gateway, Istio, Cilium, NGINX Gateway Fabric, Traefik, cloud gateways …).`,
    },
  ],

  syntax: {
    body: "The same routing with the Gateway API, including a 90/10 canary split:",
    code: {
      language: "yaml",
      code: `apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata: { name: public, namespace: infra }
spec:
  gatewayClassName: envoy
  listeners:
    - name: https
      protocol: HTTPS
      port: 443
      hostname: "*.example.com"
      tls:
        mode: Terminate
        certificateRefs: [{ name: wildcard-example-com }]
      allowedRoutes:
        namespaces: { from: Selector, selector: { matchLabels: { gateway-access: "true" } } }
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: { name: shop, namespace: shop }
spec:
  parentRefs: [{ name: public, namespace: infra, sectionName: https }]
  hostnames: ["shop.example.com"]
  rules:
    - matches: [{ path: { type: PathPrefix, value: /api } }]
      backendRefs:
        - { name: api, port: 80, weight: 90 }
        - { name: api-canary, port: 80, weight: 10 }
    - matches: [{ path: { type: PathPrefix, value: / } }]
      backendRefs: [{ name: web, port: 80 }]`,
    },
  },

  examples: [
    {
      id: "host-routing",
      title: "Host-based routing with a default backend",
      level: "basic",
      language: "yaml",
      code: `apiVersion: networking.k8s.io/v1
kind: Ingress
metadata: { name: tenants }
spec:
  ingressClassName: traefik
  defaultBackend:
    service: { name: not-found, port: { number: 80 } }
  rules:
    - host: admin.example.com
      http:
        paths:
          - { path: /, pathType: Prefix, backend: { service: { name: admin, port: { number: 80 } } } }
    - host: "*.example.com"          # any single subdomain, e.g. acme.example.com
      http:
        paths:
          - { path: /, pathType: Prefix, backend: { service: { name: tenant-app, port: { number: 80 } } } }`,
      explanation: "`admin.example.com` matches its exact rule; `acme.example.com` matches the wildcard; `a.b.example.com` does not (wildcards cover exactly one DNS label) and neither does a request with an unknown Host header: both go to the default backend. Exact hosts take precedence over wildcards.",
    },
    {
      id: "prefix-matching",
      title: "Prefix matching by path elements",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Ingress Prefix semantics: compare element by element, split on "/"
function prefixMatches(prefix, path) {
  const want = prefix.split("/").filter(Boolean);
  const got = path.split("/").filter(Boolean);
  return want.every((segment, i) => got[i] === segment);
}

const cases = ["/api", "/api/", "/api/v1/orders", "/apiv2", "/"];
for (const path of cases) {
  console.log(path.padEnd(16), prefixMatches("/api", path));
}
console.log("prefix / matches everything:", prefixMatches("/", "/anything/at/all"));`,
      expectedOutput: `/api             true
/api/            true
/api/v1/orders   true
/apiv2           false
/                false
prefix / matches everything: true`,
      explanation: "A Prefix of `/api` matches whole path segments, so `/apiv2` is excluded: this is different from a naive `startsWith`. The root prefix `/` has zero elements and therefore matches every path, which is why it is used as a catch-all and loses to any longer match.",
    },
    {
      id: "cert-manager",
      title: "Automatic TLS with cert-manager",
      level: "advanced",
      language: "yaml",
      code: `apiVersion: cert-manager.io/v1
kind: ClusterIssuer
metadata: { name: letsencrypt-prod }
spec:
  acme:
    server: https://acme-v02.api.letsencrypt.org/directory
    email: platform@example.com
    privateKeySecretRef: { name: letsencrypt-prod-account }
    solvers:
      - http01:
          ingress: { ingressClassName: traefik }
---
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: shop
  annotations:
    cert-manager.io/cluster-issuer: letsencrypt-prod
spec:
  ingressClassName: traefik
  tls:
    - hosts: [shop.example.com]
      secretName: shop-tls          # cert-manager creates and renews this Secret
  rules:
    - host: shop.example.com
      http:
        paths:
          - { path: /, pathType: Prefix, backend: { service: { name: web, port: { number: 80 } } } }`,
      explanation: "cert-manager notices the annotation, creates a `Certificate` resource, temporarily routes `/.well-known/acme-challenge/...` to its solver Pod to prove domain ownership, and writes the issued certificate into `shop-tls`. It renews well before the 90-day expiry. With Gateway API, cert-manager can watch Gateways in the same way.",
    },
    {
      id: "gateway-roles",
      title: "Real-world: multi-team routing with Gateway API",
      level: "real-world",
      language: "yaml",
      code: `# Platform team: one shared Gateway; only labelled namespaces may attach
# (see the Gateway in the Syntax section)

# Team "payments" in namespace payments
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: { name: payments, namespace: payments }
spec:
  parentRefs: [{ name: public, namespace: infra }]
  hostnames: ["api.example.com"]
  rules:
    - matches:
        - path: { type: PathPrefix, value: /payments }
          headers: [{ name: x-beta-user, value: "true" }]
      backendRefs: [{ name: payments-v2, port: 8080 }]
    - matches: [{ path: { type: PathPrefix, value: /payments } }]
      filters:
        - type: RequestHeaderModifier
          requestHeaderModifier: { add: [{ name: x-route, value: payments-v1 }] }
      backendRefs: [{ name: payments-v1, port: 8080 }]

# kubectl get httproute payments -n payments -o yaml
# status.parents[0].conditions: Accepted=True, ResolvedRefs=True`,
      explanation: "The payments team controls only its routes, in its namespace, for paths it is allowed to serve; it cannot change TLS or listeners. Header matching for beta users and header modification are portable core features rather than annotations. Route status tells the team whether the Gateway accepted the route, which replaces guessing from controller logs.",
    },
  ],

  internals: `### How controllers program the proxy

An Ingress controller is itself a Kubernetes controller: informers on Ingress, IngressClass, Service, EndpointSlice and Secret objects feed a reconcile loop that renders proxy configuration (Envoy xDS, HAProxy maps, Traefik dynamic config) and hot-reloads it. Because most controllers route to **Pod IPs** from EndpointSlices, they balance per request and can do retries and outlier detection that kube-proxy cannot.

### IngressClass

\`IngressClass\` objects (since 1.18) name the controller responsible (\`spec.controller\`) and can be marked default with the \`ingressclass.kubernetes.io/is-default-class\` annotation. The old \`kubernetes.io/ingress.class\` annotation is deprecated in favour of \`spec.ingressClassName\`.

### Gateway API conformance

Gateway API is developed as CRDs outside the core release cycle (install them with the implementation). Features are graded **Core** (must be supported), **Extended** (portable but optional, e.g. request mirroring) and **Implementation-specific**. Implementations publish conformance reports, so you can check which features are actually supported before migrating.

### Cloud load balancers

Cloud controllers (AWS Load Balancer Controller, GKE Gateway controller) program the cloud's managed L7 load balancer instead of running proxies in the cluster, and typically target Pod IPs directly in VPC-native networking.`,

  mistakes: [
    {
      title: "No Ingress controller installed",
      explanation: "An Ingress object alone does nothing. If `kubectl get ingress` shows no ADDRESS, check that a controller is running and that `ingressClassName` matches an existing IngressClass.",
    },
    {
      title: "TLS Secret in the wrong namespace",
      explanation: "Ingress TLS Secrets must live in the Ingress's namespace. The controller silently falls back to a self-signed default certificate otherwise. (Gateway API allows cross-namespace certificate references only with a ReferenceGrant.)",
    },
    {
      title: "Assuming Prefix means startsWith",
      explanation: "`/api` with pathType Prefix does not match `/apiv2`. Conversely, relying on `ImplementationSpecific` regex behaviour ties you to one controller.",
      wrong: { language: "yaml", code: `- path: /api.*\n  pathType: ImplementationSpecific` },
      right: { language: "yaml", code: `- path: /api\n  pathType: Prefix` },
    },
  ],

  bestPractices: [
    "Always set `ingressClassName` (or Gateway `parentRefs`) explicitly; do not rely on defaults.",
    "Automate certificates with cert-manager and redirect HTTP to HTTPS at the edge.",
    "Prefer the Gateway API for new platforms: portable features, role separation and status conditions.",
    "Keep Services behind Ingress/Gateway as ClusterIP; avoid one LoadBalancer per service.",
    "Restrict which namespaces may attach routes to shared Gateways with `allowedRoutes`.",
  ],

  interview: [
    {
      question: "What is the difference between an Ingress and an Ingress controller?",
      answer: "The Ingress is a declarative API object containing HTTP routing rules. The controller is a running proxy (and reconcile loop) that watches Ingress objects and implements them. Without a controller, Ingress objects have no effect.",
      level: "beginner",
    },
    {
      question: "Why was the Gateway API created when Ingress already existed?",
      answer: "Ingress only standardised host/path routing and TLS; everything else lived in non-portable annotations, and one object mixed infrastructure and application concerns. Gateway API splits responsibilities (GatewayClass, Gateway, Routes), adds portable core features (header matching, weighted splits, redirects, rewrites), supports more protocols (gRPC, TCP, TLS) and reports status per route.",
      level: "intermediate",
    },
    {
      question: "How would you run a 10% canary for an HTTP service using only Kubernetes-standard APIs?",
      answer: "With Gateway API: an HTTPRoute rule whose backendRefs point at the stable and canary Services with weights 90 and 10. Shift weights progressively (manually, from CI, or with Argo Rollouts/Flagger) while watching error rates. With Ingress, this requires controller-specific canary annotations.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "ingress-router",
      title: "Implement Ingress path matching",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`route(paths, requestPath)\` that returns the \`backend\` of the winning path, or \`"default-backend"\` if none matches.

Each entry in \`paths\` is \`{ path, pathType, backend }\` with \`pathType\` \`"Exact"\` or \`"Prefix"\`.

- **Exact** matches only if \`requestPath === path\`.
- **Prefix** matches element-wise: split both on \`"/"\` ignoring empty segments; every prefix segment must equal the request segment at the same position. \`"/"\` matches everything.
- The **longest** matching \`path\` (by string length) wins. On a tie, **Exact** beats **Prefix**. If still tied, the earlier entry wins.`,
      requirements: ["Element-wise prefix semantics", "Longest match wins", "Exact beats Prefix on ties", "Default backend fallback"],
      input: `route([{ path: "/", pathType: "Prefix", backend: "web" }, { path: "/api", pathType: "Prefix", backend: "api" }], "/api/v1")`,
      expectedOutput: `"api"`,
      starter: `function route(paths, requestPath) {
  for (const p of paths) {
    if (requestPath.startsWith(p.path)) return p.backend;
  }
  return "default-backend";
}
`,
      hints: [
        "Write `matches(entry)` that handles Exact and Prefix separately.",
        "Prefix: `const a = p.split(\"/\").filter(Boolean)` and the same for the request; then `a.every((s, i) => b[i] === s)`.",
        "Track the best match; replace it when the new path is longer, or equally long and the new one is Exact while the best is Prefix.",
      ],
      tests: [
        { description: "longest prefix wins over /", call: `route([{ path: "/", pathType: "Prefix", backend: "web" }, { path: "/api", pathType: "Prefix", backend: "api" }], "/api/v1")`, expected: "api" },
        { description: "/apiv2 is not under /api", call: `route([{ path: "/", pathType: "Prefix", backend: "web" }, { path: "/api", pathType: "Prefix", backend: "api" }], "/apiv2")`, expected: "web" },
        { description: "Exact beats Prefix of equal length", call: `route([{ path: "/login", pathType: "Prefix", backend: "p" }, { path: "/login", pathType: "Exact", backend: "e" }], "/login")`, expected: "e" },
        { description: "Exact does not match trailing slash", call: `route([{ path: "/login", pathType: "Exact", backend: "e" }], "/login/")`, expected: "default-backend" },
        { description: "nothing matches", call: `route([{ path: "/docs", pathType: "Prefix", backend: "docs" }], "/blog")`, expected: "default-backend", hidden: true },
        { description: "deeper prefix wins", call: `route([{ path: "/api", pathType: "Prefix", backend: "api" }, { path: "/api/admin", pathType: "Prefix", backend: "admin" }], "/api/admin/users")`, expected: "admin", hidden: true },
      ],
      solution: `function route(paths, requestPath) {
  const segments = (p) => p.split("/").filter(Boolean);
  const matches = (entry) => {
    if (entry.pathType === "Exact") return requestPath === entry.path;
    const want = segments(entry.path);
    const got = segments(requestPath);
    return want.every((s, i) => got[i] === s);
  };

  let best = null;
  for (const entry of paths) {
    if (!matches(entry)) continue;
    if (
      best === null ||
      entry.path.length > best.path.length ||
      (entry.path.length === best.path.length && entry.pathType === "Exact" && best.pathType === "Prefix")
    ) {
      best = entry;
    }
  }
  return best ? best.backend : "default-backend";
}`,
      explanation: "This follows the Ingress specification: Prefix compares path elements, the longest matching path takes precedence, and Exact wins ties. Using `startsWith` (as the starter does) both mis-routes `/apiv2` and returns the first match instead of the most specific one, a common source of \"why does /api go to the frontend?\" bugs.",
    },
    {
      kind: "self-check",
      id: "write-httproute",
      title: "Migrate an Ingress to Gateway API",
      difficulty: "medium",
      language: "yaml",
      prompt: "Convert this routing to an HTTPRoute attached to the Gateway `public` in namespace `infra`: host `docs.example.com`; `/v2` (prefix) → Service `docs-v2` port 80; everything else → `docs-v1` port 80; and requests to exactly `/old` should get a 301 redirect to `/v2`.",
      requirements: ["parentRefs to the shared Gateway", "Hostnames", "Three rules: redirect, /v2 and catch-all"],
      hints: ["Redirects use a `RequestRedirect` filter with no backendRefs.", "Exact matches use `type: Exact`."],
      checklist: [
        "`apiVersion: gateway.networking.k8s.io/v1`, `kind: HTTPRoute`",
        "`parentRefs` includes `name: public` and `namespace: infra`",
        "`hostnames: [\"docs.example.com\"]`",
        "A rule matching `{ type: Exact, value: /old }` with a `RequestRedirect` filter (`statusCode: 301`, path replaced with `/v2`)",
        "A `PathPrefix /v2` rule to `docs-v2:80` and a `PathPrefix /` rule to `docs-v1:80`",
      ],
      solution: `apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: docs
  namespace: docs
spec:
  parentRefs:
    - name: public
      namespace: infra
  hostnames: ["docs.example.com"]
  rules:
    - matches: [{ path: { type: Exact, value: /old } }]
      filters:
        - type: RequestRedirect
          requestRedirect:
            statusCode: 301
            path: { type: ReplaceFullPath, replaceFullPath: /v2 }
    - matches: [{ path: { type: PathPrefix, value: /v2 } }]
      backendRefs: [{ name: docs-v2, port: 80 }]
    - matches: [{ path: { type: PathPrefix, value: / } }]
      backendRefs: [{ name: docs-v1, port: 80 }]`,
      explanation: "Redirects are a core HTTPRoute filter, so no controller annotations are needed. Gateway API also uses most-specific-match precedence (Exact over longer prefixes over shorter), so rule order is for readability; the Gateway's `allowedRoutes` must permit the `docs` namespace.",
    },
  ],

  quiz: [
    {
      id: "q-ing-controller",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Creating an Ingress object is enough to route traffic, because Kubernetes ships a built-in Ingress controller.",
      answer: false,
      explanation: "No controller is installed by default. You must deploy one (or use your cloud's) and reference its IngressClass.",
    },
    {
      id: "q-ing-prefix",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "An Ingress has `/shop` (Prefix) → `shop` and `/` (Prefix) → `web`. Where does a request to `/shopping` go?",
      options: ["shop", "web", "default backend", "It is rejected"],
      answer: 1,
      explanation: "Prefix matching is by path element: `shopping` ≠ `shop`, so only `/` matches.",
    },
    {
      id: "q-ing-roles",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In the Gateway API, which resource does an application team typically own?",
      options: ["GatewayClass", "Gateway", "HTTPRoute", "IngressClass"],
      answer: 2,
      explanation: "Routes are application-owned; Gateways belong to platform operators and GatewayClasses to infrastructure providers.",
    },
    {
      id: "q-ing-tls",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "What Secret `type` holds a TLS certificate and key for an Ingress?",
      accepted: ["kubernetes.io/tls"],
      explanation: "TLS Secrets have type `kubernetes.io/tls` with `tls.crt` and `tls.key` data keys.",
    },
    {
      id: "q-ing-split",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which of these are core, portable HTTPRoute capabilities? (Select all that apply)",
      options: ["Weighted backendRefs for traffic splitting", "Header-based matching", "Request redirects", "Web application firewall rules"],
      answers: [0, 1, 2],
      explanation: "Weights, header matches and redirects are core. WAF features are implementation-specific policies.",
    },
  ],

  recap: [
    "Ingress = HTTP routing rules; an Ingress controller (not built in) implements them.",
    "pathType Prefix matches path elements; longest match wins; Exact beats Prefix on ties.",
    "TLS Secrets (`kubernetes.io/tls`) live in the Ingress namespace; cert-manager automates them.",
    "Gateway API (GA since v1.0) splits GatewayClass / Gateway / HTTPRoute by role and adds portable features.",
    "Prefer Gateway API for new platforms; ingress-nginx was retired in 2026.",
  ],

  flashcards: [
    { id: "fc-ing", kind: "definition", front: "Ingress controller", back: "A reverse proxy + reconcile loop that implements Ingress objects; none is installed by default." },
    { id: "fc-prefix", kind: "concept", front: "Does Prefix `/api` match `/apiv2`?", back: "No. Prefix compares whole path elements." },
    { id: "fc-gw-res", kind: "definition", front: "Gateway API core resources", back: "GatewayClass (implementation), Gateway (listeners), HTTPRoute (routing rules), ReferenceGrant (cross-namespace)." },
    { id: "fc-weight", kind: "syntax", front: "Canary 10% with HTTPRoute", back: "`backendRefs: [{name: stable, port: 80, weight: 90}, {name: canary, port: 80, weight: 10}]`" },
  ],

  references: [
    { label: "Kubernetes: Ingress", url: "https://kubernetes.io/docs/concepts/services-networking/ingress/" },
    { label: "Kubernetes: Ingress Controllers", url: "https://kubernetes.io/docs/concepts/services-networking/ingress-controllers/" },
    { label: "Kubernetes: Gateway API", url: "https://kubernetes.io/docs/concepts/services-networking/gateway/" },
    { label: "Gateway API documentation", url: "https://gateway-api.sigs.k8s.io/" },
  ],
};

const networking: Module = {
  slug: "networking",
  title: "Networking: Services, DNS, Ingress and Gateway API",
  level: "intermediate",
  introduction: `Pods come and go, but clients need stable addresses. This module covers how Services and EndpointSlices give Pods stable virtual IPs and DNS names, how kube-proxy and CoreDNS make that work, and how HTTP traffic enters the cluster through Ingress controllers and the Gateway API.`,
  objectives: [
    "Expose workloads inside and outside the cluster with the right Service type",
    "Trace a request through DNS, kube-proxy rules and EndpointSlices",
    "Route HTTP(S) by host and path with Ingress and Gateway API, including TLS",
  ],
  lessons: [services, ingressGateway],
  quiz: [
    {
      id: "m3-k8s-type",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Twelve HTTP microservices must be reachable on `api.example.com/<service>` with one certificate. What is the most appropriate setup?",
      options: ["Twelve LoadBalancer Services", "Twelve NodePort Services", "ClusterIP Services behind one Gateway/Ingress", "Headless Services"],
      answer: 2,
      explanation: "One L7 entry point with path routing and a single certificate is cheaper and simpler than twelve load balancers.",
    },
    {
      id: "m3-k8s-ready",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A Pod that fails its readiness probe stays in the EndpointSlice but marked not ready, and receives no new Service traffic.",
      answer: true,
      explanation: "EndpointSlices keep the endpoint with `ready: false` so proxies stop sending new traffic to it.",
    },
    {
      id: "m3-k8s-dns",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A Pod in namespace `web` calls `http://cart`. Which Service does it reach?",
      options: ["`cart` in `default`", "`cart` in `web`", "Any `cart` Service in the cluster", "None: the full name is required"],
      answer: 1,
      explanation: "The first search domain is `web.svc.cluster.local`, so short names resolve within the Pod's own namespace.",
    },
    {
      id: "m3-k8s-headless",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What does DNS return for a headless Service with three ready Pods?",
      options: ["One ClusterIP", "Three A records, one per Pod IP", "A CNAME", "The node IPs"],
      answer: 1,
      explanation: "Headless Services have no ClusterIP; DNS returns the ready endpoints directly.",
    },
    {
      id: "m3-k8s-path",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which Ingress `pathType` matches `/docs` but not `/docs/`?",
      accepted: ["Exact"],
      explanation: "Exact requires string equality, including the trailing slash.",
    },
  ],
  assignment: {
    title: "Expose a two-tier app end to end",
    brief: "Deploy a `web` frontend and an `api` backend, connect them through Services, and expose them on one hostname with TLS using either an Ingress controller or a Gateway API implementation.",
    requirements: [
      "ClusterIP Services for `web` and `api` using named target ports",
      "The frontend calls the API by its short Service name",
      "One Ingress or HTTPRoute routing `/api` to `api` and `/` to `web`",
      "TLS via cert-manager (a self-signed ClusterIssuer is fine locally)",
      "A headless Service for a 2-replica StatefulSet (e.g. Redis) and a demonstration of per-Pod DNS",
    ],
    acceptanceCriteria: [
      "`/api/health` reaches the API and `/apiv2` does not",
      "Scaling `api` to 0 makes `kubectl describe svc api` show no ready endpoints and the route return 503",
      "`nslookup redis-0.redis` from a debug Pod returns a single Pod IP",
      "You can explain each hop from client to container",
    ],
    stretchGoals: ["Add a 90/10 weighted canary with HTTPRoute and verify the split with 100 requests", "Use `trafficDistribution: PreferClose` on a multi-zone cluster"],
  },
  summary: [
    "Services select Ready Pods by label in their namespace; EndpointSlices record them and kube-proxy routes to them.",
    "ClusterIP, NodePort and LoadBalancer layer on each other; headless and ExternalName are DNS-only.",
    "CoreDNS names are namespace-relative; watch out for ndots with external names.",
    "Ingress needs a controller; Gateway API is the portable, role-oriented successor.",
  ],
};

export default networking;
