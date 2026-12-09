import type { Lesson } from "@/types/content";

const advancedScheduling: Lesson = {
  slug: "advanced-scheduling",
  title: "Advanced Scheduling and Disruptions: Affinity, Taints, Topology Spread, Priority and PodDisruptionBudgets",
  level: "advanced",
  minutes: 50,
  summary: "Control where Pods land with node affinity, Pod (anti-)affinity, taints and tolerations and topology spread constraints; decide who wins under pressure with PriorityClasses; and keep services available during node maintenance with PodDisruptionBudgets, cordon and drain.",
  objectives: [
    "Choose between nodeSelector, node affinity, Pod affinity/anti-affinity and topology spread constraints for a placement requirement",
    "Explain how taints and tolerations repel Pods and how NoExecute evicts running Pods",
    "Compute topology skew and predict whether the scheduler will place a Pod in a zone",
    "Use PriorityClasses deliberately and explain scheduler preemption",
    "Protect availability during voluntary disruptions with PodDisruptionBudgets and the Eviction API",
  ],
  keyConcepts: ["nodeSelector", "Node affinity", "Pod affinity / anti-affinity", "topologyKey", "Taints and tolerations", "NoExecute and tolerationSeconds", "Topology spread constraints", "maxSkew", "PriorityClass", "Preemption", "PodDisruptionBudget", "Eviction API", "cordon / drain"],

  what: `The default scheduler (see [Cluster Architecture](/learn/kubernetes/architecture/cluster-architecture)) places a Pod on any node with enough allocatable resources. Production clusters need more control:

- **nodeSelector / node affinity**: the Pod is *attracted* to nodes with certain labels ("only arm64 nodes", "prefer spot instances").
- **Pod affinity / anti-affinity**: placement relative to *other Pods* ("next to the cache", "never two replicas on the same node").
- **Taints and tolerations**: the *node* repels Pods unless they explicitly tolerate the taint ("GPU nodes only for GPU jobs").
- **Topology spread constraints**: spread replicas *evenly* across zones or nodes, with a bounded imbalance (\`maxSkew\`).
- **PriorityClasses**: which Pods matter more when the cluster is full; the scheduler may **preempt** (evict) lower-priority Pods.
- **PodDisruptionBudgets (PDBs)**: how many replicas may be down at once during *voluntary* disruptions such as \`kubectl drain\`, node upgrades and autoscaler scale-down.`,

  why: `Three replicas of a Deployment give no high availability if the scheduler happens to put all three on one node, or all in one availability zone that then fails. Expensive GPU nodes fill up with ordinary web Pods unless something keeps them out. During a routine node upgrade, draining two nodes at once can take every replica of a service down even though nothing "failed". And when capacity runs out, you want the payments API to keep running and the nightly report to wait, not the other way round.

These controls turn "Kubernetes will figure it out" into explicit, reviewable placement and availability policy: survive a zone outage, isolate special hardware, upgrade clusters during business hours with zero downtime.`,

  how: `Scheduling runs as a pipeline of **plugins** in kube-scheduler. For each Pending Pod:

1. **PreFilter / Filter**: remove nodes that cannot run the Pod. Plugins include \`NodeResourcesFit\` (requests), \`NodeAffinity\` (required rules and nodeSelector), \`TaintToleration\` (untolerated NoSchedule/NoExecute taints), \`InterPodAffinity\` (required (anti-)affinity) and \`PodTopologySpread\` (constraints with \`whenUnsatisfiable: DoNotSchedule\`).
2. **Score**: rank the remaining nodes. *Preferred* affinity terms, \`PreferNoSchedule\` taints, \`ScheduleAnyway\` spread constraints and resource balance add or subtract points.
3. **Bind** the Pod to the highest-scoring node.
4. If **no** node passes Filter, the **PostFilter** step runs **preemption**: find a node where evicting lower-priority Pods would make room, and evict them (respecting PDBs on a best-effort basis).

Placement rules are \`...DuringSchedulingIgnoredDuringExecution\`: they are checked only when the Pod is scheduled. Changing a node's labels later does not move running Pods. The exception is **NoExecute** taints, which the node lifecycle controller enforces continuously by evicting Pods that do not tolerate them.

**Voluntary disruptions** go through the **Eviction API** (\`POST .../pods/<name>/eviction\`). The API server checks every PDB selecting the Pod; if evicting it would drop the number of healthy Pods below the budget, it returns **429 Too Many Requests** and the caller (kubectl drain, cluster autoscaler, Karpenter) retries later.`,

  subtopics: [
    {
      title: "nodeSelector and node affinity",
      body: `\`nodeSelector\` is the simplest form: every label must match exactly.

\`\`\`yaml
spec:
  nodeSelector:
    kubernetes.io/arch: arm64
\`\`\`

**Node affinity** is the expressive version, with operators \`In\`, \`NotIn\`, \`Exists\`, \`DoesNotExist\`, \`Gt\`, \`Lt\`:

- \`requiredDuringSchedulingIgnoredDuringExecution\`: a hard filter. Multiple \`nodeSelectorTerms\` are **ORed**; the \`matchExpressions\` inside one term are **ANDed**.
- \`preferredDuringSchedulingIgnoredDuringExecution\`: weighted (1–100) preferences added to node scores.

Use well-known labels where possible: \`kubernetes.io/arch\`, \`kubernetes.io/os\`, \`topology.kubernetes.io/zone\`, \`topology.kubernetes.io/region\`, \`node.kubernetes.io/instance-type\`, plus provider labels such as \`karpenter.sh/capacity-type\` (spot / on-demand).`,
      code: {
        language: "yaml",
        code: `affinity:
  nodeAffinity:
    requiredDuringSchedulingIgnoredDuringExecution:
      nodeSelectorTerms:
        - matchExpressions:
            - { key: kubernetes.io/arch, operator: In, values: [amd64, arm64] }
            - { key: topology.kubernetes.io/zone, operator: NotIn, values: [eu-west-1c] }
    preferredDuringSchedulingIgnoredDuringExecution:
      - weight: 80
        preference:
          matchExpressions:
            - { key: karpenter.sh/capacity-type, operator: In, values: [spot] }`,
      },
    },
    {
      title: "Pod affinity and anti-affinity",
      body: `Pod (anti-)affinity places a Pod relative to Pods that match a **labelSelector**, within a **topology domain** given by \`topologyKey\` (a node label):

- \`topologyKey: kubernetes.io/hostname\`: the domain is a single node ("not on the same node as another replica").
- \`topologyKey: topology.kubernetes.io/zone\`: the domain is a zone ("in the same zone as the cache").

Required anti-affinity on hostname is the classic "one replica per node" rule, but it is rigid: with 5 replicas and 4 nodes, the fifth stays **Pending**. Prefer \`preferredDuringScheduling...\` anti-affinity or, better, topology spread constraints for spreading. Inter-Pod affinity is also the most **expensive** scheduler check, because the scheduler must consider existing Pods on every node; avoid it on very large clusters unless needed.

Newer fields \`matchLabelKeys\` / \`mismatchLabelKeys\` (beta in recent releases) let a term include label values from the incoming Pod, for example \`pod-template-hash\`, so rules apply per Deployment revision.`,
      code: {
        language: "yaml",
        code: `affinity:
  podAntiAffinity:
    preferredDuringSchedulingIgnoredDuringExecution:
      - weight: 100
        podAffinityTerm:
          topologyKey: kubernetes.io/hostname
          labelSelector:
            matchLabels: { app: checkout }
  podAffinity:
    requiredDuringSchedulingIgnoredDuringExecution:
      - topologyKey: topology.kubernetes.io/zone
        labelSelector:
          matchLabels: { app: redis-cache }`,
      },
    },
    {
      title: "Taints and tolerations",
      body: `A **taint** on a node is \`key=value:effect\`. A Pod may land there only if it has a matching **toleration**. Effects:

| Effect | New Pods without toleration | Running Pods without toleration |
|---|---|---|
| \`NoSchedule\` | Not scheduled | Keep running |
| \`PreferNoSchedule\` | Avoided if possible (scoring only) | Keep running |
| \`NoExecute\` | Not scheduled | **Evicted** (after \`tolerationSeconds\`, if set on the toleration) |

A toleration matches a taint when the **effect** matches (an empty effect matches all effects), and either \`operator: Exists\` with the same key (an empty key with Exists matches **every** taint) or \`operator: Equal\` (the default) with the same key and value.

Tolerations **allow**, they do not **attract**: a tolerating Pod can still land on any untainted node. For dedicated nodes, combine a taint (keep others out) with node affinity (keep these Pods in).

Kubernetes adds taints itself: \`node.kubernetes.io/not-ready\`, \`unreachable\` (NoExecute), \`memory-pressure\`, \`disk-pressure\`, \`pid-pressure\`, \`unschedulable\` (set by cordon) and \`node-role.kubernetes.io/control-plane:NoSchedule\`. The \`DefaultTolerationSeconds\` admission plugin gives every Pod a 300 s toleration for not-ready/unreachable, which is why Pods on a dead node are evicted after about five minutes. DaemonSet Pods automatically tolerate these node-condition taints.`,
      code: {
        language: "bash",
        code: `kubectl taint nodes gpu-node-1 nvidia.com/gpu=present:NoSchedule
kubectl taint nodes gpu-node-1 nvidia.com/gpu=present:NoSchedule-   # trailing "-" removes it
kubectl describe node gpu-node-1 | grep -A3 Taints`,
      },
    },
    {
      title: "Topology spread constraints",
      body: `\`topologySpreadConstraints\` spread matching Pods across domains with a bounded imbalance:

- \`topologyKey\`: the domain label (zone, hostname).
- \`maxSkew\`: the maximum allowed difference between the domain with the most matching Pods and the **global minimum**.
- \`whenUnsatisfiable\`: \`DoNotSchedule\` (hard filter) or \`ScheduleAnyway\` (scoring preference).
- \`labelSelector\`: which Pods count. Add \`matchLabelKeys: [pod-template-hash]\` so only Pods of the **same rollout revision** are counted; otherwise old and new ReplicaSets skew each other during a rolling update.
- \`minDomains\` (stable since 1.30): treat the global minimum as 0 until at least this many domains exist, forcing spread across, for example, 3 zones even if only 2 currently have nodes (useful with a node autoscaler).
- \`nodeAffinityPolicy\` / \`nodeTaintsPolicy\`: whether nodes excluded by affinity or taints count as domains.

For a candidate domain the scheduler computes \`skew = matchingPodsInDomain + 1 − globalMinimum\` and rejects the domain if \`skew > maxSkew\`. The cluster may also define **default constraints** (hostname and zone, ScheduleAnyway) in the scheduler configuration.`,
    },
    {
      title: "PriorityClass and preemption",
      body: `A **PriorityClass** maps a name to an integer; Pods reference it with \`priorityClassName\`. Higher-priority Pods are scheduled first, and if one cannot fit, the scheduler **preempts** lower-priority Pods: it picks a node, sets \`status.nominatedNodeName\` on the pending Pod, and gracefully deletes the victims.

- Built-in classes \`system-cluster-critical\` and \`system-node-critical\` (around 2 billion) are reserved for components like CoreDNS and CNI agents.
- \`globalDefault: true\` sets the priority for Pods without a class (otherwise 0).
- \`preemptionPolicy: Never\` gives queue priority **without** evicting anyone, ideal for important batch jobs.
- Preemption tries to honour PDBs but will violate them if there is no other option. Priority also affects kubelet **node-pressure eviction** order among Pods that exceed their requests.

Keep the number of classes small (for example \`critical\`, \`default\`, \`batch\`) and restrict who can use high classes with a ResourceQuota scoped by \`PriorityClass\`, or any tenant can pre-empt everyone else.`,
    },
    {
      title: "PodDisruptionBudgets, cordon and drain",
      body: `**Involuntary** disruptions (hardware failure, kernel panic, OOM) cannot be prevented by Kubernetes. **Voluntary** disruptions (drain for upgrades, autoscaler consolidation) can be **rate-limited** with a PDB (\`policy/v1\`; \`v1beta1\` was removed in 1.25):

- \`minAvailable\`: at least this many (or percent) selected Pods must stay healthy.
- \`maxUnavailable\`: at most this many (or percent) may be unavailable. Prefer it for scaled Deployments because it adapts when replicas change.
- Percentages are **rounded up**: \`minAvailable: 50%\` of 3 Pods is 2.
- \`unhealthyPodEvictionPolicy: AlwaysAllow\` (stable since 1.31) lets drain evict Pods that are Running but not Ready, so a crash-looping Pod no longer blocks node maintenance forever. The default \`IfHealthyBudget\` only evicts unhealthy Pods when the budget is currently met.

\`kubectl cordon\` marks a node unschedulable. \`kubectl drain\` cordons and then **evicts** each Pod through the Eviction API, retrying on 429 until the PDB allows it. Flags: \`--ignore-daemonsets\` (DaemonSet Pods would be recreated anyway), \`--delete-emptydir-data\` (acknowledge losing emptyDir data), \`--timeout\`. \`kubectl uncordon\` re-enables scheduling.

> [!WARNING]
> A PDB with \`maxUnavailable: 0\` or \`minAvailable\` equal to the replica count blocks every drain. Single-replica workloads need either a second replica or an accepted short outage.`,
      code: {
        language: "yaml",
        code: `apiVersion: policy/v1
kind: PodDisruptionBudget
metadata: { name: checkout, namespace: shop }
spec:
  maxUnavailable: 1
  unhealthyPodEvictionPolicy: AlwaysAllow
  selector:
    matchLabels: { app: checkout }`,
      },
    },
  ],

  syntax: {
    body: "A zone-redundant Deployment that avoids co-locating replicas, tolerates a dedicated node pool, uses a priority class and is protected by a PDB.",
    code: {
      language: "yaml",
      code: `apiVersion: apps/v1
kind: Deployment
metadata: { name: checkout, namespace: shop }
spec:
  replicas: 6
  selector: { matchLabels: { app: checkout } }
  template:
    metadata: { labels: { app: checkout } }
    spec:
      priorityClassName: business-critical
      tolerations:
        - { key: pool, operator: Equal, value: web, effect: NoSchedule }
      affinity:
        nodeAffinity:
          requiredDuringSchedulingIgnoredDuringExecution:
            nodeSelectorTerms:
              - matchExpressions: [{ key: pool, operator: In, values: [web] }]
      topologySpreadConstraints:
        - maxSkew: 1
          topologyKey: topology.kubernetes.io/zone
          whenUnsatisfiable: DoNotSchedule
          minDomains: 3
          labelSelector: { matchLabels: { app: checkout } }
          matchLabelKeys: [pod-template-hash]
        - maxSkew: 1
          topologyKey: kubernetes.io/hostname
          whenUnsatisfiable: ScheduleAnyway
          labelSelector: { matchLabels: { app: checkout } }
      containers:
        - name: app
          image: ghcr.io/acme/checkout:3.2.0
          resources: { requests: { cpu: 250m, memory: 256Mi } }
---
apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata: { name: business-critical }
value: 100000
preemptionPolicy: PreemptLowerPriority
description: "Customer-facing request paths"
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata: { name: checkout, namespace: shop }
spec:
  maxUnavailable: 1
  selector: { matchLabels: { app: checkout } }`,
    },
  },

  examples: [
    {
      id: "skew-calc",
      title: "Computing topology skew for each candidate zone",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Matching Pods per zone before scheduling one more replica
const counts = { "eu-west-1a": 3, "eu-west-1b": 2, "eu-west-1c": 2 };
const maxSkew = 1;

const globalMin = Math.min(...Object.values(counts));
for (const [zone, n] of Object.entries(counts)) {
  const skew = n + 1 - globalMin;
  console.log(zone, "skew", skew, skew <= maxSkew ? "ok" : "rejected");
}`,
      expectedOutput: `eu-west-1a skew 2 rejected
eu-west-1b skew 1 ok
eu-west-1c skew 1 ok`,
      explanation: "This mirrors the `PodTopologySpread` filter: the skew a zone *would* have after adding the Pod, compared with the global minimum. Zone `a` already has the most replicas, so with `maxSkew: 1` and `DoNotSchedule` the new Pod must go to `b` or `c`.",
    },
    {
      id: "pending-antiaffinity",
      title: "Required anti-affinity leaves a replica Pending",
      level: "intermediate",
      language: "bash",
      code: `$ kubectl get nodes --no-headers | wc -l
4
$ kubectl scale deploy/checkout --replicas=5
$ kubectl get pods -l app=checkout
NAME                        READY   STATUS    NODE
checkout-6d9f8c7b5-2xk9p    1/1     Running   node-a
checkout-6d9f8c7b5-7hq2m    1/1     Running   node-b
checkout-6d9f8c7b5-c8w4r    1/1     Running   node-c
checkout-6d9f8c7b5-mz6t1    1/1     Running   node-d
checkout-6d9f8c7b5-x4v7n    0/1     Pending   <none>
$ kubectl describe pod checkout-6d9f8c7b5-x4v7n | tail -3
Events:
  Warning  FailedScheduling  0/4 nodes are available: 4 node(s) didn't match pod anti-affinity rules.
  preemption: 0/4 nodes are available: 4 No preemption victims found for incoming pod.`,
      explanation: "`requiredDuringScheduling` anti-affinity on `kubernetes.io/hostname` allows at most one replica per node. The FailedScheduling event lists the count of nodes rejected per reason, the fastest way to see which filter plugin blocked the Pod. Switch to preferred anti-affinity or a hostname spread constraint with `ScheduleAnyway`.",
    },
    {
      id: "noexecute",
      title: "NoExecute and tolerationSeconds during a node outage",
      level: "advanced",
      language: "yaml",
      code: `# Added automatically to every Pod by the DefaultTolerationSeconds admission plugin:
tolerations:
  - key: node.kubernetes.io/not-ready
    operator: Exists
    effect: NoExecute
    tolerationSeconds: 300
  - key: node.kubernetes.io/unreachable
    operator: Exists
    effect: NoExecute
    tolerationSeconds: 300

# A latency-sensitive stateless service can fail over faster:
tolerations:
  - { key: node.kubernetes.io/unreachable, operator: Exists, effect: NoExecute, tolerationSeconds: 30 }`,
      explanation: "When a node stops reporting, the node lifecycle controller taints it `unreachable:NoExecute`. Pods are evicted (and their controllers create replacements elsewhere) once their `tolerationSeconds` expire. Lowering it speeds up failover for stateless services; StatefulSets should be careful, because the old Pod may still be running on a partitioned node.",
    },
    {
      id: "drain",
      title: "Real-world: draining a node behind a PDB",
      level: "real-world",
      language: "bash",
      code: `$ kubectl get pdb -n shop
NAME       MIN AVAILABLE   MAX UNAVAILABLE   ALLOWED DISRUPTIONS   AGE
checkout   N/A             1                 1                     40d

$ kubectl drain node-b --ignore-daemonsets --delete-emptydir-data --timeout=10m
node/node-b cordoned
evicting pod shop/checkout-6d9f8c7b5-7hq2m
evicting pod shop/checkout-6d9f8c7b5-k2l9s
error when evicting pods/"checkout-6d9f8c7b5-k2l9s" -n "shop" (will retry after 5s):
  Cannot evict pod as it would violate the pod's disruption budget.
pod/checkout-6d9f8c7b5-7hq2m evicted
pod/checkout-6d9f8c7b5-k2l9s evicted
node/node-b drained

$ kubectl uncordon node-b   # after maintenance`,
      explanation: "Two checkout replicas lived on node-b. The first eviction consumed the only allowed disruption; the second got HTTP 429 and was retried until the replacement Pod became Ready elsewhere, restoring the budget. Managed node upgrades and Karpenter consolidation use the same Eviction API, so PDBs protect you there too.",
    },
  ],

  visualization: {
    id: "k8s-cluster",
    caption: "Watch the scheduler place Pods: imagine each node labelled with a zone. Spread constraints reject placements that would push one zone more than `maxSkew` ahead, and taints keep unrelated Pods off dedicated nodes.",
  },

  internals: `### The scheduling framework

kube-scheduler is built from **plugins** attached to extension points: \`QueueSort\` (PrioritySort orders the queue by priority), \`PreFilter\`, \`Filter\`, \`PostFilter\` (DefaultPreemption), \`PreScore\`, \`Score\`, \`Reserve\`, \`Permit\`, \`PreBind\` (e.g. volume binding), \`Bind\`. Scheduler **profiles** in \`KubeSchedulerConfiguration\` enable, disable or weight plugins; a Pod chooses a profile with \`spec.schedulerName\`.

For large clusters the scheduler does not score every node: \`percentageOfNodesToScore\` stops filtering once enough feasible nodes are found (adaptive, about 50% at 100 nodes falling towards 5% for thousands).

Pods that cannot be scheduled move to an **unschedulable queue** and are retried when a relevant cluster event happens (a node added, a Pod deleted, a label changed) rather than in a busy loop. **Scheduling gates** (\`spec.schedulingGates\`, stable since 1.30) keep a Pod out of the queue entirely until an external controller removes the gate, useful for quota systems such as Kueue.

### Preemption details

The scheduler simulates removing lower-priority Pods node by node, picks the node with the "least bad" victims (fewest PDB violations, lowest priorities, fewest victims), records \`nominatedNodeName\`, and deletes the victims with their normal grace period. The preemptor is not guaranteed that node: if another node frees up first, it may land elsewhere.

### Eviction vs deletion

\`kubectl delete pod\` bypasses PDBs entirely. Only the **Eviction subresource** checks budgets. The disruption controller continuously computes \`status.currentHealthy\`, \`desiredHealthy\` and \`disruptionsAllowed\` for each PDB; the API server decrements \`disruptionsAllowed\` atomically when it approves an eviction, so concurrent drains cannot over-evict.`,

  mistakes: [
    {
      title: "Using a toleration to pin Pods to dedicated nodes",
      explanation: "A toleration only *permits* scheduling onto the tainted nodes. The Pods can still land on any untainted node. Combine the taint with node affinity (or a nodeSelector) on the same label.",
      wrong: { language: "yaml", code: `tolerations:\n  - { key: nvidia.com/gpu, operator: Exists, effect: NoSchedule }` },
      right: { language: "yaml", code: `tolerations:\n  - { key: nvidia.com/gpu, operator: Exists, effect: NoSchedule }\nnodeSelector:\n  nvidia.com/gpu.present: "true"` },
    },
    {
      title: "A PDB that can never be satisfied",
      explanation: "`minAvailable: 100%`, `maxUnavailable: 0`, or `minAvailable: 1` on a single-replica Deployment means `disruptionsAllowed` is always 0. Every drain hangs and node upgrades stall. Run at least two replicas and allow at least one disruption.",
      wrong: { language: "yaml", code: `spec:\n  replicas: 1\n---\nkind: PodDisruptionBudget\nspec:\n  minAvailable: 1` },
      right: { language: "yaml", code: `spec:\n  replicas: 3\n---\nkind: PodDisruptionBudget\nspec:\n  maxUnavailable: 1` },
    },
    {
      title: "Spread constraints that count old ReplicaSet Pods",
      explanation: "During a rolling update, Pods of the old and new revision share `app: checkout`. The scheduler counts both, so new Pods pile into whichever zone the old Pods are leaving and the final layout is skewed. Add `matchLabelKeys: [pod-template-hash]`.",
    },
    {
      title: "Hard anti-affinity for spreading at scale",
      explanation: "`requiredDuringScheduling` anti-affinity per hostname caps replicas at the node count and is expensive to evaluate. Use topology spread constraints with `maxSkew`, and only use required anti-affinity when co-location is truly unacceptable (for example, quorum members).",
    },
  ],

  bestPractices: [
    "Spread every multi-replica service across zones with a `DoNotSchedule` zone constraint and across nodes with a `ScheduleAnyway` hostname constraint, including `matchLabelKeys: [pod-template-hash]`.",
    "Dedicate special hardware with a taint *and* node affinity; label nodes via the node pool or provisioner, not by hand.",
    "Give every production workload with two or more replicas a PDB using `maxUnavailable`, and set `unhealthyPodEvictionPolicy: AlwaysAllow` so broken Pods do not block maintenance.",
    "Keep a small set of PriorityClasses, use `preemptionPolicy: Never` for important batch work, and restrict high classes with quota.",
    "Read FailedScheduling events first: they say exactly which filter rejected how many nodes.",
    "Remember placement rules are evaluated only at scheduling time; use the descheduler if you need running Pods rebalanced.",
  ],

  interview: [
    {
      question: "What is the difference between node affinity and taints/tolerations?",
      answer: "Node affinity is a property of the Pod that attracts it to (or requires) nodes with certain labels. Taints are a property of the node that repel all Pods except those that tolerate them. Affinity says \"I want to go there\"; a taint says \"only those who tolerate me may come here\". To dedicate nodes to a workload you need both: the taint keeps others out, the affinity keeps the workload in.",
      level: "intermediate",
    },
    {
      question: "How would you make a Deployment survive the loss of an availability zone?",
      answer: "Run enough replicas that the remaining zones can carry the load (e.g. 3 zones, size for 2), spread them with a topology spread constraint on `topology.kubernetes.io/zone` with `maxSkew: 1`, `DoNotSchedule` and `minDomains: 3`, use zone-redundant storage or replicated data stores for state, configure a PDB, and make sure the node autoscaler can add capacity in the surviving zones. Test it by cordoning and draining a zone.",
      level: "advanced",
    },
    {
      question: "Why can `kubectl drain` hang, and how do you resolve it?",
      answer: "Drain uses the Eviction API, which refuses evictions that would violate a PodDisruptionBudget. It hangs when a PDB allows zero disruptions: a single replica with minAvailable 1, maxUnavailable 0, or unhealthy Pods counting against the budget. Check `kubectl get pdb` for ALLOWED DISRUPTIONS 0, scale the workload up, fix the unhealthy Pods, or set `unhealthyPodEvictionPolicy: AlwaysAllow`. Deleting Pods directly bypasses the PDB but accepts downtime.",
      level: "intermediate",
    },
    {
      question: "What happens when a high-priority Pod cannot be scheduled?",
      answer: "The scheduler's PostFilter (DefaultPreemption) looks for a node where evicting lower-priority Pods would make the Pod fit, preferring choices that violate fewer PDBs and evict fewer, lower-priority Pods. It sets `nominatedNodeName` on the pending Pod and gracefully deletes the victims; the Pod is then scheduled in a later cycle. With `preemptionPolicy: Never` it just waits at the front of the queue.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "taint-filter",
      title: "Implement the TaintToleration filter",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`schedulableNodes(tolerations, nodes)\` returning the names of nodes a Pod may be scheduled on, considering **only taints**.

- Each node is \`{ name, taints: [{ key, value, effect }] }\`. Each toleration is \`{ key, operator, value, effect }\`; \`operator\` defaults to \`"Equal"\`, \`key\`/\`value\`/\`effect\` may be missing.
- A toleration matches a taint when: its \`effect\` is empty/missing or equal to the taint's effect, **and** either \`operator === "Exists"\` and (its key is empty/missing or equals the taint key), or operator is Equal and both key and value are equal (a missing value counts as \`""\`).
- A node is schedulable if every taint with effect \`NoSchedule\` or \`NoExecute\` is matched by at least one toleration. \`PreferNoSchedule\` taints never filter.
- Keep the input order of nodes.`,
      requirements: ["Default operator is Equal", "Empty key with Exists tolerates everything", "Ignore PreferNoSchedule taints", "Preserve node order"],
      input: `schedulableNodes([], [{ name: "a", taints: [] }, { name: "gpu", taints: [{ key: "gpu", value: "true", effect: "NoSchedule" }] }])`,
      expectedOutput: `["a"]`,
      starter: `function schedulableNodes(tolerations, nodes) {
  return nodes.filter((n) => n.taints.length === 0).map((n) => n.name);
}
`,
      hints: [
        "Write a helper `matches(toleration, taint)` first, then `nodes.filter(n => n.taints.every(...))`.",
        "In `every`, return true immediately for PreferNoSchedule taints; otherwise require `tolerations.some(t => matches(t, taint))`.",
        "For Equal, compare `(t.value ?? \"\") === (taint.value ?? \"\")` as well as the keys.",
      ],
      tests: [
        { description: "untolerated NoSchedule filters", call: `schedulableNodes([], [{ name: "a", taints: [] }, { name: "gpu", taints: [{ key: "gpu", value: "true", effect: "NoSchedule" }] }])`, expected: ["a"] },
        { description: "PreferNoSchedule does not filter", call: `schedulableNodes([], [{ name: "b", taints: [{ key: "spot", value: "true", effect: "PreferNoSchedule" }] }])`, expected: ["b"] },
        { description: "Equal toleration matches key and value", call: `schedulableNodes([{ key: "gpu", value: "true", effect: "NoSchedule" }], [{ name: "gpu", taints: [{ key: "gpu", value: "true", effect: "NoSchedule" }] }, { name: "gpu2", taints: [{ key: "gpu", value: "a100", effect: "NoSchedule" }] }])`, expected: ["gpu"] },
        { description: "Exists ignores the value", call: `schedulableNodes([{ key: "gpu", operator: "Exists" }], [{ name: "gpu2", taints: [{ key: "gpu", value: "a100", effect: "NoSchedule" }] }])`, expected: ["gpu2"] },
        { description: "effect must match when given", call: `schedulableNodes([{ key: "maint", operator: "Exists", effect: "NoSchedule" }], [{ name: "m", taints: [{ key: "maint", effect: "NoExecute" }] }])`, expected: [], hidden: true },
        { description: "empty key with Exists tolerates everything", call: `schedulableNodes([{ operator: "Exists" }], [{ name: "x", taints: [{ key: "a", value: "1", effect: "NoSchedule" }, { key: "b", effect: "NoExecute" }] }, { name: "y", taints: [] }])`, expected: ["x", "y"], hidden: true },
      ],
      solution: `function matches(t, taint) {
  if (t.effect && t.effect !== taint.effect) return false;
  const op = t.operator || "Equal";
  if (op === "Exists") return !t.key || t.key === taint.key;
  return t.key === taint.key && (t.value ?? "") === (taint.value ?? "");
}

function schedulableNodes(tolerations, nodes) {
  return nodes
    .filter((node) =>
      node.taints.every(
        (taint) => taint.effect === "PreferNoSchedule" || tolerations.some((t) => matches(t, taint)),
      ),
    )
    .map((node) => node.name);
}`,
      explanation: "This is the logic of the scheduler's TaintToleration Filter plugin (and of the kubelet admission check). PreferNoSchedule taints only influence scoring, so they are skipped. A wildcard toleration (`operator: Exists` with no key) is how DaemonSets such as CNI agents run on every node, including tainted ones.",
    },
    {
      kind: "code",
      id: "pdb-allowed",
      title: "Compute a PDB's allowed disruptions",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`allowedDisruptions(pdb, expectedPods, healthyPods)\` returning how many Pods may be evicted right now.

- \`pdb\` has exactly one of \`minAvailable\` or \`maxUnavailable\`, each a number or a percentage string like \`"50%"\`.
- Percentages are scaled against \`expectedPods\` and **rounded up**.
- \`minAvailable\`: desiredHealthy = the scaled value. \`maxUnavailable\`: desiredHealthy = expectedPods − scaled value.
- Result: \`max(0, healthyPods − desiredHealthy)\`.`,
      requirements: ["Support numbers and percentages", "Round percentages up", "Never return a negative number"],
      input: `allowedDisruptions({ minAvailable: "50%" }, 3, 3)`,
      expectedOutput: "1",
      starter: `function allowedDisruptions(pdb, expectedPods, healthyPods) {
  return healthyPods - 1;
}
`,
      hints: [
        "Write `scale(v)` that returns `v` for numbers and `Math.ceil(expectedPods * parseFloat(v) / 100)` for strings ending in %.",
        "Compute desiredHealthy from whichever field is present, then clamp the difference at 0.",
      ],
      tests: [
        { description: "minAvailable percentage rounds up", call: `allowedDisruptions({ minAvailable: "50%" }, 3, 3)`, expected: 1 },
        { description: "maxUnavailable integer", call: `allowedDisruptions({ maxUnavailable: 1 }, 5, 5)`, expected: 1 },
        { description: "unhealthy pod consumes the budget", call: `allowedDisruptions({ maxUnavailable: 1 }, 5, 4)`, expected: 0 },
        { description: "maxUnavailable percentage rounds up", call: `allowedDisruptions({ maxUnavailable: "25%" }, 10, 10)`, expected: 3, hidden: true },
        { description: "never negative", call: `allowedDisruptions({ minAvailable: 3 }, 3, 1)`, expected: 0, hidden: true },
      ],
      solution: `function allowedDisruptions(pdb, expectedPods, healthyPods) {
  const scale = (v) =>
    typeof v === "string" && v.endsWith("%")
      ? Math.ceil((expectedPods * parseFloat(v)) / 100)
      : Number(v);
  const desiredHealthy =
    pdb.minAvailable !== undefined
      ? scale(pdb.minAvailable)
      : expectedPods - scale(pdb.maxUnavailable);
  return Math.max(0, healthyPods - desiredHealthy);
}`,
      explanation: "This is what the disruption controller publishes as `status.disruptionsAllowed`. Note the asymmetry of rounding up: `maxUnavailable: 25%` of 10 allows 3 Pods down, while `minAvailable: 50%` of 3 keeps 2 up. Unhealthy Pods reduce `healthyPods`, which is why a crash-looping replica can block drains under the default eviction policy.",
    },
    {
      kind: "self-check",
      id: "zone-ha-yaml",
      title: "Make a service zone-redundant and drain-safe",
      difficulty: "hard",
      language: "yaml",
      prompt: "The `orders` Deployment (4 replicas, label `app: orders`, namespace `shop`) currently has no placement rules. Write the additions so that: replicas are spread evenly over 3 zones (hard) and across nodes (soft), only Pods of the current revision are counted, it runs only on the `general` node pool whose nodes carry the taint `pool=general:NoSchedule` and label `pool=general`, it can be rescheduled within 60 seconds of a node becoming unreachable, and node drains can take at most one replica down at a time even when some replicas are unhealthy.",
      requirements: [
        "Two topology spread constraints (zone hard with minDomains 3, hostname soft)",
        "matchLabelKeys with pod-template-hash",
        "Toleration plus node affinity for the general pool",
        "A 60-second unreachable NoExecute toleration",
        "A policy/v1 PDB with maxUnavailable 1 and AlwaysAllow",
      ],
      hints: [
        "Spread constraints, tolerations and affinity all go in the Pod template's `spec`, not the Deployment's `spec`.",
        "The PDB selector must match the Pod template labels exactly; `unhealthyPodEvictionPolicy` is a PDB spec field.",
      ],
      checklist: [
        "Zone constraint: `topologyKey: topology.kubernetes.io/zone`, `maxSkew: 1`, `whenUnsatisfiable: DoNotSchedule`, `minDomains: 3`",
        "Hostname constraint uses `whenUnsatisfiable: ScheduleAnyway`",
        "Both constraints have `labelSelector` matching `app: orders` and `matchLabelKeys: [pod-template-hash]`",
        "Toleration `pool=general:NoSchedule` and required node affinity (or nodeSelector) `pool In [general]`",
        "Toleration for `node.kubernetes.io/unreachable` with `effect: NoExecute` and `tolerationSeconds: 60`",
        "PDB is `policy/v1`, selects `app: orders`, `maxUnavailable: 1`, `unhealthyPodEvictionPolicy: AlwaysAllow`",
      ],
      solution: `# Deployment: spec.template.spec additions
spec:
  template:
    spec:
      tolerations:
        - { key: pool, operator: Equal, value: general, effect: NoSchedule }
        - { key: node.kubernetes.io/unreachable, operator: Exists, effect: NoExecute, tolerationSeconds: 60 }
      affinity:
        nodeAffinity:
          requiredDuringSchedulingIgnoredDuringExecution:
            nodeSelectorTerms:
              - matchExpressions: [{ key: pool, operator: In, values: [general] }]
      topologySpreadConstraints:
        - maxSkew: 1
          topologyKey: topology.kubernetes.io/zone
          whenUnsatisfiable: DoNotSchedule
          minDomains: 3
          labelSelector: { matchLabels: { app: orders } }
          matchLabelKeys: [pod-template-hash]
        - maxSkew: 1
          topologyKey: kubernetes.io/hostname
          whenUnsatisfiable: ScheduleAnyway
          labelSelector: { matchLabels: { app: orders } }
          matchLabelKeys: [pod-template-hash]
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata: { name: orders, namespace: shop }
spec:
  maxUnavailable: 1
  unhealthyPodEvictionPolicy: AlwaysAllow
  selector:
    matchLabels: { app: orders }`,
      explanation: "The hard zone constraint with `minDomains: 3` guarantees no zone gets more than one replica ahead, even before nodes exist in the third zone. The soft hostname constraint improves node spread without causing Pending Pods. Taint plus affinity dedicates the pool in both directions. The shorter unreachable toleration overrides the 300 s default, and the PDB lets drains proceed one replica at a time without being blocked by broken Pods.",
    },
  ],

  quiz: [
    {
      id: "q-tol-attract",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Adding a toleration for `dedicated=db:NoSchedule` guarantees the Pod is scheduled onto the tainted database nodes.",
      answer: false,
      explanation: "Tolerations only allow scheduling onto tainted nodes; they do not attract. Add node affinity or a nodeSelector to require those nodes.",
    },
    {
      id: "q-noexecute",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which taint effect evicts already-running Pods that do not tolerate it?",
      options: ["NoSchedule", "PreferNoSchedule", "NoExecute", "NoEvict"],
      answer: 2,
      optionNotes: ["Only affects new scheduling decisions.", "Only a scoring preference.", null, "Not a real effect."],
      explanation: "NoExecute is enforced continuously; Pods without a matching toleration are evicted, after `tolerationSeconds` if the toleration specifies it.",
    },
    {
      id: "q-skew",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Zones a, b, c have 2, 2 and 1 matching Pods. With `maxSkew: 1` and `DoNotSchedule`, where can the next Pod go?",
      options: ["Any zone", "Only zone c", "Zones a or b only", "Nowhere: the Pod stays Pending"],
      answer: 1,
      explanation: "The global minimum is 1. Placing in a or b gives skew 2 + 1 − 1 = 2 > 1; placing in c gives 1 + 1 − 1 = 1.",
    },
    {
      id: "q-drain-429",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`kubectl drain` keeps printing \"Cannot evict pod as it would violate the pod's disruption budget\". `kubectl get pdb` shows ALLOWED DISRUPTIONS 0 for a 1-replica Deployment with `minAvailable: 1`. What is the right fix?",
      options: ["Add `--force` to drain", "Run at least 2 replicas and use `maxUnavailable: 1`", "Delete the PDB permanently", "Taint the node NoExecute"],
      answer: 1,
      optionNotes: ["`--force` only affects Pods without a controller; it does not bypass PDBs.", null, "Removes protection rather than fixing the design.", "Bypasses the Eviction API and causes downtime."],
      explanation: "A budget that never allows a disruption blocks all maintenance. With two or more replicas, one can move at a time without downtime.",
    },
    {
      id: "q-delete-pdb",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`kubectl delete pod` respects PodDisruptionBudgets.",
      answer: false,
      explanation: "Only the Eviction API checks PDBs. Direct deletion, and involuntary disruptions such as node failure, ignore them.",
    },
    {
      id: "q-sched-features",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which of these are evaluated only at scheduling time and do not move already-running Pods? (Select all that apply)",
      options: ["requiredDuringSchedulingIgnoredDuringExecution node affinity", "Topology spread constraints", "NoExecute taints", "Pod anti-affinity"],
      answers: [0, 1, 3],
      explanation: "The `IgnoredDuringExecution` rules and spread constraints apply only when placing a Pod. NoExecute taints are enforced on running Pods. To rebalance running Pods, use the descheduler.",
    },
    {
      id: "q-prio-never",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which `preemptionPolicy` value gives a PriorityClass queue priority without evicting other Pods?",
      accepted: ["Never", "preemptionPolicy: Never"],
      explanation: "`preemptionPolicy: Never` keeps the Pod ahead of lower-priority Pods in the scheduling queue but never preempts them.",
    },
  ],

  recap: [
    "nodeSelector and node affinity attract Pods to labelled nodes; required terms filter, preferred terms score.",
    "Pod (anti-)affinity places Pods relative to other Pods within a `topologyKey` domain; it is powerful but rigid and costly.",
    "Taints repel, tolerations permit; NoExecute evicts running Pods after `tolerationSeconds` (300 s by default for not-ready/unreachable).",
    "Topology spread constraints bound imbalance: `skew = count + 1 − globalMin ≤ maxSkew`; use `matchLabelKeys: [pod-template-hash]` and `minDomains`.",
    "PriorityClasses order the queue and enable preemption; `preemptionPolicy: Never` avoids evicting others.",
    "PDBs limit voluntary disruptions through the Eviction API; drain = cordon + evict with retries on 429.",
  ],

  flashcards: [
    { id: "fc-taint-effects", kind: "definition", front: "The three taint effects?", back: "`NoSchedule` (block new Pods), `PreferNoSchedule` (avoid if possible), `NoExecute` (block and evict running Pods)." },
    { id: "fc-skew", kind: "concept", front: "How does PodTopologySpread compute skew for a candidate domain?", back: "`matching Pods in the domain + 1 − global minimum across domains`; rejected if greater than `maxSkew` (with DoNotSchedule)." },
    { id: "fc-pdb-round", kind: "concept", front: "How are PDB percentages rounded?", back: "Up, for both `minAvailable` and `maxUnavailable`." },
    { id: "fc-drain", kind: "syntax", front: "Drain a node for maintenance?", back: "`kubectl drain <node> --ignore-daemonsets --delete-emptydir-data`, then `kubectl uncordon <node>` afterwards." },
    { id: "fc-dedicated", kind: "mistake", front: "Why do Pods with a GPU toleration still land on normal nodes?", back: "Tolerations permit, they do not attract. Add node affinity or a nodeSelector for the GPU pool." },
    { id: "fc-tolsec", kind: "concept", front: "Why are Pods on a dead node evicted after about 5 minutes?", back: "DefaultTolerationSeconds adds 300 s tolerations for the `not-ready` and `unreachable` NoExecute taints." },
  ],

  references: [
    { label: "Kubernetes Docs: Assigning Pods to Nodes", url: "https://kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/" },
    { label: "Kubernetes Docs: Taints and Tolerations", url: "https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/" },
    { label: "Kubernetes Docs: Pod Topology Spread Constraints", url: "https://kubernetes.io/docs/concepts/scheduling-eviction/topology-spread-constraints/" },
    { label: "Kubernetes Docs: Pod Priority and Preemption", url: "https://kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/" },
    { label: "Kubernetes Docs: Disruptions", url: "https://kubernetes.io/docs/concepts/workloads/pods/disruptions/" },
    { label: "Kubernetes Docs: Safely Drain a Node", url: "https://kubernetes.io/docs/tasks/administer-cluster/safely-drain-node/" },
  ],
};

export default advancedScheduling;
