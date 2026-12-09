import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Cluster architecture                                             */
/* -------------------------------------------------------------------------- */

const clusterArchitecture: Lesson = {
  slug: "cluster-architecture",
  title: "Cluster Architecture: Control Plane, Nodes and How a Pod Gets Scheduled",
  level: "beginner",
  minutes: 35,
  summary: "Meet the components of a Kubernetes cluster (API server, etcd, scheduler, controller manager, kubelet, kube-proxy, container runtime and CNI) and follow a Pod from kubectl apply to a running container.",
  objectives: [
    "Name each control plane and node component and describe its single responsibility",
    "Explain why every component talks only to the API server, and why etcd is the single source of truth",
    "Trace the path of a Pod from creation to running containers on a node",
    "Explain how the scheduler filters and scores nodes using resource requests",
  ],
  keyConcepts: ["Control plane", "kube-apiserver", "etcd", "kube-scheduler", "kube-controller-manager", "kubelet", "kube-proxy", "CRI / containerd", "CNI", "Allocatable"],

  what: `**Kubernetes** is a system that runs containers across a group of machines (a **cluster**) and keeps them running the way you described.

A cluster has two halves:

- The **control plane**: the "brain". It stores the desired state of the cluster, decides where workloads should run and continuously corrects drift. Its components are the **API server**, **etcd**, the **scheduler** and the **controller manager** (plus an optional cloud controller manager).
- The **worker nodes**: the "muscle". Each node runs a **kubelet** (the node agent), a **container runtime** such as containerd or CRI-O, and usually **kube-proxy** for Service networking. A **CNI plugin** gives every Pod its own IP address.

You never tell a node "start this container". You tell the API server what you want, and the components cooperate to make it true.`,

  why: `Running one container on one machine is easy with Docker. Running hundreds of containers across dozens of machines raises problems that a single host cannot solve:

- **Placement.** Which machine has enough free CPU and memory for this workload?
- **Healing.** A machine dies at 3 a.m.: who restarts its containers elsewhere?
- **Scaling and rollout.** How do you go from 3 to 30 copies, or roll out a new version without downtime?
- **Networking.** How do containers on different machines find and reach each other?

Kubernetes splits these jobs into small, independent components that each watch the shared state and act on it. Understanding which component does what is the foundation for debugging: a Pod stuck in \`Pending\` is a scheduler question, a Pod stuck in \`ContainerCreating\` is a kubelet/runtime/CNI question, and a Service that does not route is a kube-proxy/endpoints question.`,

  how: `Everything flows through the **API server**:

1. You run \`kubectl apply -f deployment.yaml\`. kubectl sends an HTTPS request to the **kube-apiserver**.
2. The API server **authenticates** you, **authorises** the request (RBAC), runs **admission controllers** (which can mutate or reject it), **validates** the object and persists it in **etcd**.
3. The **Deployment controller** (inside kube-controller-manager) is *watching* Deployments. It sees the new one and creates a **ReplicaSet**; the ReplicaSet controller sees that and creates **Pod** objects. These Pods have no node yet (\`spec.nodeName\` is empty).
4. The **kube-scheduler** watches for unscheduled Pods. For each one it **filters** out nodes that cannot run it (not enough allocatable CPU/memory, taints, node selectors, affinity) and **scores** the remaining nodes, then writes a **binding** that sets \`spec.nodeName\`.
5. The **kubelet** on that node watches for Pods bound to it. It asks the **container runtime** (via the Container Runtime Interface, CRI) to create a Pod sandbox; the runtime calls the **CNI plugin** to give the Pod a network interface and IP; then it pulls images and starts the containers.
6. The kubelet reports status (\`Running\`, container states, Pod IP) back to the API server. **kube-proxy** (or the CNI's eBPF data plane) sees the Pod in a Service's endpoints and programs routing rules on each node.

No component calls another directly: each one **watches** the API server and **writes** back to it. That is what makes the system loosely coupled and resilient.`,

  subtopics: [
    {
      title: "kube-apiserver: the front door",
      body: `The API server is the **only** component that reads and writes etcd. It exposes a RESTful API (\`/api/v1/namespaces/default/pods\`, \`/apis/apps/v1/deployments\` …) and supports a **watch** mechanism: clients open a long-lived stream and receive ADDED / MODIFIED / DELETED events. Every request passes through **authentication → authorisation → admission (mutating, then validating) → validation → persistence**.

The API server is stateless, so you can run several replicas behind a load balancer for high availability.`,
    },
    {
      title: "etcd: the source of truth",
      body: `**etcd** is a distributed, strongly consistent key-value store that uses the **Raft** consensus algorithm. Every Kubernetes object is stored there (under keys like \`/registry/pods/default/web-7d9f\`). Each write gets a monotonically increasing **revision**, which Kubernetes exposes as \`metadata.resourceVersion\` and uses for optimistic concurrency and watches.

Raft needs a **majority (quorum)** to accept writes, so etcd clusters use an odd number of members: 3 tolerates 1 failure, 5 tolerates 2. Losing etcd without a backup means losing the cluster's state: back it up with \`etcdctl snapshot save\`.`,
      code: {
        language: "bash",
        code: `# Snapshot etcd (run on a control plane node; paths vary by distribution)
ETCDCTL_API=3 etcdctl snapshot save /backup/etcd-$(date +%F).db \\
  --endpoints=https://127.0.0.1:2379 \\
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \\
  --cert=/etc/kubernetes/pki/etcd/server.crt \\
  --key=/etc/kubernetes/pki/etcd/server.key`,
      },
    },
    {
      title: "kube-scheduler: filter, then score",
      body: `The scheduler only decides **where** a Pod runs; it does not start anything. Its framework runs plugins in phases:

- **Filter** (predicates): drop nodes that cannot run the Pod. \`NodeResourcesFit\` checks that the sum of the Pod's **requests** fits in the node's **allocatable** minus requests already scheduled there. Other filters check taints/tolerations, node affinity, ports and volume topology.
- **Score** (priorities): rank feasible nodes 0–100 per plugin, e.g. \`NodeResourcesFit\` with the \`LeastAllocated\` strategy (spread load) or \`MostAllocated\` (bin-pack), \`ImageLocality\`, \`InterPodAffinity\`.
- **Bind**: write the decision to the API server.

If no node passes the filters, the Pod stays **Pending** with a \`FailedScheduling\` event such as \`0/3 nodes are available: 3 Insufficient cpu\`.

> [!NOTE]
> The scheduler uses **requests**, not actual usage. A node at 5% real CPU can still be "full" if Pods have requested all of its allocatable CPU.`,
    },
    {
      title: "kube-controller-manager and the cloud controller manager",
      body: `The controller manager is one binary running dozens of **controllers**, each a reconciliation loop for one kind of object: Deployment, ReplicaSet, Node (marks nodes NotReady and evicts Pods), Job, EndpointSlice, ServiceAccount, Namespace (cleans up deleted namespaces) and more.

Cloud-specific loops (creating cloud load balancers for \`type: LoadBalancer\` Services, setting node addresses, routes) live in the separate **cloud-controller-manager**, so cloud providers can release independently of Kubernetes.`,
    },
    {
      title: "Node components: kubelet, container runtime, kube-proxy, CNI",
      body: `- **kubelet**: watches Pods assigned to its node, drives the container runtime, runs probes, mounts volumes, enforces resource limits via cgroups and reports node and Pod status. It is the only component that actually *starts containers*.
- **Container runtime**: since Kubernetes **1.24** the kubelet talks only to runtimes implementing the **CRI** (containerd, CRI-O). The old built-in Docker shim (*dockershim*) was removed; images built with Docker still work because they are standard OCI images.
- **kube-proxy**: watches Services and EndpointSlices and programs packet-forwarding rules (iptables, IPVS, or the nftables mode that became GA in 1.33). Some CNIs (e.g. Cilium) replace kube-proxy with eBPF.
- **CNI plugin** (Calico, Cilium, Flannel …): assigns Pod IPs and wires up routing so that **every Pod can reach every other Pod without NAT**: the Kubernetes networking model.`,
    },
  ],

  syntax: {
    body: "You rarely configure the components directly on a managed cluster (EKS, GKE, AKS), but you can inspect them. On kubeadm clusters the control plane runs as *static Pods* in `kube-system`.",
    code: {
      language: "bash",
      code: `kubectl cluster-info                       # API server and CoreDNS endpoints
kubectl get nodes -o wide                  # nodes, versions, internal IPs, runtime
kubectl get pods -n kube-system            # control plane static pods, CoreDNS, CNI, kube-proxy
kubectl describe node worker-1             # Capacity, Allocatable, Allocated resources, Conditions
kubectl get --raw='/readyz?verbose'        # API server health checks
kubectl api-resources                      # every object type the API server knows`,
    },
  },

  examples: [
    {
      id: "describe-node",
      title: "Reading capacity vs allocatable on a node",
      level: "basic",
      language: "text",
      code: `$ kubectl describe node worker-1
...
Capacity:
  cpu:                4
  memory:             16374584Ki
  pods:               110
Allocatable:
  cpu:                3800m
  memory:             15223608Ki
  pods:               110
...
Allocated resources:
  Resource           Requests      Limits
  --------           --------      ------
  cpu                3100m (81%)   6 (157%)
  memory             9Gi (61%)     14Gi (96%)`,
      explanation: "**Capacity** is the raw machine size. **Allocatable** is what is left for Pods after reserving resources for the OS and Kubernetes daemons (`--system-reserved`, `--kube-reserved`) and the eviction threshold. The scheduler compares new Pod requests against `Allocatable − sum(requests)`: here only 700m CPU is left, so a Pod requesting `1` CPU will not be placed on this node even if actual usage is low. Limits can exceed 100% (overcommit) because limits are not used for scheduling.",
    },
    {
      id: "pod-journey",
      title: "Watching the components hand a Pod along",
      level: "intermediate",
      language: "text",
      code: `$ kubectl run web --image=nginx:1.27
$ kubectl get events --sort-by=.metadata.creationTimestamp
REASON      OBJECT     MESSAGE
Scheduled   pod/web    Successfully assigned default/web to worker-2      # kube-scheduler
Pulling     pod/web    Pulling image "nginx:1.27"                          # kubelet -> runtime
Pulled      pod/web    Successfully pulled image "nginx:1.27" in 3.1s
Created     pod/web    Created container: web
Started     pod/web    Started container web`,
      explanation: "Events are objects too, written by the component that did the work. `Scheduled` comes from the scheduler (it set `spec.nodeName`); `Pulling`, `Created` and `Started` come from the kubelet on worker-2. If a Pod is stuck, the last event tells you which component stopped making progress.",
    },
    {
      id: "scheduler-model",
      title: "A miniature scheduler: filter by requests, score by free CPU",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Units: CPU in millicores, memory in MiB.
const nodes = [
  { name: "node-a", allocatable: { cpu: 2000, memory: 4096 }, requested: { cpu: 1500, memory: 1024 } },
  { name: "node-b", allocatable: { cpu: 4000, memory: 8192 }, requested: { cpu: 1000, memory: 7680 } },
  { name: "node-c", allocatable: { cpu: 4000, memory: 8192 }, requested: { cpu: 2500, memory: 2048 } },
];

function fits(node, pod) {
  return (
    node.requested.cpu + pod.cpu <= node.allocatable.cpu &&
    node.requested.memory + pod.memory <= node.allocatable.memory
  );
}

// LeastAllocated-style score: share of CPU and memory still free after placing the pod
function score(node, pod) {
  const cpuFree = (node.allocatable.cpu - node.requested.cpu - pod.cpu) / node.allocatable.cpu;
  const memFree = (node.allocatable.memory - node.requested.memory - pod.memory) / node.allocatable.memory;
  return Math.round(((cpuFree + memFree) / 2) * 100);
}

const pod = { name: "api", cpu: 1000, memory: 1024 };
for (const node of nodes) {
  console.log(node.name, fits(node, pod) ? "feasible, score " + score(node, pod) : "filtered out");
}`,
      expectedOutput: `node-a filtered out
node-b filtered out
node-c feasible, score 38`,
      explanation: "node-a fails the CPU filter (1500m + 1000m > 2000m). node-b has plenty of CPU but only 512 MiB of memory left, so it fails the memory filter: **every** requested resource must fit. node-c passes: after placement it keeps (4000 − 2500 − 1000) / 4000 = 12.5% of its CPU and (8192 − 2048 − 1024) / 8192 = 62.5% of its memory free, an average of 37.5%, rounded to 38. With several feasible nodes, the highest score wins.",
    },
    {
      id: "static-pod",
      title: "Real-world: the control plane as static Pods (kubeadm)",
      level: "real-world",
      language: "yaml",
      filename: "/etc/kubernetes/manifests/kube-scheduler.yaml (excerpt)",
      code: `apiVersion: v1
kind: Pod
metadata:
  name: kube-scheduler
  namespace: kube-system
spec:
  hostNetwork: true
  priorityClassName: system-node-critical
  containers:
    - name: kube-scheduler
      image: registry.k8s.io/kube-scheduler:v1.33.2
      command:
        - kube-scheduler
        - --kubeconfig=/etc/kubernetes/scheduler.conf
        - --leader-elect=true
      livenessProbe:
        httpGet: { host: 127.0.0.1, path: /livez, port: 10259, scheme: HTTPS }`,
      explanation: "On kubeadm clusters the kubelet reads manifests from `/etc/kubernetes/manifests` and runs them as **static Pods** without needing the scheduler (chicken-and-egg). `--leader-elect=true` matters for HA: when you run three schedulers or controller managers, they compete for a **Lease** object and only the leader acts; the others take over if it stops renewing the lease. Managed services (EKS, GKE, AKS) hide the control plane entirely.",
    },
  ],

  visualization: {
    id: "k8s-cluster",
    caption: "Create a Pod and watch it travel: stored by the API server, picked up by the scheduler, bound to a node, started by that node's kubelet. Try adding a Pod whose CPU request is larger than any node's free allocatable CPU and observe it stay Pending.",
  },

  internals: `### Watches, informers and resourceVersion

Controllers do not poll. Client libraries (client-go) use **informers**: they LIST all objects once, then WATCH from the returned \`resourceVersion\`, keeping a local in-memory **cache**. Events are put on a **work queue**, and the controller processes object *keys* from that queue. This design means the API server serves mostly cheap watch streams, and controllers can read from their cache without hitting etcd.

### Optimistic concurrency

Every update must include the object's current \`resourceVersion\`. If someone else changed the object in between, the API server returns **409 Conflict** and the client re-reads and retries. There are no locks.

### Leader election

Controller manager and scheduler replicas coordinate through a \`coordination.k8s.io/v1\` **Lease** object in \`kube-system\`. Only the holder acts; if it fails to renew within the lease duration, another replica acquires it.

### The scheduler's queue

Unschedulable Pods go to an *unschedulable queue* and are retried when the cluster changes (a node is added, a Pod is deleted) rather than in a tight loop. **Preemption** can evict lower-priority Pods (by \`PriorityClass\`) to make room for a higher-priority Pending Pod.

> [!NOTE]
> Exact scoring weights and default plugins change between releases; the stable concept is *filter on hard constraints, score on preferences, bind*.`,

  mistakes: [
    {
      title: "Thinking the scheduler looks at real CPU usage",
      explanation: "Placement is based on **requests**. Pods without requests count as zero and can be packed onto an already busy node; Pods with huge requests can stay Pending on an idle cluster. Set realistic requests based on observed usage.",
      wrong: { language: "yaml", code: `containers:\n  - name: api\n    image: shop/api:2.4.1\n    # no resources: scheduler assumes 0 CPU / 0 memory` },
      right: { language: "yaml", code: `containers:\n  - name: api\n    image: shop/api:2.4.1\n    resources:\n      requests: { cpu: 250m, memory: 256Mi }\n      limits:   { memory: 512Mi }` },
    },
    {
      title: "Running an even number of etcd members",
      explanation: "A 4-member etcd cluster needs 3 for quorum and tolerates only 1 failure, the same as 3 members, while adding more replication cost. Use 3 or 5 members, and back etcd up regularly.",
    },
    {
      title: "Talking to nodes directly to fix things",
      explanation: "Starting containers by hand with `crictl` or `docker` on a node bypasses the API server: the kubelet does not know about them and the cluster state no longer reflects reality. Always change state through the API (kubectl, GitOps).",
    },
  ],

  bestPractices: [
    "Run the control plane highly available: 3+ API servers behind a load balancer and 3 or 5 etcd members, or use a managed control plane.",
    "Back up etcd on a schedule and practise restoring it; encrypt Secrets at rest in etcd.",
    "Set CPU and memory requests on every container so the scheduler can make meaningful decisions.",
    "Use `kubectl describe` and events first when debugging: they tell you which component stopped making progress.",
    "Keep node components (kubelet) within the supported version skew of the API server (kubelet may be up to three minor versions older, never newer).",
  ],

  interview: [
    {
      question: "Walk me through what happens when you run `kubectl apply` on a Deployment.",
      answer: "kubectl sends the object to the API server, which authenticates, authorises (RBAC), runs mutating and validating admission, validates and stores it in etcd. The Deployment controller sees it via a watch and creates a ReplicaSet; the ReplicaSet controller creates Pods with no node. The scheduler filters and scores nodes and binds each Pod. The kubelet on the chosen node sees the binding, calls the CRI runtime to create the sandbox (CNI assigns an IP), pulls images and starts containers, then reports status back. kube-proxy updates Service routing once the Pod is Ready.",
      level: "intermediate",
    },
    {
      question: "Why does only the API server talk to etcd?",
      answer: "It centralises authentication, authorisation, admission, validation and versioning in one place, lets etcd's schema change without touching every component, and allows watches to be served from the API server's watch cache instead of etcd. All other components are clients of the API, which keeps them decoupled and replaceable.",
      level: "intermediate",
    },
    {
      question: "A Pod has been Pending for 10 minutes. How do you investigate?",
      answer: "`kubectl describe pod` and look at the Events: `FailedScheduling` messages state the reason per node (Insufficient cpu/memory, untolerated taint, node affinity mismatch, unbound PVC). Compare requests with `kubectl describe node` Allocatable and Allocated resources. Fix by lowering requests, adding nodes (or letting the cluster autoscaler do so), adding tolerations or fixing the PVC.",
      level: "beginner",
    },
    {
      question: "What changed when dockershim was removed in Kubernetes 1.24?",
      answer: "The kubelet stopped shipping built-in support for Docker Engine and now talks only to CRI runtimes such as containerd or CRI-O. Images built with Docker are OCI images and run unchanged; what broke were things that relied on the Docker socket on nodes (e.g. Docker-in-Docker builds mounting /var/run/docker.sock). cri-dockerd exists as an external adapter if Docker Engine is really needed.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "mini-scheduler",
      title: "Write a resource-aware scheduler",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`schedule(nodes, pods)\` that places pods **in order** and returns an object mapping each pod name to a node name, or \`null\` if the pod stays Pending.

- Each node is \`{ name, cpu, memory }\` (allocatable, millicores and MiB). Each pod is \`{ name, cpu, memory }\` (requests).
- **Filter:** a node is feasible only if both its remaining CPU and remaining memory are ≥ the pod's requests.
- **Score:** among feasible nodes, choose the one with the **most remaining CPU after placement**. On a tie, choose the node that appears first in \`nodes\`.
- Placing a pod reduces that node's remaining resources for later pods. Do not mutate the input arrays.`,
      requirements: ["Process pods in the given order", "Check both CPU and memory", "Break ties by node order", "Return null for unschedulable pods"],
      input: `schedule([{ name: "a", cpu: 1000, memory: 1024 }, { name: "b", cpu: 2000, memory: 512 }], [{ name: "p1", cpu: 500, memory: 768 }])`,
      expectedOutput: `{ p1: "a" }`,
      starter: `function schedule(nodes, pods) {
  const result = {};
  // Track remaining resources per node, then for each pod:
  // 1. filter feasible nodes  2. pick the best score  3. subtract the requests
  for (const pod of pods) {
    result[pod.name] = nodes[0].name;
  }
  return result;
}
`,
      hints: [
        "Start by copying each node into `{ name, cpu, memory }` of *remaining* resources so you never mutate the input.",
        "For each pod, `filter` the remaining-resource list by `cpu >= pod.cpu && memory >= pod.memory`.",
        "Pick the best with a loop that only replaces the current best when `remainingCpu - pod.cpu` is strictly greater; that keeps the first node on ties. Then subtract the pod's requests from the chosen node.",
      ],
      tests: [
        { description: "memory filter excludes the CPU-rich node", call: `schedule([{ name: "a", cpu: 1000, memory: 1024 }, { name: "b", cpu: 2000, memory: 512 }], [{ name: "p1", cpu: 500, memory: 768 }])`, expected: { p1: "a" } },
        { description: "picks the node with most CPU left", call: `schedule([{ name: "a", cpu: 1000, memory: 4096 }, { name: "b", cpu: 3000, memory: 4096 }], [{ name: "p1", cpu: 500, memory: 100 }])`, expected: { p1: "b" } },
        { description: "earlier placements consume capacity", call: `schedule([{ name: "a", cpu: 2000, memory: 4096 }, { name: "b", cpu: 2000, memory: 4096 }], [{ name: "p1", cpu: 1500, memory: 100 }, { name: "p2", cpu: 1500, memory: 100 }, { name: "p3", cpu: 1500, memory: 100 }])`, expected: { p1: "a", p2: "b", p3: null } },
        { description: "tie goes to the first node", call: `schedule([{ name: "x", cpu: 1000, memory: 1000 }, { name: "y", cpu: 1000, memory: 1000 }], [{ name: "p", cpu: 100, memory: 100 }])`, expected: { p: "x" } },
        { description: "exact fit is allowed", call: `schedule([{ name: "n", cpu: 500, memory: 256 }], [{ name: "p", cpu: 500, memory: 256 }, { name: "q", cpu: 1, memory: 1 }])`, expected: { p: "n", q: null }, hidden: true },
      ],
      solution: `function schedule(nodes, pods) {
  const remaining = nodes.map((n) => ({ name: n.name, cpu: n.cpu, memory: n.memory }));
  const result = {};
  for (const pod of pods) {
    let best = null;
    for (const node of remaining) {
      const feasible = node.cpu >= pod.cpu && node.memory >= pod.memory; // filter
      if (!feasible) continue;
      if (best === null || node.cpu - pod.cpu > best.cpu - pod.cpu) best = node; // score
    }
    if (best === null) {
      result[pod.name] = null; // Pending: FailedScheduling
      continue;
    }
    best.cpu -= pod.cpu; // bind: the node's free allocatable shrinks
    best.memory -= pod.memory;
    result[pod.name] = best.name;
  }
  return result;
}`,
      explanation: "This mirrors the real scheduler's phases. Filtering enforces hard constraints (every requested resource must fit), scoring expresses a preference (spread CPU load, like the LeastAllocated strategy), and binding updates the bookkeeping so the next decision sees the new state. The real scheduler also keeps an in-memory cache of what it has assumed is bound, for exactly the same reason.",
    },
    {
      kind: "self-check",
      id: "trace-component",
      title: "Which component is responsible?",
      difficulty: "easy",
      language: "text",
      prompt: `For each symptom, name the component most likely responsible and the first command you would run.

1. \`kubectl get pods\` hangs and then fails with \`connection refused\`.
2. A new Pod shows \`Pending\` with event \`0/4 nodes are available: 4 Insufficient memory\`.
3. A Pod is assigned to a node but stays in \`ContainerCreating\` with \`failed to set up sandbox container network\`.
4. You scale a Deployment from 2 to 5, but no new Pods appear at all.`,
      requirements: ["Name one component per symptom", "Give a concrete first diagnostic command"],
      hints: ["Ask: did the request reach the cluster? Was the Pod created? Was it bound? Was it started?", "ContainerCreating means the node accepted the Pod; think about what the kubelet delegates to."],
      checklist: [
        "1 → kube-apiserver unreachable (or wrong kubeconfig): `kubectl cluster-info`, check the API endpoint/load balancer",
        "2 → kube-scheduler working as designed, cluster lacks capacity: `kubectl describe pod` and `kubectl describe nodes` (Allocatable vs Allocated)",
        "3 → CNI plugin via kubelet/container runtime: check CNI Pods in kube-system (`kubectl get pods -n kube-system`) and kubelet logs",
        "4 → controller manager (Deployment/ReplicaSet controllers) not running or a quota/admission rejecting Pods: `kubectl describe rs` events and `kubectl get pods -n kube-system`",
      ],
      solution: "1: API server (or kubeconfig) problem. 2: scheduler correctly refusing; add capacity or reduce requests. 3: CNI failure when the runtime sets up the Pod sandbox. 4: ReplicaSet controller not creating Pods: either kube-controller-manager is down or Pod creation is rejected (check ReplicaSet events, e.g. `exceeded quota`).",
      explanation: "Kubernetes is a pipeline of independent components. Locating the stage where progress stops (request, object creation, scheduling, node start-up) narrows the search to one component.",
    },
  ],

  quiz: [
    {
      id: "q-arch-etcd",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which component is the only one that reads from and writes to etcd?",
      options: ["kubelet", "kube-scheduler", "kube-apiserver", "kube-controller-manager"],
      answer: 2,
      explanation: "All other components are API clients. The API server is the single gateway to etcd, applying authentication, authorisation, admission and validation.",
    },
    {
      id: "q-arch-scheduler",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "The kube-scheduler starts containers on the node it selects.",
      answer: false,
      explanation: "The scheduler only writes a binding (`spec.nodeName`). The kubelet on that node starts the containers via the container runtime.",
    },
    {
      id: "q-arch-requests",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A node has 4000m allocatable CPU, Pods on it request 3600m in total, and actual CPU usage is 10%. A new Pod requests 500m CPU. What happens?",
      options: ["It is scheduled there because real usage is low", "The node is filtered out because 3600m + 500m > 4000m", "It is scheduled and then evicted", "The kubelet rejects it after it starts"],
      answer: 1,
      optionNotes: ["The scheduler ignores real usage; it compares requests with allocatable.", null, "Nothing is scheduled to this node in the first place.", "The scheduler never binds it to this node."],
      explanation: "Scheduling is based on the sum of requests vs allocatable. Over-requesting wastes capacity even when nodes are idle.",
    },
    {
      id: "q-arch-etcd-quorum",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "A 5-member etcd cluster can tolerate the failure of how many members while still accepting writes? (number)",
      accepted: ["2", "two"],
      explanation: "Quorum is a majority: 3 of 5. Two members can fail and the remaining three still form a majority.",
    },
    {
      id: "q-arch-node-components",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which components run on every worker node in a typical cluster? (Select all that apply)",
      options: ["kubelet", "container runtime (e.g. containerd)", "etcd", "kube-proxy (or a CNI replacement)", "kube-scheduler"],
      answers: [0, 1, 3],
      explanation: "Worker nodes run the kubelet, a CRI runtime and usually kube-proxy, plus CNI agents. etcd and the scheduler are control plane components.",
    },
  ],

  recap: [
    "Control plane = API server + etcd + scheduler + controller manager (+ cloud controller manager).",
    "Nodes run the kubelet, a CRI container runtime, kube-proxy and a CNI plugin.",
    "Every component watches and writes through the API server; only the API server touches etcd.",
    "The scheduler filters nodes on hard constraints (requests vs allocatable, taints, affinity), scores the rest and binds.",
    "The kubelet is the only component that starts containers; it reports status back to the API.",
    "Since 1.24, Kubernetes uses CRI runtimes (containerd, CRI-O); dockershim is gone.",
  ],

  flashcards: [
    { id: "fc-apiserver", kind: "definition", front: "What does kube-apiserver do?", back: "Exposes the Kubernetes API, authenticates/authorises/admits/validates requests, persists objects to etcd and serves watches." },
    { id: "fc-etcd", kind: "concept", front: "Why do etcd clusters use 3 or 5 members?", back: "Raft needs a majority for writes. Odd sizes maximise failure tolerance per member: 3 tolerates 1, 5 tolerates 2." },
    { id: "fc-sched", kind: "concept", front: "The two main scheduler phases?", back: "**Filter** infeasible nodes (requests vs allocatable, taints, affinity), then **score** feasible nodes and bind to the best." },
    { id: "fc-kubelet", kind: "definition", front: "What is the kubelet?", back: "The node agent: watches Pods bound to its node, drives the CRI runtime, runs probes, mounts volumes and reports status." },
    { id: "fc-pending", kind: "mistake", front: "Pod Pending with `Insufficient cpu` but nodes are idle. Why?", back: "Scheduling uses **requests**, not usage. Existing Pods have requested the allocatable CPU." },
  ],

  references: [
    { label: "Kubernetes: Cluster Architecture", url: "https://kubernetes.io/docs/concepts/architecture/" },
    { label: "Kubernetes: Components", url: "https://kubernetes.io/docs/concepts/overview/components/" },
    { label: "Kubernetes: Scheduling Framework", url: "https://kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/" },
    { label: "Kubernetes: Operating etcd clusters", url: "https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: The declarative model and reconciliation                         */
/* -------------------------------------------------------------------------- */

const declarativeModel: Lesson = {
  slug: "declarative-model",
  title: "The Declarative Model: Objects, Spec vs Status, Labels and Reconciliation Loops",
  level: "beginner",
  minutes: 30,
  summary: "Understand Kubernetes objects, the split between desired spec and observed status, how controllers reconcile the two, and how labels and selectors connect objects.",
  objectives: [
    "Read and write the four top-level fields of any Kubernetes manifest",
    "Distinguish spec (desired state) from status (observed state)",
    "Explain level-triggered reconciliation and why it makes Kubernetes self-healing",
    "Use labels, selectors, annotations and owner references correctly",
    "Choose between imperative commands, client-side apply and server-side apply",
  ],
  keyConcepts: ["Object", "apiVersion / kind / metadata / spec", "status", "Reconciliation loop", "Level-triggered", "Labels and selectors", "Annotations", "ownerReferences", "kubectl apply", "Server-side apply"],

  what: `Every thing you manage in Kubernetes (a Pod, a Deployment, a Service, a ConfigMap) is an **object**: a record stored by the API server that describes **what you want**. You write objects as YAML (or JSON) **manifests**.

Most objects have two key parts:

- **\`spec\`**: the *desired state* that you write ("I want 3 replicas of image \`shop/api:2.4.1\`").
- **\`status\`**: the *observed state* that controllers write ("2 replicas are ready").

A **controller** runs a loop that compares the two and acts to make reality match the spec. This is the **declarative model**: you describe the destination, not the steps.`,

  why: `Imperative scripts ("start 3 containers, then if one dies start another…") break as soon as reality diverges from what the script expected: a node fails, someone deletes a Pod, a rollout is interrupted halfway.

With a declarative model:

- **Self-healing is automatic.** If a Pod disappears, the controller sees "want 3, have 2" and creates one, whatever the cause.
- **Configuration lives in Git.** Manifests can be reviewed, diffed and re-applied; applying the same file twice is safe (idempotent).
- **Automation composes.** Higher-level controllers (Deployments, HPAs, operators) simply edit the spec of lower-level objects and let other controllers do the work.

This is the core idea behind GitOps tools like Argo CD and Flux, which continuously apply manifests from a repository.`,

  how: `A controller's reconciliation loop is conceptually:

\`\`\`text
forever:
  desired  = read spec from the API (via informer cache)
  observed = read current state (child objects, external systems)
  if observed != desired:
      take ONE step toward desired (create, delete, update)
  write status
\`\`\`

Key properties:

1. **Level-triggered, not edge-triggered.** The controller reacts to the *current difference*, not to the event that caused it. A missed event does not matter: the next resync sees the same difference and fixes it.
2. **Idempotent actions.** Running the loop twice with the same state produces no extra changes.
3. **Ownership.** Objects created by a controller carry an \`ownerReference\` to their parent (Pod → ReplicaSet → Deployment). The **garbage collector** deletes children when their owner is deleted.
4. **Selection by labels.** A ReplicaSet does not keep a list of its Pods: it *counts the Pods whose labels match its selector*. Services find their Pods the same way.`,

  subtopics: [
    {
      title: "Anatomy of a manifest",
      body: `Every manifest has four top-level fields:

- \`apiVersion\`: the API group and version (\`v1\` for core objects such as Pod/Service/ConfigMap, \`apps/v1\` for Deployments, \`networking.k8s.io/v1\` for Ingress).
- \`kind\`: the object type.
- \`metadata\`: \`name\`, \`namespace\`, \`labels\`, \`annotations\`; plus server-set fields like \`uid\`, \`resourceVersion\`, \`generation\` and \`creationTimestamp\`.
- \`spec\`: the desired state (shape depends on the kind).

Use \`kubectl explain deployment.spec.strategy\` to read the schema for any field offline.`,
      code: {
        language: "yaml",
        code: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
  namespace: shop
  labels:
    app.kubernetes.io/name: api
    app.kubernetes.io/part-of: shop
  annotations:
    team.example.com/owner: "payments"
spec:
  replicas: 3
  selector:
    matchLabels:
      app.kubernetes.io/name: api
  template:
    metadata:
      labels:
        app.kubernetes.io/name: api
    spec:
      containers:
        - name: api
          image: ghcr.io/example/api:2.4.1`,
      },
    },
    {
      title: "Spec, status, generation and observedGeneration",
      body: `\`metadata.generation\` increments every time the **spec** changes. Controllers copy the generation they last acted on into \`status.observedGeneration\`. If \`observedGeneration < generation\`, the controller has not processed your latest change yet. This is how \`kubectl rollout status\` knows whether a rollout reflects your newest edit.

Status also carries **conditions**, a list of \`{ type, status, reason, message, lastTransitionTime }\` (e.g. Deployment \`Available=True\`, \`Progressing=True\`).`,
    },
    {
      title: "Labels, selectors and annotations",
      body: `**Labels** are short key/value pairs used for *identification and selection*. **Selectors** query them:

- Equality-based: \`app=api,tier!=cache\`
- Set-based: \`env in (prod,staging)\`, \`!canary\`, \`matchExpressions\` in YAML

**Annotations** are for non-identifying metadata (build URLs, checksums, tool configuration such as \`kubectl.kubernetes.io/last-applied-configuration\`). They cannot be used in selectors and can hold larger values.

Use the recommended \`app.kubernetes.io/*\` labels (name, instance, version, component, part-of, managed-by) so tools can understand your objects.`,
      code: {
        language: "bash",
        code: `kubectl get pods -l 'app.kubernetes.io/name=api,env in (prod,staging)'
kubectl get pods --show-labels
kubectl label pod api-7d9f-x2k tier=backend      # add a label
kubectl label pod api-7d9f-x2k tier-             # remove it`,
      },
    },
    {
      title: "Imperative, client-side apply and server-side apply",
      body: `- **Imperative commands** (\`kubectl create\`, \`kubectl scale\`, \`kubectl set image\`) are fine for experiments but leave no record in Git.
- **Client-side apply** (\`kubectl apply -f\`) computes a three-way merge between your file, the live object and the \`last-applied-configuration\` annotation, so fields you removed from the file are removed from the object.
- **Server-side apply** (\`kubectl apply --server-side\`, GA since 1.22) moves merging into the API server and tracks **field ownership** in \`metadata.managedFields\`. If two managers (you and an HPA, say) set the same field, the API server reports a **conflict** instead of silently overwriting. Controllers and GitOps tools increasingly use it.

Use \`kubectl diff -f\` before applying to preview changes.`,
    },
  ],

  syntax: {
    body: "The declarative workflow is: write manifests, diff, apply, watch status.",
    code: {
      language: "bash",
      code: `kubectl explain deployment.spec --recursive | less   # schema reference
kubectl diff -f k8s/                                   # preview what would change
kubectl apply -f k8s/                                  # create or update (idempotent)
kubectl apply --server-side --field-manager=ci -f k8s/ # server-side apply
kubectl get deployment api -o yaml                     # see spec AND status
kubectl get deployment api -o jsonpath='{.status.readyReplicas}'
kubectl delete -f k8s/                                 # delete what the files describe`,
    },
  },

  examples: [
    {
      id: "spec-status",
      title: "Reading spec vs status on a live object",
      level: "basic",
      language: "yaml",
      code: `# kubectl get deployment api -o yaml (trimmed)
metadata:
  name: api
  generation: 7
spec:
  replicas: 3                 # what you asked for
status:
  observedGeneration: 7       # controller has seen generation 7
  replicas: 3
  updatedReplicas: 3
  readyReplicas: 2            # what is true right now
  availableReplicas: 2
  conditions:
    - type: Available
      status: "True"
    - type: Progressing
      status: "True"
      reason: NewReplicaSetAvailable`,
      explanation: "You own `spec`; controllers own `status`. Here the controller has processed the latest spec (`observedGeneration == generation`), but only 2 of 3 Pods are ready, perhaps one is still starting or failing its readiness probe. The difference between spec and status is exactly what the controller is working on.",
    },
    {
      id: "reconcile-sim",
      title: "Simulating a level-triggered reconciliation loop",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const desired = { replicas: 3 };
let pods = ["web-a"];          // observed: only one pod exists
let nextId = 0;
const names = ["web-b", "web-c", "web-d", "web-e"];

function reconcile() {
  const diff = desired.replicas - pods.length;
  if (diff > 0) {
    const created = names[nextId++];
    pods.push(created);          // one step at a time
    return "created " + created;
  }
  if (diff < 0) {
    const removed = pods.pop();
    return "deleted " + removed;
  }
  return "in sync";
}

for (let tick = 1; tick <= 3; tick++) console.log(tick, reconcile(), pods.length);

// Something external deletes a pod (node failure, kubectl delete...)
pods = pods.filter((p) => p !== "web-b");
console.log("disruption: web-b gone");
console.log(4, reconcile(), pods.length);

desired.replicas = 2;            // user scales down
console.log(5, reconcile(), pods.length);
console.log(6, reconcile(), pods.length);`,
      expectedOutput: `1 created web-b 2
2 created web-c 3
3 in sync 3
disruption: web-b gone
4 created web-d 3
5 deleted web-d 2
6 in sync 2`,
      explanation: "The loop never asks *why* the state differs, it only compares desired with observed and takes a step. The same code handles initial creation, recovery from a failure and a scale-down. Once in sync, it does nothing: that idempotence is what makes it safe to run the loop again and again.",
    },
    {
      id: "selector-match",
      title: "How a selector decides membership",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Kubernetes LabelSelector semantics: matchLabels AND all matchExpressions
function matches(selector, labels) {
  for (const [k, v] of Object.entries(selector.matchLabels || {})) {
    if (labels[k] !== v) return false;
  }
  for (const e of selector.matchExpressions || []) {
    const has = Object.prototype.hasOwnProperty.call(labels, e.key);
    if (e.operator === "In" && !(has && e.values.includes(labels[e.key]))) return false;
    if (e.operator === "NotIn" && has && e.values.includes(labels[e.key])) return false;
    if (e.operator === "Exists" && !has) return false;
    if (e.operator === "DoesNotExist" && has) return false;
  }
  return true;
}

const selector = {
  matchLabels: { app: "api" },
  matchExpressions: [{ key: "env", operator: "In", values: ["prod", "staging"] }, { key: "canary", operator: "DoesNotExist" }],
};

const pods = [
  { name: "api-1", labels: { app: "api", env: "prod" } },
  { name: "api-2", labels: { app: "api", env: "dev" } },
  { name: "api-3", labels: { app: "api", env: "staging", canary: "true" } },
  { name: "web-1", labels: { app: "web", env: "prod" } },
];
console.log(pods.filter((p) => matches(selector, p.labels)).map((p) => p.name));`,
      expectedOutput: `[ 'api-1' ]`,
      explanation: "All conditions are ANDed. api-2 fails `In`, api-3 fails `DoesNotExist`, web-1 fails `matchLabels`. Note `NotIn` matches objects that do **not have the key at all**, a frequent surprise. An empty selector `{}` matches everything, which is why Deployments require a non-empty selector.",
    },
    {
      id: "owner-refs",
      title: "Real-world: owner references and cascading deletion",
      level: "real-world",
      language: "yaml",
      code: `# kubectl get pod api-6f7c9d8b5-qz2xk -o yaml (excerpt)
metadata:
  name: api-6f7c9d8b5-qz2xk
  labels:
    app.kubernetes.io/name: api
    pod-template-hash: 6f7c9d8b5
  ownerReferences:
    - apiVersion: apps/v1
      kind: ReplicaSet
      name: api-6f7c9d8b5
      uid: 3c1e0d4a-5b8f-4f61-9a0e-2a7b6f1c9d11
      controller: true
      blockOwnerDeletion: true

# kubectl delete deployment api                       -> background cascade (default)
# kubectl delete deployment api --cascade=foreground  -> children first, then owner
# kubectl delete deployment api --cascade=orphan      -> keep ReplicaSets and Pods`,
      explanation: "The garbage collector follows `ownerReferences`. Deleting the Deployment deletes its ReplicaSets, which deletes their Pods. `--cascade=orphan` is useful when migrating ownership, for example replacing a Deployment without restarting Pods. The `pod-template-hash` label lets each ReplicaSet select only its own Pods.",
    },
  ],

  visualization: {
    id: "k8s-cluster",
    caption: "Change the desired replica count and delete Pods by hand. Watch the controller compare desired vs observed on every tick and take one corrective action at a time until status matches spec.",
  },

  internals: `### Inside a controller

A typical controller built with client-go or controller-runtime:

1. **Informers** LIST then WATCH the resources it cares about and keep an indexed local cache.
2. Event handlers do not do work: they enqueue the object's **key** (\`namespace/name\`) onto a **rate-limited work queue**. Many events for the same key collapse into one queue entry.
3. Worker goroutines pop keys and call **Reconcile(key)**, which reads the *current* object from the cache and computes what to do. Because it reads current state rather than the event payload, it is level-triggered.
4. On error the key is requeued with exponential backoff. Informers also periodically *resync*, re-enqueuing everything as a safety net.

### Expectations

The ReplicaSet controller records "I just created 2 Pods" as **expectations** and does not act again for that ReplicaSet until its cache has observed those creations. Without this, a stale cache would make it create too many Pods.

### Finalizers

A **finalizer** (\`metadata.finalizers\`) blocks deletion: the API server sets \`deletionTimestamp\` but keeps the object until every finalizer is removed. Controllers use this to clean up external resources (cloud load balancers, volumes) before the object disappears. A stuck finalizer is why some namespaces stay \`Terminating\` forever.`,

  mistakes: [
    {
      title: "Selector does not match the Pod template labels",
      explanation: "A Deployment's `spec.selector` must match `spec.template.metadata.labels`, otherwise the API server rejects it. Also, the selector is **immutable** in `apps/v1`: to change it you must create a new Deployment.",
      wrong: { language: "yaml", code: `selector:\n  matchLabels: { app: api }\ntemplate:\n  metadata:\n    labels: { app: api-server }   # does not match` },
      right: { language: "yaml", code: `selector:\n  matchLabels: { app: api }\ntemplate:\n  metadata:\n    labels: { app: api, version: "2.4.1" }   # superset is fine` },
    },
    {
      title: "Mixing imperative edits with GitOps",
      explanation: "`kubectl edit` or `kubectl scale` on a resource that a GitOps tool manages creates drift that is silently reverted on the next sync (or overwrites someone else's change). Change the manifest in Git instead.",
    },
    {
      title: "Overlapping selectors between controllers",
      explanation: "Two ReplicaSets or Services selecting the same labels will fight over or share Pods unexpectedly. Make selectors specific (include `app.kubernetes.io/instance` and component) and avoid bare labels like `app: web` shared by unrelated workloads.",
    },
  ],

  bestPractices: [
    "Keep manifests in version control and apply them with `kubectl apply`, Kustomize, Helm or a GitOps controller rather than imperative commands.",
    "Run `kubectl diff` (or your GitOps tool's diff) in CI before applying.",
    "Use the recommended `app.kubernetes.io/*` labels consistently; put non-identifying data in annotations.",
    "When writing controllers, make Reconcile idempotent and level-triggered: compute from current state, never from the event.",
    "Check `observedGeneration` and conditions, not just replica counts, to decide whether a change has been fully processed.",
  ],

  interview: [
    {
      question: "What does 'level-triggered' mean for Kubernetes controllers, and why does it matter?",
      answer: "The controller acts on the current difference between desired and observed state, not on individual change events. If an event is missed or the controller restarts, the next reconcile still sees the same difference and fixes it. This makes the system robust to dropped events, restarts and out-of-band changes.",
      level: "intermediate",
    },
    {
      question: "How does a ReplicaSet know which Pods belong to it?",
      answer: "By label selector, combined with ownerReferences. It lists Pods matching its selector; Pods that match but have no controller owner may be adopted, and it counts only Pods it owns. Deployments add a unique `pod-template-hash` label so each ReplicaSet selects only its own Pods.",
      level: "intermediate",
    },
    {
      question: "What problem does server-side apply solve over client-side apply?",
      answer: "Client-side apply stores the last applied config in an annotation and merges on the client, which cannot detect when another actor owns a field. Server-side apply tracks field ownership per manager in managedFields on the server; conflicting writes to a field owned by another manager fail with a conflict unless forced, and merging is consistent for all clients.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "replicaset-reconcile",
      title: "Implement one ReplicaSet reconcile step",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`reconcile(desired, pods)\` that returns the actions a ReplicaSet controller should take **in one pass**, as \`{ create: number, delete: string[] }\`.

- \`pods\` is an array of \`{ name, phase }\` where phase is \`"Pending"\`, \`"Running"\`, \`"Succeeded"\` or \`"Failed"\`.
- Only **active** pods count: \`Succeeded\` and \`Failed\` pods are ignored.
- If there are too few active pods, return how many to create and an empty delete list.
- If there are too many, choose pods to delete: **\`Pending\` pods first**, then \`Running\`; within the same phase delete the name that sorts **last** alphabetically first. Return names in deletion order.
- If in sync return \`{ create: 0, delete: [] }\`.`,
      requirements: ["Ignore terminated pods", "Prefer deleting Pending pods", "Deterministic order within a phase", "Never both create and delete"],
      input: `reconcile(2, [{ name: "a", phase: "Running" }, { name: "b", phase: "Pending" }, { name: "c", phase: "Running" }])`,
      expectedOutput: `{ create: 0, delete: ["b"] }`,
      starter: `function reconcile(desired, pods) {
  // 1. keep only active pods
  // 2. compare with desired
  // 3. pick deletion candidates in priority order
  return { create: desired - pods.length, delete: [] };
}
`,
      hints: [
        "Filter with `p.phase === \"Pending\" || p.phase === \"Running\"`.",
        "Sort a copy of the active pods: Pending before Running, then by name descending (`b.name.localeCompare(a.name)`).",
        "Take the first `active.length - desired` names from the sorted list.",
      ],
      tests: [
        { description: "deletes the Pending pod first", call: `reconcile(2, [{ name: "a", phase: "Running" }, { name: "b", phase: "Pending" }, { name: "c", phase: "Running" }])`, expected: { create: 0, delete: ["b"] } },
        { description: "ignores Failed pods when counting", call: `reconcile(3, [{ name: "a", phase: "Running" }, { name: "b", phase: "Failed" }, { name: "c", phase: "Succeeded" }])`, expected: { create: 2, delete: [] } },
        { description: "in sync", call: `reconcile(1, [{ name: "a", phase: "Running" }])`, expected: { create: 0, delete: [] } },
        { description: "same phase: last name first", call: `reconcile(1, [{ name: "web-a", phase: "Running" }, { name: "web-c", phase: "Running" }, { name: "web-b", phase: "Running" }])`, expected: { create: 0, delete: ["web-c", "web-b"] } },
        { description: "scale to zero deletes pending then running", call: `reconcile(0, [{ name: "x", phase: "Running" }, { name: "y", phase: "Pending" }, { name: "z", phase: "Failed" }])`, expected: { create: 0, delete: ["y", "x"] }, hidden: true },
      ],
      solution: `function reconcile(desired, pods) {
  const active = pods.filter((p) => p.phase === "Pending" || p.phase === "Running");
  const diff = desired - active.length;
  if (diff > 0) return { create: diff, delete: [] };
  if (diff === 0) return { create: 0, delete: [] };
  const rank = { Pending: 0, Running: 1 };
  const candidates = [...active].sort((a, b) => {
    if (rank[a.phase] !== rank[b.phase]) return rank[a.phase] - rank[b.phase];
    return b.name.localeCompare(a.name);
  });
  return { create: 0, delete: candidates.slice(0, -diff).map((p) => p.name) };
}`,
      explanation: "Terminated Pods no longer provide capacity, so they are excluded before comparing. When scaling down, the real ReplicaSet controller prefers to delete Pods that are unassigned, Pending or not Ready before Ready ones (it also considers restart counts, age and `controller.kubernetes.io/pod-deletion-cost`), because removing a Pod that is not serving traffic is cheaper. A deterministic tie-breaker makes the controller's behaviour predictable and testable.",
    },
    {
      kind: "self-check",
      id: "write-labelled-deployment",
      title: "Write a well-labelled Deployment manifest",
      difficulty: "easy",
      language: "yaml",
      prompt: "Write a Deployment named `checkout` in namespace `shop` running 2 replicas of `ghcr.io/example/checkout:1.8.0` on port 8080. Use the recommended labels, a selector that cannot accidentally match other apps, and an annotation recording the Git commit `a1b2c3d`.",
      requirements: ["apps/v1 Deployment with namespace", "Recommended labels", "Specific selector", "Commit annotation"],
      hints: ["The selector must be a subset of the Pod template labels.", "Use `app.kubernetes.io/name` and `app.kubernetes.io/instance` together in the selector."],
      checklist: [
        "`apiVersion: apps/v1`, `kind: Deployment`, `metadata.namespace: shop`",
        "`spec.selector.matchLabels` uses at least `app.kubernetes.io/name: checkout` and `app.kubernetes.io/instance`",
        "Every selector label also appears in `spec.template.metadata.labels`",
        "The commit is stored as an annotation, not a label used in the selector",
        "Container declares `containerPort: 8080` and a pinned image tag",
      ],
      solution: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: checkout
  namespace: shop
  labels:
    app.kubernetes.io/name: checkout
    app.kubernetes.io/instance: checkout-prod
    app.kubernetes.io/part-of: shop
  annotations:
    example.com/git-commit: "a1b2c3d"
spec:
  replicas: 2
  selector:
    matchLabels:
      app.kubernetes.io/name: checkout
      app.kubernetes.io/instance: checkout-prod
  template:
    metadata:
      labels:
        app.kubernetes.io/name: checkout
        app.kubernetes.io/instance: checkout-prod
        app.kubernetes.io/version: "1.8.0"
    spec:
      containers:
        - name: checkout
          image: ghcr.io/example/checkout:1.8.0
          ports:
            - containerPort: 8080`,
      explanation: "The selector is immutable and must stay stable across releases, so it uses identity labels (name, instance) and never the version. Version and commit change every release: the version can be a template label for observability, and the commit belongs in an annotation because nothing selects on it.",
    },
  ],

  quiz: [
    {
      id: "q-decl-status",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Who normally writes the `status` section of a Deployment?",
      options: ["The user, in the manifest", "kubectl apply", "The Deployment controller", "etcd"],
      answer: 2,
      explanation: "Users write `spec`; controllers observe the world and write `status`. Status is ignored if you include it in an applied manifest.",
    },
    {
      id: "q-decl-level",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "If a controller misses a Pod deletion event, the cluster will stay one Pod short until the next manual change.",
      answer: false,
      explanation: "Controllers are level-triggered and resync periodically. The next reconcile compares desired and observed counts and creates the missing Pod.",
    },
    {
      id: "q-decl-notin",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Does the selector `env notin (prod)` match a Pod with labels `{ app: web }` (no `env` label)?",
      options: ["Yes", "No", "Only in the default namespace", "The API server rejects the selector"],
      answer: 0,
      explanation: "`NotIn` matches when the key is absent or has a value outside the set. To also require the key, add `env` (Exists): `env,env notin (prod)`.",
    },
    {
      id: "q-decl-generation",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which status field should equal `metadata.generation` once a controller has processed your latest spec change?",
      accepted: ["observedGeneration", "status.observedGeneration"],
      explanation: "`metadata.generation` increments on spec changes; controllers record the generation they acted on in `status.observedGeneration`.",
    },
    {
      id: "q-decl-ssa",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "Your CI applies a Deployment with `replicas: 3` using server-side apply, while an HPA manages replicas. What is the cleanest fix for the resulting conflicts?",
      options: ["Use `--force-conflicts` on every apply", "Remove `replicas` from the manifest so the HPA owns that field", "Delete the HPA", "Switch to `kubectl replace`"],
      answer: 1,
      explanation: "With field ownership, the right design is that exactly one manager owns each field. Omitting `replicas` lets the HPA own it without fights; forcing would reset scaling on every deploy.",
    },
  ],

  recap: [
    "Manifests have apiVersion, kind, metadata and spec; controllers fill in status.",
    "Controllers run level-triggered reconciliation loops: compare desired with observed and take one step.",
    "Labels identify, selectors query, annotations carry non-identifying data.",
    "ownerReferences plus the garbage collector give cascading deletion; finalizers delay deletion for cleanup.",
    "Prefer declarative apply (ideally server-side apply or GitOps) and preview with `kubectl diff`.",
  ],

  flashcards: [
    { id: "fc-spec-status", kind: "concept", front: "spec vs status?", back: "**spec** = desired state written by you; **status** = observed state written by controllers." },
    { id: "fc-level", kind: "definition", front: "Level-triggered reconciliation", back: "Acting on the current difference between desired and observed state rather than on individual events; robust to missed events." },
    { id: "fc-annot", kind: "concept", front: "Label or annotation for a Git commit SHA?", back: "Annotation: it is non-identifying and never used for selection." },
    { id: "fc-finalizer", kind: "mistake", front: "Why is my namespace stuck in Terminating?", back: "An object inside (or the namespace) still has a finalizer that no controller is removing." },
    { id: "fc-diff", kind: "syntax", front: "Preview changes before applying", back: "`kubectl diff -f manifests/`" },
  ],

  references: [
    { label: "Kubernetes: Objects in Kubernetes", url: "https://kubernetes.io/docs/concepts/overview/working-with-objects/" },
    { label: "Kubernetes: Controllers", url: "https://kubernetes.io/docs/concepts/architecture/controller/" },
    { label: "Kubernetes: Labels and Selectors", url: "https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/" },
    { label: "Kubernetes: Server-Side Apply", url: "https://kubernetes.io/docs/reference/using-api/server-side-apply/" },
  ],
};

const architecture: Module = {
  slug: "architecture",
  title: "Kubernetes Architecture and the Declarative Model",
  level: "beginner",
  introduction: `Before writing Deployments and Services, you need a mental model of the machine you are programming. This module takes apart a cluster: the control plane components that store and decide, the node components that execute, and the reconciliation loops that tie them together. Every debugging technique later in the course relies on this model.`,
  objectives: [
    "Describe each control plane and node component and how they communicate",
    "Explain how the scheduler places Pods using resource requests",
    "Write manifests and explain spec, status and reconciliation",
    "Use labels and selectors to connect objects",
  ],
  lessons: [clusterArchitecture, declarativeModel],
  quiz: [
    {
      id: "m1-k8s-flow",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which component sets `spec.nodeName` on a newly created Pod?",
      options: ["kubelet", "kube-scheduler", "ReplicaSet controller", "kube-proxy"],
      answer: 1,
      explanation: "The scheduler binds Pods to nodes. The ReplicaSet controller creates the Pod without a node; the kubelet only reacts once the binding exists.",
    },
    {
      id: "m1-k8s-watch",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Kubernetes components coordinate mainly by watching objects through the API server rather than calling each other directly.",
      answer: true,
      explanation: "Each component watches the objects it cares about and writes its results back. This loose coupling is what lets components fail and restart independently.",
    },
    {
      id: "m1-k8s-selector",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`kubectl apply` rejects this Deployment. Why?",
      code: { language: "yaml", code: `spec:\n  selector:\n    matchLabels: { app: shop, tier: web }\n  template:\n    metadata:\n      labels: { app: shop }` },
      options: ["`tier` is a reserved label", "The selector requires `tier: web`, which the template labels do not include", "matchLabels cannot have two keys", "The template must not have labels"],
      answer: 1,
      explanation: "The selector must match the Pod template labels; otherwise the Deployment could never find the Pods it creates.",
    },
    {
      id: "m1-k8s-runtime",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Through which interface does the kubelet start containers in current Kubernetes versions?",
      options: ["The Docker Engine API", "The Container Runtime Interface (CRI)", "The Container Network Interface (CNI)", "The Container Storage Interface (CSI)"],
      answer: 1,
      optionNotes: ["dockershim was removed in 1.24.", null, "CNI configures Pod networking, not container lifecycle.", "CSI is for volumes."],
      explanation: "The kubelet speaks CRI (gRPC) to runtimes such as containerd or CRI-O.",
    },
    {
      id: "m1-k8s-pending",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which of these can keep a Pod in Pending with a FailedScheduling event? (Select all that apply)",
      options: ["Requests exceed every node's free allocatable", "All nodes have a taint the Pod does not tolerate", "The container image does not exist", "A nodeSelector matches no node"],
      answers: [0, 1, 3],
      explanation: "These are scheduler filters. A missing image is discovered later by the kubelet (ErrImagePull / ImagePullBackOff), after scheduling succeeded.",
    },
  ],
  assignment: {
    title: "Map a live cluster",
    brief: "Create a local cluster with kind, minikube or k3d and document how its components are deployed and how a Pod moves through them.",
    requirements: [
      "List every Pod in `kube-system` and classify each as control plane, node component, DNS or CNI",
      "Run `kubectl describe node` and record Capacity vs Allocatable for CPU and memory",
      "Create a Deployment with 3 replicas and capture the event sequence from creation to Started",
      "Delete one Pod and show the ReplicaSet replacing it (with timestamps from events)",
    ],
    acceptanceCriteria: [
      "A diagram or table names the component responsible for each event in the Pod's journey",
      "You can explain why Allocatable is lower than Capacity",
      "You demonstrate a Pod stuck in Pending by requesting more CPU than any node has, and quote the FailedScheduling message",
    ],
    stretchGoals: ["Run a 3-control-plane kind cluster and find the Lease objects used for leader election"],
  },
  summary: [
    "The API server is the hub; etcd is the only persistent store; everything else is a watching client.",
    "The scheduler filters and scores nodes using requests, then binds; the kubelet starts containers through CRI.",
    "Objects separate desired spec from observed status, and controllers reconcile the two continuously.",
    "Labels and selectors, not hard-coded lists, connect controllers and Services to their Pods.",
  ],
};

export default architecture;
